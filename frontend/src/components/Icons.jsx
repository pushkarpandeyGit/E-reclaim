export function BrandMark({ className = 'w-5 h-5' }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" className={className}>
      <path d="M4 12a8 8 0 0 1 13.6-5.7" strokeLinecap="square" />
      <path d="M20 12a8 8 0 0 1-13.6 5.7" strokeLinecap="square" />
      <rect x="9.5" y="9.5" width="5" height="5" rx="0.5" />
      <path d="M12 4v3M12 17v3M4 12h3M17 12h3" strokeLinecap="square" />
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
