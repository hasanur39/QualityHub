import { useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  GitBranch,
  LayoutGrid,
  MoonStar,
  Palette,
  RefreshCw,
  Search,
  SlidersHorizontal,
  Table2,
  Target,
  UserCheck,
  UserRound,
} from 'lucide-react';
import type {
  ClockStyle,
  ControlSubTab,
  Lang,
  NavSnapshot,
  Person,
  QualityHubData,
  Role,
  TabId,
  TeamKey,
  ThemeId,
} from './types';
import { APP_VERSION, TEAM_KEYS, THEMES } from './data/initialData';
import { BUILTIN_QUIZ_BANK } from './data/quizBank';
import { fmtNum, tr } from './i18n/translations';
import { formatDateTimeDMY, getLocale, todayStr } from './utils/date';
import {
  floorTitle,
  getFloorManager,
  getSection,
  teamDisplayName,
} from './utils/qualityLogic';
import {
  FINISHING_QUALITY_ROSTER,
  FINISHING_ROSTER_SYNC_KEY,
  upsertStaffRoster,
} from './utils/rosterImport';
import {
  hasEncryptedVaultEnvelope,
  hydrateEncryptedStorage,
  loadStoredData,
  lsGet,
  lsSet,
  saveStoredData,
  ssGet,
  ssSet,
} from './utils/storage';
import {
  buildSignedSession,
  loadRawSignedSession,
  saveSignedSession,
  verifySignedSession,
} from './utils/authSecurity';
import {
  GATE_INACTIVITY_LOCK_MS,
  gateUserKey,
  isGateIdleExpired,
  loadRawGateSession,
  type QualityGateGrant,
  revalidateGateSession,
  saveGateSession,
  touchGateActivity,
} from './utils/qualityGate';
import {
  blankDailyQuizState,
  type DailyQuizUserState,
  getDailyQuizQuestions,
  hasQuizVanished,
  isQuizCompleted,
  loadUserQuizState,
  QUIZ_INACTIVITY_VANISH_MS,
  saveUserQuizState,
  shouldShowDailyQuizPrompt,
} from './utils/quizLogic';
import {
  CLOUD_PENDING_KEY,
  fetchCloudData,
  isOfflineNetwork,
  nextMonotonicTimestamp,
  planCloudSyncReconciliation,
  postCloudData,
  resolveCloudPollIntervalMs,
} from './utils/cloudSync';
import { decideVersionUpdate, type UpdateCheckState } from './utils/updater';
import { BrandCard } from './components/BrandCard';
import { ClockCard } from './components/ClockCard';
import { PaletteVars } from './components/CommonBlocks';
import { DashboardTab } from './components/DashboardTab';
import { LinesTab } from './components/LinesTab';
import { NightTab } from './components/NightTab';
import { ProfileTab } from './components/ProfileTab';
import { ListTab } from './components/ListTab';
import { ControlTab } from './components/control/ControlTab';
import { QualityGateModal } from './components/QualityGateModal';
import { QuizModal } from './components/QuizModal';
import { QuickSearchModal } from './components/QuickSearchModal';
import appLogoUrl from './assets/app-logo.png';
import { registerSW } from 'virtual:pwa-register';

const DEFAULT_PALETTE: PaletteVars = {
  mut: '#94a3c4',
  tx: '#eef2fb',
  o2: 'rgba(255,255,255,.08)',
  o3: 'rgba(255,255,255,.12)',
  acc: '#9cc4ff',
};

const navKey = (o: NavSnapshot) =>
  [
    o.tab,
    o.tf,
    o.tab === 'ctrl' ? o.cp + o.ct : '',
    o.tab === 'lines' ? o.lt + o.ln : '',
  ].join('|');

const FINISHING_CLOUD_SYNC_KEY = 'qlt-fin-cloud-v1';

function syncFinishingRosterOnce(
  sourceData: QualityHubData,
  markerKey: string,
  markPendingOnChange: boolean,
): QualityHubData {
  if (lsGet(markerKey) === '1') return sourceData;
  const res = upsertStaffRoster(sourceData, FINISHING_QUALITY_ROSTER);
  lsSet(markerKey, '1');
  if (!res.changed) return sourceData;
  const merged: QualityHubData = {
    ...res.data,
    upd: nextMonotonicTimestamp(sourceData.upd),
  };
  saveStoredData(merged);
  if (markPendingOnChange) {
    lsSet(CLOUD_PENDING_KEY, merged.upd);
  }
  return merged;
}

export default function App() {
  const [data, setData] = useState<QualityHubData>(() => {
    const initial = loadStoredData();
    return hasEncryptedVaultEnvelope()
      ? initial
      : syncFinishingRosterOnce(initial, FINISHING_ROSTER_SYNC_KEY, true);
  });
  const [lang, setLang] = useState<Lang>(() => (lsGet('qlt-lang') === 'bn' ? 'bn' : 'en'));
  const [theme, setTheme] = useState<ThemeId>(() => {
    const saved = lsGet('qlt-theme') as ThemeId;
    if (saved === 'velvetLight') return 'matcha';
    if (saved === 'velour' || saved === 'velvetDark') return 'obsidian';
    return THEMES.some(([id]) => id === saved) ? saved : 'matcha';
  });
  const [themeOpen, setThemeOpen] = useState(false);
  const [clockStyle, setClockStyle] = useState<ClockStyle>(() =>
    lsGet('qlt-clk') === 'ana' ? 'ana' : 'dig',
  );
  const [online, setOnline] = useState(() => navigator.onLine);
  const [palette, setPalette] = useState<PaletteVars>(DEFAULT_PALETTE);

  const [secId, setSecId] = useState(() => lsGet('qlt-sec') || 'fin');
  const [selectedFactory, setSelectedFactory] = useState(() => lsGet('qlt-fac') || '');
  const [gateGrant, setGateGrant] = useState<QualityGateGrant | null>(() => {
    const storedData = loadStoredData();
    return revalidateGateSession(loadRawGateSession(), storedData);
  });
  const [hasUnlockedOnce, setHasUnlockedOnce] = useState<boolean>(() => Boolean(gateGrant));
  const [screenLocked, setScreenLocked] = useState<boolean>(false);
  const [hasPendingPublish, setHasPendingPublish] = useState<boolean>(() =>
    Boolean(lsGet(CLOUD_PENDING_KEY)),
  );
  const lastUnlockedKeyRef = useRef<string>(gateGrant ? gateUserKey(gateGrant) : '');
  const [vaultHydrated, setVaultHydrated] = useState(false);

  useEffect(() => {
    let active = true;
    void hydrateEncryptedStorage()
      .then((decrypted) => {
        if (!active) return;
        const baseData = decrypted || dataRef.current;
        const synced = syncFinishingRosterOnce(baseData, FINISHING_ROSTER_SYNC_KEY, true);
        if (decrypted || synced !== dataRef.current) {
          dataRef.current = synced;
          setData(synced);
        }
        if (decrypted) {
          const revalidated = revalidateGateSession(loadRawGateSession(), synced);
          if (revalidated) {
            setGateGrant(revalidated);
            setHasUnlockedOnce(true);
            lastUnlockedKeyRef.current = gateUserKey(revalidated);
          }
        }
      })
      .finally(() => {
        if (active) setVaultHydrated(true);
      });
    return () => {
      active = false;
    };
  }, []);
  const [tab, setTab] = useState<TabId>('dash');
  const [tf, setTf] = useState<'all' | TeamKey>(() => {
    const v = lsGet('qlt-tf');
    return v === 'c1' || v === 'c2' ? v : 'all';
  });
  const [lt, setLt] = useState<TeamKey>('c1');
  const [ln, setLn] = useState(0);

  const [role, setRole] = useState<Role>('');
  const [rsec, setRsec] = useState('');
  const [rfl, setRfl] = useState(0);
  const [serverToken, setServerToken] = useState('');
  const [ct, setCt] = useState<TeamKey>('c1');
  const [cp, setCp] = useState<ControlSubTab>('leave');
  const [selectedPersonId, setSelectedPersonId] = useState('');

  const [quizDate, setQuizDate] = useState(() => todayStr());
  const quizUserKey = gateUserKey(gateGrant);
  const [quizState, setQuizState] = useState<DailyQuizUserState>(() =>
    loadUserQuizState(quizUserKey, todayStr()),
  );
  const [quizModalMode, setQuizModalMode] = useState<null | 'greeting' | 'quiz'>(null);

  const [searchQuery, setSearchQuery] = useState('');
  const [searchOpen, setSearchOpen] = useState(false);
  const [isDesktop, setIsDesktop] = useState(() =>
    typeof window !== 'undefined' ? window.matchMedia('(min-width: 1024px)').matches : false,
  );
  const [profIdx, setProfIdx] = useState(0);
  const [calMonth, setCalMonth] = useState(() => new Date().getMonth());
  const [calYear, setCalYear] = useState(() => new Date().getFullYear());
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});
  const [toastState, setToastState] = useState<{ msg: string; showReloadBtn: boolean }>({
    msg: '',
    showReloadBtn: false,
  });
  const [checkStatus, setCheckStatus] = useState<UpdateCheckState>({
    t: 0,
    s: '',
  });
  const swRegRef = useRef<ServiceWorkerRegistration | null>(null);
  const dataRef = useRef<QualityHubData>(data);
  dataRef.current = data;
  const tabRef = useRef(tab);
  const roleRef = useRef(role);
  const langRef = useRef(lang);
  const sessionEpochRef = useRef(0);
  const cloudSyncPromiseRef = useRef<Promise<boolean> | null>(null);
  tabRef.current = tab;
  roleRef.current = role;
  langRef.current = lang;

  const [navStack, setNavStack] = useState<NavSnapshot[]>([]);
  const navRef = useRef<NavSnapshot>({
    tab,
    tf,
    idx: profIdx,
    q: searchQuery,
    cp,
    lt,
    ln,
    ct,
  });

  const currentSnapshot = (): NavSnapshot => ({
    tab,
    tf,
    idx: profIdx,
    q: searchQuery,
    cp,
    lt,
    ln,
    ct,
  });

  const pushNavHistory = (nextSnap: NavSnapshot) => {
    const prev = navRef.current;
    if (navKey(prev) !== navKey(nextSnap)) {
      setNavStack((st) => [...st.slice(-39), prev]);
    }
    navRef.current = nextSnap;
  };

  // Sync theme to <html> and read computed CSS vars for SVGs
  useEffect(() => {
    const apply = () => {
      let resolved = theme;
      if (resolved === 'auto') {
        let isLight = false;
        try {
          isLight = window.matchMedia('(prefers-color-scheme: light)').matches;
        } catch {
          isLight = false;
        }
        resolved = isLight ? 'matcha' : 'obsidian';
      }
      document.documentElement.setAttribute('data-qh', resolved);
      const cs = getComputedStyle(document.documentElement);
      const bgHex = cs.getPropertyValue('--bg').trim();
      if (bgHex) {
        const metaTheme = document.querySelector('meta[name="theme-color"]');
        if (metaTheme) metaTheme.setAttribute('content', bgHex);
      }
      setPalette({
        mut: cs.getPropertyValue('--mut').trim() || DEFAULT_PALETTE.mut,
        tx: cs.getPropertyValue('--tx').trim() || DEFAULT_PALETTE.tx,
        o2: cs.getPropertyValue('--bd').trim() || DEFAULT_PALETTE.o2,
        o3: cs.getPropertyValue('--bd-2').trim() || DEFAULT_PALETTE.o3,
        acc: cs.getPropertyValue('--acc-tx').trim() || DEFAULT_PALETTE.acc,
      });
    };

    apply();
    const mq = window.matchMedia?.('(prefers-color-scheme: light)');
    const onChange = () => {
      if (theme === 'auto') apply();
    };
    mq?.addEventListener?.('change', onChange);
    return () => mq?.removeEventListener?.('change', onChange);
  }, [theme]);

  // Track desktop split-rail breakpoint so ClockCard mounts only once
  useEffect(() => {
    const mq = window.matchMedia('(min-width: 1024px)');
    const sync = () => setIsDesktop(mq.matches);
    sync();
    mq.addEventListener?.('change', sync);
    return () => mq.removeEventListener?.('change', sync);
  }, []);

  // Global Quick-Jump Search shortcut (Cmd+K / Ctrl+K / '/')
  useEffect(() => {
    if (!gateGrant) return;
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchOpen((v) => !v);
        return;
      }
      if (e.key === '/' && !e.metaKey && !e.ctrlKey && !e.altKey) {
        const tag = (e.target as HTMLElement | null)?.tagName?.toLowerCase();
        if (tag === 'input' || tag === 'textarea' || tag === 'select') return;
        e.preventDefault();
        setSearchOpen(true);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [gateGrant]);

  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);

  const flashToast = (msg: string) => {
    setToastState({ msg, showReloadBtn: false });
    window.setTimeout(() => {
      setToastState((cur) => (cur.msg === msg && !cur.showReloadBtn ? { msg: '', showReloadBtn: false } : cur));
    }, 3500);
  };

  const pushDataToCloud = async (nextState: QualityHubData): Promise<boolean> => {
    lsSet(CLOUD_PENDING_KEY, nextState.upd);
    setHasPendingPublish(true);
    if (isOfflineNetwork()) return false;
    try {
      await postCloudData(nextState);
      if (lsGet(CLOUD_PENDING_KEY) === nextState.upd) {
        lsSet(CLOUD_PENDING_KEY, '');
        setHasPendingPublish(false);
      }
      return true;
    } catch {
      // Keep localStorage cache and pending marker so next online sync retries
      return false;
    }
  };

  const pullLatestFromCloud = (): Promise<boolean> => {
    if (isOfflineNetwork()) return Promise.resolve(false);
    if (cloudSyncPromiseRef.current) return cloudSyncPromiseRef.current;

    const task = (async (): Promise<boolean> => {
      const { data: remoteData } = await fetchCloudData();
      const pendingUpd = lsGet(CLOUD_PENDING_KEY);
      const plan = planCloudSyncReconciliation(dataRef.current, remoteData, pendingUpd);

      if (plan.action === 'apply-remote') {
        const nextRemote = syncFinishingRosterOnce(plan.data, FINISHING_CLOUD_SYNC_KEY, false);
        dataRef.current = nextRemote;
        saveStoredData(nextRemote);
        setData(nextRemote);
        if (nextRemote.upd !== plan.data.upd) {
          await pushDataToCloud(nextRemote);
        }
        return true;
      }

      if (plan.action === 'clear-pending') {
        if (lsGet(CLOUD_PENDING_KEY) === pendingUpd) {
          lsSet(CLOUD_PENDING_KEY, '');
          setHasPendingPublish(false);
        }
        return false;
      }

      if (plan.action === 'push-local') {
        if (plan.data.upd !== dataRef.current.upd) {
          dataRef.current = plan.data;
          saveStoredData(plan.data);
          setData(plan.data);
        }
        await pushDataToCloud(plan.data);
        return false;
      }

      return false;
    })();

    cloudSyncPromiseRef.current = task.finally(() => {
      cloudSyncPromiseRef.current = null;
    });
    return cloudSyncPromiseRef.current;
  };

  const isStandaloneHtml =
    (typeof __STANDALONE_HTML__ !== 'undefined' && __STANDALONE_HTML__) ||
    (typeof window !== 'undefined' &&
      (window.location?.protocol === 'file:' || window.location?.protocol === 'content:'));

  const syncUpdates = async (manual: boolean) => {
    const activeLang = langRef.current;
    if (isOfflineNetwork()) {
      if (manual) {
        setCheckStatus({ t: Date.now(), s: 'offline' });
        flashToast(tr(activeLang, 'chkOffline'));
      }
      return;
    }
    if (document.hidden && !manual) {
      return;
    }
    if (isStandaloneHtml) {
      try {
        await pullLatestFromCloud();
        setCheckStatus({ t: Date.now(), s: 'ok' });
        if (manual) flashToast(tr(langRef.current, 'upToDate'));
      } catch {
        setCheckStatus({ t: Date.now(), s: 'fail' });
        if (manual) flashToast(tr(langRef.current, 'chkFail'));
      }
      return;
    }
    try {
      const [versionRes] = await Promise.all([
        fetch('version.json?_=' + Date.now(), {
          cache: 'no-store',
          signal: AbortSignal.timeout(6000),
        }),
        pullLatestFromCloud(),
      ]);
      if (!versionRes.ok) throw new Error('http');
      const j = (await versionRes.json()) as { version?: string };
      setCheckStatus({ t: Date.now(), s: 'ok' });
      const action = decideVersionUpdate({
        remoteVersion: j?.version,
        currentVersion: APP_VERSION,
        tab: tabRef.current,
        role: roleRef.current,
        lastGuardValue: ssGet('qh-rl'),
        nowMs: Date.now(),
      });
      if (action.kind !== 'none') {
        try {
          if (swRegRef.current) await swRegRef.current.update();
        } catch {
          // Ignore service worker update error
        }
        if (action.kind === 'auto-reload') {
          setToastState({
            msg: `${tr(langRef.current, 'updating')} ${action.version}…`,
            showReloadBtn: false,
          });
          ssSet('qh-rl', action.reloadToken);
          window.setTimeout(() => window.location.reload(), 1200);
        } else {
          setToastState({
            msg: `${tr(langRef.current, 'newVer')} ${action.version}`,
            showReloadBtn: true,
          });
        }
        return;
      }
      if (manual) flashToast(tr(langRef.current, 'upToDate'));
    } catch {
      setCheckStatus({ t: Date.now(), s: 'fail' });
      if (manual) flashToast(tr(langRef.current, 'chkFail'));
    }
  };

  useEffect(() => {
    try {
      navigator.storage?.persist?.().catch(() => {});
    } catch {
      // Ignore storage persistence errors
    }

    let swIntervalId: number | undefined;
    let onSwVisibility: (() => void) | undefined;
    let onControllerChange: (() => void) | undefined;

    if (!isStandaloneHtml && 'serviceWorker' in navigator && /^https?:$/.test(window.location.protocol)) {
      const hadController = !!navigator.serviceWorker.controller;
      let handledControllerChange = false;
      let devWarmed = false;

      const warmDevOfflineShell = async () => {
        if (import.meta.env.PROD || devWarmed || !navigator.onLine || !navigator.serviceWorker.controller) {
          return;
        }
        devWarmed = true;
        try {
          const urls = new Set<string>([
            window.location.origin + '/',
            window.location.origin + '/index.html',
            window.location.origin + '/manifest.webmanifest',
            window.location.origin + '/pwa-192x192.png',
            window.location.origin + '/pwa-512x512.png',
            window.location.origin + '/apple-touch-icon.png',
            window.location.origin + '/icon.svg',
          ]);
          for (const entry of performance.getEntriesByType('resource')) {
            try {
              const u = new URL(entry.name);
              if (
                u.origin === window.location.origin &&
                u.pathname !== '/sw.js' &&
                u.pathname !== '/version.json' &&
                u.pathname !== '/_aistudio-iframe.js' &&
                !u.pathname.startsWith('/api/') &&
                !u.pathname.startsWith('/download/')
              ) {
                urls.add(u.href);
              }
            } catch {
              // Ignore malformed URLs
            }
          }
          const cache = 'caches' in window ? await caches.open('qh-dev-shell-v1') : null;
          const pending: string[] = [];
          for (const href of urls) {
            if (!cache || !(await cache.match(href))) {
              pending.push(href);
            }
          }
          for (let i = 0; i < pending.length; i += 8) {
            if (!navigator.onLine) break;
            await Promise.all(
              pending
                .slice(i, i + 8)
                .map((href) => fetch(href, { signal: AbortSignal.timeout(4000) }).catch(() => null)),
            );
          }
        } catch {
          // Ignore dev cache warmup errors
        }
      };

      onControllerChange = () => {
        if (!import.meta.env.PROD) {
          void warmDevOfflineShell();
          return;
        }
        if (!navigator.onLine || handledControllerChange || !hadController) return;
        handledControllerChange = true;
        if (tabRef.current === 'ctrl' && roleRef.current) {
          setToastState({ msg: tr(langRef.current, 'newVer'), showReloadBtn: true });
        } else {
          window.location.reload();
        }
      };
      navigator.serviceWorker.addEventListener('controllerchange', onControllerChange);
      registerSW({
        immediate: true,
        onRegisteredSW(_swUrl, reg) {
          if (!reg) return;
          swRegRef.current = reg;
          if (!import.meta.env.PROD) {
            if (navigator.serviceWorker.controller) {
              void warmDevOfflineShell();
            } else {
              navigator.serviceWorker.ready.then(() => {
                void warmDevOfflineShell();
              }).catch(() => {});
            }
          }
          swIntervalId = window.setInterval(() => {
            if (navigator.onLine && !document.hidden) {
              reg.update().catch(() => {});
            }
          }, 600000);
          onSwVisibility = () => {
            if (navigator.onLine && !document.hidden) {
              reg.update().catch(() => {});
            }
          };
          document.addEventListener('visibilitychange', onSwVisibility);
        },
        onRegisterError() {
          // Ignore SW registration failure in restricted environments
        },
      });
    }

    const onOnline = () => {
      setOnline(true);
      void syncUpdates(false);
    };
    const onOffline = () => setOnline(false);
    const onVisibilityChange = () => {
      if (!document.hidden) void syncUpdates(false);
    };

    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    document.addEventListener('visibilitychange', onVisibilityChange);

    let cancelled = false;
    let cloudPollTimer: number | undefined;
    const scheduleCloudPoll = () => {
      if (cancelled) return;
      const hasPending = Boolean(lsGet(CLOUD_PENDING_KEY));
      const delay = resolveCloudPollIntervalMs(Boolean(roleRef.current), hasPending);
      cloudPollTimer = window.setTimeout(() => {
        if (!document.hidden && navigator.onLine) {
          void pullLatestFromCloud()
            .catch(() => {})
            .finally(scheduleCloudPoll);
        } else {
          scheduleCloudPoll();
        }
      }, delay);
    };
    scheduleCloudPoll();

    const periodicSyncId = window.setInterval(() => {
      if (!document.hidden) void syncUpdates(false);
    }, 300000);

    return () => {
      cancelled = true;
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      if (onSwVisibility) document.removeEventListener('visibilitychange', onSwVisibility);
      if (onControllerChange && 'serviceWorker' in navigator) {
        navigator.serviceWorker.removeEventListener('controllerchange', onControllerChange);
      }
      if (cloudPollTimer) window.clearTimeout(cloudPollTimer);
      window.clearInterval(periodicSyncId);
      if (swIntervalId) window.clearInterval(swIntervalId);
    };
  }, []);

  // Run initial cloud reconciliation only after the encrypted local vault finishes decrypting
  useEffect(() => {
    if (!vaultHydrated) return;
    void syncUpdates(false);
  }, [vaultHydrated]);

  // Revalidate Quality Staff Gate whenever data or active gateGrant changes
  useEffect(() => {
    if (!gateGrant) return;
    const valid = revalidateGateSession(gateGrant, data);
    if (!valid) {
      saveGateSession(null);
      setGateGrant(null);
    }
  }, [data, gateGrant]);

  // 5-minute mobile screen-lock inactivity timer on the first login gate.
  // Locks the screen cleanly WITHOUT logging out the Control tab or affecting any unsaved drafts.
  useEffect(() => {
    if (!gateGrant) return;
    setHasUnlockedOnce(true);

    let lastActiveMs = Date.now();
    touchGateActivity(lastActiveMs);
    let idleTimer: number | undefined;

    const triggerScreenLock = () => {
      saveGateSession(null);
      setGateGrant(null);
      setScreenLocked(true);
      setQuizModalMode(null);
    };

    const scheduleLock = () => {
      if (idleTimer) window.clearTimeout(idleTimer);
      idleTimer = window.setTimeout(triggerScreenLock, GATE_INACTIVITY_LOCK_MS);
    };

    const onActivity = () => {
      const now = Date.now();
      if (now - lastActiveMs >= GATE_INACTIVITY_LOCK_MS || isGateIdleExpired(now)) {
        triggerScreenLock();
        return;
      }
      lastActiveMs = now;
      touchGateActivity(now);
      scheduleLock();
    };

    const onVisibility = () => {
      const now = Date.now();
      if (!document.hidden && (now - lastActiveMs >= GATE_INACTIVITY_LOCK_MS || isGateIdleExpired(now))) {
        triggerScreenLock();
      }
    };

    scheduleLock();
    const events: Array<keyof WindowEventMap> = ['pointerdown', 'keydown', 'scroll', 'touchstart', 'input', 'change'];
    events.forEach((ev) => window.addEventListener(ev, onActivity, { passive: true }));
    document.addEventListener('visibilitychange', onVisibility);
    const heartbeatId = window.setInterval(() => {
      const now = Date.now();
      if (now - lastActiveMs >= GATE_INACTIVITY_LOCK_MS || isGateIdleExpired(now)) {
        triggerScreenLock();
      }
    }, 15000);

    return () => {
      if (idleTimer) window.clearTimeout(idleTimer);
      window.clearInterval(heartbeatId);
      events.forEach((ev) => window.removeEventListener(ev, onActivity));
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [gateGrant]);

  // Daily Quiz questions (periodic daily shuffle + per-user random pick)
  const dailyQuestions = useMemo(
    () => getDailyQuizQuestions(BUILTIN_QUIZ_BANK, data.quizCustom, quizDate, quizUserKey),
    [data.quizCustom, quizDate, quizUserKey],
  );

  useEffect(() => {
    setQuizState(loadUserQuizState(quizUserKey, quizDate));
    setQuizModalMode(null);
  }, [quizUserKey, quizDate]);

  // Roll over quizDate and calendar month if app remains open past midnight
  useEffect(() => {
    const id = window.setInterval(() => {
      const now = new Date();
      const nowDay = todayStr();
      if (nowDay !== quizDate) {
        setQuizDate(nowDay);
        setCalYear(now.getFullYear());
        setCalMonth(now.getMonth());
      }
    }, 30000);
    return () => window.clearInterval(id);
  }, [quizDate]);

  // Auto-open daily greeting popup once per day right after Quality Staff Gate is unlocked (when not in Control tab)
  useEffect(() => {
    if (!gateGrant) return;
    if (tab === 'ctrl') return;
    if (quizModalMode !== null) return;
    const latestQuiz = loadUserQuizState(quizUserKey, quizDate);
    if (shouldShowDailyQuizPrompt(latestQuiz, dailyQuestions, quizDate)) {
      const t = window.setTimeout(() => {
        if (tabRef.current !== 'ctrl') {
          setQuizModalMode('greeting');
        }
      }, 350);
      return () => window.clearTimeout(t);
    }
  }, [gateGrant, quizUserKey, quizDate, tab]);

  const quizCompleted = useMemo(
    () => isQuizCompleted(quizState, dailyQuestions),
    [quizState, dailyQuestions],
  );
  const quizVanished = hasQuizVanished(quizState);

  // Inactivity vanish timer after completing both questions
  useEffect(() => {
    if (!quizCompleted || quizState.vanished) return;

    let idleTimer: number | undefined;
    const markVanished = () => {
      setQuizState((cur) => {
        if (cur.vanished) return cur;
        const next: DailyQuizUserState = { ...cur, vanished: true };
        saveUserQuizState(quizUserKey, next);
        return next;
      });
      setQuizModalMode((m) => (m === 'quiz' ? null : m));
    };

    const scheduleIdle = () => {
      if (idleTimer) window.clearTimeout(idleTimer);
      idleTimer = window.setTimeout(markVanished, QUIZ_INACTIVITY_VANISH_MS);
    };

    scheduleIdle();
    const events: Array<keyof WindowEventMap> = ['pointerdown', 'keydown', 'scroll', 'touchstart'];
    events.forEach((ev) => window.addEventListener(ev, scheduleIdle, { passive: true }));

    return () => {
      if (idleTimer) window.clearTimeout(idleTimer);
      events.forEach((ev) => window.removeEventListener(ev, scheduleIdle));
    };
  }, [quizCompleted, quizState.vanished, quizUserKey]);

  // Ensure valid active section & role scope
  const activeSection = useMemo(() => getSection(data, secId), [data, secId]);
  const activeMgr = useMemo(
    () => getFloorManager(data, activeSection.floor),
    [data, activeSection.floor],
  );

  useEffect(() => {
    if (activeSection.id !== secId) {
      setSecId(activeSection.id);
      lsSet('qlt-sec', activeSection.id);
    }
  }, [activeSection.id, secId]);

  useEffect(() => {
    if (tab === 'lines' && !activeSection.layout) {
      setTab('dash');
    }
  }, [tab, activeSection.layout]);

  // Verify & hydrate signed session on mount and whenever underlying PIN/account data updates.
  useEffect(() => {
    let cancelled = false;
    const epoch = sessionEpochRef.current;
    void verifySignedSession(loadRawSignedSession(), data).then((ses) => {
      if (cancelled || sessionEpochRef.current !== epoch) return;
      if (!ses) {
        if (roleRef.current) {
          setRole('');
          setRsec('');
          setRfl(0);
          setServerToken('');
          saveSignedSession(null);
        }
        return;
      }
      const scopeInvalid =
        ((ses.role === 'c1' || ses.role === 'c2') && ses.rsec !== activeSection.id) ||
        (ses.role === 'mgr' && activeSection.floor !== ses.rfl);
      if (scopeInvalid) {
        setRole('');
        setRsec('');
        setRfl(0);
        setServerToken('');
        saveSignedSession(null);
        return;
      }
      if (roleRef.current !== ses.role || rsec !== ses.rsec || rfl !== ses.rfl) {
        setRole(ses.role);
        setRsec(ses.rsec);
        setRfl(ses.rfl);
        if (ses.role === 'c1' || ses.role === 'c2') {
          setCt(ses.role);
          setTf(ses.role);
        }
      }
    });
    return () => {
      cancelled = true;
    };
  }, [data, activeSection.id, activeSection.floor]);

  // Mutate data + persist immediately in localStorage + POST immediately to Google Apps Script cloud
  const mutateData = (updater: (prev: QualityHubData) => QualityHubData): Promise<boolean> => {
    const prev = dataRef.current;
    const updated = updater(prev);
    const withTime: QualityHubData = {
      ...updated,
      upd: nextMonotonicTimestamp(prev.upd),
    };
    dataRef.current = withTime;
    saveStoredData(withTime);
    setData(withTime);
    return pushDataToCloud(withTime);
  };

  const handleImportFullData = (imported: QualityHubData) => {
    const withTime: QualityHubData = {
      ...imported,
      upd: nextMonotonicTimestamp(dataRef.current.upd),
    };
    dataRef.current = withTime;
    saveStoredData(withTime);
    setData(withTime);
    void pushDataToCloud(withTime);
    setRole('');
    setRsec('');
    setRfl(0);
    saveSignedSession(null);
    setSelectedPersonId('');
    setProfIdx(0);
    setSearchQuery('');
  };

  const teamList: TeamKey[] =
    role === 'c1' || role === 'c2' ? [role] : tf === 'all' ? [...TEAM_KEYS] : [tf];

  const allPeople: Person[] = useMemo(
    () =>
      TEAM_KEYS.flatMap((k) =>
        activeSection.teams[k].people.map((p) => ({ ...p, tm: k })),
      ),
    [activeSection],
  );

  const visiblePeople: Person[] = useMemo(
    () =>
      teamList.flatMap((k) =>
        activeSection.teams[k].people.map((p) => ({ ...p, tm: k })),
      ),
    [activeSection, teamList],
  );

  const visibleLogs = useMemo(
    () => teamList.flatMap((k) => activeSection.teams[k].log),
    [activeSection, teamList],
  );

  // Floor and section dropdown options respecting Control role scope AND Quality Staff Gate floor scope
  const availableFloors = useMemo(() => {
    const all = [...new Set(data.sections.map((s) => s.floor))].sort((a, b) => a - b);
    if (role === 'mgr') return all.filter((f) => f === rfl);
    if (role === 'c1' || role === 'c2') {
      const s = data.sections.find((x) => x.id === rsec);
      return all.filter((f) => s && f === s.floor);
    }
    if (role !== 'master' && role !== 'qm' && gateGrant && gateGrant.scope !== 'all') {
      return all.filter((f) => f === gateGrant.floor);
    }
    return all;
  }, [data.sections, role, rfl, rsec, gateGrant]);

  const availableSections = useMemo(() => {
    const l = data.sections.filter((s) => s.floor === activeSection.floor);
    if (role === 'c1' || role === 'c2') return l.filter((s) => s.id === rsec);
    if (
      role !== 'master' &&
      role !== 'qm' &&
      gateGrant &&
      gateGrant.scope === 'section' &&
      gateGrant.sectionId
    ) {
      const matching = l.filter((s) => s.id === gateGrant.sectionId);
      return matching.length ? matching : l;
    }
    return l;
  }, [data.sections, activeSection.floor, role, rsec, gateGrant]);

  const handleTabChange = (nextTab: TabId) => {
    if (nextTab === 'prof') {
      const now = new Date();
      setCalYear(now.getFullYear());
      setCalMonth(now.getMonth());
    }
    pushNavHistory({ ...currentSnapshot(), tab: nextTab });
    setTab(nextTab);
  };

  const handleOpenPerson = (id: string) => {
    const person = allPeople.find((z) => z.id === id);
    if (!person) return;
    const nextTf = tf !== 'all' && person.tm ? person.tm : tf;
    if (nextTf !== tf) {
      setTf(nextTf);
      lsSet('qlt-tf', nextTf);
    }
    const listForTeam = (
      role === 'c1' || role === 'c2' ? [role] : nextTf === 'all' ? [...TEAM_KEYS] : [nextTf]
    ).flatMap((k) => activeSection.teams[k].people);
    const nextIdx = Math.max(0, listForTeam.findIndex((z) => z.id === id));
    const now = new Date();
    setCalYear(now.getFullYear());
    setCalMonth(now.getMonth());
    pushNavHistory({ ...currentSnapshot(), tab: 'prof', tf: nextTf, idx: nextIdx, q: '' });
    setSearchQuery('');
    setProfIdx(nextIdx);
    setTab('prof');
  };

  const handleAddLeaveShortcut = (person: Person) => {
    const isMgr = role === 'master' || role === 'qm' || (role === 'mgr' && activeSection.floor === rfl);
    if (role && !isMgr && role !== person.tm) return;
    const nextCt = isMgr && person.tm ? person.tm : ct;
    pushNavHistory({ ...currentSnapshot(), tab: 'ctrl', cp: 'leave', ct: nextCt });
    setTab('ctrl');
    setCp('leave');
    if (isMgr && person.tm) setCt(person.tm);
    setSelectedPersonId(person.id);
  };

  const handleBack = () => {
    if (!navStack.length) return;
    const b = navStack[navStack.length - 1];
    setNavStack((st) => st.slice(0, -1));
    navRef.current = b;
    setTab(b.tab);
    setTf(b.tf);
    setProfIdx(b.idx);
    setSearchQuery(b.q);
    setCp(b.cp);
    setLt(b.lt);
    setLn(b.ln);
    const isMgr = role === 'master' || role === 'qm' || (role === 'mgr' && activeSection.floor === rfl);
    if (isMgr) setCt(b.ct);
  };

  const isControllerRole = role === 'c1' || role === 'c2';
  const effectiveCt: TeamKey = isControllerRole ? role : ct;
  const activeLinesTeamKey: TeamKey = isControllerRole ? role : tf === 'all' ? lt : tf;
  const activeLinesTeam = activeSection.teams[activeLinesTeamKey];

  const mainTabs: Array<[TabId, string]> = [
    ['dash', tr(lang, 'dash')],
    ...(activeSection.layout ? ([['lines', tr(lang, 'lines')]] as Array<[TabId, string]>) : []),
    ['night', tr(lang, 'nightTab')],
    ['prof', tr(lang, 'prof')],
    ['list', tr(lang, 'list')],
    ['ctrl', '🔒 ' + tr(lang, 'ctrl')],
  ];

  const handleSelectDailyQuizAnswer = (questionId: string, optionIndex: number) => {
    setQuizState((cur) => {
      const base = cur.date === quizDate ? cur : blankDailyQuizState(quizDate);
      if (typeof base.answered[questionId] === 'number') return base;
      const answered = { ...base.answered, [questionId]: optionIndex };
      const done = dailyQuestions.every((q) => typeof answered[q.id] === 'number');
      const next: DailyQuizUserState = {
        ...base,
        promptDismissed: true,
        answered,
        completedAt: done ? Date.now() : base.completedAt,
        vanished: false,
      };
      saveUserQuizState(quizUserKey, next);
      return next;
    });
  };

  return (
    <>
      {toastState.msg ? (
        <div id="toast">
          <div className="tst">
            <span>{toastState.msg}</span>
            {toastState.showReloadBtn ? (
              <button
                type="button"
                className="sm p"
                data-reload=""
                onClick={() => {
                  ssSet('qh-rl', null);
                  window.location.reload();
                }}
              >
                {tr(lang, 'updNow')}
              </button>
            ) : null}
          </div>
        </div>
      ) : (
        <div id="toast" />
      )}

      {hasUnlockedOnce || gateGrant ? (
      <div className="w" hidden={!gateGrant} aria-hidden={!gateGrant}>
        <h1 id="ttl" style={{ display: 'none' }}>
          {tr(lang, 'title')}
        </h1>

        {!isDesktop ? (
          <BrandCard
            brand={data.brand}
            lang={lang}
            online={online}
            theme={theme}
            themeOpen={themeOpen}
            activeFactory={
              selectedFactory && (data.brand.factories || ['Unit 1']).includes(selectedFactory)
                ? selectedFactory
                : data.brand.activeFactory || ''
            }
            sectionFactory={activeSection.factory}
            canSwitchFactory={!gateGrant || gateGrant.scope === 'all' || role === 'master' || role === 'qm'}
            staffLabel={gateGrant ? `${gateGrant.name} (${gateGrant.card})` : undefined}
            activeSection={activeSection}
            availableSections={availableSections}
            availableFloors={availableFloors}
            tf={tab === 'lines' ? activeLinesTeamKey : tf}
            isControllerRole={isControllerRole}
            role={role}
            onSelectFactory={(facName) => {
              setSelectedFactory(facName);
              lsSet('qlt-fac', facName);
              const matchSec = data.sections.find((s) => s.factory === facName);
              if (matchSec && matchSec.id !== activeSection.id) {
                setSecId(matchSec.id);
                lsSet('qlt-sec', matchSec.id);
                setTf('all');
                lsSet('qlt-tf', 'all');
                setProfIdx(0);
                setSelectedPersonId('');
              }
            }}
            onSelectSection={(nextSec) => {
              setSecId(nextSec);
              lsSet('qlt-sec', nextSec);
              setTf('all');
              lsSet('qlt-tf', 'all');
              setProfIdx(0);
              setSelectedPersonId('');
              setLt('c1');
              setLn(0);
              setSearchQuery('');
            }}
            onSelectFloor={(flNum) => {
              const targetSec = data.sections.find((x) => x.floor === flNum);
              if (targetSec) {
                setSecId(targetSec.id);
                lsSet('qlt-sec', targetSec.id);
                setTf('all');
                lsSet('qlt-tf', 'all');
                setProfIdx(0);
                setSelectedPersonId('');
                setLt('c1');
                setLn(0);
                setSearchQuery('');
              }
            }}
            onSelectTeam={(v) => {
              if (tab === 'lines' && tf === 'all' && (v === 'c1' || v === 'c2')) {
                setLt(v);
              } else {
                setTf(v);
                lsSet('qlt-tf', v);
              }
              setProfIdx(0);
              setLn(0);
            }}
            onSwitchStaffGate={() => {
              saveGateSession(null);
              setGateGrant(null);
              setScreenLocked(false);
              setQuizModalMode(null);
            }}
            onToggleThemeOpen={() => setThemeOpen((v) => !v)}
            onSelectTheme={(id) => {
              setTheme(id);
              lsSet('qlt-theme', id);
              setThemeOpen(false);
            }}
            onToggleLang={() => {
              const nextLang: Lang = lang === 'bn' ? 'en' : 'bn';
              setLang(nextLang);
              lsSet('qlt-lang', nextLang);
            }}
            onOpenSearch={() => setSearchOpen(true)}
          />
        ) : (
          <aside className="sidebar" aria-label="Workspace navigation">
            <div className="rail-brand">
              <div className="brand-mark woven-label">
                <img className="brand-logo-img" src={appLogoUrl} alt="" aria-hidden="true" />
                <span className="brand-wordmark" aria-label={tr(lang, 'title')}>
                  <span className="bw-a">Quality</span>
                  <span className="bw-b">Hub</span>
                </span>
              </div>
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
            </div>

            <button
              type="button"
              className="rail-search"
              onClick={() => setSearchOpen(true)}
            >
              <span className="row" style={{ gap: 7, flexWrap: 'nowrap' }}>
                <Search size={14} strokeWidth={2} aria-hidden="true" />
                <span>{lang === 'bn' ? 'খুঁজুন…' : 'Search staff…'}</span>
              </span>
              <span className="rail-kbd">⌘K</span>
            </button>

            <nav className="rail-nav" aria-label="Main navigation">
              {mainTabs.map(([k, label]) => {
                const TabIcon =
                  k === 'dash'
                    ? LayoutGrid
                    : k === 'lines'
                      ? GitBranch
                      : k === 'night'
                        ? MoonStar
                        : k === 'prof'
                          ? UserRound
                          : k === 'list'
                            ? Table2
                            : SlidersHorizontal;
                return (
                  <button
                    key={k}
                    type="button"
                    className={tab === k ? 'on' : ''}
                    onClick={() => handleTabChange(k)}
                  >
                    <TabIcon size={17} strokeWidth={tab === k ? 2.2 : 1.9} aria-hidden="true" />
                    <span>{label.replace(/^🔒\s*/, '')}</span>
                  </button>
                );
              })}
            </nav>

            <div className="rail-clock-wrap">
              <ClockCard
                lang={lang}
                online={online}
                clockStyle={clockStyle}
                onToggleClockStyle={() => {
                  setClockStyle((prev) => {
                    const next: ClockStyle = prev === 'dig' ? 'ana' : 'dig';
                    lsSet('qlt-clk', next);
                    return next;
                  });
                }}
              />
            </div>

            <div className="rail-ctx">
              <select
                id="secsel"
                aria-label={tr(lang, 'section')}
                value={activeSection.id}
                onChange={(e) => {
                  const nextSec = e.target.value;
                  setSecId(nextSec);
                  lsSet('qlt-sec', nextSec);
                  setTf('all');
                  lsSet('qlt-tf', 'all');
                  setProfIdx(0);
                  setSelectedPersonId('');
                  setLt('c1');
                  setLn(0);
                  setSearchQuery('');
                }}
              >
                {availableSections.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>

              <select
                id="flsel"
                aria-label={tr(lang, 'floor')}
                value={activeSection.floor}
                onChange={(e) => {
                  const flNum = +e.target.value;
                  const targetSec =
                    availableSections.find((x) => x.floor === flNum) ||
                    data.sections.find((x) => x.floor === flNum);
                  if (targetSec) {
                    setSecId(targetSec.id);
                    lsSet('qlt-sec', targetSec.id);
                    setTf('all');
                    lsSet('qlt-tf', 'all');
                    setProfIdx(0);
                    setSelectedPersonId('');
                    setLt('c1');
                    setLn(0);
                    setSearchQuery('');
                  }
                }}
              >
                {availableFloors.map((f) => (
                  <option key={f} value={f}>
                    {floorTitle(f, lang)}
                  </option>
                ))}
              </select>

              <select
                id="tfsel"
                aria-label={tr(lang, 'team')}
                disabled={isControllerRole}
                value={tab === 'lines' ? activeLinesTeamKey : tf}
                onChange={(e) => {
                  const v = e.target.value as 'all' | TeamKey;
                  if (tab === 'lines' && tf === 'all' && (v === 'c1' || v === 'c2')) {
                    setLt(v);
                  } else {
                    setTf(v);
                    lsSet('qlt-tf', v);
                  }
                  setProfIdx(0);
                  setLn(0);
                }}
              >
                {(isControllerRole
                  ? [role]
                  : tab === 'lines'
                    ? [...TEAM_KEYS]
                    : (['all', ...TEAM_KEYS] as Array<'all' | TeamKey>)
                ).map((o) => (
                  <option key={o} value={o}>
                    {o === 'all' ? tr(lang, 'teamAll') : teamDisplayName(activeSection, o as TeamKey, lang)}
                  </option>
                ))}
              </select>

              <button
                type="button"
                id="quizbox"
                className="sm"
                style={{ justifyContent: 'flex-start', width: '100%' }}
                onClick={() => setQuizModalMode('quiz')}
              >
                {quizCompleted ? (
                  <CheckCircle2 size={14} style={{ color: 'var(--ok)' }} aria-hidden="true" />
                ) : (
                  <Target size={14} style={{ color: 'var(--acc-tx)' }} aria-hidden="true" />
                )}
                <span>{tr(lang, 'quizBtnTitle')}</span>
              </button>
            </div>

            <div className="rail-footer">
              {themeOpen ? (
                <div className="thm-row" style={{ gap: 4 }}>
                  {THEMES.map(([id, enName, bnName, c1, c2]) => (
                    <button
                      key={id}
                      type="button"
                      className={`sw-dot ${theme === id ? 'on' : ''}`}
                      style={{ padding: '4px 7px', fontSize: 11 }}
                      onClick={() => {
                        setTheme(id);
                        lsSet('qlt-theme', id);
                        setThemeOpen(false);
                      }}
                    >
                      <i style={{ background: `linear-gradient(135deg,${c1},${c2})`, width: 10, height: 10 }} />
                      <span>{lang === 'bn' ? bnName : enName}</span>
                    </button>
                  ))}
                </div>
              ) : null}

              <div className="rail-util-row">
                <button
                  type="button"
                  className={`icon-ghost ${themeOpen ? 'active' : ''}`}
                  onClick={() => setThemeOpen((v) => !v)}
                  aria-label={tr(lang, 'themeAria')}
                  aria-expanded={themeOpen}
                >
                  <Palette size={16} />
                </button>
                <button
                  id="lg"
                  type="button"
                  className="lang-btn"
                  onClick={() => {
                    const nextLang: Lang = lang === 'bn' ? 'en' : 'bn';
                    setLang(nextLang);
                    lsSet('qlt-lang', nextLang);
                  }}
                >
                  {lang === 'bn' ? 'EN' : 'বাং'}
                </button>
                {gateGrant ? (
                  <button
                    type="button"
                    id="gateSwitchBtn"
                    className="icon-ghost"
                    title={`${gateGrant.name} (${gateGrant.card})`}
                    aria-label={tr(lang, 'switchUser')}
                    onClick={() => {
                      saveGateSession(null);
                      setGateGrant(null);
                      setScreenLocked(false);
                      setQuizModalMode(null);
                    }}
                  >
                    <UserCheck size={16} />
                  </button>
                ) : null}
              </div>
            </div>
          </aside>
        )}

        <main className="workspace" id="app">
          {navStack.length ? (
            <div style={{ marginBottom: 12 }}>
              <button id="bkb" type="button" className="sm" onClick={handleBack}>
                ◀ {tr(lang, 'back')}
              </button>
            </div>
          ) : null}

          {!isDesktop && tab === 'dash' ? (
            <div className="mobile-clock-banner">
              <ClockCard
                lang={lang}
                online={online}
                clockStyle={clockStyle}
                onToggleClockStyle={() => {
                  setClockStyle((prev) => {
                    const next: ClockStyle = prev === 'dig' ? 'ana' : 'dig';
                    lsSet('qlt-clk', next);
                    return next;
                  });
                }}
              />
            </div>
          ) : null}

          {tab === 'lines' && activeLinesTeam ? (
            <div className="seg">
              {activeLinesTeam.lines.map((lineNo, i) => {
                const assignedCount = activeLinesTeam.people.filter(
                  (p) => p.line === lineNo && p.post,
                ).length;
                return (
                  <button
                    key={lineNo}
                    type="button"
                    className={`chip ${ln === i ? 'on' : ''}`}
                    onClick={() => setLn(i)}
                  >
                    {tr(lang, 'line')} {fmtNum(lineNo, lang)} · {fmtNum(assignedCount, lang)}/
                    {fmtNum(8, lang)}
                  </button>
                );
              })}
            </div>
          ) : null}

          {tab === 'dash' ? (
            <DashboardTab
              data={data}
              section={activeSection}
              mgr={activeMgr}
              teamList={teamList}
              people={visiblePeople}
              allPeople={allPeople}
              logs={visibleLogs}
              lang={lang}
              palette={palette}
              expandedOrg={expanded}
              quizCompleted={quizCompleted}
              quizVanished={quizVanished}
              onOpenQuiz={() => setQuizModalMode('quiz')}
              onToggleOrg={(id) => setExpanded((prev) => ({ ...prev, [id]: !prev[id] }))}
              onOpenPerson={handleOpenPerson}
              onOpenNightTab={() => handleTabChange('night')}
            />
          ) : null}

          {tab === 'lines' ? (
            <LinesTab
              section={activeSection}
              teamKey={activeLinesTeamKey}
              lineIndex={ln}
              lang={lang}
              palette={palette}
              onOpenPerson={handleOpenPerson}
            />
          ) : null}

          {tab === 'night' ? (
            <NightTab
              section={activeSection}
              teamList={teamList}
              lang={lang}
              onOpenPerson={handleOpenPerson}
              onManageInControl={(tk) => {
                pushNavHistory({ ...currentSnapshot(), tab: 'ctrl', cp: 'night', ct: tk });
                if (!isControllerRole) setCt(tk);
                setCp('night');
                setTab('ctrl');
              }}
            />
          ) : null}

          {tab === 'prof' ? (
            <ProfileTab
              section={activeSection}
              people={visiblePeople}
              logs={visibleLogs}
              lang={lang}
              searchQuery={searchQuery}
              index={profIdx}
              calYear={calYear}
              calMonth={calMonth}
              canEdit={Boolean(role)}
              expanded={expanded}
              onSearchChange={(qVal) => {
                setSearchQuery(qVal);
                setProfIdx(0);
              }}
              onStepIndex={(delta, filteredLen) => {
                if (!filteredLen) return;
                setProfIdx((cur) => (cur + delta + filteredLen) % filteredLen);
              }}
              onStepMonth={(delta) => {
                let m = calMonth + delta;
                let y = calYear;
                if (m < 0) {
                  m = 11;
                  y--;
                } else if (m > 11) {
                  m = 0;
                  y++;
                }
                setCalMonth(m);
                setCalYear(y);
              }}
              onJumpToday={() => {
                const now = new Date();
                setCalMonth(now.getMonth());
                setCalYear(now.getFullYear());
              }}
              onToggleExpand={(id) => setExpanded((prev) => ({ ...prev, [id]: !prev[id] }))}
              onAddLeaveShortcut={handleAddLeaveShortcut}
            />
          ) : null}

          {tab === 'list' ? (
            <ListTab
              section={activeSection}
              people={visiblePeople}
              lang={lang}
              onOpenPerson={handleOpenPerson}
            />
          ) : null}

          {tab === 'ctrl' ? (
            <ControlTab
              data={data}
              section={activeSection}
              mgr={activeMgr}
              lang={lang}
              role={role}
              rsec={rsec}
              rfl={rfl}
              serverToken={serverToken}
              online={online}
              hasPendingPublish={hasPendingPublish}
              onRetryCloudSync={async () => {
                if (isOfflineNetwork()) return false;
                try {
                  await pullLatestFromCloud();
                  return !lsGet(CLOUD_PENDING_KEY);
                } catch {
                  return false;
                }
              }}
              ct={effectiveCt}
              cp={cp}
              selectedPersonId={selectedPersonId}
              onSelectPersonId={setSelectedPersonId}
              onSelectCt={(nextCt) => {
                if (!isControllerRole) setCt(nextCt);
              }}
              onSelectCp={setCp}
              onSetServerToken={setServerToken}
              onLogin={async (newRole, sec, fl, pinHash, teamChoice) => {
                if (!newRole) return;
                const epoch = ++sessionEpochRef.current;
                const ses = await buildSignedSession(newRole, sec, fl, pinHash);
                if (sessionEpochRef.current !== epoch) return;
                saveSignedSession(ses);
                roleRef.current = newRole;
                setRole(newRole);
                setRsec(sec);
                setRfl(fl);
                if (teamChoice) {
                  setCt(teamChoice);
                  setTf(teamChoice);
                  lsSet('qlt-tf', teamChoice);
                }
                setCp('leave');
              }}
              onRefreshSessionPin={async (newPinHash) => {
                if (!role) return;
                const epoch = ++sessionEpochRef.current;
                const ses = await buildSignedSession(role, rsec, rfl, newPinHash);
                if (sessionEpochRef.current !== epoch) return;
                saveSignedSession(ses);
              }}
              onLogout={() => {
                sessionEpochRef.current += 1;
                roleRef.current = '';
                setRole('');
                setRsec('');
                setRfl(0);
                setServerToken('');
                saveSignedSession(null);
              }}
              onMutateData={mutateData}
              onSwitchSection={(nextSecId) => {
                setSecId(nextSecId);
                lsSet('qlt-sec', nextSecId);
                setTf('all');
                lsSet('qlt-tf', 'all');
                setProfIdx(0);
                setSelectedPersonId('');
              }}
              onImportFullData={handleImportFullData}
            />
          ) : null}
          {tab === 'dash' ? (
            <footer className="footer-line" id="dev">
              <div className="footer-right">
                <div className="footer-actions">
                  <button
                    type="button"
                    className="sm"
                    data-chk=""
                    onClick={() => {
                      void syncUpdates(true);
                    }}
                  >
                    <RefreshCw size={12} strokeWidth={2.2} aria-hidden="true" />
                    <span>{tr(lang, 'chkNow')}</span>
                  </button>
                </div>
                <span className="footer-status">
                  {checkStatus.s === 'ok'
                    ? `${tr(lang, 'chkOk')} · ${new Date(checkStatus.t).toLocaleTimeString(getLocale(lang), { hour: '2-digit', minute: '2-digit' })}`
                    : checkStatus.s === 'offline'
                      ? tr(lang, 'chkOffline')
                      : checkStatus.s === 'fail'
                        ? tr(lang, 'chkFail')
                        : `${tr(lang, 'dev')} ${tr(lang, 'devN')}`}
                </span>
              </div>

              <div className="footer-meta">
                <div>
                  <span style={{ color: 'var(--tx-2)', fontWeight: 600 }}>{tr(lang, 'title')}</span> · v
                  {APP_VERSION}
                  {data.upd ? (
                    <span id="upd">
                      {' '}
                      · {formatDateTimeDMY(data.upd, lang)}
                    </span>
                  ) : (
                    <span id="upd" />
                  )}
                </div>
                <div className="footer-copy">
                  All Rights Reserved by <span>Hasanur R.</span>
                </div>
              </div>
            </footer>
          ) : null}
        </main>

        {!isDesktop ? (
          <nav className="tabs" id="tabs" aria-label="Main navigation">
            {mainTabs.map(([k, label]) => {
              const TabIcon =
                k === 'dash'
                  ? LayoutGrid
                  : k === 'lines'
                    ? GitBranch
                    : k === 'night'
                      ? MoonStar
                      : k === 'prof'
                        ? UserRound
                        : k === 'list'
                          ? Table2
                          : SlidersHorizontal;
              return (
                <button
                  key={k}
                  type="button"
                  className={tab === k ? 'on' : ''}
                  onClick={() => handleTabChange(k)}
                >
                  <TabIcon className="tab-ico" aria-hidden="true" />
                  <span className="tab-lbl">{label.replace(/^🔒\s*/, '')}</span>
                </button>
              );
            })}
          </nav>
        ) : null}
      </div>
      ) : null}

      {!gateGrant ? (
        <QualityGateModal
          data={data}
          lang={lang}
          screenLocked={screenLocked}
          onToggleLang={() => {
            const nextLang: Lang = lang === 'bn' ? 'en' : 'bn';
            setLang(nextLang);
            lsSet('qlt-lang', nextLang);
          }}
          onUnlockStaff={(grant) => {
            const nextKey = gateUserKey(grant);
            const isSameResume = Boolean(
              (lastUnlockedKeyRef.current && lastUnlockedKeyRef.current === nextKey) || role,
            );
            lastUnlockedKeyRef.current = nextKey;
            setHasUnlockedOnce(true);
            setScreenLocked(false);
            saveGateSession(grant);
            setGateGrant(grant);
            if (!isSameResume) {
              if (grant.sectionId) {
                setSecId(grant.sectionId);
                lsSet('qlt-sec', grant.sectionId);
              }
              if (grant.teamKey) {
                setTf(grant.teamKey);
                lsSet('qlt-tf', grant.teamKey);
                setLt(grant.teamKey);
                setCt(grant.teamKey);
              } else {
                setTf('all');
                lsSet('qlt-tf', 'all');
              }
              setProfIdx(0);
            }
          }}
          onUnlockAdmin={async (grant, sId, flNo, pinHash, tok) => {
            const epoch = ++sessionEpochRef.current;
            const ses = await buildSignedSession('master', sId, flNo, pinHash);
            if (sessionEpochRef.current !== epoch) return;
            lastUnlockedKeyRef.current = gateUserKey(grant);
            setHasUnlockedOnce(true);
            setScreenLocked(false);
            saveSignedSession(ses);
            saveGateSession(grant);
            setGateGrant(grant);
            roleRef.current = 'master';
            setRole('master');
            setRsec(sId);
            setRfl(flNo);
            if (tok) setServerToken(tok);
          }}
        />
      ) : null}

      {gateGrant && quizModalMode ? (
        <QuizModal
          mode={quizModalMode}
          lang={lang}
          questions={dailyQuestions}
          quizState={quizState}
          vanished={quizVanished}
          onAcceptGreeting={() => setQuizModalMode('quiz')}
          onDismissGreeting={() => {
            setQuizState((cur) => {
              const base = cur.date === quizDate ? cur : blankDailyQuizState(quizDate);
              const next: DailyQuizUserState = { ...base, promptDismissed: true };
              saveUserQuizState(quizUserKey, next);
              return next;
            });
            setQuizModalMode(null);
          }}
          onSelectAnswer={handleSelectDailyQuizAnswer}
          onClose={() => setQuizModalMode(null)}
        />
      ) : null}

      <QuickSearchModal
        open={Boolean(gateGrant && searchOpen)}
        people={allPeople}
        section={activeSection}
        lang={lang}
        onClose={() => setSearchOpen(false)}
        onSelectPerson={(personId) => handleOpenPerson(personId)}
      />
    </>
  );
}
