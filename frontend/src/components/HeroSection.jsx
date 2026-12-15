import { useState } from 'react';
import {
  ArrowRightIcon,
  LayersIcon,
  MapPinIcon,
  ShieldLedgerIcon,
} from './Icons';

const DECK_LAYERS = [
  {
    id: 'substrate',
    badge: '01 · Material Recovery',
    title: 'Copper, Lithium & Gold Substrate',
    summary:
      'Diverts rechargeable cells, circuit boards, and personal electronics away from dorm landfills into licensed recovery streams.',
    tag: 'Cu · Li · Co · Au',
    accentBorder: 'border-[#2D553F]',
    bgClass: 'bg-[#0D1E16]',
  },
  {
    id: 'screening',
    badge: '02 · Visual Triage',
    title: 'Automated Safety & Condition Audit',
    summary:
      'Screens photographs for damaged batteries, non-electronic clutter, and duplicate claims while computing fair trade-in recovery value.',
    tag: 'Verified Intake',
    accentBorder: 'border-[#3D8C5A]',
    bgClass: 'bg-[#10251B]',
  },
  {
    id: 'custody',
    badge: '03 · CPCB Custody Chain',
    title: 'Spatial Rider Dispatch & QR Lock',
    summary:
      'Pairs the closest campus volunteer with a CPCB-authorized facility within 25 km and seals every handoff with OTP and certificate proof.',
    tag: 'Tamper-Evident Audit',
    accentBorder: 'border-[#C78A3B]',
    bgClass: 'bg-[#13291E]',
  },
];

export default function HeroSection({ stats, loading, onSelectPage }) {
  const [activeLayerId, setActiveLayerId] = useState('custody');
  const [pointerTilt, setPointerTilt] = useState({ rx: 0, ry: 0 });

  const handleMouseMove = (e) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const nx = (e.clientX - rect.left) / rect.width - 0.5;
    const ny = (e.clientY - rect.top) / rect.height - 0.5;
    setPointerTilt({
      rx: -ny * 8,
      ry: nx * 10,
    });
  };

  const resetPointer = () => setPointerTilt({ rx: 0, ry: 0 });

  return (
    <section className="relative overflow-hidden border-b border-[#1E3629] bg-[#0A1611] text-[#F4F2EC]">
      {/* Gently animated architectural contour background */}
      <svg
        aria-hidden="true"
        viewBox="0 0 1440 520"
        preserveAspectRatio="none"
        className="pointer-events-none absolute inset-0 h-full w-full opacity-40"
      >
        <g className="contour-drift-slow">
          <path
            d="M-60 390 C 260 315, 510 435, 810 345 C 1080 265, 1300 365, 1520 305 L 1520 540 L -60 540 Z"
            fill="#0F2018"
          />
          <path
            d="M-60 325 C 290 255, 540 355, 840 285 C 1100 225, 1320 295, 1520 245"
            fill="none"
            stroke="#244735"
            strokeWidth="1.2"
          />
        </g>
        <g className="contour-drift-reverse">
          <path
            d="M-60 440 C 310 385, 620 465, 920 395 C 1190 335, 1360 415, 1520 370 L 1520 540 L -60 540 Z"
            fill="#12271D"
          />
          <path
            d="M-60 275 C 340 225, 650 295, 940 230 C 1180 180, 1360 230, 1520 190"
            fill="none"
            stroke="#1B3629"
            strokeWidth="1"
          />
        </g>
      </svg>

      <div className="relative mx-auto grid max-w-7xl gap-10 px-4 py-14 sm:px-6 lg:grid-cols-12 lg:items-center lg:gap-12 lg:px-8 lg:py-20">
        {/* Left editorial typography column */}
        <div className="lg:col-span-6">
          <div className="mb-5 inline-flex items-center gap-2 rounded-sm border border-[#244434] bg-[#0F2018] px-3 py-1">
            <ShieldLedgerIcon className="h-3.5 w-3.5 text-[#63A375]" />
            <span className="font-mono text-[11px] uppercase tracking-widest text-[#A7BDB0]">
              Campus Electronics Recovery Grid
            </span>
          </div>

          <h1 className="text-4xl font-semibold leading-[1.06] tracking-tight text-[#F4F2EC] sm:text-5xl lg:text-6xl">
            Smart.{' '}
            <span className="font-serif italic font-normal text-[#63A375]">
              Traceable.
            </span>
            <br />
            Certified E-Waste Recovery.
          </h1>

          <p className="mt-5 max-w-xl text-base leading-relaxed text-[#B1C3B8] sm:text-lg">
            Move unused laptops, chargers, batteries, and lab hardware from hostel drop-off to verified Tamil Nadu CPCB recyclers with live rider tracking and cryptographic handover proof.
          </p>

          <div className="mt-7 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => onSelectPage('student')}
              className="inline-flex items-center gap-3 rounded-full bg-[#F4F2EC] px-5 py-2.5 text-sm font-semibold text-[#0A1611] transition-colors hover:bg-[#EAE6DC]"
            >
              <span>Enter Student Portal</span>
              <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#0A1611] text-[#F4F2EC]">
                <ArrowRightIcon className="h-3.5 w-3.5" />
              </span>
            </button>

            <button
              type="button"
              onClick={() => onSelectPage('volunteer')}
              className="inline-flex items-center gap-2 rounded-full border border-[#2D503E] bg-[#0F2018] px-5 py-2.5 text-sm font-medium text-[#E5E2D9] transition-colors hover:border-[#63A375]"
            >
              <MapPinIcon className="h-4 w-4 text-[#63A375]" />
              <span>Volunteer Dispatch Console</span>
            </button>
          </div>

          {loading ? (
            <div className="mt-8 grid grid-cols-4 gap-2.5">
              <div className="skeleton-bar h-14 rounded-sm bg-[#142A1F]" />
              <div className="skeleton-bar h-14 rounded-sm bg-[#142A1F]" />
              <div className="skeleton-bar h-14 rounded-sm bg-[#142A1F]" />
              <div className="skeleton-bar h-14 rounded-sm bg-[#142A1F]" />
            </div>
          ) : (
            <div className="mt-8 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
              <div className="rounded-sm border border-[#1E3629] bg-[#0F2018] px-3 py-2.5">
                <p className="font-mono text-[10px] uppercase text-[#849A8E]">Drop-Off Zones</p>
                <p className="mt-1 font-mono text-lg font-semibold text-[#F4F2EC]">
                  {stats.locationsCount}
                </p>
              </div>
              <div className="rounded-sm border border-[#1E3629] bg-[#0F2018] px-3 py-2.5">
                <p className="font-mono text-[10px] uppercase text-[#849A8E]">Active Riders</p>
                <p className="mt-1 font-mono text-lg font-semibold text-[#63A375]">
                  {stats.activeVolunteersCount}
                </p>
              </div>
              <div className="rounded-sm border border-[#1E3629] bg-[#0F2018] px-3 py-2.5">
                <p className="font-mono text-[10px] uppercase text-[#849A8E]">CPCB Centers</p>
                <p className="mt-1 font-mono text-lg font-semibold text-[#F4F2EC]">
                  {stats.activeRecyclersCount}/{stats.totalRecyclersCount}
                </p>
              </div>
              <div className="rounded-sm border border-[#1E3629] bg-[#0F2018] px-3 py-2.5">
                <p className="font-mono text-[10px] uppercase text-[#849A8E]">Recovered Items</p>
                <p className="mt-1 font-mono text-lg font-semibold text-[#F4F2EC]">
                  {stats.devicesCount}
                </p>
              </div>
            </div>
          )}
        </div>

        {/* Right Interactive 3D Stepped Plane Architecture (opaque layers, zero text overlap) */}
        <div className="relative lg:col-span-6">
          <div className="floaty absolute -top-7 right-3 z-20 hidden h-20 w-20 items-center justify-center rounded-full border border-[#2F5B44] bg-[#0A1611] sm:flex" aria-hidden="true">
            <svg viewBox="0 0 80 80" className="h-16 w-16">
              <defs>
                <marker id="heroArrowAmber" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="4.5" markerHeight="4.5" orient="auto-start-reverse">
                  <path d="M0 0 L10 5 L0 10 z" fill="#E5BD7E" />
                </marker>
                <marker id="heroArrowSage" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="4.5" markerHeight="4.5" orient="auto-start-reverse">
                  <path d="M0 0 L10 5 L0 10 z" fill="#63A375" />
                </marker>
                <marker id="heroArrowLight" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="4.5" markerHeight="4.5" orient="auto-start-reverse">
                  <path d="M0 0 L10 5 L0 10 z" fill="#8FD0A4" />
                </marker>
              </defs>
              <g className="spin-slow" style={{ animationDuration: '16s' }}>
                <path d="M40 10 A30 30 0 0 1 66 55" fill="none" stroke="#E5BD7E" strokeWidth="2.6" strokeLinecap="round" markerEnd="url(#heroArrowAmber)" />
                <path d="M45 70 A30 30 0 0 1 10 45" fill="none" stroke="#63A375" strokeWidth="2.6" strokeLinecap="round" markerEnd="url(#heroArrowSage)" />
                <path d="M10 35 A30 30 0 0 1 40 10" fill="none" stroke="#8FD0A4" strokeWidth="2.6" strokeLinecap="round" markerEnd="url(#heroArrowLight)" />
              </g>
              <path d="M40 32 L47 45 H33 Z" fill="none" stroke="#F4F2EC" strokeWidth="2" strokeLinejoin="round" />
              <circle cx="40" cy="43" r="2.4" fill="#F4F2EC" />
            </svg>
          </div>
          <div
            onMouseMove={handleMouseMove}
            onMouseLeave={resetPointer}
            className="rounded-md border border-[#244132] bg-[#0D1D16] p-5"
            style={{ perspective: '1300px' }}
          >
            <div className="mb-4 flex items-center justify-between border-b border-[#1A3125] pb-3">
              <div className="flex items-center gap-2">
                <LayersIcon className="h-4 w-4 text-[#63A375]" />
                <span className="font-mono text-[11px] uppercase tracking-wider text-[#B1C3B8]">
                  Three-Layer Recovery Stack
                </span>
              </div>
              <span className="font-mono text-[10px] text-[#63A375]">
                Select any plane
              </span>
            </div>

            <div
              className="stage-float-ambient space-y-3"
              style={{
                transform: `rotateX(${4 + pointerTilt.rx}deg) rotateY(${-5 + pointerTilt.ry}deg)`,
                transformStyle: 'preserve-3d',
                transition: 'transform 0.2s ease-out',
              }}
            >
              {DECK_LAYERS.map((layer, index) => {
                const isSelected = activeLayerId === layer.id;
                const xOffset = (index - 1) * 10;

                return (
                  <button
                    key={layer.id}
                    type="button"
                    onClick={() => setActiveLayerId(layer.id)}
                    style={{
                      transform: `translateZ(${isSelected ? 26 : 0}px) translateX(${
                        isSelected ? 0 : xOffset
                      }px)`,
                      transition: 'transform 0.25s ease-out, border-color 0.2s ease',
                    }}
                    className={`block w-full rounded-sm border p-4 text-left ${layer.bgClass} ${
                      isSelected ? layer.accentBorder : 'border-[#1B3327]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-[10.5px] font-semibold uppercase tracking-wider text-[#63A375]">
                        {layer.badge}
                      </span>
                      <span className="rounded-sm border border-[#233F30] bg-[#0A1611] px-2 py-0.5 font-mono text-[10px] text-[#C8D4CD]">
                        {layer.tag}
                      </span>
                    </div>
                    <h2 className="mt-1.5 text-base font-semibold text-[#F4F2EC]">
                      {layer.title}
                    </h2>
                    <p className="mt-1 text-xs leading-relaxed text-[#A7BDB0]">
                      {layer.summary}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
