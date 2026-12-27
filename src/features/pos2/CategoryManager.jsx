import { useState } from 'react';
import { Pencil, Save, X, Plus } from 'lucide-react';
import { catalogApi as api } from './admin-api.js';

const empty = { name: '', billingMode: 'PAID', parentMainItemId: '', active: true, sortOrder: 10 };
export default function CategoryManager({ categories, packages, onSaved }) {
  const [form, setForm] = useState(empty);
  const [id, setId] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  function reset() {
    setId(null);
    setForm(empty);
  }
  async function save(e) {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setError('');
    setNotice('');
    try {
      await api(id ? `/categories/${id}` : '/categories', id ? 'PUT' : 'POST', {
        name: form.name.trim(),
        billingMode: form.billingMode,
        active: form.active,
        parentMainItemId: form.parentMainItemId || null,
        sortOrder: Number(form.sortOrder),
      });
      await onSaved();
      reset();
      setNotice('บันทึกหมวดหมู่แล้ว');
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      {error && (
        <p className="p2-alert" role="alert">
          {error}
        </p>
      )}
      {notice && (
        <p className="p2-notice" role="status">
          {notice}
        </p>
      )}
      <div className="p2-manage-layout">
        <section className="p2-panel">
          <h2>หมวดหมู่เมนูรอง / Add-on</h2>
          <p className="p2-help">
            หมวดฟรีผูกกับแพ็กเกจหลัก หมวดเสียเงินกำหนดราคาที่เมนูแต่ละรายการ
          </p>
          {categories.map((category) => (
            <article key={category.id} className="p2-catalog-row">
              <div>
                <h3>{category.name}</h3>
                <small>
                  {category.billingMode === 'FREE' ? 'ฟรี · ไม่แสดงในบิล' : 'เสียเงิน · รวมในบิล'} ·{' '}
                  {packages.find((item) => item.id === category.parentMainItemId)?.name ||
                    'ทุกแพ็กเกจ'}
                </small>
                <small>
                  {category.active ? 'เปิดใช้งาน' : 'ปิดใช้งาน'} · ลำดับ {category.sortOrder}
                </small>
              </div>
              <button
                className="p2-secondary"
                disabled={busy}
                onClick={() => {
                  setId(category.id);
                  setForm({ ...category, parentMainItemId: category.parentMainItemId || '' });
                  setError('');
                  setNotice('');
                }}
                aria-label={`แก้ไขหมวด ${category.name}`}
              >
                <Pencil size={16} />
                แก้ไข
              </button>
            </article>
          ))}
        </section>
        <aside className="p2-panel">
          <h2>
            {id ? <Pencil size={19} /> : <Plus size={19} />}
            {id ? 'แก้ไขหมวดหมู่' : 'เพิ่มหมวดหมู่'}
          </h2>
          <form onSubmit={save}>
            <fieldset disabled={busy}>
              <label>
                ชื่อหมวดหมู่
                <input
                  id="p2-category-name"
                  required
                  maxLength={60}
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  placeholder="เช่น เครื่องดื่ม ของหวาน"
                />
              </label>
              <label>
                รูปแบบราคา
                <select
                  id="p2-category-mode"
                  disabled={!!id}
                  value={form.billingMode}
                  onChange={(e) => setForm({ ...form, billingMode: e.target.value })}
                >
                  <option value="PAID">เสียเงิน · รวมในบิล</option>
                  <option value="FREE">ฟรี · รวมในแพ็กเกจ</option>
                </select>
              </label>
              <label>
                แพ็กเกจที่สั่งได้
                <select
                  id="p2-category-parent"
                  required={form.billingMode === 'FREE'}
                  value={form.parentMainItemId}
                  onChange={(e) => setForm({ ...form, parentMainItemId: e.target.value })}
                >
                  <option value="">
                    {form.billingMode === 'FREE' ? 'เลือกแพ็กเกจหลัก' : 'ทุกแพ็กเกจ'}
                  </option>
                  {packages.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.name}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                ลำดับแสดง
                <input
                  id="p2-category-sort"
                  required
                  type="number"
                  min="0"
                  max="10000"
                  step="1"
                  value={form.sortOrder}
                  onChange={(e) => setForm({ ...form, sortOrder: e.target.value })}
                />
              </label>
              <label className="p2-check">
                <input
                  type="checkbox"
                  checked={form.active}
                  onChange={(e) => setForm({ ...form, active: e.target.checked })}
                />
                เปิดใช้งานหมวดนี้
              </label>
              <button className="p2-primary p2-wide">
                <Save size={17} />
                {busy ? 'กำลังบันทึก…' : 'บันทึกหมวดหมู่'}
              </button>
              {id && (
                <button type="button" className="p2-ghost p2-wide" onClick={reset}>
                  <X size={16} />
                  ยกเลิกแก้ไข
                </button>
              )}
            </fieldset>
          </form>
        </aside>
      </div>
    </>
  );
}
