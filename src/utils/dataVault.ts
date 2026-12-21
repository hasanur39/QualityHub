const VAULT_DB_NAME = 'qualityhub-vault';
const VAULT_STORE_NAME = 'keys';
const VAULT_KEY_ID = 'device-aes256-v1';
export const VAULT_ENVELOPE_PREFIX = 'qh-vault:v1$';

export const ENCRYPTED_BACKUP_FORMAT = 'qualityhub-encrypted-backup';
export const BACKUP_KDF_ITERATIONS = 150_000;

export interface EncryptedBackupEnvelope {
  format: typeof ENCRYPTED_BACKUP_FORMAT;
  v: 1;
  alg: 'AES-256-GCM';
  kdf: 'PBKDF2-SHA256';
  iter: number;
  salt: string;
  iv: string;
  ct: string;
}

function bytesToBase64(bytes: Uint8Array): string {
  if (typeof Buffer !== 'undefined') {
    return Buffer.from(bytes).toString('base64');
  }
  let bin = '';
  for (let i = 0; i < bytes.length; i += 0x8000) {
    bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  }
  return btoa(bin);
}

function base64ToBytes(b64: string): Uint8Array {
  if (typeof Buffer !== 'undefined') {
    return new Uint8Array(Buffer.from(b64, 'base64'));
  }
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) {
    out[i] = bin.charCodeAt(i);
  }
  return out;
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

function toArrayBuffer(view: Uint8Array): ArrayBuffer {
  const copy = new Uint8Array(view.byteLength);
  copy.set(view);
  return copy.buffer;
}

function hasSubtleAes(): boolean {
  return Boolean(globalThis.crypto && globalThis.crypto.subtle);
}

function hasIndexedDb(): boolean {
  return typeof globalThis.indexedDB !== 'undefined' && globalThis.indexedDB !== null;
}

let cachedDeviceKeyPromise: Promise<CryptoKey | null> | null = null;

function openVaultDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = globalThis.indexedDB.open(VAULT_DB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(VAULT_STORE_NAME)) {
        db.createObjectStore(VAULT_STORE_NAME);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error('Unable to open key vault'));
  });
}

function readKeyFromDb(db: IDBDatabase): Promise<CryptoKey | null> {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(VAULT_STORE_NAME, 'readonly');
    const store = tx.objectStore(VAULT_STORE_NAME);
    const req = store.get(VAULT_KEY_ID);
    req.onsuccess = () => {
      const val = req.result;
      resolve(val && typeof val === 'object' ? (val as CryptoKey) : null);
    };
    req.onerror = () => reject(req.error || new Error('Failed to read device key'));
  });
}

function writeKeyToDb(db: IDBDatabase, key: CryptoKey): Promise<void> {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(VAULT_STORE_NAME, 'readwrite');
    const store = tx.objectStore(VAULT_STORE_NAME);
    const req = store.put(key, VAULT_KEY_ID);
    req.onsuccess = () => resolve();
    req.onerror = () => reject(req.error || new Error('Failed to store device key'));
  });
}

/**
 * Loads or creates a non-extractable AES-256-GCM key bound to this browser/device
 * profile in IndexedDB. Raw key bytes can never be exported by JavaScript.
 */
export function getDeviceVaultKey(): Promise<CryptoKey | null> {
  if (!hasSubtleAes() || !hasIndexedDb()) return Promise.resolve(null);
  if (cachedDeviceKeyPromise) return cachedDeviceKeyPromise;

  cachedDeviceKeyPromise = (async () => {
    try {
      const db = await openVaultDb();
      let key = await readKeyFromDb(db);
      if (!key) {
        key = await globalThis.crypto.subtle.generateKey(
          { name: 'AES-GCM', length: 256 },
          false, // non-extractable!
          ['encrypt', 'decrypt'],
        );
        await writeKeyToDb(db, key);
      }
      db.close();
      return key;
    } catch {
      cachedDeviceKeyPromise = null;
      return null;
    }
  })();

  return cachedDeviceKeyPromise;
}

export function isEncryptedVaultEnvelope(raw: string | null | undefined): boolean {
  return typeof raw === 'string' && raw.startsWith(VAULT_ENVELOPE_PREFIX);
}

export async function encryptWithKey(plainText: string, key: CryptoKey, aad: string): Promise<string> {
  const iv = new Uint8Array(12);
  globalThis.crypto.getRandomValues(iv);
  const encoded = new TextEncoder().encode(plainText);
  const cipherBuf = await globalThis.crypto.subtle.encrypt(
    {
      name: 'AES-GCM',
      iv: toArrayBuffer(iv),
      additionalData: toArrayBuffer(new TextEncoder().encode(aad)),
      tagLength: 128,
    },
    key,
    toArrayBuffer(encoded),
  );
  return `${VAULT_ENVELOPE_PREFIX}${toHex(iv)}$${bytesToBase64(new Uint8Array(cipherBuf))}`;
}

export async function decryptWithKey(envelope: string, key: CryptoKey, aad: string): Promise<string | null> {
  if (!isEncryptedVaultEnvelope(envelope)) return null;
  const body = envelope.slice(VAULT_ENVELOPE_PREFIX.length);
  const sepIdx = body.indexOf('$');
  if (sepIdx <= 0) return null;
  const iv = fromHex(body.slice(0, sepIdx));
  const ctB64 = body.slice(sepIdx + 1);
  if (!iv || iv.length !== 12 || !ctB64) return null;

  try {
    const cipherBytes = base64ToBytes(ctB64);
    const plainBuf = await globalThis.crypto.subtle.decrypt(
      {
        name: 'AES-GCM',
        iv: toArrayBuffer(iv),
        additionalData: toArrayBuffer(new TextEncoder().encode(aad)),
        tagLength: 128,
      },
      key,
      toArrayBuffer(cipherBytes),
    );
    return new TextDecoder().decode(plainBuf);
  } catch {
    return null;
  }
}

export async function encryptLocalData(plainJson: string): Promise<string | null> {
  const key = await getDeviceVaultKey();
  if (!key) return null;
  return encryptWithKey(plainJson, key, 'qh-local-data-v1');
}

export async function decryptLocalData(envelope: string): Promise<string | null> {
  const key = await getDeviceVaultKey();
  if (!key) return null;
  return decryptWithKey(envelope, key, 'qh-local-data-v1');
}

/* -------------------------------------------------------------------------- */
/*  Password-protected AES-256-GCM backups (PBKDF2-SHA256 + random salt/IV)    */
/* -------------------------------------------------------------------------- */

async function deriveBackupKey(
  passphrase: string,
  salt: Uint8Array,
  iterations: number,
  usage: KeyUsage[],
): Promise<CryptoKey> {
  const baseKey = await globalThis.crypto.subtle.importKey(
    'raw',
    toArrayBuffer(new TextEncoder().encode(passphrase)),
    'PBKDF2',
    false,
    ['deriveKey'],
  );
  return globalThis.crypto.subtle.deriveKey(
    {
      name: 'PBKDF2',
      salt: toArrayBuffer(salt),
      iterations,
      hash: 'SHA-256',
    },
    baseKey,
    { name: 'AES-GCM', length: 256 },
    false,
    usage,
  );
}

export function isEncryptedBackupEnvelope(raw: string): boolean {
  const trimmed = raw.trim();
  if (!trimmed.startsWith('{')) return false;
  try {
    const parsed = JSON.parse(trimmed) as Partial<EncryptedBackupEnvelope>;
    return (
      parsed.format === ENCRYPTED_BACKUP_FORMAT &&
      parsed.v === 1 &&
      parsed.alg === 'AES-256-GCM' &&
      typeof parsed.salt === 'string' &&
      typeof parsed.iv === 'string' &&
      typeof parsed.ct === 'string'
    );
  } catch {
    return false;
  }
}

export async function encryptBackupPayload(plainJson: string, passphrase: string): Promise<string> {
  if (!hasSubtleAes()) {
    throw new Error('Secure encryption is unavailable in this environment.');
  }
  const cleanPass = passphrase.trim();
  if (cleanPass.length < 6) {
    throw new Error('Backup password must be at least 6 characters.');
  }
  const salt = new Uint8Array(16);
  const iv = new Uint8Array(12);
  globalThis.crypto.getRandomValues(salt);
  globalThis.crypto.getRandomValues(iv);

  const key = await deriveBackupKey(cleanPass, salt, BACKUP_KDF_ITERATIONS, ['encrypt']);
  const cipherBuf = await globalThis.crypto.subtle.encrypt(
    {
      name: 'AES-GCM',
      iv: toArrayBuffer(iv),
      additionalData: toArrayBuffer(new TextEncoder().encode('qh-backup-v1')),
      tagLength: 128,
    },
    key,
    toArrayBuffer(new TextEncoder().encode(plainJson)),
  );

  const envelope: EncryptedBackupEnvelope = {
    format: ENCRYPTED_BACKUP_FORMAT,
    v: 1,
    alg: 'AES-256-GCM',
    kdf: 'PBKDF2-SHA256',
    iter: BACKUP_KDF_ITERATIONS,
    salt: toHex(salt),
    iv: toHex(iv),
    ct: bytesToBase64(new Uint8Array(cipherBuf)),
  };
  return JSON.stringify(envelope, null, 2);
}

export async function decryptBackupPayload(rawEnvelope: string, passphrase: string): Promise<string> {
  if (!hasSubtleAes()) {
    throw new Error('Secure decryption is unavailable in this environment.');
  }
  const cleanPass = passphrase.trim();
  if (!cleanPass) {
    throw new Error('Enter the password used to encrypt this backup.');
  }
  const parsed = JSON.parse(rawEnvelope.trim()) as Partial<EncryptedBackupEnvelope>;
  if (
    parsed.format !== ENCRYPTED_BACKUP_FORMAT ||
    parsed.v !== 1 ||
    parsed.alg !== 'AES-256-GCM' ||
    typeof parsed.salt !== 'string' ||
    typeof parsed.iv !== 'string' ||
    typeof parsed.ct !== 'string'
  ) {
    throw new Error('Invalid encrypted backup format.');
  }
  const iterations = typeof parsed.iter === 'number' && parsed.iter >= 10_000 && parsed.iter <= 1_000_000
    ? parsed.iter
    : BACKUP_KDF_ITERATIONS;
  const salt = fromHex(parsed.salt);
  const iv = fromHex(parsed.iv);
  if (!salt || salt.length !== 16 || !iv || iv.length !== 12) {
    throw new Error('Corrupted encrypted backup header.');
  }

  const key = await deriveBackupKey(cleanPass, salt, iterations, ['decrypt']);
  try {
    const cipherBytes = base64ToBytes(parsed.ct);
    const plainBuf = await globalThis.crypto.subtle.decrypt(
      {
        name: 'AES-GCM',
        iv: toArrayBuffer(iv),
        additionalData: toArrayBuffer(new TextEncoder().encode('qh-backup-v1')),
        tagLength: 128,
      },
      key,
      toArrayBuffer(cipherBytes),
    );
    return new TextDecoder().decode(plainBuf);
  } catch {
    throw new Error('Wrong backup password or the file has been modified.');
  }
}
