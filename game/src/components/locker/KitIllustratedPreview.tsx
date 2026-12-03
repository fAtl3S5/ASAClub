// Explicit lightweight fallback for unavailable WebGL. The approved front/back
// illustrations retain the same draft and customization controls.
import { useEffect, useRef, useState } from 'react';
import { Expand, ZoomIn } from 'lucide-react';
import { drawKitIllustration, loadIllustration } from './kitIllustration';
import { PIECE_LABEL, type KitContext, type KitDesign, type KitPiece } from './kitTemplates';
import './kit-preview.css';

export type KitPreviewProps = { kit: KitDesign; ctx: KitContext; showBack?: boolean; piece?: KitPiece };
type View = 'front' | 'back';
type Crop = [number, number, number, number];
const DETAILS: Record<View, Record<KitPiece, Crop>> = {
  front: { jersey: [170, 190, 600, 560], pants: [290, 690, 400, 275], socks: [280, 920, 400, 365],
    helmet: [400, 0, 210, 235], gloves: [660, 590, 150, 255], skates: [270, 1230, 490, 260], stick: [70, 365, 210, 1130] },
  back: { jersey: [200, 190, 600, 555], pants: [285, 690, 420, 270], socks: [285, 915, 420, 380],
    helmet: [415, 5, 190, 220], gloves: [170, 585, 145, 245], skates: [270, 1235, 430, 270], stick: [715, 350, 230, 1140] },
};

export default function KitIllustratedPreview({ kit, ctx, showBack = false, piece = 'jersey' }: KitPreviewProps) {
  const view: View = showBack ? 'back' : 'front';
  const host = useRef<HTMLDivElement>(null), canvas = useRef<HTMLCanvasElement>(null);
  const source = useRef<HTMLCanvasElement | null>(null), renderCount = useRef(0);
  const [asset, setAsset] = useState<{ view: View; image: HTMLImageElement } | null>(null);
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [retry, setRetry] = useState(0), [zoom, setZoom] = useState(false);
  const [fontReady, setFontReady] = useState(0);
  useEffect(() => {
    let disposed = false;
    document.fonts?.ready.then(() => { if (!disposed) setFontReady(n => n + 1); });
    return () => { disposed = true; };
  }, []);
  useEffect(() => {
    let disposed = false;
    setStatus('loading'); setAsset(null);
    loadIllustration(view).then(image => { if (!disposed) setAsset({ view, image }); })
      .catch(() => { if (!disposed) setStatus('error'); });
    return () => { disposed = true; };
  }, [view, retry]);

  useEffect(() => {
    if (!asset || asset.view !== view || !canvas.current) return;
    try {
      const full = source.current ?? (source.current = document.createElement('canvas'));
      drawKitIllustration(full, kit, ctx, view, asset.image);
      const output = canvas.current;
      output.width = 1024; output.height = 1536;
      const paint = output.getContext('2d');
      if (!paint) throw new Error('Canvas unavailable');
      paint.imageSmoothingEnabled = true; paint.imageSmoothingQuality = 'high';
      if (!zoom) paint.drawImage(full, 0, 0, output.width, output.height);
      else {
        paint.fillStyle = '#c9dff3'; paint.fillRect(0, 0, output.width, output.height);
        const [x, y, w, h] = DETAILS[view][piece];
        const scale = Math.min(output.width * .91 / w, output.height * .85 / h);
        paint.drawImage(full, x, y, w, h, (output.width - w * scale) / 2, (output.height - h * scale) / 2, w * scale, h * scale);
      }
      if (host.current) host.current.dataset.renderCount = String(++renderCount.current);
      setStatus('ready');
    } catch { setStatus('error'); }
  }, [asset, view, kit, ctx, zoom, piece, fontReady]);

  return (
    <div ref={host} className="lk-kit-preview lki-preview" data-renderer="illustrated" data-status={status}
      data-view={view} data-render-count={renderCount.current} aria-busy={status === 'loading'}>
      <div className="lki-canvas-wrap" hidden={status !== 'ready'}>
        <canvas ref={canvas} width={1024} height={1536} role="img"
          aria-label={`${zoom ? PIECE_LABEL[piece] : 'Хоккеист в вашей форме'}, ${showBack ? 'вид со спины' : 'вид спереди'}`} />
      </div>
      {status === 'loading' && <div className="lki-state" role="status">Загружаем форму…</div>}
      {status === 'error' && <div className="lki-state" role="alert"><span>Не удалось загрузить рисунок формы</span>
        <button type="button" onClick={() => setRetry(n => n + 1)}>Повторить загрузку</button></div>}
      {status === 'ready' && <>
        <div className="lki-tools" role="group" aria-label="Масштаб формы">
          <button type="button" aria-label={zoom ? 'Показать весь комплект' : 'Рассмотреть выбранный элемент'}
            title={zoom ? 'Весь комплект' : `Рассмотреть: ${PIECE_LABEL[piece]}`} aria-pressed={zoom} onClick={() => setZoom(z => !z)}>
            {zoom ? <Expand size={21} aria-hidden="true" /> : <ZoomIn size={21} aria-hidden="true" />}
          </button>
        </div>
        <div className="lki-stage-label"><b>{zoom ? PIECE_LABEL[piece] : 'Ваша форма'}</b><span>{showBack ? 'Вид со спины' : 'Вид спереди'}</span></div>
      </>}
    </div>
  );
}
