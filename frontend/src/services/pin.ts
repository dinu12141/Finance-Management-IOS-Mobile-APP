// Simple PIN hashing using built-in algorithm (Web Crypto unavailable in RN)
// We use a deterministic but non-trivial hash with salt for local-only PIN check.

function djb2(str: string): number {
  let hash = 5381;
  for (let i = 0; i < str.length; i++) {
    hash = (hash * 33) ^ str.charCodeAt(i);
  }
  return hash >>> 0;
}

function sdbm(str: string): number {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    hash = str.charCodeAt(i) + (hash << 6) + (hash << 16) - hash;
  }
  return hash >>> 0;
}

export function generateSalt(): string {
  return Math.random().toString(36).slice(2, 12) + Date.now().toString(36);
}

export function hashPin(pin: string, salt: string): string {
  const combined = `${salt}::${pin}::lendbook`;
  const a = djb2(combined).toString(16);
  const b = sdbm(combined).toString(16);
  return `${a}.${b}`;
}

export function verifyPin(pin: string, salt: string, hash: string): boolean {
  return hashPin(pin, salt) === hash;
}
