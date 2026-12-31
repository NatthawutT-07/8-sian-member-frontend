import SalesDashboard from './SalesDashboard.jsx';
import { useEffect, useRef, useState } from 'react';
import { ChevronDown, Pencil, Plus, Save, X } from 'lucide-react';
import { bahtToSatang, money } from './api.js';
import { catalogApi as api, uploadCatalogImage } from './admin-api.js';
import { prepareMenuImage } from '../../lib/menu-image.js';
import { apiAssetUrl } from '../../lib/api.js';
import { PageTitle } from './components.jsx';
import CategoryManager from './CategoryManager.jsx';
import BillCorrections from './BillCorrections.jsx';
import KitchenCancellationsAdmin from './KitchenCancellationsAdmin.jsx';

function CatalogRows({ items, edit, busy }) {
  return items.map(item => (
    <article key={item.id} className="p2-catalog-row">
      {item.imageUrl && (
        <img
          className="p2-catalog-photo"
          src={apiAssetUrl(item.imageUrl)}
          alt={item.name}
          width="64"
          height="48"
          loading="lazy"
          decoding="async"
        />
      )}
      <div>
        <h3>{item.name}</h3>
        <small className={item.active ? 'p2-live' : 'p2-muted'}>
          {item.active ? 'เปิดขาย' : 'ปิดขาย'} · ลำดับ {item.sortOrder}
        </small>
      </div>
      <strong>
        {item.kind === 'ADDON' && item.priceSatang === 0
          ? 'ฟรี'
          : `฿${money(item.priceSatang)}`}
        {item.kind === 'MAIN' ? ' / คน' : ''}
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
  ));
}

function CatalogList({ items, categories, kind, edit, busy }) {
  const visible = items.filter(item => item.kind === kind);
  if (!visible.length) {
    return <p className="p2-empty">ยังไม่มีรายการ เพิ่มเมนูแรกได้จากแบบฟอร์ม</p>;
  }
  if (kind === 'MAIN') return <CatalogRows items={visible} edit={edit} busy={busy} />;

  // The admin catalog already orders categories and items, including inactive entries.
  const groups = new Map(categories.map(category => [category.id, { ...category, items: [] }]));
  const uncategorized = { id: 'uncategorized', name: 'ยังไม่จัดหมวดหมู่', items: [] };
  for (const item of visible) {
    const categoryId = item.categoryId || item.category?.id;
    if (item.category && !groups.has(categoryId)) {
      groups.set(categoryId, { ...item.category, id: categoryId, items: [] });
    }
    const group = groups.get(categoryId) || uncategorized;
    group.items.push(item);
  }
  const populated = [...groups.values(), uncategorized].filter(group => group.items.length);
  return populated.map(group => (
    <details className="p2-catalog-group" key={group.id} open>
      <summary>
        <ChevronDown size={18} aria-hidden="true" />
        <strong>{group.name}</strong>
        {group.active === false && <span>ปิดหมวด</span>}
        <span>{group.items.length} รายการ</span>
      </summary>
      <CatalogRows items={group.items} edit={edit} busy={busy} />
    </details>
  ));
}

const empty = { name: '', kind: 'MAIN', price: '', active: true, sortOrder: 0, categoryId: '' };
export default function Manage() {
  const [items, setItems] = useState([]);
  const [categories, setCategories] = useState([]);
  const [panel, setPanel] = useState('dashboard');
  const [changeCount, setChangeCount] = useState(0);
  const panels = [
    ['dashboard', 'แดชบอร์ดยอดขาย / กะ'],
    ['items', 'รายการเมนู'],
    ['categories', 'หมวดหมู่ Add-on'],
    ['bills', changeCount ? `คำขอแก้ไขบิล (${changeCount})` : 'คำขอแก้ไขบิล'],
    ['cancellations', 'ยกเลิกจากครัว / เหตุผลลัด'],
  ];
  useEffect(() => {
    let active = true;
    const check = () =>
      api('/bill-changes/count')
        .then((data) => {
          if (active) setChangeCount(data.count);
        })
        .catch(() => {});
    check();
    const timer = setInterval(() => {
      if (!document.hidden) check();
    }, 15000);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, []);
  const [form, setForm] = useState(empty);
  const [id, setId] = useState(null);
  const [kind, setKind] = useState('MAIN');
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [imageFile, setImageFile] = useState(null);
  const [imagePreview, setImagePreview] = useState('');
  const [removeImage, setRemoveImage] = useState(false);
  const imageInput = useRef(null);
  useEffect(() => {
    if (!imageFile) {
      setImagePreview('');
      return;
    }
    const url = URL.createObjectURL(imageFile);
    setImagePreview(url);
    return () => URL.revokeObjectURL(url);
  }, [imageFile]);
  const currentImage = removeImage
    ? ''
    : imagePreview || apiAssetUrl(items.find((item) => item.id === id)?.imageUrl);
  async function chooseImage(event) {
    const file = event.target.files?.[0];
    if (!file || busy) return;
    setBusy(true);
    setError('');
    setNotice('');
    try {
      setImageFile(await prepareMenuImage(file, { thumbnail: true }));
      setRemoveImage(false);
    } catch (error) {
      setError(error.message);
    } finally {
      setBusy(false);
    }
  }
  async function load() {
    const data = await api('/catalog');
    setItems(data.items);
    setCategories(data.categories || []);
  }
  useEffect(() => {
    load()
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  }, []);
  function edit(item) {
    if (imageInput.current) imageInput.current.value = '';
    setImageFile(null);
    setImagePreview('');
    setRemoveImage(false);
    setId(item.id);
    setForm({
      ...item,
      categoryId: item.categoryId || '',
      price: (item.priceSatang / 100).toFixed(2),
    });
    setError('');
    setNotice('');
  }
  function reset() {
    if (imageInput.current) imageInput.current.value = '';
    setImageFile(null);
    setImagePreview('');
    setRemoveImage(false);
    setId(null);
    setForm({
      ...empty,
      kind,
      categoryId:
        kind === 'ADDON'
          ? categories.find((category) => category.billingMode === 'PAID')?.id || ''
          : '',
    });
  }
  const selectedCategory = categories.find((category) => category.id === form.categoryId);
  function chooseKind(kind) {
    if (imageInput.current) imageInput.current.value = '';
    setImageFile(null);
    setImagePreview('');
    setRemoveImage(false);
    setForm({
      ...form,
      kind,
      categoryId:
        kind === 'ADDON'
          ? categories.find((category) => category.billingMode === 'PAID')?.id || ''
          : '',
    });
  }
  function chooseCategory(categoryId) {
    const category = categories.find((entry) => entry.id === categoryId);
    setForm({
      ...form,
      categoryId,
      price:
        category?.billingMode === 'FREE'
          ? '0.00'
          : selectedCategory?.billingMode === 'FREE'
            ? ''
            : form.price,
    });
  }
  async function save(e) {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setError('');
    setNotice('');
    let savedItem;
    try {
      const body = {
        name: form.name.trim(),
        kind: form.kind,
        priceSatang: bahtToSatang(form.price),
        active: form.active,
        sortOrder: Number(form.sortOrder),
        categoryId: form.kind === 'ADDON' ? form.categoryId : null,
      };
      const data = await api(id ? `/catalog/${id}` : '/catalog', id ? 'PUT' : 'POST', body);
      // Retain the saved ID if image upload fails: retry edits the same menu.
      savedItem = data.item;
      setId(savedItem.id);
      if (imageFile) savedItem = (await uploadCatalogImage(savedItem.id, imageFile)).item;
      else if (removeImage) savedItem = (await api(`/catalog/${savedItem.id}/image`, 'DELETE')).item;
      setItems((previous) =>
        [...previous.filter((item) => item.id !== savedItem.id), savedItem].sort(
          (a, b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name, 'th'),
        ),
      );
      reset();
      setNotice('บันทึกเมนูแล้ว ราคาบิลที่เปิดไว้ก่อนหน้าจะคงเดิม');
    } catch (e) {
      setError(
        savedItem
          ? `บันทึกเมนูแล้ว แต่${removeImage ? 'ลบ' : 'อัปโหลด'}รูปไม่สำเร็จ: ${e.message} กดบันทึกอีกครั้งเพื่อลองเมนูเดิม`
          : e.message,
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      {panel !== 'dashboard' && (
        <PageTitle eyebrow="ADMIN" title="จัดการ POS V2">
          <span className="p2-badge">{items.length} รายการ</span>
        </PageTitle>
      )}
      <div className="p2-manage-switcher" role="group" aria-label="เมนูหลังบ้าน">
        {panels.map(([id, label]) => (
          <button
            key={id}
            type="button"
            className={panel === id ? 'active' : ''}
            aria-pressed={panel === id}
            disabled={busy}
            onClick={() => setPanel(id)}
          >
            {label}
          </button>
        ))}
        <select aria-label="เมนูหลังบ้าน" value={panel} disabled={busy} onChange={e => setPanel(e.target.value)}>
          {panels.map(([id, label]) => <option key={id} value={id}>{label}</option>)}
        </select>
      </div>
      {panel === 'dashboard' ? <SalesDashboard /> : panel === 'cancellations' ? (
        <KitchenCancellationsAdmin />
      ) : panel === 'bills' ? (
        <BillCorrections />
      ) : panel === 'categories' ? (
        <CategoryManager
          categories={categories}
          packages={items.filter((item) => item.kind === 'MAIN')}
          onSaved={load}
        />
      ) : (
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
              <div className="p2-tabs">
                <button className={kind === 'MAIN' ? 'active' : ''} onClick={() => setKind('MAIN')}>
                  แพ็กเกจหลัก
                </button>
                <button
                  className={kind === 'ADDON' ? 'active' : ''}
                  onClick={() => setKind('ADDON')}
                >
                  เมนูรอง / Add-on
                </button>
              </div>
              <p className="p2-muted">
                {kind === 'MAIN'
                  ? 'คิดราคาตามจำนวนคน และแสดงในบิลหลัก'
                  : 'รายการฟรีไม่แสดงในบิล ส่วนรายการเสียเงินรวมในยอดชำระ'}
              </p>
              {loading ? (
                <p role="status">กำลังโหลด…</p>
              ) : (
                <div className="p2-catalog-list">
                  <CatalogList items={items} categories={categories} kind={kind} edit={edit} busy={busy} />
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
                      onChange={(e) => chooseKind(e.target.value)}
                    >
                      <option value="MAIN">แพ็กเกจหลัก · คิดต่อคน</option>
                      <option value="ADDON">เมนูรอง · ส่งครัว / แสดงบนเว็บ</option>
                    </select>
                  </label>
                  {form.kind === 'ADDON' && (
                    <label>
                      หมวดหมู่
                      <select
                        id="p2-item-category"
                        required
                        value={form.categoryId}
                        onChange={(e) => chooseCategory(e.target.value)}
                      >
                        <option value="">เลือกหมวดหมู่</option>
                        {categories.map((category) => (
                          <option key={category.id} value={category.id}>
                            {category.name} · {category.billingMode === 'FREE' ? 'ฟรี' : 'เสียเงิน'}
                            {category.active ? '' : ' (ปิดใช้งาน)'}
                          </option>
                        ))}
                      </select>
                    </label>
                  )}
                  {form.kind === 'ADDON' && (
                    <>
                      <label>
                        รูปเมนูสำหรับหน้าลูกค้า
                        <input
                          id="p2-menu-image"
                          ref={imageInput}
                          type="file"
                          accept="image/jpeg,image/png,image/webp"
                          onChange={chooseImage}
                        />
                        <small>
                          JPG, PNG หรือ WebP · ต้นฉบับไม่เกิน 15 MB · ย่ออัตโนมัติไม่เกิน 480 px
                          {imageFile && ` · พร้อมอัปโหลด ${Math.ceil(imageFile.size / 1024)} KB`}
                        </small>
                      </label>
                      {currentImage && (
                        <div className="p2-menu-image-preview">
                          <img
                            src={currentImage}
                            alt="ตัวอย่างรูปเมนูก่อนบันทึก"
                            width="160"
                            height="120"
                          />
                          <button
                            type="button"
                            className="p2-secondary"
                            onClick={() => {
                              setImageFile(null);
                              setRemoveImage(true);
                              if (imageInput.current) imageInput.current.value = '';
                            }}
                          >
                            นำรูปออก
                          </button>
                        </div>
                      )}
                      {removeImage && <p className="p2-help">รูปจะถูกนำออกเมื่อกดบันทึกเมนู</p>}
                    </>
                  )}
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
                      min={
                        form.kind === 'ADDON' && selectedCategory?.billingMode === 'PAID'
                          ? '0.01'
                          : '0'
                      }
                      max="1000000"
                      step="0.01"
                      value={form.price}
                      disabled={form.kind === 'ADDON' && selectedCategory?.billingMode === 'FREE'}
                      onChange={(e) => setForm({ ...form, price: e.target.value })}
                    />
                  </label>
                  {form.kind === 'ADDON' && (
                    <p className="p2-help">
                      {selectedCategory?.billingMode === 'FREE'
                        ? 'เมนูฟรีราคา 0 บาท สั่งได้เฉพาะแพ็กเกจที่หมวดนี้กำหนด และไม่แสดงในบิล'
                        : 'กำหนดราคามากกว่า 0 บาท รายการนี้จะรวมในบิลและยอดชำระ'}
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
      )}
    </>
  );
}
