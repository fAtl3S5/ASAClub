import './home-ambient.css';

// Живой фон главной: северное сияние, ледяные искры и разметка катка. Только CSS и transform.
const SPARKS = Array.from({ length: 22 }, (_, i) => ({
  left: (i * 29 + 7) % 100,
  size: 3 + (i % 3),
  dur: 14 + (i * 5) % 11,
  delay: -((i * 7) % 18),
  drift: ((i % 5) - 2) * 14,
}));

export default function HomeAmbient() {
  return (
    <div className="hm-amb" aria-hidden="true">
      <i className="hm-amb-glow a" />
      <i className="hm-amb-glow b" />
      <i className="hm-amb-glow c" />
      <svg className="hm-amb-rink" viewBox="0 0 400 800" preserveAspectRatio="xMidYMid slice" fill="none" stroke="currentColor" strokeWidth="1.2">
        <circle cx="200" cy="470" r="118" />
        <circle cx="200" cy="470" r="5" fill="currentColor" stroke="none" />
        <path d="M-10 470h420" />
        <path d="M60 130a150 150 0 0 0 280 0" />
        <circle cx="70" cy="690" r="46" />
        <circle cx="330" cy="690" r="46" />
      </svg>
      <span className="hm-amb-sparks">
        {SPARKS.map((s, i) => (
          <i key={i} style={{ left: s.left + '%', width: s.size, height: s.size, animationDuration: s.dur + 's', animationDelay: s.delay + 's', ['--dx' as string]: s.drift + 'px' }} />
        ))}
      </span>
    </div>
  );
}
