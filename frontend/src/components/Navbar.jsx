import { ArrowRightIcon, BrandMark, ChevronDownIcon } from './Icons';

const PAGE_TABS = [
  { id: 'overview', label: 'Overview' },
  { id: 'student', label: 'Student Portal' },
  { id: 'volunteer', label: 'Volunteer Console' },
];

function getInitials(name) {
  if (!name) return 'ER';
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
}

export default function Navbar({
  currentPage,
  onSelectPage,
  authRole,
  activeUser,
  onOpenAuthModal,
}) {
  return (
    <header className="sticky top-0 z-40 border-b border-[#20382B] bg-[#0A1611] text-[#F4F2EC]">
      <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3 sm:px-6 lg:px-8">
        <button
          type="button"
          onClick={() => onSelectPage('overview')}
          className="flex items-center gap-2.5 text-left focus:outline-none"
        >
          <span className="flex h-8 w-8 items-center justify-center rounded-sm border border-[#2C4A3A] bg-[#12261C] text-[#63A375]">
            <BrandMark className="h-4 w-4" />
          </span>
          <div>
            <span className="block text-sm font-semibold tracking-tight text-[#F4F2EC]">
              E-Reclaim
            </span>
            <span className="block font-mono text-[10px] uppercase tracking-wider text-[#8CA395]">
              Campus Recovery Grid
            </span>
          </div>
        </button>

        {/* Dedicated Page Navigation */}
        <nav className="hidden items-center gap-1 md:flex" aria-label="Primary pages">
          {PAGE_TABS.map((tab) => {
            const active = currentPage === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => onSelectPage(tab.id)}
                className={`rounded-sm border px-3.5 py-1.5 text-xs font-medium transition-colors ${
                  active
                    ? 'border-[#3D8C5A] bg-[#163123] text-[#F4F2EC]'
                    : 'border-transparent text-[#9BB0A3] hover:text-[#F4F2EC]'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </nav>

        <div className="flex items-center gap-2.5">
          {/* Unified Account & Role Switcher */}
          <button
            type="button"
            onClick={onOpenAuthModal}
            className="inline-flex items-center gap-2 rounded-sm border border-[#2A4B3A] bg-[#0F2018] px-2.5 py-1 text-left transition-colors hover:border-[#63A375]"
          >
            <span className="flex h-6 w-6 items-center justify-center rounded-sm bg-[#1A3929] font-mono text-[10px] font-semibold text-[#63A375]">
              {getInitials(activeUser?.name)}
            </span>
            <div className="hidden text-left sm:block">
              <span className="block text-xs font-medium leading-tight text-[#F4F2EC]">
                {activeUser ? activeUser.name : 'Sign In'}
              </span>
              <span className="block font-mono text-[9.5px] uppercase leading-tight text-[#63A375]">
                {authRole === 'volunteer' ? 'Volunteer' : 'Student'}
              </span>
            </div>
            <ChevronDownIcon className="h-3.5 w-3.5 text-[#8CA395]" />
          </button>

          <button
            type="button"
            onClick={() => onSelectPage(authRole === 'volunteer' ? 'volunteer' : 'student')}
            className="inline-flex items-center gap-2 rounded-full bg-[#3D8C5A] px-3.5 py-1.5 text-xs font-semibold text-[#F4F2EC] transition-colors hover:bg-[#33774C]"
          >
            <span className="hidden sm:inline">
              {currentPage === 'overview'
                ? 'Open Workspace'
                : authRole === 'volunteer'
                  ? 'Pickup Queue'
                  : 'New Submission'}
            </span>
            <span className="sm:hidden">Workspace</span>
            <span className="flex h-5 w-5 items-center justify-center rounded-full bg-[#0A1611] text-[#F4F2EC]">
              <ArrowRightIcon className="h-3 w-3" />
            </span>
          </button>
        </div>
      </div>

      {/* Mobile page tabs */}
      <div className="flex items-center gap-1 overflow-x-auto border-t border-[#172C21] px-4 py-2 md:hidden">
        {PAGE_TABS.map((tab) => {
          const active = currentPage === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => onSelectPage(tab.id)}
              className={`shrink-0 rounded-sm border px-3 py-1 text-xs font-medium ${
                active
                  ? 'border-[#3D8C5A] bg-[#163123] text-[#F4F2EC]'
                  : 'border-transparent text-[#9BB0A3]'
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>
    </header>
  );
}
