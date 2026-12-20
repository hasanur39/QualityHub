import { useEffect, useState } from 'react';
import { Clock } from 'lucide-react';
import type { ClockStyle, Lang } from '../types';
import { WEEKDAYS_SHORT, fmtNum, tr } from '../i18n/translations';
import { getLocale } from '../utils/date';
import {
  WEATHER_REFRESH_MS,
  buildClockAtmosphereDisplay,
  fetchBangladeshWeather,
  formatClockPeriod,
  loadCachedBangladeshWeather,
  resolveClockVibe,
  type BangladeshWeather,
} from '../utils/clockAtmosphere';
import { GarmentFloorCrew } from './GarmentFloorCrew';

interface ClockCardProps {
  lang: Lang;
  online: boolean;
  clockStyle: ClockStyle;
  onToggleClockStyle: () => void;
}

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

  const hmText = fmtNum(`${h12}:${min}`, lang);
  const secText = fmtNum(sec, lang);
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
  const vibe = resolveClockVibe(now, wx, weather);

  return (
    <div className={`c clk vibe-${vibe}`} id="clkbox" data-vibe={vibe}>
      <div className="clk-vibe" aria-hidden="true">
        {vibe === 'sunny' ? (
          <>
            <span className="cv-sun-glow" />
            <span className="cv-sun-ring" />
          </>
        ) : vibe === 'night' ? (
          <>
            <span className="cv-moon" />
            <span className="cv-star s1" />
            <span className="cv-star s2" />
            <span className="cv-star s3" />
            <span className="cv-star s4" />
            <span className="cv-star s5" />
          </>
        ) : vibe === 'winter' ? (
          <>
            <span className="cv-mist" />
            <span className="cv-flake f1" />
            <span className="cv-flake f2" />
            <span className="cv-flake f3" />
            <span className="cv-flake f4" />
            <span className="cv-flake f5" />
            <span className="cv-flake f6" />
          </>
        ) : (
          <>
            <span className="cv-rain-haze" />
            <span className="cv-drop d1" />
            <span className="cv-drop d2" />
            <span className="cv-drop d3" />
            <span className="cv-drop d4" />
            <span className="cv-drop d5" />
            <span className="cv-drop d6" />
          </>
        )}
      </div>

      <div className="clk-fg">
        <div id="ck" className={clockStyle === 'ana' ? 'is-ana' : 'is-dig'}>
          {clockStyle === 'dig' ? (
            <div className="clk-dig-stack">
              <div id="clk" className="clk-time-row">
                <span className="clk-hm">{hmText}</span>
                <span className="clk-side">
                  <span className="clk-sec">{secText}</span>
                  <span className="clk-period">{period}</span>
                </span>
              </div>
              <div id="dt">{fullDate}</div>
            </div>
          ) : (
            <div className="dial-wrap">
              <svg
                className="dial"
                viewBox="0 0 120 120"
                shapeRendering="geometricPrecision"
                textRendering="geometricPrecision"
                role="img"
                aria-label={tr(lang, 'analogClockAria')}
              >
                <circle
                  cx="60"
                  cy="60"
                  r="57"
                  fill="var(--clk-dial)"
                  stroke="var(--hero-stitch)"
                  strokeWidth="1.6"
                  strokeDasharray="3.5 2.5"
                />
                <circle
                  cx="60"
                  cy="60"
                  r="43"
                  fill="none"
                  stroke="var(--clk-tick-off)"
                  strokeWidth="0.9"
                />
                {Array.from({ length: 60 }, (_, i) => {
                  const a = (i * Math.PI) / 30;
                  const major = i % 5 === 0;
                  const r1 = major ? 46 : 49.5;
                  const r2 = 54;
                  const active = i <= sc;
                  return (
                    <line
                      key={i}
                      x1={(60 + r1 * Math.sin(a)).toFixed(1)}
                      y1={(60 - r1 * Math.cos(a)).toFixed(1)}
                      x2={(60 + r2 * Math.sin(a)).toFixed(1)}
                      y2={(60 - r2 * Math.cos(a)).toFixed(1)}
                      stroke={active ? 'var(--hero-accent)' : 'var(--clk-tick-off)'}
                      strokeWidth={major ? 2.4 : 1.3}
                      strokeLinecap="round"
                    />
                  );
                })}
                <text
                  x="60"
                  y="42"
                  fontSize="8.8"
                  fontWeight="700"
                  fontFamily="var(--font-body)"
                  fill="var(--hero-mut)"
                  textAnchor="middle"
                >
                  {dd}
                </text>
                <text
                  x="60"
                  y="68"
                  fontSize="21"
                  fontWeight="800"
                  fontFamily="var(--font-display)"
                  fill="var(--hero-tx)"
                  textAnchor="middle"
                >
                  {hmText}
                </text>
                <text
                  x="60"
                  y="83"
                  fontSize="9"
                  fontWeight="700"
                  fontFamily="var(--font-body)"
                  fill="var(--hero-accent)"
                  textAnchor="middle"
                >
                  {period}
                </text>
              </svg>
            </div>
          )}
        </div>

        <GarmentFloorCrew />

        <div className="clk-wx" id="clkwx">
          <span className="clk-wx-main">
            <span aria-hidden="true">{wx.glyph}</span>
            <span>{wx.primaryText}</span>
          </span>
          <span className="clk-wx-loc">{wx.locationText}</span>
        </div>
      </div>

      <button
        className="sm ckb"
        type="button"
        onClick={onToggleClockStyle}
        aria-label={tr(lang, 'clockStyleAria')}
        aria-pressed={clockStyle === 'ana'}
        title={clockStyle === 'dig' ? (lang === 'bn' ? 'অ্যানালগ ঘড়ি' : 'Analog clock') : (lang === 'bn' ? 'ডিজিটাল ঘড়ি' : 'Digital clock')}
      >
        {clockStyle === 'dig' ? (
          <Clock size={14} strokeWidth={2.2} aria-hidden="true" />
        ) : (
          <svg
            width="15"
            height="15"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <rect x="2" y="6" width="20" height="12" rx="3" />
            <circle cx="12" cy="10.2" r="0.9" fill="currentColor" stroke="none" />
            <circle cx="12" cy="13.8" r="0.9" fill="currentColor" stroke="none" />
            <path d="M7.5 10v4" />
            <path d="M16.5 10v4" />
          </svg>
        )}
      </button>
    </div>
  );
}
