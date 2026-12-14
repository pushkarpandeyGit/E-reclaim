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
      <svg viewBox="0 0 280 120" className="mb-3 h-24 w-full">
        <rect x="12" y="14" width="80" height="92" rx="2" fill="none" stroke={strokeSub} strokeWidth="1.2" />
        <path d="M34 40h36v40H34z" fill="none" stroke={strokeMain} strokeWidth="1.4" />
        <line x1="92" y1="60" x2="144" y2="36" stroke={strokeMain} strokeDasharray="3 3" />
        <line x1="92" y1="60" x2="144" y2="84" stroke={strokeMain} strokeDasharray="3 3" />
        <rect x="146" y="18" width="122" height="34" rx="2" fill="none" stroke={strokeMain} strokeWidth="1.2" />
        <text x="207" y="39" textAnchor="middle" fill={strokeMain} fontSize="10" fontFamily="IBM Plex Mono, monospace">
          HARDWARE MATCH
        </text>
        <rect x="146" y="68" width="122" height="34" rx="2" fill="none" stroke={strokeSub} strokeWidth="1.2" />
        <text x="207" y="89" textAnchor="middle" fill={textCol} fontSize="10" fontFamily="IBM Plex Mono, monospace">
          SAFETY SCREEN
        </text>
      </svg>
    );
  }
  if (code === '02') {
    return (
      <svg viewBox="0 0 280 120" className="mb-3 h-24 w-full">
        <circle cx="95" cy="60" r="44" fill="none" stroke={strokeSub} strokeWidth="1" strokeDasharray="4 4" />
        <circle cx="95" cy="60" r="24" fill="none" stroke={strokeMain} strokeWidth="1.2" />
        <rect x="89" y="54" width="12" height="12" rx="1" fill={strokeMain} />
        <circle cx="132" cy="44" r="5" fill={strokeMain} />
        <line x1="95" y1="60" x2="132" y2="44" stroke={strokeMain} strokeWidth="1.5" />
        <line x1="95" y1="60" x2="225" y2="60" stroke="#C78A3B" strokeDasharray="4 3" strokeWidth="1.4" />
        <rect x="225" y="50" width="20" height="20" rx="2" fill="none" stroke="#C78A3B" strokeWidth="1.5" />
        <text x="195" y="92" textAnchor="middle" fill={textCol} fontSize="9.5" fontFamily="IBM Plex Mono, monospace">
          25 KM CPCB RADIUS
        </text>
      </svg>
    );
  }
  if (code === '03') {
    return (
      <svg viewBox="0 0 280 120" className="mb-3 h-24 w-full">
        <circle cx="64" cy="60" r="34" fill="none" stroke={strokeSub} strokeWidth="4" />
        <circle
          cx="64"
          cy="60"
          r="34"
          fill="none"
          stroke={strokeMain}
          strokeWidth="4"
          strokeDasharray="160 220"
          transform="rotate(-90 64 60)"
        />
        <text x="64" y="64" textAnchor="middle" fill={strokeMain} fontSize="10.5" fontFamily="IBM Plex Mono, monospace">
          SLA CLOCK
        </text>
        <path d="M120 38h140M120 62h115M120 86h90" stroke={strokeSub} strokeWidth="1.2" />
        <circle cx="120" cy="38" r="3.5" fill={strokeMain} />
        <circle cx="120" cy="62" r="3.5" fill="#C78A3B" />
        <circle cx="120" cy="86" r="3.5" fill={strokeMain} />
        <text x="132" y="41" fill={textCol} fontSize="9.5" fontFamily="IBM Plex Mono, monospace">
          CLAIM -&gt; ACTIVE WINDOW
        </text>
        <text x="132" y="65" fill="#C78A3B" fontSize="9.5" fontFamily="IBM Plex Mono, monospace">
          MISSED -&gt; RE-ASSIGN NEXT
        </text>
        <text x="132" y="89" fill={textCol} fontSize="9.5" fontFamily="IBM Plex Mono, monospace">
          ZERO DROPPED PICKUPS
        </text>
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 280 120" className="mb-3 h-24 w-full">
      <rect x="16" y="40" width="66" height="40" rx="2" fill="none" stroke={strokeSub} strokeWidth="1.2" />
      <rect x="107" y="40" width="66" height="40" rx="2" fill="none" stroke={strokeMain} strokeWidth="1.4" />
      <rect x="198" y="40" width="66" height="40" rx="2" fill="none" stroke={strokeMain} strokeWidth="1.4" />
      <line x1="82" y1="60" x2="107" y2="60" stroke={strokeMain} strokeWidth="1.5" />
      <line x1="173" y1="60" x2="198" y2="60" stroke={strokeMain} strokeWidth="1.5" />
      <text x="49" y="64" textAnchor="middle" fill={textCol} fontSize="9" fontFamily="IBM Plex Mono, monospace">
        SUBMITTED
      </text>
      <text x="140" y="64" textAnchor="middle" fill={strokeMain} fontSize="9" fontFamily="IBM Plex Mono, monospace">
        HANDOVER
      </text>
      <text x="231" y="64" textAnchor="middle" fill={strokeMain} fontSize="9" fontFamily="IBM Plex Mono, monospace">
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

        return {
          rx: clamped * 14,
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
                  className={`stage-3d-surface rounded-md border p-6 sm:p-8 lg:p-10 ${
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
                        className={`rounded-sm border p-4 ${
                          isDark
                            ? 'border-[#1F3A2C] bg-[#0F2018]'
                            : 'border-linen bg-paper'
                        }`}
                      >
                        <StageSchematic code={stage.code} isDark={isDark} />
                        <div
                          className={`divide-y border-t ${
                            isDark
                              ? 'divide-[#1C3528] border-[#1C3528]'
                              : 'divide-linen border-linen'
                          }`}
                        >
                          {stage.metrics.map((metric) => (
                            <div
                              key={metric.label}
                              className="flex items-center justify-between py-2.5"
                            >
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
