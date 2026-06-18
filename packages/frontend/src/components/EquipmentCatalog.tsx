import { useState } from 'react';
import type { Equipment } from '@rfq-portal/shared';

interface CartItem {
  sku: string;
  qty: number;
}

interface Props {
  equipment: Equipment[];
  cartItems: CartItem[];
  onAddToRFQ: (sku: string, qty: number) => void;
  onQtyChange: (sku: string, qty: number) => void;
  onRemove: (sku: string) => void;
}

const CATEGORY_COLORS: Record<string, string> = {
  hoses:               '#3b82f6',
  nozzles:             '#8b5cf6',
  protective_gear:     '#f59e0b',
  breathing_apparatus: '#ef4444',
  tools:               '#22c55e',
};

const CATEGORY_LABELS: Record<string, string> = {
  hoses:               'Hoses',
  nozzles:             'Nozzles',
  protective_gear:     'Protective Gear',
  breathing_apparatus: 'Breathing Apparatus',
  tools:               'Tools',
};

function fmt(n: number) {
  return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(n);
}

export default function EquipmentCatalog({ equipment, cartItems, onAddToRFQ, onQtyChange, onRemove }: Props) {
  const [editingSku, setEditingSku] = useState<string | null>(null);
  const [tempVal, setTempVal] = useState<string>('');

  const cartMap = new Map(cartItems.map(item => [item.sku, item.qty]));

  const handleUpdateQty = (sku: string, val: number) => {
    const clamped = Math.max(1, Math.min(999, val));
    onQtyChange(sku, clamped);
  };

  const handleDecreaseQty = (sku: string, currentQty: number) => {
    if (currentQty <= 1) {
      onRemove(sku);
    } else {
      onQtyChange(sku, currentQty - 1);
    }
  };

  const handleTextChange = (sku: string, valStr: string) => {
    setTempVal(valStr);
    const valNum = parseInt(valStr, 10);
    if (valNum === 0) {
      onRemove(sku);
      setEditingSku(null);
    } else if (!isNaN(valNum) && valNum > 0) {
      onQtyChange(sku, Math.min(999, valNum));
    }
  };

  return (
    <div className="section-card">
      <div className="section-header">
        <div className="section-icon">🛒</div>
        <div>
          <div className="section-title">Equipment Catalog</div>
          <div className="section-subtitle">{equipment.length} items — select and configure your order</div>
        </div>
      </div>
      <div className="catalog-grid">
        {equipment.map(eq => {
          const color = CATEGORY_COLORS[eq.category] ?? '#64748b';
          const cartQty = cartMap.get(eq.sku);
          const inCart = cartQty !== undefined;

          return (
            <div
              key={eq.sku}
              id={`eq-card-${eq.sku}`}
              className={`equipment-card cat-${eq.category}${inCart ? ' in-cart' : ''}`}
              style={{ '--cat-color': color } as React.CSSProperties}
            >
              <span
                className="eq-category-badge"
                style={{ color, borderColor: color }}
              >
                {CATEGORY_LABELS[eq.category] ?? eq.category}
              </span>

              {inCart && (
                <span className="in-cart-badge">
                  In Cart
                </span>
              )}

              <div>
                <div className="eq-name">{eq.name}</div>
                <div className="eq-sku">{eq.sku}</div>
              </div>

              {eq.description && (
                <div className="eq-description">{eq.description}</div>
              )}

              <div className="eq-price">{fmt(eq.basePrice)}</div>

              {inCart ? (
                <div className="eq-footer">
                  <div className="qty-input-group w-full">
                    <button
                      type="button"
                      className="qty-btn"
                      aria-label="Decrease quantity"
                      onClick={() => handleDecreaseQty(eq.sku, cartQty)}
                    >−</button>
                    <input
                      type="number"
                      className="qty-input"
                      value={editingSku === eq.sku ? tempVal : cartQty}
                      min={0}
                      max={999}
                      aria-label="Quantity"
                      onFocus={() => {
                        setEditingSku(eq.sku);
                        setTempVal('');
                      }}
                      onBlur={() => {
                        setEditingSku(null);
                      }}
                      onChange={e => handleTextChange(eq.sku, e.target.value)}
                    />
                    <button
                      type="button"
                      className="qty-btn"
                      aria-label="Increase quantity"
                      onClick={() => handleUpdateQty(eq.sku, cartQty + 1)}
                    >+</button>
                  </div>
                </div>
              ) : (
                <div className="eq-footer">
                  <button
                    id={`btn-add-${eq.sku}`}
                    type="button"
                    className="btn-add-to-rfq w-full"
                    onClick={() => onAddToRFQ(eq.sku, 1)}
                  >
                    + Add
                  </button>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
