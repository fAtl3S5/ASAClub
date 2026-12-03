import './brand-loading.css';

export interface BrandLoadingProps {
  label?: string;
  compact?: boolean;
}

export default function BrandLoading({ label = 'Выходим на лёд...', compact = false }: BrandLoadingProps) {
  return (
    <div className={`asa-loading${compact ? ' asa-loading--compact' : ''}`} role="status" aria-live="polite">
      <img className="asa-loading__logo" src="/brand/atlant-plate.svg" alt="" width={104} height={104} />
      <span className="asa-loading__wordmark">ASA <span>GAME</span></span>
      <div className="asa-loading__indicator" aria-hidden="true" />
      <p className="asa-loading__label">{label}</p>
    </div>
  );
}
