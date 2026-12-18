import type { BrandConfig, Lang, ThemeId } from '../types';
import { THEMES } from '../data/initialData';
import { tr } from '../i18n/translations';
import { PWAInstallButton } from './PWAInstallButton';
import appLogoUrl from '../assets/app-logo.png';

interface BrandCardProps {
  brand: BrandConfig;
  lang: Lang;
  online: boolean;
  theme: ThemeId;
  themeOpen: boolean;
  activeFactory: string;
  sectionFactory?: string;
  canSwitchFactory?: boolean;
  staffLabel?: string;
  onSelectFactory: (factoryName: string) => void;
  onSwitchStaffGate: () => void;
  onToggleThemeOpen: () => void;
  onSelectTheme: (id: ThemeId) => void;
  onToggleLang: () => void;
}

export function BrandCard({
  brand,
  lang,
  online,
  theme,
  themeOpen,
  activeFactory,
  sectionFactory,
  canSwitchFactory = true,
  staffLabel,
  onSelectFactory,
  onSwitchStaffGate,
  onToggleThemeOpen,
  onSelectTheme,
  onToggleLang,
}: BrandCardProps) {
  const lines: Array<[string, string]> = (
    [
      ['b1', brand.n1],
      ['b2', brand.n2],
      ['b3', brand.n3],
    ] as Array<[string, string]>
  ).filter((x) => Boolean(x[1]));

  const hasCustomLogo = Boolean(
    brand.logo && /^data:image\/(png|jpeg|webp|gif);base64,/.test(brand.logo),
  );

  const factories = brand.factories && brand.factories.length ? brand.factories : ['Unit 1'];
  const currentFactory = sectionFactory || activeFactory || brand.activeFactory || factories[0];

  return (
    <div className="c brand" id="brand">
      <div className="bh">
        <div className="app">
          <img className="al al-img" src={appLogoUrl} alt={tr(lang, 'title')} />
          <div className="an">{tr(lang, 'title')}</div>
        </div>

        <div className="brand-mid">
          <div className="cl-box" id="groupbox">
            <span className="bm-lbl">{tr(lang, 'groupBox')}</span>
            <div className="bl">
              {hasCustomLogo ? (
                <img src={brand.logo} alt={brand.n1 || 'Group logo'} />
              ) : (
                <svg
                  className="em"
                  viewBox="0 0 100 76"
                  shapeRendering="geometricPrecision"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <path d="M6 6V70M94 6V70M7 5L79 35M93 5L27 35M27 35L11 7M27 35L11 69M79 35L89 7M79 35L89 69M27 35H79M27 35L92 71M79 35L8 71" />
                </svg>
              )}
              {lines.length ? (
                <div className="bt">
                  {lines.map(([cls, txt]) => (
                    <div key={cls} className={cls}>
                      {txt}
                    </div>
                  ))}
                </div>
              ) : null}
            </div>
            {brand.tag ? <div className="tg">{brand.tag}</div> : null}
          </div>

          <div className="cl-box fac-box" id="factorybox">
            <label className="bm-lbl" htmlFor="facsel">
              {tr(lang, 'factory')}
            </label>
            {factories.length > 1 && canSwitchFactory ? (
              <select
                id="facsel"
                className="fac-sel"
                aria-label={tr(lang, 'factory')}
                value={factories.includes(currentFactory) ? currentFactory : factories[0]}
                onChange={(e) => onSelectFactory(e.target.value)}
              >
                {factories.map((f) => (
                  <option key={f} value={f}>
                    {f}
                  </option>
                ))}
              </select>
            ) : (
              <div className="fac-val" id="facsel">
                {currentFactory}
              </div>
            )}
          </div>
        </div>

        <div className="ctl">
          <div className="row" style={{ flexWrap: 'nowrap', gap: 6 }}>
            <span id="net" className={`bd ${online ? 'on1' : 'off1'}`}>
              ● {tr(lang, online ? 'on' : 'off')}
            </span>
            {staffLabel ? (
              <button
                type="button"
                className="sm"
                id="gateSwitchBtn"
                title={staffLabel}
                onClick={onSwitchStaffGate}
              >
                🪪 {tr(lang, 'switchUser')}
              </button>
            ) : null}
          </div>
          <div className="row" style={{ flexWrap: 'nowrap', gap: 6 }}>
            <PWAInstallButton lang={lang} id="brandPwaInstall" />
            <button
              className="sm"
              type="button"
              onClick={onToggleThemeOpen}
              aria-label={tr(lang, 'themeAria')}
              aria-expanded={themeOpen}
            >
              🎨
            </button>
            <button id="lg" className="sm" type="button" onClick={onToggleLang}>
              {lang === 'bn' ? 'English' : 'বাংলা'}
            </button>
          </div>
        </div>
      </div>

      {themeOpen ? (
        <div className="thm">
          {THEMES.map(([id, enName, bnName, c1, c2]) => (
            <button
              key={id}
              type="button"
              className={`sw ${theme === id ? 'on' : ''}`}
              onClick={() => onSelectTheme(id)}
            >
              <i style={{ background: `linear-gradient(135deg,${c1},${c2})` }} />
              <span>{lang === 'bn' ? bnName : enName}</span>
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}
