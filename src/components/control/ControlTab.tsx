import { ChangeEvent, useEffect, useMemo, useRef, useState } from 'react';
import { ChevronDown, ChevronUp, Pencil, Trash2 } from 'lucide-react';
import type {
  ControlSubTab,
  Lang,
  LeaveType,
  ManagerProfile,
  Notice,
  Person,
  ProfileBase,
  QualityHubData,
  QuizQuestion,
  Role,
  Section,
  Team,
  TeamKey,
} from '../../types';
import { GAS_CODE_TEMPLATE } from '../../data/gasOtpTemplate';
import { CL_LIMIT, ML_LIMIT, POST_OPTIONS, TEAM_KEYS } from '../../data/initialData';
import { fmtNum, tr } from '../../i18n/translations';
import { QualitySelect } from '../QualitySelect';
import { hashPinSecure, needsHashUpgrade, verifyPin } from '../../utils/crypto';
import {
  decryptBackupPayload,
  encryptBackupPayload,
  isEncryptedBackupEnvelope,
} from '../../utils/dataVault';
import {
  authScopeKey,
  canEditTeamData,
  canManageAccountTarget,
  canResetOtherUserPin,
  checkAuthLockout,
  clearAuthFailures,
  clearRecoveryEmailViaApi,
  encryptRecoveryEmailViaApi,
  fetchMailStatusViaApi,
  recordAuthFailure,
  requestOtpViaApi,
  requestServerSessionToken,
  requestServerSessionTokenDetailed,
  resetGasOtpStatusCache,
  verifyOtpViaApi,
} from '../../utils/authSecurity';
import { formatFullDate, formatShortDate, todayStr } from '../../utils/date';
import { DmyDateInput } from '../DmyDateInput';
import {
  applyLeaveEntry,
  autoAllocatePosts,
  avatarGradient,
  blankManager,
  blankProfile,
  CONTROLLER_LINE,
  CONTROLLER_POST,
  expandDesignation,
  fillSection,
  floorTitle,
  makeFloor,
  makeId,
  parseAndValidateBackup,
  postName,
  removeLeaveEntry,
  serializeData,
  shortName,
  teamDisplayName,
  updateLeaveEntry,
} from '../../utils/qualityLogic';
import { collectDesignations } from '../../utils/qualityGate';
import { parseRosterInputText, upsertStaffRoster } from '../../utils/rosterImport';
import {
  downloadStandaloneHtmlDetailed,
  isStandaloneRuntimeEnvironment,
} from '../../utils/standaloneDownload';
import { AbsentBar, LEAVE_COLORS, LeaveBar } from '../CommonBlocks';
import { ControlNightSubtab, type NightDraftHandle } from './ControlNightSubtab';
import { ProfileFormFields } from './ProfileFormFields';

interface ControlTabProps {
  data: QualityHubData;
  section: Section;
  mgr: ManagerProfile;
  lang: Lang;
  role: Role;
  rsec: string;
  rfl: number;
  serverToken: string;
  online?: boolean;
  hasPendingPublish?: boolean;
  onRetryCloudSync?: () => Promise<boolean>;
  ct: TeamKey;
  cp: ControlSubTab;
  selectedPersonId: string;
  onSelectPersonId: (id: string) => void;
  onSelectCt: (ct: TeamKey) => void;
  onSelectCp: (cp: ControlSubTab) => void;
  onSetServerToken: (token: string) => void;
  onLogin: (
    role: Role,
    rsec: string,
    rfl: number,
    pinHash: string,
    teamChoice?: TeamKey,
  ) => void | Promise<void>;
  onRefreshSessionPin: (newPinHash: string) => Promise<void>;
  onLogout: () => void;
  onMutateData: (updater: (prev: QualityHubData) => QualityHubData) => Promise<boolean>;
  onSwitchSection: (secId: string) => void;
  onImportFullData: (imported: QualityHubData) => void;
}

export function ControlTab({
  data,
  section,
  mgr,
  lang,
  role,
  rsec,
  rfl,
  serverToken,
  online = true,
  hasPendingPublish = false,
  onRetryCloudSync,
  ct,
  cp,
  selectedPersonId,
  onSelectPersonId,
  onSelectCt,
  onSelectCp,
  onSetServerToken,
  onLogin,
  onRefreshSessionPin,
  onLogout,
  onMutateData,
  onSwitchSection,
  onImportFullData,
}: ControlTabProps) {
  const [loginRole, setLoginRole] = useState<Role>('');
  const [pinInput, setPinInput] = useState('');
  const [pinMsg, setPinMsg] = useState('');
  const [otpMode, setOtpMode] = useState(false);
  const [otpSent, setOtpSent] = useState(false);
  const [otpViaGas, setOtpViaGas] = useState(false);
  const [otpBusy, setOtpBusy] = useState(false);
  const [otpInput, setOtpInput] = useState('');
  const [otpNewPin, setOtpNewPin] = useState('');
  const [otpMsg, setOtpMsg] = useState('');
  const [otpOkMsg, setOtpOkMsg] = useState('');
  const [mailStatusNote, setMailStatusNote] = useState('');
  const [gasCopiedNote, setGasCopiedNote] = useState('');
  const [statusNote, setStatusNote] = useState('');
  const [isPublishing, setIsPublishing] = useState(false);
  const [syncingPending, setSyncingPending] = useState(false);
  const [tmsg, setTmsg] = useState('');

  // Quality subtab local states
  const [leaveType, setLeaveType] = useState<LeaveType>('cl');
  const [leaveFrom, setLeaveFrom] = useState(() => todayStr());
  const [leaveTo, setLeaveTo] = useState(() => todayStr());
  const [leaveMsg, setLeaveMsg] = useState('');
  const [editingLogId, setEditingLogId] = useState('');
  const [editLogType, setEditLogType] = useState<LeaveType>('cl');
  const [editLogFrom, setEditLogFrom] = useState('');
  const [editLogTo, setEditLogTo] = useState('');
  const [showAllLogs, setShowAllLogs] = useState(false);
  const [confirmDeletePersonId, setConfirmDeletePersonId] = useState('');
  const [addMsg, setAddMsg] = useState('');
  const [addPersonLine, setAddPersonLine] = useState<number>(0);
  const [editPersonMsg, setEditPersonMsg] = useState('');
  const [editPersonLine, setEditPersonLine] = useState<number>(0);
  const [editPersonDraft, setEditPersonDraft] = useState<ProfileBase>(blankProfile());
  const [addPersonDraft, setAddPersonDraft] = useState<ProfileBase>(() => ({
    ...blankProfile(),
    dp: 'Finishing Quality',
    l: 'SSL, GENDA',
  }));
  const [bulkText, setBulkText] = useState('');
  const [bulkMsg, setBulkMsg] = useState('');

  // Posts subtab state
  const [postMsg, setPostMsg] = useState('');
  const [postLineFilter, setPostLineFilter] = useState<string>('all');

  // Notice subtab state
  const [noticeTarget, setNoticeTarget] = useState<string>(ct);
  const [noticeText, setNoticeText] = useState('');
  const [noticePinned, setNoticePinned] = useState(false);

  // Team subtab state
  const [ctrlDraft, setCtrlDraft] = useState<ProfileBase>(section.teams[ct].ctrl);
  const [mgrDraft, setMgrDraft] = useState<ProfileBase>(mgr);
  const [lineDraft0, setLineDraft0] = useState(String(section.teams[ct].lines[0]));
  const [lineDraft1, setLineDraft1] = useState(String(section.teams[ct].lines[1]));
  const [ctrlPinInput, setCtrlPinInput] = useState('');
  const [mgrPinInput, setMgrPinInput] = useState('');
  const [myNewPinInput, setMyNewPinInput] = useState('');

  // Accounts subtab state
  const [accOpen, setAccOpen] = useState<Record<string, boolean>>({});
  const [accDrafts, setAccDrafts] = useState<Record<string, ProfileBase>>({});
  const [accPins, setAccPins] = useState<Record<string, string>>({});
  const [accEmails, setAccEmails] = useState<Record<string, string>>({});
  const [accUnlockPin, setAccUnlockPin] = useState('');
  const [accEmailBusy, setAccEmailBusy] = useState('');
  const [confirmRemoveAcc, setConfirmRemoveAcc] = useState('');
  const [brandDraft, setBrandDraft] = useState(data.brand);
  const [newFactoryName, setNewFactoryName] = useState('');
  const [secDrafts, setSecDrafts] = useState<
    Record<string, { name: string; floor: string; factory: string }>
  >({});
  const [newSecName, setNewSecName] = useState('');
  const [newSecFloor, setNewSecFloor] = useState(String(section.floor));
  const [newSecFactory, setNewSecFactory] = useState(
    () => (data.brand.factories && data.brand.factories[0]) || 'Unit 1',
  );
  const [confirmDeleteSecId, setConfirmDeleteSecId] = useState('');
  const [qzCat, setQzCat] = useState<'quality' | 'tape'>('quality');
  const [qzPrompt, setQzPrompt] = useState('');
  const [qzOpts, setQzOpts] = useState<[string, string, string, string]>(['', '', '', '']);
  const [qzPromptAlt, setQzPromptAlt] = useState('');
  const [qzOptsAlt, setQzOptsAlt] = useState<[string, string, string, string]>(['', '', '', '']);
  const [qzAns, setQzAns] = useState(0);
  const [qzMsg, setQzMsg] = useState('');

  // Master-only Backup state
  const [backupTextOpen, setBackupTextOpen] = useState(false);
  const [backupEncryptPass, setBackupEncryptPass] = useState('');
  const [importDecryptPass, setImportDecryptPass] = useState('');
  const [importBusy, setImportBusy] = useState(false);
  const [importPasteText, setImportPasteText] = useState('');
  const [importFileText, setImportFileText] = useState('');
  const [importArmed, setImportArmed] = useState(false);
  const [importMsg, setImportMsg] = useState('');
  const [dlMsg, setDlMsg] = useState('');
  const [downloadingHtml, setDownloadingHtml] = useState(false);
  const [backupUnlockPin, setBackupUnlockPin] = useState('');
  const [logoutPromptItems, setLogoutPromptItems] = useState<string[] | null>(null);
  const [logoutBusy, setLogoutBusy] = useState(false);
  const nightDraftRef = useRef<NightDraftHandle | null>(null);
  const gasTextareaRef = useRef<HTMLTextAreaElement | null>(null);
  const prevTodayRef = useRef(todayStr());

  const designationSuggestions = useMemo(() => collectDesignations(data), [data]);

  const isMaster = role === 'master';
  const isTop = role === 'master' || role === 'qm';
  const isMgr = isTop || (role === 'mgr' && section.floor === rfl);
  const hasEditAccess = Boolean(role && (isMgr || (role === ct && rsec === section.id)));

  const activeTeam = section.teams[ct];
  const selectedPerson = activeTeam.people.find((p) => p.id === selectedPersonId);

  // Keep editable drafts synced when selected person, team, section, or brand changes
  useEffect(() => {
    setEditPersonMsg('');
    if (selectedPerson) {
      setEditPersonDraft({
        n: selectedPerson.n,
        c: selectedPerson.c,
        m: selectedPerson.m,
        m2: selectedPerson.m2 || '',
        ds: selectedPerson.ds,
        dp: selectedPerson.dp,
        l: selectedPerson.l,
        j: selectedPerson.j,
        pin: '',
      });
      setEditPersonLine(selectedPerson.line || 0);
    }
  }, [
    selectedPerson?.id,
    selectedPerson?.n,
    selectedPerson?.c,
    selectedPerson?.m,
    selectedPerson?.m2,
    selectedPerson?.ds,
    selectedPerson?.dp,
    selectedPerson?.l,
    selectedPerson?.j,
    selectedPerson?.line,
    section.id,
    ct,
  ]);

  useEffect(() => {
    setCtrlDraft({ ...section.teams[ct].ctrl });
    setLineDraft0(String(section.teams[ct].lines[0]));
    setLineDraft1(String(section.teams[ct].lines[1]));
  }, [
    section.id,
    ct,
    activeTeam.ctrl.n,
    activeTeam.ctrl.c,
    activeTeam.ctrl.m,
    activeTeam.ctrl.m2,
    activeTeam.ctrl.ds,
    activeTeam.ctrl.dp,
    activeTeam.ctrl.l,
    activeTeam.ctrl.j,
    activeTeam.lines[0],
    activeTeam.lines[1],
  ]);

  useEffect(() => {
    setNoticeTarget(isTop ? 'qm' : isMgr ? 'all' : ct);
  }, [section.id, ct, role, isTop, isMgr]);

  useEffect(() => {
    const today = todayStr();
    prevTodayRef.current = today;
    setEditingLogId('');
    setShowAllLogs(false);
    setLeaveMsg('');
    setPostMsg('');
    setPostLineFilter('all');
    setConfirmDeletePersonId('');
    setAddMsg('');
    setBulkMsg('');
    setAddPersonLine(0);
    setLeaveFrom(today);
    setLeaveTo(today);
  }, [section.id, ct]);

  useEffect(() => {
    setShowAllLogs(false);
  }, [selectedPersonId]);

  useEffect(() => {
    const id = window.setInterval(() => {
      const nowToday = todayStr();
      if (nowToday !== prevTodayRef.current) {
        const oldToday = prevTodayRef.current;
        prevTodayRef.current = nowToday;
        setLeaveFrom((f) => (f === oldToday ? nowToday : f));
        setLeaveTo((t) => (t === oldToday ? nowToday : t));
      }
    }, 30000);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    setAccOpen({});
    setAccPins({});
    setAccEmails({});
    setAccUnlockPin('');
    setCtrlPinInput('');
    setMgrPinInput('');
    setMyNewPinInput('');
    setConfirmRemoveAcc('');
    setConfirmDeleteSecId('');
  }, [role]);

  useEffect(() => {
    setMgrDraft({ ...mgr });
  }, [section.floor, mgr.n, mgr.c, mgr.m, mgr.m2, mgr.ds, mgr.dp, mgr.l, mgr.j]);

  useEffect(() => {
    setBrandDraft(data.brand);
  }, [data.brand]);

  useEffect(() => {
    if ((cp === 'backup' && !isMaster) || (cp === 'acc' && !isMgr)) {
      onSelectCp('leave');
    }
  }, [cp, isMaster, isMgr, onSelectCp]);

  const updateCurrentTeam = (updater: (team: Team) => Team): Promise<boolean> => {
    if (!canEditTeamData(role, rsec, rfl, section, ct)) return Promise.resolve(false);
    return onMutateData((prev) => {
      const next = structuredClone(prev);
      const secObj = next.sections.find((s) => s.id === section.id);
      if (secObj) {
        secObj.teams[ct] = updater(secObj.teams[ct]);
      }
      return next;
    });
  };

  const updateCurrentSection = (updater: (secObj: Section) => Section): Promise<boolean> => {
    if (!hasEditAccess) return Promise.resolve(false);
    return onMutateData((prev) => {
      const next = structuredClone(prev);
      const idx = next.sections.findIndex((s) => s.id === section.id);
      if (idx >= 0) {
        next.sections[idx] = updater(next.sections[idx]);
      }
      return next;
    });
  };

  const publishStatus = async (promise: Promise<boolean>) => {
    setStatusNote(tr(lang, 'publishing'));
    const ok = await promise;
    setStatusNote(ok ? '✔ ' + tr(lang, 'saved') : '⚠ ' + tr(lang, 'savedOffline'));
  };

  const whoLabel = (): string => {
    if (role === 'master') return tr(lang, 'master');
    if (role === 'qm') return data.qm.n || tr(lang, 'qm');
    if (role === 'mgr') return mgr.n || tr(lang, 'mgr');
    if (role === 'c1' || role === 'c2') return section.teams[role].ctrl.n;
    return '';
  };

  // --- Login View ---
  if (!role) {
    const roleOptions: Array<[Exclude<Role, ''>, string, string, string]> = [
      ['master', tr(lang, 'master'), data.master.pin, '👑'],
      ['qm', data.qm.n ? shortName(data.qm.n) : tr(lang, 'qm'), data.qm.n, '⭐'],
      [
        'mgr',
        `${mgr.n ? shortName(mgr.n) : tr(lang, 'mgr')} · ${floorTitle(section.floor, lang)}`,
        mgr.n,
        '👔',
      ],
      ['c1', teamDisplayName(section, 'c1', lang), section.teams.c1.ctrl.n, '🧑‍💼'],
      ['c2', teamDisplayName(section, 'c2', lang), section.teams.c2.ctrl.n, '🧑‍💼'],
    ];

    const selectedObj =
      loginRole === 'master'
        ? data.master
        : loginRole === 'qm'
          ? data.qm
          : loginRole === 'mgr'
            ? mgr
            : loginRole
              ? section.teams[loginRole].ctrl
              : null;

    const unconfiguredMsg = (r: Exclude<Role, ''>): string => {
      if (r === 'qm') return tr(lang, 'needQmSetup');
      if (r === 'mgr') return tr(lang, 'needMgrSetup');
      if (r === 'c1' || r === 'c2') return tr(lang, 'needSetup');
      return tr(lang, 'setpin');
    };

    const selectedCanLoginInput = Boolean(
      selectedObj && (selectedObj.pin || loginRole === 'master'),
    );

    const handleLoginSubmit = async () => {
      if (!loginRole || !selectedObj) return;
      if (!selectedObj.pin && loginRole !== 'master') {
        setPinMsg(unconfiguredMsg(loginRole));
        return;
      }

      const scope = authScopeKey(loginRole, section.id, section.floor);
      const lockedSec = checkAuthLockout(scope);
      if (lockedSec > 0) {
        setPinMsg(`${tr(lang, 'lockedOut')} ${fmtNum(lockedSec, lang)}s`);
        return;
      }

      const v = pinInput.trim();
      if (v.length < 4) {
        setPinMsg(tr(lang, 'short'));
        return;
      }

      let activeHash = selectedObj.pin;
      let bootstrapAdmin = false;
      let upgradedLegacy = false;
      if (!activeHash) {
        // Initial bootstrap strictly when Admin has never set a PIN yet
        activeHash = await hashPinSecure(v);
        bootstrapAdmin = true;
      } else {
        const matched = await verifyPin(loginRole, v, activeHash);
        if (!matched) {
          const lockApplied = recordAuthFailure(scope);
          setPinMsg(
            lockApplied > 0
              ? `${tr(lang, 'lockedOut')} ${fmtNum(lockApplied, lang)}s`
              : tr(lang, 'wrong'),
          );
          return;
        }
        // Transparently upgrade legacy unsalted SHA-256 PIN hashes to salted PBKDF2
        if (needsHashUpgrade(activeHash)) {
          activeHash = await hashPinSecure(v);
          upgradedLegacy = true;
        }
      }

      const roleToSign = loginRole;
      const secId = section.id;
      const flNo = section.floor;

      clearAuthFailures(scope);
      setPinMsg('');
      setPinInput('');
      setOtpMode(false);
      setOtpSent(false);
      setOtpMsg('');
      setOtpOkMsg('');
      setLoginRole('');
      await onLogin(
        roleToSign,
        secId,
        flNo,
        activeHash,
        roleToSign === 'c1' || roleToSign === 'c2' ? roleToSign : undefined,
      );

      if (bootstrapAdmin) {
        await onMutateData((prev) => {
          const next = structuredClone(prev);
          if (!next.master.pin) next.master.pin = activeHash;
          return next;
        });
      } else if (upgradedLegacy) {
        await onMutateData((prev) => {
          const next = structuredClone(prev);
          if (roleToSign === 'master') next.master.pin = activeHash;
          else if (roleToSign === 'qm') next.qm.pin = activeHash;
          else if (roleToSign === 'mgr') {
            const fl = next.floors.find((f) => f.n === flNo);
            if (fl) fl.mgr.pin = activeHash;
          } else {
            const s = next.sections.find((x) => x.id === secId);
            if (s) s.teams[roleToSign].ctrl.pin = activeHash;
          }
          return next;
        });
      }

      if (roleToSign === 'master') {
        void requestServerSessionToken(roleToSign, secId, flNo, v, activeHash).then((tok) => {
          if (tok) onSetServerToken(tok);
        });
      }
    };

    const selectedEncEmail =
      loginRole === 'master'
        ? data.master.encEmail || ''
        : loginRole === 'qm'
          ? data.qm.encEmail || ''
          : loginRole === 'mgr'
            ? mgr.encEmail || ''
            : loginRole
              ? section.teams[loginRole].ctrl.encEmail || ''
              : '';

    const handleSendOtp = async () => {
      if (!loginRole || otpBusy) return;
      setOtpBusy(true);
      setOtpMsg('');
      setOtpOkMsg('');
      try {
        const res = await requestOtpViaApi(loginRole, section.id, section.floor, selectedEncEmail);
        if (!res.ok) {
          setOtpViaGas(false);
          if (res.offline) {
            setOtpMsg(tr(lang, 'otpOffline'));
          } else if (res.noRecoveryEmail) {
            setOtpMsg(res.error || tr(lang, 'recEmailNone'));
          } else if (res.apiUnavailable) {
            const titleHint =
              res.htmlTitle && !/qualityhub/i.test(res.htmlTitle)
                ? ` [${res.htmlTitle}]`
                : '';
            setOtpMsg(tr(lang, 'apiUnavailableOtp') + titleHint);
          } else if (res.needsMailSetup) {
            setOtpMsg(tr(lang, 'otpMailSetupHint'));
          } else {
            setOtpMsg(res.error || tr(lang, 'wrong'));
          }
        } else {
          setOtpViaGas(Boolean(res.viaGas));
          setOtpSent(true);
          setOtpOkMsg(tr(lang, 'otpSent'));
        }
      } finally {
        setOtpBusy(false);
      }
    };

    const handleVerifyOtpReset = async () => {
      if (!loginRole || otpBusy) return;
      const cleanPin = otpNewPin.trim();
      if (cleanPin.length < 4) {
        setOtpMsg(tr(lang, 'short'));
        return;
      }
      setOtpBusy(true);
      setOtpMsg('');
      setOtpOkMsg('');
      try {
        const res = await verifyOtpViaApi(
          loginRole,
          section.id,
          section.floor,
          otpInput,
          cleanPin,
          otpViaGas,
        );
        if (!res.ok || !res.newPinHash) {
          setOtpMsg(
            res.offline
              ? tr(lang, 'otpOffline')
              : res.apiUnavailable
                ? tr(lang, 'apiUnavailableOtp')
                : res.error || tr(lang, 'wrong'),
          );
          return;
        }
        const roleToUpdate = loginRole;
        const secId = section.id;
        const flNo = section.floor;
        const newHash = res.newPinHash;
        await onMutateData((prev) => {
          const next = structuredClone(prev);
          if (roleToUpdate === 'master') next.master.pin = newHash;
          else if (roleToUpdate === 'qm') next.qm.pin = newHash;
          else if (roleToUpdate === 'mgr') {
            const fl = next.floors.find((f) => f.n === flNo);
            if (fl) fl.mgr.pin = newHash;
          } else {
            const s = next.sections.find((x) => x.id === secId);
            if (s) s.teams[roleToUpdate].ctrl.pin = newHash;
          }
          return next;
        });
        clearAuthFailures(authScopeKey(roleToUpdate, secId, flNo));
        setOtpMode(false);
        setOtpSent(false);
        setOtpViaGas(false);
        setOtpInput('');
        setOtpNewPin('');
        setOtpOkMsg('✔ ' + tr(lang, 'otpResetOk'));
      } finally {
        setOtpBusy(false);
      }
    };

    return (
      <div className="c">
        <b>🔒 {tr(lang, 'login')}</b>
        <div className="m" style={{ marginTop: 6 }}>
          {tr(lang, 'chooseRole')}
        </div>
        <div className="chips">
          {roleOptions.map(([k, label, flag, icon]) => (
            <button
              key={k}
              type="button"
              className={`chip ${loginRole === k ? 'on' : ''}`}
              onClick={() => {
                setLoginRole(k);
                setPinMsg('');
                setOtpMode(false);
                setOtpSent(false);
                setOtpViaGas(false);
                setOtpMsg('');
                setOtpOkMsg('');
              }}
            >
              {icon} {label}
              {flag ? '' : ` (${tr(lang, 'notSet')})`}
            </button>
          ))}
        </div>

        {loginRole && selectedObj ? (
          <div className="f">
            {!otpMode ? (
              <>
                <div className="m">
                  {selectedObj.pin ? tr(lang, 'pin') : unconfiguredMsg(loginRole)}
                </div>
                {selectedCanLoginInput ? (
                  <>
                    <input
                      id="pinI"
                      type="password"
                      inputMode="numeric"
                      autoComplete="off"
                      aria-label={tr(lang, 'pin')}
                      value={pinInput}
                      onChange={(e) => setPinInput(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') void handleLoginSubmit();
                      }}
                    />
                    <button type="button" className="p" onClick={() => void handleLoginSubmit()}>
                      {tr(lang, 'login')}
                    </button>
                    <button
                      type="button"
                      className="sm"
                      onClick={() => {
                        setOtpMode(true);
                        setOtpSent(false);
                        setOtpMsg('');
                        setOtpOkMsg('');
                        setPinMsg('');
                      }}
                    >
                      📧 {tr(lang, 'forgotPin')}
                    </button>
                  </>
                ) : (
                  <button
                    type="button"
                    className="sm"
                    onClick={() => {
                      setOtpMode(true);
                      setOtpSent(false);
                      setOtpMsg('');
                      setOtpOkMsg('');
                      setPinMsg('');
                    }}
                  >
                    📧 {tr(lang, 'forgotPin')}
                  </button>
                )}
              </>
            ) : (
              <>
                <div className="m">{tr(lang, 'forgotPin')}</div>
                <button
                  type="button"
                  className="p"
                  disabled={otpBusy}
                  onClick={() => void handleSendOtp()}
                >
                  {otpBusy ? tr(lang, 'sendingOtp') : `📧 ${tr(lang, 'sendOtp')}`}
                </button>
                {otpSent ? (
                  <>
                    <input
                      id="otpI"
                      type="text"
                      inputMode="numeric"
                      maxLength={6}
                      autoComplete="one-time-code"
                      aria-label={tr(lang, 'otpCode')}
                      placeholder={tr(lang, 'otpCode')}
                      value={otpInput}
                      onChange={(e) => setOtpInput(e.target.value)}
                    />
                    <input
                      id="otpNewPin"
                      type="password"
                      inputMode="numeric"
                      autoComplete="new-password"
                      aria-label={tr(lang, 'newPinLbl')}
                      placeholder={tr(lang, 'newPinLbl')}
                      value={otpNewPin}
                      onChange={(e) => setOtpNewPin(e.target.value)}
                    />
                    <button
                      type="button"
                      className="p"
                      disabled={otpBusy}
                      onClick={() => void handleVerifyOtpReset()}
                    >
                      {tr(lang, 'verifyOtpBtn')}
                    </button>
                  </>
                ) : null}
                <button
                  type="button"
                  className="sm"
                  onClick={() => {
                    setOtpMode(false);
                    setOtpMsg('');
                  }}
                >
                  ◀ {tr(lang, 'backToLogin')}
                </button>
              </>
            )}
          </div>
        ) : null}

        {otpOkMsg ? (
          <div className="m" style={{ marginTop: 8, color: 'var(--ok)' }}>
            {otpOkMsg}
          </div>
        ) : null}
        {otpMsg ? (
          <div className="bad" style={{ marginTop: 8 }}>
            {otpMsg}
          </div>
        ) : null}
        {pinMsg ? (
          <div className="bad" style={{ marginTop: 8 }}>
            {pinMsg}
          </div>
        ) : null}
      </div>
    );
  }

  // --- Backup Handlers (Admin only) ---
  const triggerJsonBlobDownload = (txt: string, name: string) => {
    try {
      const url = URL.createObjectURL(new Blob([txt], { type: 'application/json' }));
      const a = document.createElement('a');
      a.href = url;
      a.download = name;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 4000);
    } catch {
      setBackupTextOpen(true);
    }
  };

  const handleExportBackup = async () => {
    if (!isMaster) return;
    const plainJson = serializeData(data);
    const pass = backupEncryptPass.trim();
    if (pass && pass.length < 6) {
      setImportMsg(
        lang === 'bn'
          ? 'এনক্রিপশন পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের হতে হবে।'
          : 'Backup password must be at least 6 characters.',
      );
      return;
    }

    let txt = plainJson;
    let name = `QualityHub-backup-${todayStr()}.json`;
    if (pass) {
      try {
        txt = await encryptBackupPayload(plainJson, pass);
        name = `QualityHub-backup-${todayStr()}.encrypted.json`;
        setBackupEncryptPass('');
        setImportMsg(
          lang === 'bn'
            ? '✔ এনক্রিপ্টেড ব্যাকআপ তৈরি হয়েছে (AES-256-GCM)।'
            : '✔ Encrypted backup created (AES-256-GCM).',
        );
      } catch (err) {
        setImportMsg(err instanceof Error ? err.message : tr(lang, 'impBad'));
        return;
      }
    }

    try {
      const file = new File([txt], name, { type: 'application/json' });
      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        navigator.share({ files: [file], title: 'QualityHub backup' }).catch((err: unknown) => {
          const errName = (err as { name?: string })?.name;
          if (errName !== 'AbortError') {
            triggerJsonBlobDownload(txt, name);
          }
        });
        return;
      }
    } catch {
      // Fallback to Blob download
    }
    triggerJsonBlobDownload(txt, name);
  };

  const handleImportFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    if (!isMaster) return;
    const f = e.target.files?.[0];
    if (!f) return;
    if (f.size > 5 * 1024 * 1024) {
      setImportMsg(lang === 'bn' ? '⚠ ফাইলটি অনেক বড় (সর্বোচ্চ ৫ এমবি)' : '⚠ Backup file is too large (max 5 MB).');
      setImportArmed(false);
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const text = String(reader.result || '');
      setImportFileText(text);
      const isEnc = isEncryptedBackupEnvelope(text);
      setImportMsg(
        isEnc
          ? `${f.name} · ${lang === 'bn' ? 'এনক্রিপ্টেড — পাসওয়ার্ড দিন' : 'Encrypted — enter password below'}`
          : `${f.name} ✔`,
      );
      setImportArmed(false);
    };
    reader.onerror = () => {
      setImportMsg(tr(lang, 'impBad'));
      setImportArmed(false);
    };
    reader.readAsText(f);
  };

  const handleImportBackup = async () => {
    if (!isMaster || importBusy) return;
    const raw = importPasteText.trim() || importFileText.trim();
    if (!raw) {
      setImportMsg(tr(lang, 'impBad'));
      setImportArmed(false);
      return;
    }
    if (isEncryptedBackupEnvelope(raw) && !importDecryptPass.trim()) {
      setImportMsg(
        lang === 'bn'
          ? '⚠ এনক্রিপ্টেড ব্যাকআপ খুলতে পাসওয়ার্ড দিন'
          : '⚠ Enter the backup password to decrypt this file.',
      );
      setImportArmed(false);
      return;
    }
    if (!importArmed) {
      setImportArmed(true);
      return;
    }
    setImportArmed(false);
    setImportBusy(true);
    try {
      let jsonText = raw;
      if (isEncryptedBackupEnvelope(raw)) {
        jsonText = await decryptBackupPayload(raw, importDecryptPass);
      }
      const parsed = parseAndValidateBackup(jsonText);
      onImportFullData(parsed);
      setImportFileText('');
      setImportPasteText('');
      setImportDecryptPass('');
      setImportMsg('✔ ' + tr(lang, 'impOk'));
    } catch (err) {
      const msg = err instanceof Error && isEncryptedBackupEnvelope(raw)
        ? err.message
        : tr(lang, 'impBad');
      setImportMsg(msg);
    } finally {
      setImportBusy(false);
    }
  };

  // --- Subtab Definitions ---
  const subTabs: Array<[ControlSubTab, string]> = [
    ['leave', tr(lang, 'leaveTab')],
    ['q', tr(lang, 'addQualityTab')],
    ['post', tr(lang, 'lineAndPost')],
    ['night', tr(lang, 'night')],
    ['notice', tr(lang, 'notice')],
    ['team', tr(lang, 'team')],
    ...(isMgr ? ([['acc', tr(lang, 'accounts')]] as Array<[ControlSubTab, string]>) : []),
    ...(isMaster ? ([['backup', tr(lang, 'backupTab')]] as Array<[ControlSubTab, string]>) : []),
  ];

  // --- Subtab Renderers ---
  const renderLeaveSubtab = () => (
    <>
      <div className="c">
        <b>
          {tr(lang, 'sel')} — {teamDisplayName(section, ct, lang)}
        </b>
        <div className="m">{tr(lang, 'leaveHint')}</div>
        <div className="f">
          <QualitySelect
            id="sp"
            ariaLabel={tr(lang, 'sel')}
            value={selectedPersonId}
            emptyLabel={tr(lang, 'sel')}
            lang={lang}
            onChange={(nextId) => {
              onSelectPersonId(nextId);
              setConfirmDeletePersonId('');
              setLeaveMsg('');
            }}
            options={activeTeam.people.map((p) => ({
              value: p.id,
              label: p.n,
              sub: p.c ? `(${p.c})` : undefined,
              searchText: `${p.c || ''} ${p.m || ''} ${p.m2 || ''} ${p.line || ''}`,
            }))}
          />
        </div>
      </div>

      {selectedPerson ? (
        <>
          <div className="c">
            <div className="row" style={{ justifyContent: 'space-between', alignItems: 'center' }}>
              <b>
                {tr(lang, 'addL')} — {selectedPerson.n}
              </b>
              {leaveFrom !== todayStr() || leaveTo !== todayStr() ? (
                <button
                  type="button"
                  id="leaveTodayBtn"
                  className="sm"
                  onClick={() => {
                    const t = todayStr();
                    setLeaveFrom(t);
                    setLeaveTo(t);
                    setLeaveMsg('');
                  }}
                >
                  {tr(lang, 'todayBtn')}
                </button>
              ) : null}
            </div>
            <div style={{ marginBottom: 8 }}>
              <LeaveBar label={tr(lang, 'cl')} used={selectedPerson.cl} max={CL_LIMIT} type="cl" lang={lang} />
              <LeaveBar label={tr(lang, 'ml')} used={selectedPerson.ml} max={ML_LIMIT} type="ml" lang={lang} />
              <AbsentBar label={tr(lang, 'ab')} count={selectedPerson.ab} lang={lang} />
            </div>
            <div className="f">
              <select
                id="lt"
                aria-label="Leave type"
                value={leaveType}
                onChange={(e) => setLeaveType(e.target.value as LeaveType)}
              >
                <option value="cl">{tr(lang, 'cl')}</option>
                <option value="ml">{tr(lang, 'ml')}</option>
                <option value="ab">{tr(lang, 'ab')}</option>
              </select>
              <div className="f2">
                <div>
                  <label className="m" htmlFor="lf">
                    {tr(lang, 'from')}
                  </label>
                  <DmyDateInput
                    id="lf"
                    lang={lang}
                    value={leaveFrom}
                    onChange={(val) => {
                      setLeaveFrom(val);
                      if (val && (!leaveTo || leaveTo < val)) setLeaveTo(val);
                      if (leaveMsg) setLeaveMsg('');
                    }}
                  />
                </div>
                <div>
                  <label className="m" htmlFor="lto">
                    {tr(lang, 'to')}
                  </label>
                  <DmyDateInput
                    id="lto"
                    lang={lang}
                    min={leaveFrom || undefined}
                    value={leaveTo}
                    onChange={(val) => {
                      setLeaveTo(val);
                      if (leaveMsg) setLeaveMsg('');
                    }}
                  />
                </div>
              </div>
              <button
                type="button"
                className="p"
                onClick={() => {
                  const updated = applyLeaveEntry(
                    activeTeam,
                    selectedPerson.id,
                    leaveType,
                    leaveFrom,
                    leaveTo || leaveFrom,
                  );
                  if (!updated) {
                    setLeaveMsg(tr(lang, 'chk'));
                    return;
                  }
                  void publishStatus(updateCurrentTeam(() => updated));
                  setLeaveMsg('');
                }}
              >
                {tr(lang, 'addL')}
              </button>
              {leaveMsg ? <div className="bad">{leaveMsg}</div> : null}
            </div>

            {(() => {
              const personLogs = activeTeam.log.filter((r) => r.pid === selectedPerson.id);
              if (!personLogs.length) return null;
              const compactLimit = 3;
              const editingIndex = editingLogId
                ? personLogs.findIndex((r) => r.id === editingLogId)
                : -1;
              const isExpanded = showAllLogs || editingIndex >= compactLimit;
              const visibleLogs = isExpanded ? personLogs : personLogs.slice(0, compactLimit);
              return (
                <div className="lv-log-wrap">
                  <div className="lv-log-head">
                    <span>{tr(lang, 'leaves')}</span>
                    <span className="lv-log-count">{fmtNum(personLogs.length, lang)}</span>
                  </div>
                  <div className="lv-log-list">
                    {visibleLogs.map((r) =>
                      editingLogId === r.id ? (
                        <div
                          key={r.id}
                          className="en lv-log-edit"
                          style={{ '--k': LEAVE_COLORS[r.t] } as React.CSSProperties}
                        >
                          <div className="f">
                            <select
                              value={editLogType}
                              onChange={(e) => setEditLogType(e.target.value as LeaveType)}
                            >
                              {(['cl', 'ml', 'ab'] as const).map((k) => (
                                <option key={k} value={k}>
                                  {tr(lang, k)}
                                </option>
                              ))}
                            </select>
                            <div className="f2">
                              <DmyDateInput
                                lang={lang}
                                ariaLabel={tr(lang, 'from')}
                                value={editLogFrom}
                                onChange={(val) => {
                                  setEditLogFrom(val);
                                  if (val && (!editLogTo || editLogTo < val)) setEditLogTo(val);
                                }}
                              />
                              <DmyDateInput
                                lang={lang}
                                ariaLabel={tr(lang, 'to')}
                                min={editLogFrom || undefined}
                                value={editLogTo}
                                onChange={(val) => setEditLogTo(val)}
                              />
                            </div>
                            <div className="row">
                              <button
                                type="button"
                                className="sm p"
                                onClick={() => {
                                  const updated = updateLeaveEntry(
                                    activeTeam,
                                    r.id,
                                    editLogType,
                                    editLogFrom,
                                    editLogTo || editLogFrom,
                                  );
                                  if (!updated) {
                                    setLeaveMsg(tr(lang, 'chk'));
                                    return;
                                  }
                                  void publishStatus(updateCurrentTeam(() => updated));
                                  setEditingLogId('');
                                  setLeaveMsg('');
                                }}
                              >
                                {tr(lang, 'save')}
                              </button>
                              <button
                                type="button"
                                className="sm"
                                onClick={() => setEditingLogId('')}
                              >
                                {tr(lang, 'cancel')}
                              </button>
                              <button
                                type="button"
                                className="sm d"
                                onClick={() => {
                                  void publishStatus(
                                    updateCurrentTeam((tm) => removeLeaveEntry(tm, r.id)),
                                  );
                                  setEditingLogId('');
                                }}
                              >
                                ✖ {tr(lang, 'rm')}
                              </button>
                            </div>
                          </div>
                        </div>
                      ) : (
                        <div
                          key={r.id}
                          className="lv-log-row"
                          style={{ '--k': LEAVE_COLORS[r.t] } as React.CSSProperties}
                        >
                          <div className="lv-log-info">
                            <b>{tr(lang, r.t)}</b>
                            <span className="lv-log-sep" aria-hidden="true">
                              ·
                            </span>
                            <span className="lv-log-date">
                              {formatShortDate(r.f, lang)}
                              {r.to !== r.f ? ` – ${formatShortDate(r.to, lang)}` : ''}
                            </span>
                            <span className="lv-log-sep" aria-hidden="true">
                              ·
                            </span>
                            <span className="lv-log-days">
                              {fmtNum(r.d, lang)}{' '}
                              {lang === 'bn'
                                ? tr(lang, 'days')
                                : r.d === 1
                                  ? 'day'
                                  : tr(lang, 'days')}
                            </span>
                          </div>
                          <div className="lv-log-actions">
                            <button
                              type="button"
                              className="lv-log-icon-btn"
                              aria-label={`${tr(lang, 'editS')} ${tr(lang, r.t)} ${formatShortDate(r.f, lang)}`}
                              title={tr(lang, 'editS')}
                              onClick={() => {
                                setEditingLogId(r.id);
                                setEditLogType(r.t);
                                setEditLogFrom(r.f);
                                setEditLogTo(r.to);
                              }}
                            >
                              <Pencil size={13} strokeWidth={2.2} aria-hidden="true" />
                            </button>
                            <button
                              type="button"
                              className="lv-log-icon-btn is-del"
                              aria-label={`${tr(lang, 'rm')} ${tr(lang, r.t)} ${formatShortDate(r.f, lang)}`}
                              title={tr(lang, 'rm')}
                              onClick={() =>
                                void publishStatus(
                                  updateCurrentTeam((tm) => removeLeaveEntry(tm, r.id)),
                                )
                              }
                            >
                              <Trash2 size={13} strokeWidth={2.2} aria-hidden="true" />
                            </button>
                          </div>
                        </div>
                      ),
                    )}
                  </div>
                  {personLogs.length > compactLimit && editingIndex < compactLimit ? (
                    <button
                      type="button"
                      className="lv-log-toggle"
                      onClick={() => setShowAllLogs((prev) => !prev)}
                    >
                      <span>
                        {showAllLogs
                          ? tr(lang, 'showLess')
                          : `${tr(lang, 'showAll')} (${fmtNum(personLogs.length, lang)})`}
                      </span>
                      {showAllLogs ? (
                        <ChevronUp size={14} strokeWidth={2.3} aria-hidden="true" />
                      ) : (
                        <ChevronDown size={14} strokeWidth={2.3} aria-hidden="true" />
                      )}
                    </button>
                  ) : null}
                </div>
              );
            })()}
          </div>

          <div className="c">
            <b>{tr(lang, 'adj')}</b>
            {(['cl', 'ml', 'ab'] as const).map((k) => (
              <div key={k} className="ct">
                <span>{tr(lang, k)}</span>
                <span className="r">
                  <button
                    type="button"
                    aria-label={`Decrease ${tr(lang, k)}`}
                    onClick={() => {
                      void publishStatus(
                        updateCurrentTeam((tm) => {
                          const next = structuredClone(tm);
                          const person = next.people.find((q) => q.id === selectedPerson.id);
                          if (person) person[k] = Math.max(0, person[k] - 1);
                          return next;
                        }),
                      );
                    }}
                  >
                    −
                  </button>
                  <b>{fmtNum(selectedPerson[k], lang)}</b>
                  <button
                    type="button"
                    aria-label={`Increase ${tr(lang, k)}`}
                    onClick={() => {
                      void publishStatus(
                        updateCurrentTeam((tm) => {
                          const next = structuredClone(tm);
                          const person = next.people.find((q) => q.id === selectedPerson.id);
                          if (person) person[k] = Math.max(0, person[k] + 1);
                          return next;
                        }),
                      );
                    }}
                  >
                    +
                  </button>
                </span>
              </div>
            ))}
          </div>
        </>
      ) : null}
    </>
  );

  const renderQualitySubtab = () => {
    const lineSelectOptions = (currentLine: number) => {
      const extra =
        currentLine > 0 && !activeTeam.lines.includes(currentLine) ? [currentLine] : [];
      return (
        <>
          <option value={0}>{tr(lang, 'lineUnassigned')}</option>
          <option value={CONTROLLER_LINE}>{tr(lang, 'controller')}</option>
          {[...activeTeam.lines, ...extra].map((L) => (
            <option key={L} value={L}>
              {tr(lang, 'line')} {fmtNum(L, lang)}
            </option>
          ))}
        </>
      );
    };

    const formatLineOptionSuffix = (p: Person) => {
      const parts: string[] = [];
      if (p.c) parts.push(p.c);
      if (p.line === CONTROLLER_LINE) parts.push(tr(lang, 'controller'));
      else if (p.line > 0) parts.push(`${tr(lang, 'line')} ${fmtNum(p.line, lang)}`);
      return parts.length ? ` (${parts.join(' · ')})` : '';
    };

    return (
      <>
        <div className="c">
          <b>{tr(lang, 'add')}</b>
          <div className="f">
            <ProfileFormFields
              idPrefix="a"
              value={addPersonDraft}
              lang={lang}
              designationSuggestions={designationSuggestions}
              onChange={(nextVal) => {
                setAddPersonDraft(nextVal);
                if (addMsg) setAddMsg('');
              }}
            />
            <label className="m" htmlFor="aline">
              {tr(lang, 'assignLineLabel')}
            </label>
            <select
              id="aline"
              aria-label={tr(lang, 'assignLineLabel')}
              value={addPersonLine}
              onChange={(e) => setAddPersonLine(+e.target.value)}
            >
              {lineSelectOptions(addPersonLine)}
            </select>
            {addMsg ? <div className="bad">{addMsg}</div> : null}
            <button
              type="button"
              id="addPersonBtn"
              className="p"
              onClick={() => {
                if (!addPersonDraft.n.trim()) {
                  setAddMsg('⚠ ' + tr(lang, 'addNameReq'));
                  return;
                }
                const assignedCtrl = addPersonLine === CONTROLLER_LINE;
                const newPerson: Person = {
                  id: makeId(),
                  n: addPersonDraft.n.trim(),
                  c: addPersonDraft.c.trim(),
                  m: addPersonDraft.m.trim(),
                  m2: (addPersonDraft.m2 || '').trim(),
                  ds: expandDesignation(addPersonDraft.ds),
                  dp: addPersonDraft.dp.trim(),
                  l: addPersonDraft.l.trim(),
                  j: addPersonDraft.j,
                  line: addPersonLine,
                  post: assignedCtrl ? CONTROLLER_POST : '',
                  cl: 0,
                  ml: 0,
                  ab: 0,
                };
                const p = updateCurrentTeam((tm) => {
                  const next = structuredClone(tm);
                  next.people.push(newPerson);
                  return next;
                });
                setAddPersonDraft({
                  ...blankProfile(),
                  dp: 'Finishing Quality',
                  l: 'SSL, GENDA',
                });
                setAddPersonLine(0);
                setAddMsg('');
                void publishStatus(p);
              }}
            >
              {tr(lang, 'add')}
            </button>
          </div>
        </div>

        <div className="c">
          <b>{tr(lang, 'bulk')}</b>
          <div className="m">{tr(lang, 'bulkH')}</div>
          <textarea
            id="bk"
            rows={4}
            style={{ margin: '8px 0' }}
            value={bulkText}
            onChange={(e) => {
              setBulkText(e.target.value);
              if (bulkMsg) setBulkMsg('');
            }}
          />
          {bulkMsg ? (
            <div
              className={bulkMsg.startsWith('✔') ? 'm' : 'bad'}
              style={bulkMsg.startsWith('✔') ? { color: 'var(--ok)', marginBottom: 8 } : { marginBottom: 8 }}
            >
              {bulkMsg}
            </div>
          ) : null}
          <button
            type="button"
            id="bulkImportBtn"
            onClick={() => {
              const entries = parseRosterInputText(bulkText);
              if (!entries.length) {
                setBulkMsg('⚠ ' + tr(lang, 'importNone'));
                return;
              }
              let summaryAdded = 0;
              let summaryUpdated = 0;
              const p = onMutateData((prev) => {
                if (!isMgr) {
                  // Controllers can only upsert within their own team
                  const scopedEntries = entries.map((e) => ({
                    ...e,
                    line:
                      e.line !== undefined &&
                      String(e.line).trim() !== '' &&
                      activeTeam.lines.some((ln) => String(e.line).includes(String(ln)))
                        ? e.line
                        : activeTeam.lines[0] || 0,
                  }));
                  const res = upsertStaffRoster(prev, scopedEntries, {
                    sectionId: section.id,
                    defaultTeamKey: ct,
                  });
                  summaryAdded = res.added;
                  summaryUpdated = res.updated;
                  return res.data;
                }
                const res = upsertStaffRoster(prev, entries, {
                  sectionId: section.id,
                  defaultTeamKey: ct,
                });
                summaryAdded = res.added;
                summaryUpdated = res.updated;
                return res.data;
              });
              setBulkText('');
              setBulkMsg(
                `✔ ${fmtNum(summaryAdded, lang)} ${tr(lang, 'importSummaryAdded')} · ${fmtNum(summaryUpdated, lang)} ${tr(lang, 'importSummaryUpdated')}`,
              );
              void publishStatus(p);
            }}
          >
            {tr(lang, 'importListBtn')}
          </button>
        </div>

        <div className="c">
          <b>
            {tr(lang, 'sel')} — {teamDisplayName(section, ct, lang)}
          </b>
          <div className="m">{tr(lang, 'qualityHint')}</div>
          <div className="f">
            <QualitySelect
              id="sp_q"
              ariaLabel={tr(lang, 'sel')}
              value={selectedPersonId}
              emptyLabel={tr(lang, 'sel')}
              lang={lang}
              onChange={(nextId) => {
                onSelectPersonId(nextId);
                setConfirmDeletePersonId('');
                setLeaveMsg('');
              }}
              options={activeTeam.people.map((p) => ({
                value: p.id,
                label: p.n,
                sub: formatLineOptionSuffix(p).trim() || undefined,
                searchText: `${p.c || ''} ${p.m || ''} ${p.m2 || ''} ${p.line || ''}`,
              }))}
            />
          </div>
        </div>

        {selectedPerson ? (
          <div className="c">
            <b>
              {tr(lang, 'edit')} — {selectedPerson.n}
            </b>
            <div className="f">
              <ProfileFormFields
                idPrefix="e"
                value={editPersonDraft}
                lang={lang}
                designationSuggestions={designationSuggestions}
                onChange={(nextVal) => {
                  setEditPersonDraft(nextVal);
                  if (editPersonMsg) setEditPersonMsg('');
                }}
              />
              <label className="m" htmlFor="eline">
                {tr(lang, 'assignLineLabel')}
              </label>
              <select
                id="eline"
                aria-label={tr(lang, 'assignLineLabel')}
                value={editPersonLine}
                onChange={(e) => setEditPersonLine(+e.target.value)}
              >
                {lineSelectOptions(editPersonLine)}
              </select>
              {editPersonMsg ? <div className="bad">{editPersonMsg}</div> : null}
              <button
                type="button"
                id="saveEditPersonBtn"
                className="p"
                onClick={() => {
                  if (!editPersonDraft.n.trim()) {
                    setEditPersonMsg('⚠ ' + tr(lang, 'addNameReq'));
                    return;
                  }
                  setEditPersonMsg('');
                  void publishStatus(
                    updateCurrentTeam((tm) => {
                      const next = structuredClone(tm);
                      const person = next.people.find((q) => q.id === selectedPerson.id);
                      if (person) {
                        const prevLine = person.line;
                        person.n = editPersonDraft.n.trim();
                        person.c = editPersonDraft.c.trim();
                        person.m = editPersonDraft.m.trim();
                        person.m2 = (editPersonDraft.m2 || '').trim();
                        person.ds = expandDesignation(editPersonDraft.ds);
                        person.dp = editPersonDraft.dp.trim();
                        person.l = editPersonDraft.l.trim();
                        person.j = editPersonDraft.j;
                        person.line = editPersonLine;
                        if (editPersonLine === CONTROLLER_LINE) {
                          person.post = CONTROLLER_POST;
                          next.nd.order = next.nd.order.filter((id) => id !== person.id);
                        } else {
                          if (person.post === CONTROLLER_POST) {
                            person.post = '';
                          } else if (editPersonLine > 0 && person.post && editPersonLine !== prevLine) {
                            const slotCap = POST_OPTIONS.find((o) => o[0] === person.post)?.[3] || 1;
                            const count = next.people.filter(
                              (x) =>
                                x.id !== person.id &&
                                x.line === editPersonLine &&
                                x.post === person.post,
                            ).length;
                            if (count >= slotCap) {
                              person.post = '';
                            }
                          }
                        }
                      }
                      return next;
                    }),
                  );
                }}
              >
                {tr(lang, 'save')}
              </button>
              <button
                type="button"
                className="d"
                onClick={() => {
                  if (confirmDeletePersonId === selectedPerson.id) {
                    void publishStatus(
                      updateCurrentTeam((tm) => {
                        const next = structuredClone(tm);
                        next.people = next.people.filter((q) => q.id !== selectedPerson.id);
                        next.log = next.log.filter((r) => r.pid !== selectedPerson.id);
                        next.nd.order = next.nd.order.filter((id) => id !== selectedPerson.id);
                        return next;
                      }),
                    );
                    onSelectPersonId('');
                    setConfirmDeletePersonId('');
                  } else {
                    setConfirmDeletePersonId(selectedPerson.id);
                  }
                }}
              >
                {confirmDeletePersonId === selectedPerson.id ? tr(lang, 'delA') : tr(lang, 'del')}
              </button>
            </div>
          </div>
        ) : null}
      </>
    );
  };

  const renderPostsSubtab = () => {
    const unassignedCount = activeTeam.people.filter(
      (p) => p.line !== CONTROLLER_LINE && !(p.line > 0),
    ).length;
    const ctrlCount = activeTeam.people.filter((p) => p.line === CONTROLLER_LINE).length;
    const filteredPeople = activeTeam.people.filter((p) => {
      if (postLineFilter === 'all') return true;
      if (postLineFilter === 'unassigned') return p.line !== CONTROLLER_LINE && !(p.line > 0);
      if (postLineFilter === 'ctrl') return p.line === CONTROLLER_LINE;
      return String(p.line) === postLineFilter;
    });

    return (
      <div className="c">
        <div className="row" style={{ justifyContent: 'space-between' }}>
          <b>
            {tr(lang, 'lineAndPost')} — {teamDisplayName(section, ct, lang)}
          </b>
          {section.layout ? (
            <button
              type="button"
              className="sm p"
              onClick={() => {
                void publishStatus(updateCurrentTeam((tm) => autoAllocatePosts(tm)));
                setPostMsg('');
              }}
            >
              {tr(lang, 'autoAlloc')}
            </button>
          ) : null}
        </div>
        <div className="m">{tr(lang, 'lineHint')}</div>

        {activeTeam.people.length ? (
          <div className="chips" style={{ marginTop: 8 }}>
            <button
              type="button"
              className={`chip ${postLineFilter === 'all' ? 'on' : ''}`}
              onClick={() => setPostLineFilter('all')}
            >
              {tr(lang, 'allFilter')} ({fmtNum(activeTeam.people.length, lang)})
            </button>
            {unassignedCount > 0 ? (
              <button
                type="button"
                className={`chip ${postLineFilter === 'unassigned' ? 'on' : ''}`}
                onClick={() => setPostLineFilter('unassigned')}
              >
                {tr(lang, 'unassigned')} ({fmtNum(unassignedCount, lang)})
              </button>
            ) : null}
            {activeTeam.lines.map((L) => {
              const cnt = activeTeam.people.filter((p) => p.line === L).length;
              return (
                <button
                  key={L}
                  type="button"
                  className={`chip ${postLineFilter === String(L) ? 'on' : ''}`}
                  onClick={() => setPostLineFilter(String(L))}
                >
                  {tr(lang, 'line')} {fmtNum(L, lang)} ({fmtNum(cnt, lang)})
                </button>
              );
            })}
            {ctrlCount > 0 ? (
              <button
                type="button"
                className={`chip ${postLineFilter === 'ctrl' ? 'on' : ''}`}
                onClick={() => setPostLineFilter('ctrl')}
              >
                {tr(lang, 'controller')} ({fmtNum(ctrlCount, lang)})
              </button>
            ) : null}
          </div>
        ) : null}

        {postMsg ? <div className="bad">{postMsg}</div> : null}
        {filteredPeople.length ? (
          filteredPeople.map((p) => (
            <div key={p.id} className="as">
              <div style={{ minWidth: 0 }}>
                <b style={{ fontSize: 14, display: 'block' }}>{p.n}</b>
                {p.c ? <span className="m">{p.c}</span> : null}
              </div>
              <select
                aria-label={`${p.n} ${tr(lang, 'line')}`}
                value={p.line}
                onChange={(e) => {
                  const L = +e.target.value;
                  if (L === CONTROLLER_LINE) {
                    setPostMsg('');
                    void publishStatus(
                      updateCurrentTeam((tm) => {
                        const next = structuredClone(tm);
                        const tp = next.people.find((x) => x.id === p.id);
                        if (tp) {
                          tp.line = CONTROLLER_LINE;
                          tp.post = CONTROLLER_POST;
                        }
                        next.nd.order = next.nd.order.filter((id) => id !== p.id);
                        return next;
                      }),
                    );
                    return;
                  }
                  const k = p.post === CONTROLLER_POST ? '' : p.post;
                  if (L > 0 && k) {
                    const slotCap = POST_OPTIONS.find((o) => o[0] === k)?.[3] || 1;
                    const count = activeTeam.people.filter(
                      (x) => x.id !== p.id && x.line === L && x.post === k,
                    ).length;
                    if (count >= slotCap) {
                      setPostMsg(tr(lang, 'full'));
                      return;
                    }
                  }
                  setPostMsg('');
                  void publishStatus(
                    updateCurrentTeam((tm) => {
                      const next = structuredClone(tm);
                      const tp = next.people.find((x) => x.id === p.id);
                      if (tp) {
                        tp.line = L;
                        if (tp.post === CONTROLLER_POST) tp.post = '';
                      }
                      return next;
                    }),
                  );
                }}
              >
                <option value={0}>—</option>
                <option value={CONTROLLER_LINE}>{tr(lang, 'controller')}</option>
                {activeTeam.lines.map((L) => (
                  <option key={L} value={L}>
                    {tr(lang, 'line')} {fmtNum(L, lang)}
                  </option>
                ))}
              </select>

              {section.layout ? (
                <select
                  aria-label={`${p.n} ${tr(lang, 'post')}`}
                  value={p.post}
                  onChange={(e) => {
                    const k = e.target.value;
                    if (k === CONTROLLER_POST) {
                      setPostMsg('');
                      void publishStatus(
                        updateCurrentTeam((tm) => {
                          const next = structuredClone(tm);
                          const tp = next.people.find((x) => x.id === p.id);
                          if (tp) {
                            tp.line = CONTROLLER_LINE;
                            tp.post = CONTROLLER_POST;
                          }
                          next.nd.order = next.nd.order.filter((id) => id !== p.id);
                          return next;
                        }),
                      );
                      return;
                    }
                    const L = p.line === CONTROLLER_LINE ? 0 : p.line;
                    if (L > 0 && k) {
                      const slotCap = POST_OPTIONS.find((o) => o[0] === k)?.[3] || 1;
                      const count = activeTeam.people.filter(
                        (x) => x.id !== p.id && x.line === L && x.post === k,
                      ).length;
                      if (count >= slotCap) {
                        setPostMsg(tr(lang, 'full'));
                        return;
                      }
                    }
                    setPostMsg('');
                    void publishStatus(
                      updateCurrentTeam((tm) => {
                        const next = structuredClone(tm);
                        const tp = next.people.find((x) => x.id === p.id);
                        if (tp) {
                          tp.post = k;
                          if (tp.line === CONTROLLER_LINE) tp.line = 0;
                        }
                        if (k === 'lot') {
                          next.nd.order = next.nd.order.filter((id) => id !== p.id);
                        }
                        return next;
                      }),
                    );
                  }}
                >
                  <option value="">—</option>
                  <option value={CONTROLLER_POST}>{tr(lang, 'controller')}</option>
                  {POST_OPTIONS.map((o) => (
                    <option key={o[0]} value={o[0]}>
                      {postName(o[0], lang)}
                    </option>
                  ))}
                </select>
              ) : null}
            </div>
          ))
        ) : (
          <div className="m" style={{ marginTop: 8 }}>
            {activeTeam.people.length ? tr(lang, 'none') : tr(lang, 'empty')}
          </div>
        )}
      </div>
    );
  };

  const renderNoticeSubtab = () => {
    const rows: Array<[string, Notice, string]> = [];
    if (isTop) data.qm.notices.forEach((x) => rows.push(['qm', x, tr(lang, 'qm')]));
    if (isMgr) mgr.notices.forEach((x) => rows.push(['mgr', x, tr(lang, 'mgr')]));
    (isMgr ? TEAM_KEYS : [ct]).forEach((k) =>
      section.teams[k].notices.forEach((x) =>
        rows.push([k, x, teamDisplayName(section, k, lang)]),
      ),
    );
    rows.sort((a, b) => b[1].d.localeCompare(a[1].d));

    return (
      <div className="c">
        <b>{tr(lang, 'notice')}</b>
        <div className="f">
          {isMgr ? (
            <>
              <label className="m" htmlFor="nto">
                {tr(lang, 'forWho')}
              </label>
              <select
                id="nto"
                value={noticeTarget}
                onChange={(e) => setNoticeTarget(e.target.value)}
              >
                {isTop ? <option value="qm">{tr(lang, 'allFloors')}</option> : null}
                <option value="all">{tr(lang, 'floorAll')}</option>
                {TEAM_KEYS.map((k) => (
                  <option key={k} value={k}>
                    {teamDisplayName(section, k, lang)}
                  </option>
                ))}
              </select>
            </>
          ) : null}
          <textarea
            id="nt"
            rows={3}
            placeholder={tr(lang, 'noteTxt')}
            value={noticeText}
            onChange={(e) => setNoticeText(e.target.value)}
          />
          <label className="row m">
            <input
              id="npin"
              type="checkbox"
              style={{ width: 'auto' }}
              checked={noticePinned}
              onChange={(e) => setNoticePinned(e.target.checked)}
            />{' '}
            {tr(lang, 'pinN')}
          </label>
          <button
            type="button"
            className="p"
            onClick={() => {
              const txt = noticeText.trim();
              if (!txt) return;
              const notice: Notice = {
                id: makeId(),
                t: txt,
                d: todayStr(),
                pin: noticePinned,
              };
              const target = isMgr ? noticeTarget : ct;
              void publishStatus(
                onMutateData((prev) => {
                  const next = structuredClone(prev);
                  if (target === 'qm') {
                    if (!isTop) return prev;
                    next.qm.notices.unshift(notice);
                  } else if (target === 'all') {
                    if (!isMgr) return prev;
                    const fl = next.floors.find((f) => f.n === section.floor);
                    if (fl) fl.mgr.notices.unshift(notice);
                  } else if (target === 'c1' || target === 'c2') {
                    if (!isMgr && role !== target) return prev;
                    const sc = next.sections.find((s) => s.id === section.id);
                    if (sc) sc.teams[target].notices.unshift(notice);
                  }
                  return next;
                }),
              );
              setNoticeText('');
              setNoticePinned(false);
            }}
          >
            {tr(lang, 'postN')}
          </button>
        </div>

        {rows.map(([k, x, by]) => (
          <div key={`${k}-${x.id}`} className={`nt ${x.pin ? 'pin' : ''}`}>
            {x.pin ? '📌 ' : ''}
            <span style={{ whiteSpace: 'pre-line' }}>{x.t}</span>
            <div className="m">
              {by} · {formatFullDate(x.d, lang)}{' '}
              <button
                type="button"
                className="d sm"
                style={{ marginLeft: 6 }}
                aria-label="Delete notice"
                onClick={() => {
                  void publishStatus(
                    onMutateData((prev) => {
                      const next = structuredClone(prev);
                      if (k === 'qm') {
                        if (!isTop) return prev;
                        next.qm.notices = next.qm.notices.filter((z) => z.id !== x.id);
                      } else if (k === 'mgr') {
                        if (!isMgr) return prev;
                        const fl = next.floors.find((f) => f.n === section.floor);
                        if (fl) fl.mgr.notices = fl.mgr.notices.filter((z) => z.id !== x.id);
                      } else if (k === 'c1' || k === 'c2') {
                        if (!isMgr && role !== k) return prev;
                        const sc = next.sections.find((s) => s.id === section.id);
                        if (sc) sc.teams[k].notices = sc.teams[k].notices.filter((z) => z.id !== x.id);
                      }
                      return next;
                    }),
                  );
                }}
              >
                ✖
              </button>
            </div>
          </div>
        ))}
      </div>
    );
  };

  const renderTeamSubtab = () => (
    <>
      {tmsg ? (
        <div
          className="c"
          style={{ borderColor: tmsg.startsWith('⚠') ? 'var(--ab)' : 'var(--ok)' }}
        >
          {tmsg}
        </div>
      ) : null}

      <div className="c">
        <b>
          {tr(lang, 'ctrlDet')} — {teamDisplayName(section, ct, lang)}
        </b>
        <div className="f">
          <ProfileFormFields
            idPrefix="k"
            value={ctrlDraft}
            lang={lang}
            designationSuggestions={designationSuggestions}
            onChange={setCtrlDraft}
          />
          <button
            type="button"
            className="p"
            onClick={async () => {
              if (!ctrlDraft.n.trim() && section.teams[ct].ctrl.n && role !== 'master') {
                setTmsg(tr(lang, 'masterOnly'));
                return;
              }
              const ok = await updateCurrentTeam((tm) => {
                const next = structuredClone(tm);
                Object.assign(next.ctrl, {
                  n: ctrlDraft.n.trim(),
                  c: ctrlDraft.c.trim(),
                  m: ctrlDraft.m.trim(),
                  m2: (ctrlDraft.m2 || '').trim(),
                  ds: expandDesignation(ctrlDraft.ds),
                  dp: ctrlDraft.dp.trim(),
                  l: ctrlDraft.l.trim(),
                  j: ctrlDraft.j,
                });
                return next;
              });
              setTmsg(ok ? '✔ ' + tr(lang, 'saved') : '⚠ ' + tr(lang, 'savedOffline'));
            }}
          >
            {tr(lang, 'apply')}
          </button>
        </div>
      </div>

      {isMgr ? (
        <>
          <div className="c">
            <b>
              {tr(lang, 'lineNos')} — {teamDisplayName(section, ct, lang)}
            </b>
            <div className="f2" style={{ marginTop: 8 }}>
              <input
                id="ln0"
                type="number"
                value={lineDraft0}
                onChange={(e) => setLineDraft0(e.target.value)}
              />
              <input
                id="ln1"
                type="number"
                value={lineDraft1}
                onChange={(e) => setLineDraft1(e.target.value)}
              />
            </div>
            <div className="m">{tr(lang, 'lineNote')}</div>
            <div className="f">
              <button
                type="button"
                className="p"
                onClick={async () => {
                  const a = +lineDraft0;
                  const b = +lineDraft1;
                  const old = activeTeam.lines;
                  if (Number.isInteger(a) && Number.isInteger(b) && a > 0 && b > 0 && a !== b) {
                    const ok = await updateCurrentTeam((tm) => {
                      const next = structuredClone(tm);
                      next.people.forEach((q) => {
                        if (q.line === old[0]) q.line = a;
                        else if (q.line === old[1]) q.line = b;
                      });
                      next.lines = [a, b];
                      return next;
                    });
                    setTmsg(ok ? '✔ ' + tr(lang, 'saved') : '⚠ ' + tr(lang, 'savedOffline'));
                  } else {
                    setTmsg('⚠ ' + tr(lang, 'chk'));
                  }
                }}
              >
                {tr(lang, 'apply')}
              </button>
            </div>
          </div>

          {isMaster ? (
            <div className="c">
              <b>
                {tr(lang, 'setCpin')} — {teamDisplayName(section, ct, lang)}
              </b>
              <div className="f">
                <input
                  id="cpn"
                  type="password"
                  inputMode="numeric"
                  autoComplete="off"
                  placeholder={tr(lang, 'pin')}
                  value={ctrlPinInput}
                  onChange={(e) => setCtrlPinInput(e.target.value)}
                />
                <button
                  type="button"
                  onClick={async () => {
                    if (!isMaster) return;
                    const v = ctrlPinInput.trim();
                    if (v.length < 4) {
                      setTmsg(tr(lang, 'short'));
                      return;
                    }
                    const h = await hashPinSecure(v);
                    const ok = await updateCurrentTeam((tm) => {
                      const next = structuredClone(tm);
                      next.ctrl.pin = h;
                      return next;
                    });
                    setCtrlPinInput('');
                    setTmsg(
                      ok
                        ? `✔ ${teamDisplayName(section, ct, lang)}: ${tr(lang, 'pinSet')}`
                        : `⚠ ${teamDisplayName(section, ct, lang)}: ${tr(lang, 'savedOffline')}`,
                    );
                  }}
                >
                  {tr(lang, 'apply')}
                </button>
              </div>
            </div>
          ) : null}
        </>
      ) : null}

      {isTop ? (
        <>
          <div className="c">
            <b>{tr(lang, 'mgrDet')}</b>
            <div className="f">
              <ProfileFormFields
                idPrefix="g"
                value={mgrDraft}
                lang={lang}
                designationSuggestions={designationSuggestions}
                onChange={setMgrDraft}
              />
              <button
                type="button"
                className="p"
                onClick={async () => {
                  if (!isTop) return;
                  const ok = await onMutateData((prev) => {
                    const next = structuredClone(prev);
                    const fl = next.floors.find((f) => f.n === section.floor);
                    if (fl) {
                      Object.assign(fl.mgr, {
                        n: mgrDraft.n.trim(),
                        c: mgrDraft.c.trim(),
                        m: mgrDraft.m.trim(),
                        m2: (mgrDraft.m2 || '').trim(),
                        ds: expandDesignation(mgrDraft.ds),
                        dp: mgrDraft.dp.trim(),
                        l: mgrDraft.l.trim(),
                        j: mgrDraft.j,
                      });
                    }
                    return next;
                  });
                  setTmsg(ok ? '✔ ' + tr(lang, 'saved') : '⚠ ' + tr(lang, 'savedOffline'));
                }}
              >
                {tr(lang, 'apply')}
              </button>
            </div>
          </div>

          {isMaster ? (
            <div className="c">
              <b>{tr(lang, 'setMpin')}</b>
              <div className="f">
                <input
                  id="mpn"
                  type="password"
                  inputMode="numeric"
                  autoComplete="off"
                  placeholder={tr(lang, 'pin')}
                  value={mgrPinInput}
                  onChange={(e) => setMgrPinInput(e.target.value)}
                />
                <button
                  type="button"
                  onClick={async () => {
                    if (!isMaster) return;
                    const v = mgrPinInput.trim();
                    if (v.length < 4) {
                      setTmsg(tr(lang, 'short'));
                      return;
                    }
                    const h = await hashPinSecure(v);
                    const ok = await onMutateData((prev) => {
                      const next = structuredClone(prev);
                      const fl = next.floors.find((f) => f.n === section.floor);
                      if (fl) fl.mgr.pin = h;
                      return next;
                    });
                    setMgrPinInput('');
                    setTmsg(
                      ok
                        ? `✔ ${tr(lang, 'mgr')}: ${tr(lang, 'pinSet')}`
                        : `⚠ ${tr(lang, 'mgr')}: ${tr(lang, 'savedOffline')}`,
                    );
                  }}
                >
                  {tr(lang, 'apply')}
                </button>
              </div>
            </div>
          ) : null}
        </>
      ) : null}

      <div className="c">
        <b>{tr(lang, 'newpin')}</b>
        <div className="f">
          <input
            id="np"
            type="password"
            inputMode="numeric"
            autoComplete="off"
            value={myNewPinInput}
            onChange={(e) => setMyNewPinInput(e.target.value)}
          />
          <button
            type="button"
            onClick={async () => {
              const v = myNewPinInput.trim();
              if (v.length < 4) {
                setTmsg(tr(lang, 'short'));
                return;
              }
              const h = await hashPinSecure(v);
              await onRefreshSessionPin(h);
              const ok = await onMutateData((prev) => {
                const next = structuredClone(prev);
                if (role === 'master') next.master.pin = h;
                else if (role === 'qm') next.qm.pin = h;
                else if (role === 'mgr') {
                  const fl = next.floors.find((f) => f.n === section.floor);
                  if (fl) fl.mgr.pin = h;
                } else if (role === 'c1' || role === 'c2') {
                  const sc = next.sections.find((s) => s.id === section.id);
                  if (sc) sc.teams[role].ctrl.pin = h;
                }
                return next;
              });
              if (role === 'master') {
                void requestServerSessionToken('master', section.id, section.floor, v, h).then((tok) => {
                  if (tok) onSetServerToken(tok);
                });
              }
              setMyNewPinInput('');
              setTmsg(ok ? '✔ ' + tr(lang, 'pinSet') : '⚠ ' + tr(lang, 'savedOffline'));
            }}
          >
            {tr(lang, 'apply')}
          </button>
        </div>
      </div>
    </>
  );

  const renderAccountsSubtab = () => {
    if (!isMgr) return null;
    const accountEntries: Array<['master' | 'qm' | 'mgr' | 'c1' | 'c2', string, ProfileBase, string]> = [];
    if (isMaster) {
      accountEntries.push([
        'master',
        tr(lang, 'master'),
        { ...blankProfile(), pin: data.master.pin, encEmail: data.master.encEmail || '' },
        '👑',
      ]);
      accountEntries.push(['qm', tr(lang, 'qm'), data.qm, '⭐']);
    }
    if (isTop) {
      accountEntries.push([
        'mgr',
        `${tr(lang, 'mgr')} · ${floorTitle(section.floor, lang)}`,
        mgr,
        '👔',
      ]);
    }
    TEAM_KEYS.forEach((k) =>
      accountEntries.push([
        k,
        `${tr(lang, 'controller')}${section.layout ? ' · ' + section.teams[k].lines.map((l) => fmtNum(l, lang)).join('/') : ''}`,
        section.teams[k].ctrl,
        '🧑‍💼',
      ]),
    );

    const handleLogoUpload = (e: ChangeEvent<HTMLInputElement>) => {
      if (!isMaster) return;
      const f = e.target.files?.[0];
      if (!f) return;
      if (!f.type.startsWith('image/') || f.size > 5 * 1024 * 1024) {
        setTmsg(
          lang === 'bn'
            ? '⚠ সঠিক ছবি ফাইল দিন (সর্বোচ্চ ৫ এমবি)'
            : '⚠ Please select a valid image file (max 5 MB).',
        );
        return;
      }
      const reader = new FileReader();
      reader.onload = () => {
        const img = new Image();
        img.onload = async () => {
          if (!img.width || !img.height) {
            setTmsg(lang === 'bn' ? '⚠ ছবিটি পড়া যায়নি' : '⚠ Could not read image.');
            return;
          }
          const w = Math.min(520, img.width);
          const canvas = document.createElement('canvas');
          canvas.width = w;
          canvas.height = Math.max(1, Math.round((img.height * w) / img.width));
          canvas.getContext('2d')?.drawImage(img, 0, 0, canvas.width, canvas.height);
          let u = canvas.toDataURL('image/png');
          if (u.length > 400000) u = canvas.toDataURL('image/jpeg', 0.9);
          const ok = await onMutateData((prev) => ({
            ...prev,
            brand: { ...prev.brand, logo: u },
          }));
          setTmsg(ok ? '✔ ' + tr(lang, 'saved') : '⚠ ' + tr(lang, 'savedOffline'));
        };
        img.onerror = () => {
          setTmsg(lang === 'bn' ? '⚠ ছবিটি পড়া যায়নি' : '⚠ Could not read image.');
        };
        img.src = String(reader.result || '');
      };
      reader.onerror = () => {
        setTmsg(lang === 'bn' ? '⚠ ফাইল পড়া যায়নি' : '⚠ Could not read file.');
      };
      reader.readAsDataURL(f);
    };

    return (
      <>
        {tmsg ? (
          <div
            className="c"
            style={{ borderColor: tmsg.startsWith('⚠') ? 'var(--ab)' : 'var(--ok)' }}
          >
            {tmsg}
          </div>
        ) : null}

        {isMaster ? (
          <div className="c">
            <b>{tr(lang, 'brand')}</b>
            <div className="f">
              <input
                id="Bn1"
                placeholder={`${tr(lang, 'bLine')} 1`}
                value={brandDraft.n1}
                onChange={(e) => setBrandDraft((b) => ({ ...b, n1: e.target.value }))}
              />
              <input
                id="Bn2"
                placeholder={tr(lang, 'bBold')}
                value={brandDraft.n2}
                onChange={(e) => setBrandDraft((b) => ({ ...b, n2: e.target.value }))}
              />
              <input
                id="Bn3"
                placeholder={`${tr(lang, 'bLine')} 3`}
                value={brandDraft.n3}
                onChange={(e) => setBrandDraft((b) => ({ ...b, n3: e.target.value }))}
              />
              <input
                id="Btg"
                placeholder={tr(lang, 'bTag')}
                value={brandDraft.tag}
                onChange={(e) => setBrandDraft((b) => ({ ...b, tag: e.target.value }))}
              />
              <button
                type="button"
                className="p"
                onClick={async () => {
                  if (!isMaster) return;
                  const ok = await onMutateData((prev) => ({
                    ...prev,
                    brand: {
                      ...prev.brand,
                      n1: brandDraft.n1.trim(),
                      n2: brandDraft.n2.trim(),
                      n3: brandDraft.n3.trim(),
                      tag: brandDraft.tag.trim(),
                    },
                  }));
                  setTmsg(ok ? '✔ ' + tr(lang, 'saved') : '⚠ ' + tr(lang, 'savedOffline'));
                }}
              >
                {tr(lang, 'save')}
              </button>

              <div style={{ marginTop: 6, paddingTop: 8, borderTop: '1px solid var(--bd)' }}>
                <div className="m" style={{ marginBottom: 6 }}>
                  {tr(lang, 'factories')}
                </div>
                <div className="chips">
                  {(data.brand.factories || ['Unit 1']).map((fac) => (
                    <span key={fac} className="chip on" style={{ gap: 6 }}>
                      <span>🏭 {fac}</span>
                      {(data.brand.factories || []).length > 1 ? (
                        <button
                          type="button"
                          className="sm"
                          style={{ padding: '0 5px', border: 0, background: 'rgba(0,0,0,.25)', color: '#fff' }}
                          aria-label={`Remove ${fac}`}
                          onClick={async () => {
                            if (!isMaster) return;
                            const ok = await onMutateData((prev) => {
                              const next = structuredClone(prev);
                              const list = (next.brand.factories || []).filter((x) => x !== fac);
                              next.brand.factories = list.length ? list : ['Unit 1'];
                              if (next.brand.activeFactory === fac) {
                                next.brand.activeFactory = next.brand.factories[0];
                              }
                              next.sections.forEach((s) => {
                                if (s.factory === fac) s.factory = next.brand.factories![0];
                              });
                              return next;
                            });
                            setTmsg(ok ? '✔ ' + tr(lang, 'removed') : '⚠ ' + tr(lang, 'savedOffline'));
                          }}
                        >
                          ×
                        </button>
                      ) : null}
                    </span>
                  ))}
                </div>
                <div className="row" style={{ marginTop: 6, flexWrap: 'nowrap' }}>
                  <input
                    id="facNewName"
                    aria-label={tr(lang, 'factoryName')}
                    placeholder={tr(lang, 'factoryName')}
                    value={newFactoryName}
                    onChange={(e) => setNewFactoryName(e.target.value)}
                  />
                  <button
                    type="button"
                    id="facAddBtn"
                    className="sm p"
                    style={{ whiteSpace: 'nowrap' }}
                    onClick={async () => {
                      if (!isMaster) return;
                      const nm = newFactoryName.trim();
                      if (!nm) return;
                      const ok = await onMutateData((prev) => {
                        const next = structuredClone(prev);
                        const cur = next.brand.factories || ['Unit 1'];
                        if (!cur.includes(nm)) {
                          next.brand.factories = [...cur, nm];
                        }
                        if (!next.brand.activeFactory) {
                          next.brand.activeFactory = nm;
                        }
                        return next;
                      });
                      setNewFactoryName('');
                      setTmsg(ok ? '✔ ' + tr(lang, 'saved') : '⚠ ' + tr(lang, 'savedOffline'));
                    }}
                  >
                    + {tr(lang, 'addFactory')}
                  </button>
                </div>
              </div>

              <label className="m" htmlFor="blogo" style={{ marginTop: 6 }}>
                {tr(lang, 'upLogo')}
              </label>
              <input id="blogo" type="file" accept="image/*" onChange={handleLogoUpload} />
              {data.brand.logo ? (
                <button
                  type="button"
                  className="d sm"
                  onClick={async () => {
                    if (!isMaster) return;
                    const ok = await onMutateData((prev) => ({
                      ...prev,
                      brand: { ...prev.brand, logo: '' },
                    }));
                    setTmsg(ok ? '✔ ' + tr(lang, 'removed') : '⚠ ' + tr(lang, 'savedOffline'));
                  }}
                >
                  {tr(lang, 'rmLogo')}
                </button>
              ) : null}
            </div>
          </div>
        ) : null}

        {isTop ? (
          <div className="c">
            <b>{tr(lang, 'sections')}</b>
            {data.sections.map((s) => {
              const facList = data.brand.factories || ['Unit 1'];
              const draft = secDrafts[s.id] || {
                name: s.name,
                floor: String(s.floor),
                factory: s.factory || facList[0] || '',
              };
              return (
                <div key={s.id} className="srow" style={{ flexWrap: 'wrap' }}>
                  <div className="nm" style={{ flex: '2 1 120px' }}>
                    <input
                      aria-label={`${s.name} name`}
                      value={draft.name}
                      onChange={(e) =>
                        setSecDrafts((prev) => ({
                          ...prev,
                          [s.id]: { ...draft, name: e.target.value },
                        }))
                      }
                    />
                  </div>
                  <select
                    aria-label={`${s.name} factory`}
                    style={{ flex: '1 1 110px' }}
                    value={draft.factory}
                    onChange={(e) =>
                      setSecDrafts((prev) => ({
                        ...prev,
                        [s.id]: { ...draft, factory: e.target.value },
                      }))
                    }
                  >
                    {facList.map((f) => (
                      <option key={f} value={f}>
                        {f}
                      </option>
                    ))}
                  </select>
                  <input
                    type="number"
                    min={0}
                    aria-label={`${s.name} floor`}
                    style={{ flex: '1 1 65px' }}
                    placeholder={tr(lang, 'floor')}
                    value={draft.floor}
                    onChange={(e) =>
                      setSecDrafts((prev) => ({
                        ...prev,
                        [s.id]: { ...draft, floor: e.target.value },
                      }))
                    }
                  />
                  <button
                    type="button"
                    className="sm"
                    onClick={async () => {
                      if (!isTop) return;
                      const nm = draft.name.trim();
                      if (!nm) {
                        setTmsg('⚠ ' + tr(lang, 'chk'));
                        return;
                      }
                      const parsedFl = Number(draft.floor);
                      const flNum =
                        draft.floor === '' || !Number.isFinite(parsedFl)
                          ? s.floor
                          : Math.max(0, Math.floor(parsedFl));
                      const ok = await onMutateData((prev) => {
                        const next = structuredClone(prev);
                        const x = next.sections.find((z) => z.id === s.id);
                        if (x) {
                          x.name = nm;
                          x.floor = flNum;
                          x.factory = draft.factory;
                          if (!next.floors.some((f) => f.n === flNum)) {
                            next.floors.push(makeFloor(flNum));
                          }
                        }
                        return next;
                      });
                      setSecDrafts((prev) => {
                        const next = { ...prev };
                        delete next[s.id];
                        return next;
                      });
                      setTmsg(ok ? '✔ ' + tr(lang, 'saved') : '⚠ ' + tr(lang, 'savedOffline'));
                    }}
                  >
                    {tr(lang, 'save')}
                  </button>
                  {isMaster && data.sections.length > 1 ? (
                    <button
                      type="button"
                      className="sm d"
                      onClick={async () => {
                        if (!isMaster) return;
                        if (confirmDeleteSecId === s.id) {
                          const ok = await onMutateData((prev) => {
                            const next = structuredClone(prev);
                            next.sections = next.sections.filter((z) => z.id !== s.id);
                            return next;
                          });
                          if (section.id === s.id) {
                            const remaining = data.sections.find((z) => z.id !== s.id);
                            if (remaining) onSwitchSection(remaining.id);
                          }
                          setConfirmDeleteSecId('');
                          setTmsg(ok ? '✔ ' + tr(lang, 'removed') : '⚠ ' + tr(lang, 'savedOffline'));
                        } else {
                          setConfirmDeleteSecId(s.id);
                        }
                      }}
                    >
                      {confirmDeleteSecId === s.id ? tr(lang, 'delA') : '✖'}
                    </button>
                  ) : null}
                </div>
              );
            })}

            <div className="f2" style={{ marginTop: 8 }}>
              <input
                id="sna"
                placeholder={tr(lang, 'secName')}
                value={newSecName}
                onChange={(e) => setNewSecName(e.target.value)}
              />
              <input
                id="snf"
                type="number"
                min={0}
                placeholder={tr(lang, 'floorNo')}
                value={newSecFloor}
                onChange={(e) => setNewSecFloor(e.target.value)}
              />
            </div>
            {(data.brand.factories || []).length > 1 ? (
              <div className="f">
                <select
                  id="snfac"
                  aria-label={tr(lang, 'factory')}
                  value={newSecFactory}
                  onChange={(e) => setNewSecFactory(e.target.value)}
                >
                  {(data.brand.factories || ['Unit 1']).map((f) => (
                    <option key={f} value={f}>
                      {f}
                    </option>
                  ))}
                </select>
              </div>
            ) : null}
            <div className="f">
              <button
                type="button"
                className="p"
                onClick={async () => {
                  if (!isTop) return;
                  const v = newSecName.trim();
                  if (!v) {
                    setTmsg('⚠ ' + tr(lang, 'chk'));
                    return;
                  }
                  const id = 's' + makeId();
                  const parsedFl = Number(newSecFloor);
                  const fl =
                    newSecFloor === '' || !Number.isFinite(parsedFl)
                      ? section.floor
                      : Math.max(0, Math.floor(parsedFl));
                  const fac = newSecFactory || (data.brand.factories && data.brand.factories[0]) || '';
                  const ok = await onMutateData((prev) => {
                    const next = structuredClone(prev);
                    next.sections.push(
                      fillSection({ id, name: v, layout: false, floor: fl, factory: fac, teams: {} }),
                    );
                    if (!next.floors.some((f) => f.n === fl)) {
                      next.floors.push(makeFloor(fl));
                    }
                    return next;
                  });
                  setNewSecName('');
                  onSwitchSection(id);
                  setTmsg(ok ? '✔ ' + tr(lang, 'saved') : '⚠ ' + tr(lang, 'savedOffline'));
                }}
              >
                {tr(lang, 'createSec')}
              </button>
            </div>
          </div>
        ) : null}

        {isMaster ? (
          <div className="c">
            <b>🎯 {tr(lang, 'quizCustomTitle')}</b>
            <div className="f">
              <select
                aria-label={tr(lang, 'quizCatAria')}
                value={qzCat}
                onChange={(e) => setQzCat(e.target.value as 'quality' | 'tape')}
              >
                <option value="quality">{tr(lang, 'quizQualTag')}</option>
                <option value="tape">{tr(lang, 'quizTapeTag')}</option>
              </select>
              <input
                placeholder={tr(lang, 'quizQuestionPh')}
                value={qzPrompt}
                onChange={(e) => {
                  setQzPrompt(e.target.value);
                  if (qzMsg) setQzMsg('');
                }}
              />
              <div className="f2">
                {([0, 1, 2, 3] as const).map((idx) => {
                  const letters = lang === 'bn' ? ['ক', 'খ', 'গ', 'ঘ'] : ['A', 'B', 'C', 'D'];
                  return (
                    <input
                      key={idx}
                      placeholder={`${tr(lang, 'quizOptionPh')} ${letters[idx]}`}
                      value={qzOpts[idx]}
                      onChange={(e) => {
                        const nextOpts: [string, string, string, string] = [...qzOpts] as [
                          string,
                          string,
                          string,
                          string,
                        ];
                        nextOpts[idx] = e.target.value;
                        setQzOpts(nextOpts);
                        if (qzMsg) setQzMsg('');
                      }}
                    />
                  );
                })}
              </div>
              <details>
                <summary className="m" style={{ cursor: 'pointer', fontSize: 12 }}>
                  🌐 {tr(lang, 'quizBilingualOpt')}
                </summary>
                <div className="f" style={{ marginTop: 8 }}>
                  <input
                    placeholder={tr(lang, 'quizQuestionAltPh')}
                    value={qzPromptAlt}
                    onChange={(e) => setQzPromptAlt(e.target.value)}
                  />
                  <div className="f2">
                    {([0, 1, 2, 3] as const).map((idx) => {
                      const altLetters = lang === 'bn' ? ['A', 'B', 'C', 'D'] : ['ক', 'খ', 'গ', 'ঘ'];
                      return (
                        <input
                          key={idx}
                          placeholder={`${tr(lang, 'quizOptionAltPh')} ${altLetters[idx]}`}
                          value={qzOptsAlt[idx]}
                          onChange={(e) => {
                            const nextOpts: [string, string, string, string] = [...qzOptsAlt] as [
                              string,
                              string,
                              string,
                              string,
                            ];
                            nextOpts[idx] = e.target.value;
                            setQzOptsAlt(nextOpts);
                          }}
                        />
                      );
                    })}
                  </div>
                </div>
              </details>
              <select
                aria-label={tr(lang, 'quizRightAns')}
                value={qzAns}
                onChange={(e) => setQzAns(+e.target.value)}
              >
                {([0, 1, 2, 3] as const).map((idx) => {
                  const letters = lang === 'bn' ? ['ক', 'খ', 'গ', 'ঘ'] : ['A', 'B', 'C', 'D'];
                  return (
                    <option key={idx} value={idx}>
                      {tr(lang, 'quizRightAns')}: {letters[idx]}
                    </option>
                  );
                })}
              </select>
              {qzMsg ? <div className="bad">{qzMsg}</div> : null}
              <button
                type="button"
                className="p"
                onClick={async () => {
                  if (!isMaster) return;
                  const cleanQ = qzPrompt.trim();
                  const cleanOpts = qzOpts.map((x) => x.trim());
                  if (!cleanQ || cleanOpts.some((x) => !x)) {
                    setQzMsg('⚠ ' + tr(lang, 'quizNeedAll'));
                    return;
                  }
                  const cleanAltQ = qzPromptAlt.trim();
                  const cleanAltOpts = qzOptsAlt.map((x) => x.trim());
                  const hasAltOpts = cleanAltOpts.every(Boolean);
                  const mainTuple: [string, string, string, string] = [
                    cleanOpts[0],
                    cleanOpts[1],
                    cleanOpts[2],
                    cleanOpts[3],
                  ];
                  const altTuple: [string, string, string, string] | undefined = hasAltOpts
                    ? [cleanAltOpts[0], cleanAltOpts[1], cleanAltOpts[2], cleanAltOpts[3]]
                    : undefined;
                  const item: QuizQuestion =
                    lang === 'bn'
                      ? {
                          id: 'cq_' + makeId(),
                          cat: qzCat,
                          qEn: cleanAltQ || cleanQ,
                          qBn: cleanQ,
                          optsEn: altTuple || mainTuple,
                          optsBn: mainTuple,
                          ans: qzAns,
                        }
                      : {
                          id: 'cq_' + makeId(),
                          cat: qzCat,
                          qEn: cleanQ,
                          ...(cleanAltQ ? { qBn: cleanAltQ } : {}),
                          optsEn: mainTuple,
                          ...(altTuple ? { optsBn: altTuple } : {}),
                          ans: qzAns,
                        };
                  const ok = await onMutateData((prev) => ({
                    ...prev,
                    quizCustom: [...(prev.quizCustom || []), item],
                  }));
                  setQzPrompt('');
                  setQzOpts(['', '', '', '']);
                  setQzPromptAlt('');
                  setQzOptsAlt(['', '', '', '']);
                  setQzAns(0);
                  setQzMsg('');
                  setTmsg(ok ? '✔ ' + tr(lang, 'saved') : '⚠ ' + tr(lang, 'savedOffline'));
                }}
              >
                + {tr(lang, 'quizAddBtn')}
              </button>
              {(data.quizCustom || []).map((cq) => (
                <div key={cq.id} className="srow">
                  <div className="nm">
                    <b>{lang === 'bn' && cq.qBn ? cq.qBn : cq.qEn}</b>
                    <div className="m">
                      {cq.cat === 'tape' ? tr(lang, 'quizTapeTag') : tr(lang, 'quizQualTag')} ·{' '}
                      {lang === 'bn' && cq.optsBn?.[cq.ans] ? cq.optsBn[cq.ans] : cq.optsEn[cq.ans]}
                    </div>
                  </div>
                  <button
                    type="button"
                    className="sm d"
                    onClick={async () => {
                      const ok = await onMutateData((prev) => ({
                        ...prev,
                        quizCustom: (prev.quizCustom || []).filter((x) => x.id !== cq.id),
                      }));
                      setTmsg(ok ? '✔ ' + tr(lang, 'removed') : '⚠ ' + tr(lang, 'savedOffline'));
                    }}
                  >
                    ✖
                  </button>
                </div>
              ))}
            </div>
          </div>
        ) : null}

        {isMaster ? (
          <div className="c">
            <details>
              <summary style={{ cursor: 'pointer', fontWeight: 700, fontSize: 13 }}>
                📧 {tr(lang, 'gasOtpTitle')}
              </summary>
              <div className="m" style={{ marginTop: 8, lineHeight: 1.5 }}>
                {tr(lang, 'gasOtpSteps')}
              </div>
              <div className="row" style={{ gap: 6, marginTop: 8 }}>
                <button
                  type="button"
                  className="sm p"
                  id="gasOtpCopyBtn"
                  onClick={async () => {
                    try {
                      await navigator.clipboard.writeText(GAS_CODE_TEMPLATE);
                      setGasCopiedNote('✔ ' + tr(lang, 'gasOtpCopied'));
                      return;
                    } catch {
                      // Fallback to selecting textarea for mobile / non-HTTPS contexts
                    }
                    let copied = false;
                    try {
                      const ta = gasTextareaRef.current;
                      if (ta) {
                        ta.focus();
                        ta.select();
                        copied = document.execCommand('copy');
                      }
                    } catch {
                      copied = false;
                    }
                    setGasCopiedNote(
                      copied ? '✔ ' + tr(lang, 'gasOtpCopied') : '⚠ ' + tr(lang, 'copyManualHint'),
                    );
                  }}
                >
                  📋 {tr(lang, 'gasOtpCopyBtn')}
                </button>
                <button
                  type="button"
                  className="sm"
                  id="gasOtpCheckBtn"
                  onClick={async () => {
                    resetGasOtpStatusCache();
                    const st = await fetchMailStatusViaApi();
                    if (st?.offline) {
                      setMailStatusNote('● ' + tr(lang, 'accOffline'));
                    } else if (!st || !st.configured) {
                      setMailStatusNote('⚠ ' + tr(lang, 'gasOtpNotReady'));
                    } else if (st.mode === 'gas') {
                      setMailStatusNote('✔ ' + tr(lang, 'gasOtpReadyGas'));
                    } else {
                      setMailStatusNote('✔ ' + tr(lang, 'gasOtpReadySmtp'));
                    }
                  }}
                >
                  🔍 {tr(lang, 'gasOtpCheckBtn')}
                </button>
              </div>
              {gasCopiedNote ? (
                <div
                  className="m"
                  style={{
                    marginTop: 6,
                    color: gasCopiedNote.startsWith('✔') ? 'var(--ok)' : 'var(--ab)',
                  }}
                >
                  {gasCopiedNote}
                </div>
              ) : null}
              {mailStatusNote ? (
                <div className="m" style={{ marginTop: 6 }}>
                  {mailStatusNote}
                </div>
              ) : null}
              <textarea
                ref={gasTextareaRef}
                aria-label="Google Apps Script Code.gs template"
                rows={4}
                readOnly
                style={{ marginTop: 8, fontSize: 11, fontFamily: 'monospace' }}
                value={GAS_CODE_TEMPLATE}
              />
            </details>
          </div>
        ) : null}

        {accountEntries.map(([k, label, obj, icon]) => {
          const open = Boolean(accOpen[k]);
          const draft = accDrafts[k] || obj;
          const pinVal = accPins[k] || '';

          return (
            <div key={k} className="c">
              <div className="row" style={{ flexWrap: 'nowrap', gap: 10 }}>
                <div className="av" style={{ background: avatarGradient(obj.n || label) }}>
                  {icon}
                </div>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div className="m">{label}</div>
                  <b>{obj.n || (k === 'master' ? '' : tr(lang, 'notSet'))}</b>
                  <div className="m">
                    {obj.c ? `${tr(lang, 'card')}: ${obj.c} · ` : ''}
                    {obj.pin ? `🔒 ${tr(lang, 'pinOk')}` : `⚠ ${tr(lang, 'pinNone')}`}
                  </div>
                </div>
                <button
                  type="button"
                  className="sm"
                  aria-expanded={open}
                  onClick={() => {
                    setAccOpen((prev) => ({ ...prev, [k]: !prev[k] }));
                    setAccDrafts((prev) => ({ ...prev, [k]: { ...obj } }));
                    setTmsg('');
                  }}
                >
                  {open ? `${tr(lang, 'less')} ▴` : `${tr(lang, 'edit')} ▾`}
                </button>
              </div>

              {open ? (
                <div className="f">
                  {k !== 'master' ? (
                    <>
                      <ProfileFormFields
                        idPrefix={`X${k}`}
                        value={draft}
                        lang={lang}
                        designationSuggestions={designationSuggestions}
                        onChange={(nextVal) =>
                          setAccDrafts((prev) => ({ ...prev, [k]: nextVal }))
                        }
                      />
                      <button
                        type="button"
                        className="p"
                        onClick={async () => {
                          if (!canManageAccountTarget(role, k, rfl, section.floor)) return;
                          if (!draft.n.trim() && obj.n && !isMaster) {
                            setTmsg(tr(lang, 'masterOnly'));
                            return;
                          }
                          const ok = await onMutateData((prev) => {
                            const next = structuredClone(prev);
                            const target =
                              k === 'qm'
                                ? next.qm
                                : k === 'mgr'
                                  ? next.floors.find((f) => f.n === section.floor)?.mgr
                                  : next.sections.find((s) => s.id === section.id)?.teams[
                                      k as TeamKey
                                    ].ctrl;
                            if (target) {
                              Object.assign(target, {
                                n: draft.n.trim(),
                                c: draft.c.trim(),
                                m: draft.m.trim(),
                                m2: (draft.m2 || '').trim(),
                                ds: expandDesignation(draft.ds),
                                dp: draft.dp.trim(),
                                l: draft.l.trim(),
                                j: draft.j,
                              });
                            }
                            return next;
                          });
                          setTmsg(ok ? '✔ ' + tr(lang, 'saved') : '⚠ ' + tr(lang, 'savedOffline'));
                        }}
                      >
                        {tr(lang, 'save')}
                      </button>
                    </>
                  ) : null}

                  {canResetOtherUserPin(role, k) ? (
                    <>
                      <input
                        id={`P${k}`}
                        type="password"
                        inputMode="numeric"
                        autoComplete="off"
                        placeholder={tr(lang, 'pin')}
                        value={pinVal}
                        onChange={(e) =>
                          setAccPins((prev) => ({ ...prev, [k]: e.target.value }))
                        }
                      />
                      <button
                        type="button"
                        onClick={async () => {
                          if (!canResetOtherUserPin(role, k)) return;
                          const v = pinVal.trim();
                          if (v.length < 4) {
                            setTmsg(tr(lang, 'short'));
                            return;
                          }
                          const h = await hashPinSecure(v);
                          if (k === role) {
                            await onRefreshSessionPin(h);
                          }
                          const ok = await onMutateData((prev) => {
                            const next = structuredClone(prev);
                            if (k === 'master') next.master.pin = h;
                            else if (k === 'qm') next.qm.pin = h;
                            else if (k === 'mgr') {
                              const fl = next.floors.find((f) => f.n === section.floor);
                              if (fl) fl.mgr.pin = h;
                            } else if (k === 'c1' || k === 'c2') {
                              const sc = next.sections.find((s) => s.id === section.id);
                              if (sc) sc.teams[k].ctrl.pin = h;
                            }
                            return next;
                          });
                          if (k === 'master' && role === 'master') {
                            void requestServerSessionToken('master', section.id, section.floor, v, h).then(
                              (tok) => {
                                onSetServerToken(tok || '');
                              },
                            );
                          }
                          setAccPins((prev) => ({ ...prev, [k]: '' }));
                          setTmsg(ok ? '✔ ' + tr(lang, 'pinSet') : '⚠ ' + tr(lang, 'savedOffline'));
                        }}
                      >
                        {tr(lang, 'apply')} ({tr(lang, 'pin')})
                      </button>
                    </>
                  ) : (
                    <div className="m" style={{ marginTop: 4 }}>
                      🔒 {tr(lang, 'adminOnlyPin')}
                    </div>
                  )}

                  {isMaster ? (
                    <div
                      style={{
                        marginTop: 8,
                        paddingTop: 8,
                        borderTop: '1px solid var(--bd)',
                        width: '100%',
                      }}
                    >
                      <div className="m" style={{ marginBottom: 4 }}>
                        {tr(lang, 'recEmail')}:{' '}
                        <b style={{ color: obj.encEmail ? 'var(--ok)' : 'var(--mut)' }}>
                          {obj.encEmail ? `🔒 ${tr(lang, 'recEmailSet')}` : tr(lang, 'recEmailNone')}
                        </b>
                      </div>
                      {!serverToken ? (
                        <div className="f2" style={{ gap: 6 }}>
                          <input
                            type="password"
                            inputMode="numeric"
                            autoComplete="off"
                            placeholder={tr(lang, 'pin') + ' (Admin)'}
                            value={accUnlockPin}
                            onChange={(e) => setAccUnlockPin(e.target.value)}
                          />
                          <button
                            type="button"
                            className="sm"
                            onClick={async () => {
                              const res = await requestServerSessionTokenDetailed(
                                'master',
                                section.id,
                                section.floor,
                                accUnlockPin.trim(),
                                data.master.pin,
                              );
                              if (!res.token) {
                                setTmsg(
                                  res.offline
                                    ? '⚠ ' + tr(lang, 'accOffline')
                                    : res.apiUnavailable
                                      ? tr(lang, 'apiUnavailableAcc')
                                      : res.error || tr(lang, 'wrong'),
                                );
                              } else {
                                onSetServerToken(res.token);
                                setAccUnlockPin('');
                              }
                            }}
                          >
                            🔓 {tr(lang, 'login')}
                          </button>
                        </div>
                      ) : (
                        <>
                          <input
                            id={`E${k}`}
                            type="email"
                            autoComplete="off"
                            placeholder={tr(lang, 'recEmailPh')}
                            value={accEmails[k] || ''}
                            onChange={(e) =>
                              setAccEmails((prev) => ({ ...prev, [k]: e.target.value }))
                            }
                          />
                          <div className="row" style={{ gap: 6, marginTop: 4 }}>
                            <button
                              type="button"
                              className="sm p"
                              disabled={accEmailBusy === k}
                              onClick={async () => {
                                const rawEmail = (accEmails[k] || '').trim();
                                if (!rawEmail) return;
                                setAccEmailBusy(k);
                                try {
                                  const res = await encryptRecoveryEmailViaApi(
                                    serverToken,
                                    k,
                                    section.id,
                                    section.floor,
                                    rawEmail,
                                  );
                                  if (!res.ok || res.encEmail === undefined) {
                                    setTmsg(
                                      res.offline
                                        ? '⚠ ' + tr(lang, 'accOffline')
                                        : res.apiUnavailable
                                          ? tr(lang, 'apiUnavailableAcc')
                                          : res.error || tr(lang, 'wrong'),
                                    );
                                    return;
                                  }
                                  const encVal = res.encEmail;
                                  const ok = await onMutateData((prev) => {
                                    const next = structuredClone(prev);
                                    if (k === 'master') next.master.encEmail = encVal;
                                    else if (k === 'qm') next.qm.encEmail = encVal;
                                    else if (k === 'mgr') {
                                      const fl = next.floors.find((f) => f.n === section.floor);
                                      if (fl) fl.mgr.encEmail = encVal;
                                    } else if (k === 'c1' || k === 'c2') {
                                      const sc = next.sections.find((s) => s.id === section.id);
                                      if (sc) sc.teams[k].ctrl.encEmail = encVal;
                                    }
                                    return next;
                                  });
                                  setAccEmails((prev) => ({ ...prev, [k]: '' }));
                                  setTmsg(
                                    ok
                                      ? '✔ ' + tr(lang, 'recEmailSavedOk')
                                      : '⚠ ' + tr(lang, 'savedOffline'),
                                  );
                                } finally {
                                  setAccEmailBusy('');
                                }
                              }}
                            >
                              {tr(lang, 'recEmailSave')}
                            </button>
                            {obj.encEmail ? (
                              <button
                                type="button"
                                className="sm d"
                                onClick={async () => {
                                  if (serverToken) {
                                    await clearRecoveryEmailViaApi(
                                      serverToken,
                                      k,
                                      section.id,
                                      section.floor,
                                    );
                                  }
                                  const ok = await onMutateData((prev) => {
                                    const next = structuredClone(prev);
                                    if (k === 'master') next.master.encEmail = '';
                                    else if (k === 'qm') next.qm.encEmail = '';
                                    else if (k === 'mgr') {
                                      const fl = next.floors.find((f) => f.n === section.floor);
                                      if (fl) fl.mgr.encEmail = '';
                                    } else if (k === 'c1' || k === 'c2') {
                                      const sc = next.sections.find((s) => s.id === section.id);
                                      if (sc) sc.teams[k].ctrl.encEmail = '';
                                    }
                                    return next;
                                  });
                                  setTmsg(
                                    ok ? '✔ ' + tr(lang, 'removed') : '⚠ ' + tr(lang, 'savedOffline'),
                                  );
                                }}
                              >
                                {tr(lang, 'recEmailClear')}
                              </button>
                            ) : null}
                          </div>
                        </>
                      )}
                    </div>
                  ) : null}

                  {isMaster && k !== 'master' ? (
                    <button
                      type="button"
                      className="sm d"
                      onClick={async () => {
                        if (!isMaster) return;
                        if (confirmRemoveAcc === k) {
                          const ok = await onMutateData((prev) => {
                            const next = structuredClone(prev);
                            if (k === 'qm') {
                              const notices = next.qm.notices;
                              next.qm = { ...blankManager(), notices };
                            } else if (k === 'mgr') {
                              const fl = next.floors.find((f) => f.n === section.floor);
                              if (fl) {
                                const notices = fl.mgr.notices;
                                fl.mgr = { ...blankManager(), notices };
                              }
                            } else if (k === 'c1' || k === 'c2') {
                              const sc = next.sections.find((s) => s.id === section.id);
                              if (sc) sc.teams[k].ctrl = blankProfile();
                            }
                            return next;
                          });
                          setConfirmRemoveAcc('');
                          setTmsg(ok ? '✔ ' + tr(lang, 'removed') : '⚠ ' + tr(lang, 'savedOffline'));
                        } else {
                          setConfirmRemoveAcc(k);
                        }
                      }}
                    >
                      {confirmRemoveAcc === k ? tr(lang, 'delA') : `✖ ${tr(lang, 'removeAcc')}`}
                    </button>
                  ) : null}
                </div>
              ) : null}
            </div>
          );
        })}
      </>
    );
  };

  // --- Unsaved Draft Detection & Logout Prompt ---
  const profileDiffers = (a: Omit<ProfileBase, 'pin'>, b: Omit<ProfileBase, 'pin'>) =>
    a.n.trim() !== (b.n || '').trim() ||
    a.c.trim() !== (b.c || '').trim() ||
    a.m.trim() !== (b.m || '').trim() ||
    (a.m2 || '').trim() !== (b.m2 || '').trim() ||
    expandDesignation(a.ds) !== expandDesignation(b.ds) ||
    a.dp.trim() !== (b.dp || '').trim() ||
    a.l.trim() !== (b.l || '').trim() ||
    (a.j || '') !== (b.j || '');

  const collectUnsavedControlItems = (): string[] => {
    const items: string[] = [];
    if (editingLogId) items.push(tr(lang, 'leaveTab'));
    if (
      addPersonDraft.n.trim() ||
      addPersonDraft.c.trim() ||
      addPersonDraft.m.trim() ||
      (addPersonDraft.m2 || '').trim() ||
      addPersonDraft.ds.trim() ||
      addPersonDraft.j ||
      addPersonLine !== 0 ||
      bulkText.trim()
    ) {
      items.push(tr(lang, 'addQualityTab'));
    }
    if (
      selectedPerson &&
      (profileDiffers(editPersonDraft, selectedPerson) || editPersonLine !== selectedPerson.line)
    ) {
      items.push(`${tr(lang, 'edit')} (${selectedPerson.n})`);
    }
    if (nightDraftRef.current?.hasDirty()) {
      items.push(tr(lang, 'night'));
    }
    if (noticeText.trim()) {
      items.push(tr(lang, 'notice'));
    }
    if (
      profileDiffers(ctrlDraft, activeTeam.ctrl) ||
      lineDraft0 !== String(activeTeam.lines[0]) ||
      lineDraft1 !== String(activeTeam.lines[1]) ||
      (isTop && profileDiffers(mgrDraft, mgr))
    ) {
      items.push(tr(lang, 'team'));
    }
    if (
      (isMaster &&
        (brandDraft.n1.trim() !== data.brand.n1.trim() ||
          brandDraft.n2.trim() !== data.brand.n2.trim() ||
          brandDraft.n3.trim() !== data.brand.n3.trim() ||
          brandDraft.tag.trim() !== data.brand.tag.trim())) ||
      newFactoryName.trim() ||
      newSecName.trim() ||
      qzPrompt.trim() ||
      qzPromptAlt.trim() ||
      qzOpts.some((x) => x.trim()) ||
      qzOptsAlt.some((x) => x.trim()) ||
      Object.keys(secDrafts).some((sid) => {
        const sObj = data.sections.find((s) => s.id === sid);
        const sd = secDrafts[sid];
        return (
          sObj &&
          sd &&
          (sd.name.trim() !== sObj.name.trim() ||
            sd.floor !== String(sObj.floor) ||
            sd.factory !== (sObj.factory || ''))
        );
      })
    ) {
      items.push(tr(lang, 'accounts'));
    }
    if (hasPendingPublish) {
      items.push(tr(lang, 'pendingCloudItem'));
    }
    return [...new Set(items)];
  };

  const resetUnsavedDrafts = () => {
    setEditingLogId('');
    setEditPersonMsg('');
    setTmsg('');
    setAddPersonDraft({ ...blankProfile(), dp: 'Finishing Quality', l: 'SSL, GENDA' });
    setAddPersonLine(0);
    setEditPersonDraft(
      selectedPerson
        ? {
            n: selectedPerson.n,
            c: selectedPerson.c,
            m: selectedPerson.m,
            m2: selectedPerson.m2 || '',
            ds: selectedPerson.ds,
            dp: selectedPerson.dp,
            l: selectedPerson.l,
            j: selectedPerson.j,
            pin: '',
          }
        : blankProfile(),
    );
    setBulkText('');
    setNoticeText('');
    setNoticePinned(false);
    setNewFactoryName('');
    setNewSecName('');
    setSecDrafts({});
    setQzCat('quality');
    setQzAns(0);
    setQzPrompt('');
    setQzOpts(['', '', '', '']);
    setQzPromptAlt('');
    setQzOptsAlt(['', '', '', '']);
    setConfirmRemoveAcc('');
    setImportPasteText('');
    setImportArmed(false);
    setCtrlDraft({ ...section.teams[ct].ctrl });
    setLineDraft0(String(section.teams[ct].lines[0]));
    setLineDraft1(String(section.teams[ct].lines[1]));
    setMgrDraft({ ...mgr });
    setBrandDraft(data.brand);
    nightDraftRef.current?.reset();
  };

  const handleSavePublishAndLogout = async () => {
    if (logoutBusy) return;
    setLogoutBusy(true);
    try {
      if (nightDraftRef.current?.hasDirty()) {
        const nightOk = await nightDraftRef.current.flush();
        if (!nightOk) {
          setLogoutPromptItems(null);
          onSelectCp('night');
          return;
        }
      }

      if (editingLogId) {
        const updatedLeave = updateLeaveEntry(
          activeTeam,
          editingLogId,
          editLogType,
          editLogFrom,
          editLogTo || editLogFrom,
        );
        if (!updatedLeave) {
          setLeaveMsg(tr(lang, 'chk'));
          setLogoutPromptItems(null);
          onSelectCp('leave');
          return;
        }
        await updateCurrentTeam(() => updatedLeave);
        setEditingLogId('');
      }

      const promise = onMutateData((prev) => {
        let next = structuredClone(prev);
        let secObj = next.sections.find((s) => s.id === section.id);
        let teamObj = secObj?.teams[ct];

        if (teamObj && canEditTeamData(role, rsec, rfl, section, ct)) {
          if (addPersonDraft.n.trim()) {
            teamObj.people.push({
              id: makeId(),
              n: addPersonDraft.n.trim(),
              c: addPersonDraft.c.trim(),
              m: addPersonDraft.m.trim(),
              m2: (addPersonDraft.m2 || '').trim(),
              ds: expandDesignation(addPersonDraft.ds),
              dp: addPersonDraft.dp.trim(),
              l: addPersonDraft.l.trim(),
              j: addPersonDraft.j,
              line: addPersonLine,
              post: addPersonLine === CONTROLLER_LINE ? CONTROLLER_POST : '',
              cl: 0,
              ml: 0,
              ab: 0,
            });
          }

          if (bulkText.trim()) {
            const entries = parseRosterInputText(bulkText);
            if (entries.length) {
              const scopedEntries = !isMgr
                ? entries.map((e) => ({
                    ...e,
                    line:
                      e.line !== undefined &&
                      String(e.line).trim() !== '' &&
                      teamObj!.lines.some((ln) => String(e.line).includes(String(ln)))
                        ? e.line
                        : teamObj!.lines[0] || 0,
                  }))
                : entries;
              next = upsertStaffRoster(next, scopedEntries, {
                sectionId: section.id,
                defaultTeamKey: ct,
              }).data;
              secObj = next.sections.find((s) => s.id === section.id);
              teamObj = secObj?.teams[ct];
            }
          }

          if (
            teamObj &&
            selectedPerson &&
            (profileDiffers(editPersonDraft, selectedPerson) ||
              editPersonLine !== selectedPerson.line)
          ) {
            const pTarget = teamObj.people.find((q) => q.id === selectedPerson.id);
            if (pTarget && editPersonDraft.n.trim()) {
              const prevLine = pTarget.line;
              pTarget.n = editPersonDraft.n.trim();
              pTarget.c = editPersonDraft.c.trim();
              pTarget.m = editPersonDraft.m.trim();
              pTarget.m2 = (editPersonDraft.m2 || '').trim();
              pTarget.ds = expandDesignation(editPersonDraft.ds);
              pTarget.dp = editPersonDraft.dp.trim();
              pTarget.l = editPersonDraft.l.trim();
              pTarget.j = editPersonDraft.j;
              pTarget.line = editPersonLine;
              if (editPersonLine === CONTROLLER_LINE) {
                pTarget.post = CONTROLLER_POST;
                teamObj.nd.order = teamObj.nd.order.filter((id) => id !== pTarget.id);
              } else if (pTarget.post === CONTROLLER_POST) {
                pTarget.post = '';
              } else if (editPersonLine > 0 && pTarget.post && editPersonLine !== prevLine) {
                const slotCap = POST_OPTIONS.find((o) => o[0] === pTarget.post)?.[3] || 1;
                const count = teamObj.people.filter(
                  (x) =>
                    x.id !== pTarget.id &&
                    x.line === editPersonLine &&
                    x.post === pTarget.post,
                ).length;
                if (count >= slotCap) {
                  pTarget.post = '';
                }
              }
            }
          }

          if (!teamObj) return next;

          if (profileDiffers(ctrlDraft, activeTeam.ctrl) && (ctrlDraft.n.trim() || role === 'master')) {
            Object.assign(teamObj.ctrl, {
              n: ctrlDraft.n.trim(),
              c: ctrlDraft.c.trim(),
              m: ctrlDraft.m.trim(),
              m2: (ctrlDraft.m2 || '').trim(),
              ds: expandDesignation(ctrlDraft.ds),
              dp: ctrlDraft.dp.trim(),
              l: ctrlDraft.l.trim(),
              j: ctrlDraft.j,
            });
          }

          if (isMgr && (lineDraft0 !== String(activeTeam.lines[0]) || lineDraft1 !== String(activeTeam.lines[1]))) {
            const a = +lineDraft0;
            const b = +lineDraft1;
            const old = teamObj.lines;
            if (Number.isInteger(a) && Number.isInteger(b) && a > 0 && b > 0 && a !== b) {
              teamObj.people.forEach((q) => {
                if (q.line === old[0]) q.line = a;
                else if (q.line === old[1]) q.line = b;
              });
              teamObj.lines = [a, b];
            }
          }
        }

        if (noticeText.trim()) {
          const notice: Notice = { id: makeId(), t: noticeText.trim(), d: todayStr(), pin: noticePinned };
          const target = isMgr ? noticeTarget : ct;
          if (target === 'qm' && isTop) next.qm.notices.unshift(notice);
          else if (target === 'all' && isMgr) {
            const fl = next.floors.find((f) => f.n === section.floor);
            if (fl) fl.mgr.notices.unshift(notice);
          } else if ((target === 'c1' || target === 'c2') && (isMgr || role === target)) {
            const sc = next.sections.find((s) => s.id === section.id);
            if (sc) sc.teams[target].notices.unshift(notice);
          }
        }

        if (isTop && profileDiffers(mgrDraft, mgr)) {
          const fl = next.floors.find((f) => f.n === section.floor);
          if (fl) {
            Object.assign(fl.mgr, {
              n: mgrDraft.n.trim(),
              c: mgrDraft.c.trim(),
              m: mgrDraft.m.trim(),
              m2: (mgrDraft.m2 || '').trim(),
              ds: expandDesignation(mgrDraft.ds),
              dp: mgrDraft.dp.trim(),
              l: mgrDraft.l.trim(),
              j: mgrDraft.j,
            });
          }
        }

        if (isMaster) {
          next.brand.n1 = brandDraft.n1.trim();
          next.brand.n2 = brandDraft.n2.trim();
          next.brand.n3 = brandDraft.n3.trim();
          next.brand.tag = brandDraft.tag.trim();
          if (newFactoryName.trim()) {
            const cur = next.brand.factories || ['Unit 1'];
            if (!cur.includes(newFactoryName.trim())) {
              next.brand.factories = [...cur, newFactoryName.trim()];
            }
          }
          if (newSecName.trim()) {
            const parsedFl = Number(newSecFloor);
            const fl =
              newSecFloor === '' || !Number.isFinite(parsedFl)
                ? section.floor
                : Math.max(0, Math.floor(parsedFl));
            const fac = newSecFactory || (next.brand.factories && next.brand.factories[0]) || '';
            next.sections.push(
              fillSection({
                id: 's' + makeId(),
                name: newSecName.trim(),
                layout: false,
                floor: fl,
                factory: fac,
                teams: {},
              }),
            );
            if (!next.floors.some((f) => f.n === fl)) next.floors.push(makeFloor(fl));
          }
          Object.entries(secDrafts).forEach(([sid, sd]) => {
            const sTarget = next.sections.find((s) => s.id === sid);
            if (sTarget && sd.name.trim()) {
              sTarget.name = sd.name.trim();
              const parsedFl = Number(sd.floor);
              const flNum =
                sd.floor === '' || !Number.isFinite(parsedFl)
                  ? sTarget.floor
                  : Math.max(0, Math.floor(parsedFl));
              sTarget.floor = flNum;
              sTarget.factory = sd.factory;
              if (!next.floors.some((f) => f.n === flNum)) next.floors.push(makeFloor(flNum));
            }
          });
          const cleanOpts = qzOpts.map((x) => x.trim());
          if (qzPrompt.trim() && cleanOpts.every(Boolean)) {
            const cleanAltQ = qzPromptAlt.trim();
            const cleanAltOpts = qzOptsAlt.map((x) => x.trim());
            const hasAltOpts = cleanAltOpts.every(Boolean);
            const mainTuple: [string, string, string, string] = [
              cleanOpts[0],
              cleanOpts[1],
              cleanOpts[2],
              cleanOpts[3],
            ];
            const altTuple: [string, string, string, string] | undefined = hasAltOpts
              ? [cleanAltOpts[0], cleanAltOpts[1], cleanAltOpts[2], cleanAltOpts[3]]
              : undefined;
            next.quizCustom = [
              ...(next.quizCustom || []),
              lang === 'bn'
                ? {
                    id: 'cq_' + makeId(),
                    cat: qzCat,
                    qEn: cleanAltQ || qzPrompt.trim(),
                    qBn: qzPrompt.trim(),
                    optsEn: altTuple || mainTuple,
                    optsBn: mainTuple,
                    ans: qzAns,
                  }
                : {
                    id: 'cq_' + makeId(),
                    cat: qzCat,
                    qEn: qzPrompt.trim(),
                    ...(cleanAltQ ? { qBn: cleanAltQ } : {}),
                    optsEn: mainTuple,
                    ...(altTuple ? { optsBn: altTuple } : {}),
                    ans: qzAns,
                  },
            ];
          }
        }

        return next;
      });

      await publishStatus(promise);
      resetUnsavedDrafts();
      setLogoutPromptItems(null);
      setLoginRole('');
      onLogout();
    } finally {
      setLogoutBusy(false);
    }
  };

  // --- Main Logged-In Control View ---
  const serializedBackup = isMaster ? serializeData(data) : '';

  return (
    <>
      <div className="c">
        <div className="row" style={{ justifyContent: 'space-between' }}>
          <b>
            {role === 'master'
              ? `👑 ${tr(lang, 'master')}`
              : role === 'qm'
                ? `⭐ ${tr(lang, 'qm')}: ${whoLabel() || '—'}`
                : role === 'mgr'
                  ? `👔 ${tr(lang, 'mgr')}: ${whoLabel() || '—'}`
                  : `🧑‍💼 ${tr(lang, 'controller')}: ${whoLabel() || '—'}`}
          </b>
          <button
            type="button"
            id="ctrlLogoutBtn"
            className="sm"
            onClick={() => {
              const items = collectUnsavedControlItems();
              if (items.length > 0) {
                setLogoutPromptItems(items);
              } else {
                setLoginRole('');
                onLogout();
              }
            }}
          >
            {tr(lang, 'logout')}
          </button>
        </div>

        {isMgr ? (
          <div className="f" style={{ marginTop: 8 }}>
            <label className="m" htmlFor="ctsel">
              {tr(lang, 'team')}
            </label>
            <select
              id="ctsel"
              value={ct}
              onChange={(e) => {
                onSelectCt(e.target.value as TeamKey);
                onSelectPersonId('');
                setTmsg('');
              }}
            >
              {TEAM_KEYS.map((k) => (
                <option key={k} value={k}>
                  {teamDisplayName(section, k, lang)}
                </option>
              ))}
            </select>
          </div>
        ) : null}
      </div>

      <div className="sub">
        {subTabs.map(([k, label]) => (
          <button
            key={k}
            type="button"
            data-cp={k}
            className={cp === k ? 'on' : ''}
            onClick={() => {
              onSelectCp(k);
              setTmsg('');
            }}
          >
            {label}
          </button>
        ))}
      </div>

      {!online || hasPendingPublish ? (
        <div
          className="c"
          id="ctrlOfflineBanner"
          role="status"
          style={{
            borderColor: 'var(--ab)',
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 8,
          }}
        >
          <span className="m" style={{ color: 'var(--tx)' }}>
            ⚠ {!online
              ? `${tr(lang, 'ctrlOfflineBanner')}${hasPendingPublish ? ` · ${tr(lang, 'pendingCloudItem')}` : ''}`
              : tr(lang, 'ctrlPendingSyncBanner')}
          </span>
          {online && hasPendingPublish ? (
            <button
              type="button"
              id="ctrlSyncNowBtn"
              className="sm p"
              disabled={syncingPending}
              onClick={async () => {
                if (syncingPending) return;
                setSyncingPending(true);
                try {
                  const synced = onRetryCloudSync
                    ? await onRetryCloudSync()
                    : await onMutateData((prev) => ({ ...prev }));
                  setStatusNote(
                    synced ? '✔ ' + tr(lang, 'saved') : '⚠ ' + tr(lang, 'savedOffline'),
                  );
                } finally {
                  setSyncingPending(false);
                }
              }}
            >
              {syncingPending ? tr(lang, 'syncingNow') : tr(lang, 'syncNowBtn')}
            </button>
          ) : null}
        </div>
      ) : null}

      {hasEditAccess ? (
        <>
          {cp === 'leave' ? renderLeaveSubtab() : null}
          {cp === 'q' ? renderQualitySubtab() : null}
          {cp === 'post' ? renderPostsSubtab() : null}
          {cp === 'night' ? (
            <ControlNightSubtab
              section={section}
              ct={ct}
              isMgr={isMgr}
              lang={lang}
              nightDraftRef={nightDraftRef}
              onUpdateSection={updateCurrentSection}
            />
          ) : null}
          {cp === 'notice' ? renderNoticeSubtab() : null}
          {cp === 'team' ? renderTeamSubtab() : null}
          {cp === 'acc' && isMgr ? renderAccountsSubtab() : null}
        </>
      ) : null}

      {/* Master-only Backup & Restore dedicated subtab inside Control tab */}
      {cp === 'backup' && isMaster ? (
        <div className="c" data-testid="master-backup-card">
          <b>{tr(lang, 'backup')}</b>
          <div className="m" style={{ marginTop: 6 }}>
            {tr(lang, 'backupH')}
          </div>
          <div className="f">
            <label className="m" htmlFor="bkEncPass">
              {lang === 'bn'
                ? 'ব্যাকআপ এনক্রিপশন পাসওয়ার্ড (AES-256-GCM, প্রস্তাবিত)'
                : 'Encrypt backup with password (AES-256-GCM, recommended)'}
            </label>
            <input
              id="bkEncPass"
              type="password"
              autoComplete="new-password"
              placeholder={
                lang === 'bn'
                  ? 'কমপক্ষে ৬ অক্ষরের পাসওয়ার্ড দিন'
                  : 'Password (min 6 chars) to lock backup file'
              }
              value={backupEncryptPass}
              onChange={(e) => {
                setBackupEncryptPass(e.target.value);
                if (importMsg) setImportMsg('');
              }}
            />
            <button type="button" className="p" onClick={() => void handleExportBackup()}>
              {backupEncryptPass.trim()
                ? lang === 'bn'
                  ? 'এনক্রিপ্টেড ব্যাকআপ ডাউনলোড'
                  : 'Export encrypted backup'
                : tr(lang, 'expFile')}
            </button>
            {isStandaloneRuntimeEnvironment() || (serverToken && !serverToken.startsWith('gas:')) ? (
              <button
                type="button"
                id="dlStandaloneBtn"
                disabled={downloadingHtml}
                onClick={async () => {
                  if (downloadingHtml || !isMaster) return;
                  setDownloadingHtml(true);
                  setDlMsg('');
                  try {
                    const res = await downloadStandaloneHtmlDetailed(serverToken, isMaster);
                    if (!res.ok) {
                      if (res.offline) {
                        setDlMsg(tr(lang, 'dlStandaloneOffline'));
                      } else if (res.authExpired) {
                        onSetServerToken('');
                        setDlMsg(tr(lang, 'dlStandaloneAuthExpired'));
                      } else {
                        const codeHint = res.status ? ` (${res.status})` : '';
                        setDlMsg(`${tr(lang, 'dlStandaloneFail')}${codeHint}`);
                      }
                    }
                  } catch {
                    setDlMsg(tr(lang, 'dlStandaloneFail'));
                  } finally {
                    setDownloadingHtml(false);
                  }
                }}
              >
                ⬇ {downloadingHtml ? tr(lang, 'dlStandaloneBusy') : tr(lang, 'dlStandalone')}
              </button>
            ) : (
              <div className="f2" style={{ gap: 6 }}>
                <input
                  id="dlAdminPin"
                  type="password"
                  inputMode="numeric"
                  autoComplete="off"
                  placeholder={`${tr(lang, 'pin')} (${tr(lang, 'master')})`}
                  value={backupUnlockPin}
                  onChange={(e) => {
                    setBackupUnlockPin(e.target.value);
                    if (dlMsg) setDlMsg('');
                  }}
                />
                <button
                  type="button"
                  id="dlAdminUnlockBtn"
                  disabled={downloadingHtml}
                  onClick={async () => {
                    if (downloadingHtml || !isMaster) return;
                    if (!isStandaloneRuntimeEnvironment() && !online) {
                      setDlMsg(tr(lang, 'dlStandaloneOffline'));
                      return;
                    }
                    const pinClean = backupUnlockPin.trim();
                    if (pinClean.length < 4) {
                      setDlMsg(tr(lang, 'short'));
                      return;
                    }
                    setDownloadingHtml(true);
                    setDlMsg('');
                    try {
                      const res = await requestServerSessionTokenDetailed(
                        'master',
                        section.id,
                        section.floor,
                        pinClean,
                        data.master.pin,
                      );
                      if (!res.token || res.token.startsWith('gas:')) {
                        setDlMsg(
                          res.offline
                            ? tr(lang, 'dlStandaloneOffline')
                            : res.apiUnavailable
                              ? tr(lang, 'dlStandaloneFail')
                              : res.error || tr(lang, 'wrong'),
                        );
                        return;
                      }
                      onSetServerToken(res.token);
                      setBackupUnlockPin('');
                      const dlRes = await downloadStandaloneHtmlDetailed(res.token, isMaster);
                      if (!dlRes.ok) {
                        if (dlRes.offline) {
                          setDlMsg(tr(lang, 'dlStandaloneOffline'));
                        } else if (dlRes.authExpired) {
                          onSetServerToken('');
                          setDlMsg(tr(lang, 'dlStandaloneAuthExpired'));
                        } else {
                          const codeHint = dlRes.status ? ` (${dlRes.status})` : '';
                          setDlMsg(`${tr(lang, 'dlStandaloneFail')}${codeHint}`);
                        }
                      }
                    } catch {
                      setDlMsg(tr(lang, 'dlStandaloneFail'));
                    } finally {
                      setDownloadingHtml(false);
                    }
                  }}
                >
                  🔓 {downloadingHtml ? tr(lang, 'dlStandaloneBusy') : tr(lang, 'dlStandalone')}
                </button>
              </div>
            )}
            {dlMsg ? (
              <div id="dlStandaloneMsg" className="bad" role="alert">
                {dlMsg}
              </div>
            ) : null}
            <button type="button" onClick={() => setBackupTextOpen((v) => !v)}>
              {tr(lang, 'expText')}
            </button>
            {backupTextOpen ? (
              <textarea id="bx" rows={3} readOnly value={serializedBackup} />
            ) : null}

            <label className="m" htmlFor="impf">
              {tr(lang, 'impTitle')}
            </label>
            <input
              id="impf"
              type="file"
              aria-label="Choose backup JSON file"
              accept=".json,application/json"
              onChange={handleImportFileChange}
            />
            <textarea
              id="imp"
              rows={3}
              placeholder={tr(lang, 'impPaste')}
              value={importPasteText}
              onChange={(e) => {
                setImportPasteText(e.target.value);
                setImportArmed(false);
                if (importMsg) setImportMsg('');
              }}
            />
            {isEncryptedBackupEnvelope(importPasteText.trim() || importFileText.trim()) ? (
              <input
                id="impDecPass"
                type="password"
                autoComplete="off"
                placeholder={
                  lang === 'bn'
                    ? 'এনক্রিপ্টেড ব্যাকআপ খোলার পাসওয়ার্ড দিন'
                    : 'Enter password to decrypt backup'
                }
                value={importDecryptPass}
                onChange={(e) => {
                  setImportDecryptPass(e.target.value);
                  if (importMsg) setImportMsg('');
                }}
              />
            ) : null}
            <button type="button" className="d" disabled={importBusy} onClick={() => void handleImportBackup()}>
              {importBusy
                ? lang === 'bn'
                  ? 'ডিক্রিপ্ট হচ্ছে…'
                  : 'Decrypting…'
                : importArmed
                  ? tr(lang, 'delA')
                  : tr(lang, 'impBtn')}
            </button>
            {importMsg ? (
              <div className={importMsg.startsWith('✔') ? '' : 'bad'} style={{ color: importMsg.startsWith('✔') ? 'var(--ok)' : undefined }}>
                {importMsg}
              </div>
            ) : null}
          </div>
        </div>
      ) : null}

      {cp !== 'backup' ? (
        <div className="c">
          <button
            type="button"
            className="p"
            disabled={isPublishing}
            style={{ width: '100%' }}
            onClick={async () => {
              setIsPublishing(true);
              await publishStatus(onMutateData((prev) => ({ ...prev })));
              setIsPublishing(false);
            }}
          >
            {isPublishing ? tr(lang, 'publishing') : tr(lang, 'pub')}
          </button>
          {statusNote ? (
            <div className="m" style={{ marginTop: 8 }}>
              {statusNote}
            </div>
          ) : null}
        </div>
      ) : null}

      {logoutPromptItems ? (
        <div
          className="qmodal-bk"
          id="ctrlLogoutModal"
          role="dialog"
          aria-modal="true"
          aria-labelledby="ctrlLogoutTitle"
        >
          <div className="c qmodal">
            <b id="ctrlLogoutTitle" style={{ fontSize: 16 }}>
              ⚠ {tr(lang, 'unsavedLogoutTitle')}
            </b>
            <div className="m" style={{ marginTop: 6 }}>
              {tr(lang, 'unsavedLogoutMsg')}
            </div>
            <ul className="m" style={{ margin: '8px 0 12px', paddingLeft: 18, color: 'var(--tx)' }}>
              {logoutPromptItems.map((it) => (
                <li key={it}>{it}</li>
              ))}
            </ul>
            <div className="f">
              <button
                type="button"
                id="logoutSavePublishBtn"
                className="p"
                disabled={logoutBusy}
                onClick={() => void handleSavePublishAndLogout()}
              >
                ✔ {tr(lang, 'savePubLogout')}
              </button>
              <button
                type="button"
                id="logoutDiscardBtn"
                className="d"
                disabled={logoutBusy}
                onClick={() => {
                  resetUnsavedDrafts();
                  setLogoutPromptItems(null);
                  setLoginRole('');
                  onLogout();
                }}
              >
                {tr(lang, 'logoutDiscard')}
              </button>
              <button
                type="button"
                id="logoutCancelBtn"
                disabled={logoutBusy}
                onClick={() => setLogoutPromptItems(null)}
              >
                {tr(lang, 'cancel')}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}
