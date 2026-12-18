const PBKDF2_PREFIX = 'pbkdf2';
const PBKDF2_ITERATIONS = 120_000;
const SALT_BYTES = 16;

const SHA256_K = new Uint32Array([
  0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
  0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
  0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
  0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
  0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
  0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
  0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
  0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
]);

function rotr(x: number, n: number): number {
  return (x >>> n) | (x << (32 - n));
}

export function sha256BytesPure(data: Uint8Array): Uint8Array {
  const bitLen = data.length * 8;
  const paddedLen = Math.ceil((data.length + 9) / 64) * 64;
  const buf = new Uint8Array(paddedLen);
  buf.set(data);
  buf[data.length] = 0x80;
  const view = new DataView(buf.buffer);
  view.setUint32(paddedLen - 8, Math.floor(bitLen / 0x100000000), false);
  view.setUint32(paddedLen - 4, bitLen >>> 0, false);

  let h0 = 0x6a09e667;
  let h1 = 0xbb67ae85;
  let h2 = 0x3c6ef372;
  let h3 = 0xa54ff53a;
  let h4 = 0x510e527f;
  let h5 = 0x9b05688c;
  let h6 = 0x1f83d9ab;
  let h7 = 0x5be0cd19;

  const w = new Uint32Array(64);
  for (let offset = 0; offset < paddedLen; offset += 64) {
    for (let i = 0; i < 16; i++) {
      w[i] = view.getUint32(offset + i * 4, false);
    }
    for (let i = 16; i < 64; i++) {
      const s0 = rotr(w[i - 15], 7) ^ rotr(w[i - 15], 18) ^ (w[i - 15] >>> 3);
      const s1 = rotr(w[i - 2], 17) ^ rotr(w[i - 2], 19) ^ (w[i - 2] >>> 10);
      w[i] = (w[i - 16] + s0 + w[i - 7] + s1) >>> 0;
    }
    let a = h0;
    let b = h1;
    let c = h2;
    let d = h3;
    let e = h4;
    let f = h5;
    let g = h6;
    let h = h7;
    for (let i = 0; i < 64; i++) {
      const S1 = rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25);
      const ch = (e & f) ^ (~e & g);
      const temp1 = (h + S1 + ch + SHA256_K[i] + w[i]) >>> 0;
      const S0 = rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22);
      const maj = (a & b) ^ (a & c) ^ (b & c);
      const temp2 = (S0 + maj) >>> 0;
      h = g;
      g = f;
      f = e;
      e = (d + temp1) >>> 0;
      d = c;
      c = b;
      b = a;
      a = (temp1 + temp2) >>> 0;
    }
    h0 = (h0 + a) >>> 0;
    h1 = (h1 + b) >>> 0;
    h2 = (h2 + c) >>> 0;
    h3 = (h3 + d) >>> 0;
    h4 = (h4 + e) >>> 0;
    h5 = (h5 + f) >>> 0;
    h6 = (h6 + g) >>> 0;
    h7 = (h7 + h) >>> 0;
  }

  const out = new Uint8Array(32);
  const outView = new DataView(out.buffer);
  outView.setUint32(0, h0, false);
  outView.setUint32(4, h1, false);
  outView.setUint32(8, h2, false);
  outView.setUint32(12, h3, false);
  outView.setUint32(16, h4, false);
  outView.setUint32(20, h5, false);
  outView.setUint32(24, h6, false);
  outView.setUint32(28, h7, false);
  return out;
}

function hmacSha256Pure(key: Uint8Array, msg: Uint8Array): Uint8Array {
  const k = key.length > 64 ? sha256BytesPure(key) : key;
  const ipad = new Uint8Array(64 + msg.length);
  const opad = new Uint8Array(64 + 32);
  for (let i = 0; i < 64; i++) {
    const kb = i < k.length ? k[i] : 0;
    ipad[i] = kb ^ 0x36;
    opad[i] = kb ^ 0x5c;
  }
  ipad.set(msg, 64);
  opad.set(sha256BytesPure(ipad), 64);
  return sha256BytesPure(opad);
}

export function pbkdf2Sha256Pure(
  password: string,
  salt: Uint8Array,
  iterations: number,
  keyLenBytes: number = 32,
): Uint8Array {
  const passBytes = new TextEncoder().encode(password);
  const dk = new Uint8Array(keyLenBytes);
  const blockCount = Math.ceil(keyLenBytes / 32);
  const saltBlock = new Uint8Array(salt.length + 4);
  saltBlock.set(salt, 0);
  const view = new DataView(saltBlock.buffer);

  let offset = 0;
  for (let block = 1; block <= blockCount; block++) {
    view.setUint32(salt.length, block, false);
    let u = hmacSha256Pure(passBytes, saltBlock);
    const t = new Uint8Array(u);
    for (let iter = 1; iter < iterations; iter++) {
      u = hmacSha256Pure(passBytes, u);
      for (let j = 0; j < 32; j++) {
        t[j] ^= u[j];
      }
    }
    const take = Math.min(32, keyLenBytes - offset);
    dk.set(t.subarray(0, take), offset);
    offset += take;
  }
  return dk;
}

function toHex(bytes: Uint8Array): string {
  return [...bytes].map((b) => b.toString(16).padStart(2, '0')).join('');
}

function fromHex(hex: string): Uint8Array | null {
  if (!/^[0-9a-f]+$/i.test(hex) || hex.length % 2 !== 0) return null;
  const out = new Uint8Array(hex.length / 2);
  for (let i = 0; i < out.length; i++) {
    out[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  }
  return out;
}

export function constantTimeEqual(a: string, b: string): boolean {
  const maxLen = Math.max(a.length, b.length);
  let diff = a.length ^ b.length;
  for (let i = 0; i < maxLen; i++) {
    const ca = i < a.length ? a.charCodeAt(i) : 0;
    const cb = i < b.length ? b.charCodeAt(i) : 0;
    diff |= ca ^ cb;
  }
  return diff === 0;
}

export async function sha256Hex(input: string): Promise<string> {
  const bytes = new TextEncoder().encode(input);
  if (globalThis.crypto?.subtle) {
    try {
      const buf = await globalThis.crypto.subtle.digest('SHA-256', bytes);
      return toHex(new Uint8Array(buf));
    } catch {
      // Fall through to pure-JS SHA-256 when subtle rejects in restricted contexts
    }
  }
  return toHex(sha256BytesPure(bytes));
}

// Legacy SHA-256 helper retained strictly for verifying pre-existing PIN hashes before auto-upgrading.
export async function hashPin(role: string, pin: string): Promise<string> {
  return sha256Hex('qlt:' + (role ? role + ':' : '') + pin);
}

async function derivePbkdf2Bits(
  pin: string,
  salt: Uint8Array,
  iterations: number,
  keyLenBits: number,
): Promise<Uint8Array> {
  if (globalThis.crypto?.subtle) {
    try {
      const keyMaterial = await globalThis.crypto.subtle.importKey(
        'raw',
        new TextEncoder().encode(pin),
        'PBKDF2',
        false,
        ['deriveBits'],
      );
      const saltCopy = new Uint8Array(salt.byteLength);
      saltCopy.set(salt);
      const derived = await globalThis.crypto.subtle.deriveBits(
        { name: 'PBKDF2', salt: saltCopy, iterations, hash: 'SHA-256' },
        keyMaterial,
        keyLenBits,
      );
      return new Uint8Array(derived);
    } catch {
      // Fall through to pure-JS PBKDF2-SHA256
    }
  }
  return pbkdf2Sha256Pure(pin, salt, iterations, Math.ceil(keyLenBits / 8));
}

export async function hashPinSecure(pin: string): Promise<string> {
  const salt = new Uint8Array(SALT_BYTES);
  crypto.getRandomValues(salt);
  const derived = await derivePbkdf2Bits(pin, salt, PBKDF2_ITERATIONS, 256);
  return `${PBKDF2_PREFIX}$${PBKDF2_ITERATIONS}$${toHex(salt)}$${toHex(derived)}`;
}

export function needsHashUpgrade(storedHash: string): boolean {
  return Boolean(storedHash && !storedHash.startsWith(`${PBKDF2_PREFIX}$`));
}

export async function verifyPin(
  role: string,
  inputPin: string,
  storedHash: string,
): Promise<boolean> {
  if (!storedHash || !inputPin) return false;

  if (storedHash.startsWith(`${PBKDF2_PREFIX}$`)) {
    const parts = storedHash.split('$');
    if (parts.length !== 4) return false;
    const iterations = Number(parts[1]);
    const salt = fromHex(parts[2]);
    const expectedHex = parts[3];
    if (!Number.isFinite(iterations) || iterations < 10_000 || !salt || !expectedHex) {
      return false;
    }
    const derived = await derivePbkdf2Bits(inputPin, salt, iterations, expectedHex.length * 4);
    return constantTimeEqual(toHex(derived), expectedHex);
  }

  // Legacy unsalted SHA-256 verification for smooth backwards compatibility
  const [roleHash, legacyHash] = await Promise.all([
    hashPin(role, inputPin),
    hashPin('', inputPin),
  ]);
  return constantTimeEqual(storedHash, roleHash) || constantTimeEqual(storedHash, legacyHash);
}
