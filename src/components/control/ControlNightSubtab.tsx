import { type MutableRefObject, useEffect, useImperativeHandle, useRef, useState } from 'react';
import type { Lang, Section, TeamKey } from '../../types';
import { TEAM_KEYS } from '../../data/initialData';
import { fmtNum, tr, WEEKDAYS_SHORT } from '../../i18n/translations';
import { addDays, formatFullDate, formatShortDate, todayStr, weekStart } from '../../utils/date';
import {
  getOwedMakeupList,
  isNightDay,
  isNightEligiblePerson,
  isOnLeave,
  lastNightDuty,
  makeId,
  planCombinedNightDuty,
  shortName,
  teamDisplayName,
  teamNightQueue,
  workedNightOn,
} from '../../utils/qualityLogic';
import { DmyDateInput } from '../DmyDateInput';
import { NightLogCalendar } from '../NightLogCalendar';
import { QualitySelect } from '../QualitySelect';

export interface NightDraftHandle {
  hasDirty: () => boolean;
  flush: () => Promise<boolean>;
  reset: () => void;
}

interface ControlNightSubtabProps {
  section: Section;
  ct: TeamKey;
  isMgr: boolean;
  lang: Lang;
  nightDraftRef?: MutableRefObject<NightDraftHandle | null>;
  onUpdateSection: (updater: (sec: Section) => Section) => Promise<boolean>;
}

export function ControlNightSubtab({
  section,
  ct,
  isMgr,
  lang,
  nightDraftRef,
  onUpdateSection,
}: ControlNightSubtabProps) {
  const [nrDate, setNrDate] = useState(() => todayStr());
  const [nrMsg, setNrMsg] = useState('');
  const [editingLogDate, setEditingLogDate] = useState('');
  const [addSerialId, setAddSerialId] = useState('');
  const [draftOverrides, setDraftOverrides] = useState<
    Partial<Record<TeamKey, { p?: string; w?: string; n?: string }>>
  >({});
  const rosterCardRef = useRef<HTMLDivElement | null>(null);
  const prevTodayRef = useRef(todayStr());

  const team = section.teams[ct];
  const today = todayStr();
  const wl = WEEKDAYS_SHORT[lang];
  const editableTeamKeys: TeamKey[] = isMgr ? [...TEAM_KEYS] : [ct];

  // Reset Duty date to today when switching team or section
  useEffect(() => {
    const t = todayStr();
    prevTodayRef.current = t;
    setNrDate(t);
    setNrMsg('');
    setEditingLogDate('');
    setDraftOverrides({});
  }, [section.id, ct]);

  // Roll nrDate forward across midnight if user was viewing today's date
  useEffect(() => {
    const id = window.setInterval(() => {
      const nowToday = todayStr();
      if (nowToday !== prevTodayRef.current) {
        const oldToday = prevTodayRef.current;
        prevTodayRef.current = nowToday;
        setNrDate((cur) => (cur === oldToday ? nowToday : cur));
      }
    }, 30000);
    return () => window.clearInterval(id);
  }, []);

  const recordsByTeam = {
    c1: section.teams.c1.nd.log,
    c2: section.teams.c2.nd.log,
  };
  const combinedPlan = planCombinedNightDuty(section, recordsByTeam, nrDate);
  const hasRecorded = editableTeamKeys.some((k) => Boolean(combinedPlan[k]?.rec));
  const anyRecorded = TEAM_KEYS.some((k) => Boolean(combinedPlan[k]?.rec));
  const canEditRoster = hasRecorded || anyRecorded || isNightDay(section, nrDate);

  const jumpToRosterDate = (targetDate: string, isLogEdit: boolean) => {
    setNrDate(targetDate);
    setNrMsg('');
    setDraftOverrides({});
    setEditingLogDate(isLogEdit ? targetDate : '');
    window.requestAnimationFrame(() => {
      rosterCardRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  };

  const getSlotValue = (k: TeamKey, field: 'p' | 'w' | 'n'): string => {
    const ov = draftOverrides[k]?.[field];
    if (ov !== undefined) return ov;
    return combinedPlan[k]?.[field] || '';
  };

  const setSlotValue = (k: TeamKey, field: 'p' | 'w' | 'n', val: string) => {
    setDraftOverrides((prev) => ({
      ...prev,
      [k]: { ...(prev[k] || {}), [field]: val },
    }));
  };

  const handleConfirmNight = async (): Promise<boolean> => {
    if (!hasRecorded && !anyRecorded && !isNightDay(section, nrDate)) {
      setNrMsg(tr(lang, 'noNightDay'));
      return false;
    }

    const filteredLogs = {
      c1: section.teams.c1.nd.log.filter((r) => r.d !== nrDate),
      c2: section.teams.c2.nd.log.filter((r) => r.d !== nrDate),
    };
    const seenAcrossSlots = new Set<string>();
    let err = '';

    TEAM_KEYS.forEach((k) => {
      const slotTeam = section.teams[k];
      const pid = editableTeamKeys.includes(k) ? getSlotValue(k, 'p') : combinedPlan[k]?.p || '';
      if (!pid || err) return;
      const p = slotTeam.people.find((q) => q.id === pid);
      if (!p) {
        if (editableTeamKeys.includes(k)) err = tr(lang, 'chk');
        return;
      }
      if (editableTeamKeys.includes(k) && !isNightEligiblePerson(p)) {
        err = `${shortName(p.n)} — ${tr(lang, 'lotNoNightNote')}`;
        return;
      }
      if (seenAcrossSlots.has(pid)) {
        err = tr(lang, 'sameBoth');
        return;
      }
      seenAcrossSlots.add(pid);
      if (editableTeamKeys.includes(k)) {
        if (isOnLeave(slotTeam, pid, nrDate)) {
          err = `${shortName(p.n)} ${tr(lang, 'onLeaveBlock')}`;
          return;
        }
        if (
          workedNightOn(filteredLogs[k], pid, addDays(nrDate, -1)) ||
          workedNightOn(filteredLogs[k], pid, addDays(nrDate, 1))
        ) {
          err = `${shortName(p.n)} ${tr(lang, 'restRule')}`;
        }
      }
    });

    if (err) {
      setNrMsg('⚠ ' + err);
      return false;
    }

    const basePlan = planCombinedNightDuty(section, filteredLogs, nrDate);
    const updatesByTeam: Partial<
      Record<TeamKey, { id: string; d: string; ln: number; p: string; o: string; w: string; n: string }>
    > = {};

    editableTeamKeys.forEach((k) => {
      const slotTeam = section.teams[k];
      const slot = basePlan[k];
      const expectedP = slot?.p || '';
      const p = getSlotValue(k, 'p');
      if (!p) {
        const wRaw = getSlotValue(k, 'w');
        const note = getSlotValue(k, 'n').trim();
        updatesByTeam[k] = {
          id: makeId(),
          d: nrDate,
          ln: 0,
          p: '',
          o: '',
          w: wRaw === 'off' || !wRaw ? 'off' : wRaw,
          n: note,
        };
        return;
      }
      const chosenPerson = slotTeam.people.find((q) => q.id === p);
      let o = '';
      if (slot?.o && p !== slot.o) {
        o = slot.o;
      } else if (expectedP && p !== expectedP) {
        o = expectedP;
      }
      const wRaw = getSlotValue(k, 'w');
      const cleanedW = wRaw === 'off' ? '' : wRaw;
      const w =
        !o && cleanedW === 'leave' && draftOverrides[k]?.w === undefined
          ? ''
          : cleanedW || (o && isOnLeave(slotTeam, o, nrDate) ? 'leave' : '');
      const note = getSlotValue(k, 'n').trim();
      updatesByTeam[k] = {
        id: makeId(),
        d: nrDate,
        ln: chosenPerson && chosenPerson.line > 0 ? chosenPerson.line : 0,
        p,
        o,
        w,
        n: note,
      };
    });

    setNrMsg(tr(lang, 'publishing'));
    const ok = await onUpdateSection((sc) => {
      const next = structuredClone(sc);
      editableTeamKeys.forEach((k) => {
        const rec = updatesByTeam[k];
        if (!rec) return;
        const rx = next.teams[k].nd.log.filter((r) => r.d !== nrDate);
        next.teams[k].nd.log = rx.concat([rec]).slice(-800);
      });
      return next;
    });
    setDraftOverrides({});
    setEditingLogDate('');
    setNrMsg(ok ? '✔ ' + tr(lang, 'saved') : '⚠ ' + tr(lang, 'savedOffline'));
    return true;
  };

  const handleMarkNoNightDate = async (): Promise<boolean> => {
    if (!hasRecorded && !anyRecorded && !isNightDay(section, nrDate)) {
      setNrMsg(tr(lang, 'noNightDay'));
      return false;
    }
    setNrMsg(tr(lang, 'publishing'));
    const ok = await onUpdateSection((sc) => {
      const next = structuredClone(sc);
      editableTeamKeys.forEach((k) => {
        const rx = next.teams[k].nd.log.filter((r) => r.d !== nrDate);
        next.teams[k].nd.log = rx
          .concat([
            {
              id: makeId(),
              d: nrDate,
              ln: 0,
              p: '',
              o: '',
              w: 'off',
              n: getSlotValue(k, 'n').trim(),
            },
          ])
          .slice(-800);
      });
      return next;
    });
    setDraftOverrides({});
    setEditingLogDate('');
    setNrMsg(ok ? '✔ ' + tr(lang, 'noNightOpt') : '⚠ ' + tr(lang, 'savedOffline'));
    return true;
  };

  useImperativeHandle(nightDraftRef, () => ({
    hasDirty: () => Object.keys(draftOverrides).length > 0,
    flush: async () => {
      if (Object.keys(draftOverrides).length === 0) return true;
      return handleConfirmNight();
    },
    reset: () => {
      setDraftOverrides({});
      setEditingLogDate('');
      setNrMsg('');
    },
  }));

  const handleDeleteNight = async () => {
    const ok = await onUpdateSection((sc) => {
      const next = structuredClone(sc);
      editableTeamKeys.forEach((k) => {
        next.teams[k].nd.log = next.teams[k].nd.log.filter((r) => r.d !== nrDate);
      });
      return next;
    });
    setDraftOverrides({});
    setEditingLogDate('');
    setNrMsg(ok ? '✔ ' + tr(lang, 'removed') : '⚠ ' + tr(lang, 'savedOffline'));
  };

  const owedList = getOwedMakeupList(team);
  const restForSerial = team.people.filter(
    (p) => !team.nd.order.includes(p.id) && isNightEligiblePerson(p),
  );

  return (
    <>
      {isMgr ? (
        <div className="c">
          <b>{tr(lang, 'weekSetup')}</b>
          <div className="f">
            <label className="m" htmlFor="rwd">
              {tr(lang, 'weekStarts')}
            </label>
            <select
              id="rwd"
              value={section.rot.wd}
              onChange={(e) => {
                if (!isMgr) return;
                const wd = +e.target.value;
                onUpdateSection((sc) => {
                  const next = structuredClone(sc);
                  next.rot.wd = wd;
                  next.rot.start = weekStart(today, wd);
                  return next;
                });
              }}
            >
              {wl.map((x, i) => (
                <option key={i} value={i}>
                  {x}
                </option>
              ))}
            </select>

            <label className="m">{tr(lang, 'nightDays')}</label>
            <div className="chips">
              {wl.map((x, i) => (
                <button
                  key={i}
                  type="button"
                  className={`chip ${section.rot.days[i] ? 'on' : ''}`}
                  onClick={() => {
                    if (!isMgr) return;
                    onUpdateSection((sc) => {
                      const next = structuredClone(sc);
                      next.rot.days[i] = next.rot.days[i] ? 0 : 1;
                      return next;
                    });
                  }}
                >
                  {x}
                </button>
              ))}
            </div>
          </div>

          <div className="m" style={{ marginTop: 10 }}>
            <b style={{ color: 'var(--tx)' }}>{tr(lang, 'nightRuleSummary')}</b>
          </div>
          <div className="pair" style={{ marginTop: 8 }}>
            {TEAM_KEYS.map((k) => {
              const t = section.teams[k];
              return (
                <div key={k} className="pbx">
                  <small>
                    {tr(lang, 'linesPoolLabel')} {t.lines.map((l) => fmtNum(l, lang)).join('/')}
                  </small>
                  <b>{teamDisplayName(section, k, lang)}</b>
                </div>
              );
            })}
          </div>
        </div>
      ) : null}

      <div
        ref={rosterCardRef}
        id="nightRosterCard"
        className={`c${editingLogDate === nrDate ? ' nr-editing' : ''}`}
      >
        <div className="row" style={{ justifyContent: 'space-between', alignItems: 'center' }}>
          <b>
            {tr(lang, 'nightRoster')} —{' '}
            {isMgr ? tr(lang, 'bothControllers') : teamDisplayName(section, ct, lang)}
          </b>
          {editingLogDate === nrDate && hasRecorded ? (
            <span className="sc" style={{ borderColor: 'var(--acc)', color: 'var(--acc-tx)' }}>
              ✏ {tr(lang, 'editingNight')}: {formatShortDate(nrDate, lang)}
            </span>
          ) : null}
        </div>
        <div className="m" style={{ marginTop: 4 }}>
          {tr(lang, 'nightHint')}
        </div>
        <div className="f">
          <label className="m" htmlFor="nrd">
            {tr(lang, 'dutyDate')}
          </label>
          <div className="row" style={{ flexWrap: 'nowrap', gap: 6 }}>
            <DmyDateInput
              id="nrd"
              lang={lang}
              ariaLabel={tr(lang, 'dutyDate')}
              style={{ flex: 1, minWidth: 0 }}
              value={nrDate}
              onChange={(val) => {
                setNrDate(val || today);
                setNrMsg('');
                setEditingLogDate('');
                setDraftOverrides({});
              }}
            />
            {nrDate !== today ? (
              <button
                type="button"
                id="nrdTodayBtn"
                className="sm"
                onClick={() => {
                  setNrDate(today);
                  setNrMsg('');
                  setEditingLogDate('');
                  setDraftOverrides({});
                }}
              >
                {tr(lang, 'todayBtn')}
              </button>
            ) : null}
          </div>
        </div>

        {!isNightDay(section, nrDate) && !anyRecorded ? (
          <div className="m" style={{ marginTop: 8 }}>
            {tr(lang, 'noNightDay')}
          </div>
        ) : null}

        {canEditRoster ? (
          <>
            {TEAM_KEYS.map((k) => {
              const slotTeam = section.teams[k];
              const isEditable = editableTeamKeys.includes(k);
              const x = combinedPlan[k];
              const nom = x.rec ? x.o : x.nom || '';
              const np = nom ? slotTeam.people.find((q) => q.id === nom) : undefined;
              const linesLabel = slotTeam.lines.map((l) => fmtNum(l, lang)).join('/');

              if (!isEditable) {
                const partnerP = x.p ? slotTeam.people.find((q) => q.id === x.p) : undefined;
                const partnerLine = x.ln > 0 ? x.ln : partnerP && partnerP.line > 0 ? partnerP.line : 0;
                const isCancelled = Boolean((x.rec && !x.p) || x.w === 'off');
                return (
                  <div key={k} className="nrl">
                    <b>
                      {tr(lang, 'linesPoolLabel')} {linesLabel} — {teamDisplayName(section, k, lang)}
                    </b>
                    <div className="m" style={{ marginTop: 2 }}>
                      {tr(lang, 'partnerSlotNote')}
                    </div>
                    <div style={{ marginTop: 8 }}>
                      {isCancelled ? (
                        <span className="m">{tr(lang, 'noNightOpt')}</span>
                      ) : partnerP ? (
                        <>
                          <b style={{ color: 'var(--tx)' }}>{shortName(partnerP.n)}</b>
                          {partnerLine > 0 ? (
                            <span className="m"> · {tr(lang, 'line')} {fmtNum(partnerLine, lang)}</span>
                          ) : null}
                        </>
                      ) : (
                        <span className="m">{slotTeam.nd.order.length ? '—' : tr(lang, 'serEmpty')}</span>
                      )}
                    </div>
                  </div>
                );
              }

              const tq = teamNightQueue(slotTeam);
              const orderedIds = tq.concat(
                slotTeam.people
                  .filter(
                    (p) =>
                      !tq.includes(p.id) &&
                      (isNightEligiblePerson(p) || p.id === getSlotValue(k, 'p')),
                  )
                  .map((p) => p.id),
              );

              return (
                <div key={k} className="nrl">
                  <b>
                    {tr(lang, 'linesPoolLabel')} {linesLabel} — {teamDisplayName(section, k, lang)}
                  </b>
                  {x.o ? (
                    <div className="m" style={{ color: 'var(--ab)' }}>
                      ⚠ {tr(lang, 'scheduled')}: {np ? shortName(np.n) : '—'}
                      {isOnLeave(slotTeam, x.o, nrDate) ? ` (${tr(lang, 'rLeave')})` : ''}
                    </div>
                  ) : null}
                  <div className="f">
                    <label className="m" htmlFor={`nrp_${k}`}>
                      {tr(lang, 'coverPerson')}
                    </label>
                    <QualitySelect
                      id={`nrp_${k}`}
                      ariaLabel={`${tr(lang, 'linesPoolLabel')} ${linesLabel}`}
                      value={getSlotValue(k, 'p')}
                      emptyLabel={`— ${tr(lang, 'noNightOpt')}`}
                      lang={lang}
                      onChange={(nextP) => {
                        setDraftOverrides((prev) => {
                          const cur = prev[k] || {};
                          const reasonUpdate = !nextP
                            ? { w: 'off' }
                            : cur.w === 'off' || (x.o && nextP === x.o && cur.w === undefined)
                              ? { w: '' }
                              : {};
                          return {
                            ...prev,
                            [k]: { ...cur, ...reasonUpdate, p: nextP },
                          };
                        });
                      }}
                      options={orderedIds
                        .map((id) => {
                          const p = slotTeam.people.find((q) => q.id === id);
                          if (!p) return null;
                          const otherLogs = slotTeam.nd.log.filter((z) => z.d !== nrDate);
                          const flag = isOnLeave(slotTeam, id, nrDate)
                            ? `(${tr(lang, 'rLeave')})`
                            : workedNightOn(otherLogs, id, addDays(nrDate, -1)) ||
                                workedNightOn(otherLogs, id, addDays(nrDate, 1))
                              ? `(😴 ${tr(lang, 'rest')})`
                              : undefined;
                          const lineHint =
                            p.line > 0 ? `${tr(lang, 'line')} ${fmtNum(p.line, lang)}` : '';
                          const sub = [lineHint, flag || (p.c ? `(${p.c})` : '')]
                            .filter(Boolean)
                            .join(' · ');
                          return {
                            value: id,
                            label: p.n,
                            sub: sub || undefined,
                            searchText: `${p.c || ''} ${p.m || ''} ${p.m2 || ''} ${p.line || ''} ${flag || ''}`,
                          };
                        })
                        .filter((opt): opt is NonNullable<typeof opt> => opt !== null)}
                    />

                    <div className="f2">
                      <div>
                        <label className="m" htmlFor={`nrw_${k}`}>
                          {tr(lang, 'reasonLbl')}
                        </label>
                        <select
                          id={`nrw_${k}`}
                          aria-label={tr(lang, 'reasonL')}
                          value={getSlotValue(k, 'w')}
                          onChange={(e) => setSlotValue(k, 'w', e.target.value)}
                        >
                          <option value="">—</option>
                          <option value="off">{tr(lang, 'noNightOpt')}</option>
                          <option value="leave">{tr(lang, 'rLeave')}</option>
                          <option value="sick">{tr(lang, 'rSick')}</option>
                          <option value="other">{tr(lang, 'rOther')}</option>
                        </select>
                      </div>
                      <div>
                        <label className="m" htmlFor={`nrn_${k}`}>
                          {tr(lang, 'noteLbl')}
                        </label>
                        <input
                          id={`nrn_${k}`}
                          placeholder={tr(lang, 'noteL')}
                          value={getSlotValue(k, 'n')}
                          onChange={(e) => setSlotValue(k, 'n', e.target.value)}
                        />
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}

            <div className="f">
              <button type="button" className="p" onClick={handleConfirmNight}>
                {hasRecorded ? tr(lang, 'updateN') : tr(lang, 'confirmN')}
              </button>
              <button
                type="button"
                id="noNightDateBtn"
                onClick={handleMarkNoNightDate}
              >
                🚫 {tr(lang, 'markNoNightBtn')}
              </button>
              {hasRecorded ? (
                <button type="button" className="d" onClick={handleDeleteNight}>
                  {tr(lang, 'delN')}
                </button>
              ) : null}
              {nrMsg ? (
                <div
                  className={nrMsg.startsWith('✔') ? 'm' : 'bad'}
                  style={{ color: nrMsg.startsWith('✔') ? 'var(--ok)' : undefined }}
                >
                  {nrMsg}
                </div>
              ) : null}
            </div>
          </>
        ) : null}
      </div>

      <NightLogCalendar
        section={section}
        lang={lang}
        title={tr(lang, 'planNext')}
        variant="plan"
        mode="manage"
        actionLabel={tr(lang, 'openN')}
        onEditDate={(d) => jumpToRosterDate(d, false)}
      />

      {owedList.length ? (
        <div className="c">
          <b>{tr(lang, 'makeup')}</b>
          {owedList.map((z) => (
            <div key={z.p.id} className="srow">
              <div className="nm">
                <b>{shortName(z.p.n)}</b>
                <div className="m">
                  {tr(lang, 'missed')} ({fmtNum(z.miss.length, lang)} {tr(lang, 'days')}):{' '}
                  {z.miss.map((d) => formatShortDate(d, lang)).join(', ')}
                </div>
              </div>
            </div>
          ))}
          <div className="m" style={{ marginTop: 6 }}>
            {tr(lang, 'makeupH')}
          </div>
        </div>
      ) : null}

      <div className="c">
        <b>
          {tr(lang, 'serial')} — {teamDisplayName(section, ct, lang)}
        </b>
        <div className="m" style={{ marginTop: 4 }}>
          {tr(lang, 'nightRuleSummary')} · {tr(lang, 'lotNoNightNote')}
        </div>
        <div className="f">
          <div className="row">
            <QualitySelect
              id="sadd"
              ariaLabel={tr(lang, 'addSer')}
              style={{ flex: 1, minWidth: 0 }}
              value={addSerialId}
              emptyLabel={tr(lang, 'addSer')}
              lang={lang}
              onChange={(nextId) => setAddSerialId(nextId)}
              options={restForSerial.map((p) => ({
                value: p.id,
                label: p.n,
                sub: p.c ? `(${p.c})` : undefined,
                searchText: `${p.c || ''} ${p.m || ''} ${p.m2 || ''} ${p.line || ''}`,
              }))}
            />
            <button
              type="button"
              aria-label={tr(lang, 'addSer')}
              onClick={() => {
                if (!addSerialId) return;
                onUpdateSection((sc) => {
                  const next = structuredClone(sc);
                  const tp = next.teams[ct].people.find((q) => q.id === addSerialId);
                  if (tp && isNightEligiblePerson(tp) && !next.teams[ct].nd.order.includes(addSerialId)) {
                    next.teams[ct].nd.order.push(addSerialId);
                  }
                  return next;
                });
                setAddSerialId('');
              }}
            >
              ＋
            </button>
          </div>
          <button
            type="button"
            onClick={() => {
              onUpdateSection((sc) => {
                const next = structuredClone(sc);
                next.teams[ct].people.forEach((p) => {
                  if (isNightEligiblePerson(p) && !next.teams[ct].nd.order.includes(p.id)) {
                    next.teams[ct].nd.order.push(p.id);
                  }
                });
                return next;
              });
            }}
          >
            {tr(lang, 'addAll')}
          </button>
        </div>

        {(() => {
          const visibleOrder = team.nd.order
            .map((id) => ({ id, p: team.people.find((q) => q.id === id) }))
            .filter((entry): entry is { id: string; p: NonNullable<typeof entry.p> } =>
              Boolean(entry.p && isNightEligiblePerson(entry.p)),
            );
          if (!visibleOrder.length) {
            return (
              <div className="m" style={{ marginTop: 8 }}>
                {tr(lang, 'serEmpty')}
              </div>
            );
          }
          return visibleOrder.map(({ id, p }, i) => {
            const last = lastNightDuty(team.nd.log, id, '9999');
            const ow = owedList.find((z) => z.p.id === id);
            const prevId = i > 0 ? visibleOrder[i - 1].id : '';
            const nextId = i < visibleOrder.length - 1 ? visibleOrder[i + 1].id : '';
            return (
              <div key={id} className="srow">
                <b>{fmtNum(i + 1, lang)}</b>
                <div className="nm">
                  <b>{shortName(p.n)}</b>
                  <div className="m">
                    {p.line ? `${tr(lang, 'line')} ${fmtNum(p.line, lang)}` : `⚠ ${tr(lang, 'noLine')}`} ·{' '}
                    {last ? formatFullDate(last, lang) : '—'}
                    {ow ? (
                      <>
                        {' '}
                        · <span style={{ color: 'var(--ab)' }}>{tr(lang, 'makeup')}</span>
                      </>
                    ) : null}
                  </div>
                </div>
                {!section.layout ? (
                  <select
                    aria-label={`${p.n} ${tr(lang, 'line')}`}
                    style={{ width: 86, padding: 4 }}
                    value={p.line}
                    onChange={(e) => {
                      const lineVal = +e.target.value;
                      onUpdateSection((sc) => {
                        const next = structuredClone(sc);
                        const tp = next.teams[ct].people.find((q) => q.id === id);
                        if (tp) tp.line = lineVal;
                        return next;
                      });
                    }}
                  >
                    <option value={0}>—</option>
                    {team.lines.map((L) => (
                      <option key={L} value={L}>
                        {fmtNum(L, lang)}
                      </option>
                    ))}
                  </select>
                ) : null}
                <button
                  type="button"
                  className="sm"
                  aria-label={`Move ${p.n} up`}
                  disabled={!prevId}
                  onClick={() => {
                    if (!prevId) return;
                    onUpdateSection((sc) => {
                      const next = structuredClone(sc);
                      const ord = next.teams[ct].nd.order;
                      const a = ord.indexOf(id);
                      const b = ord.indexOf(prevId);
                      if (a >= 0 && b >= 0) [ord[a], ord[b]] = [ord[b], ord[a]];
                      return next;
                    });
                  }}
                >
                  ▲
                </button>
                <button
                  type="button"
                  className="sm"
                  aria-label={`Move ${p.n} down`}
                  disabled={!nextId}
                  onClick={() => {
                    if (!nextId) return;
                    onUpdateSection((sc) => {
                      const next = structuredClone(sc);
                      const ord = next.teams[ct].nd.order;
                      const a = ord.indexOf(id);
                      const b = ord.indexOf(nextId);
                      if (a >= 0 && b >= 0) [ord[a], ord[b]] = [ord[b], ord[a]];
                      return next;
                    });
                  }}
                >
                  ▼
                </button>
                <button
                  type="button"
                  className="sm d"
                  aria-label={`Remove ${p.n} from serial`}
                  onClick={() => {
                    onUpdateSection((sc) => {
                      const next = structuredClone(sc);
                      next.teams[ct].nd.order = next.teams[ct].nd.order.filter((x) => x !== id);
                      return next;
                    });
                  }}
                >
                  ✖
                </button>
              </div>
            );
          });
        })()}
      </div>

      <NightLogCalendar
        section={section}
        lang={lang}
        title={tr(lang, 'dutyLogN')}
        mode="manage"
        onEditDate={(d) => jumpToRosterDate(d, true)}
      />
    </>
  );
}
