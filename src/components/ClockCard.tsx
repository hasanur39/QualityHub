import { useEffect, useState } from 'react';
import type { CSSProperties } from 'react';
import type { ClockStyle, Lang } from '../types';
import { WEEKDAYS_SHORT, fmtNum, tr } from '../i18n/translations';
import { getLocale } from '../utils/date';
import {
  WEATHER_REFRESH_MS,
  buildClockAtmosphereDisplay,
  fetchBangladeshWeather,
  formatClockPeriod,
  loadCachedBangladeshWeather,
  resolveClockSceneEffects,
  type BangladeshWeather,
} from '../utils/clockAtmosphere';

interface ClockCardProps {
  lang: Lang;
  online: boolean;
  clockStyle: ClockStyle;
  onToggleClockStyle: () => void;
}

const WALLPAPER_SRC =
  typeof __WALLPAPER_DATA_URL__ !== 'undefined' && __WALLPAPER_DATA_URL__
    ? __WALLPAPER_DATA_URL__
    : './clock-wallpaper-hd.jpg';

const RAIN_BORDER_IMPACTS = [
  { left: '9%', delay: '0s', dur: '1.05s' },
  { left: '21%', delay: '0.32s', dur: '0.92s' },
  { left: '34%', delay: '0.68s', dur: '1.12s' },
  { left: '47%', delay: '0.14s', dur: '0.98s' },
  { left: '60%', delay: '0.52s', dur: '1.08s' },
  { left: '72%', delay: '0.24s', dur: '0.94s' },
  { left: '84%', delay: '0.78s', dur: '1.04s' },
  { left: '93%', delay: '0.44s', dur: '0.96s' },
];

const FLOCK_BIRDS = [
  { id: 0, dx: 0, dy: 0, scale: 1, delay: '0s' },
  { id: 1, dx: 14, dy: -5, scale: 0.88, delay: '-0.25s' },
  { id: 2, dx: 26, dy: 2, scale: 0.78, delay: '-0.5s' },
  { id: 3, dx: 38, dy: -3, scale: 0.68, delay: '-0.18s' },
  { id: 4, dx: 49, dy: 4, scale: 0.58, delay: '-0.42s' },
];

export function ClockCard({ lang, online, clockStyle, onToggleClockStyle }: ClockCardProps) {
  const [now, setNow] = useState(() => new Date());
  const [weather, setWeather] = useState<BangladeshWeather | null>(() => loadCachedBangladeshWeather());

  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    if (!online) return;
    let active = true;
    let ctrl = new AbortController();

    const refreshWeather = async () => {
      ctrl.abort();
      ctrl = new AbortController();
      const fresh = await fetchBangladeshWeather(ctrl.signal);
      if (active && fresh) {
        setWeather(fresh);
      }
    };

    void refreshWeather();
    const refreshId = window.setInterval(() => {
      void refreshWeather();
    }, WEATHER_REFRESH_MS);

    const onVisibility = () => {
      if (document.visibilityState === 'visible') {
        const cached = loadCachedBangladeshWeather();
        if (!cached || Date.now() - cached.fetchedAt >= WEATHER_REFRESH_MS) {
          void refreshWeather();
        }
      }
    };
    document.addEventListener('visibilitychange', onVisibility);

    return () => {
      active = false;
      ctrl.abort();
      window.clearInterval(refreshId);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [online]);

  const loc = getLocale(lang);
  const sc = now.getSeconds();
  const h24 = now.getHours();
  const h12 = String(h24 % 12 || 12).padStart(2, '0');
  const min = String(now.getMinutes()).padStart(2, '0');
  const sec = String(sc).padStart(2, '0');
  const period = formatClockPeriod(h24, lang);

  const digTime = `${fmtNum(`${h12}:${min}:${sec}`, lang)} ${period}`;
  const anaTime = fmtNum(`${h12}:${min}`, lang);
  const dd = `${fmtNum(
    `${String(now.getDate()).padStart(2, '0')}/${String(now.getMonth() + 1).padStart(2, '0')}`,
    lang,
  )} ${WEEKDAYS_SHORT[lang][now.getDay()]}`;

  const fullDate = now.toLocaleDateString(loc, {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });

  const wx = buildClockAtmosphereDisplay(now, weather, online, lang);
  const fx = resolveClockSceneEffects(wx);
  const showNightSky = wx.skyPhase === 'night' && !wx.isRaining;

  return (
    <div
      className={`c clk clk--${wx.skyPhase} clk--${wx.weatherKind}`}
      id="clkbox"
      data-sky={wx.skyPhase}
      data-weather={wx.weatherKind}
    >
      <div className="clk-scene" aria-hidden="true">
        <img
          className="clk-bg"
          src={WALLPAPER_SRC}
          alt=""
          referrerPolicy="no-referrer"
        />
        <div className="clk-sky" />

        {fx.thunderBehind ? (
          <div className="clk-thunder">
            <div className="clk-thunder-flash" />
            <svg className="clk-bolt" viewBox="0 0 64 88" shapeRendering="geometricPrecision">
              <path
                d="M36 2 L22 36 L34 38 L18 82 L46 42 L33 40 Z"
                fill="rgba(225, 240, 255, 0.96)"
              />
              <path
                d="M34 38 L48 56 L40 58 L50 74"
                fill="none"
                stroke="rgba(195, 224, 255, 0.8)"
                strokeWidth="2.1"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </div>
        ) : null}

        {fx.sunShining ? (
          <div className="clk-sun-wrap">
            <div className="clk-sun-rays" />
            <div className="clk-sun" />
          </div>
        ) : null}

        {showNightSky ? (
          <>
            <div className="clk-stars" />
            <svg className="clk-moon" viewBox="0 0 24 24" shapeRendering="geometricPrecision">
              <path
                d="M15.8 3.2a8.4 8.4 0 1 0 5 15.1A9.2 9.2 0 0 1 15.8 3.2Z"
                fill="#eef4ff"
              />
            </svg>
          </>
        ) : null}

        {fx.dayBirds || fx.eveningNestBirds ? (
          <div
            className={`clk-birds ${fx.eveningNestBirds ? 'clk-birds--dusk' : 'clk-birds--day'}`}
          >
            {FLOCK_BIRDS.map((b) => (
              <svg
                key={b.id}
                className="clk-bird"
                style={
                  {
                    '--bx': `${b.dx}px`,
                    '--by': `${b.dy}px`,
                    '--bs': b.scale,
                    '--bd': b.delay,
                  } as CSSProperties
                }
                viewBox="0 0 24 14"
                shapeRendering="geometricPrecision"
              >
                <g className="clk-bird-wings">
                  <path
                    d="M1 8 Q6.5 2 12 7.5 Q17.5 2 23 8 Q17.5 5.5 12 9.5 Q6.5 5.5 1 8 Z"
                    fill="currentColor"
                  />
                </g>
              </svg>
            ))}
          </div>
        ) : null}

        {fx.lanternFlicker ? (
          <div className="clk-lantern clk-lantern--on" data-lantern="on">
            <span className="clk-lantern-halo" />
            <span className="clk-lantern-flame" />
            <span className="clk-lantern-reflect" />
          </div>
        ) : (
          <div className="clk-lantern clk-lantern--off" data-lantern="off">
            <span className="clk-lantern-unlit" />
            <span className="clk-lantern-unlit-reflect" />
          </div>
        )}

        {fx.rainDrops ? <div className="clk-rain" /> : null}
        <div className="clk-scrim" />
      </div>

      <button
        className="sm ckb"
        type="button"
        onClick={onToggleClockStyle}
        aria-label={tr(lang, 'clockStyleAria')}
      >
        ◐
      </button>

      <div className="clk-fg">
        <div id="ck">
          {clockStyle === 'dig' ? (
            <>
              <div id="clk">{digTime}</div>
              <div id="dt">{fullDate}</div>
            </>
          ) : (
            <div className="dial-wrap">
              <svg
                className="dial"
                viewBox="0 0 100 100"
                shapeRendering="geometricPrecision"
                textRendering="geometricPrecision"
                role="img"
                aria-label={tr(lang, 'analogClockAria')}
              >
                <circle
                  cx="50"
                  cy="50"
                  r="48.5"
                  fill="var(--clk-dial)"
                  stroke="var(--clk-dial-bd)"
                  strokeWidth="1.5"
                />
                {Array.from({ length: 60 }, (_, i) => {
                  const a = (i * Math.PI) / 30;
                  const r1 = i % 5 ? 41 : 38;
                  const r2 = 46;
                  return (
                    <line
                      key={i}
                      x1={(50 + r1 * Math.sin(a)).toFixed(1)}
                      y1={(50 - r1 * Math.cos(a)).toFixed(1)}
                      x2={(50 + r2 * Math.sin(a)).toFixed(1)}
                      y2={(50 - r2 * Math.cos(a)).toFixed(1)}
                      stroke={i <= sc ? 'var(--clk-tick-on)' : 'var(--clk-tick-off)'}
                      strokeWidth={i % 5 ? 1.4 : 2}
                      strokeLinecap="round"
                    />
                  );
                })}
                <text x="50" y="33" fontSize="7.5" fill="var(--clk-dial-mut)" textAnchor="middle">
                  {dd}
                </text>
                <text x="50" y="56" fontSize="20" fontWeight="800" fill="var(--clk-dial-tx)" textAnchor="middle">
                  {anaTime}
                </text>
                <text x="50" y="68" fontSize="7" fill="var(--clk-dial-mut)" textAnchor="middle">
                  {period}
                </text>
              </svg>
            </div>
          )}
        </div>

        <div className="clk-wx" id="clkwx">
          {fx.rainDrops ? (
            <div className="clk-wx-rain" aria-hidden="true">
              <div className="clk-wx-puddle" />
              {RAIN_BORDER_IMPACTS.map((drop, i) => (
                <span
                  key={i}
                  className="clk-splash"
                  style={
                    {
                      left: drop.left,
                      '--sd': drop.delay,
                      '--sr': drop.dur,
                    } as CSSProperties
                  }
                >
                  <span className="clk-drop-in" />
                  <span className="clk-splash-ring" />
                  <span className="clk-bounce-a" />
                  <span className="clk-bounce-b" />
                </span>
              ))}
            </div>
          ) : null}
          <span className="clk-wx-main">
            <span aria-hidden="true">{wx.glyph}</span>
            <span>{wx.primaryText}</span>
          </span>
          <span className="clk-wx-loc">{wx.locationText}</span>
        </div>
      </div>
    </div>
  );
}
