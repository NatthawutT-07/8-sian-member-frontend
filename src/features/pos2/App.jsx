import { useEffect, useState } from 'react';
import { ChefHat, LayoutGrid, LogOut, Printer, Settings2, Store } from 'lucide-react';
import { api } from './api.js';
import Counter from './Counter.jsx';
import ManagePage from './ManagePage.jsx';
import Kitchen from './Kitchen.jsx';
import Customer from './Customer.jsx';
import Devices from './Devices.jsx';
import { appLink, isAndroid } from './android.js';
import './style.css';

export default function Pos2App({ mode }) {
  const path = window.location.pathname.replace(/\/$/, '');
  const customerToken = /^\/pos-v2\/order\/([a-f0-9]{64})$/.exec(path)?.[1];
  const [nativePage, setNativePage] = useState(window.location.hash.slice(1) || 'counter');
  const page =
    mode ||
    (isAndroid
      ? nativePage
      : path.endsWith('/manage')
        ? 'manage'
        : path.endsWith('/kitchen')
          ? 'kitchen'
          : 'counter');
  useEffect(() => {
    if (!isAndroid) return;
    const change = () => setNativePage(window.location.hash.slice(1) || 'counter');
    window.addEventListener('hashchange', change);
    return () => window.removeEventListener('hashchange', change);
  }, []);
  const [user, setUser] = useState(null);
  const managementPage = !isAndroid && page === 'manage';
  const effectivePage = user?.role === 'CHEF' && page !== 'devices' ? 'kitchen' : page;
  const [initializing, setInitializing] = useState(!customerToken);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [login, setLogin] = useState({ username: '', password: '' });
  useEffect(() => {
    const expired = () => {
      if (!user) return;
      setUser(null);
      setError('เซสชันหมดอายุ กรุณาเข้าสู่ระบบใหม่');
    };
    window.addEventListener('pos2-session-expired', expired);
    return () => window.removeEventListener('pos2-session-expired', expired);
  }, [user]);
  useEffect(() => {
    if (customerToken || managementPage) return;
    let active = true;
    api('/me')
      .then(({ user }) => {
        if (active) setUser(user);
      })
      .catch((e) => {
        if (active && e.status !== 401) setError(e.message);
      })
      .finally(() => {
        if (active) setInitializing(false);
      });
    return () => {
      active = false;
    };
  }, [customerToken, managementPage]);
  if (managementPage)
    return (
      <div className="p2-app">
        <ManagePage />
      </div>
    );
  if (customerToken)
    return (
      <div className="p2-app">
        <Customer token={customerToken} />
      </div>
    );
  async function signIn(e) {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const data = await api('/login', 'POST', login);
      setUser(data.user);
      setLogin({ username: '', password: '' });
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }
  async function signOut() {
    setBusy(true);
    setError('');
    try {
      await api('/logout', 'POST', {});
      setUser(null);
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <div
      className={`p2-app ${user && ['counter', 'kitchen'].includes(effectivePage) ? `p2-workspace-app p2-${effectivePage}-app` : ''}`}
    >
      {!user ? (
        <main className="p2-login">
          <div className="p2-brand-mark">8</div>
          <p className="p2-eyebrow">8 SIAN · POS V2</p>
          <h1>พร้อมรับลูกค้าวันนี้</h1>
          <p className="p2-muted">
            เข้าสู่ระบบด้วยบัญชีพนักงาน POS เดิม แคชเชียร์เข้าเคาน์เตอร์ และพ่อครัวเข้าคิวครัว
          </p>
          {error && (
            <p className="p2-alert" role="alert">
              {error}
            </p>
          )}
          {initializing ? (
            <p role="status">กำลังตรวจสอบการเข้าสู่ระบบ…</p>
          ) : (
            <form onSubmit={signIn}>
              <fieldset disabled={busy}>
                <label>
                  ชื่อผู้ใช้
                  <input
                    required
                    autoComplete="username"
                    maxLength={80}
                    value={login.username}
                    onChange={(e) => setLogin({ ...login, username: e.target.value })}
                  />
                </label>
                <label>
                  รหัสผ่าน
                  <input
                    required
                    type="password"
                    maxLength={128}
                    autoComplete="current-password"
                    value={login.password}
                    onChange={(e) => setLogin({ ...login, password: e.target.value })}
                  />
                </label>
                <button className="p2-primary">
                  {busy ? 'กำลังเข้าสู่ระบบ…' : 'เข้าสู่ระบบ POS V2'}
                </button>
              </fieldset>
            </form>
          )}
        </main>
      ) : (
        <>
          <header className="p2-header">
            <a className="p2-brand" href={appLink(user.role === 'CHEF' ? 'kitchen' : 'counter')}>
              <span className="p2-brand-mark">8</span>
              <span>
                8 เซียน<small>POS V2 · หน้าร้าน</small>
              </span>
            </a>
            <nav aria-label="เมนู POS V2">
              {[
                ...(user.role === 'USER'
                  ? [['counter', appLink('counter'), Store, 'เคาน์เตอร์']]
                  : []),
                ...(!isAndroid && user.role === 'USER'
                  ? [['manage', appLink('manage'), Settings2, 'จัดการเมนู']]
                  : []),
                ['kitchen', appLink('kitchen'), ChefHat, 'คิวครัว'],
                ...(isAndroid ? [['devices', appLink('devices'), Printer, 'อุปกรณ์']] : []),
              ].map(([id, href, Icon, label]) => (
                <a
                  key={id}
                  href={href}
                  className={effectivePage === id ? 'active' : ''}
                  aria-current={effectivePage === id ? 'page' : undefined}
                >
                  <Icon size={18} />
                  {label}
                </a>
              ))}
            </nav>
            <button className="p2-ghost" disabled={busy} onClick={signOut}>
              <LogOut size={17} />
              <span>{user.displayName || user.username}</span>
            </button>
          </header>
          {error && (
            <p className="p2-alert" role="alert">
              {error}
            </p>
          )}
          <main
            className="p2-main"
            aria-label={effectivePage === 'counter' ? 'เคาน์เตอร์ POS V2' : undefined}
          >
            {effectivePage === 'devices' && isAndroid ? (
              <Devices />
            ) : effectivePage === 'kitchen' ? (
              <Kitchen />
            ) : (
              <Counter />
            )}
          </main>
          {!['counter', 'kitchen'].includes(effectivePage) && (
            <footer className="p2-footer">
              <LayoutGrid size={14} /> 8 เซียน · ระบบหน้าร้าน V2
            </footer>
          )}
        </>
      )}
    </div>
  );
}
