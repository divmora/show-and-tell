const ALPHABET = '0123456789abcdefghijklmnopqrstuvwxyz';

/**
 * Returns a random lowercase alphanumeric string of the given length, drawn
 * from the Web Crypto CSPRNG (available in all supported browsers and Node 19+).
 * Uses rejection sampling so every character is equally likely.
 */
export function randomId(length: number): string {
  const out: string[] = [];
  const buf = new Uint8Array(Math.max(16, length * 2));
  // 252 is the largest multiple of 36 below 256; bytes >= 252 are discarded.
  const limit = 256 - (256 % ALPHABET.length);
  while (out.length < length) {
    globalThis.crypto.getRandomValues(buf);
    for (let i = 0; i < buf.length && out.length < length; i++) {
      if (buf[i] < limit) out.push(ALPHABET[buf[i] % ALPHABET.length]);
    }
  }
  return out.join('');
}
