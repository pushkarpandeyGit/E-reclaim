import { useEffect, useRef, useState } from 'react';
import {
  fetchActivity,
  fetchDevice,
  fetchDevices,
  fetchLiveStatus,
  fetchVerifyChain,
  getQrImageUrl,
  inspectDevicePhoto,
} from '../api';
import CampusTelemetryMap from './CampusTelemetryMap';
import CustomSelect from './CustomSelect';
import {
  ArrowRightIcon,
  BrandMark,
  CameraFrameIcon,
  ClockRingIcon,
  CloseIcon,
  QrMatrixIcon,
  RefreshIcon,
  ShieldLedgerIcon,
} from './Icons';

const STATUS_BADGE = {
  LISTED: 'border-[#5E6D64] bg-[#EAE6DC] text-[#35443B]',
  ASSESSED: 'border-[#3D8C5A] bg-[#E3EFE7] text-[#1E5634]',
  ASSIGNED: 'border-[#C78A3B] bg-[#F4EAD9] text-[#7D5016]',
  PICKED_UP: 'border-[#2D553F] bg-[#DCE9E1] text-[#163A26]',
  AT_RECYCLER: 'border-[#2D553F] bg-[#DCE9E1] text-[#163A26]',
  CERTIFIED: 'border-[#1B3A29] bg-[#122119] text-[#F4F2EC]',
  REJECTED: 'border-[#C25949] bg-[#F5E4E1] text-[#C25949]',
};

const LEDGER_STATUS_OPTIONS = [
  { value: '', label: 'All Submissions', badge: 'ALL' },
  { value: 'ASSESSED', label: 'Ready for Pickup', badge: 'OPEN' },
  { value: 'ASSIGNED', label: 'Rider En Route', badge: 'ACTIVE' },
  { value: 'PICKED_UP', label: 'Picked Up', badge: 'QR' },
  { value: 'AT_RECYCLER', label: 'At Facility', badge: 'CPCB' },
  { value: 'CERTIFIED', label: 'Certified', badge: 'DONE' },
  { value: 'REJECTED', label: 'Rejected', badge: 'TRAP' },
];

function formatCategoryLabel(raw) {
  if (!raw) return 'Unknown';
  if (raw.toLowerCase() === 'non_ewaste') return 'Non E-Waste';
  return raw
    .split('_')
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1).toLowerCase())
    .join(' ');
}

function formatINR(value) {
  return `INR ${Number(value || 0).toLocaleString('en-IN', { maximumFractionDigits: 0 })}`;
}

const ACTIVITY_LABELS = {
  REJECTED: 'Submission Rejected',
  ASSESSED: 'Ready for Pickup',
  ASSIGNED: 'Rider Assigned',
  PICKED_UP: 'Picked Up',
  AT_RECYCLER: 'At Facility',
  CERTIFIED: 'Certified',
  ESCALATED: 'Pickup Escalated',
  EXPIRED: 'Pickup Window Expired',
};

function formatActivityLabel(raw) {
  if (!raw) return 'Campus Update';
  return ACTIVITY_LABELS[raw] || formatCategoryLabel(raw.toLowerCase());
}

function StudentHeroBand() {
  const [tilt, setTilt] = useState({ x: 0, y: 0 });
  const handleMove = (e) => {
    const r = e.currentTarget.getBoundingClientRect();
    setTilt({
      x: ((e.clientY - r.top) / r.height - 0.5) * -10,
      y: ((e.clientX - r.left) / r.width - 0.5) * 12,
    });
  };
  return (
    <>
      <section className="relative overflow-hidden rounded-md border border-[#1E3629] bg-[linear-gradient(118deg,#12291C_0%,#1E3B29_52%,#2D553F_100%)] text-[#F4F2EC]">
        <div className="grid items-center gap-8 px-6 pb-20 pt-10 sm:px-10 lg:grid-cols-12 lg:pb-24">
          <div
            className="tilt-scene velocity-tilt rise-in relative mx-auto w-full max-w-[360px] lg:col-span-5"
            onMouseMove={handleMove}
            onMouseLeave={() => setTilt({ x: 0, y: 0 })}
          >
            <div
              className="tilt-card relative"
              style={{ transform: `rotateX(${tilt.x}deg) rotateY(${tilt.y}deg)` }}
            >
              <div className="relative overflow-hidden rounded-md border border-[#2F5B44] bg-[#0F2018] px-6 pb-4 pt-6">
                <svg viewBox="0 0 320 300" className="w-full" role="img" aria-label="E-waste collection bin with laptop, phone and battery">
                  <g className="floaty">
                    <g transform="rotate(-13 105 92)">
                      <rect x="62" y="58" width="88" height="62" rx="4" fill="#122119" stroke="#F4F2EC" strokeWidth="2" />
                      <rect x="71" y="67" width="70" height="44" rx="2" fill="#63A375" />
                      <rect x="54" y="120" width="104" height="9" rx="2" fill="#F4F2EC" />
                    </g>
                  </g>
                  <g className="floaty" style={{ animationDelay: '0.7s' }}>
                    <g transform="rotate(11 222 96)">
                      <rect x="200" y="52" width="44" height="84" rx="5" fill="#122119" stroke="#F4F2EC" strokeWidth="2" />
                      <rect x="207" y="62" width="30" height="58" rx="2" fill="#C78A3B" />
                      <circle cx="222" cy="128" r="3" fill="#F4F2EC" />
                    </g>
                  </g>
                  <g className="floaty" style={{ animationDelay: '1.3s' }}>
                    <g transform="rotate(-6 262 132)">
                      <rect x="247" y="112" width="30" height="44" rx="3" fill="#EAE6DC" stroke="#122119" strokeWidth="2" />
                      <rect x="257" y="104" width="10" height="9" rx="1" fill="#122119" />
                      <path d="M253 126h10M253 134h18M253 142h12" stroke="#C25949" strokeWidth="3" strokeLinecap="square" />
                    </g>
                  </g>
                  <rect x="56" y="146" width="208" height="17" rx="3" fill="#163A26" stroke="#F4F2EC" strokeWidth="2" />
                  <path d="M74 163h172l-15 118q-2 14-16 14H105q-14 0-16-14L74 163z" fill="#3D8C5A" stroke="#0A1611" strokeWidth="2" />
                  <path d="M98 196h124M104 228h112M110 260h100" stroke="#2D553F" strokeWidth="3" strokeLinecap="square" />
                </svg>
                <BrandMark className="spin-slow absolute left-1/2 top-[68%] h-14 w-14 -translate-x-1/2 -translate-y-1/2 text-[#F4F2EC]" />
                <div className="scan-beam absolute left-0 right-0 h-0.5 bg-[#E5BD7E]" />
                <p className="tilt-layer flex items-center justify-between border-t border-[#1E3629] pt-3 font-mono text-[10px] uppercase tracking-widest text-[#9BB0A3]">
                  <span>Campus e-waste bin</span>
                  <span className="text-[#63A375]">Drop off point</span>
                </p>
              </div>
              <div className="tilt-layer-deep floaty absolute -right-3 top-6 hidden rounded-sm border border-[#2F5B44] bg-[#0A1611] px-3 py-2 sm:block" style={{ animationDelay: '0.4s' }}>
                <p className="font-mono text-[9px] uppercase tracking-widest text-[#8CA395]">Instant verdict</p>
                <p className="text-xs font-semibold text-[#F4F2EC]">Value · Action · Category</p>
              </div>
              <div className="tilt-layer floaty absolute -left-3 bottom-16 hidden items-center gap-2 rounded-sm border border-[#2F5B44] bg-[#0A1611] px-3 py-2 sm:flex" style={{ animationDelay: '1.1s' }}>
                <QrMatrixIcon className="h-5 w-5 text-[#E5BD7E]" />
                <div>
                  <p className="text-xs font-semibold text-[#F4F2EC]">QR + OTP pass</p>
                  <p className="font-mono text-[9px] uppercase tracking-widest text-[#8CA395]">For handover</p>
                </div>
              </div>
            </div>
          </div>

          <div className="lg:col-span-7">
            <p className="rise-in font-mono text-[11px] uppercase tracking-[0.22em] text-[#8FD0A4]" style={{ animationDelay: '0.08s' }}>
              Student portal · Drop, scan, hand over
            </p>
            <h2 className="mt-4 text-[42px] font-semibold uppercase leading-[0.98] tracking-tight sm:text-6xl">
              <span className="rise-in block" style={{ animationDelay: '0.16s' }}>Your old device,</span>
              <span className="rise-in block h-[1em] overflow-hidden text-[#E5BD7E]" style={{ animationDelay: '0.24s' }}>
                <span className="word-cycle block">
                  <span className="block h-[1em]">Recycled.</span>
                  <span className="block h-[1em]">Refurbished.</span>
                  <span className="block h-[1em]">Recovered.</span>
                  <span className="block h-[1em]">Recycled.</span>
                </span>
              </span>
            </h2>
            <p className="rise-in mt-5 max-w-xl text-sm leading-relaxed text-[#C4D3C9] sm:text-base" style={{ animationDelay: '0.32s' }}>
              Photograph the device, get an instant screening verdict with its recovery
              value, then hand it over at your block with a QR and OTP pass. Every step
              is sealed in a verifiable custody certificate.
            </p>
            <div className="rise-in mt-7 flex flex-wrap gap-3" style={{ animationDelay: '0.4s' }}>
              <a href="#student-upload" className="inline-flex items-center gap-2 rounded-sm bg-[#F4F2EC] px-5 py-3 text-sm font-semibold text-[#122119] transition-colors hover:bg-[#E5BD7E]">
                <CameraFrameIcon className="h-4 w-4" />
                Upload a device photo
              </a>
              <a href="#student-map" className="inline-flex items-center gap-2 rounded-sm border border-[#3E6B50] px-5 py-3 text-sm font-semibold text-[#F4F2EC] transition-colors hover:border-[#E5BD7E] hover:text-[#E5BD7E]">
                Track your pickup
                <ArrowRightIcon className="h-4 w-4" />
              </a>
            </div>
          </div>
        </div>
      </section>

      <div className="rise-in relative z-20 mx-3 -mt-12 grid rounded-md border border-linen bg-paper text-forest sm:grid-cols-3 sm:divide-x sm:divide-linen" style={{ animationDelay: '0.45s' }}>
        {[
          ['01', 'Photograph it', 'Any clear photo of the front of the device works.'],
          ['02', 'Instant verdict', 'Recovery value, condition and recommended action in seconds.'],
          ['03', 'Hand over', 'Share the QR code and 6-digit OTP with your volunteer.'],
        ].map(([num, title, desc]) => (
          <div key={num} className="px-6 py-5">
            <p className="font-mono text-xs font-semibold text-moss">{num}</p>
            <p className="mt-1.5 text-sm font-semibold uppercase tracking-wide">{title}</p>
            <p className="mt-1 text-xs leading-relaxed text-[#55665B]">{desc}</p>
          </div>
        ))}
      </div>
    </>
  );
}

// Liquid Heart component for watchlist
function LiquidHeart({ active, onToggle, ariaLabel }) {
  const [isActive, setIsActive] = useState(active);

  useEffect(() => {
    setIsActive(active);
  }, [active]);

  const handleClick = () => {
    const next = !isActive;
    setIsActive(next);
    onToggle?.(next);
  };

  const handleKeyDown = (e) => {
    if (e.key === ' ' || e.key === 'Enter') {
      e.preventDefault();
      handleClick();
    }
  };

  return (
    <button
      type="button"
      onClick={handleClick}
      onKeyDown={handleKeyDown}
      className="liquid-heart p-1"
      aria-label={ariaLabel}
      aria-pressed={isActive}
      style={{ width: '24px', height: '24px' }}
    >
      <svg viewBox="0 0 24 24" className="w-full h-full" aria-hidden="true">
        <defs>
          <clipPath id="liquidClip">
            <rect x="0" y="0" width="24" height="24" className="liquid-fill" />
          </clipPath>
        </defs>
        {/* Liquid fill wave */}
        <g clipPath="url(#liquidClip)">
          <path
            className="liquid-wave"
            d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z"
            fill="#3D8C5A"
            transformOrigin="center"
          />
        </g>
        {/* Heart outline */}
        <path
          className="heart-shape"
          d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z"
          fill="none"
          stroke={isActive ? '#3D8C5A' : '#9BB0A3'}
          strokeWidth="1.8"
        />
      </svg>
    </button>
  );
}

export default function StudentInspectWorkspace({
  locations,
  students,
  activeStudent,
  sessionUser,
  onSelectStudentEmail,
  onOpenAuthModal,
  onDeviceUpdated,
  syncVersion = 0,
}) {
  const [blockCode, setBlockCode] = useState('D1');
  const [notes, setNotes] = useState('');
  const [file, setFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState(null);
  const [dragging, setDragging] = useState(false);

  const [scanning, setScanning] = useState(false);
  const [scanProgress, setScanProgress] = useState(0);
  const [scanError, setScanError] = useState(null);
  const [inspectResult, setInspectResult] = useState(null);
  const abortCtrlRef = useRef(null);

  const [devices, setDevices] = useState([]);
  const [devicesLoading, setDevicesLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('');
  const [selectedDevice, setSelectedDevice] = useState(null);
  const [liveStatus, setLiveStatus] = useState(null);
  const [activity, setActivity] = useState([]);

  const [verifyData, setVerifyData] = useState(null);
  const [verifyLoading, setVerifyLoading] = useState(false);
  const [verifyOpen, setVerifyOpen] = useState(false);

  // Search Expand state
  const [searchExpanded, setSearchExpanded] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  // Watchlist state (localStorage)
  const [watchlist, setWatchlist] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem('ecycle_watchlist') || '[]');
    } catch {
      return [];
    }
  });

  useEffect(() => {
    localStorage.setItem('ecycle_watchlist', JSON.stringify(watchlist));
  }, [watchlist]);

  const toggleWatchlist = (deviceId) => {
    setWatchlist((prev) =>
      prev.includes(deviceId) ? prev.filter((id) => id !== deviceId) : [...prev, deviceId]
    );
  };

  const isWatchlisted = (deviceId) => watchlist.includes(deviceId);

  const loadFeed = async (statusVal = statusFilter) => {
    setDevicesLoading(true);
    try {
      const [devs, act] = await Promise.all([
        fetchDevices({ status: statusVal || undefined }),
        fetchActivity(8).catch(() => ({ events: [] })),
      ]);
      setDevices(devs);
      setActivity(act.events || []);
    } catch {
      // Handled smoothly in UI
    } finally {
      setDevicesLoading(false);
    }
  };

  useEffect(() => {
    loadFeed();
  }, [statusFilter, syncVersion]);

  // Keep Live Campus Activity and device feed auto-updating in background
  useEffect(() => {
    let cancelled = false;
    const pollActivity = async () => {
      try {
        const [devs, act] = await Promise.all([
          fetchDevices({ status: statusFilter || undefined }),
          fetchActivity(8).catch(() => null),
        ]);
        if (cancelled) return;
        if (Array.isArray(devs)) setDevices(devs);
        if (act?.events) setActivity(act.events);
      } catch {
        // Ignore transient poll errors
      }
    };
    const timer = setInterval(pollActivity, 4500);
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, [statusFilter]);

  // Keep the verdict pinned to the signed-in student's own latest submission.
  // Switching profile must never surface another student's device, QR, or OTP.
  useEffect(() => {
    if (!activeStudent?.id) return;
    if (selectedDevice && selectedDevice.student_id === activeStudent.id) return;
    const mine = devices.filter((d) => d.student_id === activeStudent.id);
    setSelectedDevice(mine[0] || null);
  }, [devices, activeStudent?.id, selectedDevice?.id]);

  useEffect(() => {
    if (!locations || locations.length === 0) return;
    if (!locations.some((loc) => loc.code === blockCode)) {
      setBlockCode(locations[0].code);
    }
  }, [locations]);

  useEffect(() => {
    if (!selectedDevice?.id || selectedDevice?.status === 'REJECTED') {
      setLiveStatus(null);
      return;
    }
    let cancelled = false;
    const poll = async () => {
      try {
        const res = await fetchLiveStatus(selectedDevice.id);
        if (!cancelled) setLiveStatus(res);
      } catch {
        if (!cancelled) setLiveStatus(null);
      }
    };
    poll();
    const timer = setInterval(poll, 4500);
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, [selectedDevice?.id, selectedDevice?.status]);

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
      if (abortCtrlRef.current) abortCtrlRef.current.abort();
    };
  }, [previewUrl]);

  const handleFilePick = (pickedFile) => {
    if (!pickedFile) return;
    if (!pickedFile.type.startsWith('image/')) {
      setScanError('Please choose a photo of the hardware item (image file).');
      return;
    }
    if (pickedFile.size > 10 * 1024 * 1024) {
      setScanError('That photo is larger than 10 MB. Please upload a smaller image.');
      return;
    }
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setFile(pickedFile);
    setPreviewUrl(URL.createObjectURL(pickedFile));
    setScanError(null);
    setInspectResult(null);
  };

  const handleSubmitInspect = async (e) => {
    e.preventDefault();
    if (sessionUser?.role !== 'student') {
      setScanError('Please log in as a student before submitting a device.');
      if (onOpenAuthModal) onOpenAuthModal();
      return;
    }
    if (!activeStudent?.email || activeStudent.email !== sessionUser.email) {
      setScanError('Select your own signed-in student profile before submitting.');
      return;
    }
    if (!file) {
      setScanError('Select or drop a clear photo of the hardware item first.');
      return;
    }

    const controller = new AbortController();
    abortCtrlRef.current = controller;

    setScanning(true);
    setScanProgress(0);
    setScanError(null);
    setInspectResult(null);

    // Simulate progress updates
    const progressInterval = setInterval(() => {
      setScanProgress((p) => Math.min(90, p + Math.random() * 15));
    }, 300);

    try {
      const res = await inspectDevicePhoto({
        studentEmail: activeStudent.email,
        blockCode,
        notes,
        file,
        signal: controller.signal,
      });
      clearInterval(progressInterval);
      setScanProgress(100);
      setInspectResult(res);
      if (res.device) {
        setSelectedDevice(res.device);
      }
      await loadFeed(statusFilter);
      if (onDeviceUpdated) onDeviceUpdated();
    } catch (err) {
      clearInterval(progressInterval);
      if (err.name === 'AbortError') {
        setScanError('Inspection cancelled. You can upload another photo anytime.');
      } else {
        setScanError(err.message || 'Inspection failed.');
      }
    } finally {
      abortCtrlRef.current = null;
      setTimeout(() => {
        setScanning(false);
        setScanProgress(0);
      }, 500);
    }
  };

  const handleCancelInspect = () => {
    if (abortCtrlRef.current) {
      abortCtrlRef.current.abort();
      abortCtrlRef.current = null;
    }
    setScanning(false);
    setScanProgress(0);
  };

  const handleOpenDevice = async (deviceId) => {
    try {
      const full = await fetchDevice(deviceId);
      setSelectedDevice(full);
    } catch {
      // Fallback already populated
    }
  };

  const handleOpenVerify = async (deviceId) => {
    setVerifyOpen(true);
    setVerifyLoading(true);
    setVerifyData(null);
    try {
      const data = await fetchVerifyChain(deviceId);
      setVerifyData(data);
    } catch (err) {
      setVerifyData({ error: err.message || 'Verification failed' });
    } finally {
      setVerifyLoading(false);
    }
  };

  const studentOptions = (students.length > 0
    ? students
    : sessionUser?.role === 'student'
    ? [sessionUser]
    : []
  ).map((s) => ({
    value: s.email,
    label: s.name,
    meta: s.email,
    badge: s.name
      .split(/\s+/)
      .map((p) => p[0])
      .join('')
      .slice(0, 2)
      .toUpperCase(),
  }));

  const blockOptions = (locations.length > 0
    ? locations
    : [{ code: 'D1', name: 'D1 Block', zone: 'West Campus' }]
  ).map((loc) => ({
    value: loc.code,
    label: loc.name,
    meta: loc.zone || 'Campus Sector',
    badge: loc.code,
  }));

  const activeDevice = inspectResult?.device || selectedDevice;
  const myDevices = activeStudent?.id
    ? devices.filter((d) => d.student_id === activeStudent.id)
    : devices;
  const filteredDevices = searchQuery
    ? myDevices.filter(
        (d) =>
          d.id.toString().includes(searchQuery) ||
          formatCategoryLabel(d.category).toLowerCase().includes(searchQuery.toLowerCase()) ||
          (d.target_recycler_name || '').toLowerCase().includes(searchQuery.toLowerCase())
      )
    : myDevices;
  const isRejected = activeDevice?.status === 'REJECTED';
  const badgeClass =
    STATUS_BADGE[activeDevice?.status] || 'border-linen bg-paper text-forest';

  return (
    <div className="relative overflow-hidden bg-[#F4F2EC] text-forest">
      {/* Subtle animated architectural contour background */}
      <svg
        aria-hidden="true"
        viewBox="0 0 1440 420"
        preserveAspectRatio="none"
        className="pointer-events-none absolute left-0 right-0 top-0 h-80 w-full opacity-40"
      >
        <g className="contour-drift-slow">
          <path
            d="M-60 150 C 310 70, 680 220, 1080 120 C 1280 70, 1410 110, 1520 90"
            fill="none"
            stroke="#D6CEBC"
            strokeWidth="1.2"
          />
          <path
            d="M-60 240 C 340 175, 760 285, 1140 190 C 1320 145, 1430 185, 1520 165"
            fill="none"
            stroke="#DFD8C8"
            strokeWidth="1.2"
          />
        </g>
      </svg>

      <div className="relative mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <StudentHeroBand />

        {/* Student Page Title & Active Account Banner */}
        <div className="mb-8 mt-10 flex flex-col justify-between gap-4 border-b border-linen pb-6 md:flex-row md:items-end">
          <div>
            <p className="font-mono text-xs uppercase tracking-widest text-moss">
              Student Recovery Portal
            </p>
            <h1 className="mt-2 text-3xl font-semibold tracking-tight text-forest sm:text-4xl">
              Submit electronics &amp; track your campus pickup.
            </h1>
          </div>

          <div className="flex items-center gap-3">
            <div className="rounded-sm border border-linen bg-paper px-3.5 py-2 text-xs">
              <span className="block font-mono text-[10px] uppercase text-[#55665B]">
                {sessionUser?.role === 'student' ? 'Signed in as' : 'Not signed in'}
              </span>
              <span className="font-semibold text-forest">
                {sessionUser?.role === 'student'
                  ? `${sessionUser.name} (${sessionUser.email})`
                  : 'Log in as a student to submit devices'}
              </span>
            </div>
            <button
              type="button"
              onClick={onOpenAuthModal}
              className="rounded-sm border border-forest bg-forest px-3.5 py-2.5 text-xs font-semibold text-[#F4F2EC] hover:bg-[#1E3529]"
            >
              {sessionUser?.role === 'student' ? 'Switch Account' : 'Log In'}
            </button>
          </div>
        </div>

        {/* Submission Form + Instant Inspection Verdict */}
        <div className="grid gap-8 lg:grid-cols-12">
          <form
            id="student-upload"
            onSubmit={handleSubmitInspect}
            className="scroll-mt-24 rounded-md border border-linen bg-paper p-6 lg:col-span-5"
          >
            <div className="flex items-center justify-between border-b border-linen pb-4">
              <div className="flex items-center gap-2">
                <CameraFrameIcon className="h-4 w-4 text-moss" />
                <h2 className="text-sm font-semibold uppercase tracking-wider text-forest">
                  Upload &amp; Screening
                </h2>
              </div>
              <span className="font-mono text-[11px] text-moss">
                Instant Assessment
              </span>
            </div>

            <div className="mt-5 space-y-4">
              <CustomSelect
                label="Student Profile"
                value={activeStudent?.email || studentOptions[0]?.value}
                options={studentOptions}
                onChange={onSelectStudentEmail}
                footerAction={{
                  label: '+ Sign in or register student email',
                  onClick: onOpenAuthModal,
                }}
              />

              <CustomSelect
                label="Drop-Off Hostel or Academic Block"
                value={blockCode}
                options={blockOptions}
                onChange={setBlockCode}
              />

              <div>
                <label
                  htmlFor="notes-input"
                  className="block font-mono text-[11px] uppercase tracking-wider text-[#4B5B51]"
                >
                  Condition Notes (Optional)
                </label>
                <input
                  id="notes-input"
                  type="text"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="e.g. Powers on, cracked bezel, charger included"
                  className="mt-1.5 w-full rounded-sm border border-linen bg-[#F4F2EC] px-3.5 py-2.5 text-sm text-forest placeholder:text-[#86948B] focus:border-forest focus:outline-none"
                />
              </div>

              <div>
                <span className="block font-mono text-[11px] uppercase tracking-wider text-[#4B5B51]">
                  Hardware Photograph (PNG / JPG / WEBP, max 10 MB)
                </span>
                <label
                  onDragOver={(e) => {
                    e.preventDefault();
                    setDragging(true);
                  }}
                  onDragLeave={() => setDragging(false)}
                  onDrop={(e) => {
                    e.preventDefault();
                    setDragging(false);
                    handleFilePick(e.dataTransfer.files?.[0]);
                  }}
                  className={`relative mt-1.5 flex min-h-[200px] cursor-pointer flex-col items-center justify-center overflow-hidden rounded-sm border border-dashed p-4 text-center transition-colors ${
                    dragging ? 'border-moss bg-[#E3EFE7]' : 'border-[#B6C0B8] bg-[#F4F2EC] hover:border-forest'
                  }`}
                >
                  <input
                    type="file"
                    accept="image/*"
                    className="sr-only"
                    onChange={(e) => handleFilePick(e.target.files?.[0])}
                  />

                  {previewUrl ? (
                    <div className="relative flex h-44 w-full items-center justify-center overflow-hidden rounded-sm bg-[#0A1611]">
                      <img
                        src={previewUrl}
                        alt="Hardware preview"
                        className="max-h-full max-w-full object-contain"
                      />
                      {scanning && (
                        <>
                          <div className="absolute inset-0 bg-[#0A1611]/50" />
                          <div className="scan-beam absolute left-0 right-0 h-0.5 bg-[#63A375]" />
                          <span className="absolute bottom-2 left-2 rounded-sm bg-[#0A1611] px-2.5 py-1 font-mono text-[11px] text-[#63A375]">
                            Verifying Hardware &amp; Condition...
                          </span>
                        </>
                      )}
                    </div>
                  ) : (
                    <div className="space-y-2 py-5">
                      <CameraFrameIcon className="mx-auto h-7 w-7 text-[#55665B]" />
                      <p className="text-sm font-medium text-forest">
                        Drop hardware photo here or click to browse
                      </p>
                      <p className="text-xs text-[#64756B]">
                        Avoid screenshots, 3D renders, or swollen batteries
                      </p>
                    </div>
                  )}
                </label>
                {file && (
                  <p className="mt-1.5 font-mono text-[11px] text-[#4B5B51]">
                    Selected: {file.name} ({Math.round(file.size / 1024)} KB)
                  </p>
                )}
              </div>

              {scanError && (
                <div className="rounded-sm border border-terracotta bg-[#F5E4E1] p-3 text-xs font-medium text-[#7D2B1F]">
                  {scanError}
                </div>
              )}

              {/* Button to Progress - Morph submit button into progress track */}
              {!scanning ? (
                <button
                  type="submit"
                  className="w-full rounded-sm bg-forest px-4 py-3 text-sm font-semibold text-[#F4F2EC] transition-colors hover:bg-[#1E3529]"
                >
                  Submit for Inspection
                </button>
              ) : (
                <div className="btn-progress-track w-full rounded-sm bg-forest px-4 py-3">
                  <div className="btn-progress-bar">
                    <div className="btn-progress-fill" />
                  </div>
                  <span className="font-mono text-xs text-[#F4F2EC]">{Math.round(scanProgress)}%</span>
                  <button
                    type="button"
                    onClick={handleCancelInspect}
                    className="btn-cancel-pill enter rounded-sm border border-[#C25949] bg-[#C25949] px-3 py-1.5 text-xs font-semibold text-[#F4F2EC] transition-colors hover:bg-[#A84A3B]"
                  >
                    Cancel
                  </button>
                </div>
              )}
            </div>
          </form>

          {/* Right Panel: Assessment Verdict + QR/OTP Handover Pass */}
          <div className="rounded-md border border-linen bg-[#EAE6DC] p-6 lg:col-span-7">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-linen pb-4">
              <div className="flex items-center gap-2">
                <QrMatrixIcon className="h-4 w-4 text-moss" />
                <h2 className="text-sm font-semibold uppercase tracking-wider text-forest">
                  Assessment Verdict &amp; Handover Pass
                </h2>
              </div>
              {activeDevice && (
                <span
                  className={`rounded-sm border px-2.5 py-0.5 font-mono text-[11px] font-semibold ${badgeClass}`}
                >
                  #{activeDevice.id} · {activeDevice.status}
                </span>
              )}
            </div>

            {scanning ? (
              <div className="mt-6 space-y-4">
                <div className="grid grid-cols-3 gap-3">
                  <div className="skeleton-handoff h-20 rounded-sm bg-linen loaded" />
                  <div className="skeleton-handoff h-20 rounded-sm bg-linen loaded" />
                  <div className="skeleton-handoff h-20 rounded-sm bg-linen loaded" />
                </div>
                <div className="skeleton-handoff h-28 rounded-sm bg-linen loaded" />
                <div className="skeleton-handoff h-36 rounded-sm bg-linen loaded" />
              </div>
            ) : !activeDevice ? (
              <div className="flex min-h-[340px] flex-col items-center justify-center text-center">
                <p className="text-base font-medium text-forest">
                  No submission selected
                </p>
                <p className="mt-1 max-w-sm text-xs text-[#55665B]">
                  Upload a device photo on the left or select any record from your campus ledger below.
                </p>
              </div>
            ) : (
              <div className="mt-5 space-y-5">
                {isRejected && (
                  <div className="rounded-sm border border-terracotta bg-[#F5E4E1] p-4 text-[#7D2B1F]">
                    <p className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[#C25949]">
                      Submission Rejected
                    </p>
                    <p className="mt-1 text-sm">
                      {inspectResult?.reason ||
                        activeDevice.ai_details?.pass2?.verification_reason ||
                        activeDevice.ai_details?.pass1?.rejection_reason ||
                        'Rejected during automated safety screening.'}
                    </p>
                  </div>
                )}

                <div className="grid gap-3 sm:grid-cols-3">
                  <div className="rounded-sm border border-linen bg-[#F4F2EC] p-4">
                    <p className="font-mono text-[11px] uppercase tracking-wider text-[#55665B]">
                      Est. Recovery Value
                    </p>
                    <p className="mt-1.5 font-mono text-2xl font-semibold text-forest">
                      {formatINR(activeDevice.estimated_value_inr)}
                    </p>
                  </div>

                  <div className="rounded-sm border border-linen bg-[#F4F2EC] p-4">
                    <p className="font-mono text-[11px] uppercase tracking-wider text-[#55665B]">
                      Recommended Action
                    </p>
                    <p
                      className={`mt-1.5 text-xl font-semibold capitalize ${
                        isRejected ? 'text-[#C25949]' : 'text-moss'
                      }`}
                    >
                      {isRejected ? 'Rejected' : activeDevice.recommended_action}
                    </p>
                  </div>

                  <div className="rounded-sm border border-linen bg-[#F4F2EC] p-4">
                    <p className="font-mono text-[11px] uppercase tracking-wider text-[#55665B]">
                      Classification
                    </p>
                    <p className="mt-1.5 text-sm font-semibold text-forest">
                      {formatCategoryLabel(activeDevice.category)} ({formatCategoryLabel(activeDevice.condition_grade)})
                    </p>
                    <p className="mt-0.5 font-mono text-[11px] text-[#55665B]">
                      {inspectResult?.confidence
                        ? `${Math.round(inspectResult.confidence * 100)}% verified`
                        : activeDevice.ai_details?.pass2?.confidence
                        ? `${Math.round(activeDevice.ai_details.pass2.confidence * 100)}% verified`
                        : 'Manual triage'}
                    </p>
                  </div>
                </div>

                {!isRejected && liveStatus && (
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-sm border border-[#2C4A3A] bg-[#0F2018] px-4 py-3 text-[#F4F2EC]">
                    <div className="flex items-center gap-2.5">
                      <ClockRingIcon className="h-4 w-4 text-[#63A375]" />
                      <div>
                        <p className="text-xs font-medium">
                          {liveStatus.volunteer_name
                            ? `Volunteer En Route: ${liveStatus.volunteer_name}`
                            : 'Ready in Campus Pickup Queue'}
                        </p>
                        <p className="font-mono text-[11px] text-[#9BB0A3]">
                          Pickup Point: {activeDevice.block_name}
                        </p>
                      </div>
                    </div>
                    <div className="font-mono text-sm font-semibold text-[#63A375]">
                      {liveStatus.sla_seconds_remaining != null
                        ? `${liveStatus.sla_seconds_remaining}s Window Left`
                        : 'Pending Rider Claim'}
                    </div>
                  </div>
                )}

                <div className="grid gap-4 sm:grid-cols-12">
                  <div className="rounded-sm border border-linen bg-[#F4F2EC] p-4 sm:col-span-7">
                    <dl className="space-y-2.5 text-xs">
                      <div className="flex justify-between gap-2 border-b border-linen pb-2">
                        <dt className="font-mono uppercase text-[#55665B]">Pickup Block</dt>
                        <dd className="font-medium text-forest">
                          {activeDevice.block_code} ({activeDevice.block_name})
                        </dd>
                      </div>
                      <div className="flex justify-between gap-2 border-b border-linen pb-2">
                        <dt className="font-mono uppercase text-[#55665B]">CPCB Recycler</dt>
                        <dd className="text-right font-medium text-forest">
                          {isRejected ? 'Not Applicable' : activeDevice.target_recycler_name || 'Awaiting Route'}
                        </dd>
                      </div>
                      <div className="flex justify-between gap-2 border-b border-linen pb-2">
                        <dt className="font-mono uppercase text-[#55665B]">Assigned Rider</dt>
                        <dd className="font-medium text-forest">
                          {activeDevice.assigned_volunteer_name || 'Waiting Claim'}
                        </dd>
                      </div>
                      <div className="flex justify-between gap-2">
                        <dt className="font-mono uppercase text-[#55665B]">Photo Signature</dt>
                        <dd className="font-mono text-[#4B5B51]">
                          {activeDevice.ai_details?.image_phash || 'Not uploaded'}
                        </dd>
                      </div>
                    </dl>

                    {activeDevice.ai_details?.pass1?.visible_defects?.length > 0 && (
                      <div className="mt-4 border-t border-linen pt-3">
                        <p className="font-mono text-[10px] uppercase tracking-wider text-[#55665B]">
                          Observed Hardware Condition
                        </p>
                        <div className="mt-2 flex flex-wrap gap-1.5">
                          {activeDevice.ai_details.pass1.visible_defects.map((defect) => (
                            <span
                              key={defect}
                              className="rounded-sm border border-linen bg-paper px-2 py-0.5 text-[11px] text-forest"
                            >
                              {defect}
                            </span>
                          ))}
                        </div>
                      </div>
                    )}

                    <div className="mt-4 flex flex-wrap gap-2 border-t border-linen pt-3">
                      <button
                        type="button"
                        onClick={() => handleOpenVerify(activeDevice.id)}
                        className="inline-flex items-center gap-1.5 rounded-sm border border-forest bg-forest px-3 py-1.5 text-xs font-semibold text-[#F4F2EC] hover:bg-[#1E3529]"
                      >
                        <ShieldLedgerIcon className="h-3.5 w-3.5" />
                        <span>View Custody Certificate</span>
                      </button>
                    </div>
                  </div>

                  <div className="flex flex-col items-center justify-center rounded-sm border border-linen bg-[#F4F2EC] p-4 text-center sm:col-span-5">
                    {isRejected || !activeDevice.pickup_otp ? (
                      <div className="py-8">
                        <p className="font-mono text-xs font-semibold uppercase text-[#C25949]">
                          No Handover Pass Issued
                        </p>
                        <p className="mt-1 text-[11px] text-[#55665B]">
                          Item did not qualify for collection
                        </p>
                      </div>
                    ) : (
                      <>
                        <div className="rounded-sm border border-linen bg-[#EAE6DC] p-2">
                          <img
                            src={getQrImageUrl(activeDevice.id)}
                            alt={`Pickup QR for item ${activeDevice.id}`}
                            className="h-32 w-32 object-contain"
                          />
                        </div>
                        <p className="mt-3 font-mono text-[10px] uppercase tracking-widest text-[#55665B]">
                          Share OTP at Pickup
                        </p>
                        <p className="mt-1 font-mono text-2xl font-semibold tracking-[0.22em] text-forest">
                          {activeDevice.pickup_otp}
                        </p>
                      </>
                    )}
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Submissions Ledger + Live Activity */}
        <div className="mt-12 grid gap-8 lg:grid-cols-12">
          <div className="rounded-md border border-linen bg-paper p-6 lg:col-span-8">
            <div className="relative z-20 flex flex-wrap items-center justify-between gap-3 border-b border-linen pb-4">
              <div>
                <h3 className="text-base font-semibold text-forest">
                  My Recovery Submissions
                </h3>
                <p className="text-xs text-[#55665B]">
                  Your items only. Select any row to open its pickup QR code, OTP, and verification trail.
                </p>
              </div>

              <div className="flex items-center gap-2">
                <div className="w-48">
                  <CustomSelect
                    compact
                    value={statusFilter}
                    options={LEDGER_STATUS_OPTIONS}
                    onChange={setStatusFilter}
                  />
                </div>

                <button
                  type="button"
                  onClick={() => loadFeed(statusFilter)}
                  className="inline-flex items-center gap-1 rounded-sm border border-linen bg-[#F4F2EC] px-2.5 py-1.5 text-xs font-medium text-forest hover:border-forest"
                >
                  <RefreshIcon className="h-3.5 w-3.5" />
                  <span>Refresh</span>
                </button>
              </div>
            </div>

            {/* Search Expand - Search Submissions bar */}
            <div className="mt-4">
              <div
                className={`search-expand relative inline-flex items-center ${searchExpanded || searchQuery ? 'expanded' : ''}`}
                onClick={() => setSearchExpanded(true)}
              >
                <input
                  type="text"
                  placeholder="Search submissions..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  onFocus={() => setSearchExpanded(true)}
                  onBlur={(e) => {
                    if (!e.currentTarget.value) setSearchExpanded(false);
                  }}
                  className="w-full pl-9 pr-3 py-2 text-xs text-forest bg-[#F4F2EC] border border-linen rounded-sm focus:border-forest focus:outline-none placeholder:text-[#86948B]"
                />
                <QrMatrixIcon className="absolute left-2.5 h-3.5 w-3.5 text-[#55665B]" />
              </div>
            </div>

            {devicesLoading ? (
              <div className="mt-4 space-y-2.5">
                <div className="skeleton-handoff h-11 rounded-sm bg-linen loaded" />
                <div className="skeleton-handoff h-11 rounded-sm bg-linen loaded" />
                <div className="skeleton-handoff h-11 rounded-sm bg-linen loaded" />
              </div>
            ) : filteredDevices.length === 0 ? (
              <p className="py-10 text-center text-xs text-[#55665B]">
                {statusFilter
                  ? 'No items of yours match this status filter.'
                  : searchQuery
                  ? `No results for "${searchQuery}".`
                  : 'No submissions yet. Upload a hardware photo above to start your first pickup.'}
              </p>
            ) : (
              <div className="mt-4 overflow-x-auto">
                <table className="w-full border-collapse text-left text-xs">
                  <thead>
                    <tr className="border-b border-linen font-mono text-[10px] uppercase tracking-wider text-[#55665B]">
                      <th className="py-2.5 pr-3">ID</th>
                      <th className="py-2.5 pr-3">Hardware</th>
                      <th className="py-2.5 pr-3">Block</th>
                      <th className="py-2.5 pr-3">Recycler</th>
                      <th className="py-2.5 pr-3">Status</th>
                      <th className="py-2.5 pr-3">Watch</th>
                      <th className="py-2.5 text-right">Certificate</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-linen">
                    {filteredDevices.slice(0, 8).map((dev) => {
                      const selected = activeDevice?.id === dev.id;
                      return (
                        <tr
                          key={dev.id}
                          onClick={() => handleOpenDevice(dev.id)}
                          className={`cursor-pointer transition-colors ${
                            selected ? 'bg-[#F4F2EC]' : 'hover:bg-[#EFECE3]'
                          }`}
                        >
                          <td className="py-3 pr-3 font-mono font-semibold text-forest">
                            #{dev.id}
                          </td>
                          <td className="py-3 pr-3 text-forest">
                            {formatCategoryLabel(dev.category)} · {formatCategoryLabel(dev.condition_grade)}
                          </td>
                          <td className="py-3 pr-3 font-mono text-[#4B5B51]">
                            {dev.block_code}
                          </td>
                          <td className="py-3 pr-3 text-[#4B5B51]">
                            {dev.target_recycler_name || 'Unmatched'}
                          </td>
                          <td className="py-3 pr-3">
                            <span
                              className={`inline-block rounded-sm border px-2 py-0.5 font-mono text-[10px] font-semibold ${
                                STATUS_BADGE[dev.status] || 'border-linen text-forest'
                              }`}
                            >
                              {dev.status}
                            </span>
                          </td>
                          <td className="py-3 pr-3 text-center">
                            <LiquidHeart
                              active={isWatchlisted(dev.id)}
                              onToggle={() => toggleWatchlist(dev.id)}
                              ariaLabel={isWatchlisted(dev.id) ? 'Remove from watchlist' : 'Add to watchlist'}
                            />
                          </td>
                          <td className="py-3 text-right">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleOpenVerify(dev.id);
                              }}
                              className="rounded-sm border border-linen bg-[#F4F2EC] px-2 py-1 font-mono text-[10px] text-forest hover:border-forest"
                            >
                              Audit
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          <div className="rounded-md border border-[#1E3629] bg-[#0A1611] p-6 text-[#F4F2EC] lg:col-span-4">
            <div className="flex items-center justify-between border-b border-[#1D3528] pb-4">
              <div>
                <h3 className="text-sm font-semibold uppercase tracking-wider">
                  Live Campus Activity
                </h3>
                <p className="font-mono text-[11px] text-[#8CA395]">
                  Real-time collection updates
                </p>
              </div>
              <span className="rounded-sm border border-[#2F5B44] bg-[#142D20] px-2 py-0.5 font-mono text-[10px] text-[#63A375]">
                ACTIVE
              </span>
            </div>

            {devicesLoading ? (
              <div className="mt-4 space-y-2.5">
                <div className="skeleton-handoff h-14 rounded-sm bg-[#152B20] loaded" />
                <div className="skeleton-handoff h-14 rounded-sm bg-[#152B20] loaded" />
              </div>
            ) : activity.length === 0 ? (
              <p className="py-10 text-center text-xs text-[#8CA395]">
                No recent campus events yet.
              </p>
            ) : (
              <ul className="mt-4 space-y-2.5">
                {activity.slice(0, 6).map((ev, i) => (
                  <li
                    key={`${ev.timestamp}-${i}`}
                    className="rounded-sm border border-[#1E3629] bg-[#0F2018] p-3"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={`font-mono text-[10px] font-semibold uppercase tracking-wider ${
                          ev.event_type.includes('REJECT') || ev.event_type.includes('EXPIRED')
                            ? 'text-[#E6ACA2]'
                            : 'text-[#63A375]'
                        }`}
                      >
                        {formatActivityLabel(ev.event_type)}
                      </span>
                      <span className="font-mono text-[10px] text-[#849A8E]">
                        #{ev.device_id}
                      </span>
                    </div>
                    <p className="mt-1 text-xs leading-snug text-[#D6DFD9]">
                      {ev.message}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>

        {/* Live Student Tracking Map inside Student Portal */}
        <div id="student-map" className="mt-12 scroll-mt-24">
          <CampusTelemetryMap
            locations={locations}
            roleMode="student"
            pendingDevices={devices}
            focusBlockCode={activeDevice?.block_code || blockCode}
          />
        </div>
      </div>

      {/* Certificate Verification Modal */}
      {verifyOpen && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0A1611]/75 p-4"
        >
          <div className="origin-menu max-h-[85vh] w-full max-w-2xl overflow-y-auto rounded-md border border-linen bg-[#F4F2EC] p-6 text-forest">
            <div className="flex items-center justify-between border-b border-linen pb-4">
              <div className="flex items-center gap-2">
                <ShieldLedgerIcon className="h-5 w-5 text-moss" />
                <h3 className="text-lg font-semibold">
                  Tamper-Evident Custody Certificate
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setVerifyOpen(false)}
                className="rounded-sm border border-linen p-1.5 text-forest hover:bg-paper"
                aria-label="Close modal"
              >
                <CloseIcon className="h-4 w-4" />
              </button>
            </div>

            {verifyLoading ? (
              <div className="mt-5 space-y-3">
                <div className="skeleton-handoff h-16 rounded-sm bg-linen loaded" />
                <div className="skeleton-handoff h-24 rounded-sm bg-linen loaded" />
                <div className="skeleton-handoff h-24 rounded-sm bg-linen loaded" />
              </div>
            ) : verifyData?.error ? (
              <p className="mt-4 rounded-sm border border-terracotta bg-[#F5E4E1] p-3 text-xs text-[#7D2B1F]">
                {verifyData.error}
              </p>
            ) : verifyData ? (
              <div className="mt-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-sm border border-[#2F5B44] bg-[#0F2018] p-4 text-[#F4F2EC]">
                  <div>
                    <p className="font-mono text-[11px] uppercase tracking-wider text-[#9BB0A3]">
                      Item #{verifyData.device_id} · {formatCategoryLabel(verifyData.category)}
                    </p>
                    <p className="mt-1 text-base font-semibold">
                      Audit Status: {verifyData.integrity_status}
                    </p>
                  </div>
                  <span className="rounded-sm border border-[#63A375] px-2.5 py-1 font-mono text-xs text-[#63A375]">
                    {verifyData.total_events} Verified Links
                  </span>
                </div>

                <div className="space-y-2.5">
                  {verifyData.events?.map((ev) => (
                    <div key={ev.id} className="rounded-sm border border-linen bg-paper p-3 text-xs">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono font-semibold text-forest">
                          {ev.from_status || 'GENESIS'} -&gt; {ev.to_status}
                        </span>
                        <span className="font-mono text-[11px] text-moss">
                          {ev.valid ? 'SEAL INTACT' : 'MISMATCH'}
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
            ) : null}
          </div>
        </div>
      )}
    </div>
  );
}