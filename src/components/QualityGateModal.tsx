import { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, Globe2, Lock, ShieldCheck, Unlock } from 'lucide-react';
import type { Lang, QualityHubData } from '../types';
import { fmtNum, tr } from '../i18n/translations';
import { floorTitle } from '../utils/qualityLogic';
import {
  checkAuthLockout,
  clearAuthFailures,
  recordAuthFailure,
  requestServerSessionToken,
} from '../utils/authSecurity';
import { verifyPin } from '../utils/crypto';
import {
  collectDesignations,
  type QualityGateGrant,
  verifyQualityStaffAccess,
} from '../utils/qualityGate';
import appLogoUrl from '../assets/app-logo.png';

interface QualityGateModalProps {
  data: QualityHubData;
  lang: Lang;
  screenLocked?: boolean;
  onToggleLang: () => void;
  onUnlockStaff: (grant: QualityGateGrant) => void;
  onUnlockAdmin: (
    grant: QualityGateGrant,
    secId: string,
    floorNo: number,
    pinHash: string,
    serverToken: string,
  ) => Promise<void>;
}

export function QualityGateModal({
  data,
  lang,
  screenLocked = false,
  onToggleLang,
  onUnlockStaff,
  onUnlockAdmin,
}: QualityGateModalProps) {
  const designations = useMemo(() => collectDesignations(data), [data]);
  const floors = useMemo(
    () =>
      [...new Set([...data.floors.map((f) => f.n), ...data.sections.map((s) => s.floor)])].sort(
        (a, b) => a - b,
      ),
    [data.floors, data.sections],
  );

  const [cardInput, setCardInput] = useState('');
  const [desigInput, setDesigInput] = useState(designations[0] || '');
  const [floorInput, setFloorInput] = useState<number>(() => floors[0] ?? 4);
  const [errorMsg, setErrorMsg] = useState('');
  const [adminMode, setAdminMode] = useState(false);
  const [adminPin, setAdminPin] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (designations.length && !designations.includes(desigInput)) {
      setDesigInput(designations[0]);
    }
  }, [designations, desigInput]);

  const floorSection = data.sections.find((s) => s.floor === floorInput) || data.sections[0];
  const gateFactoryName =
    (floorSection?.factory && floorSection.factory !== 'Unit 1' ? floorSection.factory : '') ||
    (data.brand.activeFactory && data.brand.activeFactory !== 'Unit 1'
      ? data.brand.activeFactory
      : '') ||
    data.brand.factories?.find((f) => Boolean(f) && f !== 'Unit 1') ||
    'Standard Stitches Ltd';

  const handleStaffVerify = () => {
    const res = verifyQualityStaffAccess(data, cardInput, desigInput, floorInput);
    if (!res.ok) {
      setErrorMsg(tr(lang, 'gateInvalid'));
      return;
    }
    setErrorMsg('');
    onUnlockStaff(res.grant);
  };

  const handleAdminUnlock = async () => {
    if (busy) return;
    const scope = 'gate:master';
    const lockedSec = checkAuthLockout(scope);
    if (lockedSec > 0) {
      setErrorMsg(`${tr(lang, 'lockedOut')} ${fmtNum(lockedSec, lang)}s`);
      return;
    }
    const v = adminPin.trim();
    if (v.length < 4) {
      setErrorMsg(tr(lang, 'short'));
      return;
    }
    if (!data.master.pin) {
      setErrorMsg(tr(lang, 'wrong'));
      return;
    }
    setBusy(true);
    try {
      const ok = await verifyPin('master', v, data.master.pin);
      if (!ok) {
        const lockApplied = recordAuthFailure(scope);
        setErrorMsg(
          lockApplied > 0
            ? `${tr(lang, 'lockedOut')} ${fmtNum(lockApplied, lang)}s`
            : tr(lang, 'wrong'),
        );
        return;
      }
      clearAuthFailures(scope);
      const firstSec = data.sections[0];
      const secId = firstSec ? firstSec.id : 'fin';
      const flNo = firstSec ? firstSec.floor : floors[0] ?? 4;
      const tok = await requestServerSessionToken('master', secId, flNo, v, data.master.pin);
      const grant: QualityGateGrant = {
        card: 'ADMIN',
        desig: 'Admin',
        floor: flNo,
        sectionId: secId,
        scope: 'all',
        name: tr(lang, 'master'),
        isAdminBypass: true,
      };
      setErrorMsg('');
      setAdminPin('');
      await onUnlockAdmin(grant, secId, flNo, data.master.pin, tok || '');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className="qmodal-bk"
      id="qualityGate"
      role="dialog"
      aria-modal="true"
      aria-labelledby="gateTitle"
    >
      <div className="c qmodal qmodal-gate">
        <div className="row" style={{ justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
          <div className="row" style={{ gap: 12, alignItems: 'center', flexWrap: 'nowrap' }}>
            <div className="al-ring" style={{ width: 46, height: 46 }}>
              <img className="al al-img" src={appLogoUrl} alt="" aria-hidden="true" />
            </div>
            <div>
              <b id="gateTitle" style={{ fontFamily: 'var(--font-display)', fontWeight: 800, fontSize: 18, display: 'block', lineHeight: 1.25 }}>
                {tr(lang, 'gateTitle')}
              </b>
              <div className="m" style={{ fontSize: 12 }}>
                {gateFactoryName}
              </div>
            </div>
          </div>
          <div className="row" style={{ gap: 6, flexWrap: 'nowrap' }}>
            <button type="button" className="sm" onClick={onToggleLang}>
              <Globe2 size={14} strokeWidth={2.1} aria-hidden="true" />
              <span>{lang === 'bn' ? 'English' : 'বাংলা'}</span>
            </button>
          </div>
        </div>

        <div className="m" style={{ marginTop: 8 }}>
          {tr(lang, 'gateSub')}
        </div>

        {screenLocked ? (
          <div className="qalert ok-alert" id="gateLockNotice" role="status" style={{ marginTop: 8 }}>
            🔒 {tr(lang, 'gateScreenLocked')}
          </div>
        ) : null}

        {!adminMode ? (
          <form
            className="f"
            onSubmit={(e) => {
              e.preventDefault();
              handleStaffVerify();
            }}
          >
            <label className="m" htmlFor="gateCard">
              {tr(lang, 'gateCard')}
            </label>
            <input
              id="gateCard"
              autoFocus
              autoComplete="off"
              placeholder={tr(lang, 'gateCardPh')}
              value={cardInput}
              onChange={(e) => {
                setCardInput(e.target.value);
                if (errorMsg) setErrorMsg('');
              }}
            />

            <label className="m" htmlFor="gateDesig">
              {tr(lang, 'gateDesig')}
            </label>
            <select
              id="gateDesig"
              value={desigInput}
              onChange={(e) => {
                setDesigInput(e.target.value);
                if (errorMsg) setErrorMsg('');
              }}
            >
              {designations.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>

            <label className="m" htmlFor="gateFloor">
              {tr(lang, 'gateFloor')}
            </label>
            <select
              id="gateFloor"
              value={floorInput}
              onChange={(e) => {
                setFloorInput(+e.target.value);
                if (errorMsg) setErrorMsg('');
              }}
            >
              {floors.map((f) => (
                <option key={f} value={f}>
                  {floorTitle(f, lang)}
                </option>
              ))}
            </select>

            {errorMsg ? (
              <div className="qalert bad-alert" id="gateError" role="alert">
                ⚠ {errorMsg}
              </div>
            ) : null}

            <button type="submit" id="gateSubmit" className="p" style={{ minHeight: 46 }}>
              <Unlock size={16} strokeWidth={2.2} aria-hidden="true" />
              <span>{tr(lang, 'gateEnter')}</span>
            </button>

            <button
              type="button"
              id="gateAdminMode"
              className="sm"
              style={{ marginTop: 2 }}
              onClick={() => {
                setAdminMode(true);
                setErrorMsg('');
              }}
            >
              <ShieldCheck size={15} strokeWidth={2.1} aria-hidden="true" />
              <span>{tr(lang, 'gateAdminToggle')}</span>
            </button>
          </form>
        ) : (
          <form
            className="f"
            onSubmit={(e) => {
              e.preventDefault();
              void handleAdminUnlock();
            }}
          >
            <label className="m" htmlFor="gateAdminPin">
              {tr(lang, 'master')} {tr(lang, 'pin')}
            </label>
            <input
              id="gateAdminPin"
              type="password"
              inputMode="numeric"
              autoFocus
              autoComplete="off"
              placeholder={tr(lang, 'pin')}
              value={adminPin}
              onChange={(e) => {
                setAdminPin(e.target.value);
                if (errorMsg) setErrorMsg('');
              }}
            />

            {errorMsg ? (
              <div className="qalert bad-alert" id="gateError" role="alert">
                ⚠ {errorMsg}
              </div>
            ) : null}

            <button type="submit" id="gateAdminSubmit" className="p" disabled={busy} style={{ minHeight: 46 }}>
              <Lock size={16} strokeWidth={2.2} aria-hidden="true" />
              <span>{tr(lang, 'login')}</span>
            </button>
            <button
              type="button"
              className="sm"
              onClick={() => {
                setAdminMode(false);
                setErrorMsg('');
              }}
            >
              <ArrowLeft size={14} strokeWidth={2.2} aria-hidden="true" />
              <span>{tr(lang, 'gateBackStaff')}</span>
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
