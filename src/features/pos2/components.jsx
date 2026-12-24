import { Minus, Plus, ShoppingBag } from 'lucide-react';
import { money } from './api.js';

export function PageTitle({ eyebrow, title, children }) {
  return (
    <div className="p2-title">
      <div>
        <p className="p2-eyebrow">{eyebrow}</p>
        <h1>{title}</h1>
      </div>
      {children}
    </div>
  );
}
export function MenuPicker({ items, basket, setBasket, disabled }) {
  return (
    <div className="p2-menu-grid">
      {items.map((item) => {
        const quantity = basket[item.id] || 0;
        return (
          <article className={`p2-menu-card ${quantity ? 'selected' : ''}`} key={item.id}>
            <span className={`p2-item-icon ${item.kind.toLowerCase()}`}>
              <ShoppingBag size={24} />
            </span>
            <h3>{item.name}</h3>
            <p>
              {item.priceSatang ? `฿${money(item.priceSatang)}` : 'รวมในแพ็กเกจ'}
              {item.kind === 'MAIN' ? ' / คน' : ''}
            </p>
            <div className="p2-stepper">
              <button
                type="button"
                aria-label={`ลด ${item.name}`}
                disabled={disabled || !quantity}
                onClick={() => setBasket({ ...basket, [item.id]: quantity - 1 })}
              >
                <Minus size={16} />
              </button>
              <output aria-label={`จำนวน ${item.name}`}>{quantity}</output>
              <button
                type="button"
                aria-label={`เพิ่ม ${item.name}`}
                disabled={disabled || quantity >= 100}
                onClick={() => setBasket({ ...basket, [item.id]: quantity + 1 })}
              >
                <Plus size={16} />
              </button>
            </div>
          </article>
        );
      })}
    </div>
  );
}
export function Lines({ items, kind }) {
  return (
    <div className="p2-lines">
      {items
        .filter((item) => !kind || item.kind === kind)
        .map((item, index) => (
          <div className="p2-line" key={index}>
            <span>
              {item.name}
              <small>
                {item.quantity} {item.kind === 'MAIN' ? 'คน' : 'รายการ'} × ฿
                {money(item.priceSatang)}
              </small>
            </span>
            <strong>฿{money(item.quantity * item.priceSatang)}</strong>
          </div>
        ))}
    </div>
  );
}
export const basketLines = (basket) =>
  Object.entries(basket)
    .filter(([, quantity]) => quantity > 0)
    .map(([itemId, quantity]) => ({ itemId, quantity }));
export function Basket({ basket, catalog }) {
  const items = catalog
    .filter((item) => basket[item.id])
    .map((item) => ({ ...item, quantity: basket[item.id] }));
  if (!items.length) return <p className="p2-empty">เลือกแพ็กเกจหรือเมนูเพื่อเพิ่มรายการ</p>;
  return <Lines items={items} />;
}
