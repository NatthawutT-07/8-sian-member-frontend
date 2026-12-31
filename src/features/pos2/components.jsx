import { Minus, Plus, ShoppingBag } from 'lucide-react';
import { money } from './api.js';
import { useState } from 'react';
import { addonGroups } from './catalog-groups.js';
import { apiAssetUrl } from '../../lib/api.js';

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
function MenuPhoto({ item }) {
  const [failed, setFailed] = useState(false);
  return item.imageUrl && !failed ? (
    <img
      className="p2-menu-photo"
      src={apiAssetUrl(item.imageUrl)}
      alt={item.name}
      width="320"
      height="240"
      loading="lazy"
      decoding="async"
      onError={() => setFailed(true)}
    />
  ) : (
    <div className="p2-menu-photo p2-menu-photo-empty" aria-hidden="true">
      <ShoppingBag size={36} />
    </div>
  );
}
export function MenuPicker({
  items,
  basket,
  setBasket,
  disabled,
  showImages = false,
  maxQuantity = 100,
}) {
  return (
    <div className="p2-menu-grid">
      {items.map((item) => {
        const quantity = basket[item.id] || 0;
        return (
          <article
            className={`p2-menu-card ${quantity ? 'selected' : ''} ${showImages ? 'p2-menu-card-with-photo' : ''}`}
            key={item.id}
          >
            {showImages ? (
              <MenuPhoto key={item.imageUrl || 'empty'} item={item} />
            ) : (
              <span className={`p2-item-icon ${item.kind.toLowerCase()}`}>
                <ShoppingBag size={24} />
              </span>
            )}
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
                disabled={disabled || quantity >= maxQuantity}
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
                {item.quantity} {item.kind === 'MAIN' ? 'คน' : 'รายการ'}
                {item.kind === 'ADDON' && item.priceSatang === 0
                  ? ' · รวมในแพ็กเกจ'
                  : ` × ฿${money(item.priceSatang)}`}
              </small>
            </span>
            <strong>
              {item.kind === 'ADDON' && item.priceSatang === 0
                ? 'ฟรี'
                : `฿${money(item.quantity * item.priceSatang)}`}
            </strong>
          </div>
        ))}
    </div>
  );
}
export function GroupedMenuPicker({
  items,
  mainItemIds,
  basket,
  setBasket,
  disabled,
  showImages = false,
  maxQuantity = 100,
}) {
  const [selected, setSelected] = useState('ALL');
  const groups = addonGroups(items, mainItemIds);
  const active = groups.some((group) => group.id === selected) ? selected : 'ALL';
  if (!items.length) return null;
  if (!groups.length) return <p className="p2-empty">เลือกแพ็กเกจหลักเพื่อดูเมนูที่รวมในแพ็กเกจ</p>;
  return (
    <div className="p2-addon-selector">
      <div className="p2-category-tabs" role="group" aria-label="หมวดหมู่เมนูรอง">
        <button
          type="button"
          aria-pressed={active === 'ALL'}
          className={active === 'ALL' ? 'active' : ''}
          onClick={() => setSelected('ALL')}
        >
          ทั้งหมด
        </button>
        {groups.map((group) => (
          <button
            key={group.id}
            type="button"
            aria-pressed={active === group.id}
            className={active === group.id ? 'active' : ''}
            onClick={() => setSelected(group.id)}
          >
            {group.name}
            {group.billingMode === 'FREE' && <span>ฟรี</span>}
          </button>
        ))}
      </div>
      {groups
        .filter((group) => active === 'ALL' || group.id === active)
        .map((group) => (
          <section key={group.id} className="p2-addon-group" aria-label={`หมวด ${group.name}`}>
            <header>
              <h3>{group.name}</h3>
              <span className={group.billingMode === 'FREE' ? 'p2-free-label' : 'p2-paid-label'}>
                {group.billingMode === 'FREE' ? 'ฟรี · รวมในแพ็กเกจ' : 'คิดเงินเพิ่ม'}
              </span>
            </header>
            <MenuPicker
              items={group.items}
              basket={basket}
              setBasket={setBasket}
              disabled={disabled}
              showImages={showImages}
              maxQuantity={maxQuantity}
            />
          </section>
        ))}
    </div>
  );
}
export const basketLines = (basket) =>
  Object.entries(basket)
    .filter(([, quantity]) => quantity > 0)
    .map(([itemId, quantity]) => ({ itemId, quantity }));
export function Basket({ basket, catalog, freeFirst = false }) {
  const items = catalog
    .filter((item) => basket[item.id])
    .map((item) => ({ ...item, quantity: basket[item.id] }));
  if (!items.length) return <p className="p2-empty">เลือกแพ็กเกจหรือเมนูเพื่อเพิ่มรายการ</p>;
  if (freeFirst) {
    items.sort((a, b) => Number(b.priceSatang === 0) - Number(a.priceSatang === 0));
  }
  return <Lines items={items} />;
}
