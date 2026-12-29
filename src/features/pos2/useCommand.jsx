import { useEffect, useRef, useState } from 'react';
import { api } from './api.js';
import { isAndroid, operationKey } from './android.js';

// Keep the original operation key through timeouts and page reloads.
export function useCommand(scope, onSuccess) {
  const storageKey = `pos2-command:${scope}`;
  const storage = isAndroid ? localStorage : sessionStorage;
  const [pending, setPending] = useState(() => {
    try {
      return JSON.parse(storage.getItem(storageKey)) || null;
    } catch {
      return null;
    }
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const running = useRef(false);
  const retryAt = useRef(0);
  const [blockedUntil, setBlockedUntil] = useState(0);
  useEffect(() => {
    if (!blockedUntil) return;
    const timer = setTimeout(() => setBlockedUntil(0), Math.max(0, blockedUntil - Date.now()));
    return () => clearTimeout(timer);
  }, [blockedUntil]);
  function remember(value) {
    setPending(value);
    if (value) storage.setItem(storageKey, JSON.stringify(value));
    else storage.removeItem(storageKey);
  }
  async function execute(operation) {
    if (running.current || Date.now() < retryAt.current) return;
    running.current = true;
    setBusy(true);
    setError('');
    try {
      remember(operation);
      const data = await api(operation.path, 'POST', operation.body);
      remember(null);
      await onSuccess(data, operation);
    } catch (e) {
      retryAt.current =
        Date.now() + (e.status === 429 ? Math.max(1, e.retryAfter || 5) * 1000 : 2000);
      setBlockedUntil(retryAt.current);
      if (e.status && e.status < 500) remember(null);
      setError(e.message);
    } finally {
      running.current = false;
      setBusy(false);
    }
  }
  return {
    busy: busy || !!blockedUntil,
    pending,
    error,
    setError,
    submit: (path, body) => {
      if (pending) return setError('มีรายการรอยืนยัน กรุณาตรวจสอบรายการเดิมก่อน');
      return execute({ path, body: { ...body, key: operationKey() } });
    },
    retry: () => pending && execute(pending),
  };
}

export function CommandNotice({ command }) {
  return (
    <>
      {command.error && (
        <p className="p2-alert" role="alert">
          {command.error}
        </p>
      )}
      {command.pending && (
        <div className="p2-alert" role="status">
          กำลังรอยืนยันผลรายการเดิม กรุณาอย่าสร้างรายการใหม่
          <button type="button" onClick={command.retry} disabled={command.busy}>
            ตรวจสอบ / ส่งรายการเดิมอีกครั้ง
          </button>
        </div>
      )}
    </>
  );
}
