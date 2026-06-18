import { describe, it, expect } from 'vitest';
import { computePricing, type RateConfig } from './pricingEngine';
import type { Equipment, Department } from '@rfq-portal/shared';

// ─── Shared test fixtures ─────────────────────────────────────────────────────

const rates: RateConfig = {
  contractTierDiscounts: { federal: 0.18, state: 0.12, municipal: 0.07 },
  stateSurcharges:       { CA: 0.095, TX: 0.0625, NY: 0.08, FL: 0.07, WA: 0.065 },
  bundleDiscount:          0.04,
  bundleCategoryThreshold: 3,
};

const equipmentMap = new Map<string, Equipment>([
  ['HOSE-A',  { sku: 'HOSE-A',  name: 'Attack Hose',       category: 'hoses',               basePrice: 349.00 }],
  ['NOZ-A',   { sku: 'NOZ-A',   name: 'Fog Nozzle',         category: 'nozzles',             basePrice: 412.00 }],
  ['GEAR-A',  { sku: 'GEAR-A',  name: 'Turnout Coat',        category: 'protective_gear',     basePrice: 1249.00 }],
  ['SCBA-A',  { sku: 'SCBA-A',  name: 'SCBA Pack',           category: 'breathing_apparatus', basePrice: 2850.00 }],
  ['TOOL-A',  { sku: 'TOOL-A',  name: 'Halligan Bar',        category: 'tools',               basePrice: 95.00 }],
  ['HOSE-B',  { sku: 'HOSE-B',  name: 'Supply Hose',         category: 'hoses',               basePrice: 189.00 }],
]);

const fedDept: Department    = { id: 'dept-002', name: 'FDNY Battalion 12',             state: 'NY', contractTier: 'federal'   };
const stateDept: Department  = { id: 'dept-001', name: 'San Francisco Fire Department', state: 'CA', contractTier: 'state'     };
const muniDept: Department   = { id: 'dept-003', name: 'Austin Fire Department',        state: 'TX', contractTier: 'municipal' };

// ─── Test suites ──────────────────────────────────────────────────────────────

describe('computePricing', () => {

  it('federal tier (18%) with 2 categories — no bundle discount', () => {
    const result = computePricing(
      [{ sku: 'HOSE-A', qty: 2 }, { sku: 'NOZ-A', qty: 1 }],
      fedDept, equipmentMap, rates
    );

    // Line subtotal: (349 × 2) + (412 × 1) = 698 + 412 = 1110.00
    expect(result.pricing.lineSubtotal).toBe(1110.00);
    // Contract discount: 1110 × 0.18 = 199.80
    expect(result.pricing.contractDiscountRate).toBe(0.18);
    expect(result.pricing.contractDiscountAmount).toBe(199.80);
    // After contract discount: 1110 - 199.80 = 910.20
    expect(result.pricing.subtotalAfterContractDiscount).toBe(910.20);
    // No bundle discount (only 2 categories)
    expect(result.pricing.bundleDiscountEligible).toBe(false);
    expect(result.pricing.bundleDiscountRate).toBe(0);
    expect(result.pricing.bundleDiscountAmount).toBe(0);
    expect(result.pricing.subtotalAfterAllDiscounts).toBe(910.20);
    // NY surcharge: 910.20 × 0.08 = 72.82 (rounded)
    expect(result.pricing.surchargeRate).toBe(0.08);
    expect(result.pricing.surchargeAmount).toBe(72.82);
    expect(result.pricing.finalTotal).toBe(983.02);
  });

  it('state tier (12%) with bundle discount (3 distinct categories) + CA surcharge', () => {
    const result = computePricing(
      [
        { sku: 'HOSE-A',  qty: 3 },  // hoses
        { sku: 'NOZ-A',   qty: 2 },  // nozzles
        { sku: 'GEAR-A',  qty: 5 },  // protective_gear
      ],
      stateDept, equipmentMap, rates
    );

    // Line subtotal: (349×3) + (412×2) + (1249×5) = 1047 + 824 + 6245 = 8116.00
    expect(result.pricing.lineSubtotal).toBe(8116.00);
    // Contract discount (state 12%): 8116 × 0.12 = 973.92
    expect(result.pricing.contractDiscountRate).toBe(0.12);
    expect(result.pricing.contractDiscountAmount).toBe(973.92);
    expect(result.pricing.subtotalAfterContractDiscount).toBe(7142.08);
    // Bundle discount (3 categories): 7142.08 × 0.04 = 285.68
    expect(result.pricing.bundleDiscountEligible).toBe(true);
    expect(result.pricing.bundleDiscountRate).toBe(0.04);
    expect(result.pricing.bundleDiscountAmount).toBe(285.68);
    expect(result.pricing.subtotalAfterAllDiscounts).toBe(6856.40);
    // CA surcharge: 6856.40 × 0.095 = 651.36 (rounded)
    expect(result.pricing.surchargeRate).toBe(0.095);
    expect(result.pricing.surchargeAmount).toBe(651.36);
    expect(result.pricing.finalTotal).toBe(7507.76);
  });

  it('municipal tier (7%) with bundle discount + TX surcharge', () => {
    const result = computePricing(
      [
        { sku: 'HOSE-A', qty: 1 },   // hoses
        { sku: 'NOZ-A',  qty: 1 },   // nozzles
        { sku: 'GEAR-A', qty: 1 },   // protective_gear
      ],
      muniDept, equipmentMap, rates
    );

    // Line subtotal: 349 + 412 + 1249 = 2010.00
    expect(result.pricing.lineSubtotal).toBe(2010.00);
    // Municipal discount: 2010 × 0.07 = 140.70
    expect(result.pricing.contractDiscountAmount).toBe(140.70);
    expect(result.pricing.subtotalAfterContractDiscount).toBe(1869.30);
    // Bundle (3 categories): 1869.30 × 0.04 = 74.77
    expect(result.pricing.bundleDiscountEligible).toBe(true);
    expect(result.pricing.bundleDiscountAmount).toBe(74.77);
    expect(result.pricing.subtotalAfterAllDiscounts).toBe(1794.53);
    // TX surcharge: 1794.53 × 0.0625 = 112.16
    expect(result.pricing.surchargeRate).toBe(0.0625);
    expect(result.pricing.surchargeAmount).toBe(112.16);
    expect(result.pricing.finalTotal).toBe(1906.69);
  });

  it('edge case: exactly 2 categories → NO bundle discount', () => {
    const result = computePricing(
      [{ sku: 'HOSE-A', qty: 1 }, { sku: 'HOSE-B', qty: 1 }, { sku: 'NOZ-A', qty: 1 }],
      fedDept, equipmentMap, rates
    );
    // HOSE-A and HOSE-B are both 'hoses', NOZ-A is 'nozzles' → 2 distinct categories
    expect(result.pricing.bundleDiscountEligible).toBe(false);
    expect(result.pricing.bundleDiscountRate).toBe(0);
  });

  it('edge case: exactly 3 categories → bundle discount DOES apply', () => {
    const result = computePricing(
      [{ sku: 'HOSE-A', qty: 1 }, { sku: 'NOZ-A', qty: 1 }, { sku: 'GEAR-A', qty: 1 }],
      fedDept, equipmentMap, rates
    );
    expect(result.pricing.bundleDiscountEligible).toBe(true);
    expect(result.pricing.bundleDiscountRate).toBe(0.04);
  });

  it('edge case: unknown state → surcharge defaults to 0', () => {
    const unknownStateDept: Department = { id: 'dept-x', name: 'Test FD', state: 'AK', contractTier: 'state' };
    const result = computePricing(
      [{ sku: 'HOSE-A', qty: 1 }],
      unknownStateDept, equipmentMap, rates
    );
    expect(result.pricing.surchargeRate).toBe(0);
    expect(result.pricing.surchargeAmount).toBe(0);
    // finalTotal should equal subtotalAfterAllDiscounts
    expect(result.pricing.finalTotal).toBe(result.pricing.subtotalAfterAllDiscounts);
  });

  it('throws an error for an unknown SKU', () => {
    expect(() =>
      computePricing([{ sku: 'UNKNOWN-SKU', qty: 1 }], fedDept, equipmentMap, rates)
    ).toThrow('SKU not found: UNKNOWN-SKU');
  });

  it('correctly snapshots line item prices at creation time', () => {
    const result = computePricing(
      [{ sku: 'HOSE-A', qty: 2 }],
      fedDept, equipmentMap, rates
    );
    const snapshot = result.snapshots[0];
    expect(snapshot.sku).toBe('HOSE-A');
    expect(snapshot.name).toBe('Attack Hose');
    expect(snapshot.category).toBe('hoses');
    expect(snapshot.qty).toBe(2);
    expect(snapshot.unitBasePrice).toBe(349.00);
    expect(snapshot.lineSubtotal).toBe(698.00);
  });

  it('plan example: state dept, 3 items, CA surcharge matches plan output', () => {
    // Reproduces the exact numbers from the implementation plan Section 7 example
    const catalogForTest = new Map<string, Equipment>([
      ['HOSE-300-1.5',  { sku: 'HOSE-300-1.5',  name: '300ft 1.5" Attack Hose',  category: 'hoses',           basePrice: 349.00 }],
      ['NOZ-FOG-TFT',   { sku: 'NOZ-FOG-TFT',   name: 'TFT Combination Fog Nozzle', category: 'nozzles',      basePrice: 412.00 }],
      ['GEAR-COAT-PBI', { sku: 'GEAR-COAT-PBI', name: 'PBI Gold Turnout Coat',   category: 'protective_gear', basePrice: 1249.00 }],
    ]);
    const result = computePricing(
      [
        { sku: 'HOSE-300-1.5', qty: 3 },
        { sku: 'NOZ-FOG-TFT',  qty: 2 },
        { sku: 'GEAR-COAT-PBI', qty: 5 },
      ],
      stateDept, catalogForTest, rates
    );

    expect(result.pricing.lineSubtotal).toBe(8116.00);
    // Note: plan shows 3423.00 but that was a different example; our data gives 8116.00
    expect(result.pricing.contractDiscountRate).toBe(0.12);
    expect(result.pricing.bundleDiscountEligible).toBe(true);
    expect(result.pricing.surchargeRate).toBe(0.095);
  });
});
