import { useEffect, useState } from 'react';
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
  const [blockCode, setBlockCode] = useState('D1');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (open) {
      setRoleTab(ROLE_LABEL[initialRole] ? initialRole : 'student');
      setMode('login');
      setError(null);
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
      <div className="max-h-[92vh] w-full max-w-md overflow-y-auto rounded-md border border-linen bg-[#F4F2EC] p-6 text-forest">
        <div className="flex items-center justify-between border-b border-linen pb-4">
          <div className="flex items-center gap-2">
            <UserRiderIcon className="h-4 w-4 text-moss" />
            <h3 className="text-base font-semibold">Log In to E-Reclaim</h3>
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

        {/* Role Selector Tabs */}
        <div className="mt-4 grid grid-cols-3 gap-1 rounded-sm border border-linen bg-paper p-1">
          {ROLE_TABS.map((tab) => (
            <button
              key={tab.value}
              type="button"
              onClick={() => switchRole(tab.value)}
              className={`rounded-sm py-2 text-xs font-semibold transition-colors ${
                roleTab === tab.value
                  ? 'bg-forest text-[#F4F2EC]'
                  : 'text-[#55665B] hover:text-forest'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Sign In / Create Account Mode */}
        <div className="mt-3 grid grid-cols-2 gap-1 rounded-sm border border-linen bg-paper p-1">
          {[
            ['login', 'Sign In'],
            ['register', 'Create Account'],
          ].map(([value, label]) => (
            <button
              key={value}
              type="button"
              onClick={() => {
                setMode(value);
                setError(null);
              }}
              className={`rounded-sm py-1.5 text-xs font-semibold transition-colors ${
                mode === value ? 'bg-[#E3EFE7] text-forest' : 'text-[#55665B] hover:text-forest'
              }`}
            >
              {label}
            </button>
          ))}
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
            {isRegister
              ? `Create ${ROLE_LABEL[roleTab]} Account`
              : `Sign In as ${ROLE_LABEL[roleTab]}`}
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
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder={isRegister ? 'At least 6 characters' : 'Your account password'}
              autoComplete={isRegister ? 'new-password' : 'current-password'}
              className="mt-1 w-full rounded-sm border border-linen bg-paper px-3 py-2 text-xs text-forest focus:border-forest focus:outline-none"
            />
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
