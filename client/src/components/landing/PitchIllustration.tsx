/**
 * Decorative top-down illustration of a floodlit sports pitch.
 * Pure SVG, so it stays sharp on every screen size and needs no image assets.
 */
export function PitchIllustration({ className }: { className?: string }) {
  // Alternating mowing stripes drawn over the base gradient.
  const stripes = [1, 3, 5, 7];

  return (
    <svg
      viewBox="0 0 400 540"
      className={className}
      role="img"
      aria-labelledby="pitch-illustration-title"
      xmlns="http://www.w3.org/2000/svg"
    >
      <title id="pitch-illustration-title">
        Illustration of a floodlit sports turf pitch
      </title>

      <defs>
        <linearGradient id="pitch-base" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#065f46" />
          <stop offset="55%" stopColor="#047857" />
          <stop offset="100%" stopColor="#059669" />
        </linearGradient>

        <radialGradient id="pitch-light" cx="50%" cy="0%" r="85%">
          <stop offset="0%" stopColor="#ffffff" stopOpacity="0.34" />
          <stop offset="55%" stopColor="#ffffff" stopOpacity="0.04" />
          <stop offset="100%" stopColor="#000000" stopOpacity="0.3" />
        </radialGradient>

        <clipPath id="pitch-clip">
          <rect width="400" height="540" rx="24" />
        </clipPath>
      </defs>

      <g clipPath="url(#pitch-clip)">
        {/* Turf base + stripes */}
        <rect width="400" height="540" fill="url(#pitch-base)" />
        {stripes.map((index) => (
          <rect
            key={index}
            x={index * 50}
            y="0"
            width="50"
            height="540"
            fill="#ffffff"
            opacity="0.055"
          />
        ))}
        <rect width="400" height="540" fill="url(#pitch-light)" />

        {/* Pitch markings */}
        <g
          stroke="#ffffff"
          strokeOpacity="0.88"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          fill="none"
        >
          {/* Goals */}
          <rect x="170" y="8" width="60" height="16" rx="3" />
          <rect x="170" y="516" width="60" height="16" rx="3" />

          {/* Boundary + halfway line */}
          <rect x="24" y="24" width="352" height="492" rx="2" />
          <path d="M24 270h352" />

          {/* Centre circle + spot */}
          <circle cx="200" cy="270" r="52" />
          <circle cx="200" cy="270" r="3.5" fill="#ffffff" stroke="none" />

          {/* Top penalty area, six-yard box, spot and arc */}
          <rect x="112" y="24" width="176" height="64" />
          <rect x="158" y="24" width="84" height="26" />
          <circle cx="200" cy="74" r="2.5" fill="#ffffff" stroke="none" />
          <path d="M150 88A50 50 0 0 1 250 88" />

          {/* Bottom penalty area, six-yard box, spot and arc */}
          <rect x="112" y="452" width="176" height="64" />
          <rect x="158" y="490" width="84" height="26" />
          <circle cx="200" cy="466" r="2.5" fill="#ffffff" stroke="none" />
          <path d="M150 452A50 50 0 0 0 250 452" />

          {/* Corner arcs */}
          <path d="M24 38A14 14 0 0 0 38 24" />
          <path d="M362 24A14 14 0 0 0 376 38" />
          <path d="M38 516A14 14 0 0 0 24 502" />
          <path d="M376 502A14 14 0 0 0 362 516" />
        </g>
      </g>
    </svg>
  );
}
