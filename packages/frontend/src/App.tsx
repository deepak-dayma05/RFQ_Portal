import { useReducer, useEffect, useRef, useCallback, useState } from 'react';
import type { Equipment, Department, PricingBreakdown } from '@rfq-portal/shared';
import { api } from './api/client';
import DepartmentSelector from './components/DepartmentSelector';
import EquipmentCatalog from './components/EquipmentCatalog';
import RFQBuilder from './components/RFQBuilder';
import PricingSummary from './components/PricingSummary';
import RFQView from './components/RFQView';
import RFQHistory from './components/RFQHistory';
import AdminDashboard from './components/AdminDashboard';
import './styles/main.css';

// ─── State & Reducer ──────────────────────────────────────────────────────────

interface CartItem { sku: string; qty: number; }

interface AppState {
  selectedDepartmentId: string | null;
  lineItems: CartItem[];
  generatedRFQId: string | null;
  contactName: string;
  currentStep: 1 | 2 | 3;
}

type AppAction =
  | { type: 'SELECT_DEPARTMENT'; departmentId: string }
  | { type: 'ADD_ITEM'; sku: string; qty: number }
  | { type: 'UPDATE_QTY'; sku: string; qty: number }
  | { type: 'REMOVE_ITEM'; sku: string }
  | { type: 'SET_CONTACT'; name: string }
  | { type: 'RFQ_GENERATED'; rfqId: string }
  | { type: 'SET_STEP'; step: 1 | 2 | 3 }
  | { type: 'CLOSE_GENERATED_RFQ' }
  | { type: 'RESET' };

const initialState: AppState = {
  selectedDepartmentId: null,
  lineItems: [],
  generatedRFQId: null,
  contactName: '',
  currentStep: 1,
};

function reducer(state: AppState, action: AppAction): AppState {
  switch (action.type) {
    case 'SELECT_DEPARTMENT': {
      if (state.selectedDepartmentId === action.departmentId) {
        return { ...state, currentStep: 2 };
      }
      return {
        ...state,
        selectedDepartmentId: action.departmentId,
        lineItems: [],
        generatedRFQId: null,
        currentStep: 2,
      };
    }
    case 'ADD_ITEM': {
      const existing = state.lineItems.find(i => i.sku === action.sku);
      if (existing) {
        return { ...state, lineItems: state.lineItems.map(i => i.sku === action.sku ? { ...i, qty: action.qty } : i) };
      }
      return { ...state, lineItems: [...state.lineItems, { sku: action.sku, qty: action.qty }] };
    }
    case 'UPDATE_QTY':
      return { ...state, lineItems: state.lineItems.map(i => i.sku === action.sku ? { ...i, qty: action.qty } : i) };
    case 'REMOVE_ITEM':
      return { ...state, lineItems: state.lineItems.filter(i => i.sku !== action.sku) };
    case 'SET_CONTACT':
      return { ...state, contactName: action.name };
    case 'RFQ_GENERATED':
      return { ...state, generatedRFQId: action.rfqId };
    case 'CLOSE_GENERATED_RFQ':
      return { ...state, generatedRFQId: null };
    case 'SET_STEP':
      // Safety check: Cannot advance to Step 3 if cart is empty
      if (action.step === 3 && state.lineItems.length === 0) {
        return state;
      }
      return { ...state, currentStep: action.step };
    case 'RESET':
      return initialState;
    default:
      return state;
  }
}

// ─── Lightweight SPA Router ───────────────────────────────────────────────────

function usePathname() {
  const [pathname, setPathname] = useState(window.location.pathname);
  useEffect(() => {
    const handler = () => setPathname(window.location.pathname);
    window.addEventListener('popstate', handler);
    return () => window.removeEventListener('popstate', handler);
  }, []);
  return pathname;
}

export function navigateTo(path: string) {
  window.history.pushState({}, '', path);
  window.dispatchEvent(new PopStateEvent('popstate'));
}

// ─── Public Portal (all portal hooks live here, never conditionally skipped) ──

function PublicPortal() {
  const [state, dispatch] = useReducer(reducer, initialState);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [equipment, setEquipment] = useState<Equipment[]>([]);
  const [livePricing, setLivePricing] = useState<PricingBreakdown | null>(null);
  const [pricingLoading, setPricingLoading] = useState(false);
  const [pricingError, setPricingError] = useState<string | null>(null);
  const [contactError, setContactError] = useState('');
  const [generating, setGenerating] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [showHistory, setShowHistory] = useState(false);
  const [viewingRfqId, setViewingRfqId] = useState<string | null>(null);
  const [regeneratedOldTotal, setRegeneratedOldTotal] = useState<number | undefined>(undefined);

  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // ── Build equipment map ────────────────────────────────────────────────────
  const equipmentMap = new Map(equipment.map(eq => [eq.sku, eq]));

  // ── Load initial data ──────────────────────────────────────────────────────
  useEffect(() => {
    Promise.all([api.getDepartments(), api.getEquipment()])
      .then(([depts, eqs]) => { setDepartments(depts); setEquipment(eqs); })
      .catch((err: Error) => setLoadError(err.message));
  }, []);

  // ── Debounced live pricing ─────────────────────────────────────────────────
  const fetchLivePricing = useCallback(() => {
    const { selectedDepartmentId, lineItems } = state;
    if (!selectedDepartmentId || lineItems.length === 0) {
      setLivePricing(null);
      return;
    }

    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(async () => {
      setPricingLoading(true);
      setPricingError(null);
      try {
        const rfq = await api.createRFQ({
          departmentId: selectedDepartmentId,
          contactName:  'Preview',
          lineItems:    lineItems.map(i => ({ sku: i.sku, qty: i.qty })),
          preview:      true,
        });
        setLivePricing(rfq.pricing);
      } catch (err) {
        setPricingError((err as Error).message);
        setLivePricing(null);
      } finally {
        setPricingLoading(false);
      }
    }, 300);
  }, [state.selectedDepartmentId, state.lineItems]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    fetchLivePricing();
    return () => { if (debounceRef.current) clearTimeout(debounceRef.current); };
  }, [fetchLivePricing]);

  // ── Generate RFQ ───────────────────────────────────────────────────────────
  const handleGenerate = async () => {
    if (!state.contactName.trim()) {
      setContactError('Contact name is required');
      return;
    }
    setContactError('');
    setGenerating(true);
    setPricingError(null);
    try {
      const rfq = await api.createRFQ({
        departmentId: state.selectedDepartmentId!,
        contactName:  state.contactName.trim(),
        lineItems:    state.lineItems.map(i => ({ sku: i.sku, qty: i.qty })),
      });
      dispatch({ type: 'RFQ_GENERATED', rfqId: rfq.id });
    } catch (err) {
      setPricingError((err as Error).message);
    } finally {
      setGenerating(false);
    }
  };

  // ── Handle Department Selection with Warning ──────────────────────────────
  const handleDepartmentSelect = (id: string) => {
    if (state.lineItems.length > 0 && id !== state.selectedDepartmentId) {
      const confirmChange = window.confirm(
        'Warning: Changing the department will clear all currently selected items in your RFQ. Do you want to proceed?'
      );
      if (!confirmChange) return;
    }
    dispatch({ type: 'SELECT_DEPARTMENT', departmentId: id });
  };

  const canGenerate = !!state.selectedDepartmentId && state.lineItems.length > 0 && !!livePricing;

  // ─── Render ────────────────────────────────────────────────────────────────
  return (
    <div className="app-container">
      {/* Header */}
      <header className="app-header">
        <div className="header-logo">
          <div className="header-logo-icon">🚒</div>
          <div className="header-logo-text">
            <div className="header-brand">HEN Technologies</div>
            <div className="header-tagline">Fire Equipment Procurement</div>
          </div>
        </div>
        <div className="header-divider" />
        <span className="header-title">RFQ Portal</span>
        <div className="header-right-actions">
          {state.selectedDepartmentId && state.currentStep > 1 && (
            <button
              type="button"
              className="btn-history no-print"
              onClick={() => setShowHistory(true)}
            >
              📋 History
            </button>
          )}
          {state.currentStep === 1 && (
            <button
              id="btn-admin-portal"
              type="button"
              className="btn-admin-portal no-print"
              onClick={() => navigateTo('/admin')}
            >
              🔒 Admin Portal
            </button>
          )}
        </div>
      </header>

      {/* Main */}
      <main className="main-content">
        {loadError && (
          <div className="error-banner" role="alert" style={{ marginBottom: 'var(--space-6)' }}>
            <span className="error-banner-icon">⚠</span>
            <div>
              <strong>Failed to connect to API</strong> — {loadError}
              <br /><span style={{ fontSize: '0.75rem', opacity: 0.8 }}>Make sure the backend is running on port 3001.</span>
            </div>
          </div>
        )}

        {/* Step indicator */}
        <div className="step-indicator" aria-label="Progress">
          <div
            className={`step${state.currentStep > 1 ? ' completed clickable' : state.currentStep === 1 ? ' active' : ''}`}
            onClick={state.currentStep > 1 ? () => dispatch({ type: 'SET_STEP', step: 1 }) : undefined}
          >
            <div className="step-num">{state.currentStep > 1 ? '✓' : '1'}</div>
            <span>Select Department</span>
          </div>
          <div className="step-connector" />
          <div
            className={`step${state.currentStep > 2 ? ' completed clickable' : state.currentStep === 2 ? ' active' : state.selectedDepartmentId ? ' clickable' : ''}`}
            onClick={state.selectedDepartmentId && state.currentStep !== 2 ? () => dispatch({ type: 'SET_STEP', step: 2 }) : undefined}
          >
            <div className="step-num">{state.currentStep > 2 ? '✓' : '2'}</div>
            <span>Add Equipment</span>
          </div>
          <div className="step-connector" />
          <div
            className={`step${state.generatedRFQId ? ' completed' : state.currentStep === 3 ? ' active' : state.selectedDepartmentId && state.lineItems.length > 0 ? ' clickable' : ''}`}
            onClick={state.selectedDepartmentId && state.lineItems.length > 0 && state.currentStep !== 3 ? () => dispatch({ type: 'SET_STEP', step: 3 }) : undefined}
          >
            <div className="step-num">{state.generatedRFQId ? '✓' : '3'}</div>
            <span>Generate RFQ</span>
          </div>
        </div>

        {/* Step 1: Select Department */}
        {state.currentStep === 1 && (
          <div className="step-container fade-in">
            {departments.length === 0 && !loadError ? (
              <div className="section-card">
                <div className="catalog-grid">
                  {[1,2,3].map(i => <div key={i} className="skeleton skeleton-card" style={{ height: 100 }} />)}
                </div>
              </div>
            ) : (
              <DepartmentSelector
                departments={departments}
                selectedId={state.selectedDepartmentId}
                onSelect={handleDepartmentSelect}
              />
            )}
          </div>
        )}

        {/* Step 2: Add Equipment */}
        {state.currentStep === 2 && state.selectedDepartmentId && (
          <div className="step-container fade-in">
            <div className="wizard-actions">
              <button
                type="button"
                className="btn-back-link"
                onClick={() => dispatch({ type: 'SET_STEP', step: 1 })}
              >
                ← Change Department
              </button>
              <button
                type="button"
                className="btn-proceed"
                disabled={state.lineItems.length === 0}
                onClick={() => dispatch({ type: 'SET_STEP', step: 3 })}
              >
                Proceed to Generate RFQ →
              </button>
            </div>

            {equipment.length === 0 ? (
              <div className="section-card">
                <div className="catalog-grid">
                  {[1,2,3,4].map(i => <div key={i} className="skeleton skeleton-card" />)}
                </div>
              </div>
            ) : (
              <EquipmentCatalog
                equipment={equipment}
                cartItems={state.lineItems}
                onAddToRFQ={(sku, qty) => dispatch({ type: 'ADD_ITEM', sku, qty })}
                onQtyChange={(sku, qty) => dispatch({ type: 'UPDATE_QTY', sku, qty })}
                onRemove={sku => dispatch({ type: 'REMOVE_ITEM', sku })}
              />
            )}
          </div>
        )}

        {/* Step 3: Generate RFQ */}
        {state.currentStep === 3 && state.selectedDepartmentId && (
          <div className="step-container fade-in">
            <div className="wizard-actions">
              <button
                type="button"
                className="btn-back-link"
                onClick={() => dispatch({ type: 'SET_STEP', step: 2 })}
              >
                ← Back to Equipment Catalog
              </button>
            </div>

            <div className="two-col-layout">
              <RFQBuilder
                items={state.lineItems}
                equipmentMap={equipmentMap}
                onQtyChange={(sku, qty) => dispatch({ type: 'UPDATE_QTY', sku, qty })}
                onRemove={sku => dispatch({ type: 'REMOVE_ITEM', sku })}
              />

              <PricingSummary
                pricing={livePricing}
                loading={pricingLoading}
                contactName={state.contactName}
                contactError={contactError}
                onContactChange={name => dispatch({ type: 'SET_CONTACT', name })}
                onGenerate={handleGenerate}
                generating={generating}
                canGenerate={canGenerate}
                error={pricingError}
              />
            </div>
          </div>
        )}
      </main>

      {/* RFQ Modal (Checkout Success) */}
      {state.generatedRFQId && (
        <RFQView
          rfqId={state.generatedRFQId}
          oldTotal={regeneratedOldTotal}
          onClose={() => {
            setRegeneratedOldTotal(undefined);
            dispatch({ type: 'CLOSE_GENERATED_RFQ' });
          }}
        />
      )}

      {/* RFQ Modal (Read-only view from History) */}
      {viewingRfqId && (
        <RFQView
          rfqId={viewingRfqId}
          onClose={() => {
            setViewingRfqId(null);
            // Reopen history if they closed a read-only view
            setShowHistory(true);
          }}
        />
      )}

      {/* RFQ History Modal */}
      {showHistory && state.selectedDepartmentId && (
        <RFQHistory
          departmentId={state.selectedDepartmentId}
          departmentName={
            departments.find(d => d.id === state.selectedDepartmentId)?.name ?? ''
          }
          onClose={() => setShowHistory(false)}
          onViewRFQ={(rfqId) => {
            setShowHistory(false);
            setViewingRfqId(rfqId);
          }}
          onRegenerateSuccess={(newRfqId, oldTotal) => {
            setShowHistory(false);
            setRegeneratedOldTotal(oldTotal);
            dispatch({ type: 'RFQ_GENERATED', rfqId: newRfqId });
          }}
        />
      )}
    </div>
  );
}

// ─── Root Router ──────────────────────────────────────────────────────────────
// IMPORTANT: App only calls usePathname(). All other hooks live inside
// PublicPortal or AdminDashboard so they are NEVER conditionally skipped,
// which would violate React's Rules of Hooks.

export default function App() {
  const pathname = usePathname();

  if (pathname === '/admin') {
    return <AdminDashboard onExit={() => navigateTo('/')} />;
  }

  return <PublicPortal />;
}
