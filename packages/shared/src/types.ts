// ─── Equipment ───────────────────────────────────────────────────────────────

export type EquipmentCategory =
  | 'hoses'
  | 'nozzles'
  | 'protective_gear'
  | 'breathing_apparatus'
  | 'tools';

export interface Equipment {
  sku: string;
  name: string;
  category: EquipmentCategory;
  basePrice: number;       // in USD, e.g. 249.99
  description?: string;
}

// ─── Departments ─────────────────────────────────────────────────────────────

export type ContractTier = 'federal' | 'state' | 'municipal';

export interface Department {
  id: string;
  name: string;
  state: string;            // US state abbreviation, e.g. "CA", "TX", "NY"
  contractTier: ContractTier;
}

// ─── Line Items ──────────────────────────────────────────────────────────────

// What the client sends in the POST /rfqs body
export interface LineItemInput {
  sku: string;
  qty: number;              // must be a positive integer
}

// What gets stored inside a saved RFQ (snapshotted at creation time)
export interface LineItemSnapshot {
  sku: string;
  name: string;             // snapshotted — name changes won't affect saved RFQs
  category: EquipmentCategory;
  qty: number;
  unitBasePrice: number;    // snapshotted — price changes won't affect saved RFQs
  lineSubtotal: number;     // qty × unitBasePrice, rounded to 2dp
}

// ─── Pricing ─────────────────────────────────────────────────────────────────

export interface PricingBreakdown {
  lineSubtotal: number;                   // sum of all line subtotals
  contractDiscountRate: number;           // e.g. 0.18 for 18%
  contractDiscountAmount: number;         // lineSubtotal × contractDiscountRate
  subtotalAfterContractDiscount: number;  // lineSubtotal - contractDiscountAmount
  bundleDiscountEligible: boolean;        // true if 3+ distinct categories
  bundleDiscountRate: number;             // 0.04 if eligible, else 0
  bundleDiscountAmount: number;           // subtotalAfterContractDiscount × bundleDiscountRate
  subtotalAfterAllDiscounts: number;      // after contract + bundle discounts
  surchargeRate: number;                  // state-based, e.g. 0.095
  surchargeAmount: number;               // subtotalAfterAllDiscounts × surchargeRate
  finalTotal: number;                     // subtotalAfterAllDiscounts + surchargeAmount
}

// ─── RFQ ─────────────────────────────────────────────────────────────────────

export type RFQStatus = 'active' | 'expired';

export interface RFQ {
  id: string;                  // UUID v4
  departmentId: string;
  departmentName: string;      // snapshotted at creation
  departmentState: string;     // snapshotted at creation
  contactName: string;
  lineItems: LineItemSnapshot[];
  pricing: PricingBreakdown;   // fully snapshotted — never recomputed on read
  createdAt: string;           // ISO 8601
  expiresAt: string;           // createdAt + 30 days
  status: RFQStatus;           // derived on GET, not stored
}

// ─── API Shapes ──────────────────────────────────────────────────────────────

export interface CreateRFQRequest {
  departmentId: string;
  contactName: string;
  lineItems: LineItemInput[];
  preview?: boolean;
}

export interface ApiResponse<T> {
  data: T;
}

export interface ApiError {
  error: string;
  details?: string;
}

// ─── Rates Config ─────────────────────────────────────────────────────────────

export interface RateConfig {
  contractTierDiscounts: Record<string, number>;
  stateSurcharges: Record<string, number>;
  bundleDiscount: number;
  bundleCategoryThreshold: number;
}
