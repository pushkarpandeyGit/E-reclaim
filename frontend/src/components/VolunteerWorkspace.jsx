import { useEffect, useState } from 'react';
import {
  claimPickup,
  escalatePickup,
  fetchDevices,
  fetchLiveStatus,
  toggleVolunteerAvailability,
  verifyPickupHandover,
} from '../api';
import CampusTelemetryMap from './CampusTelemetryMap';
import CustomSelect from './CustomSelect';
import {
  ClockRingIcon,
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

export default function VolunteerWorkspace({
  locations,
  volunteers,
  activeVolunteer,
  onSelectVolunteerEmail,
  onOpenAuthModal,
  onRefreshGlobals,
}) {
  const [devices, setDevices] = useState([]);
  const [loading, setLoading] = useState(true);
  const [actionError, setActionError] = useState(null);
  const [actionMessage, setActionMessage] = useState(null);

  const [slaSeconds, setSlaSeconds] = useState(1800);
  const [busyId, setBusyId] = useState(null);
  const [otpInputs, setOtpInputs] = useState({});
  const [liveTimers, setLiveTimers] = useState({});
  const [focusBlock, setFocusBlock] = useState('D1');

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
  }, []);

  const assignedDevices = devices.filter((d) => d.status === 'ASSIGNED');

  // Refresh live SLA seconds for active assigned pickups
  useEffect(() => {
    if (assignedDevices.length === 0) return;
    let cancelled = false;

    const refreshTimers = async () => {
      const entries = await Promise.all(
        assignedDevices.map(async (dev) => {
          try {
            const live = await fetchLiveStatus(dev.id);
            return [dev.id, live.sla_seconds_remaining];
          } catch {
            return [dev.id, null];
          }
        })
      );
      if (!cancelled) {
        setLiveTimers(Object.fromEntries(entries));
      }
    };

    refreshTimers();
    const interval = setInterval(refreshTimers, 3000);
    return () => {
      cancelled = true;
      clearInterval(interval);
    };
  }, [devices]);

  const handleToggleOnline = async () => {
    if (!activeVolunteer?.id) return;
    setActionError(null);
    try {
      await toggleVolunteerAvailability(activeVolunteer.id, !activeVolunteer.is_active);
      if (onRefreshGlobals) await onRefreshGlobals();
    } catch (err) {
      setActionError(err.message || 'Failed to update availability.');
    }
  };

  const handleClaim = async (dev) => {
    if (!activeVolunteer?.email) {
      setActionError('Sign in as a campus volunteer first.');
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
    if (!enteredOtp) {
      setActionError(`Enter the 6-digit student OTP for item #${dev.id}.`);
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

  const handleEscalate = async (dev) => {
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

  const waitingPickups = devices.filter((d) => d.status === 'ASSESSED');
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
        {/* Top Volunteer Header & Auth Controls */}
        <div className="relative z-30 mb-8 flex flex-col justify-between gap-4 border-b border-[#1E3629] pb-6 lg:flex-row lg:items-end">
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
                onClick={handleToggleOnline}
                className={`rounded-sm border px-3.5 py-2 font-mono text-xs font-semibold transition-colors ${
                  activeVolunteer.is_active
                    ? 'border-[#3D8C5A] bg-[#142D20] text-[#63A375]'
                    : 'border-[#5E6D64] bg-[#1A241E] text-[#B7C7BD]'
                }`}
              >
                {activeVolunteer.is_active ? 'Status: Online' : 'Status: Offline'}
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
          <div className="rounded-md border border-[#1E3629] bg-[#0A1611] p-6 lg:col-span-6">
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
                <div className="skeleton-bar h-24 rounded-sm bg-[#14281E]" />
                <div className="skeleton-bar h-24 rounded-sm bg-[#14281E]" />
              </div>
            ) : waitingPickups.length === 0 ? (
              <div className="py-14 text-center text-xs text-[#8CA395]">
                All verified student submissions have already been claimed.
              </div>
            ) : (
              <div className="mt-4 space-y-3">
                {waitingPickups.map((dev) => (
                  <div
                    key={dev.id}
                    className="rounded-sm border border-[#1E3629] bg-[#0F2018] p-4"
                  >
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
                        INR {dev.estimated_value_inr}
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
                <div className="skeleton-bar h-28 rounded-sm bg-[#14281E]" />
              </div>
            ) : myActivePickups.length === 0 ? (
              <div className="py-14 text-center text-xs text-[#8CA395]">
                Claim a waiting pickup from the left queue to begin collection.
              </div>
            ) : (
              <div className="mt-4 space-y-4">
                {myActivePickups.map((dev) => {
                  const secLeft = liveTimers[dev.id];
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

                        <div className="inline-flex items-center gap-1.5 rounded-sm border border-[#C78A3B] bg-[#211B11] px-2.5 py-1 font-mono text-xs font-semibold text-[#E5BD7E]">
                          <ClockRingIcon className="h-3.5 w-3.5" />
                          <span>
                            {secLeft != null ? `${secLeft}s remaining` : 'Window active'}
                          </span>
                        </div>
                      </div>

                      <div className="mt-4 flex flex-wrap items-center gap-2">
                        <input
                          type="text"
                          maxLength={6}
                          value={otpInputs[dev.id] || ''}
                          onChange={(e) =>
                            setOtpInputs((prev) => ({
                              ...prev,
                              [dev.id]: e.target.value,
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

                        <button
                          type="button"
                          disabled={busyId === dev.id}
                          onClick={() => handleEscalate(dev)}
                          className="rounded-sm border border-[#C25949] bg-[#2B1714] px-3 py-2 text-xs font-semibold text-[#E6ACA2] hover:bg-[#3B1E1A] disabled:opacity-50"
                        >
                          Escalate
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Dedicated Volunteer Dispatch Map Tracking Student Blocks + CPCB Drop-Offs */}
        <div className="mt-10">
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
