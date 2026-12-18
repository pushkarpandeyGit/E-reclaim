import { useEffect, useRef, useState } from 'react';
import {
  claimPickup,
  escalatePickup,
  fetchDevices,
  fetchLiveStatus,
  toggleVolunteerAvailability,
  transitionDeviceState,
  verifyPickupHandover,
} from '../api';
import CampusTelemetryMap from './CampusTelemetryMap';
import CustomSelect from './CustomSelect';
import {
  ArrowRightIcon,
  ClockRingIcon,
  FactoryNodeIcon,
  MapPinIcon,
  RefreshIcon,
  UserRiderIcon,
} from './Icons';

const SLA_OPTIONS = [
  { value: 1800, label: '30m Standard Window', badge: '1800s' },
  { value: 20, label: '20s Demo Timer', badge: '20s' },
];

function formatCategory(raw) {
  if (!raw) return 'Hardware';
  return raw
    .split('_')
    .map((p) => p.charAt(0).toUpperCase() + p.slice(1).toLowerCase())
    .join(' ');
}

function formatINR(value) {
  return `INR ${Number(value || 0).toLocaleString('en-IN', { maximumFractionDigits: 0 })}`;
}

function formatCountdown(totalSeconds) {
  const s = Math.max(0, Math.floor(totalSeconds));
  if (s < 60) return `${s}s left`;
  const m = Math.floor(s / 60);
  const r = s % 60;
  return r > 0 ? `${m}m ${r}s left` : `${m}m left`;
}

function VolunteerHeroBand({ waitingCount }) {
  const [tilt, setTilt] = useState({ x: 0, y: 0 });
  const handleMove = (e) => {
    const r = e.currentTarget.getBoundingClientRect();
    setTilt({
      x: ((e.clientY - r.top) / r.height - 0.5) * 10,
      y: ((e.clientX - r.left) / r.width - 0.5) * -12,
    });
  };
  const routePath = 'M48 204 C104 146, 148 176, 202 118 S 258 72, 284 50';
  return (
    <>
      <section className="relative overflow-hidden rounded-md border border-[#1E3629] bg-[linear-gradient(112deg,#08120E_0%,#0F2018_48%,#1C2E1B_76%,#3A2C16_100%)] text-[#F4F2EC]">
        <div className="grid items-center gap-8 px-6 pb-20 pt-10 sm:px-10 lg:grid-cols-12 lg:pb-24">
          <div className="lg:col-span-7">
            <p className="rise-in font-mono text-[11px] uppercase tracking-[0.22em] text-[#E5BD7E]" style={{ animationDelay: '0.08s' }}>
              Volunteer dispatch · Claim, ride, verify
            </p>
            <h2 className="mt-4 text-[42px] font-semibold uppercase leading-[0.98] tracking-tight sm:text-6xl">
              <span className="rise-in block" style={{ animationDelay: '0.16s' }}>Claim it. Collect it.</span>
              <span className="rise-in block h-[1em] overflow-hidden text-[#8FD0A4]" style={{ animationDelay: '0.24s' }}>
                <span className="word-cycle block">
                  <span className="block h-[1em]">Verified.</span>
                  <span className="block h-[1em]">Collected.</span>
                  <span className="block h-[1em]">Certified.</span>
                  <span className="block h-[1em]">Verified.</span>
                </span>
              </span>
            </h2>
            <p className="rise-in mt-5 max-w-xl text-sm leading-relaxed text-[#C4D3C9] sm:text-base" style={{ animationDelay: '0.32s' }}>
              Go online, claim a waiting pickup at a student block, and confirm the
              handover with the student OTP. The live window keeps every collection
              on schedule until it reaches an authorized recycler.
            </p>
            <div className="rise-in mt-7 flex flex-wrap gap-3" style={{ animationDelay: '0.4s' }}>
              <a href="#volunteer-queue" className="inline-flex items-center gap-2 rounded-sm bg-[#C78A3B] px-5 py-3 text-sm font-semibold text-[#122119] transition-colors hover:bg-[#E5BD7E]">
                <UserRiderIcon className="h-4 w-4" />
                Open pickup queue
              </a>
              <a href="#volunteer-map" className="inline-flex items-center gap-2 rounded-sm border border-[#4A5A3A] px-5 py-3 text-sm font-semibold text-[#F4F2EC] transition-colors hover:border-[#8FD0A4] hover:text-[#8FD0A4]">
                <MapPinIcon className="h-4 w-4" />
                View demand map
                <ArrowRightIcon className="h-4 w-4" />
              </a>
            </div>
          </div>

          <div
            className="tilt-scene rise-in relative mx-auto w-full max-w-[380px] lg:col-span-5"
            style={{ animationDelay: '0.12s' }}
            onMouseMove={handleMove}
            onMouseLeave={() => setTilt({ x: 0, y: 0 })}
          >
            <div
              className="tilt-card relative"
              style={{ transform: `rotateX(${tilt.x}deg) rotateY(${tilt.y}deg)` }}
            >
              <div className="absolute inset-0 translate-x-4 translate-y-4 rounded-md border border-[#244132] bg-[#0A1611]" />
              <div className="relative overflow-hidden rounded-md border border-[#2F5B44] bg-[#0B1712] px-5 pb-4 pt-5">
                <svg viewBox="0 0 320 260" className="w-full" role="img" aria-label="Animated dispatch route from volunteer to student block">
                  <path d="M0 78h320M0 168h320M86 0v260M196 0v260" stroke="#1B3327" strokeWidth="12" fill="none" />
                  <path d="M0 78h320M0 168h320M86 0v260M196 0v260" stroke="#2C4E3C" strokeWidth="2" fill="none" />
                  <rect x="104" y="92" width="76" height="58" rx="3" fill="#14281E" stroke="#2F5B44" />
                  <rect x="212" y="92" width="90" height="58" rx="3" fill="#14281E" stroke="#2F5B44" />
                  <rect x="104" y="182" width="76" height="62" rx="3" fill="#14281E" stroke="#2F5B44" />
                  <text x="116" y="110" fill="#9BB0A3" fontSize="12" fontFamily="IBM Plex Mono, monospace">D2</text>
                  <text x="224" y="110" fill="#9BB0A3" fontSize="12" fontFamily="IBM Plex Mono, monospace">A BLOCK</text>
                  <text x="116" y="202" fill="#9BB0A3" fontSize="12" fontFamily="IBM Plex Mono, monospace">E BLOCK</text>
                  <path d={routePath} fill="none" stroke="#E5BD7E" strokeWidth="2.5" strokeLinecap="round" className="route-dash" />
                  <circle cx="48" cy="204" r="7" fill="#63A375" stroke="#0A1611" strokeWidth="2">
                    <animate attributeName="r" values="6;11;6" dur="2.2s" repeatCount="indefinite" />
                  </circle>
                  <rect x="275" y="38" width="18" height="18" rx="3" fill="#F4F2EC" stroke="#0A1611" strokeWidth="2" transform="rotate(8 284 47)" />
                  <text x="252" y="32" fill="#F4F2EC" fontSize="11" fontFamily="IBM Plex Mono, monospace">PICKUP</text>
                  <circle r="6" fill="#E5BD7E" stroke="#0A1611" strokeWidth="2">
                    <animateMotion dur="5s" repeatCount="indefinite" path={routePath} />
                  </circle>
                  <circle r="4" fill="#63A375" stroke="#0A1611" strokeWidth="2">
                    <animateMotion dur="5s" begin="-2.5s" repeatCount="indefinite" path={routePath} />
                  </circle>
                </svg>
                <p className="tilt-layer flex items-center justify-between border-t border-[#1E3629] pt-3 font-mono text-[10px] uppercase tracking-widest text-[#9BB0A3]">
                  <span>Live dispatch route</span>
                  <span className="text-[#E5BD7E]">Rider en route</span>
                </p>
              </div>
              <div className="tilt-layer-deep floaty absolute -left-3 top-6 rounded-sm border border-[#3E6B50] bg-[#0A1611] px-3 py-2" style={{ animationDelay: '0.5s' }}>
                <p className="font-mono text-[9px] uppercase tracking-widest text-[#8CA395]">Waiting now</p>
                <p className="text-xs font-semibold text-[#F4F2EC]">{waitingCount} pickup{waitingCount === 1 ? '' : 's'} on campus</p>
              </div>
              <div className="tilt-layer floaty absolute -right-2 bottom-14 hidden items-center gap-2 rounded-sm border border-[#3E6B50] bg-[#0A1611] px-3 py-2 sm:flex" style={{ animationDelay: '1.2s' }}>
                <ClockRingIcon className="h-5 w-5 text-[#8FD0A4]" />
                <div>
                  <p className="text-xs font-semibold text-[#F4F2EC]">Live SLA window</p>
                  <p className="font-mono text-[9px] uppercase tracking-widest text-[#8CA395]">Ticking countdown</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <div className="rise-in relative z-20 mx-3 -mt-12 grid rounded-md border border-[#244132] bg-[#0F2018] text-[#F4F2EC] sm:grid-cols-3 sm:divide-x sm:divide-[#1E3629]" style={{ animationDelay: '0.45s' }}>
        {[
          ['01', 'Go online', 'Set your status so students can be matched to you.'],
          ['02', 'Claim a pickup', 'Pick a waiting item and start its collection window.'],
          ['03', 'Verify the OTP', 'Enter the student 6-digit code to seal the handover.'],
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
      className="relative inline-flex items-center gap-2 rounded-sm border px-3 py-2 text-xs font-semibold disabled:opacity-50 focus:outline-none focus:ring-2 focus:ring-moss"
      style={{
        background: disabled ? '#2B1714' : holding ? '#C25949' : '#2B1714',
        borderColor: disabled ? '#C25949' : holding ? '#C25949' : '#C25949',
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
      <span className="relative z-10">{holding ? 'Confirming...' : children}</span>
      <span className="font-mono text-[10px] text-[#8CA395]">{Math.round(progress)}%</span>
    </button>
  );
}

export default function VolunteerWorkspace({
  locations,
  volunteers,
  activeVolunteer,
  sessionUser,
  onSelectVolunteerEmail,
  onOpenAuthModal,
  onRefreshGlobals,
  syncVersion = 0,
}) {
  const [devices, setDevices] = useState([]);
  const [loading, setLoading] = useState(true);
  const [actionError, setActionError] = useState(null);
  const [actionMessage, setActionMessage] = useState(null);

  const [slaSeconds, setSlaSeconds] = useState(1800);
  const [busyId, setBusyId] = useState(null);
  const [otpInputs, setOtpInputs] = useState({});
  const [liveTimers, setLiveTimers] = useState({});
  const [toggling, setToggling] = useState(false);
  const [confirmEscalateId, setConfirmEscalateId] = useState(null);
  const [nowTick, setNowTick] = useState(Date.now());
  const [focusBlock, setFocusBlock] = useState('D1');

  // Toggle Squash state for online/offline toggle
  const [toggleSquash, setToggleSquash] = useState(false);

  const loadPickups = async () => {
    setLoading(true);
    try {
      const all = await fetchDevices();
      setDevices(Array.isArray(all) ? all : []);
    } catch (err) {
      setActionError(err.message || 'Could not load campus pickup queue.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadPickups();
  }, [syncVersion]);

  const assignedDevices = devices.filter((d) => d.status === 'ASSIGNED');

  // Refresh live SLA seconds for active assigned pickups
  useEffect(() => {
    if (assignedDevices.length === 0) return;
    let cancelled = false;

    const refreshTimers = async () => {
      const fetchedAt = Date.now();
      let queueChanged = false;
      const entries = await Promise.all(
        assignedDevices.map(async (dev) => {
          try {
            const live = await fetchLiveStatus(dev.id);
            if (
              live.status !== dev.status ||
              (live.volunteer_name && live.volunteer_name !== dev.assigned_volunteer_name)
            ) {
              queueChanged = true;
            }
            return [dev.id, { remaining: live.sla_seconds_remaining, fetchedAt }];
          } catch {
            return [dev.id, { remaining: null, fetchedAt }];
          }
        })
      );
      if (!cancelled) {
        setLiveTimers(Object.fromEntries(entries));
        if (queueChanged) {
          try {
            const all = await fetchDevices();
            if (!cancelled && Array.isArray(all)) setDevices(all);
          } catch {
            // Ignore transient refresh error
          }
        }
      }
    };

    refreshTimers();
    const interval = setInterval(refreshTimers, 3000);
    return () => {
      cancelled = true;
      clearInterval(interval);
    };
  }, [devices]);

  // Tick the countdown locally every second between server refreshes
  useEffect(() => {
    if (assignedDevices.length === 0) return undefined;
    const t = setInterval(() => setNowTick(Date.now()), 1000);
    return () => clearInterval(t);
  }, [assignedDevices.length]);

  const handleToggleOnline = async () => {
    if (sessionUser?.role !== 'volunteer') {
      setActionError('Sign in as a volunteer to change your availability.');
      if (onOpenAuthModal) onOpenAuthModal();
      return;
    }
    if (!activeVolunteer?.id || toggling) return;
    setToggling(true);
    setToggleSquash(true);
    setActionError(null);
    try {
      await toggleVolunteerAvailability(activeVolunteer.id, !activeVolunteer.is_active);
      if (onRefreshGlobals) await onRefreshGlobals();
    } catch (err) {
      setActionError(err.message || 'Failed to update availability.');
    } finally {
      setToggling(false);
      setTimeout(() => setToggleSquash(false), 320);
    }
  };

  const handleClaim = async (dev) => {
    if (sessionUser?.role !== 'volunteer') {
      setActionError('Sign in as a volunteer to claim pickups.');
      if (onOpenAuthModal) onOpenAuthModal();
      return;
    }
    if (!activeVolunteer?.email) {
      setActionError('Sign in as a campus volunteer first.');
      return;
    }
    if (!activeVolunteer.is_active) {
      setActionError('You are offline right now. Go online above before claiming a pickup.');
      return;
    }
    setBusyId(dev.id);
    setActionError(null);
    setActionMessage(null);
    try {
      const res = await claimPickup(dev.id, {
        volunteerEmail: activeVolunteer.email,
        slaSeconds,
        notes: `Claimed by ${activeVolunteer.name} on campus console`,
      });
      setFocusBlock(dev.block_code);
      setActionMessage(
        `Claimed item #${dev.id} at ${dev.block_code} (${res.sla_seconds}s pickup window started).`
      );
      await loadPickups();
      if (onRefreshGlobals) await onRefreshGlobals();
    } catch (err) {
      setActionError(err.message || 'Could not claim pickup.');
    } finally {
      setBusyId(null);
    }
  };

  const handleVerifyOtp = async (dev) => {
    const enteredOtp = (otpInputs[dev.id] || '').trim();
    if (!/^\d{6}$/.test(enteredOtp)) {
      setActionError(`Enter the complete 6-digit student OTP for item #${dev.id}.`);
      return;
    }
    setBusyId(dev.id);
    setActionError(null);
    setActionMessage(null);
    try {
      await verifyPickupHandover(dev.id, {
        volunteerEmail: activeVolunteer.email,
        otp: enteredOtp,
        notes: 'Handover OTP confirmed by volunteer console',
      });
      setActionMessage(
        `Handover verified for item #${dev.id}. Status updated to PICKED_UP.`
      );
      await loadPickups();
      if (onRefreshGlobals) await onRefreshGlobals();
    } catch (err) {
      setActionError(err.message || 'OTP verification failed.');
    } finally {
      setBusyId(null);
    }
  };

  const handleEscalateConfirm = async (dev) => {
    setConfirmEscalateId(null);
    setBusyId(dev.id);
    setActionError(null);
    setActionMessage(null);
    try {
      const res = await escalatePickup(dev.id, {
        actorEmail: activeVolunteer?.email,
        slaSeconds: 20,
        notes: 'Volunteer released pickup window via console',
      });
      setActionMessage(
        res.reassigned_volunteer
          ? `Item #${dev.id} reassigned to ${res.reassigned_volunteer}.`
          : `Item #${dev.id} returned to awaiting queue (all standby riders exhausted).`
      );
      await loadPickups();
      if (onRefreshGlobals) await onRefreshGlobals();
    } catch (err) {
      setActionError(err.message || 'Escalation failed.');
    } finally {
      setBusyId(null);
    }
  };

  const handleDeliverToRecycler = async (dev) => {
    if (!activeVolunteer?.email) {
      setActionError('Sign in as a campus volunteer first.');
      return;
    }
    setBusyId(dev.id);
    setActionError(null);
    setActionMessage(null);
    try {
      await transitionDeviceState(dev.id, {
        toStatus: 'AT_RECYCLER',
        actorEmail: activeVolunteer.email,
        notes: `Dropped off at ${dev.target_recycler_name || 'CPCB Facility'}`,
      });
      setActionMessage(
        `Item #${dev.id} delivered to ${dev.target_recycler_name || 'CPCB Recycler'}. Ready for final certification.`
      );
      await loadPickups();
      if (onRefreshGlobals) await onRefreshGlobals();
    } catch (err) {
      setActionError(err.message || 'Drop-off transition failed.');
    } finally {
      setBusyId(null);
    }
  };

  const waitingPickups = devices.filter((d) => d.status === 'ASSESSED');
  const pickedUpItems = devices.filter((d) => d.status === 'PICKED_UP');
  const myActivePickups = assignedDevices.filter(
    (d) =>
      !activeVolunteer?.name ||
      d.assigned_volunteer_name === activeVolunteer.name ||
      !d.assigned_volunteer_name
  );

  const volunteerOptions = (volunteers.length > 0
    ? volunteers
    : [{ id: 3, name: 'Priya Menon', email: 'priya.vol@campus.edu', is_active: true }]
  ).map((v) => ({
    value: v.email,
    label: v.name,
    meta: `${v.email} · ${v.is_active ? 'Online' : 'Offline'}`,
    badge: v.name
      .split(/\s+/)
      .map((p) => p[0])
      .join('')
      .slice(0, 2)
      .toUpperCase(),
  }));

  return (
    <div className="bg-[#0D1A13] text-[#F4F2EC]">
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <VolunteerHeroBand waitingCount={waitingPickups.length} />

        {/* Top Volunteer Header & Auth Controls */}
        <div className="relative z-30 mb-8 mt-10 flex flex-col justify-between gap-4 border-b border-[#1E3629] pb-6 lg:flex-row lg:items-end">
          <div>
            <p className="font-mono text-xs uppercase tracking-widest text-[#63A375]">
              Volunteer Dispatch Console
            </p>
            <h1 className="mt-2 text-3xl font-semibold tracking-tight text-[#F4F2EC] sm:text-4xl">
              Claim hostel pickups &amp; verify student handovers.
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="w-60">
              <CustomSelect
                compact
                theme="dark"
                value={activeVolunteer?.email || volunteerOptions[0]?.value}
                options={volunteerOptions}
                onChange={onSelectVolunteerEmail}
                footerAction={{
                  label: '+ Register or switch volunteer',
                  onClick: onOpenAuthModal,
                }}
              />
            </div>

            {activeVolunteer && (
              <button
                type="button"
                disabled={toggling}
                onClick={handleToggleOnline}
                className={`rounded-sm border px-3.5 py-2 font-mono text-xs font-semibold transition-colors disabled:opacity-60 toggle-squash ${toggleSquash ? 'toggle-squash' : ''} ${
                  activeVolunteer.is_active
                    ? 'border-[#3D8C5A] bg-[#142D20] text-[#63A375]'
                    : 'border-[#5E6D64] bg-[#1A241E] text-[#B7C7BD]'
                }`}
              >
                {toggling
                  ? 'Updating status...'
                  : activeVolunteer.is_active
                  ? 'Online · Go Offline'
                  : 'Offline · Go Online'}
              </button>
            )}

            <button
              type="button"
              onClick={loadPickups}
              className="inline-flex items-center gap-1.5 rounded-sm border border-[#244132] bg-[#0F2018] px-3 py-2 text-xs font-medium text-[#F4F2EC] hover:border-[#63A375]"
            >
              <RefreshIcon className="h-3.5 w-3.5" />
              <span>Sync Queue</span>
            </button>
          </div>
        </div>

        {actionError && (
          <div className="mb-6 rounded-sm border border-terracotta bg-[#2B1714] p-3.5 text-xs text-[#F5C7BF]">
            {actionError}
          </div>
        )}

        {actionMessage && (
          <div className="mb-6 rounded-sm border border-[#3D8C5A] bg-[#142D20] p-3.5 text-xs text-[#CDE3D5]">
            {actionMessage}
          </div>
        )}

        {/* Two-Column Action Workspace: Waiting Pickups vs Active Assigned Pickups */}
        <div className="grid gap-8 lg:grid-cols-12">
          {/* Left: Ready-for-Pickup Queue */}
          <div id="volunteer-queue" className="scroll-mt-24 rounded-md border border-[#1E3629] bg-[#0A1611] p-6 lg:col-span-6">
            <div className="relative z-20 flex flex-wrap items-center justify-between gap-3 border-b border-[#1D3528] pb-4">
              <div>
                <h2 className="text-base font-semibold text-[#F4F2EC]">
                  Available Student Pickups ({waitingPickups.length})
                </h2>
                <p className="text-xs text-[#8CA395]">
                  Click a block to locate it on your dispatch map, or claim directly.
                </p>
              </div>
              <div className="w-44">
                <CustomSelect
                  compact
                  theme="dark"
                  value={slaSeconds}
                  options={SLA_OPTIONS}
                  onChange={setSlaSeconds}
                />
              </div>
            </div>

            {loading ? (
              <div className="mt-4 space-y-3">
                <div className="skeleton-handoff h-24 rounded-sm bg-[#14281E] loaded" />
                <div className="skeleton-handoff h-24 rounded-sm bg-[#14281E] loaded" />
              </div>
            ) : waitingPickups.length === 0 ? (
              <div className="py-14 text-center text-xs text-[#8CA395]">
                All verified student submissions have already been claimed.
              </div>
            ) : (
              <div className="mt-4 space-y-3">
                {waitingPickups.map((dev) => (
                  <div key={dev.id} className="rounded-sm border border-[#1E3629] bg-[#0F2018] p-4">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="rounded-sm bg-[#1A3929] px-2 py-0.5 font-mono text-[10.5px] font-semibold text-[#63A375]">
                            {dev.block_code}
                          </span>
                          <span className="text-sm font-semibold text-[#F4F2EC]">
                            #{dev.id} · {formatCategory(dev.category)} ({formatCategory(dev.condition_grade)})
                          </span>
                        </div>
                        <p className="mt-1 text-xs text-[#9BB0A3]">
                          {dev.block_name} -&gt; {dev.target_recycler_name || 'Pending CPCB match'}
                        </p>
                      </div>
                      <span className="font-mono text-xs font-semibold text-[#F4F2EC]">
                        {formatINR(dev.estimated_value_inr)}
                      </span>
                    </div>

                    <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[#1A3125] pt-3">
                      <button
                        type="button"
                        onClick={() => setFocusBlock(dev.block_code)}
                        className="font-mono text-[11px] text-[#8CA395] hover:text-[#F4F2EC]"
                      >
                        Locate {dev.block_code} on Map
                      </button>

                      <button
                        type="button"
                        disabled={busyId === dev.id}
                        onClick={() => handleClaim(dev)}
                        className="rounded-sm bg-[#3D8C5A] px-3.5 py-1.5 text-xs font-semibold text-[#F4F2EC] transition-colors hover:bg-[#32734A] disabled:opacity-50"
                      >
                        {busyId === dev.id ? 'Claiming...' : 'Claim Pickup'}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Right: Assigned Pickups & OTP Verification */}
          <div className="rounded-md border border-[#1E3629] bg-[#0A1611] p-6 lg:col-span-6">
            <div className="flex items-center justify-between border-b border-[#1D3528] pb-4">
              <div className="flex items-center gap-2">
                <UserRiderIcon className="h-4 w-4 text-[#C78A3B]" />
                <div>
                  <h2 className="text-base font-semibold text-[#F4F2EC]">
                    Active Pickups &amp; Handover ({myActivePickups.length})
                  </h2>
                  <p className="text-xs text-[#8CA395]">
                    Enter the student&apos;s 6-digit OTP when collecting at the block.
                  </p>
                </div>
              </div>
            </div>

            {loading ? (
              <div className="mt-4 space-y-3">
                <div className="skeleton-handoff h-28 rounded-sm bg-[#14281E] loaded" />
              </div>
            ) : myActivePickups.length === 0 ? (
              <div className="py-14 text-center text-xs text-[#8CA395]">
                Claim a waiting pickup from the left queue to begin collection.
              </div>
            ) : (
              <div className="mt-4 space-y-4">
                {myActivePickups.map((dev) => {
                  const live = liveTimers[dev.id];
                  const secLeft =
                    live && live.remaining != null
                      ? Math.max(0, live.remaining - Math.floor((nowTick - live.fetchedAt) / 1000))
                      : null;
                  const isLow = secLeft != null && secLeft <= 60;
                  return (
                    <div
                      key={dev.id}
                      className="rounded-sm border border-[#2D503E] bg-[#0F2018] p-4"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <span className="font-mono text-xs font-semibold text-[#63A375]">
                            #{dev.id} · {dev.block_name}
                          </span>
                          <p className="text-sm font-semibold text-[#F4F2EC]">
                            {formatCategory(dev.category)} · Rider: {dev.assigned_volunteer_name}
                          </p>
                        </div>

                        <div className={`inline-flex items-center gap-1.5 rounded-sm border px-2.5 py-1 font-mono text-xs font-semibold ${
                          isLow ? 'border-[#C25949] bg-[#2B1714] text-[#F0B8AC]' : 'border-[#C78A3B] bg-[#211B11] text-[#E5BD7E]'
                        }`}>
                          <ClockRingIcon className="h-3.5 w-3.5" />
                          <span>
                            {secLeft != null ? formatCountdown(secLeft) : 'Window active'}
                          </span>
                        </div>
                      </div>

                      <div className="mt-4 flex flex-wrap items-center gap-2">
                        <input
                          type="text"
                          inputMode="numeric"
                          autoComplete="one-time-code"
                          maxLength={6}
                          value={otpInputs[dev.id] || ''}
                          onChange={(e) =>
                            setOtpInputs((prev) => ({
                              ...prev,
                              [dev.id]: e.target.value.replace(/\D/g, '').slice(0, 6),
                            }))
                          }
                          placeholder="Enter 6-digit student OTP"
                          className="min-w-[180px] flex-1 rounded-sm border border-[#244132] bg-[#0A1611] px-3 py-2 font-mono text-xs tracking-widest text-[#F4F2EC] placeholder:tracking-normal placeholder:text-[#6B8073] focus:border-[#63A375] focus:outline-none"
                        />

                        <button
                          type="button"
                          disabled={busyId === dev.id}
                          onClick={() => handleVerifyOtp(dev)}
                          className="rounded-sm bg-[#3D8C5A] px-3.5 py-2 text-xs font-semibold text-[#F4F2EC] hover:bg-[#32734A] disabled:opacity-50"
                        >
                          Verify Handover
                        </button>

                        {/* Hold to Confirm for Escalate */}
                        {confirmEscalateId === dev.id ? (
                          <HoldToConfirm
                            onConfirm={() => handleEscalateConfirm(dev)}
                            label="Confirm escalate pickup"
                            disabled={busyId === dev.id}
                          >
                            Confirm Escalate
                          </HoldToConfirm>
                        ) : (
                          <button
                            type="button"
                            disabled={busyId === dev.id}
                            onClick={() => setConfirmEscalateId(dev.id)}
                            className="rounded-sm border border-[#C25949] bg-[#2B1714] px-3 py-2 text-xs font-semibold text-[#E6ACA2] hover:bg-[#3B1E1A] disabled:opacity-50"
                          >
                            Escalate
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Transit Strip: Picked Up Items Ready for CPCB Recycler Drop-Off */}
        <div className="mt-8 rounded-md border border-[#1E3629] bg-[#0A1611] p-6">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#1D3528] pb-4">
            <div className="flex items-center gap-2">
              <FactoryNodeIcon className="h-4 w-4 text-[#63A375]" />
              <div>
                <h2 className="text-base font-semibold text-[#F4F2EC]">
                  In Transit to CPCB Facility ({pickedUpItems.length})
                </h2>
                <p className="text-xs text-[#8CA395]">
                  Confirm drop-off once a collected item reaches its matched recycling plant.
                </p>
              </div>
            </div>
          </div>

          {pickedUpItems.length === 0 ? (
            <p className="py-8 text-center text-xs text-[#8CA395]">
              No items awaiting recycler drop-off right now.
            </p>
          ) : (
            <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {pickedUpItems.map((dev) => (
                <div
                  key={dev.id}
                  className="flex flex-col justify-between rounded-sm border border-[#244132] bg-[#0F2018] p-4"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-xs font-semibold text-[#63A375]">
                        #{dev.id} · {dev.block_code}
                      </span>
                      <span className="font-mono text-[10px] uppercase text-[#C78A3B]">
                        PICKED_UP
                      </span>
                    </div>
                    <p className="mt-1.5 text-sm font-semibold text-[#F4F2EC]">
                      {formatCategory(dev.category)} ({formatCategory(dev.condition_grade)})
                    </p>
                    <p className="mt-1 text-xs text-[#9BB0A3]">
                      Target: {dev.target_recycler_name || 'Assigned CPCB Center'}
                    </p>
                  </div>

                  <button
                    type="button"
                    disabled={busyId === dev.id}
                    onClick={() => handleDeliverToRecycler(dev)}
                    className="mt-4 w-full rounded-sm border border-[#3D8C5A] bg-[#163123] px-3 py-2 text-xs font-semibold text-[#F4F2EC] transition-colors hover:bg-[#3D8C5A] disabled:opacity-50"
                  >
                    {busyId === dev.id ? 'Updating...' : 'Deliver to CPCB Center'}
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Dedicated Volunteer Dispatch Map Tracking Student Blocks + CPCB Drop-Offs */}
        <div id="volunteer-map" className="mt-10 scroll-mt-24">
          <CampusTelemetryMap
            locations={locations}
            roleMode="volunteer"
            focusBlockCode={focusBlock}
            pendingDevices={devices}
            activeVolunteerEmail={activeVolunteer?.email}
          />
        </div>
      </div>
    </div>
  );
}