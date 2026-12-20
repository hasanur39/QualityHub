import { useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Palette,
  Search,
  UserCheck,
} from 'lucide-react';
import type { BrandConfig, Lang, Section, TeamKey, ThemeId } from '../types';
import { TEAM_KEYS, THEMES } from '../data/initialData';
import { tr } from '../i18n/translations';
import { floorTitle, teamDisplayName } from '../utils/qualityLogic';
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
  activeSection: Section;
  availableSections: Section[];
  availableFloors: number[];
  tf: 'all' | TeamKey;
  isControllerRole: boolean;
  role: string;
  onSelectFactory: (factoryName: string) => void;
  onSelectSection: (sectionId: string) => void;
  onSelectFloor: (floorNum: number) => void;
  onSelectTeam: (team: 'all' | TeamKey) => void;
  onSwitchStaffGate: () => void;
  onToggleThemeOpen: () => void;
  onSelectTheme: (id: ThemeId) => void;
  onToggleLang: () => void;
  onOpenSearch: () => void;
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
  activeSection,
  availableSections,
  availableFloors,
  tf,
  isControllerRole,
  role,
  onSelectFactory,
  onSelectSection,
  onSelectFloor,
  onSelectTeam,
  onSwitchStaffGate,
  onToggleThemeOpen,
  onSelectTheme,
  onToggleLang,
  onOpenSearch,
}: BrandCardProps) {
  const [drawerOpen, setDrawerOpen] = useState(false);

  const factories = brand.factories && brand.factories.length ? brand.factories : ['Unit 1'];
  const currentFactory = sectionFactory || activeFactory || brand.activeFactory || factories[0];

  return (
    <header className="brand" id="brand">
      <div className="topbar-inner">
        <div className="topbar-left">
          <div className="brand-mark woven-label">
            <img className="brand-logo-img" src={appLogoUrl} alt="" aria-hidden="true" />
            <span className="brand-wordmark" aria-label={tr(lang, 'title')}>
              <span className="bw-a">Quality</span>
              <span className="bw-b">Hub</span>
            </span>
          </div>

          <button
            type="button"
            className="ctx-trigger hang-tag"
            aria-expanded={drawerOpen}
            onClick={() => setDrawerOpen((v) => !v)}
          >
            <span>
              {activeSection.name} · {floorTitle(activeSection.floor, lang)}
            </span>
            {drawerOpen ? <ChevronUp size={13} aria-hidden="true" /> : <ChevronDown size={13} aria-hidden="true" />}
          </button>
        </div>

        <div className="topbar-actions">
          {!online ? (
            <span
              id="net"
              className="offline-dot"
              title={tr(lang, 'off')}
              aria-label={tr(lang, 'off')}
            />
          ) : (
            <span id="net" hidden aria-hidden="true" />
          )}

          <button
            type="button"
            className="icon-ghost"
            onClick={onOpenSearch}
            aria-label={tr(lang, 'search')}
          >
            <Search size={17} strokeWidth={2.1} aria-hidden="true" />
          </button>

          <button
            type="button"
            className={`icon-ghost ${themeOpen ? 'active' : ''}`}
            onClick={onToggleThemeOpen}
            aria-label={tr(lang, 'themeAria')}
            aria-expanded={themeOpen}
          >
            <Palette size={17} strokeWidth={2.1} aria-hidden="true" />
          </button>

          <button id="lg" className="lang-btn" type="button" onClick={onToggleLang}>
            {lang === 'bn' ? 'EN' : 'বাং'}
          </button>

          {staffLabel ? (
            <button
              type="button"
              className="icon-ghost"
              id="gateSwitchBtn"
              title={staffLabel}
              aria-label={tr(lang, 'switchUser')}
              onClick={onSwitchStaffGate}
            >
              <UserCheck size={17} strokeWidth={2.1} aria-hidden="true" />
            </button>
          ) : null}
        </div>
      </div>

      {drawerOpen ? (
        <div className="ctx-drawer">
          <div className="ctx-grid">
            <div className="ctx-field">
              <label htmlFor="facsel">{tr(lang, 'factory')}</label>
              {factories.length > 1 && canSwitchFactory ? (
                <select
                  id="facsel"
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
                <div className="m" id="facsel" style={{ padding: '7px 0', color: 'var(--tx)', fontWeight: 600 }}>
                  {currentFactory}
                </div>
              )}
            </div>

            <div className="ctx-field">
              <label htmlFor="m-secsel">{tr(lang, 'section')}</label>
              <select
                id="m-secsel"
                value={activeSection.id}
                onChange={(e) => onSelectSection(e.target.value)}
              >
                {availableSections.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="ctx-field">
              <label htmlFor="m-flsel">{tr(lang, 'floor')}</label>
              <select
                id="m-flsel"
                value={activeSection.floor}
                onChange={(e) => onSelectFloor(+e.target.value)}
              >
                {availableFloors.map((f) => (
                  <option key={f} value={f}>
                    {floorTitle(f, lang)}
                  </option>
                ))}
              </select>
            </div>

            <div className="ctx-field">
              <label htmlFor="m-tfsel">{tr(lang, 'team')}</label>
              <select
                id="m-tfsel"
                disabled={isControllerRole}
                value={tf}
                onChange={(e) => onSelectTeam(e.target.value as 'all' | TeamKey)}
              >
                {(isControllerRole
                  ? ([role as TeamKey] as Array<'all' | TeamKey>)
                  : (['all', ...TEAM_KEYS] as Array<'all' | TeamKey>)
                ).map((o) => (
                  <option key={o} value={o}>
                    {o === 'all' ? tr(lang, 'teamAll') : teamDisplayName(activeSection, o, lang)}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="ctx-footer">
            <span className="m" style={{ fontSize: 12 }}>
              {staffLabel || `${brand.n1}${brand.n2 ? ` · ${brand.n2}` : ''}`}
            </span>
          </div>
        </div>
      ) : null}

      {themeOpen ? (
        <div className="ctx-drawer">
          <div className="thm-row">
            {THEMES.map(([id, enName, bnName, c1, c2]) => (
              <button
                key={id}
                type="button"
                className={`sw-dot ${theme === id ? 'on' : ''}`}
                onClick={() => onSelectTheme(id)}
              >
                <i style={{ background: `linear-gradient(135deg,${c1},${c2})` }} />
                <span>{lang === 'bn' ? bnName : enName}</span>
              </button>
            ))}
          </div>
        </div>
      ) : null}
    </header>
  );
}
