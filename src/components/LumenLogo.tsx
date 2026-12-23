interface LumenLogoProps {
  className?: string;
}

export function LumenLogo({ className = "w-5 h-5" }: LumenLogoProps) {
  return (
    <svg
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="lumenBg" x1="8" y1="6" x2="56" y2="58" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#162033" />
          <stop offset="55%" stopColor="#0B0F19" />
          <stop offset="100%" stopColor="#07090F" />
        </linearGradient>
        <linearGradient id="lumenRim" x1="10" y1="4" x2="54" y2="60" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#7DD3FC" stopOpacity="0.65" />
          <stop offset="50%" stopColor="#38BDF8" stopOpacity="0.22" />
          <stop offset="100%" stopColor="#818CF8" stopOpacity="0.45" />
        </linearGradient>
        <radialGradient id="lumenGlow" cx="0" cy="0" r="1" gradientUnits="userSpaceOnUse" gradientTransform="translate(32 32) scale(24)">
          <stop offset="0%" stopColor="#38BDF8" stopOpacity="0.34" />
          <stop offset="100%" stopColor="#38BDF8" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="lumenPrism" x1="23" y1="19" x2="45" y2="45" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#F0F9FF" />
          <stop offset="48%" stopColor="#7DD3FC" />
          <stop offset="100%" stopColor="#38BDF8" />
        </linearGradient>
      </defs>

      <rect x="4" y="4" width="56" height="56" rx="16" fill="url(#lumenBg)" />
      <rect x="4" y="4" width="56" height="56" rx="16" fill="url(#lumenGlow)" />
      <rect
        x="4.75"
        y="4.75"
        width="54.5"
        height="54.5"
        rx="15.25"
        stroke="url(#lumenRim)"
        strokeWidth="1.5"
      />

      <path
        d="M25.5 20.6C25.5 19.2 27.05 18.36 28.23 19.12L44.8 29.82C45.88 30.52 45.88 32.1 44.8 32.8L28.23 43.5C27.05 44.26 25.5 43.42 25.5 42.02V20.6Z"
        fill="url(#lumenPrism)"
      />
    </svg>
  );
}
