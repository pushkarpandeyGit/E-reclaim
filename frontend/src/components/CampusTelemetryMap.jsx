import L from 'leaflet';
import { useEffect, useRef, useState } from 'react';
import {
  fetchRecyclers,
  fetchRoutingMatch,
  fetchVolunteers,
} from '../api';
import CustomSelect from './CustomSelect';
import {
  FactoryNodeIcon,
  UserRiderIcon,
} from './Icons';

const CATEGORY_OPTIONS = [
  { value: 'phone', label: 'Phone', badge: 'PHN' },
  { value: 'laptop', label: 'Laptop', badge: 'LPT' },
  { value: 'charger', label: 'Charger', badge: 'CHG' },
  { value: 'battery', label: 'Battery', badge: 'BAT' },
  { value: 'audio', label: 'Audio', badge: 'AUD' },
  { value: 'lab_gear', label: 'Lab Gear', badge: 'LAB' },
];

function RadialGauge({ value, total, label, accent = '#63A375' }) {
  const safeTotal = total > 0 ? total : 1;
  const pct = Math.min(1, Math.max(0, value / safeTotal));
  const r = 24;
  const circ = 2 * Math.PI * r;
  const dashOffset = circ * (1 - pct);

  return (
    <div className="flex items-center gap-3.5 rounded-sm border border-[#1E3629] bg-[#0F2018] p-3.5">
      <svg viewBox="0 0 64 64" className="h-14 w-14 shrink-0">
        <circle
          cx="32"
          cy="32"
          r={r}
          fill="none"
          stroke="#1B3327"
          strokeWidth="5"
        />
        <circle
          cx="32"
          cy="32"
          r={r}
          fill="none"
          stroke={accent}
          strokeWidth="5"
          strokeDasharray={circ}
          strokeDashoffset={dashOffset}
          strokeLinecap="butt"
          transform="rotate(-90 32 32)"
        />
      </svg>
      <div>
        <p className="font-mono text-[10px] uppercase tracking-wider text-[#8CA395]">
          {label}
        </p>
        <p className="mt-0.5 font-mono text-xl font-semibold text-[#F4F2EC]">
          {value} <span className="text-xs font-normal text-[#8CA395]">/ {total}</span>
        </p>
      </div>
    </div>
  );
}

function ViewPillTrack({ tabs, activeId, onSelect, className = '' }) {
  const trackRef = useRef(null);
  const indicatorRef = useRef(null);
  const [indicatorStyle, setIndicatorStyle] = useState({ transform: 'translateX(0)', width: 0 });

  const updateIndicator = () => {
    if (!trackRef.current || !indicatorRef.current) return;
    const activeBtn = trackRef.current.querySelector('[data-active="true"]');
    if (!activeBtn) return;
    const trackRect = trackRef.current.getBoundingClientRect();
    const btnRect = activeBtn.getBoundingClientRect();
    setIndicatorStyle({
      transform: `translateX(${btnRect.left - trackRect.left}px)`,
      width: `${btnRect.width}px`,
    });
  };

  useEffect(() => {
    updateIndicator();
    window.addEventListener('resize', updateIndicator);
    return () => window.removeEventListener('resize', updateIndicator);
  }, [activeId]);

  return (
    <div className={`tap-pill-track relative inline-flex ${className}`} ref={trackRef}>
      <div
        className="tap-pill-indicator"
        ref={indicatorRef}
        style={indicatorStyle}
        aria-hidden="true"
      />
      {tabs.map((tab) => (
        <button
          key={tab.id}
          type="button"
          onClick={() => onSelect(tab.id)}
          data-active={activeId === tab.id}
          className={`relative z-10 rounded-sm px-3 py-1.5 text-xs font-medium transition-colors ${
            activeId === tab.id
              ? 'bg-[#3D8C5A] text-[#F4F2EC]'
              : 'text-[#9BB0A3] hover:text-[#F4F2EC]'
          }`}
        >
          {tab.label}
        </button>
      ))}
    </div>
  );
}

export default function CampusTelemetryMap({
  locations,
  roleMode = 'student', // 'student' | 'volunteer'
  focusBlockCode,
  pendingDevices = [],
  activeVolunteerEmail,
}) {
  const [selectedBlock, setSelectedBlock] = useState(focusBlockCode || 'D1');
  const [selectedCategory, setSelectedCategory] = useState('phone');
  const [viewMode, setViewMode] = useState('campus'); // 'campus' | 'corridor'

  const [volunteers, setVolunteers] = useState([]);
  const [recyclers, setRecyclers] = useState([]);
  const [matchResult, setMatchResult] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [inspectedNode, setInspectedNode] = useState(null);

  const mapContainerRef = useRef(null);
  const mapInstanceRef = useRef(null);
  const layerGroupRef = useRef(null);

  // Toggle Squash state for view mode switcher
  const [squashTrigger, setSquashTrigger] = useState(0);

  useEffect(() => {
    if (focusBlockCode) {
      setSelectedBlock(focusBlockCode);
    }
  }, [focusBlockCode]);

  useEffect(() => {
    if (!locations || locations.length === 0) return;
    if (!locations.some((l) => l.code === selectedBlock)) {
      setSelectedBlock(locations[0].code);
    }
  }, [locations]);

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      setLoading(true);
      setError(null);
      try {
        const [volRes, recRes, matchRes] = await Promise.all([
          fetchVolunteers(selectedBlock),
          fetchRecyclers({ blockCode: selectedBlock, category: selectedCategory, maxKm: 25 }),
          fetchRoutingMatch({ blockCode: selectedBlock, category: selectedCategory, maxKm: 25 }),
        ]);
        if (cancelled) return;
        setVolunteers(volRes.volunteers || []);
        setRecyclers(recRes.recyclers || []);
        setMatchResult(matchRes);
      } catch (err) {
        if (!cancelled) setError(err.message || 'Could not load spatial dispatch data.');
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    load();
    return () => {
      cancelled = true;
    };
  }, [selectedBlock, selectedCategory]);

  // Initialize Leaflet map once with watermark-free OpenStreetMap tiles
  useEffect(() => {
    if (!mapContainerRef.current || mapInstanceRef.current) return;

    const map = L.map(mapContainerRef.current, {
      center: [12.9262, 80.1495],
      zoom: 16,
      zoomControl: true,
      scrollWheelZoom: true,
    });

    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 19,
    }).addTo(map);

    layerGroupRef.current = L.layerGroup().addTo(map);
    mapInstanceRef.current = map;

    return () => {
      map.remove();
      mapInstanceRef.current = null;
      layerGroupRef.current = null;
    };
  }, []);

  const matchedVol = matchResult?.matched_volunteer;
  const matchedRec = matchResult?.matched_recycler;
  const activeBlockObj = (locations || []).find((l) => l.code === selectedBlock);

  // Sync markers, pickup block counts, routes, and viewport bounds
  useEffect(() => {
    const map = mapInstanceRef.current;
    const group = layerGroupRef.current;
    if (!map || !group || loading) return;

    group.clearLayers();
    const bounds = [];

    // Count awaiting pickups per block (used especially in Volunteer mode)
    const blockWaitingCount = {};
    pendingDevices.forEach((d) => {
      if (d.status === 'ASSESSED' || d.status === 'ASSIGNED') {
        blockWaitingCount[d.block_code] = (blockWaitingCount[d.block_code] || 0) + 1;
      }
    });

    // 1. Campus Block markers
    (locations || []).forEach((loc) => {
      if (typeof loc.lat !== 'number' || typeof loc.lng !== 'number') return;
      const isSelected = loc.code === selectedBlock;
      const waiting = blockWaitingCount[loc.code] || 0;
      if (viewMode === 'campus') bounds.push([loc.lat, loc.lng]);

      const badgeHtml =
        roleMode === 'volunteer' && waiting > 0
          ? `<span style="position:absolute;top:-7px;right:-8px;background:#C78A3B;color:#0A1611;border-radius:9999px;min-width:16px;height:16px;padding:0 4px;font-size:9px;font-weight:700;display:flex;align-items:center;justify-content:center;border:1px solid #0A1611;">${waiting}</span>`
          : '';

      const icon = L.divIcon({
        className: 'ereclaim-block-marker',
        html: `<div style="position:relative;display:flex;align-items:center;justify-content:center;width:${isSelected ? 30 : 24}px;height:${isSelected ? 30 : 24}px;background:${isSelected ? '#F4F2EC' : waiting > 0 ? '#D4CEC0' : '#859B8E'};color:#0A1611;border:2px solid #0A1611;border-radius:3px;font-family:'IBM Plex Mono',monospace;font-size:10px;font-weight:700;">${loc.code}${badgeHtml}</div>`,
        iconSize: [isSelected ? 30 : 24, isSelected ? 30 : 24],
        iconAnchor: [isSelected ? 15 : 12, isSelected ? 15 : 12],
      });

      const marker = L.marker([loc.lat, loc.lng], { icon })
        .bindTooltip(
          waiting > 0
            ? `${loc.name} · ${waiting} pickup${waiting > 1 ? 's' : ''} active`
            : `${loc.name} (${loc.zone})`,
          {
            direction: 'top',
            offset: [0, -14],
            className: 'ereclaim-map-tip',
          }
        )
        .on('click', () => {
          setSelectedBlock(loc.code);
          setInspectedNode({
            kind: 'Campus Block',
            title: loc.name,
            status: waiting > 0 ? `${waiting} PICKUPS` : 'BLOCK PIN',
            details: `${loc.zone} · ${
              waiting > 0
                ? `${waiting} item${waiting > 1 ? 's' : ''} waiting or assigned here`
                : 'Selected pickup origin block'
            }`,
          });
        });

      marker.addTo(group);
    });

    // 2. Volunteer Riders
    volunteers.forEach((vol) => {
      if (typeof vol.lat !== 'number' || typeof vol.lng !== 'number') return;
      const isBest = matchedVol?.id === vol.id;
      const isSelf = activeVolunteerEmail && vol.email === activeVolunteerEmail;
      if (viewMode === 'campus') bounds.push([vol.lat, vol.lng]);

      const icon = L.divIcon({
        className: 'ereclaim-vol-marker',
        html: `<div style="display:flex;align-items:center;gap:5px;transform:translate(-9px,-9px);pointer-events:auto;">
          <span style="display:inline-block;width:16px;height:16px;border-radius:9999px;background:${isSelf ? '#C78A3B' : vol.is_active ? '#63A375' : '#6A756E'};border:2px solid #0A1611;box-shadow:0 0 0 2px ${isBest ? '#63A375' : 'transparent'};"></span>
          <span style="background:#0F2018;border:1px solid ${isSelf ? '#C78A3B' : isBest ? '#63A375' : '#2A4B3A'};color:#F4F2EC;padding:1px 6px;border-radius:3px;font-family:'IBM Plex Mono',monospace;font-size:10px;white-space:nowrap;">${isSelf ? 'You · ' : ''}${vol.name} (${vol.distance_m ?? '?'}m)</span>
        </div>`,
        iconSize: [18, 18],
        iconAnchor: [0, 0],
      });

      const marker = L.marker([vol.lat, vol.lng], { icon }).on('click', () => {
        setInspectedNode({
          kind: 'Volunteer Rider',
          title: vol.name,
          status: vol.is_active ? 'ONLINE' : 'OFFLINE',
          details: `${vol.distance_m ?? '?'}m from ${selectedBlock}${isBest ? ' · Closest available rider' : ''}`,
        });
      });

      marker.addTo(group);
    });

    // 3. CPCB Recyclers in 25km Corridor View
    if (viewMode === 'corridor') {
      recyclers.forEach((rec) => {
        if (typeof rec.lat !== 'number' || typeof rec.lng !== 'number') return;
        const isMatched = matchedRec?.id === rec.id;
        bounds.push([rec.lat, rec.lng]);

        const borderCol = isMatched
          ? '#C78A3B'
          : rec.compliant
          ? '#63A375'
          : '#C25949';
        const bgCol = rec.compliant ? '#133122' : '#311715';

        const icon = L.divIcon({
          className: 'ereclaim-rec-marker',
          html: `<div style="display:flex;align-items:center;gap:5px;transform:translate(-9px,-9px);">
            <span style="display:inline-block;width:16px;height:16px;border-radius:2px;background:${bgCol};border:2px solid ${borderCol};"></span>
            <span style="background:#0B1712;border:1px solid ${borderCol};color:${rec.compliant ? '#F4F2EC' : '#E6ACA2'};padding:1px 6px;border-radius:3px;font-family:'IBM Plex Mono',monospace;font-size:10px;white-space:nowrap;">${rec.name.replace('M/s. ', '').slice(0, 20)}</span>
          </div>`,
          iconSize: [18, 18],
          iconAnchor: [0, 0],
        });

        const marker = L.marker([rec.lat, rec.lng], { icon }).on('click', () => {
          setInspectedNode({
            kind: 'CPCB Center',
            title: rec.name,
            status: rec.compliant ? 'COMPLIANT' : rec.status.toUpperCase(),
            details: rec.compliant
              ? `${rec.distance_km ?? '?'} km away · Authorized for ${selectedCategory}`
              : rec.blocked_reasons?.join(' | ') || 'Restricted facility',
          });
        });

        marker.addTo(group);
      });
    }

    // 4. Geodesic Dispatch Lines
    const bestVolFull = volunteers.find((v) => v.id === matchedVol?.id);
    if (
      activeBlockObj &&
      bestVolFull &&
      typeof activeBlockObj.lat === 'number' &&
      typeof bestVolFull.lat === 'number'
    ) {
      L.polyline(
        [
          [activeBlockObj.lat, activeBlockObj.lng],
          [bestVolFull.lat, bestVolFull.lng],
        ],
        {
          color: '#63A375',
          weight: 2.5,
          dashArray: '6 5',
        }
      ).addTo(group);
    }

    const bestRecFull = recyclers.find((r) => r.id === matchedRec?.id);
    if (
      viewMode === 'corridor' &&
      activeBlockObj &&
      bestRecFull &&
      typeof activeBlockObj.lat === 'number' &&
      typeof bestRecFull.lat === 'number'
    ) {
      L.polyline(
        [
          [activeBlockObj.lat, activeBlockObj.lng],
          [bestRecFull.lat, bestRecFull.lng],
        ],
        {
          color: '#C78A3B',
          weight: 2,
          dashArray: '7 5',
        }
      ).addTo(group);
    }

    if (bounds.length > 0) {
      map.fitBounds(bounds, {
        padding: [46, 46],
        maxZoom: viewMode === 'campus' ? 16 : 13,
      });
    }
  }, [
    locations,
    volunteers,
    recyclers,
    pendingDevices,
    matchedVol,
    matchedRec,
    selectedBlock,
    selectedCategory,
    viewMode,
    roleMode,
    activeVolunteerEmail,
    loading,
  ]);

  const handleFocusCoords = (lat, lng, targetZoom) => {
    const map = mapInstanceRef.current;
    if (!map || typeof lat !== 'number' || typeof lng !== 'number') return;
    map.flyTo([lat, lng], targetZoom, { duration: 0.7 });
  };

  const activeVolCount = volunteers.filter((v) => v.is_active).length;
  const compliantRecCount = recyclers.filter((r) => r.compliant).length;

  const blockOptions = (locations || []).map((loc) => ({
    value: loc.code,
    label: loc.name,
    badge: loc.code,
  }));

  const viewTabs = [
    { id: 'campus', label: 'Campus Blocks' },
    { id: 'corridor', label: '25km CPCB Corridor' },
  ];

  const handleViewModeChange = (mode) => {
    setSquashTrigger((t) => t + 1);
    setViewMode(mode);
  };

  return (
    <div className="rounded-md border border-[#1E3629] bg-[#0A1611] p-5 text-[#F4F2EC] sm:p-6">
      {/* Header controls inside z-30 so dropdowns always float ABOVE map tiles */}
      <div className="relative z-30 mb-6 flex flex-col justify-between gap-4 border-b border-[#1D3528] pb-5 lg:flex-row lg:items-end">
        <div>
          <p className="font-mono text-xs uppercase tracking-widest text-[#63A375]">
            {roleMode === 'volunteer' ? 'Pickup Demand & Route Map' : 'Live Pickup Tracking Map'}
          </p>
          <h3 className="mt-1.5 text-2xl font-semibold tracking-tight text-[#F4F2EC]">
            {roleMode === 'volunteer'
              ? 'Student campus blocks & CPCB drop-off centers.'
              : 'Track approaching volunteers & verified centers.'}
          </h3>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {/* View Mode Switcher with Toggle Squash & Tap Pill Glide */}
          <ViewPillTrack
            tabs={viewTabs}
            activeId={viewMode}
            onSelect={handleViewModeChange}
            className={`toggle-squash ${squashTrigger % 2 === 1 ? 'toggle-squash' : ''}`}
          />

          <div className="w-40">
            <CustomSelect
              compact
              theme="dark"
              value={selectedBlock}
              options={blockOptions}
              onChange={setSelectedBlock}
            />
          </div>

          <div className="w-40">
            <CustomSelect
              compact
              theme="dark"
              value={selectedCategory}
              options={CATEGORY_OPTIONS}
              onChange={setSelectedCategory}
            />
          </div>
        </div>
      </div>

      {error && (
        <div className="mb-5 rounded-sm border border-terracotta bg-[#2B1714] p-4 text-xs text-[#F5C7BF]">
          {error}
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Isolated Leaflet container prevents internal panes (z-400) from overlapping dropdowns */}
        <div className="ereclaim-map-isolation rounded-md border border-[#1E3629] bg-[#0D1C15] p-4 lg:col-span-8">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-[#193024] pb-3 text-xs">
            <div className="flex flex-wrap items-center gap-4">
              <span className="inline-flex items-center gap-1.5 text-[#C5D2CA]">
                <span className="h-2.5 w-2.5 rounded-sm bg-[#F4F2EC]" />
                Student Block
              </span>
              <span className="inline-flex items-center gap-1.5 text-[#C5D2CA]">
                <span className="h-2.5 w-2.5 rounded-full bg-[#63A375]" />
                Campus Volunteer
              </span>
              {roleMode === 'volunteer' && (
                <span className="inline-flex items-center gap-1.5 text-[#C5D2CA]">
                  <span className="h-2.5 w-2.5 rounded-full bg-[#C78A3B]" />
                  Waiting Demand Badge
                </span>
              )}
              {viewMode === 'corridor' && (
                <>
                  <span className="inline-flex items-center gap-1.5 text-[#C5D2CA]">
                    <span className="h-2.5 w-2.5 rounded-sm border border-[#63A375] bg-[#163827]" />
                    Compliant Center
                  </span>
                  <span className="inline-flex items-center gap-1.5 text-[#C5D2CA]">
                    <span className="h-2.5 w-2.5 rounded-sm border border-[#C25949] bg-[#311715]" />
                    Restricted
                  </span>
                </>
              )}
            </div>

            <span className="font-mono text-[11px] text-[#849A8E]">
              Click markers or sidebar cards to inspect
            </span>
          </div>

          <div className="relative overflow-hidden rounded-sm border border-[#193024] bg-[#08120E]">
            {loading && (
              <div className="skeleton-handoff absolute inset-0 z-20 bg-[#0D1C15]/80 loaded" />
            )}
            <div
              ref={mapContainerRef}
              className="ereclaim-leaflet-container h-[380px] w-full sm:h-[430px]"
            />

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#193024] bg-[#0B1712] px-4 py-2.5 text-xs">
              {inspectedNode ? (
                <div className="flex flex-wrap items-center gap-3">
                  <span className="rounded-sm border border-[#2F5B44] bg-[#142D20] px-2 py-0.5 font-mono text-[10px] text-[#63A375]">
                    {inspectedNode.kind}: {inspectedNode.status}
                  </span>
                  <span className="font-medium text-[#F4F2EC]">
                    {inspectedNode.title}
                  </span>
                  <span className="font-mono text-[11px] text-[#8CA395]">
                    {inspectedNode.details}
                  </span>
                </div>
              ) : (
                <span className="font-mono text-[11px] text-[#8CA395]">
                  Closest dispatch from {selectedBlock}:{' '}
                  {matchedVol ? `${matchedVol.name} (${matchedVol.distance_m}m)` : 'No active rider'}
                  {' -> '}
                  {matchedRec
                    ? `${matchedRec.name} (${matchedRec.distance_km} km)`
                    : 'No authorized center within 25km'}
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Right Telemetry Panels */}
        <div className="space-y-4 lg:col-span-4">
          <div className="grid grid-cols-2 gap-3">
            <RadialGauge
              value={activeVolCount}
              total={volunteers.length}
              label="Active Riders"
              accent="#63A375"
            />
            <RadialGauge
              value={compliantRecCount}
              total={recyclers.length}
              label="Legal Centers"
              accent="#C78A3B"
            />
          </div>

          <div className="rounded-md border border-[#1E3629] bg-[#0F2018] p-4">
            <div className="flex items-center justify-between border-b border-[#1C3427] pb-3">
              <div className="flex items-center gap-2">
                <UserRiderIcon className="h-4 w-4 text-[#63A375]" />
                <h4 className="text-xs font-semibold uppercase tracking-wider text-[#F4F2EC]">
                  Riders Near {selectedBlock}
                </h4>
              </div>
              <span className="font-mono text-[10px] text-[#849A8E]">DISTANCE</span>
            </div>

            {loading ? (
              <div className="mt-3 space-y-2">
                <div className="skeleton-handoff h-12 rounded-sm bg-[#162C21] loaded" />
                <div className="skeleton-handoff h-12 rounded-sm bg-[#162C21] loaded" />
              </div>
            ) : (
              <div className="mt-3 space-y-2">
                {volunteers.map((vol) => {
                  const isBest = matchedVol?.id === vol.id;
                  const isSelf = activeVolunteerEmail && vol.email === activeVolunteerEmail;
                  return (
                    <button
                      key={vol.id}
                      type="button"
                      onClick={() => {
                        handleFocusCoords(vol.lat, vol.lng, 17);
                        setInspectedNode({
                          kind: 'Volunteer Rider',
                          title: vol.name,
                          status: vol.is_active ? 'ONLINE' : 'OFFLINE',
                          details: `${vol.distance_m}m from ${selectedBlock}`,
                        });
                      }}
                      className={`flex w-full items-center justify-between rounded-sm border px-3 py-2.5 text-left transition-colors ${
                        isSelf
                          ? 'border-[#C78A3B] bg-[#1E2216]'
                          : isBest
                          ? 'border-[#3D8C5A] bg-[#142D20]'
                          : 'border-[#1B3327] bg-[#0B1712] hover:border-[#2C503D]'
                      }`}
                    >
                      <div>
                        <p className="text-xs font-semibold text-[#F4F2EC]">
                          {vol.name} {isSelf ? '(You)' : ''}
                        </p>
                        <p className="font-mono text-[10px] text-[#8CA395]">
                          {vol.is_active ? 'Online' : 'Offline'} · {vol.distance_m ?? '?'}m away
                        </p>
                      </div>
                      <span
                        className={`rounded-sm px-2 py-0.5 font-mono text-[10px] ${
                          isBest
                            ? 'bg-[#3D8C5A] text-[#F4F2EC]'
                            : 'border border-[#264435] text-[#9BB0A3]'
                        }`}
                      >
                        {isBest ? 'CLOSEST' : 'STANDBY'}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          <div className="rounded-md border border-[#1E3629] bg-[#0F2018] p-4">
            <div className="flex items-center justify-between border-b border-[#1C3427] pb-3">
              <div className="flex items-center gap-2">
                <FactoryNodeIcon className="h-4 w-4 text-[#C78A3B]" />
                <h4 className="text-xs font-semibold uppercase tracking-wider text-[#F4F2EC]">
                  CPCB Centers ({selectedCategory})
                </h4>
              </div>
              <span className="font-mono text-[10px] text-[#849A8E]">25KM CAP</span>
            </div>

            {loading ? (
              <div className="mt-3 space-y-2">
                <div className="skeleton-handoff h-14 rounded-sm bg-[#162C21] loaded" />
                <div className="skeleton-handoff h-14 rounded-sm bg-[#162C21] loaded" />
              </div>
            ) : (
              <div className="mt-3 max-h-[210px] space-y-2 overflow-y-auto pr-1">
                {recyclers.map((rec) => {
                  const isBest = matchedRec?.id === rec.id;
                  return (
                    <button
                      key={rec.id}
                      type="button"
                      onClick={() => {
                        setViewMode('corridor');
                        setTimeout(() => handleFocusCoords(rec.lat, rec.lng, 13), 80);
                        setInspectedNode({
                          kind: 'CPCB Center',
                          title: rec.name,
                          status: rec.compliant ? 'COMPLIANT' : rec.status.toUpperCase(),
                          details: rec.compliant
                            ? `${rec.distance_km ?? '?'} km · Authorized for ${selectedCategory}`
                            : rec.blocked_reasons?.join(' | ') || 'Restricted',
                        });
                      }}
                      className={`w-full rounded-sm border px-3 py-2.5 text-left transition-colors ${
                        isBest
                          ? 'border-[#C78A3B] bg-[#1F2418]'
                          : 'border-[#1B3327] bg-[#0B1712] hover:border-[#2C503D]'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <p className="text-xs font-semibold text-[#F4F2EC]">
                          {rec.name}
                        </p>
                        <span
                          className={`shrink-0 rounded-sm px-1.5 py-0.5 font-mono text-[10px] ${
                            rec.compliant
                              ? 'bg-[#193B29] text-[#63A375]'
                              : 'bg-[#311715] text-[#E6ACA2]'
                          }`}
                        >
                          {rec.compliant ? 'OK' : 'BLOCKED'}
                        </span>
                      </div>
                      <p className="mt-1 font-mono text-[10px] text-[#8CA395]">
                        {rec.cpcb_reg_no} · {rec.distance_km ?? '?'} km
                      </p>
                      {!rec.compliant && rec.blocked_reasons?.length > 0 && (
                        <p className="mt-1 text-[10px] text-[#E6ACA2]">
                          {rec.blocked_reasons[0]}
                        </p>
                      )}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}