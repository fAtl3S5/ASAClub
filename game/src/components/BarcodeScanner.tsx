import { useEffect, useRef, useState, type FormEvent } from 'react';
import { BrowserMultiFormatReader, type IScannerControls } from '@zxing/browser';
import { BarcodeFormat, DecodeHintType } from '@zxing/library';
import { Keyboard, X } from 'lucide-react';

const FORMATS = [BarcodeFormat.EAN_13, BarcodeFormat.EAN_8, BarcodeFormat.UPC_A, BarcodeFormat.UPC_E, BarcodeFormat.CODE_128];

/** Reads a product barcode from the camera. When the camera is not available the code can be typed. */
export default function BarcodeScanner({ onCode, onClose }: { onCode: (code: string) => void; onClose: () => void }) {
  const video = useRef<HTMLVideoElement>(null);
  const [error, setError] = useState('');
  const [typing, setTyping] = useState(false);
  const [manual, setManual] = useState('');

  useEffect(() => {
    if (typing) return;
    let controls: IScannerControls | undefined;
    let done = false;
    const hints = new Map();
    hints.set(DecodeHintType.POSSIBLE_FORMATS, FORMATS);
    const reader = new BrowserMultiFormatReader(hints, { delayBetweenScanAttempts: 150 });
    const element = video.current;
    if (!element) return;
    reader.decodeFromConstraints({ video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 720 } } }, element, (result, _err, c) => {
      controls = c;
      if (result && !done) {
        const text = result.getText().replace(/\D/g, '');
        if (text.length >= 8) { done = true; c.stop(); onCode(text); }
      }
    }).then(c => { controls = c; }).catch(() => {
      setError('Камера недоступна. Разреши доступ к камере или введи цифры с упаковки.');
    });
    return () => { controls?.stop(); };
  }, [typing, onCode]);

  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const code = manual.replace(/\D/g, '');
    if (code.length >= 8 && code.length <= 14) onCode(code);
    else setError('Штрихкод — это 8–14 цифр под полосками');
  }

  return <div className="fd-scan" role="dialog" aria-modal="true" aria-label="Сканер штрихкода">
    <header>
      <span>Наведи камеру на штрихкод</span>
      <button type="button" className="fd-icon" aria-label="Закрыть" onClick={onClose}><X size={18} /></button>
    </header>
    {!typing && <div className="fd-scan-stage">
      <video ref={video} muted playsInline autoPlay aria-label="Видео с камеры" />
      <i className="fd-scan-frame" aria-hidden="true" />
    </div>}
    {typing && <form className="fd-scan-manual" onSubmit={submit}>
      <label className="fd-field"><span>Цифры под штрихкодом</span><input inputMode="numeric" pattern="[0-9 ]*" autoFocus value={manual} onChange={e => setManual(e.target.value)} placeholder="4600000000000" maxLength={16} /></label>
      <button type="submit" className="fd-btn primary wide">Найти продукт</button>
    </form>}
    {error && <p className="state-error" role="alert">{error}</p>}
    <footer>
      <button type="button" className="fd-btn" onClick={() => { setError(''); setTyping(t => !t); }}><Keyboard size={17} />{typing ? 'Снова камера' : 'Ввести цифры'}</button>
    </footer>
  </div>;
}
