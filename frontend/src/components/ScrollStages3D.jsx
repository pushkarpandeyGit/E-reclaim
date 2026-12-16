import { useEffect, useRef, useState } from 'react';
import {
  ArrowRightIcon,
  CameraFrameIcon,
  ClockRingIcon,
  MapPinIcon,
  ShieldLedgerIcon,
} from './Icons';

function StageSchematic({ code, isDark }) {
  const strokeMain = isDark ? '#63A375' : '#3D8C5A';
  const strokeSub = isDark ? '#2B4C3B' : '#B9B1A0';
  const textCol = isDark ? '#A4B9AC' : '#526258';

  if (code === '01') {
    return (
      <svg viewBox="0 0 280 120" className="mb-3 h-24 w-full" role="img" aria-label="Photo screening with scan beam">
        <rect x="12" y="12" width="84" height="96" rx="3" fill={isDark ? '#0F2018' : '#F4F2EC'} stroke={strokeSub} strokeWidth="1.2" />
        <rect x="30" y="30" width="48" height="34" rx="2" fill="none" stroke={strokeMain} strokeWidth="1.6" />
        <rect x="36" y="37" width="36" height="20" rx="1" fill={strokeMain} opacity="0.35" />
        <rect x="24" y="64" width="60" height="6" rx="1" fill="none" stroke={strokeMain} strokeWidth="1.4" />
        <rect x="66" y="76" width="22" height="20" rx="3" fill="none" stroke={strokeSub} strokeWidth="1.4" />
        <rect x="70" y="81" width="14" height="9" rx="1" fill={strokeMain} opacity="0.5" />
        <path d="M18 26v-8h10M90 18h10v8M100 100v8H90M28 108H18v-8" fill="none" stroke={strokeMain} strokeWidth="2" strokeLinecap="square" />
        <rect x="16" y="20" width="76" height="7" fill={strokeMain} opacity="0.3">
          <animate attributeName="y" values="18;88;18" dur="3.2s" repeatCount="indefinite" />
        </rect>
        <line x1="16" y1="24" x2="92" y2="24" stroke={strokeMain} strokeWidth="1.6">
          <animate attributeName="y1" values="24;94;24" dur="3.2s" repeatCount="indefinite" />
          <animate attributeName="y2" values="24;94;24" dur="3.2s" repeatCount="indefinite" />
        </line>
        <line x1="96" y1="52" x2="142" y2="34" stroke={strokeMain} strokeWidth="1.4" className="route-dash" />
        <line x1="96" y1="68" x2="142" y2="86" stroke={strokeSub} strokeWidth="1.4" className="route-dash" />
        <circle r="3" fill={strokeMain}>
          <animateMotion dur="2.4s" repeatCount="indefinite" path="M96 52 L142 34" />
        </circle>
        <rect x="144" y="16" width="124" height="36" rx="3" fill={strokeMain} opacity="0.14" stroke={strokeMain} strokeWidth="1.4" />
        <path d="M154 26l4 5 8-9" fill="none" stroke={strokeMain} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" transform="translate(0 8)" />
        <text x="212" y="39" textAnchor="middle" fill={strokeMain} fontSize="10" fontFamily="IBM Plex Mono, monospace">
          HARDWARE MATCH
        </text>
        <rect x="144" y="68" width="124" height="36" rx="3" fill="none" stroke={strokeSub} strokeWidth="1.4" />
        <path d="M154 78l4 5 8-9" fill="none" stroke={textCol} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" transform="translate(0 8)" />
        <text x="212" y="91" textAnchor="middle" fill={textCol} fontSize="10" fontFamily="IBM Plex Mono, monospace">
          SAFETY SCREEN
        </text>
      </svg>
    );
  }
  if (code === '02') {
    const routePath = 'M74 84 C118 66, 138 78, 176 58 S 222 44, 246 40';
    return (
      <svg viewBox="0 0 280 120" className="mb-3 h-24 w-full" role="img" aria-label="Campus routing within 25 kilometre radius">
        <path d="M0 34h280M0 86h280M62 0v120M150 0v120M226 0v120" stroke={strokeSub} strokeWidth="5" opacity="0.5" fill="none" />
        <path d="M0 34h280M0 86h280M62 0v120M150 0v120M226 0v120" stroke={strokeSub} strokeWidth="1" fill="none" />
        <circle cx="74" cy="84" r="52" fill="none" stroke={strokeSub} strokeWidth="1" strokeDasharray="4 4" />
        <circle cx="74" cy="84" r="34" fill="none" stroke={strokeMain} strokeWidth="1.2" opacity="0.7">
          <animate attributeName="r" values="30;38;30" dur="3.4s" repeatCount="indefinite" />
          <animate attributeName="opacity" values="0.9;0.35;0.9" dur="3.4s" repeatCount="indefinite" />
        </circle>
        <circle cx="74" cy="84" r="17" fill={strokeMain} opacity="0.16" stroke={strokeMain} strokeWidth="1.4" />
        <rect x="68" y="78" width="12" height="12" rx="2" fill={strokeMain} />
        <path d="M74 78 L74 64 M82 84 L94 76" stroke={strokeMain} strokeWidth="1.6" strokeLinecap="round" />
        <text x="60" y="112" fill={textCol} fontSize="9" fontFamily="IBM Plex Mono, monospace">VIT</text>
        <path d={routePath} fill="none" stroke="#C78A3B" strokeWidth="2" strokeLinecap="round" className="route-dash" />
        <circle r="4" fill="#C78A3B" stroke={isDark ? '#0A1611' : '#F4F2EC'} strokeWidth="1.5">
          <animateMotion dur="4s" repeatCount="indefinite" path={routePath} />
        </circle>
        <rect x="238" y="28" width="26" height="24" rx="2" fill="none" stroke="#C78A3B" strokeWidth="1.6" />
        <path d="M244 52v-12h6v12M254 52V36h5v16" fill="none" stroke="#C78A3B" strokeWidth="1.6" />
        <text x="251" y="22" textAnchor="middle" fill="#C78A3B" fontSize="9" fontFamily="IBM Plex Mono, monospace">CPCB</text>
        <text x="176" y="104" textAnchor="middle" fill={textCol} fontSize="9.5" fontFamily="IBM Plex Mono, monospace">
          25 KM CPCB RADIUS
        </text>
      </svg>
    );
  }
  if (code === '03') {
    const ticks = Array.from({ length: 12 }, (_, i) => i * 30);
    return (
      <svg viewBox="0 0 280 120" className="mb-3 h-24 w-full" role="img" aria-label="SLA pickup clock">
        <circle cx="64" cy="60" r="38" fill={isDark ? '#0F2018' : '#F4F2EC'} stroke={strokeSub} strokeWidth="1.2" />
        <circle
          cx="64"
          cy="60"
          r="38"
          fill="none"
          stroke={strokeMain}
          strokeWidth="4"
          strokeDasharray="150 240"
          transform="rotate(-90 64 60)"
        >
          <animate attributeName="stroke-dashoffset" values="0;150;0" dur="6s" repeatCount="indefinite" />
        </circle>
        {ticks.map((deg) => (
          <line
            key={deg}
            x1="64"
            y1="28"
            x2="64"
            y2="34"
            stroke={textCol}
            strokeWidth="1.6"
            transform={`rotate(${deg} 64 60)`}
          />
        ))}
        <line x1="64" y1="60" x2="48" y2="46" stroke={textCol} strokeWidth="2.4" strokeLinecap="round" />
        <g className="clock-hand-spin">
          <line x1="64" y1="60" x2="64" y2="36" stroke={strokeMain} strokeWidth="2.4" strokeLinecap="round" />
        </g>
        <circle cx="64" cy="60" r="4" fill={strokeMain} stroke={isDark ? '#0A1611' : '#F4F2EC'} strokeWidth="1.5" />
        <text x="64" y="102" textAnchor="middle" fill={strokeMain} fontSize="9.5" fontFamily="IBM Plex Mono, monospace">
          SLA CLOCK
        </text>
        <path d="M122 36h138M122 60h112M122 84h92" stroke={strokeSub} strokeWidth="1.2" />
        <circle cx="122" cy="36" r="3.5" fill={strokeMain} />
        <circle cx="122" cy="60" r="3.5" fill="#C78A3B" />
        <circle cx="122" cy="84" r="3.5" fill={strokeMain} />
        <text x="134" y="39" fill={textCol} fontSize="9.5" fontFamily="IBM Plex Mono, monospace">
          CLAIM -&gt; ACTIVE WINDOW
        </text>
        <text x="134" y="63" fill="#C78A3B" fontSize="9.5" fontFamily="IBM Plex Mono, monospace">
          MISSED -&gt; RE-ASSIGN NEXT
        </text>
        <text x="134" y="87" fill={textCol} fontSize="9.5" fontFamily="IBM Plex Mono, monospace">
          ZERO DROPPED PICKUPS
        </text>
        <circle r="3" fill="#C78A3B">
          <animateMotion dur="3s" repeatCount="indefinite" path="M122 36 H252" />
        </circle>
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 280 120" className="mb-3 h-24 w-full" role="img" aria-label="Submitted to certified custody chain">
      <line x1="82" y1="58" x2="198" y2="58" stroke={strokeMain} strokeWidth="2" className="route-dash" />
      <circle r="3.5" fill="#C78A3B">
        <animateMotion dur="3.2s" repeatCount="indefinite" path="M82 58 H198" />
      </circle>
      <rect x="14" y="34" width="68" height="48" rx="4" fill={isDark ? '#0F2018' : '#F4F2EC'} stroke={strokeSub} strokeWidth="1.4" />
      <path d="M28 52h40M28 62h40M33 46v28M63 46v28" stroke={textCol} strokeWidth="1.6" />
      <rect x="106" y="34" width="68" height="48" rx="4" fill={strokeMain} opacity="0.14" stroke={strokeMain} strokeWidth="1.8" />
      <g className="spin-slow" style={{ animationDuration: '20s' }}>
        <circle cx="140" cy="58" r="17" fill="none" stroke={strokeMain} strokeWidth="1.4" strokeDasharray="4 4" />
      </g>
      <rect x="129" y="47" width="9" height="9" fill="none" stroke={strokeMain} strokeWidth="1.6" />
      <rect x="142" y="47" width="9" height="9" fill="none" stroke={strokeMain} strokeWidth="1.6" />
      <rect x="129" y="60" width="9" height="9" fill={strokeMain} opacity="0.6" />
      <path d="M142 60h4v4h-4zM147 65h4v4h-4z" fill={strokeMain} />
      <rect x="198" y="34" width="68" height="48" rx="4" fill={strokeMain} opacity="0.14" stroke={strokeMain} strokeWidth="1.8" />
      <path d="M232 44 L246 50 V62 C246 71 240 77 232 80 C224 77 218 71 218 62 V50 Z" fill="none" stroke={strokeMain} strokeWidth="1.8" strokeLinejoin="round" />
      <path d="M226 62 L231 67 L240 56" fill="none" stroke={strokeMain} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="48" cy="34" r="7" fill={strokeMain} stroke={isDark ? '#0F2018' : '#F4F2EC'} strokeWidth="2" />
      <path d="M44.5 34.5l2.5 2.5 4.5-5" fill="none" stroke={isDark ? '#0A1611' : '#F4F2EC'} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="140" cy="34" r="7" fill={strokeMain} stroke={isDark ? '#0F2018' : '#F4F2EC'} strokeWidth="2" />
      <path d="M136.5 34.5l2.5 2.5 4.5-5" fill="none" stroke={isDark ? '#0A1611' : '#F4F2EC'} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="232" cy="34" r="7" fill="#C78A3B" stroke={isDark ? '#0F2018' : '#F4F2EC'} strokeWidth="2" />
      <path d="M228.5 34.5l2.5 2.5 4.5-5" fill="none" stroke={isDark ? '#0A1611' : '#F4F2EC'} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
      <text x="48" y="100" textAnchor="middle" fill={textCol} fontSize="9" fontFamily="IBM Plex Mono, monospace">
        SUBMITTED
      </text>
      <text x="140" y="100" textAnchor="middle" fill={strokeMain} fontSize="9" fontFamily="IBM Plex Mono, monospace">
        HANDOVER
      </text>
      <text x="232" y="100" textAnchor="middle" fill={strokeMain} fontSize="9" fontFamily="IBM Plex Mono, monospace">
        CERTIFIED
      </text>
    </svg>
  );
}

const STAGES = [
  {
    code: '01',
    title: 'Visual Screening & Authenticity Gate',
    subtitle: 'Instant Photo Triage',
    theme: 'bone',
    icon: CameraFrameIcon,
    targetPage: 'student',
    buttonText: 'Open Student Intake',
    description:
      'Uploaded device photos are screened to block duplicate claims, stock graphics, non-electronic clutter, and hazardous swollen batteries before scheduling a campus pickup.',
    metrics: [
      { label: 'Screening Precision', value: '96.4%' },
      { label: 'Duplicate Blocking', value: '100%' },
      { label: 'Hazard Screening', value: 'Automated' },
    ],
  },
  {
    code: '02',
    title: 'Campus Rider & Legal Facility Matching',
    subtitle: 'Location-Aware Routing',
    theme: 'obsidian',
    icon: MapPinIcon,
    targetPage: 'volunteer',
    buttonText: 'Open Dispatch Map',
    description:
      'Every accepted device matches the closest active volunteer around campus hostels while routing only to active, category-licensed CPCB recyclers within 25 km.',
    metrics: [
      { label: 'Facility Radius', value: '25.0 km Cap' },
      { label: 'Compliance Check', value: 'CPCB Active Only' },
      { label: 'Rider Assignment', value: 'Nearest Active' },
    ],
  },
  {
    code: '03',
    title: 'Timed Pickup Clocks & Auto Re-Routing',
    subtitle: 'Guaranteed Campus Collection',
    theme: 'bone',
    icon: ClockRingIcon,
    targetPage: 'volunteer',
    buttonText: 'View Volunteer Queue',
    description:
      'Claimed pickups run on a strict countdown window. If a volunteer gets delayed or misses pickup time, the request automatically rotates to the next closest campus rider.',
    metrics: [
      { label: 'Standard Window', value: '30 Minutes' },
      { label: 'Missed Window Rule', value: 'Auto Escalate' },
      { label: 'Block Visibility', value: 'Live Map Status' },
    ],
  },
  {
    code: '04',
    title: 'QR + OTP Handover & Public Audit Certificate',
    subtitle: 'End-to-End Accountability',
    theme: 'obsidian',
    icon: ShieldLedgerIcon,
    targetPage: 'student',
    buttonText: 'Verify Custody Chain',
    description:
      'Students verify physical handoff with a unique 6-digit OTP and scannable QR code. Every stage seals into a tamper-evident audit trail through final recycling certification.',
    metrics: [
      { label: 'Collection Lock', value: 'QR + 6-Digit OTP' },
      { label: 'Ledger Integrity', value: 'SHA-256 Sealed' },
      { label: 'Public Certificate', value: 'Downloadable Audit' },
    ],
  },
];

export default function ScrollStages3D({ onSelectPage }) {
  const cardRefs = useRef([]);
  const [transforms, setTransforms] = useState(
    STAGES.map((_, idx) => ({
      rx: idx === 0 ? 0 : 12,
      ry: 0,
      tz: 0,
      scale: idx === 0 ? 1 : 0.94,
      opacity: 1,
    }))
  );

  // Velocity Tilt state
  const [velocity, setVelocity] = useState(0);
  const lastScrollRef = useRef({ y: 0, time: 0 });
  const rafRef = useRef(null);

  useEffect(() => {
    let rafId = null;

    const update = () => {
      const vh = window.innerHeight || 800;
      const next = cardRefs.current.map((el, idx) => {
        if (!el) return { rx: 0, ry: 0, tz: 0, scale: 1, opacity: 1 };
        const rect = el.getBoundingClientRect();
        const centerY = rect.top + rect.height / 2;
        const offset = (centerY - vh * 0.5) / (vh * 0.65);
        const clamped = Math.max(-1.15, Math.min(1.15, offset));
        const absOffset = Math.abs(clamped);

        // Add velocity-based tilt
        const velocityTilt = Math.max(-3, Math.min(3, velocity * 0.5));

        return {
          rx: clamped * 14 + velocityTilt,
          ry: (idx % 2 === 0 ? -1 : 1) * clamped * 3.5,
          tz: -absOffset * 48,
          scale: 1 - absOffset * 0.06,
          opacity: 1 - Math.min(0.32, absOffset * 0.25),
        };
      });
      setTransforms(next);
      rafId = null;
    };

    const onScroll = () => {
      const now = performance.now();
      const y = window.scrollY;
      const dt = now - lastScrollRef.current.time;
      if (dt > 0) {
        const v = (y - lastScrollRef.current.y) / dt * 16; // Normalize to ~60fps
        setVelocity((prev) => prev * 0.85 + v * 0.15); // Smooth interpolation
      }
      lastScrollRef.current = { y, time: now };

      if (rafId === null) {
        rafId = window.requestAnimationFrame(update);
      }
    };

    update();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
      if (rafId !== null) window.cancelAnimationFrame(rafId);
    };
  }, []);

  return (
    <section className="relative overflow-hidden border-b border-linen bg-paper py-16 text-forest sm:py-20">
      {/* Subtle drifting contour line texture behind light cards */}
      <svg
        aria-hidden="true"
        viewBox="0 0 1440 700"
        preserveAspectRatio="none"
        className="pointer-events-none absolute inset-0 h-full w-full opacity-35"
      >
        <g className="contour-drift-slow">
          <path
            d="M-80 180 C 320 90, 740 270, 1180 150 C 1360 100, 1460 150, 1540 120"
            fill="none"
            stroke="#CFC7B4"
            strokeWidth="1.4"
          />
          <path
            d="M-80 460 C 380 390, 790 540, 1210 420 C 1380 370, 1460 410, 1540 390"
            fill="none"
            stroke="#CFC7B4"
            strokeWidth="1.4"
          />
        </g>
      </svg>

      <div className="relative mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="mb-12 flex flex-col justify-between gap-4 border-b border-linen pb-6 md:flex-row md:items-end">
          <div>
            <p className="font-mono text-xs uppercase tracking-widest text-[#4B5B51]">
              Workflow Overview
            </p>
            <h2 className="mt-2 text-3xl font-semibold tracking-tight text-forest sm:text-4xl">
              Four verifiable stages from dorm room to recycler.
            </h2>
          </div>
          <p className="max-w-md text-sm text-[#4B5B51]">
            Scroll to step through how student submissions move to verified pickup volunteers and licensed recovery facilities.
          </p>
        </div>

        <div className="space-y-8">
          {STAGES.map((stage, idx) => {
            const Icon = stage.icon;
            const isDark = stage.theme === 'obsidian';
            const t = transforms[idx] || { rx: 0, ry: 0, tz: 0, scale: 1, opacity: 1 };

            return (
              <div
                key={stage.code}
                ref={(el) => {
                  cardRefs.current[idx] = el;
                }}
                className="stage-3d-wrap"
              >
                <div
                  className={`stage-3d-surface velocity-tilt rounded-md border p-6 sm:p-8 lg:p-10 ${
                    isDark
                      ? 'border-[#244132] bg-[#0A1611] text-[#F4F2EC]'
                      : 'border-linen bg-[#F4F2EC] text-forest'
                  }`}
                  style={{
                    transform: `perspective(1400px) rotateX(${t.rx.toFixed(2)}deg) rotateY(${t.ry.toFixed(2)}deg) translateZ(${t.tz.toFixed(1)}px) scale(${t.scale.toFixed(3)})`,
                    opacity: t.opacity,
                  }}
                >
                  <div className="grid gap-8 lg:grid-cols-12 lg:items-center">
                    <div className="lg:col-span-7">
                      <div className="flex items-center gap-3">
                        <span
                          className={`inline-flex h-8 w-8 items-center justify-center rounded-sm border ${
                            isDark
                              ? 'border-[#2D503E] bg-[#12261C] text-[#63A375]'
                              : 'border-linen bg-paper text-moss'
                          }`}
                        >
                          <Icon className="h-4 w-4" />
                        </span>
                        <span
                          className={`font-mono text-xs uppercase tracking-widest ${
                            isDark ? 'text-[#8FA698]' : 'text-[#55665B]'
                          }`}
                        >
                          Stage {stage.code} · {stage.subtitle}
                        </span>
                      </div>

                      <h3 className="mt-4 text-2xl font-semibold tracking-tight sm:text-3xl">
                        {stage.title}
                      </h3>

                      <p
                        className={`mt-3 max-w-2xl text-sm leading-relaxed sm:text-base ${
                          isDark ? 'text-[#B5C6BC]' : 'text-[#44544A]'
                        }`}
                      >
                        {stage.description}
                      </p>

                      <div className="mt-6">
                        <button
                          type="button"
                          onClick={() => onSelectPage(stage.targetPage)}
                          className={`inline-flex items-center gap-2 rounded-sm border px-4 py-2 text-xs font-semibold uppercase tracking-wider transition-colors ${
                            isDark
                              ? 'border-[#335C47] bg-[#13281E] text-[#F4F2EC] hover:border-[#63A375]'
                              : 'border-forest bg-forest text-[#F4F2EC] hover:bg-[#1E3529]'
                          }`}
                        >
                          <span>{stage.buttonText}</span>
                          <ArrowRightIcon className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>

                    <div className="lg:col-span-5">
                      <div
                        className={`relative overflow-hidden rounded-sm border p-4 ${
                          isDark
                            ? 'border-[#1F3A2C] bg-[#0F2018]'
                            : 'border-linen bg-paper'
                        }`}
                      >
                        <div className="stage-sheen pointer-events-none absolute inset-x-0 top-0 h-px" />
                        <span className={`absolute left-1.5 top-1.5 h-3 w-3 border-l-2 border-t-2 ${isDark ? 'border-[#2F5B44]' : 'border-moss'}`} />
                        <span className={`absolute right-1.5 top-1.5 h-3 w-3 border-r-2 border-t-2 ${isDark ? 'border-[#2F5B44]' : 'border-moss'}`} />
                        <span className={`absolute bottom-1.5 left-1.5 h-3 w-3 border-b-2 border-l-2 ${isDark ? 'border-[#2F5B44]' : 'border-moss'}`} />
                        <span className={`absolute bottom-1.5 right-1.5 h-3 w-3 border-b-2 border-r-2 ${isDark ? 'border-[#2F5B44]' : 'border-moss'}`} />
                        <span className={`pointer-events-none absolute -right-1 top-2 select-none font-serif text-5xl italic leading-none ${isDark ? 'text-[#1A3929]' : 'text-[#E7E0CE]'}`}>
                          {stage.code}
                        </span>
                        <StageSchematic code={stage.code} isDark={isDark} />
                        <div
                          className={`divide-y border-t ${
                            isDark
                              ? 'divide-[#1C3528] border-[#1C3528]'
                              : 'divide-linen border-linen'
                          }`}
                        >
                          {stage.metrics.map((metric) => (
                            <div key={metric.label} className="flex items-center justify-between py-2.5">
                              <span
                                className={`text-xs font-medium ${
                                  isDark ? 'text-[#97ADA0]' : 'text-[#526258]'
                                }`}
                              >
                                {metric.label}
                              </span>
                              <span
                                className={`font-mono text-xs font-semibold ${
                                  isDark ? 'text-[#63A375]' : 'text-forest'
                                }`}
                              >
                                {metric.value}
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}