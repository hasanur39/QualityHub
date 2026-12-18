import type { QualityHubData } from '../types';
import { INITIAL_DATA } from '../data/initialData';
import { normalizeData, serializeData } from './qualityLogic';

export const DATA_STORAGE_KEY = 'qlt-data';
export const CACHE_STORAGE_KEY = 'qlt-cache';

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
  const base = normalizeData(structuredClone(INITIAL_DATA));
  try {
    const saved = lsGet(DATA_STORAGE_KEY);
    if (saved) {
      const parsed = JSON.parse(saved);
      if (parsed && (parsed.sections || parsed.teams)) {
        return normalizeData(parsed);
      }
    }
    const cached = lsGet(CACHE_STORAGE_KEY);
    if (cached) {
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

export function saveStoredData(data: QualityHubData): void {
  const json = serializeData(data);
  lsSet(DATA_STORAGE_KEY, json);
  lsSet(CACHE_STORAGE_KEY, json);
}
