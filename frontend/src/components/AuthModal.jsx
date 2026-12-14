import { useState } from 'react';
import { loginOrCreateStudent, loginOrCreateVolunteer } from '../api';
import CustomSelect from './CustomSelect';
import { CloseIcon, UserRiderIcon } from './Icons';

export default function AuthModal({
  open,
  onClose,
  students,
  volunteers,
  locations,
  activeStudentEmail,
  activeVolunteerEmail,
  initialRole = 'student',
  onAuthenticated,
}) {
  const [roleTab, setRoleTab] = useState(initialRole);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [blockCode, setBlockCode] = useState('D1');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);

  if (!open) return null;

  const profiles = roleTab === 'student' ? students : volunteers;
  const currentEmail = roleTab === 'student' ? activeStudentEmail : activeVolunteerEmail;

  const blockOptions = (locations.length > 0
    ? locations
    : [{ code: 'D1', name: 'D1 Block', zone: 'West Campus' }]
  ).map((l) => ({
    value: l.code,
    label: l.name,
    meta: l.zone,
    badge: l.code,
  }));

  const handleSubmitNew = async (e) => {
    e.preventDefault();
    if (!name.trim() || !email.trim()) {
      setError('Enter both your full name and campus email.');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const saved =
        roleTab === 'student'
          ? await loginOrCreateStudent({ name, email })
          : await loginOrCreateVolunteer({ name, email, blockCode });
      setName('');
      setEmail('');
      await onAuthenticated(roleTab, saved);
      onClose();
    } catch (err) {
      setError(err.message || 'Authentication failed.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0A1611]/75 p-4"
    >
      <div className="w-full max-w-md rounded-md border border-linen bg-[#F4F2EC] p-6 text-forest">
        <div className="flex items-center justify-between border-b border-linen pb-4">
          <div className="flex items-center gap-2">
            <UserRiderIcon className="h-4 w-4 text-moss" />
            <h3 className="text-base font-semibold">Campus Account Access</h3>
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
        <div className="mt-4 grid grid-cols-2 gap-1 rounded-sm border border-linen bg-paper p-1">
          <button
            type="button"
            onClick={() => {
              setRoleTab('student');
              setError(null);
            }}
            className={`rounded-sm py-2 text-xs font-semibold transition-colors ${
              roleTab === 'student'
                ? 'bg-forest text-[#F4F2EC]'
                : 'text-[#55665B] hover:text-forest'
            }`}
          >
            Student Portal
          </button>
          <button
            type="button"
            onClick={() => {
              setRoleTab('volunteer');
              setError(null);
            }}
            className={`rounded-sm py-2 text-xs font-semibold transition-colors ${
              roleTab === 'volunteer'
                ? 'bg-forest text-[#F4F2EC]'
                : 'text-[#55665B] hover:text-forest'
            }`}
          >
            Volunteer Console
          </button>
        </div>

        {/* Registered Accounts */}
        <div className="mt-4">
          <p className="font-mono text-[10px] uppercase tracking-wider text-[#55665B]">
            Switch {roleTab === 'student' ? 'Student' : 'Volunteer'} Profile
          </p>
          <div className="mt-2 max-h-40 space-y-1.5 overflow-y-auto">
            {profiles.map((p) => {
              const isCurrent = p.email === currentEmail;
              return (
                <button
                  key={p.email}
                  type="button"
                  onClick={async () => {
                    await onAuthenticated(roleTab, p);
                    onClose();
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
                    {isCurrent ? 'SIGNED IN' : 'SELECT'}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Register / Sign in with Custom Email */}
        <form
          onSubmit={handleSubmitNew}
          className="mt-5 space-y-3 border-t border-linen pt-4"
        >
          <p className="font-mono text-[10px] uppercase tracking-wider text-[#55665B]">
            Sign In or Register New {roleTab === 'student' ? 'Student' : 'Volunteer'}
          </p>

          <div>
            <label className="block text-xs font-medium text-forest">Full Name</label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={roleTab === 'student' ? 'e.g. Pushkar Pandey' : 'e.g. Ananya Rao'}
              className="mt-1 w-full rounded-sm border border-linen bg-paper px-3 py-2 text-xs text-forest focus:border-forest focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-forest">Campus Email</label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder={
                roleTab === 'student'
                  ? 'e.g. pushkar@campus.edu'
                  : 'e.g. ananya.vol@campus.edu'
              }
              className="mt-1 w-full rounded-sm border border-linen bg-paper px-3 py-2 text-xs text-forest focus:border-forest focus:outline-none"
            />
          </div>

          {roleTab === 'volunteer' && (
            <CustomSelect
              label="Base Campus Sector"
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
              ? 'Signing In...'
              : `Continue to ${roleTab === 'student' ? 'Student Portal' : 'Volunteer Console'}`}
          </button>
        </form>
      </div>
    </div>
  );
}
