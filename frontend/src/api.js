const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:8000';
const TOKEN_KEY = 'ereclaim_token';

export function getToken() {
  return window.localStorage.getItem(TOKEN_KEY);
}

export function setToken(token) {
  if (token) window.localStorage.setItem(TOKEN_KEY, token);
}

export function clearToken() {
  window.localStorage.removeItem(TOKEN_KEY);
}

function authHeaders(extra = {}) {
  const token = getToken();
  return token ? { ...extra, Authorization: `Bearer ${token}` } : extra;
}

async function requestJson(path, options = {}) {
  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers: authHeaders(options.headers || {}),
  });
  let data = null;
  try {
    data = await res.json();
  } catch {
    data = null;
  }
  if (!res.ok) {
    const detail = data?.detail || `Request failed with status ${res.status}`;
    const err = new Error(typeof detail === 'string' ? detail : JSON.stringify(detail));
    err.status = res.status;
    err.payload = data;
    throw err;
  }
  return data;
}

export function fetchHealth() {
  return requestJson('/health');
}

export function fetchStudents() {
  return requestJson('/students');
}

export function loginOrCreateStudent({ name, email, password }) {
  return requestJson('/students', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name, email, password: password || null }),
  });
}

export function authRegister(role, { name, email, password, blockCode = 'D1' }) {
  return requestJson(`/auth/register/${role}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name, email, password, block_code: blockCode }),
  });
}

export function authLogin(role, { email, password }) {
  return requestJson(`/auth/login/${role}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
  });
}

export function fetchMe() {
  return requestJson('/auth/me');
}

export function fetchLocations() {
  return requestJson('/locations');
}

export function fetchVolunteers(blockCode) {
  const qs = blockCode ? `?block_code=${encodeURIComponent(blockCode)}` : '';
  return requestJson(`/volunteers${qs}`);
}

export function loginOrCreateVolunteer({ name, email, blockCode = 'D1', password }) {
  return requestJson('/volunteers', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name, email, block_code: blockCode, password: password || null }),
  });
}

export function toggleVolunteerAvailability(volunteerId, isActive) {
  return requestJson(`/volunteers/${volunteerId}/availability?is_active=${isActive}`, {
    method: 'PATCH',
  });
}

export function fetchRecyclers({ blockCode, category, maxKm = 25 } = {}) {
  const params = new URLSearchParams();
  if (blockCode) params.set('block_code', blockCode);
  if (category) params.set('category', category);
  if (maxKm) params.set('max_km', String(maxKm));
  const qs = params.toString();
  return requestJson(`/recyclers${qs ? `?${qs}` : ''}`);
}

export function fetchRoutingMatch({ blockCode, category, maxKm = 25 }) {
  const params = new URLSearchParams({
    block_code: blockCode,
    category,
    max_km: String(maxKm),
  });
  return requestJson(`/routing/match?${params.toString()}`);
}

export function fetchDevices({ status, blockCode } = {}) {
  const params = new URLSearchParams();
  if (status) params.set('status', status);
  if (blockCode) params.set('block_code', blockCode);
  const qs = params.toString();
  return requestJson(`/devices${qs ? `?${qs}` : ''}`);
}

export function fetchDevice(deviceId) {
  return requestJson(`/devices/${deviceId}`);
}

export function inspectDevicePhoto({ studentEmail, blockCode, notes, file, signal }) {
  const form = new FormData();
  form.append('student_email', studentEmail);
  form.append('block_code', blockCode);
  if (notes && notes.trim()) {
    form.append('notes', notes.trim());
  }
  form.append('file', file);
  return requestJson('/devices/inspect', {
    method: 'POST',
    body: form,
    signal,
  });
}

export function claimPickup(deviceId, { volunteerEmail, slaSeconds = 1800, notes }) {
  return requestJson(`/devices/${deviceId}/claim`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      volunteer_email: volunteerEmail,
      sla_seconds: slaSeconds,
      notes: notes || null,
    }),
  });
}

export function verifyPickupHandover(deviceId, { volunteerEmail, otp, qrToken, notes }) {
  return requestJson(`/devices/${deviceId}/pickup-verify`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      volunteer_email: volunteerEmail,
      otp: otp || null,
      qr_token: qrToken || null,
      notes: notes || null,
    }),
  });
}

export function escalatePickup(deviceId, { actorEmail, slaSeconds = 20, notes }) {
  return requestJson(`/devices/${deviceId}/escalate`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      actor_email: actorEmail,
      sla_seconds: slaSeconds,
      notes: notes || null,
    }),
  });
}

export function transitionDeviceState(deviceId, { toStatus, actorEmail, notes }) {
  return requestJson(`/devices/${deviceId}/transition`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      to_status: toStatus,
      actor_email: actorEmail,
      notes: notes || null,
    }),
  });
}

export function certifyDevice(deviceId, { actorEmail, disposition = 'Recycled', notes }) {
  return requestJson(`/devices/${deviceId}/certify`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      actor_email: actorEmail,
      disposition,
      notes: notes || null,
    }),
  });
}

export function getQrImageUrl(deviceId) {
  return `${API_BASE}/devices/${deviceId}/qr?format=png`;
}

export function fetchLiveStatus(deviceId) {
  return requestJson(`/devices/${deviceId}/live`);
}

export function fetchVerifyChain(deviceId) {
  return requestJson(`/verify/${deviceId}`);
}

export function fetchActivity(limit = 10) {
  return requestJson(`/activity?limit=${limit}`);
}

export { API_BASE };
