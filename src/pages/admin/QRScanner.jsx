import { useEffect, useRef, useState } from 'react';
import { Html5QrcodeScanner, Html5QrcodeScanType } from 'html5-qrcode';
import { ScanLine } from 'lucide-react';
import { useAppContext } from '../../context/AppContext';

export default function QRScanner() {
  const { scanRegistrationByCode, scanRegistrationByQrPayload } = useAppContext();
  const [scanCode, setScanCode] = useState('');
  const [scanResult, setScanResult] = useState(null);
  const scannerRef = useRef(null);
  const scanLockRef = useRef(false);
  const scannerContainerId = 'admin-qr-reader';

  useEffect(() => {
    const scanner = new Html5QrcodeScanner(
      scannerContainerId,
      {
        fps: 10,
        qrbox: { width: 230, height: 230 },
        rememberLastUsedCamera: true,
        supportedScanTypes: [Html5QrcodeScanType.SCAN_TYPE_CAMERA],
      },
      false,
    );

    scannerRef.current = scanner;
    scanner.render(
      async (decodedText) => {
        if (scanLockRef.current) {
          return;
        }

        scanLockRef.current = true;
        const result = await scanRegistrationByQrPayload(decodedText);
        setScanResult(result);

        window.setTimeout(() => {
          scanLockRef.current = false;
        }, 1200);
      },
      () => {},
    );

    return () => {
      scanLockRef.current = true;
      if (scannerRef.current) {
        scannerRef.current.clear().catch(() => {});
        scannerRef.current = null;
      }
    };
  }, [scanRegistrationByQrPayload]);

  const handleSubmit = async (event) => {
    event.preventDefault();
    const result = await scanRegistrationByCode(scanCode);
    setScanResult(result);
    if (result.success) {
      setScanCode('');
    }
  };

  return (
    <div className="ui-card">
      <div className="ui-card-header">
        <h3>QR Code Scanner</h3>
      </div>
      <div className="ui-card-content">
        <div className="scanner-box" style={{ border: 'none', padding: '1rem' }}>
          <p>Approve attendance by scanning the QR code via camera or entering the 4-digit code.</p>

          <div className="scan-camera-wrap">
            <div id={scannerContainerId} className="scan-camera-reader" />
          </div>

          <p className="scan-divider">OR</p>

          <form onSubmit={handleSubmit} className="scan-form">
            <input
              type="text"
              inputMode="numeric"
              maxLength={4}
              value={scanCode}
              onChange={(e) => setScanCode(e.target.value.replace(/\D/g, ''))}
              placeholder="----"
              required
            />
            <button type="submit" className="btn primary-btn">
              <ScanLine size={16} /> Approve by Code
            </button>
          </form>
          {scanResult && (
            <p className={`scan-message ${scanResult.success ? 'success' : 'error'}`}>
              {scanResult.message}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
