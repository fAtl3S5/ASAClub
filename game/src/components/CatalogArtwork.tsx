import { useState, type ReactNode } from 'react';
import manifest from './catalog-artwork.json';

const known = { locker: new Set(manifest.locker), city: new Set(manifest.city) };

/** Cached raster previews of our own 3D models; shops do not start extra WebGL renderers. */
export default function CatalogArtwork({ id, kind, fallback }: { id: string; kind: 'locker' | 'city'; fallback?: ReactNode }) {
  const [failed, setFailed] = useState<string | null>(null);
  if (!known[kind].has(id) || failed === id) return <>{fallback}</>;
  return <img src={`/assets/catalog/${kind}/${id}.webp`} width={320} height={260} alt="" aria-hidden="true"
    loading="lazy" decoding="async" onError={() => setFailed(id)} />;
}
