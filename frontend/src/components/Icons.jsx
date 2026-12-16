export function BrandMark({ className = 'w-6 h-6' }) {
  return (
    <svg viewBox="0 0 36 36" fill="none" className={className} aria-hidden="true">
      {/* Outer open sage-moss circuit arc with lower-right opening */}
      <path
        d="M 29.8 18.2 A 12.8 12.8 0 1 0 23.8 27.3"
        stroke="#3D8C5A"
        strokeWidth="2.3"
        strokeLinecap="round"
      />
      {/* Upper inner eye dome completing the lowercase e */}
      <path
        d="M 11.2 13.8 A 5.9 5.9 0 0 1 22.8 13.8 Z"
        stroke="#4F9B6B"
        strokeWidth="1.9"
        strokeLinejoin="round"
      />
      {/* Parallel lower-inner sage-moss trace */}
      <path
        d="M 11.2 19.2 A 6.2 6.2 0 0 0 20.6 22.4"
        stroke="#4F9B6B"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
      {/* Main warm-bone lowercase e trace + 45-degree pin node */}
      <path
        d="M 7.8 16.5 H 26.5 A 9.5 9.5 0 1 0 23.7 23.2 L 28.4 27.9"
        stroke="#F4F2EC"
        strokeWidth="2.1"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="30.2" cy="29.7" r="2.2" stroke="#F4F2EC" strokeWidth="1.9" fill="#0A1611" />
    </svg>
  );
}

export function ArrowRightIcon({ className = 'w-4 h-4' }) {
  return (
    <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.6" className={className}>
      <path d="M4 10h11M11 5l5 5-5 5" strokeLinecap="square" strokeLinejoin="miter" />
    </svg>
  );
}

export function ChevronDownIcon({ className = 'w-4 h-4' }) {
  return (
    <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.6" className={className}>
      <path d="M5 7.5l5 5 5-5" strokeLinecap="square" strokeLinejoin="miter" />
    </svg>
  );
}

export function LayersIcon({ className = 'w-4 h-4' }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" className={className}>
      <path d="M12 4l9 4.5-9 4.5-9-4.5L12 4z" />
      <path d="M3 12.5l9 4.5 9-4.5" />
      <path d="M3 16.5l9 4.5 9-4.5" />
    </svg>
  );
}

export function CameraFrameIcon({ className = 'w-5 h-5' }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" className={className}>
      <path d="M4 8V5h3M20 8V5h-3M4 16v3h3M20 16v3h-3" strokeLinecap="square" />
      <rect x="7.5" y="8.5" width="9" height="7" rx="0.75" />
      <circle cx="12" cy="12" r="1.8" />
    </svg>
  );
}

export function MapPinIcon({ className = 'w-4 h-4' }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" className={className}>
      <path d="M12 21s6-5.4 6-11a6 6 0 1 0-12 0c0 5.6 6 11 6 11z" />
      <circle cx="12" cy="10" r="2" />
    </svg>
  );
}

export function ShieldLedgerIcon({ className = 'w-4 h-4' }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" className={className}>
      <path d="M12 3l7 3v5c0 4.6-2.9 8.2-7 10-4.1-1.8-7-5.4-7-10V6l7-3z" />
      <path d="M9 12.2l2 2 4-4.2" strokeLinecap="square" />
    </svg>
  );
}

export function QrMatrixIcon({ className = 'w-4 h-4' }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" className={className}>
      <rect x="4" y="4" width="6" height="6" />
      <rect x="14" y="4" width="6" height="6" />
      <rect x="4" y="14" width="6" height="6" />
      <path d="M14 14h2v2h-2zM18 14h2v2h-2zM14 18h2v2h-2zM18 18h2v2h-2z" />
    </svg>
  );
}

export function UserRiderIcon({ className = 'w-4 h-4' }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" className={className}>
      <circle cx="12" cy="8" r="3.2" />
      <path d="M5.5 19.5c.8-3.4 3.4-5 6.5-5s5.7 1.6 6.5 5" strokeLinecap="square" />
    </svg>
  );
}

export function FactoryNodeIcon({ className = 'w-4 h-4' }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" className={className}>
      <path d="M3 20V10l6 3V10l6 3V6h6v14H3z" strokeLinejoin="miter" />
      <path d="M7 20v-3M12 20v-3M17 20v-3" />
    </svg>
  );
}

export function ClockRingIcon({ className = 'w-4 h-4' }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" className={className}>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M12 7.5V12l3 2" strokeLinecap="square" />
    </svg>
  );
}

export function RefreshIcon({ className = 'w-4 h-4' }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" className={className}>
      <path d="M19 8a8 8 0 0 0-13.5-2.5L4 7" strokeLinecap="square" />
      <path d="M4 3v4h4" strokeLinecap="square" />
      <path d="M5 16a8 8 0 0 0 13.5 2.5L20 17" strokeLinecap="square" />
      <path d="M20 21v-4h-4" strokeLinecap="square" />
    </svg>
  );
}

export function CloseIcon({ className = 'w-4 h-4' }) {
  return (
    <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.6" className={className}>
      <path d="M5 5l10 10M15 5L5 15" strokeLinecap="square" />
    </svg>
  );
}
