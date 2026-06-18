import { useEffect, useState } from 'react';
import type { RFQ } from '@rfq-portal/shared';
import { api } from '../api/client';

interface Props {
  rfqId: string;
  onClose: () => void;
  oldTotal?: number;
}

function fmt(n: number) {
  return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(n);
}

function fmtDate(iso: string) {
  return new Intl.DateTimeFormat('en-US', { dateStyle: 'long' }).format(new Date(iso));
}

function pct(n: number) {
  return `${(n * 100).toFixed(1)}%`;
}

const TIER_LABELS: Record<string, string> = {
  federal:   'Federal',
  state:     'State',
  municipal: 'Municipal',
};

export default function RFQView({ rfqId, onClose, oldTotal }: Props) {
  const [rfq, setRfq] = useState<RFQ | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api.getRFQ(rfqId)
      .then(setRfq)
      .catch((err: Error) => setError(err.message));
  }, [rfqId]);

  const handlePrint = () => window.print();

  return (
    <div className="modal-overlay" role="dialog" aria-modal="true" aria-labelledby="rfq-modal-title">
      <div className="modal-content" id="rfq-print-root">
        {error ? (
          <div className="rfq-view-body">
            <div className="error-banner" role="alert">
              <span className="error-banner-icon">⚠</span>
              <div>
                <div style={{ fontWeight: 600, marginBottom: 4 }}>Failed to load RFQ</div>
                <div>{error}</div>
                <button
                  style={{ marginTop: 8, background: 'none', border: '1px solid #fca5a5', borderRadius: 6, color: '#fca5a5', padding: '4px 12px', cursor: 'pointer', fontSize: '0.8rem' }}
                  onClick={() => { setError(null); api.getRFQ(rfqId).then(setRfq).catch((e: Error) => setError(e.message)); }}
                >
                  Retry
                </button>
              </div>
            </div>
          </div>
        ) : !rfq ? (
          <div className="rfq-view-body">
            <div style={{ textAlign: 'center', padding: '3rem', color: 'var(--clr-text-faint)' }}>
              <div className="pricing-loading" style={{ margin: '0 auto 1rem', width: 32, height: 32 }} />
              <div>Loading RFQ…</div>
            </div>
          </div>
        ) : (
          <>
            {/* Header */}
            <div className="rfq-view-header">
              <div className="rfq-view-title-block">
                <div id="rfq-modal-title" className="rfq-view-title">🧾 Request for Quote</div>
                <div className="rfq-view-id">{rfq.id}</div>
              </div>
              <div className="rfq-header-actions no-print">
                <button id="btn-print-rfq" className="btn-print" onClick={handlePrint}>
                  🖨 Print / Save PDF
                </button>
                <button id="btn-close-rfq" className="btn-secondary" onClick={onClose}>
                  ✕ Close
                </button>
              </div>
            </div>

            <div className="rfq-view-body">
              {/* Price change banner for regenerated RFQs */}
              {oldTotal !== undefined && rfq.pricing.finalTotal !== oldTotal && (
                <div className="info-banner price-change-banner no-print" role="alert" style={{ marginBottom: 'var(--space-4)' }}>
                  <span style={{ fontSize: '1.2rem' }}>ℹ️</span>
                  <div>
                    <strong>Pricing Update:</strong> The pricing has been updated to reflect the latest catalog rates. The total is now <strong>{fmt(rfq.pricing.finalTotal)}</strong> (previously <strong>{fmt(oldTotal)}</strong>).
                  </div>
                </div>
              )}

              {/* Expired banner */}
              {rfq.status === 'expired' && (
                <div className="expired-banner" role="alert">
                  <span style={{ fontSize: '1.2rem' }}>⚠️</span>
                  <div>
                    <strong>This RFQ has expired.</strong> It expired on {fmtDate(rfq.expiresAt)}.
                    Please generate a new RFQ for current pricing.
                  </div>
                </div>
              )}

              {/* Metadata grid */}
              <div className="rfq-info-grid">
                <div className="rfq-info-block">
                  <span className="rfq-info-label">Department</span>
                  <span className="rfq-info-value">{rfq.departmentName}</span>
                </div>
                <div className="rfq-info-block">
                  <span className="rfq-info-label">State</span>
                  <span className="rfq-info-value">{rfq.departmentState}</span>
                </div>
                <div className="rfq-info-block">
                  <span className="rfq-info-label">Contact</span>
                  <span className="rfq-info-value">{rfq.contactName}</span>
                </div>
                <div className="rfq-info-block">
                  <span className="rfq-info-label">Status</span>
                  <span className={`status-badge status-${rfq.status}`}>
                    {rfq.status === 'active' ? '● ACTIVE' : '⚠ EXPIRED'}
                  </span>
                </div>
                <div className="rfq-info-block">
                  <span className="rfq-info-label">Created</span>
                  <span className="rfq-info-value">{fmtDate(rfq.createdAt)}</span>
                </div>
                <div className="rfq-info-block">
                  <span className="rfq-info-label">Valid Until</span>
                  <span className="rfq-info-value">{fmtDate(rfq.expiresAt)}</span>
                </div>
              </div>

              {/* Line items table */}
              <div>
                <div className="rfq-pricing-title">Line Items</div>
                <table className="rfq-line-items-table">
                  <thead>
                    <tr>
                      <th>SKU</th>
                      <th>Description</th>
                      <th>Category</th>
                      <th>Unit Price</th>
                      <th>Qty</th>
                      <th>Subtotal</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rfq.lineItems.map(item => (
                      <tr key={item.sku}>
                        <td style={{ fontFamily: 'monospace', fontSize: '0.75rem' }}>{item.sku}</td>
                        <td>{item.name}</td>
                        <td style={{ textTransform: 'capitalize' }}>
                          {item.category.replace(/_/g, ' ')}
                        </td>
                        <td style={{ textAlign: 'right' }}>{fmt(item.unitBasePrice)}</td>
                        <td style={{ textAlign: 'right' }}>{item.qty}</td>
                        <td>{fmt(item.lineSubtotal)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Pricing breakdown */}
              <div className="rfq-pricing-breakdown">
                <div className="rfq-pricing-title">Pricing Breakdown</div>

                <div className="rfq-pricing-row">
                  <span className="rfq-pricing-row-label">Line Subtotal</span>
                  <span className="rfq-pricing-row-value">{fmt(rfq.pricing.lineSubtotal)}</span>
                </div>
                <div className="rfq-pricing-row">
                  <span className="rfq-pricing-row-label">
                    Contract Discount ({TIER_LABELS['state']} {pct(rfq.pricing.contractDiscountRate)})
                  </span>
                  <span className="rfq-pricing-row-value green">−{fmt(rfq.pricing.contractDiscountAmount)}</span>
                </div>
                <div className="rfq-pricing-row">
                  <span className="rfq-pricing-row-label">After Contract Discount</span>
                  <span className="rfq-pricing-row-value">{fmt(rfq.pricing.subtotalAfterContractDiscount)}</span>
                </div>

                {rfq.pricing.bundleDiscountEligible && (
                  <div className="rfq-pricing-row">
                    <span className="rfq-pricing-row-label">Bundle Discount ({pct(rfq.pricing.bundleDiscountRate)}, 3+ categories)</span>
                    <span className="rfq-pricing-row-value green">−{fmt(rfq.pricing.bundleDiscountAmount)}</span>
                  </div>
                )}

                <div className="rfq-pricing-row">
                  <span className="rfq-pricing-row-label">After All Discounts</span>
                  <span className="rfq-pricing-row-value">{fmt(rfq.pricing.subtotalAfterAllDiscounts)}</span>
                </div>
                <div className="rfq-pricing-row">
                  <span className="rfq-pricing-row-label">
                    Freight &amp; Tax Surcharge ({rfq.departmentState} {pct(rfq.pricing.surchargeRate)})
                  </span>
                  <span className="rfq-pricing-row-value amber">+{fmt(rfq.pricing.surchargeAmount)}</span>
                </div>

                <div className="rfq-pricing-total">
                  <span className="rfq-pricing-total-label">FINAL TOTAL</span>
                  <span className="rfq-pricing-total-value">{fmt(rfq.pricing.finalTotal)}</span>
                </div>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
