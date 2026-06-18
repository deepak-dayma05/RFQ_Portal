import type {
  LineItemInput,
  LineItemSnapshot,
  PricingBreakdown,
  Equipment,
  Department,
} from '@rfq-portal/shared';

// ─── Rate Config type (mirrors rates.json shape) ─────────────────────────────

export interface RateConfig {
  contractTierDiscounts: Record<string, number>;
  stateSurcharges: Record<string, number>;
  bundleDiscount: number;
  bundleCategoryThreshold: number;
}

// ─── Result type ─────────────────────────────────────────────────────────────

export interface PricingResult {
  snapshots: LineItemSnapshot[];
  pricing: PricingBreakdown;
}

// ─── Main pricing function ────────────────────────────────────────────────────

/**
 * Computes pricing for an RFQ.
 *
 * Pricing stack (strict order):
 *  1. Line subtotal = Σ (unitBasePrice × qty) per item
 *  2. Contract discount = lineSubtotal × contractTierDiscountRate
 *  3. Bundle discount (if 3+ distinct categories) = subtotalAfterContractDiscount × 0.04
 *  4. Freight & tax surcharge = subtotalAfterAllDiscounts × stateSurchargeRate
 *  5. Final total = subtotalAfterAllDiscounts + surchargeAmount
 *
 * Prices are snapshotted from the catalog at call time — any future price change
 * to the catalog will NOT affect already-created RFQs.
 */
export function computePricing(
  lineItems: LineItemInput[],
  department: Department,
  equipmentMap: Map<string, Equipment>,
  rates: RateConfig
): PricingResult {

  // ── Step 1: Snapshot line items + compute line subtotals ───────────────────
  const snapshots: LineItemSnapshot[] = lineItems.map(item => {
    const eq = equipmentMap.get(item.sku);
    if (!eq) throw new Error(`SKU not found: ${item.sku}`);
    return {
      sku:           item.sku,
      name:          eq.name,           // snapshotted
      category:      eq.category,       // snapshotted
      qty:           item.qty,
      unitBasePrice: eq.basePrice,      // snapshotted
      lineSubtotal:  round2(eq.basePrice * item.qty),
    };
  });

  const lineSubtotal = round2(snapshots.reduce((sum, i) => sum + i.lineSubtotal, 0));

  // ── Step 2: Contract tier discount ────────────────────────────────────────
  const contractDiscountRate   = rates.contractTierDiscounts[department.contractTier] ?? 0;
  const contractDiscountAmount = round2(lineSubtotal * contractDiscountRate);
  const subtotalAfterContractDiscount = round2(lineSubtotal - contractDiscountAmount);

  // ── Step 3: Bundle discount (3+ distinct categories) ──────────────────────
  const distinctCategories      = new Set(snapshots.map(i => i.category)).size;
  const bundleDiscountEligible  = distinctCategories >= rates.bundleCategoryThreshold;
  const bundleDiscountRate      = bundleDiscountEligible ? rates.bundleDiscount : 0;
  const bundleDiscountAmount    = round2(subtotalAfterContractDiscount * bundleDiscountRate);
  const subtotalAfterAllDiscounts = round2(subtotalAfterContractDiscount - bundleDiscountAmount);

  // ── Step 4: Freight & tax surcharge (applied AFTER all discounts) ──────────
  const surchargeRate   = rates.stateSurcharges[department.state] ?? 0;
  const surchargeAmount = round2(subtotalAfterAllDiscounts * surchargeRate);
  const finalTotal      = round2(subtotalAfterAllDiscounts + surchargeAmount);

  return {
    snapshots,
    pricing: {
      lineSubtotal,
      contractDiscountRate,
      contractDiscountAmount,
      subtotalAfterContractDiscount,
      bundleDiscountEligible,
      bundleDiscountRate,
      bundleDiscountAmount,
      subtotalAfterAllDiscounts,
      surchargeRate,
      surchargeAmount,
      finalTotal,
    },
  };
}

/** Round to 2 decimal places at each intermediate step to prevent float drift */
function round2(n: number): number {
  return Math.round(n * 100) / 100;
}
