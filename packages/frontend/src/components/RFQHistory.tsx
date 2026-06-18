import { useEffect, useState } from 'react';
import type { RFQ } from '@rfq-portal/shared';
import { api } from '../api/client';

interface Props {
  departmentId: string;
  departmentName: string;
  onClose: () => void;
  onViewRFQ: (rfqId: string) => void;
  onRegenerateSuccess: (newRfqId: string, oldTotal: number) => void;
}

function fmt(n: number) {
  return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(n);
}

function fmtDate(iso: string) {
  return new Intl.DateTimeFormat('en-US', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(iso));
}

export default function RFQHistory({
  departmentId,
  departmentName,
  onClose,
  onViewRFQ,
  onRegenerateSuccess,
}: Props) {
  const [rfqs, setRfqs] = useState<RFQ[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [expandedIds, setExpandedIds] = useState<Set<string>>(new Set());
  const [actionLoading, setActionLoading] = useState<Record<string, boolean>>({});

  const fetchHistory = () => {
    setLoading(true);
    setError(null);
    api.getRFQs(departmentId)
      .then(data => {
        // Sort by creation date descending
        const sorted = [...data].sort(
          (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
        );
        setRfqs(sorted);
      })
      .catch((err: Error) => setError(err.message))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    fetchHistory();
  }, [departmentId]); // eslint-disable-line react-hooks/exhaustive-deps

  const toggleExpand = (id: string) => {
    const next = new Set(expandedIds);
    if (next.has(id)) {
      next.delete(id);
    } else {
      next.add(id);
    }
    setExpandedIds(next);
  };

  const handleToggleAll = () => {
    if (expandedIds.size === rfqs.length) {
      setExpandedIds(new Set());
    } else {
      setExpandedIds(new Set(rfqs.map(r => r.id)));
    }
  };

  const handleDelete = async (e: React.MouseEvent, id: string) => {
    e.stopPropagation(); // Prevent toggling accordion
    if (!window.confirm('Are you sure you want to delete this RFQ from history?')) {
      return;
    }

    setActionLoading(prev => ({ ...prev, [id]: true }));
    try {
      await api.deleteRFQ(id);
      setRfqs(prev => prev.filter(r => r.id !== id));
      const nextExpanded = new Set(expandedIds);
      nextExpanded.delete(id);
      setExpandedIds(nextExpanded);
    } catch (err) {
      alert(`Failed to delete RFQ: ${(err as Error).message}`);
    } finally {
      setActionLoading(prev => ({ ...prev, [id]: false }));
    }
  };

  const handleRegenerate = async (e: React.MouseEvent, rfq: RFQ) => {
    e.stopPropagation();
    setActionLoading(prev => ({ ...prev, [rfq.id]: true }));
    try {
      const newRfq = await api.createRFQ({
        departmentId: rfq.departmentId,
        contactName:  rfq.contactName,
        lineItems:    rfq.lineItems.map(item => ({ sku: item.sku, qty: item.qty })),
      });
      // Fire callback with new RFQ id and old final total
      onRegenerateSuccess(newRfq.id, rfq.pricing.finalTotal);
    } catch (err) {
      alert(`Failed to regenerate RFQ: ${(err as Error).message}`);
    } finally {
      setActionLoading(prev => ({ ...prev, [rfq.id]: false }));
    }
  };

  return (
    <div className="modal-overlay" role="dialog" aria-modal="true" aria-labelledby="history-modal-title">
      <div className="modal-content history-modal-content">
        {/* Header */}
        <div className="rfq-view-header">
          <div className="rfq-view-title-block">
            <div id="history-modal-title" className="rfq-view-title">📋 RFQ History</div>
            <div className="rfq-view-subtitle">{departmentName}</div>
          </div>
          <div className="rfq-header-actions">
            {rfqs.length > 0 && (
              <button
                type="button"
                className="btn-secondary"
                onClick={handleToggleAll}
                style={{ marginRight: '8px' }}
              >
                {expandedIds.size === rfqs.length ? 'Collapse All' : 'Expand All'}
              </button>
            )}
            <button type="button" className="btn-secondary" onClick={onClose}>
              ✕ Close
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="rfq-view-body history-modal-body">
          {loading ? (
            <div style={{ textAlign: 'center', padding: '3rem', color: 'var(--clr-text-faint)' }}>
              <div className="pricing-loading" style={{ margin: '0 auto 1rem', width: 32, height: 32 }} />
              <div>Loading RFQ history…</div>
            </div>
          ) : error ? (
            <div className="error-banner" role="alert">
              <span className="error-banner-icon">⚠</span>
              <div>
                <div style={{ fontWeight: 600, marginBottom: 4 }}>Failed to load history</div>
                <div>{error}</div>
                <button
                  type="button"
                  style={{ marginTop: 8, background: 'none', border: '1px solid #fca5a5', borderRadius: 6, color: '#fca5a5', padding: '4px 12px', cursor: 'pointer', fontSize: '0.8rem' }}
                  onClick={fetchHistory}
                >
                  Retry
                </button>
              </div>
            </div>
          ) : rfqs.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '3rem', color: 'var(--clr-text-faint)' }}>
              <div style={{ fontSize: '2.5rem', marginBottom: '1rem' }}>📭</div>
              <div style={{ fontWeight: 500 }}>No RFQs generated yet</div>
              <div style={{ fontSize: '0.8rem', marginTop: '0.25rem' }}>RFQs you create for {departmentName} will appear here.</div>
            </div>
          ) : (
            <div className="history-list">
              {rfqs.map(rfq => {
                const isExpanded = expandedIds.has(rfq.id);
                const isLoading = actionLoading[rfq.id];
                const isExpired = rfq.status === 'expired';

                return (
                  <div
                    key={rfq.id}
                    className={`history-card${isExpanded ? ' expanded' : ''}${isExpired ? ' expired' : ''}`}
                  >
                    {/* Summary Row (Header) */}
                    <div className="history-card-header" onClick={() => toggleExpand(rfq.id)}>
                      <div className="history-card-meta">
                        <div className="history-card-id">{rfq.id}</div>
                        <div className="history-card-contact">Contact: <strong>{rfq.contactName}</strong></div>
                      </div>
                      <div className="history-card-date">{fmtDate(rfq.createdAt)}</div>
                      <div className="history-card-status">
                        <span className={`status-badge status-${rfq.status}`} style={{ margin: 0 }}>
                          {rfq.status === 'active' ? '● Active' : '⚠ Expired'}
                        </span>
                      </div>
                      <div className="history-card-total">{fmt(rfq.pricing.finalTotal)}</div>
                      <div className="history-card-chevron">
                        {isExpanded ? '▲' : '▼'}
                      </div>
                    </div>

                    {/* Detailed Accordion Panel */}
                    {isExpanded && (
                      <div className="history-card-content fade-in">
                        {isLoading ? (
                          <div style={{ textAlign: 'center', padding: '2rem' }}>
                            <div className="pricing-loading" style={{ margin: '0 auto', width: 24, height: 24 }} />
                          </div>
                        ) : (
                          <>
                            {/* Items inline table */}
                            <div className="history-items-section">
                              <div className="history-section-title">Line Items</div>
                              <table className="history-table">
                                <thead>
                                  <tr>
                                    <th>SKU</th>
                                    <th>Description</th>
                                    <th>Qty</th>
                                    <th>Unit Price</th>
                                    <th style={{ textAlign: 'right' }}>Subtotal</th>
                                  </tr>
                                </thead>
                                <tbody>
                                  {rfq.lineItems.map(item => (
                                    <tr key={item.sku}>
                                      <td className="monospace-td">{item.sku}</td>
                                      <td>{item.name}</td>
                                      <td>{item.qty}</td>
                                      <td>{fmt(item.unitBasePrice)}</td>
                                      <td style={{ textAlign: 'right', fontWeight: 600 }}>{fmt(item.lineSubtotal)}</td>
                                    </tr>
                                  ))}
                                </tbody>
                              </table>
                            </div>

                            {/* Summary Totals */}
                            <div className="history-totals-grid">
                              <div className="history-total-row">
                                <span>Subtotal</span>
                                <span>{fmt(rfq.pricing.lineSubtotal)}</span>
                              </div>
                              <div className="history-total-row discount">
                                <span>Discounts</span>
                                <span>−{fmt(rfq.pricing.contractDiscountAmount + rfq.pricing.bundleDiscountAmount)}</span>
                              </div>
                              <div className="history-total-row surcharge">
                                <span>Surcharges</span>
                                <span>+{fmt(rfq.pricing.surchargeAmount)}</span>
                              </div>
                              <div className="history-total-row final">
                                <span>Final Total</span>
                                <span>{fmt(rfq.pricing.finalTotal)}</span>
                              </div>
                            </div>

                            {/* Actions bar inside expanded view */}
                            <div className="history-card-actions">
                              <button
                                type="button"
                                className="btn-print"
                                onClick={() => onViewRFQ(rfq.id)}
                              >
                                🖨 View &amp; Print
                              </button>

                              {isExpired && (
                                <button
                                  type="button"
                                  className="btn-proceed"
                                  onClick={(e) => handleRegenerate(e, rfq)}
                                  style={{ padding: '8px 16px', fontSize: '0.85rem' }}
                                >
                                  🔄 Regenerate RFQ
                                </button>
                              )}

                              <button
                                type="button"
                                className="btn-remove-catalog"
                                onClick={(e) => handleDelete(e, rfq.id)}
                                style={{ marginLeft: 'auto' }}
                              >
                                🗑 Delete
                              </button>
                            </div>
                          </>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
