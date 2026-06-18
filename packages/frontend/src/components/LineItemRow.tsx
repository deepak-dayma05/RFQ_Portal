interface Props {
  sku: string;
  name: string;
  qty: number;
  unitBasePrice: number;
  onQtyChange?: (sku: string, qty: number) => void;
  onRemove?: (sku: string) => void;
  readOnly?: boolean;
}

function fmt(n: number) {
  return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(n);
}

export default function LineItemRow({ sku, name, qty, unitBasePrice, onQtyChange, onRemove, readOnly = false }: Props) {
  return (
    <div className={`line-item-row${readOnly ? ' read-only' : ''}`} id={`line-item-${sku}`}>
      <div className="li-info">
        <div className="li-name">{name}</div>
        <div className="li-sku">{sku}</div>
      </div>

      {readOnly ? (
        <div className="li-qty-read-only">
          Qty: <span className="li-qty-val-text">{qty}</span>
        </div>
      ) : (
        <div className="li-qty-group">
          <button
            className="li-qty-btn"
            aria-label="Decrease quantity"
            onClick={() => onQtyChange?.(sku, Math.max(1, qty - 1))}
          >−</button>
          <input
            type="number"
            className="li-qty-val"
            value={qty}
            min={1}
            max={999}
            aria-label={`Quantity for ${name}`}
            onChange={e => {
              const v = parseInt(e.target.value, 10);
              if (!isNaN(v) && v >= 1) onQtyChange?.(sku, v);
            }}
          />
          <button
            className="li-qty-btn"
            aria-label="Increase quantity"
            onClick={() => onQtyChange?.(sku, qty + 1)}
          >+</button>
        </div>
      )}

      <div className="li-subtotal">{fmt(unitBasePrice * qty)}</div>

      {!readOnly && (
        <button
          className="li-remove"
          aria-label={`Remove ${name} from RFQ`}
          onClick={() => onRemove?.(sku)}
        >×</button>
      )}
    </div>
  );
}
