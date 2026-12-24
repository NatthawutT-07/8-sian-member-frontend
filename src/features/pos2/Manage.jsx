import { useEffect, useState } from 'react';
import { Pencil, Plus, Save, X } from 'lucide-react';
import { bahtToSatang, money } from './api.js';
import { catalogApi as api } from './admin-api.js';
import { PageTitle } from './components.jsx';

const empty = { name: '', kind: 'MAIN', price: '', active: true, sortOrder: 0 };
export default function Manage() {
  const [items, setItems] = useState([]);
  const [form, setForm] = useState(empty);
  const [id, setId] = useState(null);
  const [kind, setKind] = useState('MAIN');
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  async function load() {
    const data = await api('/catalog');
    setItems(data.items);
  }
  useEffect(() => {
    load()
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  }, []);
  function edit(item) {
    setId(item.id);
    setForm({ ...item, price: (item.priceSatang / 100).toFixed(2) });
    setError('');
    setNotice('');
  }
  function reset() {
    setId(null);
    setForm({ ...empty, kind });
  }
  async function save(e) {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const body = {
        name: form.name.trim(),
        kind: form.kind,
        priceSatang: bahtToSatang(form.price),
        active: form.active,
        sortOrder: Number(form.sortOrder),
      };
      await api(id ? `/catalog/${id}` : '/catalog', id ? 'PUT' : 'POST', body);
      await load();
      reset();
      setNotice('บันทึกเมนูแล้ว ราคาบิลที่เปิดไว้ก่อนหน้าจะคงเดิม');
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <PageTitle eyebrow="CATALOG · แพ็กเกจและเมนูของร้าน" title="จัดการเมนู POS V2">
        <span className="p2-badge">{items.length} รายการ</span>
      </PageTitle>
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
          <div className="p2-tabs">
            <button className={kind === 'MAIN' ? 'active' : ''} onClick={() => setKind('MAIN')}>
              แพ็กเกจหลัก
            </button>
            <button className={kind === 'ADDON' ? 'active' : ''} onClick={() => setKind('ADDON')}>
              เมนูรอง / Add-on
            </button>
          </div>
          <p className="p2-muted">
            {kind === 'MAIN'
              ? 'คิดราคาตามจำนวนคน และแสดงในบิลหลัก'
              : 'แสดงในเว็บที่ลูกค้าสแกนและส่งเข้าครัว ไม่แสดงในบิลหลัก'}
          </p>
          {loading ? (
            <p role="status">กำลังโหลด…</p>
          ) : (
            <div className="p2-catalog-list">
              {items
                .filter((item) => item.kind === kind)
                .map((item) => (
                  <article key={item.id} className="p2-catalog-row">
                    <div>
                      <h3>{item.name}</h3>
                      <small className={item.active ? 'p2-live' : 'p2-muted'}>
                        {item.active ? 'เปิดขาย' : 'ปิดขาย'} · ลำดับ {item.sortOrder}
                      </small>
                    </div>
                    <strong>
                      ฿{money(item.priceSatang)}
                      {kind === 'MAIN' ? ' / คน' : ''}
                    </strong>
                    <button
                      className="p2-secondary"
                      disabled={busy}
                      onClick={() => edit(item)}
                      aria-label={`แก้ไข ${item.name}`}
                    >
                      <Pencil size={16} />
                      แก้ไข
                    </button>
                  </article>
                ))}
              {!items.some((item) => item.kind === kind) && (
                <p className="p2-empty">ยังไม่มีรายการ เพิ่มเมนูแรกได้จากแบบฟอร์ม</p>
              )}
            </div>
          )}
        </section>
        <aside className="p2-panel">
          <h2>
            {id ? <Pencil size={19} /> : <Plus size={19} />}
            {id ? 'แก้ไขเมนู' : 'เพิ่มรายการใหม่'}
          </h2>
          <form onSubmit={save}>
            <fieldset disabled={busy}>
              <label>
                ประเภท
                <select
                  disabled={!!id}
                  value={form.kind}
                  onChange={(e) => setForm({ ...form, kind: e.target.value })}
                >
                  <option value="MAIN">แพ็กเกจหลัก · คิดต่อคน</option>
                  <option value="ADDON">เมนูรอง · ส่งครัว / แสดงบนเว็บ</option>
                </select>
              </label>
              <label>
                ชื่อรายการ
                <input
                  required
                  maxLength={100}
                  placeholder={form.kind === 'MAIN' ? 'เช่น หมูกระทะ' : 'เช่น ยำกุ้งสด'}
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                />
              </label>
              <label>
                {form.kind === 'MAIN' ? 'ราคาต่อคน (บาท)' : 'ราคาเมนูรอง (บาท)'}
                <input
                  required
                  type="number"
                  min="0"
                  max="1000000"
                  step="0.01"
                  value={form.price}
                  onChange={(e) => setForm({ ...form, price: e.target.value })}
                />
              </label>
              {form.kind === 'ADDON' && (
                <p className="p2-help">
                  ใส่ 0 สำหรับเมนูรวมในแพ็กเกจ หากมีราคา ยอดจะแสดงแยกบนเว็บและเคาน์เตอร์
                  แต่ไม่แสดงในบิลหลัก
                </p>
              )}
              <label>
                ลำดับแสดง
                <input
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
                เปิดขายรายการนี้
              </label>
              <button className="p2-primary p2-wide">
                <Save size={17} />
                {busy ? 'กำลังบันทึก…' : 'บันทึกเมนู'}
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
