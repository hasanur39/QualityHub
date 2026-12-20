import { type MutableRefObject, useEffect, useImperativeHandle, useRef, useState } from 'react';
import type { Lang, Section, TeamKey } from '../../types';
import { TEAM_KEYS } from '../../data/initialData';
import { fmtNum, tr, WEEKDAYS_SHORT } from '../../i18n/translations';
import { addDays, formatFullDate, formatShortDate, getDayOfWeek, todayStr, weekStart } from '../../utils/date';
import {
  generateNightSequence,
  getOwedMakeupList,
  isNightDay,
  isNightEligiblePerson,
  isOnLeave,
  lastNightDuty,
  lineQueue,
  makeId,
  planNightDuty,
  shortName,
  teamDisplayName,
  teamForDate,
  workedNightOn,
} from '../../utils/qualityLogic';
import { NightPairBoxes } from '../CommonBlocks';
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
  const [rotTeamChoice, setRotTeamChoice] = useState<TeamKey>(() => teamForDate(section, todayStr()));
  const [addSerialId, setAddSerialId] = useState('');
  const [draftOverrides, setDraftOverrides] = useState<
    Record<number, { p?: string; w?: string; n?: string }>
  >({});
  const rosterCardRef = useRef<HTMLDivElement | null>(null);
  const prevTodayRef = useRef(todayStr());

  const team = section.teams[ct];
  const today = todayStr();
  const wl = WEEKDAYS_SHORT[lang];
  const wsToday = weekStart(today, section.rot.wd);

  // Reset Duty date to today when switching team or section
  useEffect(() => {
    const t = todayStr();
    prevTodayRef.current = t;
    setNrDate(t);
    setNrMsg('');
    setEditingLogDate('');
    setDraftOverrides({});
  }, [section.id, ct]);

  // Keep rotation selector aligned with active rotation config
  useEffect(() => {
    setRotTeamChoice(teamForDate(section, todayStr()));
  }, [section.id, section.rot.start, section.rot.first, section.rot.wd]);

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

  // Roster calculations for nrDate
  const dutyTeamForDate = teamForDate(section, nrDate);
  const plan = planNightDuty(team, team.nd.log, nrDate);
  const hasRecorded = team.lines.some((L) => Boolean(plan[L]?.rec));
  const canEditRoster = hasRecorded || (dutyTeamForDate === ct && isNightDay(section, nrDate));
  const wsDate = weekStart(nrDate, section.rot.wd);

  const jumpToRosterDate = (targetDate: string, isLogEdit: boolean) => {
    setNrDate(targetDate);
    setNrMsg('');
    setDraftOverrides({});
    setEditingLogDate(isLogEdit ? targetDate : '');
    window.requestAnimationFrame(() => {
      rosterCardRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  };

  const getLineValue = (lineNo: number, field: 'p' | 'w' | 'n'): string => {
    const ov = draftOverrides[lineNo]?.[field];
    if (ov !== undefined) return ov;
    return plan[lineNo]?.[field] || '';
  };

  const setLineValue = (lineNo: number, field: 'p' | 'w' | 'n', val: string) => {
    setDraftOverrides((prev) => ({
      ...prev,
      [lineNo]: { ...(prev[lineNo] || {}), [field]: val },
    }));
  };

  const handleConfirmNight = async (): Promise<boolean> => {
    if (!hasRecorded && (teamForDate(section, nrDate) !== ct || !isNightDay(section, nrDate))) {
      setNrMsg(tr(lang, 'notThisTeam'));
      return false;
    }
    const rx = team.nd.log.filter((r) => r.d !== nrDate);
    const chosen = team.lines.map((L) => getLineValue(L, 'p'));
    const seen = new Set<string>();
    let err = '';

    chosen.forEach((pid) => {
      if (!pid || err) return;
      const p = team.people.find((q) => q.id === pid);
      if (!p) {
        err = tr(lang, 'chk');
        return;
      }
      if (!isNightEligiblePerson(p)) {
        err = `${shortName(p.n)} — ${tr(lang, 'lotNoNightNote')}`;
        return;
      }
      if (seen.has(pid)) err = tr(lang, 'sameBoth');
      seen.add(pid);
      if (isOnLeave(team, pid, nrDate)) err = `${shortName(p.n)} ${tr(lang, 'onLeaveBlock')}`;
      if (
        workedNightOn(rx, pid, addDays(nrDate, -1)) ||
        workedNightOn(rx, pid, addDays(nrDate, 1))
      ) {
        err = `${shortName(p.n)} ${tr(lang, 'restRule')}`;
      }
    });

    if (err) {
      setNrMsg('⚠ ' + err);
      return false;
    }

    const basePlan = planNightDuty(team, rx, nrDate);
    const recs = team.lines.map((L, i) => {
      const slot = basePlan[L];
      const expectedP = slot?.p || '';
      const p = chosen[i];
      if (!p) {
        const wRaw = getLineValue(L, 'w');
        const note = getLineValue(L, 'n').trim();
        return {
          id: makeId(),
          d: nrDate,
          ln: L,
          p: '',
          o: '',
          w: wRaw === 'off' || !wRaw ? 'off' : wRaw,
          n: note,
        };
      }
      let o = '';
      if (slot?.o && p !== slot.o) {
        o = slot.o;
      } else if (expectedP && p !== expectedP) {
        o = expectedP;
      }
      const wRaw = getLineValue(L, 'w');
      const cleanedW = wRaw === 'off' ? '' : wRaw;
      const w =
        !o && cleanedW === 'leave' && draftOverrides[L]?.w === undefined
          ? ''
          : cleanedW || (o && isOnLeave(team, o, nrDate) ? 'leave' : '');
      const note = getLineValue(L, 'n').trim();
      return {
        id: makeId(),
        d: nrDate,
        ln: L,
        p,
        o,
        w,
        n: note,
      };
    });

    setNrMsg(tr(lang, 'publishing'));
    const ok = await onUpdateSection((sc) => {
      const next = structuredClone(sc);
      next.teams[ct].nd.log = rx.concat(recs).slice(-800);
      return next;
    });
    setDraftOverrides({});
    setEditingLogDate('');
    setNrMsg(ok ? '✔ ' + tr(lang, 'saved') : '⚠ ' + tr(lang, 'savedOffline'));
    return true;
  };

  const handleMarkNoNightDate = async (): Promise<boolean> => {
    if (!hasRecorded && (teamForDate(section, nrDate) !== ct || !isNightDay(section, nrDate))) {
      setNrMsg(tr(lang, 'notThisTeam'));
      return false;
    }
    const rx = team.nd.log.filter((r) => r.d !== nrDate);
    const recs = team.lines.map((L) => ({
      id: makeId(),
      d: nrDate,
      ln: L,
      p: '',
      o: '',
      w: 'off',
      n: getLineValue(L, 'n').trim(),
    }));
    setNrMsg(tr(lang, 'publishing'));
    const ok = await onUpdateSection((sc) => {
      const next = structuredClone(sc);
      next.teams[ct].nd.log = rx.concat(recs).slice(-800);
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
      next.teams[ct].nd.log = next.teams[ct].nd.log.filter((r) => r.d !== nrDate);
      return next;
    });
    setDraftOverrides({});
    setEditingLogDate('');
    setNrMsg(ok ? '✔ ' + tr(lang, 'removed') : '⚠ ' + tr(lang, 'savedOffline'));
  };

  const planList = generateNightSequence(section, today, 16)
    .filter((e) => e.k === ct)
    .slice(0, 7);
  const owedList = getOwedMakeupList(team);
  const restForSerial = team.people.filter(
    (p) => !team.nd.order.includes(p.id) && isNightEligiblePerson(p),
  );
  const logDates = [...new Set(team.nd.log.map((r) => r.d))].sort().reverse().slice(0, 14);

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
                const cur = teamForDate(section, today);
                onUpdateSection((sc) => {
                  const next = structuredClone(sc);
                  next.rot.wd = wd;
                  next.rot.start = weekStart(today, wd);
                  next.rot.first = cur;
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

            <label className="m" htmlFor="rft">
              {tr(lang, 'thisWeekTeam')}
            </label>
            <div className="row">
              <select
                id="rft"
                style={{ flex: 1 }}
                value={rotTeamChoice}
                onChange={(e) => setRotTeamChoice(e.target.value as TeamKey)}
              >
                {TEAM_KEYS.map((k) => (
                  <option key={k} value={k}>
                    {teamDisplayName(section, k, lang)}
                  </option>
                ))}
              </select>
              <button
                type="button"
                className="p"
                onClick={() => {
                  if (!isMgr) return;
                  onUpdateSection((sc) => {
                    const next = structuredClone(sc);
                    next.rot.start = weekStart(today, next.rot.wd);
                    next.rot.first = rotTeamChoice;
                    return next;
                  });
                }}
              >
                {tr(lang, 'apply')}
              </button>
            </div>
          </div>

          <div style={{ marginTop: 8 }}>
            <div className="m">{tr(lang, 'nextWeeks')}</div>
            {[0, 1, 2, 3].map((i) => {
              const s = addDays(wsToday, 7 * i);
              return (
                <div key={i} className="m">
                  {formatShortDate(s, lang)} – {formatShortDate(addDays(s, 6), lang)} ·{' '}
                  <b style={{ color: 'var(--tx)' }}>
                    {teamDisplayName(section, teamForDate(section, s), lang)}
                  </b>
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
            {tr(lang, 'nightRoster')} — {teamDisplayName(section, ct, lang)}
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
            <input
              id="nrd"
              type="date"
              style={{ flex: 1, minWidth: 0 }}
              value={nrDate}
              onChange={(e) => {
                setNrDate(e.target.value || today);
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

        {dutyTeamForDate !== ct ? (
          <div className="m" style={{ marginTop: 8 }}>
            ⚠ {tr(lang, 'notThisTeam')}{' '}
            <b style={{ color: 'var(--tx)' }}>{teamDisplayName(section, dutyTeamForDate, lang)}</b>{' '}
            ({formatShortDate(wsDate, lang)} – {formatShortDate(addDays(wsDate, 6), lang)})
          </div>
        ) : !isNightDay(section, nrDate) ? (
          <div className="m" style={{ marginTop: 8 }}>
            {tr(lang, 'noNightDay')}
          </div>
        ) : null}

        {canEditRoster ? (
          <>
            {team.lines.map((L) => {
              const x = plan[L] || { rec: '', p: '', o: '', w: '', n: '' };
              const nom = x.rec ? x.o : x.nom || '';
              const np = nom ? team.people.find((q) => q.id === nom) : undefined;
              const lq = lineQueue(team, L);
              const orderedIds = lq.concat(
                team.people
                  .filter(
                    (p) =>
                      !lq.includes(p.id) &&
                      (isNightEligiblePerson(p) || p.id === getLineValue(L, 'p')),
                  )
                  .map((p) => p.id),
              );

              return (
                <div key={L} className="nrl">
                  <b>
                    {tr(lang, 'line')} {fmtNum(L, lang)}
                  </b>
                  {x.o ? (
                    <div className="m" style={{ color: 'var(--ab)' }}>
                      ⚠ {tr(lang, 'scheduled')}: {np ? shortName(np.n) : '—'}
                      {isOnLeave(team, x.o, nrDate) ? ` (${tr(lang, 'rLeave')})` : ''}
                    </div>
                  ) : null}
                  <div className="f">
                    <label className="m" htmlFor={`nrp_${L}`}>
                      {tr(lang, 'coverPerson')}
                    </label>
                    <QualitySelect
                      id={`nrp_${L}`}
                      ariaLabel={`${tr(lang, 'line')} ${L}`}
                      value={getLineValue(L, 'p')}
                      emptyLabel={`— ${tr(lang, 'noNightOpt')}`}
                      lang={lang}
                      onChange={(nextP) => {
                        setDraftOverrides((prev) => {
                          const cur = prev[L] || {};
                          const reasonUpdate = !nextP
                            ? { w: 'off' }
                            : cur.w === 'off' || (x.o && nextP === x.o && cur.w === undefined)
                              ? { w: '' }
                              : {};
                          return {
                            ...prev,
                            [L]: { ...cur, ...reasonUpdate, p: nextP },
                          };
                        });
                      }}
                      options={orderedIds
                        .map((id) => {
                          const p = team.people.find((q) => q.id === id);
                          if (!p) return null;
                          const flag = isOnLeave(team, id, nrDate)
                            ? `(${tr(lang, 'rLeave')})`
                            : workedNightOn(
                                  team.nd.log.filter((z) => z.d !== nrDate),
                                  id,
                                  addDays(nrDate, -1),
                                ) ||
                                workedNightOn(
                                  team.nd.log.filter((z) => z.d !== nrDate),
                                  id,
                                  addDays(nrDate, 1),
                                )
                              ? `(😴 ${tr(lang, 'rest')})`
                              : undefined;
                          return {
                            value: id,
                            label: p.n,
                            sub: flag || (p.c ? `(${p.c})` : undefined),
                            searchText: `${p.c || ''} ${p.m || ''} ${p.m2 || ''} ${p.line || ''} ${flag || ''}`,
                          };
                        })
                        .filter((opt): opt is NonNullable<typeof opt> => opt !== null)}
                    />

                    <div className="f2">
                      <div>
                        <label className="m" htmlFor={`nrw_${L}`}>
                          {tr(lang, 'reasonLbl')}
                        </label>
                        <select
                          id={`nrw_${L}`}
                          aria-label={tr(lang, 'reasonL')}
                          value={getLineValue(L, 'w')}
                          onChange={(e) => setLineValue(L, 'w', e.target.value)}
                        >
                          <option value="">—</option>
                          <option value="off">{tr(lang, 'noNightOpt')}</option>
                          <option value="leave">{tr(lang, 'rLeave')}</option>
                          <option value="sick">{tr(lang, 'rSick')}</option>
                          <option value="other">{tr(lang, 'rOther')}</option>
                        </select>
                      </div>
                      <div>
                        <label className="m" htmlFor={`nrn_${L}`}>
                          {tr(lang, 'noteLbl')}
                        </label>
                        <input
                          id={`nrn_${L}`}
                          placeholder={tr(lang, 'noteL')}
                          value={getLineValue(L, 'n')}
                          onChange={(e) => setLineValue(L, 'n', e.target.value)}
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

      <div className="c">
        <b>
          {tr(lang, 'planNext')} — {teamDisplayName(section, ct, lang)}
        </b>
        {planList.length ? (
          planList.map((e) => (
            <div key={e.d} className="ndb">
              <div className="row" style={{ justifyContent: 'space-between' }}>
                <span className="m">
                  {formatShortDate(e.d, lang)} · {wl[getDayOfWeek(e.d)]}
                </span>
                <button
                  type="button"
                  className="sm"
                  onClick={() => jumpToRosterDate(e.d, false)}
                >
                  {tr(lang, 'openN')}
                </button>
              </div>
              <NightPairBoxes team={team} plan={e.pl} lang={lang} floor={section.floor} />
            </div>
          ))
        ) : (
          <div className="m" style={{ marginTop: 8 }}>
            {tr(lang, 'noNightDay')}
          </div>
        )}
      </div>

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
          {tr(lang, 'lotNoNightNote')}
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

        {team.nd.order.length ? (
          team.nd.order.map((id, i) => {
            const p = team.people.find((q) => q.id === id);
            if (!p || !isNightEligiblePerson(p)) return null;
            const last = lastNightDuty(team.nd.log, id, '9999');
            const ow = owedList.find((z) => z.p.id === id);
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
                  onClick={() => {
                    onUpdateSection((sc) => {
                      const next = structuredClone(sc);
                      const ord = next.teams[ct].nd.order;
                      const idx = ord.indexOf(id);
                      if (idx > 0) [ord[idx], ord[idx - 1]] = [ord[idx - 1], ord[idx]];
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
                  onClick={() => {
                    onUpdateSection((sc) => {
                      const next = structuredClone(sc);
                      const ord = next.teams[ct].nd.order;
                      const idx = ord.indexOf(id);
                      if (idx >= 0 && idx < ord.length - 1) {
                        [ord[idx], ord[idx + 1]] = [ord[idx + 1], ord[idx]];
                      }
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
          })
        ) : (
          <div className="m" style={{ marginTop: 8 }}>
            {tr(lang, 'serEmpty')}
          </div>
        )}
      </div>

      <div className="c">
        <b>{tr(lang, 'dutyLogN')}</b>
        {logDates.length ? (
          logDates.map((d) => (
            <div key={d} className="ndb">
              <div className="row" style={{ justifyContent: 'space-between' }}>
                <span className="m">
                  {formatFullDate(d, lang)} · {wl[getDayOfWeek(d)]}
                </span>
                <button
                  type="button"
                  className="sm"
                  data-edit-night={d}
                  onClick={() => jumpToRosterDate(d, true)}
                >
                  ✏ {tr(lang, 'editS')}
                </button>
              </div>
              <NightPairBoxes
                team={team}
                plan={planNightDuty(team, team.nd.log, d)}
                lang={lang}
                floor={section.floor}
              />
            </div>
          ))
        ) : (
          <div className="m" style={{ marginTop: 8 }}>
            {tr(lang, 'noDuty')}
          </div>
        )}
      </div>
    </>
  );
}
