import type { Equipment } from '@rfq-portal/shared';
import LineItemRow from './LineItemRow';

interface CartItem {
  sku: string;
  qty: number;
}

interface Props {
  items: CartItem[];
  equipmentMap: Map<string, Equipment>;
  onQtyChange?: (sku: string, qty: number) => void;
  onRemove?: (sku: string) => void;
  readOnly?: boolean;
}

export default function RFQBuilder({ items, equipmentMap, onQtyChange, onRemove, readOnly = false }: Props) {
  if (items.length === 0) {
    return (
      <div className="section-card">
        <div className="section-header">
          <div className="section-icon">📋</div>
          <div>
            <div className="section-title">RFQ Builder</div>
            <div className="section-subtitle">Your selected items will appear here</div>
          </div>
        </div>
        <div className="rfq-empty-state">
          <div className="rfq-empty-icon">🧺</div>
          <div className="rfq-empty-title">No items added yet</div>
          <div className="rfq-empty-sub">Add equipment from the catalog above to begin building your RFQ.</div>
        </div>
      </div>
    );
  }

  return (
    <div className="section-card">
      <div className="section-header">
        <div className="section-icon">📋</div>
        <div>
          <div className="section-title">RFQ Builder</div>
          <div className="section-subtitle">{items.length} item{items.length !== 1 ? 's' : ''} selected</div>
        </div>
      </div>
      {items.map(item => {
        const eq = equipmentMap.get(item.sku);
        if (!eq) return null;
        return (
          <LineItemRow
            key={item.sku}
            sku={item.sku}
            name={eq.name}
            qty={item.qty}
            unitBasePrice={eq.basePrice}
            onQtyChange={onQtyChange}
            onRemove={onRemove}
            readOnly={readOnly}
          />
        );
      })}
    </div>
  );
}
