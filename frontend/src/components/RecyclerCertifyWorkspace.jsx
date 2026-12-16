import { useEffect, useRef, useState } from 'react';
import {
  certifyDevice,
  fetchDevices,
  fetchVerifyChain,
} from '../api';
import CustomSelect from './CustomSelect';
import {
  ArrowRightIcon,
  FactoryNodeIcon,
  RefreshIcon,
  ShieldLedgerIcon,
} from './Icons';

const DISPOSITION_OPTIONS = [
  { value: 'Recycled', label: 'Recycled (Material Recovery)', badge: 'REC' },
  { value: 'Refurbished', label: 'Refurbished for Reuse', badge: 'REF' },
  { value: 'Resold', label: 'Certified Resale', badge: 'RES' },
  { value: 'Donated', label: 'Campus Donation', badge: 'DON' },
  { value: 'Safely Disposed', label: 'Controlled Disposal', badge: 'HAZ' },
];

function formatCategory(raw) {
  if (!raw) return 'Hardware';
  if (raw.toLowerCase() === 'non_ewaste') return 'Non E-Waste';
  return raw
    .split('_')
    .map((p) => p.charAt(0).toUpperCase() + p.slice(1).toLowerCase())
    .join(' ');
}

function CertificateHeroBand({ awaitingCount, certifiedCount, onRefresh }) {
  const [tilt, setTilt] = useState({ x: 0, y: 0 });
  const handleMove = (e) => {
    const r = e.currentTarget.getBoundingClientRect();
    setTilt({
      x: ((e.clientY - r.top) / r.height - 0.5) * 8,
      y: ((e.clientX - r.left) / r.width - 0.5) * -10,
    });
  };
  const qrCells = [1, 1, 0, 1, 0, 1, 0, 1, 1];
  return (
    <>
      <section className="relative overflow-hidden rounded-md border border-[#D8CFB4] bg-[linear-gradient(118deg,#FBF8EF_0%,#F1EAD3_52%,#DDEBD9_100%)] text-forest">
        <div className="grid items-center gap-8 px-6 pb-20 pt-10 sm:px-10 lg:grid-cols-12 lg:pb-24">
          <div
            className="tilt-scene velocity-tilt rise-in relative mx-auto w-full max-w-[380px] lg:col-span-5"
            onMouseMove={handleMove}
            onMouseLeave={() => setTilt({ x: 0, y: 0 })}
          >
            <div
              className="tilt-card relative"
              style={{ transform: `rotateX(${tilt.x}deg) rotateY(${tilt.y}deg)` }}
            >
              <div className="absolute inset-0 translate-x-4 translate-y-4 rounded-md border border-[#244132] bg-[#12291C]" />
              <div className="relative rounded-md border border-[#CFC7B4] bg-[#FCF9F0] p-5">
                <div className="flex items-center justify-between border-b border-[#E3DCC8] pb-3">
                  <div className="flex items-center gap-2">
                    <span className="flex h-7 w-7 items-center justify-center rounded-sm border border-[#B9CFBB] bg-[#E3EFE7] text-moss">
                      <ShieldLedgerIcon className="h-4 w-4" />
                    </span>
                    <span className="font-mono text-[10px] uppercase tracking-widest text-[#55665B]">
                      CPCB Recovery Certificate
                    </span>
                  </div>
                  <span className="rounded-sm border border-moss bg-[#E3EFE7] px-2 py-0.5 font-mono text-[9px] font-semibold text-moss">
                    SHA-256 SEALED
                  </span>
                </div>
                <p className="mt-4 font-serif text-2xl italic text-forest">Certificate of Recovery</p>
                <p className="mt-1 font-mono text-[10px] uppercase tracking-widest text-[#84917F]">
                  Chennai Facility Operations · Final Disposition
                </p>
                <div className="mt-4 space-y-2">
                  <div className="h-2 w-[92%] rounded-sm bg-[#E7E0CE]" />
                  <div className="h-2 w-[68%] rounded-sm bg-[#E7E0CE]" />
                  <svg viewBox="0 0 200 10" className="h-2.5 w-full" aria-hidden="true">
                    <line x1="0" y1="5" x2="200" y2="5" stroke="#3D8C5A" strokeWidth="2" className="route-dash" />
                    <circle r="3" fill="#C78A3B">
                      <animateMotion dur="2.6s" repeatCount="indefinite" path="M0 5 H200" />
                    </circle>
                  </svg>
                </div>
                <div className="mt-4 flex items-end justify-between gap-4">
                  <div>
                    <div className="grid grid-cols-3 gap-1" aria-hidden="true">
                      {qrCells.map((filled, i) => (
                        <span
                          key={i}
                          className={`h-3.5 w-3.5 border border-forest ${filled ? (i === 4 ? 'qr-blink bg-moss' : 'bg-forest') : 'bg-transparent'}`}
                        />
                      ))}
                    </div>
                    <p className="mt-2 font-mono text-[9px] uppercase tracking-widest text-[#84917F]">
                      Hash-chained custody
                    </p>
                    <div className="mt-1.5 flex items-center gap-1" aria-hidden="true">
                      <span className="h-2 w-2 rotate-45 border border-moss bg-[#E3EFE7]" />
                      <span className="h-px flex-1 bg-[#CFC7B4]" />
                      <span className="qr-blink h-2 w-2 rotate-45 border border-moss bg-moss" />
                      <span className="h-px flex-1 bg-[#CFC7B4]" />
                      <span className="h-2 w-2 rotate-45 border border-[#C78A3B] bg-[#F4E3C2]" />
                      <span className="h-px flex-1 bg-[#CFC7B4]" />
                      <span className="h-2 w-2 rotate-45 border border-forest bg-forest" />
                    </div>
                  </div>
                  <div className="relative flex-none">
                    <svg viewBox="0 0 96 96" className="h-24 w-24" role="img" aria-label="Rotating certificate seal">
                      <defs>
                        <marker id="certArrowAmber" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="4" markerHeight="4" orient="auto-start-reverse">
                          <path d="M0 0 L10 5 L0 10 z" fill="#C78A3B" />
                        </marker>
                        <marker id="certArrowSage" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="4" markerHeight="4" orient="auto-start-reverse">
                          <path d="M0 0 L10 5 L0 10 z" fill="#3D8C5A" />
                        </marker>
                        <marker id="certArrowLight" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="4" markerHeight="4" orient="auto-start-reverse">
                          <path d="M0 0 L10 5 L0 10 z" fill="#63A375" />
                        </marker>
                      </defs>
                      <g className="spin-slow" style={{ animationDuration: '20s' }}>
                        <path d="M48 8 A40 40 0 0 1 80 64" fill="none" stroke="#C78A3B" strokeWidth="2.4" strokeLinecap="round" markerEnd="url(#certArrowAmber)" />
                        <path d="M83 74 A40 40 0 0 1 16 62" fill="none" stroke="#3D8C5A" strokeWidth="2.4" strokeLinecap="round" markerEnd="url(#certArrowSage)" />
                        <path d="M13 50 A40 40 0 0 1 48 8" fill="none" stroke="#63A375" strokeWidth="2.4" strokeLinecap="round" markerEnd="url(#certArrowLight)" />
                      </g>
                      <path d="M48 30 L62 36 V52 C62 63 56 70 48 74 C40 70 34 63 34 52 V36 Z" fill="#12291C" stroke="#3D8C5A" strokeWidth="1.8" strokeLinejoin="round" />
                      <path d="M41 52 L46 58 L56 45" fill="none" stroke="#8FD0A4" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                    <span className="stamp-loop absolute -left-8 top-3 rounded-sm border-2 border-moss bg-[#FCF9F0]/90 px-2 py-0.5 font-mono text-[9px] font-bold tracking-widest text-moss">
                      CERTIFIED
                    </span>
                  </div>
                </div>
                <div className="mt-4 grid grid-cols-3 gap-2 border-t border-[#E3DCC8] pt-3 font-mono text-[10.5px]">
                  <div>
                    <span className="block text-[#84917F]">INTAKE</span>
                    <span className="font-semibold text-forest">At Gate</span>
                  </div>
                  <div>
                    <span className="block text-[#84917F]">SEAL</span>
                    <span className="font-semibold text-moss">SHA-256</span>
                  </div>
                  <div>
                    <span className="block text-[#84917F]">AUDIT</span>
                    <span className="font-semibold text-[#B07A2E]">Public URL</span>
                  </div>
                </div>
              </div>
              <div className="tilt-layer-deep floaty absolute -right-2 top-5 rounded-sm border border-[#244132] bg-[#0A1611] px-3 py-2 text-[#F4F2EC]" style={{ animationDelay: '0.5s' }}>
                <p className="font-mono text-[9px] uppercase tracking-widest text-[#8CA395]">Certificates sealed</p>
                <p className="text-xs font-semibold">{certifiedCount} issued on campus record</p>
              </div>
              <div className="tilt-layer floaty absolute -left-2 bottom-20 hidden items-center gap-2 rounded-sm border border-[#CFC7B4] bg-[#0A1611] px-3 py-2 text-[#F4F2EC] sm:flex" style={{ animationDelay: '1.2s' }}>
                <ShieldLedgerIcon className="h-4 w-4 text-[#8FD0A4]" />
                <div>
                  <p className="text-xs font-semibold">Public audit</p>
                  <p className="font-mono text-[9px] uppercase tracking-widest text-[#8CA395]">Anyone can verify</p>
                </div>
              </div>
            </div>
          </div>

          <div className="lg:col-span-7">
            <p className="rise-in font-mono text-[11px] uppercase tracking-[0.22em] text-moss" style={{ animationDelay: '0.08s' }}>
              Recycler and Audit · Seal, certify, verify
            </p>
            <h2 className="mt-4 text-[42px] font-semibold uppercase leading-[0.98] tracking-tight sm:text-6xl">
              <span className="rise-in block" style={{ animationDelay: '0.16s' }}>Seal the disposition.</span>
              <span className="rise-in block h-[1em] overflow-hidden text-[#3D8C5A]" style={{ animationDelay: '0.24s' }}>
                <span className="word-cycle block">
                  <span className="block h-[1em]">Certified.</span>
                  <span className="block h-[1em]">Verifiable.</span>
                  <span className="block h-[1em]">Permanent.</span>
                  <span className="block h-[1em]">Certified.</span>
                </span>
              </span>
            </h2>
            <p className="rise-in mt-5 max-w-xl text-sm leading-relaxed text-[#4B5B51] sm:text-base" style={{ animationDelay: '0.32s' }}>
              Authorized facility staff confirm safe recovery or refurbishment for every
              delivered item. Each confirmation presses a permanent seal into the custody
              chain, open to anyone for public verification.
            </p>
            <div className="rise-in mt-6 flex flex-wrap items-center gap-3" style={{ animationDelay: '0.38s' }}>
              <span className="rounded-sm border border-[#D8CFB4] bg-[#FCF9F0] px-4 py-2.5">
                <span className="block font-mono text-[10px] uppercase text-[#55665B]">Awaiting Certification</span>
                <span className="font-mono text-lg font-semibold text-forest">{awaitingCount} Items</span>
              </span>
              <span className="rounded-sm border border-[#B9CFBB] bg-[#E3EFE7] px-4 py-2.5">
                <span className="block font-mono text-[10px] uppercase text-[#55665B]">Sealed Certificates</span>
                <span className="font-mono text-lg font-semibold text-moss">{certifiedCount} Certified</span>
              </span>
            </div>
            <div className="rise-in mt-7 flex flex-wrap gap-3" style={{ animationDelay: '0.44s' }}>
              <a href="#recycler-queue" className="inline-flex items-center gap-2 rounded-sm bg-[#12291C] px-5 py-3 text-sm font-semibold text-[#F4F2EC] transition-colors hover:bg-[#1E3B29]">
                <FactoryNodeIcon className="h-4 w-4" />
                Open facility queue
              </a>
              <a href="#recycler-auditor" className="inline-flex items-center gap-2 rounded-sm border border-[#3D8C5A] px-5 py-3 text-sm font-semibold text-forest transition-colors hover:bg-[#E3EFE7]">
                Verify a certificate
                <ArrowRightIcon className="h-4 w-4" />
              </a>
              <button
                type="button"
                onClick={onRefresh}
                className="inline-flex items-center gap-1.5 rounded-sm border border-[#D8CFB4] bg-[#FCF9F0] px-4 py-3 text-xs font-semibold text-forest hover:border-forest"
              >
                <RefreshIcon className="h-3.5 w-3.5" />
                <span>Refresh Facility</span>
              </button>
            </div>
          </div>
        </div>
      </section>

      <div className="rise-in relative z-20 mx-3 -mt-12 grid rounded-md border border-[#244132] bg-[#12291C] text-[#F4F2EC] sm:grid-cols-3 sm:divide-x sm:divide-[#1E3629]" style={{ animationDelay: '0.5s' }}>
        {[
          ['01', 'Item arrives', 'Volunteer drops the picked-up device at the facility gate.'],
          ['02', 'Disposition confirmed', 'Staff record recycled, refurbished, resold, donated, or disposed.'],
          ['03', 'Certificate sealed', 'The final seal joins the public custody chain for anyone to audit.'],
        ].map(([num, title, desc]) => (
          <div key={num} className="px-6 py-5">
            <p className="font-mono text-xs font-semibold text-[#E5BD7E]">{num}</p>
            <p className="mt-1.5 text-sm font-semibold uppercase tracking-wide">{title}</p>
            <p className="mt-1 text-xs leading-relaxed text-[#9BB0A3]">{desc}</p>
          </div>
        ))}
      </div>
    </>
  );
}

// Hold to Confirm for Issue Final Certificate
function HoldToConfirm({ onConfirm, children, label = 'Hold to confirm', disabled = false }) {
  const [progress, setProgress] = useState(0);
  const [holding, setHolding] = useState(false);
  const holdTimerRef = useRef(null);
  const progressTimerRef = useRef(null);

  const startHold = () => {
    if (disabled) return;
    setHolding(true);
    setProgress(0);
    holdTimerRef.current = setTimeout(() => {
      setHolding(false);
      setProgress(100);
      onConfirm();
    }, 850);
    progressTimerRef.current = setInterval(() => {
      setProgress((p) => Math.min(100, p + 100 / 85));
    }, 85);
  };

  const endHold = () => {
    if (holdTimerRef.current) clearTimeout(holdTimerRef.current);
    if (progressTimerRef.current) clearInterval(progressTimerRef.current);
    if (progress < 100) {
      setHolding(false);
      setProgress(0);
    }
  };

  const handleKeyDown = (e) => {
    if (e.key === ' ' || e.key === 'Enter') {
      e.preventDefault();
      if (!holding) startHold();
    }
  };

  const handleKeyUp = (e) => {
    if (e.key === ' ' || e.key === 'Enter') {
      e.preventDefault();
      endHold();
    }
  };

  const circumference = 2 * Math.PI * 14;
  const offset = circumference * (1 - progress / 100);

  return (
    <button
      type="button"
      onMouseDown={startHold}
      onMouseUp={endHold}
      onMouseLeave={endHold}
      onTouchStart={startHold}
      onTouchEnd={endHold}
      onTouchCancel={endHold}
      onKeyDown={handleKeyDown}
      onKeyUp={handleKeyUp}
      disabled={disabled}
      className="relative inline-flex items-center gap-2 rounded-sm border px-4 py-2.5 text-xs font-semibold disabled:opacity-50 focus:outline-none focus:ring-2 focus:ring-moss w-full"
      style={{
        background: disabled ? '#1E3529' : holding ? '#3D8C5A' : '#122119',
        borderColor: holding ? '#63A375' : '#3D8C5A',
        color: '#F4F2EC',
      }}
      aria-label={label}
      aria-pressed={holding}
    >
      <svg viewBox="0 0 36 36" className="h-5 w-5" aria-hidden="true">
        <circle
          className="hold-ring-bg"
          cx="18"
          cy="18"
          r="14"
          fill="none"
          strokeWidth="3"
          strokeLinecap="round"
        />
        <circle
          className="hold-ring-fg"
          cx="18"
          cy="18"
          r="14"
          fill="none"
          strokeWidth="3"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          transform="rotate(-90 18 18)"
          style={{ transition: 'stroke-dashoffset 85ms linear' }}
        />
      </svg>
      <span className="relative z-10 flex-1 text-center">{holding ? 'Sealing...' : children}</span>
      <span className="font-mono text-[10px] text-[#8FD0A4]">{Math.round(progress)}%</span>
    </button>
  );
}

export default function RecyclerCertifyWorkspace({ syncVersion = 0, sessionUser, onOpenAuthModal, onDeviceUpdated }) {
  const [devices, setDevices] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState(null);
  const [actionError, setActionError] = useState(null);
  const [actionMessage, setActionMessage] = useState(null);

  const [dispositions, setDispositions] = useState({});
  const [certNotes, setCertNotes] = useState({});

  const [lookupId, setLookupId] = useState('');
  const [verifyData, setVerifyData] = useState(null);
  const [verifyLoading, setVerifyLoading] = useState(false);
  const [verifyError, setVerifyError] = useState(null);

  // Search Expand state for Verify Seal
  const [searchExpanded, setSearchExpanded] = useState(false);

  const runVerification = async (idToCheck) => {
    const cleanId = String(idToCheck || '').trim();
    if (!/^\d+$/.test(cleanId)) {
      setVerifyError('Enter a numeric item ID to verify its custody record.');
      return;
    }
    setVerifyLoading(true);
    setVerifyError(null);
    try {
      const data = await fetchVerifyChain(Number(cleanId));
      setVerifyData(data);
      setLookupId(cleanId);
    } catch (err) {
      setVerifyData(null);
      setVerifyError(err.message || `No certificate record found for #${cleanId}.`);
    } finally {
      setVerifyLoading(false);
    }
  };

  const loadRecyclerData = async (preferredVerifyId = null) => {
    setLoading(true);
    try {
      const all = await fetchDevices();
      const list = Array.isArray(all) ? all : [];
      setDevices(list);

      if (preferredVerifyId) {
        await runVerification(preferredVerifyId);
      } else if (!verifyData && list.length > 0) {
        const bestTarget =
          list.find((d) => d.status === 'CERTIFIED') ||
          list.find((d) => d.status === 'AT_RECYCLER') ||
          list[0];
        if (bestTarget) {
          await runVerification(bestTarget.id);
        }
      }
    } catch (err) {
      setActionError(err.message || 'Could not load facility intake records.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadRecyclerData();
  }, [syncVersion]);

  const handleCertify = async (dev) => {
    if (sessionUser?.role !== 'recycler' && sessionUser?.role !== 'admin') {
      setActionError('Sign in as a facility operator to issue final certificates.');
      if (onOpenAuthModal) onOpenAuthModal();
      return;
    }
    setBusyId(dev.id);
    setActionError(null);
    setActionMessage(null);
    const chosenDisposition = dispositions[dev.id] || 'Recycled';
    const noteText =
      (certNotes[dev.id] || '').trim() ||
      `Processed at ${dev.target_recycler_name || 'CPCB Facility'} (${chosenDisposition})`;

    try {
      await certifyDevice(dev.id, {
        actorEmail: sessionUser.email,
        disposition: chosenDisposition,
        notes: noteText,
      });
      setActionMessage(
        `Final certificate issued for item #${dev.id} (${chosenDisposition}).`
      );
      await loadRecyclerData(dev.id);
      if (onDeviceUpdated) onDeviceUpdated();
    } catch (err) {
      setActionError(err.message || 'Could not issue final certificate.');
    } finally {
      setBusyId(null);
    }
  };

  const handleDownloadJson = () => {
    if (!verifyData) return;
    const blob = new Blob([JSON.stringify(verifyData, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `e-cycle-certificate-${verifyData.device_id}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const atRecyclerItems = devices.filter((d) => d.status === 'AT_RECYCLER');
  const certifiedItems = devices.filter((d) => d.status === 'CERTIFIED');

  return (
    <section className="relative overflow-hidden border-t border-linen bg-[#F4F2EC] py-16 text-forest sm:py-20">
      {/* Subtle animated architectural contour background */}
      <svg
        aria-hidden="true"
        viewBox="0 0 1440 420"
        preserveAspectRatio="none"
        className="pointer-events-none absolute left-0 right-0 top-0 h-80 w-full opacity-40"
      >
        <g className="contour-drift-reverse">
          <path
            d="M-60 150 C 310 70, 680 220, 1080 120 C 1280 70, 1410 110, 1520 90"
            fill="none"
            stroke="#D6CEBC"
            strokeWidth="1.2"
          />
          <path
            d="M-60 250 C 340 185, 760 295, 1140 200 C 1320 155, 1430 195, 1520 175"
            fill="none"
            stroke="#DFD8C8"
            strokeWidth="1.2"
          />
        </g>
      </svg>

      <div className="relative mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <CertificateHeroBand
          awaitingCount={atRecyclerItems.length}
          certifiedCount={certifiedItems.length}
          onRefresh={() => loadRecyclerData()}
        />

        {actionError && (
          <div className="mb-6 rounded-sm border border-terracotta bg-[#F5E4E1] p-3.5 text-xs font-medium text-[#7D2B1F]">
            {actionError}
          </div>
        )}

        {actionMessage && (
          <div className="mb-6 rounded-sm border border-moss bg-[#E3EFE7] p-3.5 text-xs font-medium text-[#1E5634]">
            {actionMessage}
          </div>
        )}

        {/* Two-Column Main Workspace */}
        <div className="grid gap-8 lg:grid-cols-12">
          {/* Left Column: Facility Intake & Certification */}
          <div className="space-y-6 lg:col-span-5">
            <div id="recycler-queue" className="scroll-mt-24 rounded-md border border-linen bg-paper p-6">
              <div className="flex items-center justify-between border-b border-linen pb-4">
                <div className="flex items-center gap-2">
                  <FactoryNodeIcon className="h-4 w-4 text-moss" />
                  <h3 className="text-sm font-semibold uppercase tracking-wider text-forest">
                    Incoming Facility Queue ({atRecyclerItems.length})
                  </h3>
                </div>
                <span className="font-mono text-[10px] uppercase text-[#55665B]">
                  AT RECYCLER
                </span>
              </div>

              {loading ? (
                <div className="mt-4 space-y-3">
                  <div className="skeleton-handoff h-24 rounded-sm bg-linen loaded" />
                  <div className="skeleton-handoff h-24 rounded-sm bg-linen loaded" />
                </div>
              ) : atRecyclerItems.length === 0 ? (
                <div className="py-10 text-center text-xs text-[#55665B]">
                  No items waiting at recycling centers yet. Deliver a picked-up item from the Volunteer Console above to certify it here.
                </div>
              ) : (
                <div className="mt-4 space-y-4">
                  {atRecyclerItems.map((dev) => (
                    <div
                      key={dev.id}
                      className="rounded-sm border border-linen bg-[#F4F2EC] p-4"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-xs font-semibold text-moss">
                          #{dev.id} · {dev.block_code}
                        </span>
                        <span className="font-mono text-xs font-semibold text-forest">
                          INR {Number(dev.estimated_value_inr || 0).toLocaleString('en-IN', { maximumFractionDigits: 0 })}
                        </span>
                      </div>
                      <p className="mt-1 text-sm font-semibold text-forest">
                        {formatCategory(dev.category)} ({formatCategory(dev.condition_grade)})
                      </p>
                      <p className="mt-0.5 text-xs text-[#55665B]">
                        Center: {dev.target_recycler_name || 'Authorized CPCB Plant'}
                      </p>

                      <div className="mt-4 space-y-3 border-t border-linen pt-3">
                        <CustomSelect
                          compact
                          label="Final Disposition"
                          value={dispositions[dev.id] || 'Recycled'}
                          options={DISPOSITION_OPTIONS}
                          onChange={(val) =>
                            setDispositions((prev) => ({ ...prev, [dev.id]: val }))
                          }
                        />

                        <input
                          type="text"
                          value={certNotes[dev.id] || ''}
                          onChange={(e) =>
                            setCertNotes((prev) => ({ ...prev, [dev.id]: e.target.value }))
                          }
                          placeholder="Optional dismantling or test note"
                          className="w-full rounded-sm border border-linen bg-paper px-3 py-2 text-xs text-forest placeholder:text-[#86948B] focus:border-forest focus:outline-none"
                        />

                        {/* Hold to Confirm for Issue Final Certificate */}
                        {busyId === dev.id ? (
                          <button
                            type="button"
                            disabled
                            className="w-full rounded-sm bg-forest px-4 py-2.5 text-xs font-semibold text-[#F4F2EC] opacity-50"
                          >
                            Sealing Certificate...
                          </button>
                        ) : (
                          <HoldToConfirm
                            onConfirm={() => handleCertify(dev)}
                            label="Issue final certificate"
                            disabled={busyId === dev.id}
                          >
                            Issue Final Certificate
                          </HoldToConfirm>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Recently Certified Quick Shelf */}
            <div className="rounded-md border border-linen bg-paper p-6">
              <div className="flex items-center justify-between border-b border-linen pb-3">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-forest">
                  Certified Items ({certifiedItems.length})
                </h3>
                <span className="font-mono text-[10px] text-moss">
                  Click to audit
                </span>
              </div>

              {certifiedItems.length === 0 ? (
                <p className="py-6 text-center text-xs text-[#55665B]">
                  No certificates sealed yet.
                </p>
              ) : (
                <div className="mt-3 space-y-2">
                  {certifiedItems.slice(0, 5).map((dev) => (
                    <button
                      key={dev.id}
                      type="button"
                      onClick={() => runVerification(dev.id)}
                      className={`flex w-full items-center justify-between rounded-sm border px-3 py-2.5 text-left text-xs transition-colors ${
                        verifyData?.device_id === dev.id
                          ? 'border-moss bg-[#E3EFE7]'
                          : 'border-linen bg-[#F4F2EC] hover:border-forest'
                      }`}
                    >
                      <div>
                        <span className="font-mono font-semibold text-forest">
                          #{dev.id}
                        </span>{' '}
                        <span className="text-forest">
                          · {formatCategory(dev.category)}
                        </span>
                        <span className="mt-0.5 block text-[11px] text-[#55665B]">
                          {dev.target_recycler_name || 'Authorized CPCB Plant'}
                        </span>
                      </div>
                      <span className="rounded-sm border border-moss bg-[#E3EFE7] px-2 py-0.5 font-mono text-[10px] font-semibold text-moss">
                        CERTIFIED
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Right Column: Public Certificate & Tamper Verifier */}
          <div id="recycler-auditor" className="scroll-mt-24 rounded-md border border-linen bg-[#EAE6DC] p-6 lg:col-span-7">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-linen pb-4">
              <div className="flex items-center gap-2">
                <ShieldLedgerIcon className="h-4 w-4 text-moss" />
                <h3 className="text-sm font-semibold uppercase tracking-wider text-forest">
                  Public Custody Integrity Auditor
                </h3>
              </div>

              {/* Search Expand for Verify Seal */}
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  runVerification(lookupId);
                }}
                className="flex items-center gap-2"
              >
                <div
                  className={`search-expand relative flex-1 ${searchExpanded || lookupId ? 'expanded' : ''}`}
                >
                  <input
                    type="text"
                    inputMode="numeric"
                    value={lookupId}
                    onChange={(e) => setLookupId(e.target.value.replace(/\D/g, ''))}
                    placeholder="Item ID e.g. 2"
                    onFocus={() => setSearchExpanded(true)}
                    onBlur={(e) => {
                      if (!e.currentTarget.value) setSearchExpanded(false);
                    }}
                    className="w-full pl-9 pr-3 py-1.5 text-xs text-forest bg-[#F4F2EC] border border-linen rounded-sm focus:border-forest focus:outline-none placeholder:text-[#86948B]"
                  />
                  <ShieldLedgerIcon className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-moss" />
                </div>
                <button
                  type="submit"
                  className="rounded-sm bg-forest px-3 py-1.5 text-xs font-semibold text-[#F4F2EC] hover:bg-[#1E3529]"
                >
                  Verify Seal
                </button>
              </form>
            </div>

            {verifyLoading ? (
              <div className="mt-6 space-y-3">
                <div className="skeleton-handoff h-20 rounded-sm bg-linen loaded" />
                <div className="skeleton-handoff h-24 rounded-sm bg-linen loaded" />
                <div className="skeleton-handoff h-32 rounded-sm bg-linen loaded" />
              </div>
            ) : verifyError ? (
              <div className="mt-6 rounded-sm border border-terracotta bg-[#F5E4E1] p-4 text-xs text-[#7D2B1F]">
                {verifyError}
              </div>
            ) : !verifyData ? (
              <div className="py-16 text-center text-xs text-[#55665B]">
                Enter any item ID above to inspect its full chain of custody.
              </div>
            ) : (
              <div className="mt-5 space-y-5">
                {/* Integrity Banner */}
                <div
                  className={`flex flex-wrap items-center justify-between gap-3 rounded-sm border p-4 ${
                    verifyData.integrity_status === 'TAMPERED'
                      ? 'border-terracotta bg-[#F5E4E1] text-[#7D2B1F]'
                      : verifyData.certificate_issued
                      ? 'border-[#2D553F] bg-[#0A1611] text-[#F4F2EC]'
                      : 'border-[#3D5948] bg-[#13261C] text-[#F4F2EC]'
                  }`}
                >
                  <div>
                    <p
                      className={`font-mono text-[10.5px] uppercase tracking-widest ${
                        verifyData.integrity_status === 'TAMPERED'
                          ? 'text-[#C25949]'
                          : 'text-[#63A375]'
                      }`}
                    >
                      {verifyData.integrity_status === 'TAMPERED'
                        ? 'Integrity Violation Detected'
                        : verifyData.certificate_issued
                        ? 'Official CPCB Recovery Certificate'
                        : `Chain Verified · Current Stage: ${verifyData.device_status}`}
                    </p>
                    <p className="mt-1 text-lg font-semibold">
                      Item #{verifyData.device_id} · {formatCategory(verifyData.category)} ({formatCategory(verifyData.condition_grade)})
                    </p>
                    {verifyData.tamper_reason && (
                      <p className="mt-1 text-xs">
                        Event #{verifyData.tampered_event_id}: {verifyData.tamper_reason}
                      </p>
                    )}
                  </div>

                  <div className="flex items-center gap-2">
                    <span
                      className={`rounded-sm border px-2.5 py-1 font-mono text-xs font-semibold ${
                        verifyData.integrity_status === 'TAMPERED'
                          ? 'border-terracotta bg-[#F4F2EC] text-[#C25949]'
                          : 'border-[#63A375] text-[#63A375]'
                      }`}
                    >
                      {verifyData.integrity_status} ({verifyData.total_events} Seals)
                    </span>
                    <button
                      type="button"
                      onClick={handleDownloadJson}
                      className="rounded-sm border border-[#3B5946] bg-[#163123] px-2.5 py-1 font-mono text-[11px] text-[#F4F2EC] hover:border-[#63A375]"
                    >
                      Export JSON
                    </button>
                  </div>
                </div>

                {/* Metadata Specs */}
                <div className="grid gap-3 sm:grid-cols-3">
                  <div className="rounded-sm border border-linen bg-[#F4F2EC] p-3.5">
                    <p className="font-mono text-[10px] uppercase text-[#55665B]">
                      Assigned Facility
                    </p>
                    <p className="mt-1 text-xs font-semibold text-forest">
                      {verifyData.recycler_name || 'Pending Route'}
                    </p>
                  </div>
                  <div className="rounded-sm border border-linen bg-[#F4F2EC] p-3.5">
                    <p className="font-mono text-[10px] uppercase text-[#55665B]">
                      CPCB Reg No.
                    </p>
                    <p className="mt-1 font-mono text-xs font-semibold text-forest">
                      {verifyData.cpcb_reg_no || 'Not Issued'}
                    </p>
                  </div>
                  <div className="rounded-sm border border-linen bg-[#F4F2EC] p-3.5">
                    <p className="font-mono text-[10px] uppercase text-[#55665B]">
                      Origin Campus Sector
                    </p>
                    <p className="mt-1 text-xs font-semibold text-forest">
                      {verifyData.block_name || 'Campus Block'}
                    </p>
                  </div>
                </div>

                {/* Full Hash Chain Events */}
                <div className="space-y-2.5">
                  <p className="font-mono text-[10.5px] uppercase tracking-wider text-[#55665B]">
                    Chronological Hash-Chained Audit Trail
                  </p>
                  <div className="max-h-[380px] space-y-2 overflow-y-auto pr-1">
                    {verifyData.events?.map((ev) => (
                      <div
                        key={ev.id}
                        className={`rounded-sm border p-3 text-xs ${
                          ev.valid
                            ? 'border-linen bg-[#F4F2EC]'
                            : 'border-terracotta bg-[#F5E4E1]'
                        }`}
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="font-mono font-semibold text-forest">
                            {ev.from_status || 'GENESIS'} -&gt; {ev.to_status}
                          </span>
                          <span
                            className={`font-mono text-[10.5px] font-semibold ${
                              ev.valid ? 'text-moss' : 'text-[#C25949]'
                            }`}
                          >
                            {ev.valid ? 'VALID SHA-256 SEAL' : 'TAMPERED HASH'}
                          </span>
                        </div>
                        {ev.notes && (
                          <p className="mt-1 text-[#44544A]">{ev.notes}</p>
                        )}
                        <p className="mt-2 break-all font-mono text-[10px] text-[#64756B]">
                          seal: {ev.event_hash}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}