import type { PricingBreakdown } from '@rfq-portal/shared';

interface Props {
  pricing: PricingBreakdown | null;
  loading: boolean;
  contactName: string;
  contactError: string;
  onContactChange: (name: string) => void;
  onGenerate: () => void;
  generating: boolean;
  canGenerate: boolean;
  error: string | null;
}

function fmt(n: number) {
  return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(n);
}

function pct(n: number) {
  return `${(n * 100).toFixed(1)}%`;
}

export default function PricingSummary({
  pricing,
  loading,
  contactName,
  contactError,
  onContactChange,
  onGenerate,
  generating,
  canGenerate,
  error,
}: Props) {
  return (
    <div className="pricing-summary" id="pricing-summary">
      <div className="pricing-header">
        <span className="pricing-header-title">💰 Pricing Summary</span>
        {loading && <div className="pricing-loading" aria-label="Calculating pricing…" />}
      </div>

      <div className="pricing-body">
        {!pricing ? (
          <p className="text-muted" style={{ padding: '1rem 0' }}>
            Add items and select a department to see live pricing.
          </p>
        ) : (
          <>
            <div className="pricing-section-title">Line Items</div>
            <div className="pricing-row">
              <span className="pricing-row-label">Subtotal</span>
              <span className="pricing-row-value">{fmt(pricing.lineSubtotal)}</span>
            </div>

            <div className="pricing-section-title" style={{ marginTop: 'var(--space-4)' }}>Discounts</div>
            <div className="pricing-row">
              <span className="pricing-row-label">
                Contract Discount ({pct(pricing.contractDiscountRate)})
              </span>
              <span className="pricing-row-value discount">−{fmt(pricing.contractDiscountAmount)}</span>
            </div>

            <div className="pricing-row">
              <span className="pricing-row-label">
                Bundle Discount
                {pricing.bundleDiscountEligible
                  ? <span className="bundle-badge">✓ {pct(pricing.bundleDiscountRate)} applied</span>
                  : <span className="bundle-badge" style={{ background: 'var(--clr-surface-3)', color: 'var(--clr-text-faint)', border: '1px solid var(--clr-border)' }}>Need 3+ categories</span>
                }
              </span>
              <span className="pricing-row-value discount">
                {pricing.bundleDiscountEligible ? `−${fmt(pricing.bundleDiscountAmount)}` : '—'}
              </span>
            </div>

            <div className="pricing-row">
              <span className="pricing-row-label">After all discounts</span>
              <span className="pricing-row-value">{fmt(pricing.subtotalAfterAllDiscounts)}</span>
            </div>

            <div className="pricing-section-title" style={{ marginTop: 'var(--space-4)' }}>Surcharge</div>
            <div className="pricing-row">
              <span className="pricing-row-label">
                Freight &amp; Tax ({pct(pricing.surchargeRate)})
              </span>
              <span className="pricing-row-value surcharge">+{fmt(pricing.surchargeAmount)}</span>
            </div>

            <div className="pricing-divider" />

            <div className="pricing-total-row">
              <span className="pricing-total-label">FINAL TOTAL</span>
              <span className="pricing-total-value">{fmt(pricing.finalTotal)}</span>
            </div>
          </>
        )}
      </div>

      <div className="pricing-footer">
        {error && (
          <div className="error-banner" role="alert">
            <span className="error-banner-icon">⚠</span>
            <span>{error}</span>
          </div>
        )}

        <div className="contact-input-group">
          <label htmlFor="contact-name" className="contact-label">Contact Name *</label>
          <input
            id="contact-name"
            type="text"
            className={`contact-input${contactError ? ' error' : ''}`}
            value={contactName}
            onChange={e => onContactChange(e.target.value)}
            placeholder="e.g. Chief Maria Santos"
            autoComplete="name"
          />
          {contactError && <span className="input-error-msg">{contactError}</span>}
        </div>

        <button
          id="btn-generate-rfq"
          className="btn-generate"
          disabled={!canGenerate || generating}
          onClick={onGenerate}
        >
          {generating ? '⏳ Generating…' : '🔥 Generate RFQ'}
        </button>
      </div>
    </div>
  );
}
