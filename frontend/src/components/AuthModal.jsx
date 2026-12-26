import { useEffect, useRef, useState } from 'react';
import { authLogin, authRegister, setToken } from '../api';
import CustomSelect from './CustomSelect';
import { CloseIcon, ShieldLedgerIcon, UserRiderIcon } from './Icons';

const ROLE_TABS = [
  { value: 'student', label: 'Student', icon: UserRiderIcon },
  { value: 'volunteer', label: 'Volunteer', icon: UserRiderIcon },
  { value: 'recycler', label: 'Facility', icon: ShieldLedgerIcon },
];

const ROLE_LABEL = {
  student: 'Student',
  volunteer: 'Volunteer',
  recycler: 'Facility Operator',
};

function TabPillTrack({ tabs, activeId, onSelect, className = '', renderTab }) {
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
          key={tab.value}
          type="button"
          onClick={() => onSelect(tab.value)}
          data-active={activeId === tab.value}
          className="relative z-10"
        >
          {renderTab(tab, activeId === tab.value)}
        </button>
      ))}
    </div>
  );
}

export default function AuthModal({
  open,
  onClose,
  students,
  volunteers,
  locations,
  activeStudentEmail,
  activeVolunteerEmail,
  sessionEmail = '',
  initialRole = 'student',
  onAuthenticated,
}) {
  const [roleTab, setRoleTab] = useState(initialRole);
  const [mode, setMode] = useState('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [blockCode, setBlockCode] = useState('D1');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);

  const modalRef = useRef(null);
  const [modalEntered, setModalEntered] = useState(false);

  useEffect(() => {
    if (open) {
      setRoleTab(ROLE_LABEL[initialRole] ? initialRole : 'student');
      setMode('login');
      setShowPassword(false);
      setError(null);
      setModalEntered(false);
      // Trigger entrance animation
      requestAnimationFrame(() => setModalEntered(true));
    }
  }, [open, initialRole]);

  if (!open) return null;

  const profiles = roleTab === 'student' ? students : roleTab === 'volunteer' ? volunteers : [];
  const currentEmail =
    roleTab === 'student' ? activeStudentEmail : roleTab === 'volunteer' ? activeVolunteerEmail : '';

  const blockOptions = (locations.length > 0
    ? locations
    : [{ code: 'D1', name: 'D1 Boys Hostel', zone: 'VIT Chennai Hostels' }]
  ).map((l) => ({
    value: l.code,
    label: l.name,
    meta: l.zone,
    badge: l.code,
  }));

  const switchRole = (role) => {
    setRoleTab(role);
    setError(null);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) {
      setError('Enter a valid campus email address.');
      return;
    }
    if (mode === 'register' && !name.trim()) {
      setError('Enter your full name to create an account.');
      return;
    }
    if (mode === 'register' && password.length < 6) {
      setError('Choose a password with at least 6 characters.');
      return;
    }
    if (mode === 'login' && !password) {
      setError('Enter your account password.');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const res =
        mode === 'register'
          ? await authRegister(roleTab, { name, email, password, blockCode })
          : await authLogin(roleTab, { email, password });
      setToken(res.access_token);
      setPassword('');
      setShowPassword(false);
      setName('');
      await onAuthenticated(roleTab, res.user, res.access_token);
      onClose();
    } catch (err) {
      setError(err.message || 'Sign in failed. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  const isRegister = mode === 'register';

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0A1611]/75 p-4"
    >
      <div
        ref={modalRef}
        className={`origin-menu max-h-[92vh] w-full max-w-md overflow-y-auto rounded-md border border-linen bg-[#F4F2EC] p-6 text-forest ${
          modalEntered ? '' : 'exit'
        }`}
      >
        <div className="flex items-center justify-between border-b border-linen pb-4">
          <div className="flex items-center gap-2">
            <UserRiderIcon className="h-4 w-4 text-moss" />
            <h3 className="text-base font-semibold">Log In to E-Cycle</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-sm border border-linen p-1 text-forest hover:bg-paper"
            aria-label="Close modal"
          >
            <CloseIcon className="h-4 w-4" />
          </button>
        </div>

        {/* Role Selector Tabs with Tap Pill Glide */}
        <div className="mt-4">
          <TabPillTrack
            tabs={ROLE_TABS}
            activeId={roleTab}
            onSelect={switchRole}
            renderTab={(tab, active) => (
              <button
                type="button"
                className={`inline-flex items-center gap-1.5 rounded-sm py-2 px-3 text-xs font-semibold transition-colors ${
                  active
                    ? 'bg-forest text-[#F4F2EC]'
                    : 'text-[#55665B] hover:text-forest'
                }`}
              >
                <tab.icon className="h-3.5 w-3.5" />
                <span>{tab.label}</span>
              </button>
            )}
          />
        </div>

        {/* Sign In / Create Account Mode with Tap Pill Glide */}
        <div className="mt-3">
          <TabPillTrack
            tabs={[
              { value: 'login', label: 'Sign In' },
              { value: 'register', label: 'Create Account' },
            ]}
            activeId={mode}
            onSelect={(value) => {
              setMode(value);
              setError(null);
            }}
            renderTab={(tab, active) => (
              <button
                type="button"
                className={`inline-flex items-center rounded-sm py-1.5 px-3 text-xs font-semibold transition-colors ${
                  active ? 'bg-[#E3EFE7] text-forest' : 'text-[#55665B] hover:text-forest'
                }`}
              >
                {tab.label}
              </button>
            )}
          />
        </div>

        {/* Registered Accounts: picking one fills the email, password still required */}
        {roleTab !== 'recycler' && profiles.length > 0 && (
          <div className="mt-4">
            <p className="font-mono text-[10px] uppercase tracking-wider text-[#55665B]">
              Registered {ROLE_LABEL[roleTab]} Accounts
            </p>
            <div className="mt-2 max-h-36 space-y-1.5 overflow-y-auto">
              {profiles.map((p) => {
                const isCurrent = p.email === sessionEmail;
                return (
                  <button
                    key={p.email}
                    type="button"
                    onClick={() => {
                      setEmail(p.email);
                      setMode('login');
                      setError(null);
                    }}
                    className={`flex w-full items-center justify-between rounded-sm border px-3 py-2 text-left text-xs transition-colors ${
                      isCurrent
                        ? 'border-moss bg-[#E3EFE7]'
                        : 'border-linen bg-paper hover:border-forest'
                    }`}
                  >
                    <div>
                      <p className="font-semibold text-forest">{p.name}</p>
                      <p className="font-mono text-[10.5px] text-[#55665B]">{p.email}</p>
                    </div>
                    <span className="font-mono text-[10px] font-semibold text-moss">
                      {isCurrent ? 'SIGNED IN' : 'USE ACCOUNT'}
                    </span>
                  </button>
                );
              })}
            </div>
            <p className="mt-1.5 text-[11px] text-[#55665B]">
              Select an account, then enter its password below to switch.
            </p>
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-5 space-y-3 border-t border-linen pt-4">
          <p className="font-mono text-[10px] uppercase tracking-wider text-[#55665B]">
            {isRegister ? `Create ${ROLE_LABEL[roleTab]} Account` : `Sign In as ${ROLE_LABEL[roleTab]}`}
          </p>

          {isRegister && (
            <div>
              <label className="block text-xs font-medium text-forest">Full Name</label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Pushkar Pandey"
                autoComplete="name"
                className="mt-1 w-full rounded-sm border border-linen bg-paper px-3 py-2 text-xs text-forest focus:border-forest focus:outline-none"
              />
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-forest">Campus Email</label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="e.g. pushkar@vit.ac.in"
              autoComplete="email"
              className="mt-1 w-full rounded-sm border border-linen bg-paper px-3 py-2 text-xs text-forest focus:border-forest focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-forest">Password</label>
            <div className="relative mt-1">
              <input
                type={showPassword ? 'text' : 'password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={isRegister ? 'At least 6 characters' : 'Your account password'}
                autoComplete={isRegister ? 'new-password' : 'current-password'}
                className="w-full rounded-sm border border-linen bg-paper py-2 pl-3 pr-14 text-xs text-forest focus:border-forest focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                aria-pressed={showPassword}
                className="absolute right-2 top-1/2 -translate-y-1/2 inline-flex items-center gap-1 rounded-sm px-1.5 py-0.5 font-mono text-[10px] uppercase tracking-wider text-[#55665B] hover:bg-bone hover:text-forest"
              >
                <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
                  {showPassword ? (
                    <>
                      <path d="M17.94 17.94A10.94 10.94 0 0 1 12 20C6.5 20 2.73 15.5 1 12c.73-1.48 1.94-3.27 3.62-4.82" />
                      <path d="M9.9 4.24A10.8 10.8 0 0 1 12 4c5.5 0 9.27 4.5 11 8-.65 1.32-1.66 2.86-3.04 4.24" />
                      <path d="M14.12 14.12a3 3 0 1 1-4.24-4.24" />
                      <path d="M3 3l18 18" />
                    </>
                  ) : (
                    <>
                      <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
                      <circle cx="12" cy="12" r="3" />
                    </>
                  )}
                </svg>
                <span>{showPassword ? 'Hide' : 'Show'}</span>
              </button>
            </div>
          </div>

          {roleTab === 'volunteer' && isRegister && (
            <CustomSelect
              label="Base Campus Sector (VIT Chennai)"
              value={blockCode}
              options={blockOptions}
              onChange={setBlockCode}
              compact
            />
          )}

          {error && (
            <p className="rounded-sm border border-terracotta bg-[#F5E4E1] p-2 text-xs text-[#7D2B1F]">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={saving}
            className="w-full rounded-sm bg-forest px-4 py-2.5 text-xs font-semibold text-[#F4F2EC] hover:bg-[#1E3529] disabled:opacity-60"
          >
            {saving
              ? 'Please wait...'
              : isRegister
              ? `Create ${ROLE_LABEL[roleTab]} Account`
              : `Sign In to ${ROLE_LABEL[roleTab]} Portal`}
          </button>

          <p className="text-center text-[11px] leading-relaxed text-[#55665B]">
            Students submit devices, volunteers claim pickups, and facility operators issue
            final certificates. Actions are limited to your own signed-in account.
          </p>
        </form>
      </div>
    </div>
  );
}