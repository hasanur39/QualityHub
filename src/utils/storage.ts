import type { QualityHubData } from '../types';
import { INITIAL_DATA } from '../data/initialData';
import { normalizeData, serializeData } from './qualityLogic';
import {
  decryptLocalData,
  encryptLocalData,
  getDeviceVaultKey,
  isEncryptedVaultEnvelope,
} from './dataVault';

export const DATA_STORAGE_KEY = 'qlt-data';
export const CACHE_STORAGE_KEY = 'qlt-cache';

let memoryStoredData: QualityHubData | null = null;
let memoryDirty = false;
let vaultReady = false;
let pendingWriteChain: Promise<void> = Promise.resolve();

export function hasEncryptedVaultEnvelope(): boolean {
  return (
    isEncryptedVaultEnvelope(lsGet(DATA_STORAGE_KEY)) ||
    isEncryptedVaultEnvelope(lsGet(CACHE_STORAGE_KEY))
  );
}

export function lsGet(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

export function lsSet(key: string, value: string): void {
  try {
    localStorage.setItem(key, value);
  } catch {
    // Ignore storage quota / privacy errors
  }
}

export function ssGet(key: string): string | null {
  try {
    return sessionStorage.getItem(key);
  } catch {
    return null;
  }
}

export function ssSet(key: string, value: string | null): void {
  try {
    if (value === null) {
      sessionStorage.removeItem(key);
    } else {
      sessionStorage.setItem(key, value);
    }
  } catch {
    // Ignore storage errors
  }
}

export function loadStoredData(): QualityHubData {
  if (memoryStoredData) {
    return memoryStoredData;
  }
  const base = normalizeData(structuredClone(INITIAL_DATA));
  try {
    const saved = lsGet(DATA_STORAGE_KEY);
    if (saved && !isEncryptedVaultEnvelope(saved)) {
      const parsed = JSON.parse(saved);
      if (parsed && (parsed.sections || parsed.teams)) {
        return normalizeData(parsed);
      }
    }
    const cached = lsGet(CACHE_STORAGE_KEY);
    if (cached && !isEncryptedVaultEnvelope(cached)) {
      const parsedCache = JSON.parse(cached);
      if (parsedCache && parsedCache.upd && parsedCache.upd > base.upd) {
        return normalizeData(parsedCache);
      }
    }
  } catch {
    // Fall back to initial data
  }
  return base;
}

function enqueueEncryptedWrite(json: string): void {
  pendingWriteChain = pendingWriteChain
    .then(async () => {
      const encrypted = await encryptLocalData(json);
      if (encrypted) {
        lsSet(DATA_STORAGE_KEY, encrypted);
        lsSet(CACHE_STORAGE_KEY, encrypted);
        vaultReady = true;
      }
    })
    .catch(() => {
      // Keep in-memory state safely if vault write fails
    });
}

export function saveStoredData(data: QualityHubData): void {
  const json = serializeData(data);
  memoryStoredData = data;
  memoryDirty = true;

  const canUseAsyncVault =
    typeof globalThis.crypto?.subtle !== 'undefined' &&
    typeof globalThis.indexedDB !== 'undefined' &&
    globalThis.indexedDB !== null;

  if (canUseAsyncVault) {
    enqueueEncryptedWrite(json);
    // Keep plaintext out of localStorage once the device vault is active
    if (vaultReady) return;
    // Also skip leaving plaintext behind when an encrypted envelope already exists
    const existing = lsGet(DATA_STORAGE_KEY);
    if (isEncryptedVaultEnvelope(existing)) return;
  }

  lsSet(DATA_STORAGE_KEY, json);
  lsSet(CACHE_STORAGE_KEY, json);
}

/**
 * Unlocks the non-extractable device AES-256-GCM key, decrypts persisted
 * data on boot, and auto-migrates any legacy plaintext localStorage snapshot
 * into ciphertext so staff records are never stored readable on disk.
 */
export async function hydrateEncryptedStorage(): Promise<QualityHubData | null> {
  const key = await getDeviceVaultKey();
  if (!key) return null;
  vaultReady = true;

  // Only flush in-memory state over persisted storage when an explicit write happened this session
  if (memoryDirty && memoryStoredData) {
    enqueueEncryptedWrite(serializeData(memoryStoredData));
    await pendingWriteChain;
    return memoryStoredData;
  }

  const rawData = lsGet(DATA_STORAGE_KEY);
  if (rawData && isEncryptedVaultEnvelope(rawData)) {
    const decrypted = await decryptLocalData(rawData);
    if (decrypted) {
      try {
        const parsed = JSON.parse(decrypted);
        if (parsed && (parsed.sections || parsed.teams)) {
          const normalized = normalizeData(parsed);
          memoryStoredData = normalized;
          return normalized;
        }
      } catch {
        // Fall through to cache check
      }
    }
  }

  const rawCache = lsGet(CACHE_STORAGE_KEY);
  if (rawCache && isEncryptedVaultEnvelope(rawCache)) {
    const decryptedCache = await decryptLocalData(rawCache);
    if (decryptedCache) {
      try {
        const parsedCache = JSON.parse(decryptedCache);
        if (parsedCache && (parsedCache.sections || parsedCache.teams)) {
          const normalized = normalizeData(parsedCache);
          memoryStoredData = normalized;
          return normalized;
        }
      } catch {
        // Fall through to legacy migration
      }
    }
  }

  // One-way migration from legacy plaintext JSON -> AES-256-GCM ciphertext
  if (rawData && !isEncryptedVaultEnvelope(rawData)) {
    try {
      const parsed = JSON.parse(rawData);
      if (parsed && (parsed.sections || parsed.teams)) {
        const normalized = normalizeData(parsed);
        memoryStoredData = normalized;
        enqueueEncryptedWrite(serializeData(normalized));
        await pendingWriteChain;
        return normalized;
      }
    } catch {
      // Ignore corrupt legacy entry
    }
  }

  // Encrypt initial state on fresh installs so localStorage starts sealed
  const fresh = loadStoredData();
  memoryStoredData = fresh;
  enqueueEncryptedWrite(serializeData(fresh));
  await pendingWriteChain;
  return null;
}

export function clearMemoryStoredDataForTest(): void {
  memoryStoredData = null;
  memoryDirty = false;
  vaultReady = false;
}
