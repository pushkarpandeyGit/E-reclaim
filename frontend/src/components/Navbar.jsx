import { useRef, useEffect, useState } from 'react';
import { ArrowRightIcon, BrandMark, ChevronDownIcon } from './Icons';

const PAGE_TABS = [
  { id: 'overview', label: 'Overview' },
  { id: 'student', label: 'Student Portal' },
  { id: 'volunteer', label: 'Volunteer Console' },
  { id: 'recycler', label: 'Recycler & Audit' },
];

function getInitials(name) {
  if (!name) return 'EC';
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
}

function TabPillTrack({ tabs, activeId, onSelect, className = '' }) {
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
    <div className={`tap-pill-track relative ${className}`} ref={trackRef}>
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
          className={`relative z-10 rounded-sm border px-3.5 py-1.5 text-xs font-medium transition-colors ${
            activeId === tab.id
              ? 'border-transparent bg-transparent text-[#F4F2EC]'
              : 'border-transparent text-[#9BB0A3] hover:text-[#F4F2EC]'
          }`}
        >
          {tab.label}
        </button>
      ))}
    </div>
  );
}

export default function Navbar({
  currentPage,
  onSelectPage,
  authRole,
  activeUser,
  onOpenAuthModal,
  isSignedIn = false,
  signedInUser = null,
  onSignOut,
}) {
  const displayUser = signedInUser || activeUser;
  const displayRole =
    signedInUser?.role ||
    (authRole === 'volunteer' ? 'volunteer' : authRole === 'recycler' ? 'recycler' : 'student');
  const roleLabel =
    displayRole === 'volunteer' ? 'Volunteer' : displayRole === 'recycler' ? 'Facility' : 'Student';

  const [mousePos, setMousePos] = useState({ x: 0, y: 0 });
  const magneticBtnRef = useRef(null);

  const handleMouseMove = (e) => {
    const rect = magneticBtnRef.current?.getBoundingClientRect();
    if (!rect) return;
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const dx = (e.clientX - cx) * 0.15;
    const dy = (e.clientY - cy) * 0.15;
    const clampedX = Math.max(-6, Math.min(6, dx));
    const clampedY = Math.max(-6, Math.min(6, dy));
    setMousePos({ x: clampedX, y: clampedY });
  };

  const handleMouseLeave = () => setMousePos({ x: 0, y: 0 });

  const primaryCTALabel =
    currentPage === 'overview'
      ? 'Open Workspace'
      : displayRole === 'volunteer'
      ? 'Pickup Queue'
      : displayRole === 'recycler'
      ? 'Certify Items'
      : 'New Submission';

  return (
    <header className="sticky top-0 z-40 border-b border-[#20382B] bg-[#0A1611] text-[#F4F2EC]">
      <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3 sm:px-6 lg:px-8">
        <button
          type="button"
          onClick={() => onSelectPage('overview')}
          className="flex items-center gap-3 text-left focus:outline-none"
        >
          <BrandMark className="h-10 w-10 shrink-0" />
          <span className="text-lg font-semibold tracking-tight text-[#F4F2EC]">
            E-Cycle
          </span>
        </button>

        {/* Dedicated Page Navigation with Tap Pill Glide */}
        <nav className="hidden items-center gap-1 md:flex" aria-label="Primary pages">
          <TabPillTrack tabs={PAGE_TABS} activeId={currentPage} onSelect={onSelectPage} />
        </nav>

        <div className="flex items-center gap-2.5">
          {isSignedIn ? (
            <>
              {/* Signed-in account chip + sign out */}
              <button
                type="button"
                onClick={onOpenAuthModal}
                className="inline-flex items-center gap-2 rounded-sm border border-[#2A4B3A] bg-[#0F2018] px-2.5 py-1 text-left transition-colors hover:border-[#63A375]"
                title="Switch account"
              >
                <span className="flex h-6 w-6 items-center justify-center rounded-sm bg-[#1A3929] font-mono text-[10px] font-semibold text-[#63A375]">
                  {getInitials(displayUser?.name)}
                </span>
                <div className="hidden text-left sm:block">
                  <span className="block max-w-[130px] truncate text-xs font-medium leading-tight text-[#F4F2EC]">
                    {displayUser?.name}
                  </span>
                  <span className="block font-mono text-[9.5px] uppercase leading-tight text-[#63A375]">
                    {roleLabel}
                  </span>
                </div>
                <ChevronDownIcon className="h-3.5 w-3.5 text-[#8CA395]" />
              </button>
              <button
                type="button"
                onClick={onSignOut}
                className="rounded-sm border border-[#2A4B3A] px-2.5 py-1.5 text-xs font-medium text-[#9BB0A3] transition-colors hover:border-[#C25949] hover:text-[#F0B8AC]"
              >
                Sign Out
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={onOpenAuthModal}
              className="inline-flex items-center gap-2 rounded-sm bg-[#3D8C5A] px-4 py-2 text-xs font-semibold text-[#F4F2EC] transition-colors hover:bg-[#33774C]"
            >
              <span className="flex h-5 w-5 items-center justify-center rounded-sm bg-[#0A1611] font-mono text-[9px] font-semibold text-[#63A375]">
                IN
              </span>
              Log In
            </button>
          )}

          {/* Magnetic Button - Primary CTA */}
          <button
            ref={magneticBtnRef}
            type="button"
            onClick={() =>
              onSelectPage(displayRole === 'volunteer' ? 'volunteer' : displayRole === 'recycler' ? 'recycler' : 'student')
            }
            onMouseMove={handleMouseMove}
            onMouseLeave={handleMouseLeave}
            className="magnetic-btn inline-flex items-center gap-2 rounded-full bg-[#3D8C5A] px-3.5 py-1.5 text-xs font-semibold text-[#F4F2EC] transition-colors hover:bg-[#33774C]"
            style={{ transform: `translate(${mousePos.x}px, ${mousePos.y}px)` }}
          >
            <span className="hidden sm:inline">{primaryCTALabel}</span>
            <span className="sm:hidden">Workspace</span>
            <span className="flex h-5 w-5 items-center justify-center rounded-full bg-[#0A1611] text-[#F4F2EC]">
              <ArrowRightIcon className="h-3 w-3" />
            </span>
          </button>
        </div>
      </div>

      {/* Mobile page tabs with Tap Pill Glide */}
      <div className="flex items-center gap-1 overflow-x-auto border-t border-[#172C21] px-4 py-2 md:hidden">
        <TabPillTrack tabs={PAGE_TABS} activeId={currentPage} onSelect={onSelectPage} className="gap-0.5" />
      </div>
    </header>
  );
}