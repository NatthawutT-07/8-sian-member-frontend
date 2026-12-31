import { useEffect, useState } from 'react';
import { ownerApi } from './admin-api.js';
import Manage from './Manage.jsx';
import './sales-dashboard.css';

export default function ManagePage() {
  const [admin, setAdmin] = useState(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [login, setLogin] = useState({ username: '', password: '' });
  useEffect(() => {
    const expired = () => {
      if (admin) {
        setAdmin(null);
        setError('เซสชันแอดมินหมดอายุ กรุณาเข้าสู่ระบบใหม่');
      }
    };
    window.addEventListener('pos2-owner-session-expired', expired);
    return () => window.removeEventListener('pos2-owner-session-expired', expired);
  }, [admin]);
  useEffect(() => {
    ownerApi('/me')
      .then(({ admin }) => setAdmin(admin))
      .catch((e) => {
        if (e.status !== 401) setError(e.message);
      })
      .finally(() => setLoading(false));
  }, []);
  async function signIn(e) {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const data = await ownerApi('/login', 'POST', login);
      setAdmin(data.admin);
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
      await ownerApi('/logout', 'POST', {});
      setAdmin(null);
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }
  if (!admin)
    return (
      <main className="p2-login">
        <div className="p2-brand-mark">8</div>
        <p className="p2-eyebrow">POS V2 · หลังบ้านแอดมิน</p>
        <h1>เข้าสู่ระบบแอดมิน</h1>
        <p className="p2-muted">
          จัดการแพ็กเกจ เมนู และคำขอแก้ไขบิลด้วยบัญชีแอดมินเดิม ส่วนเคาน์เตอร์ใช้บัญชีพนักงาน POS
        </p>
        {error && (
          <p role="alert" className="p2-alert">
            {error}
          </p>
        )}
        {loading ? (
          <p role="status">กำลังตรวจสอบสิทธิ์…</p>
        ) : (
          <form onSubmit={signIn}>
            <fieldset disabled={busy}>
              <label>
                ชื่อผู้ใช้
                <input
                  required
                  maxLength={80}
                  autoComplete="username"
                  value={login.username}
                  onChange={(e) => setLogin({ ...login, username: e.target.value })}
                />
              </label>
              <label>
                รหัสผ่าน
                <input
                  required
                  maxLength={128}
                  type="password"
                  autoComplete="current-password"
                  value={login.password}
                  onChange={(e) => setLogin({ ...login, password: e.target.value })}
                />
              </label>
              <button className="p2-primary">
                {busy ? 'กำลังเข้าสู่ระบบ…' : 'เข้าสู่ระบบจัดการเมนู'}
              </button>
            </fieldset>
          </form>
        )}
        <a className="p2-link" href="/pos-v2/counter">
          กลับเคาน์เตอร์ POS V2
        </a>
      </main>
    );
  return (
    <>
      <header className="p2-header p2-admin-header">
        <a className="p2-brand" href="/pos-v2/counter">
          <span className="p2-brand-mark">8</span>POS V2 · หลังบ้าน
        </a>
        <button className="p2-secondary" disabled={busy} onClick={signOut}>
          <span>{admin.username}</span> ออกจากระบบ
        </button>
      </header>
      <main className="p2-main p2-admin-main">
        {error && (
          <p role="alert" className="p2-alert">
            {error}
          </p>
        )}
        <Manage />
      </main>
    </>
  );
}
