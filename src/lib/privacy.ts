const HIDE_VALUES_KEY = 'lifehub_hide_financial_values';
const PIN_HASH_KEY = 'lifehub_pin_hash';
const PIN_SALT_KEY = 'lifehub_pin_salt';

export function isValuesHidden(): boolean {
  try {
    return localStorage.getItem(HIDE_VALUES_KEY) === 'true';
  } catch {
    return false;
  }
}

export function setValuesHidden(hidden: boolean): void {
  try {
    localStorage.setItem(HIDE_VALUES_KEY, hidden ? 'true' : 'false');
    window.dispatchEvent(new Event('lifehub_privacy_changed'));
  } catch {
    // ignore
  }
}

export function toggleValuesHidden(): boolean {
  const next = !isValuesHidden();
  setValuesHidden(next);
  return next;
}

export function formatMoney(value: number, hidden = isValuesHidden()): string {
  if (hidden) return '•••••';
  const safe = Number.isFinite(Number(value)) ? Number(value) : 0;
  return safe.toLocaleString('pt-BR');
}

function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

async function hashPinWithSalt(pin: string, salt: string): Promise<string> {
  const raw = `${salt}:lifehub:${pin}`;
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const encoded = new TextEncoder().encode(raw);
    const digest = await crypto.subtle.digest('SHA-256', encoded);
    return bytesToHex(new Uint8Array(digest));
  }
  // Deterministic fallback hash only if WebCrypto subtle is unavailable in legacy WebView
  let h1 = 0xdeadbeef ^ raw.length;
  let h2 = 0x41c6ce57 ^ raw.length;
  for (let i = 0; i < raw.length; i++) {
    const ch = raw.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return (h2 >>> 0).toString(16).padStart(8, '0') + (h1 >>> 0).toString(16).padStart(8, '0');
}

export function hasPinLock(): boolean {
  try {
    return Boolean(localStorage.getItem(PIN_HASH_KEY) && localStorage.getItem(PIN_SALT_KEY));
  } catch {
    return false;
  }
}

export async function setPinLock(pin: string): Promise<boolean> {
  if (!/^\d{4}$/.test(pin)) return false;
  const saltBytes = new Uint8Array(16);
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
    crypto.getRandomValues(saltBytes);
  } else {
    for (let i = 0; i < saltBytes.length; i++) {
      saltBytes[i] = Math.floor(Math.random() * 256);
    }
  }
  const salt = bytesToHex(saltBytes);
  const hash = await hashPinWithSalt(pin, salt);
  localStorage.setItem(PIN_SALT_KEY, salt);
  localStorage.setItem(PIN_HASH_KEY, hash);
  window.dispatchEvent(new Event('lifehub_privacy_changed'));
  return true;
}

export async function verifyPin(pin: string): Promise<boolean> {
  if (!/^\d{4}$/.test(pin)) return false;
  const salt = localStorage.getItem(PIN_SALT_KEY) || '';
  const storedHash = localStorage.getItem(PIN_HASH_KEY) || '';
  if (!salt || !storedHash) return true;
  const candidate = await hashPinWithSalt(pin, salt);
  return candidate === storedHash;
}

export function removePinLock(): void {
  try {
    localStorage.removeItem(PIN_HASH_KEY);
    localStorage.removeItem(PIN_SALT_KEY);
    window.dispatchEvent(new Event('lifehub_privacy_changed'));
  } catch {
    // ignore
  }
}
