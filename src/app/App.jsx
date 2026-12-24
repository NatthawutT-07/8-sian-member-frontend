import { lazy, Suspense, useEffect, useState } from 'react';
import LandingPage from '../pages/LandingPage.jsx';
import MemberDashboard from '../features/member/MemberDashboard.jsx';
import AdminPage from '../features/admin/AdminPage.jsx';
import { ADMIN_PATH } from '../config/routes.js';
import { request } from '../lib/api.js';
import { LineComplete } from '../features/auth/LineAuth.jsx';
import PrivacyPage from '../pages/PrivacyPage.jsx';
import OrderingPage from '../features/ordering/OrderingPage.jsx';
import ChefPage from '../features/chef/ChefPage.jsx';
const Pos2Page = lazy(() => import('../features/pos2/Pos2Page.jsx'));

export default function App() {
  const [member, setMember] = useState(null);
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);
  const path = window.location.pathname.replace(/\/$/, '') || '/';
  useEffect(() => {
    if (path !== '/coupons') return;
    let active = true;
    setError('');
    request('/api/members/me')
      .then(({ member }) => {
        if (active) setMember(member);
      })
      .catch((error) => {
        if (!active) return;
        if (error.status === 401) window.location.replace('/login?next=/coupons');
        else setError(error.message);
      });
    return () => {
      active = false;
    };
  }, [path, attempt]);
  if (/^\/pos-v2(?:\/(?:counter|manage|kitchen)|\/order\/[a-f0-9]{64})?$/.test(path))
    return (
      <Suspense fallback={<p role="status">กำลังเปิด POS V2…</p>}>
        <Pos2Page />
      </Suspense>
    );
  if (window.location.pathname.replace(/\/$/, '') === ADMIN_PATH) return <AdminPage />;
  if (path === '/chef') return <ChefPage />;
  if (/^\/order\/[^/]+$/.test(path)) return <OrderingPage token={path.split('/')[2]} />;
  if (path === '/line/complete') return <LineComplete />;
  if (path === '/privacy') return <PrivacyPage />;
  if (path === '/coupons' && member)
    return (
      <MemberDashboard
        member={member}
        onSignedOut={(reason) => {
          window.location.replace(reason === 'logout' ? '/' : '/login?next=/coupons');
        }}
      />
    );
  if (path === '/coupons')
    return (
      <main className="route-status" aria-live="polite">
        {error ? (
          <>
            <p role="alert" className="error">
              {error}
            </p>
            <button className="button dark" onClick={() => setAttempt((value) => value + 1)}>
              ลองอีกครั้ง
            </button>
          </>
        ) : (
          <p role="status">กำลังตรวจสอบการเข้าสู่ระบบ…</p>
        )}
        <a href="/">กลับหน้าหลัก</a>
      </main>
    );
  const authMode = path === '/login' || path === '/register' ? 'login' : null;
  return (
    <LandingPage authMode={authMode} onAuthenticated={() => window.location.replace('/coupons')} />
  );
}
