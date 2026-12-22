import type { EscapeItemKind, WeaponKind } from '../game/types';

export function ManorTitleEmblem() {
  return (
    <svg
      viewBox="0 0 540 148"
      className="w-full max-w-[460px] h-auto"
      aria-label="Blackwood Manor"
      role="img"
    >
      <defs>
        <linearGradient id="brassStroke" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#efe2c4" />
          <stop offset="55%" stopColor="#c79e58" />
          <stop offset="100%" stopColor="#7a5b2c" />
        </linearGradient>
      </defs>
      {/* Subtle antique key crest */}
      <g transform="translate(270, 24)" fill="none" stroke="url(#brassStroke)" strokeWidth="1.8">
        <line x1="-120" y1="0" x2="-24" y2="0" opacity="0.65" />
        <line x1="24" y1="0" x2="120" y2="0" opacity="0.65" />
        <circle cx="0" cy="0" r="8" />
        <path d="M-12 0 L0 -12 L12 0 L0 12 Z" opacity="0.85" />
        <circle cx="0" cy="0" r="2.2" fill="#9e1f24" stroke="none" />
      </g>
      <text
        x="270"
        y="84"
        textAnchor="middle"
        fontFamily="Cinzel, Georgia, serif"
        fontWeight="700"
        fontSize="54"
        letterSpacing="5"
        fill="#ece5d9"
        stroke="#0a0808"
        strokeWidth="5"
        paintOrder="stroke fill"
      >
        BLACKWOOD
      </text>
      <text
        x="270"
        y="122"
        textAnchor="middle"
        fontFamily="Cinzel, Georgia, serif"
        fontWeight="600"
        fontSize="24"
        letterSpacing="12"
        fill="#c79e58"
        stroke="#0a0808"
        strokeWidth="3.5"
        paintOrder="stroke fill"
      >
        MANOR
      </text>
      {/* Hairline blood-red accent underline */}
      <line x1="168" y1="138" x2="372" y2="138" stroke="#9e1f24" strokeWidth="1.5" opacity="0.85" />
    </svg>
  );
}

export function EscapeItemIcon({
  kind,
  collected,
}: {
  kind: EscapeItemKind;
  collected: boolean;
}) {
  const stroke = collected ? '#e7bf6d' : '#7a756c';
  const fill = collected ? 'rgba(201, 156, 77, 0.22)' : 'rgba(20, 18, 18, 0.5)';

  if (kind === 'gate_key') {
    return (
      <svg viewBox="0 0 24 24" className="w-5 h-5" fill="none">
        <circle cx="7" cy="12" r="4" fill={fill} stroke={stroke} strokeWidth="1.8" />
        <path d="M11 12H21M17 12V16M20 12V15" stroke={stroke} strokeWidth="1.8" strokeLinecap="round" />
      </svg>
    );
  }
  if (kind === 'power_fuse') {
    return (
      <svg viewBox="0 0 24 24" className="w-5 h-5" fill="none">
        <rect x="7" y="4" width="10" height="16" rx="2" fill={fill} stroke={stroke} strokeWidth="1.8" />
        <path d="M7 8H17M7 16H17M12 9.5L10.5 12H13.5L12 14.5" stroke={stroke} strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    );
  }
  if (kind === 'bolt_cutters') {
    return (
      <svg viewBox="0 0 24 24" className="w-5 h-5" fill="none">
        <path d="M7 20L10.5 10.5M17 20L13.5 10.5" stroke={stroke} strokeWidth="2" strokeLinecap="round" />
        <path d="M8.5 10C8.5 6.5 10.5 4.5 12 4.5C13.5 4.5 15.5 6.5 15.5 10L12 11.5L8.5 10Z" fill={fill} stroke={stroke} strokeWidth="1.6" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 24 24" className="w-5 h-5" fill="none">
      <path d="M6 19L16 7C17 5.8 18.8 5.8 19.5 7C20 7.8 19.8 8.8 19 9.5" stroke={stroke} strokeWidth="2" strokeLinecap="round" />
      <path d="M5 18L7 20" stroke={stroke} strokeWidth="2.2" strokeLinecap="round" />
    </svg>
  );
}

export function WeaponIcon({ kind }: { kind: WeaponKind }) {
  if (kind === 'flare_gun') {
    return (
      <svg viewBox="0 0 24 24" className="w-5 h-5" fill="none">
        <path d="M4 9H19V13H10L8 19H5L6.5 13H4V9Z" fill="rgba(194,53,53,0.35)" stroke="#e06558" strokeWidth="1.7" strokeLinejoin="round" />
        <circle cx="19" cy="11" r="1.4" fill="#ffd27d" />
      </svg>
    );
  }
  if (kind === 'taser') {
    return (
      <svg viewBox="0 0 24 24" className="w-5 h-5" fill="none">
        <path d="M6 19L15 7" stroke="#8abce8" strokeWidth="2.4" strokeLinecap="round" />
        <path d="M13 5L16.5 4L15 7.5L18.5 7L14 11" stroke="#c8e7ff" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    );
  }
  if (kind === 'flashbulb') {
    return (
      <svg viewBox="0 0 24 24" className="w-5 h-5" fill="none">
        <rect x="4" y="8" width="16" height="11" rx="2" fill="rgba(220,210,190,0.18)" stroke="#ded8cc" strokeWidth="1.7" />
        <circle cx="12" cy="13.5" r="3.2" stroke="#ded8cc" strokeWidth="1.6" />
        <path d="M16 8V5H19V8" stroke="#ffd885" strokeWidth="1.6" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 24 24" className="w-5 h-5" fill="none">
      <path d="M5 19L18 5C19 4 20 5 19 6L7 19.5Z" fill="rgba(155,112,72,0.35)" stroke="#cf9c69" strokeWidth="1.6" strokeLinejoin="round" />
    </svg>
  );
}
