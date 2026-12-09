const ALPHABET = '0123456789abcdefghijklmnopqrstuvwxyz';

export function newId(prefix = 'x'): string {
  const time = Date.now().toString(36);
  let rand = '';
  const bytes = new Uint8Array(8);
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < bytes.length; i += 1) bytes[i] = Math.floor(Math.random() * 256);
  }
  for (let i = 0; i < bytes.length; i += 1) rand += ALPHABET[bytes[i] % ALPHABET.length];
  return `${prefix}_${time}${rand}`;
}

export function nowIso(): string {
  return new Date().toISOString();
}
