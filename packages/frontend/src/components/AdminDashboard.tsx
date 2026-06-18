import { useState, useEffect, useCallback } from 'react';
import type { Department, Equipment, RateConfig, RFQ } from '@rfq-portal/shared';
import { api } from '../api/client';

// ─── Auth helpers ─────────────────────────────────────────────────────────────
const SESSION_KEY = 'rfq_admin_token';
const ADMIN_CREDENTIALS = { username: 'admin', password: 'admin123' };

function isLoggedIn(): boolean {
  return sessionStorage.getItem(SESSION_KEY) === 'authenticated';
}
function login(u: string, p: string): boolean {
  if (u === ADMIN_CREDENTIALS.username && p === ADMIN_CREDENTIALS.password) {
    sessionStorage.setItem(SESSION_KEY, 'authenticated');
    return true;
  }
  return false;
}
function logout(): void {
  sessionStorage.removeItem(SESSION_KEY);
}

// ─── Formatters ───────────────────────────────────────────────────────────────
function fmt(n: number) {
  return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(n);
}
function fmtDate(iso: string) {
  return new Intl.DateTimeFormat('en-US', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(iso));
}
function pct(n: number) { return `${(n * 100).toFixed(1)}%`; }

const EQUIPMENT_CATEGORIES = ['hoses', 'nozzles', 'protective_gear', 'breathing_apparatus', 'tools'] as const;
const CONTRACT_TIERS = ['federal', 'state', 'municipal'] as const;

type AdminTab = 'departments' | 'equipment' | 'rates' | 'rfqs';

// ─── Login Screen ─────────────────────────────────────────────────────────────
function LoginScreen({ onLogin }: { onLogin: () => void }) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    setTimeout(() => {
      if (login(username, password)) {
        onLogin();
      } else {
        setError('Invalid credentials. Please try again.');
      }
      setLoading(false);
    }, 400);
  };

  return (
    <div className="admin-login-overlay">
      <div className="admin-login-card">
        <div className="admin-login-header">
          <div className="admin-login-icon">🔐</div>
          <div className="admin-login-title">Admin Portal</div>
          <div className="admin-login-subtitle">HEN Technologies · RFQ Management</div>
        </div>
        <form className="admin-login-form" onSubmit={handleSubmit}>
          {error && (
            <div className="admin-error-banner" role="alert">
              <span>⚠</span> {error}
            </div>
          )}
          <div className="admin-field-group">
            <label htmlFor="admin-username" className="admin-field-label">Username</label>
            <input
              id="admin-username"
              type="text"
              className="admin-field-input"
              value={username}
              onChange={e => setUsername(e.target.value)}
              placeholder="admin"
              autoComplete="username"
              required
            />
          </div>
          <div className="admin-field-group">
            <label htmlFor="admin-password" className="admin-field-label">Password</label>
            <input
              id="admin-password"
              type="password"
              className="admin-field-input"
              value={password}
              onChange={e => setPassword(e.target.value)}
              placeholder="••••••••"
              autoComplete="current-password"
              required
            />
          </div>
          <button
            id="btn-admin-login"
            type="submit"
            className="btn-admin-login"
            disabled={loading}
          >
            {loading ? '⏳ Authenticating…' : '🔑 Login'}
          </button>
        </form>
      </div>
    </div>
  );
}

// ─── Departments Tab ──────────────────────────────────────────────────────────
function DepartmentsTab() {
  const [departments, setDepartments] = useState<Department[]>([]);
  const [loading, setLoading] = useState(true);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editValues, setEditValues] = useState<Partial<Department>>({});
  const [creating, setCreating] = useState(false);
  const [newDept, setNewDept] = useState<Department>({ id: '', name: '', state: '', contractTier: 'state' });
  const [saveError, setSaveError] = useState('');
  const [saveLoading, setSaveLoading] = useState(false);

  const load = useCallback(() => {
    setLoading(true);
    api.getDepartments()
      .then(setDepartments)
      .catch(console.error)
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => { load(); }, [load]);

  const startEdit = (dept: Department) => {
    setEditingId(dept.id);
    setEditValues({ name: dept.name, state: dept.state, contractTier: dept.contractTier });
    setSaveError('');
  };

  const cancelEdit = () => { setEditingId(null); setSaveError(''); };

  const saveEdit = async (id: string) => {
    setSaveLoading(true);
    setSaveError('');
    try {
      await api.updateDepartment(id, editValues);
      setEditingId(null);
      load();
    } catch (err) {
      setSaveError((err as Error).message);
    } finally {
      setSaveLoading(false);
    }
  };

  const deleteDept = async (id: string) => {
    if (!window.confirm('Delete this department? This cannot be undone.')) return;
    try {
      await api.deleteDepartment(id);
      load();
    } catch (err) {
      alert((err as Error).message);
    }
  };

  const createDept = async () => {
    setSaveLoading(true);
    setSaveError('');
    try {
      await api.createDepartment(newDept);
      setCreating(false);
      setNewDept({ id: '', name: '', state: '', contractTier: 'state' });
      load();
    } catch (err) {
      setSaveError((err as Error).message);
    } finally {
      setSaveLoading(false);
    }
  };

  return (
    <div className="admin-tab-content">
      <div className="admin-tab-header">
        <h2 className="admin-tab-title">🏛️ Departments</h2>
        <button className="btn-admin-create" onClick={() => { setCreating(true); setSaveError(''); }}>
          + New Department
        </button>
      </div>

      {saveError && <div className="admin-error-banner">{saveError}</div>}

      {creating && (
        <div className="admin-create-card">
          <div className="admin-create-title">New Department</div>
          <div className="admin-form-grid">
            <div className="admin-field-group">
              <label className="admin-field-label">Department ID</label>
              <input className="admin-field-input" placeholder="e.g. dept-004" value={newDept.id} onChange={e => setNewDept(p => ({ ...p, id: e.target.value }))} />
            </div>
            <div className="admin-field-group">
              <label className="admin-field-label">Name</label>
              <input className="admin-field-input" placeholder="e.g. Miami Fire Dept" value={newDept.name} onChange={e => setNewDept(p => ({ ...p, name: e.target.value }))} />
            </div>
            <div className="admin-field-group">
              <label className="admin-field-label">State (2-letter code)</label>
              <input className="admin-field-input" placeholder="e.g. FL" maxLength={2} value={newDept.state} onChange={e => setNewDept(p => ({ ...p, state: e.target.value.toUpperCase() }))} />
            </div>
            <div className="admin-field-group">
              <label className="admin-field-label">Contract Tier</label>
              <select className="admin-field-input" value={newDept.contractTier} onChange={e => setNewDept(p => ({ ...p, contractTier: e.target.value as Department['contractTier'] }))}>
                {CONTRACT_TIERS.map(t => <option key={t} value={t}>{t.charAt(0).toUpperCase() + t.slice(1)}</option>)}
              </select>
            </div>
          </div>
          <div className="admin-create-actions">
            <button className="btn-admin-save" onClick={createDept} disabled={saveLoading}>
              {saveLoading ? 'Saving…' : '✓ Create'}
            </button>
            <button className="btn-admin-cancel" onClick={() => { setCreating(false); setSaveError(''); }}>
              Cancel
            </button>
          </div>
        </div>
      )}

      {loading ? (
        <div className="admin-loading">Loading departments…</div>
      ) : (
        <div className="admin-table-wrap">
          <table className="admin-table">
            <thead>
              <tr>
                <th>ID</th><th>Name</th><th>State</th><th>Contract Tier</th><th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {departments.map(dept => (
                <tr key={dept.id}>
                  <td className="monospace-td">{dept.id}</td>
                  {editingId === dept.id ? (
                    <>
                      <td><input className="admin-inline-input" value={editValues.name ?? ''} onChange={e => setEditValues(p => ({ ...p, name: e.target.value }))} /></td>
                      <td><input className="admin-inline-input" style={{ width: 60 }} maxLength={2} value={editValues.state ?? ''} onChange={e => setEditValues(p => ({ ...p, state: e.target.value.toUpperCase() }))} /></td>
                      <td>
                        <select className="admin-inline-input" value={editValues.contractTier} onChange={e => setEditValues(p => ({ ...p, contractTier: e.target.value as Department['contractTier'] }))}>
                          {CONTRACT_TIERS.map(t => <option key={t} value={t}>{t}</option>)}
                        </select>
                      </td>
                      <td className="admin-table-actions">
                        <button className="btn-admin-save-sm" onClick={() => saveEdit(dept.id)} disabled={saveLoading}>✓</button>
                        <button className="btn-admin-cancel-sm" onClick={cancelEdit}>✕</button>
                      </td>
                    </>
                  ) : (
                    <>
                      <td>{dept.name}</td>
                      <td><span className="badge badge-state">📍 {dept.state}</span></td>
                      <td><span className={`badge badge-tier-${dept.contractTier}`}>{dept.contractTier}</span></td>
                      <td className="admin-table-actions">
                        <button className="btn-admin-edit" onClick={() => startEdit(dept)}>✏️ Edit</button>
                        <button className="btn-admin-delete" onClick={() => deleteDept(dept.id)}>🗑</button>
                      </td>
                    </>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

// ─── Equipment Tab ────────────────────────────────────────────────────────────
function EquipmentTab() {
  const [equipment, setEquipment] = useState<Equipment[]>([]);
  const [loading, setLoading] = useState(true);
  const [editingSku, setEditingSku] = useState<string | null>(null);
  const [editValues, setEditValues] = useState<Partial<Equipment>>({});
  const [creating, setCreating] = useState(false);
  const [newEq, setNewEq] = useState<Equipment>({ sku: '', name: '', category: 'hoses', basePrice: 0, description: '' });
  const [saveError, setSaveError] = useState('');
  const [saveLoading, setSaveLoading] = useState(false);

  const load = useCallback(() => {
    setLoading(true);
    api.getEquipment()
      .then(setEquipment)
      .catch(console.error)
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => { load(); }, [load]);

  const startEdit = (eq: Equipment) => {
    setEditingSku(eq.sku);
    setEditValues({ name: eq.name, category: eq.category, basePrice: eq.basePrice, description: eq.description });
    setSaveError('');
  };

  const saveEdit = async (sku: string) => {
    setSaveLoading(true);
    setSaveError('');
    try {
      await api.updateEquipment(sku, editValues);
      setEditingSku(null);
      load();
    } catch (err) {
      setSaveError((err as Error).message);
    } finally {
      setSaveLoading(false);
    }
  };

  const deleteEq = async (sku: string) => {
    if (!window.confirm(`Delete equipment SKU "${sku}"? This cannot be undone.`)) return;
    try {
      await api.deleteEquipment(sku);
      load();
    } catch (err) {
      alert((err as Error).message);
    }
  };

  const createEq = async () => {
    setSaveLoading(true);
    setSaveError('');
    try {
      await api.createEquipment(newEq);
      setCreating(false);
      setNewEq({ sku: '', name: '', category: 'hoses', basePrice: 0, description: '' });
      load();
    } catch (err) {
      setSaveError((err as Error).message);
    } finally {
      setSaveLoading(false);
    }
  };

  return (
    <div className="admin-tab-content">
      <div className="admin-tab-header">
        <h2 className="admin-tab-title">🧰 Equipment Catalog</h2>
        <button className="btn-admin-create" onClick={() => { setCreating(true); setSaveError(''); }}>
          + New Item
        </button>
      </div>

      {saveError && <div className="admin-error-banner">{saveError}</div>}

      {creating && (
        <div className="admin-create-card">
          <div className="admin-create-title">New Equipment Item</div>
          <div className="admin-form-grid">
            <div className="admin-field-group">
              <label className="admin-field-label">SKU</label>
              <input className="admin-field-input" placeholder="e.g. GEAR-BOOTS-1" value={newEq.sku} onChange={e => setNewEq(p => ({ ...p, sku: e.target.value }))} />
            </div>
            <div className="admin-field-group">
              <label className="admin-field-label">Name</label>
              <input className="admin-field-input" placeholder="e.g. Steel Toe Boots" value={newEq.name} onChange={e => setNewEq(p => ({ ...p, name: e.target.value }))} />
            </div>
            <div className="admin-field-group">
              <label className="admin-field-label">Category</label>
              <select className="admin-field-input" value={newEq.category} onChange={e => setNewEq(p => ({ ...p, category: e.target.value as Equipment['category'] }))}>
                {EQUIPMENT_CATEGORIES.map(c => <option key={c} value={c}>{c.replace(/_/g, ' ')}</option>)}
              </select>
            </div>
            <div className="admin-field-group">
              <label className="admin-field-label">Base Price (USD)</label>
              <input className="admin-field-input" type="number" min="0.01" step="0.01" placeholder="149.99" value={newEq.basePrice || ''} onChange={e => setNewEq(p => ({ ...p, basePrice: parseFloat(e.target.value) || 0 }))} />
            </div>
            <div className="admin-field-group" style={{ gridColumn: '1 / -1' }}>
              <label className="admin-field-label">Description (optional)</label>
              <textarea className="admin-field-input" rows={2} placeholder="Brief description…" value={newEq.description ?? ''} onChange={e => setNewEq(p => ({ ...p, description: e.target.value }))} />
            </div>
          </div>
          <div className="admin-create-actions">
            <button className="btn-admin-save" onClick={createEq} disabled={saveLoading}>
              {saveLoading ? 'Saving…' : '✓ Create'}
            </button>
            <button className="btn-admin-cancel" onClick={() => { setCreating(false); setSaveError(''); }}>
              Cancel
            </button>
          </div>
        </div>
      )}

      {loading ? (
        <div className="admin-loading">Loading equipment…</div>
      ) : (
        <div className="admin-table-wrap">
          <table className="admin-table">
            <thead>
              <tr>
                <th>SKU</th><th>Name</th><th>Category</th><th>Base Price</th><th>Description</th><th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {equipment.map(eq => (
                <tr key={eq.sku}>
                  <td className="monospace-td">{eq.sku}</td>
                  {editingSku === eq.sku ? (
                    <>
                      <td><input className="admin-inline-input" value={editValues.name ?? ''} onChange={e => setEditValues(p => ({ ...p, name: e.target.value }))} /></td>
                      <td>
                        <select className="admin-inline-input" value={editValues.category} onChange={e => setEditValues(p => ({ ...p, category: e.target.value as Equipment['category'] }))}>
                          {EQUIPMENT_CATEGORIES.map(c => <option key={c} value={c}>{c.replace(/_/g, ' ')}</option>)}
                        </select>
                      </td>
                      <td><input className="admin-inline-input" type="number" style={{ width: 90 }} min="0.01" step="0.01" value={editValues.basePrice ?? ''} onChange={e => setEditValues(p => ({ ...p, basePrice: parseFloat(e.target.value) || 0 }))} /></td>
                      <td><input className="admin-inline-input" value={editValues.description ?? ''} onChange={e => setEditValues(p => ({ ...p, description: e.target.value }))} /></td>
                      <td className="admin-table-actions">
                        <button className="btn-admin-save-sm" onClick={() => saveEdit(eq.sku)} disabled={saveLoading}>✓</button>
                        <button className="btn-admin-cancel-sm" onClick={() => setEditingSku(null)}>✕</button>
                      </td>
                    </>
                  ) : (
                    <>
                      <td>{eq.name}</td>
                      <td style={{ textTransform: 'capitalize' }}>{eq.category.replace(/_/g, ' ')}</td>
                      <td style={{ fontWeight: 600, color: 'var(--clr-accent)' }}>{fmt(eq.basePrice)}</td>
                      <td className="admin-desc-cell">{eq.description ?? '—'}</td>
                      <td className="admin-table-actions">
                        <button className="btn-admin-edit" onClick={() => startEdit(eq)}>✏️ Edit</button>
                        <button className="btn-admin-delete" onClick={() => deleteEq(eq.sku)}>🗑</button>
                      </td>
                    </>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

// ─── Rates Tab ────────────────────────────────────────────────────────────────
function RatesTab() {
  const [rates, setRates] = useState<RateConfig | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState('');
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [newStateCode, setNewStateCode] = useState('');
  const [newStateRate, setNewStateRate] = useState('');

  useEffect(() => {
    api.getRates().then(setRates).catch(console.error).finally(() => setLoading(false));
  }, []);

  const save = async () => {
    if (!rates) return;
    setSaving(true);
    setSaveError('');
    setSaveSuccess(false);
    try {
      await api.updateRates(rates);
      setSaveSuccess(true);
      setTimeout(() => setSaveSuccess(false), 3000);
    } catch (err) {
      setSaveError((err as Error).message);
    } finally {
      setSaving(false);
    }
  };

  const updateTierDiscount = (tier: string, val: string) => {
    const num = parseFloat(val);
    setRates(prev => prev ? ({ ...prev, contractTierDiscounts: { ...prev.contractTierDiscounts, [tier]: isNaN(num) ? 0 : num } }) : prev);
  };

  const updateStateSurcharge = (state: string, val: string) => {
    const num = parseFloat(val);
    setRates(prev => prev ? ({ ...prev, stateSurcharges: { ...prev.stateSurcharges, [state]: isNaN(num) ? 0 : num } }) : prev);
  };

  const removeStateSurcharge = (state: string) => {
    setRates(prev => {
      if (!prev) return prev;
      const next = { ...prev.stateSurcharges };
      delete next[state];
      return { ...prev, stateSurcharges: next };
    });
  };

  const addStateSurcharge = () => {
    const code = newStateCode.trim().toUpperCase();
    const num = parseFloat(newStateRate);
    if (!code || code.length !== 2 || isNaN(num)) return;
    setRates(prev => prev ? ({ ...prev, stateSurcharges: { ...prev.stateSurcharges, [code]: num } }) : prev);
    setNewStateCode('');
    setNewStateRate('');
  };

  if (loading) return <div className="admin-loading">Loading rates…</div>;
  if (!rates) return <div className="admin-error-banner">Failed to load rates.</div>;

  return (
    <div className="admin-tab-content">
      <div className="admin-tab-header">
        <h2 className="admin-tab-title">💰 Pricing Rates</h2>
        <button className="btn-admin-save" onClick={save} disabled={saving}>
          {saving ? 'Saving…' : '💾 Save All Changes'}
        </button>
      </div>

      {saveError && <div className="admin-error-banner">{saveError}</div>}
      {saveSuccess && <div className="admin-success-banner">✓ Rates saved successfully!</div>}

      <div className="admin-rates-grid">
        {/* Contract Tier Discounts */}
        <div className="admin-rates-card">
          <div className="admin-rates-card-title">📋 Contract Tier Discounts</div>
          <p className="admin-rates-description">Applied as a percentage off the line subtotal based on the department's contract tier.</p>
          {Object.entries(rates.contractTierDiscounts).map(([tier, rate]) => (
            <div key={tier} className="admin-rates-row">
              <label className="admin-rates-label" style={{ textTransform: 'capitalize' }}>{tier}</label>
              <div className="admin-rates-input-wrap">
                <input
                  type="number"
                  className="admin-rates-input"
                  min="0" max="1" step="0.01"
                  value={rate}
                  onChange={e => updateTierDiscount(tier, e.target.value)}
                />
                <span className="admin-rates-badge">{pct(rate)}</span>
              </div>
            </div>
          ))}
        </div>

        {/* Bundle Discount */}
        <div className="admin-rates-card">
          <div className="admin-rates-card-title">🎁 Bundle Discount</div>
          <p className="admin-rates-description">Applied when a cart contains items from {rates.bundleCategoryThreshold}+ distinct categories.</p>
          <div className="admin-rates-row">
            <label className="admin-rates-label">Discount Rate</label>
            <div className="admin-rates-input-wrap">
              <input
                type="number"
                className="admin-rates-input"
                min="0" max="1" step="0.01"
                value={rates.bundleDiscount}
                onChange={e => setRates(p => p ? ({ ...p, bundleDiscount: parseFloat(e.target.value) || 0 }) : p)}
              />
              <span className="admin-rates-badge">{pct(rates.bundleDiscount)}</span>
            </div>
          </div>
          <div className="admin-rates-row">
            <label className="admin-rates-label">Min. Category Threshold</label>
            <div className="admin-rates-input-wrap">
              <input
                type="number"
                className="admin-rates-input"
                min="1" step="1"
                value={rates.bundleCategoryThreshold}
                onChange={e => setRates(p => p ? ({ ...p, bundleCategoryThreshold: parseInt(e.target.value) || 1 }) : p)}
              />
              <span className="admin-rates-badge">{rates.bundleCategoryThreshold} cats</span>
            </div>
          </div>
        </div>

        {/* State Surcharges */}
        <div className="admin-rates-card admin-rates-card-wide">
          <div className="admin-rates-card-title">🗺️ State Freight & Tax Surcharges</div>
          <p className="admin-rates-description">Applied after all discounts based on the department's state.</p>
          {Object.entries(rates.stateSurcharges).map(([state, rate]) => (
            <div key={state} className="admin-rates-row">
              <label className="admin-rates-label">{state}</label>
              <div className="admin-rates-input-wrap">
                <input
                  type="number"
                  className="admin-rates-input"
                  min="0" max="1" step="0.001"
                  value={rate}
                  onChange={e => updateStateSurcharge(state, e.target.value)}
                />
                <span className="admin-rates-badge">{pct(rate)}</span>
                <button className="btn-admin-delete-sm" onClick={() => removeStateSurcharge(state)} title="Remove state">✕</button>
              </div>
            </div>
          ))}
          <div className="admin-rates-row admin-rates-add-row">
            <input
              className="admin-rates-input" style={{ width: 64 }}
              placeholder="State" maxLength={2}
              value={newStateCode}
              onChange={e => setNewStateCode(e.target.value.toUpperCase())}
            />
            <input
              className="admin-rates-input"
              type="number" placeholder="Rate (0–1)" min="0" max="1" step="0.001"
              value={newStateRate}
              onChange={e => setNewStateRate(e.target.value)}
            />
            <button className="btn-admin-save-sm" onClick={addStateSurcharge}>+ Add State</button>
          </div>
        </div>
      </div>
    </div>
  );
}

// ─── RFQs Tab ─────────────────────────────────────────────────────────────────
type SortMode = 'recent' | 'value-desc' | 'value-asc' | 'dept-az' | 'status';

function RFQsTab() {
  const [rfqs, setRfqs] = useState<RFQ[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [sortMode, setSortMode] = useState<SortMode>('recent');
  const [expandedIds, setExpandedIds] = useState<Set<string>>(new Set());
  const [deleteLoading, setDeleteLoading] = useState<Record<string, boolean>>({});

  const load = useCallback(() => {
    setLoading(true);
    api.getRFQs()
      .then(setRfqs)
      .catch(console.error)
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => { load(); }, [load]);

  const toggleExpand = (id: string) => {
    setExpandedIds(prev => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });
  };

  const handleDelete = async (id: string) => {
    if (!window.confirm('Delete this RFQ permanently?')) return;
    setDeleteLoading(p => ({ ...p, [id]: true }));
    try {
      await api.deleteRFQ(id);
      load();
    } catch (err) {
      alert((err as Error).message);
    } finally {
      setDeleteLoading(p => ({ ...p, [id]: false }));
    }
  };

  const filtered = rfqs.filter(r => {
    const q = search.toLowerCase();
    return !q || r.id.toLowerCase().includes(q) || r.contactName.toLowerCase().includes(q) || r.departmentName.toLowerCase().includes(q);
  });

  const sorted = [...filtered].sort((a, b) => {
    switch (sortMode) {
      case 'value-desc': return b.pricing.finalTotal - a.pricing.finalTotal;
      case 'value-asc':  return a.pricing.finalTotal - b.pricing.finalTotal;
      case 'dept-az':    return a.departmentName.localeCompare(b.departmentName);
      case 'status':     return a.status === b.status ? 0 : a.status === 'active' ? -1 : 1;
      default:           return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    }
  });

  return (
    <div className="admin-tab-content">
      <div className="admin-tab-header">
        <h2 className="admin-tab-title">📋 All RFQs</h2>
        <span className="admin-rfq-count">{sorted.length} record{sorted.length !== 1 ? 's' : ''}</span>
      </div>

      <div className="admin-rfqs-controls">
        <input
          className="admin-search-input"
          placeholder="🔍 Search by RFQ ID, contact, or department…"
          value={search}
          onChange={e => setSearch(e.target.value)}
        />
        <select className="admin-sort-select" value={sortMode} onChange={e => setSortMode(e.target.value as SortMode)}>
          <option value="recent">🕒 Recently Created</option>
          <option value="value-desc">💰 Value: High to Low</option>
          <option value="value-asc">💸 Value: Low to High</option>
          <option value="dept-az">🏛️ Department A–Z</option>
          <option value="status">⚡ Status (Active First)</option>
        </select>
      </div>

      {loading ? (
        <div className="admin-loading">Loading RFQs…</div>
      ) : sorted.length === 0 ? (
        <div className="admin-empty-state">
          <div style={{ fontSize: '2.5rem', marginBottom: '0.5rem' }}>📭</div>
          <div>No RFQs found{search ? ' for this search' : ''}.</div>
        </div>
      ) : (
        <div className="admin-rfq-list">
          {sorted.map(rfq => {
            const isExpanded = expandedIds.has(rfq.id);
            const isExpired = rfq.status === 'expired';
            return (
              <div key={rfq.id} className={`admin-rfq-card${isExpired ? ' expired' : ''}${isExpanded ? ' expanded' : ''}`}>
                <div className="admin-rfq-card-header" onClick={() => toggleExpand(rfq.id)}>
                  <div className="admin-rfq-meta">
                    <span className="admin-rfq-id">{rfq.id}</span>
                    <span className="admin-rfq-dept">{rfq.departmentName}</span>
                    <span className="admin-rfq-contact">👤 {rfq.contactName}</span>
                  </div>
                  <div className="admin-rfq-right">
                    <span className={`status-badge status-${rfq.status}`} style={{ margin: 0 }}>
                      {rfq.status === 'active' ? '● Active' : '⚠ Expired'}
                    </span>
                    <span className="admin-rfq-date">{fmtDate(rfq.createdAt)}</span>
                    <span className="admin-rfq-total">{fmt(rfq.pricing.finalTotal)}</span>
                    <span className="admin-rfq-chevron">{isExpanded ? '▲' : '▼'}</span>
                  </div>
                </div>

                {isExpanded && (
                  <div className="admin-rfq-detail fade-in">
                    <div className="admin-rfq-detail-meta">
                      <span>📍 State: <strong>{rfq.departmentState}</strong></span>
                      <span>📅 Valid Until: <strong>{fmtDate(rfq.expiresAt)}</strong></span>
                      <span>🧾 Items: <strong>{rfq.lineItems.length}</strong></span>
                    </div>
                    <table className="admin-table" style={{ marginBottom: '1rem' }}>
                      <thead>
                        <tr>
                          <th>SKU</th><th>Name</th><th>Qty</th><th>Unit Price</th><th>Subtotal</th>
                        </tr>
                      </thead>
                      <tbody>
                        {rfq.lineItems.map(item => (
                          <tr key={item.sku}>
                            <td className="monospace-td">{item.sku}</td>
                            <td>{item.name}</td>
                            <td>{item.qty}</td>
                            <td>{fmt(item.unitBasePrice)}</td>
                            <td style={{ fontWeight: 600 }}>{fmt(item.lineSubtotal)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                    <div className="admin-rfq-totals">
                      <div className="admin-rfq-total-row">Line Subtotal <span>{fmt(rfq.pricing.lineSubtotal)}</span></div>
                      <div className="admin-rfq-total-row discount">Contract Discount ({pct(rfq.pricing.contractDiscountRate)}) <span>−{fmt(rfq.pricing.contractDiscountAmount)}</span></div>
                      {rfq.pricing.bundleDiscountEligible && (
                        <div className="admin-rfq-total-row discount">Bundle Discount ({pct(rfq.pricing.bundleDiscountRate)}) <span>−{fmt(rfq.pricing.bundleDiscountAmount)}</span></div>
                      )}
                      <div className="admin-rfq-total-row surcharge">Surcharge ({pct(rfq.pricing.surchargeRate)}) <span>+{fmt(rfq.pricing.surchargeAmount)}</span></div>
                      <div className="admin-rfq-total-row final">Final Total <span>{fmt(rfq.pricing.finalTotal)}</span></div>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '0.75rem' }}>
                      <button
                        className="btn-admin-delete"
                        onClick={() => handleDelete(rfq.id)}
                        disabled={deleteLoading[rfq.id]}
                      >
                        {deleteLoading[rfq.id] ? 'Deleting…' : '🗑 Delete RFQ'}
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

// ─── Main Admin Dashboard ─────────────────────────────────────────────────────
interface Props {
  onExit: () => void;
}

export default function AdminDashboard({ onExit }: Props) {
  const [authenticated, setAuthenticated] = useState(isLoggedIn());
  const [activeTab, setActiveTab] = useState<AdminTab>('departments');
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);

  const handleLogout = () => {
    logout();
    setAuthenticated(false);
  };

  if (!authenticated) {
    return <LoginScreen onLogin={() => setAuthenticated(true)} />;
  }

  const tabs: { id: AdminTab; label: string; icon: string }[] = [
    { id: 'departments', label: 'Departments', icon: '🏛️' },
    { id: 'equipment',   label: 'Equipment',   icon: '🧰' },
    { id: 'rates',       label: 'Rates',        icon: '💰' },
    { id: 'rfqs',        label: 'RFQs',         icon: '📋' },
  ];

  return (
    <div className="admin-layout">
      {/* Sidebar */}
      <aside className={`admin-sidebar${sidebarCollapsed ? ' collapsed' : ''}`}>
        <div className="admin-sidebar-header">
          <div className="admin-sidebar-logo">
            <span className="admin-sidebar-logo-icon">🔐</span>
            {!sidebarCollapsed && <span className="admin-sidebar-logo-text">Admin Panel</span>}
          </div>
          <button
            className="admin-sidebar-toggle"
            onClick={() => setSidebarCollapsed(p => !p)}
            title={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            {sidebarCollapsed ? '›' : '‹'}
          </button>
        </div>

        <nav className="admin-sidebar-nav">
          {tabs.map(tab => (
            <button
              key={tab.id}
              id={`admin-tab-${tab.id}`}
              className={`admin-nav-item${activeTab === tab.id ? ' active' : ''}`}
              onClick={() => setActiveTab(tab.id)}
              title={sidebarCollapsed ? tab.label : undefined}
            >
              <span className="admin-nav-icon">{tab.icon}</span>
              {!sidebarCollapsed && <span className="admin-nav-label">{tab.label}</span>}
            </button>
          ))}
        </nav>

        <div className="admin-sidebar-footer">
          <button
            className="admin-nav-item admin-nav-back"
            onClick={onExit}
            title={sidebarCollapsed ? 'Back to Portal' : undefined}
          >
            <span className="admin-nav-icon">←</span>
            {!sidebarCollapsed && <span className="admin-nav-label">Back to Portal</span>}
          </button>
          <button
            className="admin-nav-item admin-nav-logout"
            onClick={handleLogout}
            title={sidebarCollapsed ? 'Logout' : undefined}
          >
            <span className="admin-nav-icon">🚪</span>
            {!sidebarCollapsed && <span className="admin-nav-label">Logout</span>}
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <main className="admin-main">
        <div className="admin-topbar">
          <div className="admin-topbar-title">
            {tabs.find(t => t.id === activeTab)?.icon} {tabs.find(t => t.id === activeTab)?.label}
          </div>
          <div className="admin-topbar-user">
            <span className="admin-user-badge">👤 admin</span>
          </div>
        </div>

        <div className="admin-content-area">
          {activeTab === 'departments' && <DepartmentsTab />}
          {activeTab === 'equipment'   && <EquipmentTab />}
          {activeTab === 'rates'       && <RatesTab />}
          {activeTab === 'rfqs'        && <RFQsTab />}
        </div>
      </main>
    </div>
  );
}
