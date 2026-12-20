import type { Lang } from '../types';
import { fmtNum, tr } from '../i18n/translations';
import { lsGet, lsSet } from './storage';

export type SkyPhase = 'dawn' | 'day' | 'dusk' | 'night';
export type WeatherKind = 'clear' | 'partly-cloudy' | 'cloudy' | 'fog' | 'rain' | 'storm';

export interface BangladeshWeather {
  tempC: number;
  code: number;
  kind: WeatherKind;
  fetchedAt: number;
}

export const BD_WEATHER_CACHE_KEY = 'qh-bd-weather';
export const WEATHER_REFRESH_MS = 15 * 60 * 1000;
export const WEATHER_FRESH_MS = 2 * 60 * 60 * 1000;

// Savar / Dhaka, Bangladesh coordinates (SSL Genda)
const BD_WEATHER_URL =
  'https://api.open-meteo.com/v1/forecast?latitude=23.8483&longitude=90.2667&current=temperature_2m,weather_code&timezone=Asia%2FDhaka';

/**
 * Resolves sky phase strictly from local clock hours so sunny day, dawn, dusk,
 * and night visuals work reliably both offline and online.
 */
export function resolveSkyPhase(now: Date): SkyPhase {
  const hourDecimal = now.getHours() + now.getMinutes() / 60;
  if (hourDecimal >= 5 && hourDecimal < 6.75) return 'dawn';
  if (hourDecimal >= 6.75 && hourDecimal < 16.75) return 'day';
  if (hourDecimal >= 16.75 && hourDecimal < 18.25) return 'dusk';
  return 'night';
}

export function mapWmoToWeatherKind(code: number): WeatherKind {
  if (code === 0 || code === 1) return 'clear';
  if (code === 2) return 'partly-cloudy';
  if (code === 3) return 'cloudy';
  if (code === 45 || code === 48) return 'fog';
  if (
    (code >= 51 && code <= 67) ||
    (code >= 80 && code <= 82)
  ) {
    return 'rain';
  }
  if (code === 95 || code === 96 || code === 99) return 'storm';
  return 'clear';
}

export function loadCachedBangladeshWeather(nowMs: number = Date.now()): BangladeshWeather | null {
  try {
    const raw = lsGet(BD_WEATHER_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<BangladeshWeather>;
    if (
      typeof parsed?.tempC !== 'number' ||
      typeof parsed?.code !== 'number' ||
      typeof parsed?.fetchedAt !== 'number' ||
      !parsed.kind
    ) {
      return null;
    }
    if (nowMs - parsed.fetchedAt > WEATHER_FRESH_MS) return null;
    return {
      tempC: parsed.tempC,
      code: parsed.code,
      kind: parsed.kind,
      fetchedAt: parsed.fetchedAt,
    };
  } catch {
    return null;
  }
}

export function saveCachedBangladeshWeather(wx: BangladeshWeather): void {
  try {
    lsSet(BD_WEATHER_CACHE_KEY, JSON.stringify(wx));
  } catch {
    // Ignore storage quota issues
  }
}

export async function fetchBangladeshWeather(signal?: AbortSignal): Promise<BangladeshWeather | null> {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return null;
  }
  const controller = new AbortController();
  const timeoutId = globalThis.setTimeout(() => controller.abort(), 7000);
  const onExternalAbort = () => controller.abort();
  signal?.addEventListener('abort', onExternalAbort, { once: true });

  try {
    const res = await fetch(BD_WEATHER_URL, {
      cache: 'no-store',
      signal: controller.signal,
    });
    if (!res.ok) return null;
    const json = (await res.json()) as {
      current?: { temperature_2m?: number; weather_code?: number };
    };
    const temp = json?.current?.temperature_2m;
    const code = json?.current?.weather_code;
    if (typeof temp !== 'number' || typeof code !== 'number') return null;

    const wx: BangladeshWeather = {
      tempC: Math.round(temp),
      code,
      kind: mapWmoToWeatherKind(code),
      fetchedAt: Date.now(),
    };
    saveCachedBangladeshWeather(wx);
    return wx;
  } catch {
    return null;
  } finally {
    globalThis.clearTimeout(timeoutId);
    signal?.removeEventListener('abort', onExternalAbort);
  }
}

export interface ClockAtmosphereDisplay {
  skyPhase: SkyPhase;
  isRaining: boolean;
  isStorm: boolean;
  isCloudy: boolean;
  weatherKind: WeatherKind;
  glyph: string;
  primaryText: string;
  locationText: string;
}

export function buildClockAtmosphereDisplay(
  now: Date,
  weather: BangladeshWeather | null,
  online: boolean,
  lang: Lang,
  nowMs: number = Date.now(),
): ClockAtmosphereDisplay {
  const skyPhase = resolveSkyPhase(now);
  const freshWeather = weather && nowMs - weather.fetchedAt <= WEATHER_FRESH_MS ? weather : null;
  const weatherKind: WeatherKind = freshWeather ? freshWeather.kind : 'clear';
  const isRaining = weatherKind === 'rain' || weatherKind === 'storm';
  const isStorm = weatherKind === 'storm';
  const isCloudy =
    weatherKind === 'cloudy' || weatherKind === 'partly-cloudy' || weatherKind === 'fog';

  let condText: string;
  let glyph: string;

  if (freshWeather) {
    switch (weatherKind) {
      case 'storm':
        condText = tr(lang, 'wxStorm');
        glyph = '⛈';
        break;
      case 'rain':
        condText = tr(lang, 'wxRain');
        glyph = '🌧';
        break;
      case 'fog':
        condText = tr(lang, 'wxFog');
        glyph = '🌫';
        break;
      case 'cloudy':
        condText = tr(lang, 'wxCloudy');
        glyph = '☁';
        break;
      case 'partly-cloudy':
        condText = tr(lang, 'wxPartlyCloudy');
        glyph = skyPhase === 'night' ? '☁' : '⛅';
        break;
      default:
        if (skyPhase === 'night') {
          condText = tr(lang, 'wxClearNight');
          glyph = '🌙';
        } else if (skyPhase === 'dawn') {
          condText = tr(lang, 'wxDawn');
          glyph = '🌅';
        } else if (skyPhase === 'dusk') {
          condText = tr(lang, 'wxDusk');
          glyph = '🌇';
        } else {
          condText = tr(lang, 'wxClearDay');
          glyph = '☀';
        }
        break;
    }
  } else {
    if (skyPhase === 'night') {
      condText = tr(lang, 'wxClearNight');
      glyph = '🌙';
    } else if (skyPhase === 'dawn') {
      condText = tr(lang, 'wxDawn');
      glyph = '🌅';
    } else if (skyPhase === 'dusk') {
      condText = tr(lang, 'wxDusk');
      glyph = '🌇';
    } else {
      condText = tr(lang, 'wxClearDay');
      glyph = '☀';
    }
  }

  const primaryText = freshWeather
    ? `${fmtNum(freshWeather.tempC, lang)}${tr(lang, 'wxTempUnit')} · ${condText}`
    : condText;

  const locationText = online
    ? tr(lang, 'bdCountry')
    : `${tr(lang, 'bdCountry')} · ${tr(lang, 'wxOffline')}`;

  return {
    skyPhase,
    isRaining,
    isStorm,
    isCloudy,
    weatherKind,
    glyph,
    primaryText,
    locationText,
  };
}

export function formatClockPeriod(hours24: number, lang: Lang): string {
  return hours24 >= 12 ? tr(lang, 'pmLabel') : tr(lang, 'amLabel');
}

export interface ClockSceneEffects {
  sunShining: boolean;
  dayBirds: boolean;
  eveningNestBirds: boolean;
  rainDrops: boolean;
  thunderBehind: boolean;
  lanternFlicker: boolean;
}

export function resolveClockSceneEffects(
  wx: Pick<ClockAtmosphereDisplay, 'skyPhase' | 'isRaining' | 'isStorm' | 'isCloudy'>,
): ClockSceneEffects {
  const sunShining = (wx.skyPhase === 'day' || wx.skyPhase === 'dawn') && !wx.isRaining && !wx.isCloudy;
  const dayBirds = (wx.skyPhase === 'day' || wx.skyPhase === 'dawn') && !wx.isRaining;
  const eveningNestBirds = wx.skyPhase === 'dusk' && !wx.isRaining;
  const rainDrops = wx.isRaining;
  const thunderBehind = wx.isRaining;
  const lanternFlicker = wx.skyPhase === 'night';
  return {
    sunShining,
    dayBirds,
    eveningNestBirds,
    rainDrops,
    thunderBehind,
    lanternFlicker,
  };
}

export type ClockVibe = 'sunny' | 'night' | 'winter' | 'rain';

/**
 * Resolves a single minimal background vibe for the ClockCard from current
 * weather and Bangladesh local time/season. Works offline and online.
 */
export function resolveClockVibe(
  now: Date,
  wx: Pick<ClockAtmosphereDisplay, 'skyPhase' | 'weatherKind'>,
  weather: BangladeshWeather | null,
): ClockVibe {
  if (wx.weatherKind === 'rain' || wx.weatherKind === 'storm') return 'rain';
  if (wx.skyPhase === 'night') return 'night';
  const month = now.getMonth();
  const isWinterSeason = month === 11 || month === 0 || month === 1;
  const isCoolTemp = weather !== null && weather.tempC <= 21;
  if (isWinterSeason || isCoolTemp || wx.weatherKind === 'fog') return 'winter';
  return 'sunny';
}

