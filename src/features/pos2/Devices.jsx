import { useEffect, useState } from 'react';
import { Bluetooth, Printer, RefreshCw } from 'lucide-react';
import { android, operationKey } from './android.js';
import { PageTitle } from './components.jsx';

export default function Devices() {
  const [settings, setSettings] = useState({});
  const [devices, setDevices] = useState([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  useEffect(() => {
    android('settings')
      .then(setSettings)
      .catch((e) => setError(e.message));
  }, []);
  async function run(action) {
    if (busy) return;
    setBusy(true);
    setError('');
    setNotice('');
    try {
      await action();
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <PageTitle eyebrow="HUAWEI / ANDROID · BLUETOOTH LE" title="เครื่องพิมพ์ POS V2" />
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
      <section className="p2-panel">
        <h2>
          <Printer size={20} />
          เครื่องพิมพ์ใบ QR
        </h2>
        <p className="p2-muted">
          รองรับ JP80H แบบ Bluetooth LE (18F0 / 2AF1) เช่นเดียวกับ POS รุ่นแรก เปิดเครื่องพิมพ์และ
          Bluetooth ของแท็บเล็ตก่อนค้นหา
        </p>
        <p className="p2-device-current">
          เครื่องที่เลือก: <strong>{settings.name || settings.deviceId || 'ยังไม่ได้เลือก'}</strong>
        </p>
        <div className="p2-device-actions">
          <button
            className="p2-primary"
            disabled={busy}
            onClick={() =>
              run(async () => {
                const result = await android('listPrinters');
                setDevices(result.devices || []);
                setNotice(
                  result.devices?.length
                    ? 'เลือกเครื่องพิมพ์ที่ต้องการด้านล่าง'
                    : 'ยังไม่พบเครื่องพิมพ์ ลองเปิด Bluetooth และค้นหาใหม่',
                );
              })
            }
          >
            <Bluetooth size={17} />
            {busy ? 'กำลังดำเนินการ…' : 'ค้นหาเครื่องพิมพ์'}
          </button>
          <button
            className="p2-secondary"
            disabled={busy || !settings.deviceId}
            onClick={() =>
              run(async () => {
                const result = await android('testPrint', { key: operationKey() });
                setNotice(
                  result.warning || 'ส่งงานพิมพ์ทดสอบแล้ว กรุณาตรวจภาษาไทยและกระดาษที่เครื่องพิมพ์',
                );
              })
            }
          >
            <Printer size={17} />
            พิมพ์ทดสอบ
          </button>
        </div>
        {devices.map((device) => (
          <div className="p2-catalog-row" key={device.id}>
            <div>
              <h3>{device.name}</h3>
              <small>{device.id}</small>
            </div>
            <button
              className="p2-secondary"
              disabled={busy}
              onClick={() =>
                run(async () => {
                  const result = await android('connectPrinter', {
                    deviceId: device.id,
                    name: device.name,
                  });
                  setSettings(result);
                  setNotice('ตรวจพบโปรไฟล์เครื่องพิมพ์และบันทึกเครื่องที่เลือกแล้ว');
                })
              }
            >
              <RefreshCw size={16} />
              เลือก / เชื่อมต่อ
            </button>
          </div>
        ))}
        <label className="p2-check">
          <input
            type="checkbox"
            checked={settings.cut !== false}
            disabled={busy}
            onChange={(e) => {
              const cut = e.target.checked;
              run(async () => {
                setSettings(await android('configurePrinter', { cut }));
                setNotice('บันทึกการตัดกระดาษแล้ว');
              });
            }}
          />
          ตัดกระดาษหลังพิมพ์
        </label>
        <p className="p2-help">
          หากส่งงานแล้วไม่มีใบออกมา หรือขาดกลางทาง ให้ตรวจเครื่องก่อนพิมพ์ซ้ำ
          แอปจะไม่ส่งซ้ำให้อัตโนมัติ
        </p>
      </section>
    </>
  );
}
