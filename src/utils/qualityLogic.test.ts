import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { INITIAL_DATA } from '../data/initialData';
import {
  FINISHING_QUALITY_ROSTER,
  parseRosterInputText,
  upsertStaffRoster,
} from './rosterImport';
import { pbkdf2Sha256Pure, sha256BytesPure } from './crypto';
import {
  applyLeaveEntry,
  autoAllocatePosts,
  classifyNightLogDate,
  computeMonthlyLeaveStats,
  CONTROLLER_LINE,
  CONTROLLER_POST,
  expandDesignation,
  formatPersonAssignment,
  detectLegacySingleTeamNight,
  generateCombinedNightSequence,
  generateNightSequence,
  getOwedMakeupList,
  getThreeDayNightStatuses,
  isControllerPerson,
  isNightDay,
  isNightEligiblePerson,
  lineQueue,
  normalizeData,
  parseAndValidateBackup,
  planCombinedNightDuty,
  planNightDuty,
  removeLeaveEntry,
  simulateCombinedNightPlanRange,
  teamForDate,
  teamNightQueue,
  updateLeaveEntry,
} from './qualityLogic';
import { dateToStr } from './date';
import { BUILTIN_QUIZ_BANK } from '../data/quizBank';
import {
  blankDailyQuizState,
  getDailyQuizQuestions,
  hasQuizVanished,
  QUIZ_INACTIVITY_VANISH_MS,
  shouldShowDailyQuizPrompt,
  shuffleQuestionOptions,
} from './quizLogic';
import { T } from '../i18n/translations';
import {
  collectDesignations,
  GATE_INACTIVITY_LOCK_MS,
  verifyQualityStaffAccess,
} from './qualityGate';
import { compareVersions, decideVersionUpdate } from './updater';
import {
  CLOUD_EDITOR_POLL_MS,
  CLOUD_VIEWER_POLL_MS,
  isOfflineNetwork,
  nextMonotonicTimestamp,
  parseCloudPayload,
  planCloudSyncReconciliation,
  resolveCloudPollIntervalMs,
  shouldApplyRemoteData,
} from './cloudSync';
import {
  buildClockAtmosphereDisplay,
  formatClockPeriod,
  mapWmoToWeatherKind,
  resolveClockSceneEffects,
  resolveSkyPhase,
  WEATHER_FRESH_MS,
} from './clockAtmosphere';
import crypto from 'node:crypto';
import {
  buildSignedSession,
  canEditTeamData,
  canManageAccountTarget,
  canManageFloor,
  canResetOtherUserPin,
  checkAuthLockout,
  encryptRecoveryEmailViaApi,
  fetchMailStatusViaApi,
  parseJsonApiResponse,
  probeGasOtpStatus,
  recordAuthFailureInMap,
  requestOtpViaApi,
  requestServerSessionTokenDetailed,
  resetGasOtpStatusCache,
  SESSION_TTL_MS,
  verifyOtpViaApi,
  verifySignedSession,
} from './authSecurity';
import { downloadStandaloneHtmlDetailed } from './standaloneDownload';
import { jsPbkdf2Sha256Hex } from '../data/gasOtpTemplate';
import { hashPin, hashPinSecure, needsHashUpgrade, verifyPin } from './crypto';
import {
  decryptRecoveryEmail,
  deriveKey32,
  encryptRecoveryEmail,
  hashPinNode,
  issueServerToken,
  OTP_COOLDOWN_MS,
  OTP_TTL_MS,
  OtpStore,
  resolveListenOptions,
  scopeKeyForRole,
  verifyPinNode,
  verifyServerToken,
} from '../server/otpService';

test('normalizeData preserves all initial sections, floors, and teams', () => {
  const d = normalizeData(INITIAL_DATA);
  assert.equal(d.sections.length, 1);
  assert.equal(d.sections[0].id, 'fin');
  assert.equal(d.sections[0].floor, 4);
  assert.equal(d.sections[0].teams.c1.people.length, 17);
  assert.equal(d.sections[0].teams.c2.people.length, 20);
  assert.equal(d.floors[0].mgr.n, 'Md. Saiful Islam');
  assert.equal(d.floors[0].mgr.c, '142381');
  assert.equal(d.brand.n1, 'STANDARD');
  assert.equal(d.brand.n2, 'MH');
  assert.equal(d.brand.n3, 'GROUP');
});

test('parseAndValidateBackup rejects invalid JSON and accepts valid backup', () => {
  assert.throws(() => parseAndValidateBackup('{"hello":"world"}'));
  assert.throws(() => parseAndValidateBackup('not json'));
  const valid = parseAndValidateBackup(JSON.stringify(INITIAL_DATA));
  assert.equal(valid.sections[0].teams.c1.ctrl.n, 'Md. Shahinur Islam');
});

test('leave entry add, update, and remove keep person counts in sync', () => {
  const baseTeam = normalizeData(INITIAL_DATA).sections[0].teams.c1;
  const targetId = 'q96529'; // Ms. Razia Sultana starts with 0 cl
  const added = applyLeaveEntry(baseTeam, targetId, 'cl', '2026-12-01', '2026-12-03');
  assert.ok(added);
  assert.equal(added.people.find((p) => p.id === targetId)?.cl, 3);

  const newLogId = added.log[0].id;
  const updated = updateLeaveEntry(added, newLogId, 'ml', '2026-12-01', '2026-12-02');
  assert.ok(updated);
  assert.equal(updated.people.find((p) => p.id === targetId)?.cl, 0);
  assert.equal(updated.people.find((p) => p.id === targetId)?.ml, 2);

  const removed = removeLeaveEntry(updated, newLogId);
  assert.equal(removed.people.find((p) => p.id === targetId)?.ml, 0);
});

test('computeMonthlyLeaveStats aggregates days per month and type', () => {
  const d = normalizeData(INITIAL_DATA);
  const stats = computeMonthlyLeaveStats(d.sections[0].teams.c1.log, 2026, 'mwppj09kshh');
  // Nov 2026 (index 10): 23, 26, 29 => 3 CL
  assert.equal(stats[10].cl, 3);
  // Dec 2026 (index 11): 3, 8 => 2 CL, Dec 10 => 1 AB
  assert.equal(stats[11].cl, 2);
  assert.equal(stats[11].ab, 1);
});

test('night duty rotation and planning skips people on leave and avoids consecutive nights', () => {
  const sc = normalizeData(INITIAL_DATA).sections[0];
  assert.equal(teamForDate(sc, '2026-11-28'), 'c1');
  assert.equal(teamForDate(sc, '2026-12-05'), 'c2');
  assert.equal(isNightDay(sc, '2026-11-29'), true);

  // On 2026-11-21, mwqopc84joy (Sabbir) is on leave, so line 401 skips him and picks mwppj09kshh
  const planOnLeave = planNightDuty(sc.teams.c1, sc.teams.c1.nd.log, '2026-11-21');
  assert.equal(planOnLeave[401].p, 'mwppj09kshh');
  assert.equal(planOnLeave[401].o, 'mwqopc84joy');

  const plan = planNightDuty(sc.teams.c1, sc.teams.c1.nd.log, '2026-11-29');
  assert.equal(plan[401].p, 'mwqopc84joy');

  const seq = generateNightSequence(sc, '2026-11-29', 3);
  assert.equal(seq.length, 3);
  assert.equal(seq[0].d, '2026-11-29');
});

test('getOwedMakeupList detects missed night duty awaiting makeup', () => {
  const sc = normalizeData(INITIAL_DATA).sections[0];
  const team = structuredClone(sc.teams.c1);
  team.nd.log.push({
    id: 'n1',
    d: '2026-11-29',
    ln: 401,
    p: 'mwqouylrcmi',
    o: 'mwppj09kshh',
    w: 'leave',
    n: '',
  });
  const owed = getOwedMakeupList(team);
  assert.equal(owed.length, 1);
  assert.equal(owed[0].p.id, 'mwppj09kshh');
});

test('autoAllocatePosts fills open posts without exceeding slot limits', () => {
  const sc = normalizeData(INITIAL_DATA).sections[0];
  const updated = autoAllocatePosts(sc.teams.c2);
  const lutfar = updated.people[0];
  assert.equal(lutfar.line, CONTROLLER_LINE);
  assert.equal(lutfar.post, CONTROLLER_POST);
  const inspector = updated.people[1];
  assert.equal(inspector.line, 403);
  assert.ok(inspector.post.length > 0);
});

test('compareVersions handles semver ordering accurately', () => {
  assert.equal(compareVersions('0.0.8', '0.0.7'), true);
  assert.equal(compareVersions('0.0.10', '0.0.9'), true);
  assert.equal(compareVersions('0.1.0', '0.0.99'), true);
  assert.equal(compareVersions('0.0.7', '0.0.7'), false);
  assert.equal(compareVersions('0.0.6', '0.0.7'), false);
});

test('decideVersionUpdate auto-reloads when safe and prompts when in Control or within cooldown', () => {
  const now = 1_700_000_000_000;
  assert.deepEqual(
    decideVersionUpdate({
      remoteVersion: '0.0.7',
      currentVersion: '0.0.7',
      tab: 'dash',
      role: '',
      lastGuardValue: null,
      nowMs: now,
    }),
    { kind: 'none' },
  );

  assert.deepEqual(
    decideVersionUpdate({
      remoteVersion: '0.0.8',
      currentVersion: '0.0.7',
      tab: 'dash',
      role: '',
      lastGuardValue: null,
      nowMs: now,
    }),
    { kind: 'auto-reload', version: '0.0.8', reloadToken: `0.0.8@${now}` },
  );

  // Logged into Control tab -> prompt with Update now button instead of auto-reloading
  assert.deepEqual(
    decideVersionUpdate({
      remoteVersion: '0.0.8',
      currentVersion: '0.0.7',
      tab: 'ctrl',
      role: 'master',
      lastGuardValue: null,
      nowMs: now,
    }),
    { kind: 'prompt-reload', version: '0.0.8' },
  );

  // Within 90s reload cooldown -> prompt instead of looping auto-reload
  assert.deepEqual(
    decideVersionUpdate({
      remoteVersion: '0.0.8',
      currentVersion: '0.0.7',
      tab: 'dash',
      role: '',
      lastGuardValue: `0.0.8@${now - 30000}`,
      nowMs: now,
    }),
    { kind: 'prompt-reload', version: '0.0.8' },
  );
});

test('parseCloudPayload ignores empty GAS responses and normalizes direct or wrapped data', () => {
  assert.equal(parseCloudPayload({}), null);
  assert.equal(parseCloudPayload(''), null);
  assert.equal(parseCloudPayload(null), null);

  const direct = parseCloudPayload(INITIAL_DATA);
  assert.ok(direct);
  assert.equal(direct.sections[0].teams.c1.people.length, 17);

  const wrapped = parseCloudPayload({ ok: true, data: JSON.stringify(INITIAL_DATA) });
  assert.ok(wrapped);
  assert.equal(wrapped.brand.n2, 'MH');
});

test('shouldApplyRemoteData only applies newer distinct snapshots and nextMonotonicTimestamp advances', () => {
  const local = normalizeData(INITIAL_DATA);
  const older = structuredClone(local);
  older.upd = '2026-11-29T16:00:00.000Z';
  assert.equal(shouldApplyRemoteData(older, local), false);

  const sameTimestamp = structuredClone(local);
  assert.equal(shouldApplyRemoteData(sameTimestamp, local), false);

  const newerSameContent = structuredClone(local);
  newerSameContent.upd = '2026-11-29T17:00:00.000Z';
  // upd differs so serialized JSON differs -> applies cleanly
  assert.equal(shouldApplyRemoteData(newerSameContent, local), true);

  const futurePrev = '2026-11-29T20:00:00.000Z';
  const next = nextMonotonicTimestamp(futurePrev, Date.parse('2026-11-29T19:00:00.000Z'));
  assert.equal(next > futurePrev, true);
});

test('consecutive-week leave schedules make-up nights on alternating rest-safe days without consecutive duties', () => {
  const sc = normalizeData(INITIAL_DATA).sections[0];
  const team = structuredClone(sc.teams.c1);
  // 3 people on Line 401 in serial: Sabbir (mwqopc84joy), Hasanur (mwppj09kshh), Malek (mwqouylrcmi)
  // Give Sabbir a full-week consecutive leave (2026-11-28 to 2026-12-04) and clear prior logs for clean math
  team.log = [
    { id: 'lv_week', pid: 'mwqopc84joy', t: 'cl', f: '2026-11-28', to: '2026-12-04', d: 7 },
  ];
  team.nd.log = [];
  sc.teams.c1 = team;

  // Simulate recording Week 1 (6 nights: Nov 28 - Dec 3) while Sabbir is away
  const week1Dates = ['2026-11-28', '2026-11-29', '2026-11-30', '2026-12-01', '2026-12-02', '2026-12-03'];
  for (const d of week1Dates) {
    const pl = planNightDuty(team, team.nd.log, d)[401];
    assert.notEqual(pl.p, 'mwqopc84joy', `Sabbir on leave ${d}`);
    team.nd.log.push({ id: `n_${d}`, d, ln: 401, p: pl.p, o: pl.o, w: pl.w, n: '' });
  }

  // Over 6 nights with 3 people, Sabbir missed his fair share (3 turns: Nov 28, Nov 30, Dec 2)
  const owedAfterWeek = getOwedMakeupList(team);
  assert.equal(owedAfterWeek.length, 1);
  assert.equal(owedAfterWeek[0].p.id, 'mwqopc84joy');
  assert.equal(owedAfterWeek[0].miss.length, 3);

  // When Sabbir returns in Week 3 (starting Dec 12), his 3 owed nights must be scheduled
  // on alternating days (Dec 12, Dec 14, Dec 16) — NEVER on consecutive days, and with no false "in place of" tags!
  const dec12 = planNightDuty(team, team.nd.log, '2026-12-12')[401];
  assert.equal(dec12.p, 'mwqopc84joy');
  assert.equal(dec12.o, '');
  team.nd.log.push({ id: 'n_dec12', d: '2026-12-12', ln: 401, p: dec12.p, o: dec12.o, w: dec12.w, n: '' });

  // After completing 1 make-up night, he still owes 2 nights (not wiped to 0!)
  assert.equal(getOwedMakeupList(team)[0].miss.length, 2);

  // Dec 13 MUST be a rest day for Sabbir!
  const dec13 = planNightDuty(team, team.nd.log, '2026-12-13')[401];
  assert.notEqual(dec13.p, 'mwqopc84joy');
  assert.equal(dec13.o, '');
  team.nd.log.push({ id: 'n_dec13', d: '2026-12-13', ln: 401, p: dec13.p, o: dec13.o, w: dec13.w, n: '' });

  // Dec 14 Sabbir returns for make-up night #2
  const dec14 = planNightDuty(team, team.nd.log, '2026-12-14')[401];
  assert.equal(dec14.p, 'mwqopc84joy');
  assert.equal(dec14.o, '');
  team.nd.log.push({ id: 'n_dec14', d: '2026-12-14', ln: 401, p: dec14.p, o: dec14.o, w: dec14.w, n: '' });
  assert.equal(getOwedMakeupList(team)[0].miss.length, 1);

  // Dec 15 MUST be a rest day for Sabbir!
  const dec15 = planNightDuty(team, team.nd.log, '2026-12-15')[401];
  assert.notEqual(dec15.p, 'mwqopc84joy');
  assert.equal(dec15.o, '');
  team.nd.log.push({ id: 'n_dec15', d: '2026-12-15', ln: 401, p: dec15.p, o: dec15.o, w: dec15.w, n: '' });

  // Dec 16 Sabbir completes make-up night #3 -> all caught up (0 owed!)
  const dec16 = planNightDuty(team, team.nd.log, '2026-12-16')[401];
  assert.equal(dec16.p, 'mwqopc84joy');
  assert.equal(dec16.o, '');
  team.nd.log.push({ id: 'n_dec16', d: '2026-12-16', ln: 401, p: dec16.p, o: dec16.o, w: dec16.w, n: '' });
  assert.equal(getOwedMakeupList(team).length, 0);
});

test('PBKDF2 PIN hashing, legacy SHA-256 fallback, and upgrade detection work properly', async () => {
  const secureHash = await hashPinSecure('4829');
  assert.equal(secureHash.startsWith('pbkdf2$120000$'), true);
  assert.equal(needsHashUpgrade(secureHash), false);
  assert.equal(await verifyPin('master', '4829', secureHash), true);
  assert.equal(await verifyPin('master', '0000', secureHash), false);

  const legacy = await hashPin('c1', '5512');
  assert.equal(needsHashUpgrade(legacy), true);
  assert.equal(await verifyPin('c1', '5512', legacy), true);
  assert.equal(await verifyPin('c1', '9999', legacy), false);
});

test('signed session verifies PIN binding, rejects tampering, rejects expiry, and invalidates on PIN rotation', async () => {
  const data = normalizeData(INITIAL_DATA);
  const pinHash = await hashPinSecure('7744');
  data.master.pin = pinHash;
  const secret = '0123456789abcdef0123456789abcdef';
  const now = 1_700_000_000_000;

  const ses = await buildSignedSession('master', 'fin', 4, pinHash, secret, now);
  assert.ok(await verifySignedSession(ses, data, secret, now + 1000));

  // Tampered role rejected
  assert.equal(await verifySignedSession({ ...ses, role: 'qm' }, data, secret, now + 1000), null);
  // Wrong secret rejected
  assert.equal(await verifySignedSession(ses, data, 'deadbeefdeadbeefdeadbeefdeadbeef', now + 1000), null);
  // Expired session rejected
  assert.equal(await verifySignedSession(ses, data, secret, now + SESSION_TTL_MS + 1), null);
  // PIN rotated -> previous session immediately invalidated
  data.master.pin = await hashPinSecure('8855');
  assert.equal(await verifySignedSession(ses, data, secret, now + 1000), null);
});

test('brute-force PIN lockout triggers after 5 and 8 consecutive failed attempts', () => {
  let map: Record<string, { fails: number; lockedUntil: number }> = {};
  const t0 = 1_000_000;
  for (let i = 0; i < 4; i++) {
    const res = recordAuthFailureInMap(map, 'master', t0);
    map = res.nextMap;
    assert.equal(res.lockSeconds, 0);
  }
  const fifth = recordAuthFailureInMap(map, 'master', t0);
  map = fifth.nextMap;
  assert.equal(fifth.lockSeconds, 30);
  assert.equal(checkAuthLockout('master', t0 + 10_000, map), 20);
  assert.equal(checkAuthLockout('master', t0 + 31_000, map), 0);

  map = recordAuthFailureInMap(map, 'master', t0).nextMap; // 6
  map = recordAuthFailureInMap(map, 'master', t0).nextMap; // 7
  const eighth = recordAuthFailureInMap(map, 'master', t0); // 8
  assert.equal(eighth.lockSeconds, 120);
});

test('account hierarchy restricts Manager to assigned floor and Controller to own team & section', () => {
  const data = normalizeData(INITIAL_DATA);
  const finSec = data.sections[0]; // floor 4

  // Admin & QM have cross-floor, cross-team access
  assert.equal(canEditTeamData('master', 'fin', 4, finSec, 'c1'), true);
  assert.equal(canEditTeamData('qm', 'fin', 4, finSec, 'c2'), true);

  // Floor Manager is restricted to their floor
  assert.equal(canManageFloor('mgr', 4, 4), true);
  assert.equal(canManageFloor('mgr', 4, 5), false);
  assert.equal(canEditTeamData('mgr', 'fin', 4, finSec, 'c1'), true);
  assert.equal(canEditTeamData('mgr', 'fin', 5, finSec, 'c1'), false);

  // Controller c1 only edits c1 on their own section
  assert.equal(canEditTeamData('c1', 'fin', 4, finSec, 'c1'), true);
  assert.equal(canEditTeamData('c1', 'fin', 4, finSec, 'c2'), false);
  assert.equal(canEditTeamData('c1', 'other', 4, finSec, 'c1'), false);

  // Account management hierarchy
  assert.equal(canManageAccountTarget('master', 'qm', 4, 4), true);
  assert.equal(canManageAccountTarget('qm', 'qm', 4, 4), false);
  assert.equal(canManageAccountTarget('qm', 'master', 4, 4), false);
  assert.equal(canManageAccountTarget('qm', 'mgr', 4, 4), true);
  assert.equal(canManageAccountTarget('mgr', 'mgr', 4, 4), false);
  assert.equal(canManageAccountTarget('mgr', 'c1', 4, 4), true);
  assert.equal(canManageAccountTarget('mgr', 'c1', 4, 5), false);
  assert.equal(canManageAccountTarget('c1', 'c1', 4, 4), false);
});

test('AES-256-GCM recovery email encryption hides plaintext and binds role scope via AAD', () => {
  const key = deriveKey32('test-encryption-secret', Buffer.alloc(32, 7));
  const email = 'User.Name+qh@Example.com';
  const token = encryptRecoveryEmail(email, 'mgr:4', key);

  assert.equal(token.startsWith('gcm$v1$'), true);
  assert.equal(token.toLowerCase().includes('@'), false);
  assert.equal(token.toLowerCase().includes('example'), false);

  // Decrypts cleanly for matching scopeKey
  assert.equal(decryptRecoveryEmail(token, 'mgr:4', key), 'user.name+qh@example.com');

  // Rejects cross-role AAD replay
  assert.equal(decryptRecoveryEmail(token, 'mgr:5', key), null);
  assert.equal(decryptRecoveryEmail(token, 'qm', key), null);
  assert.equal(decryptRecoveryEmail(token, 'c1:fin', key), null);
  assert.equal(decryptRecoveryEmail(token, 'master', key), null);

  // Rejects tampered auth tag
  const parts = token.split('$');
  const flippedChar = parts[3].startsWith('a') ? 'b' : 'a';
  const tampered = `${parts[0]}$${parts[1]}$${parts[2]}$${flippedChar}${parts[3].slice(1)}$${parts[4]}`;
  assert.equal(decryptRecoveryEmail(tampered, 'mgr:4', key), null);

  // Rejects wrong key
  const wrongKey = deriveKey32('different-secret', Buffer.alloc(32, 9));
  assert.equal(decryptRecoveryEmail(token, 'mgr:4', wrongKey), null);
});

test('OtpStore issues 6-digit OTPs, enforces cooldown, expiry, max attempts, and single-use', () => {
  const store = new OtpStore(Buffer.alloc(32, 11));
  const scope = scopeKeyForRole('c1', 'fin', 4);
  assert.equal(scope, 'c1:fin');
  const t0 = 1_700_000_000_000;

  assert.equal(store.checkSendQuota(scope, t0).ok, true);
  const { otp } = store.createChallenge(scope, t0);
  assert.match(otp, /^\d{6}$/);

  // 60s cooldown enforced
  const duringCooldown = store.checkSendQuota(scope, t0 + 10_000);
  assert.equal(duringCooldown.ok, false);
  assert.equal(duringCooldown.waitSec, 50);
  assert.equal(store.checkSendQuota(scope, t0 + OTP_COOLDOWN_MS).ok, true);

  // Wrong code consumes attempts and locks out after 5 tries
  const wrongOtp = otp === '000000' ? '111111' : '000000';
  for (let i = 0; i < 4; i++) {
    assert.deepEqual(store.verifyChallenge(scope, wrongOtp, t0 + 1000), { ok: false, reason: 'invalid' });
  }
  // 5th wrong attempt clears challenge
  assert.deepEqual(store.verifyChallenge(scope, wrongOtp, t0 + 2000), { ok: false, reason: 'invalid' });
  assert.deepEqual(store.verifyChallenge(scope, otp, t0 + 3000), { ok: false, reason: 'missing' });

  // Fresh challenge expires after 10 minutes
  const c2 = store.createChallenge(scope, t0 + OTP_COOLDOWN_MS);
  assert.deepEqual(
    store.verifyChallenge(scope, c2.otp, t0 + OTP_COOLDOWN_MS + OTP_TTL_MS),
    { ok: false, reason: 'expired' },
  );

  // Valid single-use verification succeeds once and fails on replay
  const c3 = store.createChallenge(scope, t0 + OTP_COOLDOWN_MS * 2);
  assert.deepEqual(store.verifyChallenge(scope, c3.otp, t0 + OTP_COOLDOWN_MS * 2 + 5000), { ok: true });
  assert.deepEqual(store.verifyChallenge(scope, c3.otp, t0 + OTP_COOLDOWN_MS * 2 + 6000), {
    ok: false,
    reason: 'missing',
  });
});

test('server Bearer tokens and Node PBKDF2 PIN helpers verify valid credentials and reject tampering or rotation', async () => {
  const signingKey = Buffer.alloc(32, 22);
  const pinHash = await hashPinNode('9182');
  assert.equal(pinHash.startsWith('pbkdf2$120000$'), true);
  assert.equal(await verifyPinNode('master', '9182', pinHash), true);
  assert.equal(await verifyPinNode('master', '0000', pinHash), false);

  const legacyHash = await hashPin('c2', '4321');
  assert.equal(await verifyPinNode('c2', '4321', legacyHash), true);

  const t0 = 1_700_000_000_000;
  const token = issueServerToken('master', 'fin', 4, pinHash, signingKey, t0);
  const claims = verifyServerToken(token, signingKey, pinHash, t0 + 1000);
  assert.ok(claims);
  assert.equal(claims.role, 'master');

  // Tampered token rejected
  assert.equal(verifyServerToken(`${token}x`, signingKey, pinHash, t0 + 1000), null);
  // Expired token rejected
  assert.equal(verifyServerToken(token, signingKey, pinHash, t0 + 9 * 60 * 60 * 1000), null);
  // Rotated PIN invalidates token
  const rotatedHash = await hashPinNode('2819');
  assert.equal(verifyServerToken(token, signingKey, rotatedHash, t0 + 1000), null);
});

test('canResetOtherUserPin restricts cross-user PIN resets strictly to Admin', () => {
  const roles = ['master', 'qm', 'mgr', 'c1', 'c2'] as const;
  for (const target of roles) {
    assert.equal(canResetOtherUserPin('master', target), true);
  }
  for (const actor of ['qm', 'mgr', 'c1', 'c2'] as const) {
    for (const target of roles) {
      assert.equal(canResetOtherUserPin(actor, target), actor === target);
    }
  }
  assert.equal(canResetOtherUserPin('', 'master'), false);
});

test('Lot Pass Table and Controller-assigned personnel are excluded from night duty while autoAllocatePosts preserves Controllers', () => {
  const d = normalizeData(INITIAL_DATA);
  const c1 = structuredClone(d.sections[0].teams.c1);

  // Ripon & Abdul malek have post: 'lot'; Md. Shahinur Islam has line: -1, post: 'ctrl'
  const lotPeople = c1.people.filter((p) => p.post === 'lot');
  const ctrlPeople = c1.people.filter((p) => isControllerPerson(p));
  assert.ok(lotPeople.length >= 2);
  assert.equal(ctrlPeople.length, 1);
  assert.equal(ctrlPeople[0].line, CONTROLLER_LINE);
  assert.equal(ctrlPeople[0].post, CONTROLLER_POST);
  assert.equal(formatPersonAssignment(ctrlPeople[0], c1, 'en'), 'Controller · Line 401/402');

  lotPeople.forEach((p) => assert.equal(isNightEligiblePerson(p), false));
  ctrlPeople.forEach((p) => assert.equal(isNightEligiblePerson(p), false));

  // Even if someone forces their IDs into nd.order, lineQueue excludes them
  c1.nd.order.push(lotPeople[0].id, ctrlPeople[0].id);
  const q401 = lineQueue(c1, 401);
  const q402 = lineQueue(c1, 402);
  assert.equal(q401.includes(lotPeople[0].id), false);
  assert.equal(q401.includes(ctrlPeople[0].id), false);
  assert.equal(q402.includes(ctrlPeople[0].id), false);

  // getOwedMakeupList also excludes Lot Pass & Controller
  c1.nd.log.push({
    id: 'lot_miss',
    d: '2026-11-30',
    ln: 401,
    p: 'mwppj09kshh',
    o: lotPeople[0].id,
    w: 'leave',
    n: '',
  });
  const owedIds = getOwedMakeupList(c1).map((x) => x.p.id);
  assert.equal(owedIds.includes(lotPeople[0].id), false);

  // autoAllocatePosts preserves Controller line: -1, post: 'ctrl'
  const afterAlloc = autoAllocatePosts(c1);
  const ctrlAfter = afterAlloc.people.find((p) => p.id === ctrlPeople[0].id)!;
  assert.equal(ctrlAfter.line, CONTROLLER_LINE);
  assert.equal(ctrlAfter.post, CONTROLLER_POST);
});

test('verifyQualityStaffAccess authenticates ID card + designation + floor and rejects mismatches with Invalid insert', () => {
  const d = normalizeData(INITIAL_DATA);
  const desigs = collectDesignations(d);
  assert.ok(desigs.includes('Quality Inspector - Finishing'));
  assert.ok(desigs.includes('Senior Quality Inspector - Finishing'));
  assert.equal(desigs.includes('Quality Inspector'), false);
  assert.equal(desigs.includes('Senior Quality Inspector'), false);
  assert.ok(desigs.some((x) => x.toLowerCase().includes('controller')));

  // Exact match for Quality Inspector - Finishing on Floor 4
  const okQi = verifyQualityStaffAccess(d, '270806', 'Quality Inspector - Finishing', 4);
  assert.equal(okQi.ok, true);
  if (okQi.ok) {
    assert.equal(okQi.grant.floor, 4);
    assert.equal(okQi.grant.sectionId, 'fin');
    assert.equal(okQi.grant.teamKey, 'c1');
  }

  // Exact match for Controller added as person on Floor 4
  const okCtrl = verifyQualityStaffAccess(d, '137880', 'Chief quality controller', 4);
  assert.equal(okCtrl.ok, true);

  // Wrong card, wrong designation, or wrong floor -> Invalid insert
  assert.deepEqual(verifyQualityStaffAccess(d, '999999', 'Quality Inspector - Finishing', 4), {
    ok: false,
    error: 'Invalid insert',
  });
  assert.deepEqual(verifyQualityStaffAccess(d, '270806', 'Assistant Quality Manager', 4), {
    ok: false,
    error: 'Invalid insert',
  });
  assert.deepEqual(verifyQualityStaffAccess(d, '270806', 'Quality Inspector - Finishing', 5), {
    ok: false,
    error: 'Invalid insert',
  });
});

test('daily 2-MCQ quiz shuffles periodically across dates, picks per user, and vanishes after inactivity', () => {
  const custom = [
    {
      id: 'cq_1',
      cat: 'quality' as const,
      qEn: 'Custom Q?',
      optsEn: ['A', 'B', 'C', 'D'] as [string, string, string, string],
      ans: 2,
    },
  ];

  const userADay1 = getDailyQuizQuestions(BUILTIN_QUIZ_BANK, custom, '2026-11-30', '270806|4');
  const userBDay1 = getDailyQuizQuestions(BUILTIN_QUIZ_BANK, custom, '2026-11-30', '270812|4');
  const userADay2 = getDailyQuizQuestions(BUILTIN_QUIZ_BANK, custom, '2026-12-01', '270806|4');

  assert.equal(userADay1.length, 2);
  assert.equal(userBDay1.length, 2);
  // Deterministic for same user & date
  assert.deepEqual(
    userADay1.map((q) => q.id),
    getDailyQuizQuestions(BUILTIN_QUIZ_BANK, custom, '2026-11-30', '270806|4').map((q) => q.id),
  );
  // Different across users or days
  assert.notEqual(
    userADay1.map((q) => q.id).join(','),
    userADay2.map((q) => q.id).join(','),
  );

  // Prompt appears once a day until dismissed, answered, or vanished
  const s0 = blankDailyQuizState('2026-11-30');
  assert.equal(shouldShowDailyQuizPrompt(s0, userADay1, '2026-11-30', 1000), true);
  assert.equal(
    shouldShowDailyQuizPrompt({ ...s0, promptDismissed: true }, userADay1, '2026-11-30', 1000),
    false,
  );
  // Vanish check after QUIZ_INACTIVITY_VANISH_MS
  const doneState = {
    ...s0,
    answered: { [userADay1[0].id]: userADay1[0].ans, [userADay1[1].id]: userADay1[1].ans },
    completedAt: 100_000,
  };
  assert.equal(hasQuizVanished(doneState, 100_000 + QUIZ_INACTIVITY_VANISH_MS - 1), false);
  assert.equal(hasQuizVanished(doneState, 100_000 + QUIZ_INACTIVITY_VANISH_MS), true);
});

test('normalizeData preserves mobile 2, multiple factories under group, and custom quiz bank', () => {
  const base = normalizeData(INITIAL_DATA);
  base.brand.factories = ['Factory Alpha', 'Factory Beta'];
  base.brand.activeFactory = 'Factory Beta';
  base.sections[0].factory = 'Factory Beta';
  base.sections[0].teams.c1.people[0].m2 = '01800000000';
  base.quizCustom = [
    {
      id: 'cq_test',
      cat: 'tape',
      qEn: 'Test?',
      optsEn: ['1', '2', '3', '4'],
      ans: 0,
    },
  ];
  const re = normalizeData(JSON.parse(JSON.stringify(base)));
  assert.deepEqual(re.brand.factories, ['Factory Alpha', 'Factory Beta']);
  assert.equal(re.brand.activeFactory, 'Factory Beta');
  assert.equal(re.sections[0].factory, 'Factory Beta');
  assert.equal(re.sections[0].teams.c1.people[0].m2, '01800000000');
  assert.equal(re.quizCustom?.length, 1);
});

test('designation short forms expand to full forms, auto-collect custom designations, and enforce 5-min gate lock timeout', () => {
  assert.equal(expandDesignation('QIF'), 'Quality Inspector - Finishing');
  assert.equal(expandDesignation('sqif'), 'Senior Quality Inspector - Finishing');
  assert.equal(expandDesignation('Quality Inspector'), 'Quality Inspector - Finishing');
  assert.equal(expandDesignation('Senior Quality Inspector'), 'Senior Quality Inspector - Finishing');
  assert.equal(expandDesignation('AQM'), 'Assistant Quality Manager');

  const rawWithLegacyAndCustom = structuredClone(INITIAL_DATA);
  rawWithLegacyAndCustom.sections[0].teams.c1.people[0].ds = 'SQIF';
  rawWithLegacyAndCustom.sections[0].teams.c1.people.push({
    ...rawWithLegacyAndCustom.sections[0].teams.c1.people[0],
    id: 'custom_auditor',
    n: 'New Auditor',
    c: '55443',
    ds: 'Final Garment Auditor',
  });

  const normalized = normalizeData(rawWithLegacyAndCustom);
  assert.equal(
    normalized.sections[0].teams.c1.people[0].ds,
    'Senior Quality Inspector - Finishing',
  );

  const collected = collectDesignations(normalized);
  assert.ok(!collected.includes('QIF'));
  assert.ok(!collected.includes('SQIF'));
  assert.ok(!collected.includes('AQM'));
  assert.ok(!collected.includes('Quality Inspector'));
  assert.ok(!collected.includes('Senior Quality Inspector'));
  assert.ok(collected.includes('Quality Inspector - Finishing'));
  assert.ok(collected.includes('Senior Quality Inspector - Finishing'));
  assert.ok(collected.includes('Assistant Quality Manager'));
  assert.ok(collected.includes('Final Garment Auditor'));

  // Newly added custom designation authenticates directly
  const customAccess = verifyQualityStaffAccess(normalized, '55443', 'Final Garment Auditor', 4);
  assert.equal(customAccess.ok, true);

  // Screen lock timeout is 5 minutes (300,000 ms)
  assert.equal(GATE_INACTIVITY_LOCK_MS, 5 * 60 * 1000);
});

test('dateToStr formats YYYY-MM-DD deterministically and planNightDuty preserves recorded entries regardless of rotation shift', () => {
  assert.equal(dateToStr(new Date(2026, 0, 5)), '2026-01-05');
  assert.equal(dateToStr(new Date(2026, 10, 30)), '2026-11-30');
  assert.equal(dateToStr(new Date('invalid')), '');

  // Leave across month boundary: Nov 29 - Dec 2 = 4 days (2 in Nov, 2 in Dec)
  const baseTeam = normalizeData(INITIAL_DATA).sections[0].teams.c1;
  const added = applyLeaveEntry(baseTeam, 'q96529', 'cl', '2026-11-29', '2026-12-02');
  assert.ok(added);
  assert.equal(added.log[0].d, 4);
  const stats = computeMonthlyLeaveStats(added.log, 2026, 'q96529');
  assert.equal(stats[10].cl, 2);
  assert.equal(stats[11].cl, 2);

  // Recorded night log entry on 2026-11-30 remains editable in planNightDuty even if log is present
  const recTeam = structuredClone(baseTeam);
  recTeam.nd.log.push({
    id: 'rec_nov30',
    d: '2026-11-30',
    ln: 401,
    p: 'mwqopc84joy',
    o: '',
    w: '',
    n: 'Initial record',
  });
  const planned = planNightDuty(recTeam, recTeam.nd.log, '2026-11-30');
  assert.equal(planned[401].rec, 'rec_nov30');
  assert.equal(planned[401].p, 'mwqopc84joy');
  assert.equal(planned[401].n, 'Initial record');
});

test('APP_VERSION stays synced with package.json and public/version.json across major updates', async () => {
  const fs = await import('node:fs');
  const path = await import('node:path');
  const { APP_VERSION } = await import('../data/initialData');
  const pkg = JSON.parse(fs.readFileSync(path.resolve(process.cwd(), 'package.json'), 'utf8')) as {
    version: string;
  };
  const remoteManifest = JSON.parse(
    fs.readFileSync(path.resolve(process.cwd(), 'public/version.json'), 'utf8'),
  ) as { version: string };

  assert.equal(APP_VERSION, pkg.version);
  assert.equal(remoteManifest.version, pkg.version);
  assert.equal(compareVersions('2.0.0', APP_VERSION), true);
  assert.deepEqual(
    decideVersionUpdate({
      remoteVersion: '2.0.0',
      currentVersion: APP_VERSION,
      tab: 'dash',
      role: '',
      lastGuardValue: null,
      nowMs: 1_700_000_000_000,
    }),
    { kind: 'auto-reload', version: '2.0.0', reloadToken: '2.0.0@1700000000000' },
  );
});

test('explicitly cancelled night duty (No night duty) clears assignee without blocking next night or creating make-up debt', () => {
  const baseTeam = normalizeData(INITIAL_DATA).sections[0].teams.c1;
  const team = structuredClone(baseTeam);
  team.nd.log = [
    { id: 'off_401', d: '2026-12-01', ln: 401, p: '', o: '', w: 'off', n: 'No night scheduled' },
    { id: 'off_402', d: '2026-12-01', ln: 402, p: '', o: '', w: 'off', n: 'No night scheduled' },
  ];

  const dec1 = planNightDuty(team, team.nd.log, '2026-12-01');
  assert.equal(dec1[401].rec, 'off_401');
  assert.equal(dec1[401].p, '');
  assert.equal(dec1[401].w, 'off');
  assert.equal(dec1[402].rec, 'off_402');
  assert.equal(dec1[402].p, '');

  // Nobody owes a make-up turn because the night was cancelled
  assert.equal(getOwedMakeupList(team).length, 0);

  // Next night (2026-12-02) still picks normally without rest-day block
  const dec2 = planNightDuty(team, team.nd.log, '2026-12-02');
  assert.ok(dec2[401].p.length > 0);
});

test('getThreeDayNightStatuses returns exact Yesterday, Today, Tomorrow night statuses cleanly', () => {
  const sc = structuredClone(normalizeData(INITIAL_DATA).sections[0]);
  sc.teams.c1.nd.log = [
    { id: 'y1', d: '2026-11-30', ln: 401, p: 'mwppj09kshh', o: '', w: '', n: '' },
    { id: 'y2', d: '2026-11-30', ln: 402, p: 'q295722', o: '', w: '', n: '' },
    { id: 't1', d: '2026-12-01', ln: 401, p: '', o: '', w: 'off', n: '' },
    { id: 't2', d: '2026-12-01', ln: 402, p: '', o: '', w: 'off', n: '' },
  ];

  const [yesterday, today, tomorrow] = getThreeDayNightStatuses(sc, '2026-12-01');
  assert.equal(yesterday.d, '2026-11-30');
  assert.equal(yesterday.status, 'recorded');
  assert.equal(today.d, '2026-12-01');
  assert.equal(today.status, 'off');
  assert.equal(tomorrow.d, '2026-12-02');
  assert.equal(tomorrow.status, 'planned');
  assert.ok(tomorrow.combined?.c1.p);
});

test('combined night duty selects 1 from controller 1 (401/402) and 1 from controller 2 (403/404) with fair rotation and rest gaps', () => {
  const sc = structuredClone(normalizeData(INITIAL_DATA).sections[0]);
  const c1 = sc.teams.c1;
  const c2 = sc.teams.c2;

  // Put people from BOTH lines of c1 (401 + 402) into c1 serial, plus exclude Lot/Controller
  const p401a = c1.people.find((p) => p.line === 401 && isNightEligiblePerson(p))!;
  const p402a = c1.people.find((p) => p.line === 402 && isNightEligiblePerson(p))!;
  const p401b = c1.people.find((p) => p.line === 401 && isNightEligiblePerson(p) && p.id !== p401a.id)!;
  const lotP = c1.people.find((p) => p.post === 'lot')!;
  const ctrlP = c1.people.find((p) => isControllerPerson(p))!;
  c1.nd.order = [p401a.id, p402a.id, p401b.id, lotP.id, ctrlP.id];
  c1.nd.log = [];
  c1.log = [];

  // Put people from BOTH lines of c2 (403 + 404) into c2 serial
  const p403a = c2.people.find((p) => p.line === 403 && isNightEligiblePerson(p))!;
  const p404a = c2.people.find((p) => p.line === 404 && isNightEligiblePerson(p))!;
  const p403b = c2.people.find((p) => p.line === 403 && isNightEligiblePerson(p) && p.id !== p403a.id)!;
  c2.nd.order = [p403a.id, p404a.id, p403b.id];
  c2.nd.log = [];
  c2.log = [];

  // teamNightQueue combines both lines of each controller and excludes Lot/Controller
  assert.deepEqual(teamNightQueue(c1), [p401a.id, p402a.id, p401b.id]);
  assert.deepEqual(teamNightQueue(c2), [p403a.id, p404a.id, p403b.id]);

  // Sequence of 3 consecutive nights picks 1 from c1 (401/402) + 1 from c2 (403/404) every night
  const seq = generateCombinedNightSequence(sc, '2026-12-10', 3);
  assert.equal(seq.length, 3);
  assert.equal(seq[0].slots.c1.p, p401a.id);
  assert.equal(seq[0].slots.c1.ln, 401);
  assert.equal(seq[0].slots.c2.p, p403a.id);
  assert.equal(seq[0].slots.c2.ln, 403);

  assert.equal(seq[1].slots.c1.p, p402a.id);
  assert.equal(seq[1].slots.c1.ln, 402);
  assert.equal(seq[1].slots.c2.p, p404a.id);
  assert.equal(seq[1].slots.c2.ln, 404);

  assert.equal(seq[2].slots.c1.p, p401b.id);
  assert.equal(seq[2].slots.c2.p, p403b.id);

  // Leave on p401a skips him and records owed make-up nominee
  c1.log.push({ id: 'lv1', pid: p401a.id, t: 'cl', f: '2026-12-10', to: '2026-12-10', d: 1 });
  const withLeave = planCombinedNightDuty(sc, { c1: c1.nd.log, c2: c2.nd.log }, '2026-12-10');
  assert.equal(withLeave.c1.p, p402a.id);
  assert.equal(withLeave.c1.o, p401a.id);
  assert.equal(withLeave.c1.w, 'leave');
  assert.equal(withLeave.c2.p, p403a.id);

  // Recording only c1 keeps day status as 'planned'; recording both marks 'recorded'
  c1.nd.log.push({ id: 'r1', d: '2026-12-10', ln: 402, p: p402a.id, o: '', w: '', n: '' });
  assert.equal(getThreeDayNightStatuses(sc, '2026-12-10')[1].status, 'planned');
  c2.nd.log.push({ id: 'r2', d: '2026-12-10', ln: 403, p: p403a.id, o: '', w: '', n: '' });
  assert.equal(getThreeDayNightStatuses(sc, '2026-12-10')[1].status, 'recorded');
  assert.equal(detectLegacySingleTeamNight({ c1: c1.nd.log, c2: c2.nd.log }, '2026-12-10'), null);

  // Legacy single-team date (2 records on c1, 0 on c2) is still detected cleanly
  c1.nd.log.push(
    { id: 'leg1', d: '2026-12-09', ln: 401, p: p401a.id, o: '', w: '', n: '' },
    { id: 'leg2', d: '2026-12-09', ln: 402, p: p402a.id, o: '', w: '', n: '' },
  );
  assert.equal(detectLegacySingleTeamNight({ c1: c1.nd.log, c2: c2.nd.log }, '2026-12-09'), 'c1');
  const legacyCheck = getThreeDayNightStatuses(sc, '2026-12-10')[0];
  assert.equal(legacyCheck.legacyTeam, 'c1');
  assert.equal(legacyCheck.status, 'recorded');

  // Both-cancelled night marks 'off'
  c1.nd.log.push({ id: 'off1', d: '2026-12-11', ln: 0, p: '', o: '', w: 'off', n: '' });
  c2.nd.log.push({ id: 'off2', d: '2026-12-11', ln: 0, p: '', o: '', w: 'off', n: '' });
  assert.equal(getThreeDayNightStatuses(sc, '2026-12-10')[2].status, 'off');

  // EN/BN purity check on new night rule translation keys
  const bnRegex = /[\u0980-\u09FF]/;
  const latinRegex = /[A-Za-z]/;
  for (const k of ['nightHint', 'sameBoth', 'nightRuleSummary', 'bothControllers', 'partnerSlotNote', 'noSerialYet', 'linesPoolLabel'] as const) {
    assert.equal(bnRegex.test(T.en[k]), false, `Bengali leaked into T.en.${k}`);
    assert.equal(bnRegex.test(T.bn[k]), true, `T.bn.${k} missing Bangla`);
    assert.equal(latinRegex.test(T.bn[k]), false, `Latin leaked into T.bn.${k}`);
  }
});

test('jsPbkdf2Sha256Hex used inside Code.gs matches Node crypto.pbkdf2Sync bit-for-bit', () => {
  const saltHex = '00112233445566778899aabbccddeeff';
  const expected = crypto.pbkdf2Sync('8520', Buffer.from(saltHex, 'hex'), 2048, 32, 'sha256').toString('hex');
  const actual = jsPbkdf2Sha256Hex('8520', saltHex, 2048, 32);
  assert.equal(actual, expected);
});

test('parseJsonApiResponse extracts HTML <title> when static/proxy page is returned instead of JSON', async () => {
  const htmlRes = new Response(
    '<!DOCTYPE html><html><head><title>Sign in - Google Accounts</title></head><body>Hi</body></html>',
    { status: 200, headers: { 'Content-Type': 'text/html; charset=utf-8' } },
  );
  const parsed = await parseJsonApiResponse<{ ok?: boolean }>(htmlRes);
  assert.equal(parsed.isHtml, true);
  assert.equal(parsed.htmlTitle, 'Sign in - Google Accounts');
  assert.equal(parsed.data, null);
});

test('probeGasOtpStatus strictly detects explicit gasOtpReady=true and ignores normal app state JSON', async () => {
  const origFetch = globalThis.fetch;
  try {
    resetGasOtpStatusCache();
    globalThis.fetch = (async () =>
      new Response(JSON.stringify({ brand: { n1: 'STANDARD' }, sections: [] }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      })) as typeof fetch;
    const legacy = await probeGasOtpStatus('https://example.invalid/exec', true);
    assert.deepEqual(legacy, { gasOtpReady: false, hasAdminEmailFallback: false });

    globalThis.fetch = (async () =>
      new Response(JSON.stringify({ ok: true, gasOtpReady: true, hasAdminEmailFallback: true }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      })) as typeof fetch;
    const upgraded = await probeGasOtpStatus('https://example.invalid/exec', true);
    assert.deepEqual(upgraded, { gasOtpReady: true, hasAdminEmailFallback: true });
  } finally {
    resetGasOtpStatusCache();
    globalThis.fetch = origFetch;
  }
});

test('requestOtpViaApi never POSTs to unmodified GAS URL and transparently uses GAS OTP when upgraded', async () => {
  const origFetch = globalThis.fetch;
  try {
    resetGasOtpStatusCache();
    const calls: Array<{ url: string; method: string; body?: string }> = [];

    // Case 1: Express returns HTML 200 and GAS is NOT upgraded -> zero POST calls to GAS URL
    globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      const method = init?.method || 'GET';
      calls.push({ url, method, body: typeof init?.body === 'string' ? init.body : undefined });
      if (url.includes('api/auth/otp/request')) {
        return new Response('<html><title>QualityHub</title></html>', {
          status: 200,
          headers: { 'Content-Type': 'text/html' },
        });
      }
      return new Response(JSON.stringify({ sections: [{ id: 'fin' }] }), { status: 200 });
    }) as typeof fetch;

    const r1 = await requestOtpViaApi('c1', 'fin', 4, '', 'https://gas.example/exec');
    assert.equal(r1.ok, false);
    assert.equal(r1.apiUnavailable, true);
    assert.equal(r1.needsGasUpgrade, true);
    assert.equal(
      calls.some((c) => c.url.includes('gas.example') && c.method === 'POST'),
      false,
    );

    // Case 2: Express returns HTML 200 and GAS IS upgraded -> succeeds via GAS
    calls.length = 0;
    globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      const method = init?.method || 'GET';
      calls.push({ url, method, body: typeof init?.body === 'string' ? init.body : undefined });
      if (url.includes('api/auth/otp/request')) {
        return new Response('<html><title>Sign in - Google Accounts</title></html>', {
          status: 200,
          headers: { 'Content-Type': 'text/html' },
        });
      }
      if (url.includes('action=otpStatus')) {
        return new Response(JSON.stringify({ ok: true, gasOtpReady: true, hasAdminEmailFallback: true }), {
          status: 200,
        });
      }
      return new Response(JSON.stringify({ ok: true, cooldownSec: 60 }), { status: 200 });
    }) as typeof fetch;

    const r2 = await requestOtpViaApi('c1', 'fin', 4, '', 'https://gas.example/exec');
    assert.equal(r2.ok, true);
    assert.equal(r2.viaGas, true);
    assert.equal(r2.cooldownSec, 60);
    assert.equal(
      calls.some((c) => c.url.includes('gas.example') && c.method === 'POST'),
      true,
    );
  } finally {
    resetGasOtpStatusCache();
    globalThis.fetch = origFetch;
  }
});

test('resolveListenOptions prioritizes --port and --host CLI arguments over inherited PORT env var', () => {
  assert.deepEqual(
    resolveListenOptions(['--port', '3000', '--host', '0.0.0.0'], { PORT: '8080' }),
    { port: 3000, host: '0.0.0.0' },
  );
  assert.deepEqual(
    resolveListenOptions(['--port=3099', '--host=127.0.0.1'], { PORT: '8080' }),
    { port: 3099, host: '127.0.0.1' },
  );
  assert.deepEqual(resolveListenOptions([], { PORT: '4000' }), { port: 4000, host: '0.0.0.0' });
  assert.deepEqual(resolveListenOptions([], {}), { port: 3000, host: '0.0.0.0' });
});

test('BUILTIN_QUIZ_BANK contains all 94 QRTP-2026 Measurement + 116 Quality Control bilingual MCQs', () => {
  assert.equal(BUILTIN_QUIZ_BANK.length, 210);
  const tapeQs = BUILTIN_QUIZ_BANK.filter((q) => q.cat === 'tape');
  const qualQs = BUILTIN_QUIZ_BANK.filter((q) => q.cat === 'quality');
  assert.equal(tapeQs.length, 94);
  assert.equal(qualQs.length, 116);

  // Confirm all legacy tp1..tp16 and old mq95..mq120 questions were removed
  assert.equal(tapeQs.some((q) => q.id.startsWith('tp')), false);
  assert.equal(tapeQs.some((q) => Number(q.id.replace('mq', '')) > 94), false);

  // Confirm exact 1:1 parity with attached QRTP-2026 measurement sheet
  const sheetPath = path.resolve(
    process.cwd(),
    'public/assets/aistudio/measurement_sheet_exact_bidirectional_mcq_ca31e990.json',
  );
  const sheet = JSON.parse(fs.readFileSync(sheetPath, 'utf8')) as {
    totalQuestions: number;
    questions: Array<{
      id: number;
      section: { en: string; bn: string };
      question: { en: string; bn: string };
      options: {
        en: Record<'A' | 'B' | 'C' | 'D', string>;
        bn: Record<'A' | 'B' | 'C' | 'D', string>;
      };
      correctAnswer: 'A' | 'B' | 'C' | 'D';
    }>;
  };
  assert.equal(sheet.questions.length, 94);
  const letters: Array<'A' | 'B' | 'C' | 'D'> = ['A', 'B', 'C', 'D'];
  tapeQs.forEach((q, idx) => {
    const src = sheet.questions[idx];
    assert.equal(q.id, `mq${src.id}`);
    assert.equal(q.qEn, src.question.en);
    assert.equal(q.qBn, src.question.bn);
    assert.deepEqual(q.optsEn, [src.options.en.A, src.options.en.B, src.options.en.C, src.options.en.D]);
    assert.deepEqual(q.optsBn, [src.options.bn.A, src.options.bn.B, src.options.bn.C, src.options.bn.D]);
    assert.equal(q.ans, letters.indexOf(src.correctAnswer));
  });

  const bnRegex = /[\u0980-\u09FF]/;
  const latinRegex = /[A-Za-z]/;
  const ids = new Set<string>();
  for (const q of BUILTIN_QUIZ_BANK) {
    assert.ok(!ids.has(q.id), `Duplicate id ${q.id}`);
    ids.add(q.id);
    assert.ok(q.qEn.trim().length > 0);
    assert.equal(bnRegex.test(q.qEn), false, `Bengali char leaked into qEn of ${q.id}`);
    assert.ok(q.qBn && q.qBn.trim().length > 0, `Missing qBn on ${q.id}`);
    assert.equal(q.optsEn.length, 4);
    assert.equal(q.optsBn?.length, 4);
    for (let i = 0; i < 4; i += 1) {
      assert.equal(bnRegex.test(q.optsEn[i]), false, `Bengali char leaked into optsEn[${i}] of ${q.id}`);
    }
    if (q.expEn) assert.equal(bnRegex.test(q.expEn), false, `Bengali char leaked into expEn of ${q.id}`);
    // Quality Control questions preserve strict pure-BN separation without Latin leakage
    if (q.cat === 'quality') {
      assert.ok(bnRegex.test(q.qBn!), `Missing Bangla qBn on ${q.id}`);
      assert.equal(latinRegex.test(q.qBn!), false, `Latin char leaked into qBn of ${q.id}`);
      for (let i = 0; i < 4; i += 1) {
        assert.equal(latinRegex.test(q.optsBn![i]), false, `Latin char leaked into optsBn[${i}] of ${q.id}`);
      }
      if (q.expBn) assert.equal(latinRegex.test(q.expBn), false, `Latin char leaked into expBn of ${q.id}`);
    }
    assert.ok(q.ans >= 0 && q.ans <= 3);
  }

  // Daily 2-MCQ picks 1 tape + 1 quality offline and shuffles options while preserving EN/BN pairing
  const daily = getDailyQuizQuestions(BUILTIN_QUIZ_BANK, [], '2026-12-02', '270806|4');
  assert.equal(daily.length, 2);
  assert.equal(daily.some((q) => q.cat === 'tape'), true);
  assert.equal(daily.some((q) => q.cat === 'quality'), true);

  const sample = BUILTIN_QUIZ_BANK.find((q) => q.id === 'gq15')!;
  const origEn = sample.optsEn[sample.ans];
  const origBn = sample.optsBn![sample.ans];
  const shuffled = shuffleQuestionOptions(sample, 'test-seed-123');
  assert.equal(shuffled.optsEn[shuffled.ans], origEn);
  assert.equal(shuffled.optsBn?.[shuffled.ans], origBn);

  // Translation purity checks for EN & BN quiz & gate UI
  for (const [k, v] of Object.entries(T.en)) {
    assert.equal(bnRegex.test(v), false, `Bengali char leaked into T.en.${k}`);
  }
  const bnQuizKeys = [
    'quizTitle',
    'quizBtnTitle',
    'quizBtnSub',
    'quizDone',
    'quizReady',
    'quizVanished',
    'quizGreeting',
    'quizYes',
    'quizNo',
    'quizPass',
    'quizWrong',
    'quizRightAns',
    'quizQPrefix',
    'quizTapeTag',
    'quizQualTag',
    'gateInvalid',
  ] as const;
  for (const k of bnQuizKeys) {
    assert.equal(bnRegex.test(T.bn[k]), true, `T.bn.${k} missing Bangla`);
    assert.equal(latinRegex.test(T.bn[k]), false, `Latin char leaked into T.bn.${k}`);
  }
});

test('clockAtmosphere resolves dawn/day/dusk/night offline and formats bilingual Bangladesh weather', () => {
  assert.equal(resolveSkyPhase(new Date(2026, 11, 2, 5, 30)), 'dawn');
  assert.equal(resolveSkyPhase(new Date(2026, 11, 2, 11, 15)), 'day');
  assert.equal(resolveSkyPhase(new Date(2026, 11, 2, 17, 20)), 'dusk');
  assert.equal(resolveSkyPhase(new Date(2026, 11, 2, 22, 0)), 'night');
  assert.equal(resolveSkyPhase(new Date(2026, 11, 2, 3, 45)), 'night');

  assert.equal(mapWmoToWeatherKind(0), 'clear');
  assert.equal(mapWmoToWeatherKind(2), 'partly-cloudy');
  assert.equal(mapWmoToWeatherKind(3), 'cloudy');
  assert.equal(mapWmoToWeatherKind(45), 'fog');
  assert.equal(mapWmoToWeatherKind(61), 'rain');
  assert.equal(mapWmoToWeatherKind(95), 'storm');

  const noon = new Date(2026, 11, 2, 12, 30);
  const midnight = new Date(2026, 11, 2, 23, 30);
  const nowMs = noon.getTime();

  // Offline without fresh weather falls back cleanly to clock sky
  const offlineDayEn = buildClockAtmosphereDisplay(noon, null, false, 'en', nowMs);
  assert.equal(offlineDayEn.skyPhase, 'day');
  assert.equal(offlineDayEn.isRaining, false);
  assert.equal(offlineDayEn.primaryText, 'Sunny Day');
  assert.equal(offlineDayEn.locationText, 'Bangladesh · Offline');

  const offlineNightBn = buildClockAtmosphereDisplay(midnight, null, false, 'bn', nowMs);
  assert.equal(offlineNightBn.skyPhase, 'night');
  assert.equal(offlineNightBn.primaryText, 'পরিষ্কার রাত');
  assert.equal(offlineNightBn.locationText, 'বাংলাদেশ · অফলাইন');

  // Online rainy day triggers rain atmosphere and renders bilingual temperature + condition
  const rainyWx = { tempC: 26, code: 63, kind: 'rain' as const, fetchedAt: nowMs - 60_000 };
  const onlineRainEn = buildClockAtmosphereDisplay(noon, rainyWx, true, 'en', nowMs);
  assert.equal(onlineRainEn.isRaining, true);
  assert.equal(onlineRainEn.primaryText, '26°C · Rainy');
  assert.equal(onlineRainEn.locationText, 'Bangladesh');

  const onlineRainBn = buildClockAtmosphereDisplay(noon, rainyWx, true, 'bn', nowMs);
  assert.equal(onlineRainBn.isRaining, true);
  assert.equal(onlineRainBn.primaryText, '২৬°সে · বৃষ্টি');
  assert.equal(onlineRainBn.locationText, 'বাংলাদেশ');

  // Stale cache is ignored so outdated weather never masks clock sky
  const staleWx = { tempC: 26, code: 63, kind: 'rain' as const, fetchedAt: nowMs - WEATHER_FRESH_MS - 1000 };
  const staleRes = buildClockAtmosphereDisplay(noon, staleWx, false, 'en', nowMs);
  assert.equal(staleRes.isRaining, false);

  // Clock period & weather translation purity
  assert.equal(formatClockPeriod(9, 'en'), 'am');
  assert.equal(formatClockPeriod(15, 'en'), 'pm');
  assert.equal(formatClockPeriod(9, 'bn'), 'পূর্বাহ্ণ');
  assert.equal(formatClockPeriod(15, 'bn'), 'অপরাহ্ণ');

  const bnRegex = /[\u0980-\u09FF]/;
  const latinRegex = /[A-Za-z]/;
  const wxKeys = [
    'bdCountry',
    'wxClearDay',
    'wxClearNight',
    'wxDawn',
    'wxDusk',
    'wxPartlyCloudy',
    'wxCloudy',
    'wxFog',
    'wxRain',
    'wxStorm',
    'wxOffline',
    'amLabel',
    'pmLabel',
  ] as const;
  for (const k of wxKeys) {
    assert.equal(bnRegex.test(T.bn[k]), true, `T.bn.${k} missing Bangla`);
    assert.equal(latinRegex.test(T.bn[k]), false, `Latin char leaked into T.bn.${k}`);
  }

  // Clock scene effect states: sunny shine + birds, evening birds to nest, rain/thunder, and night-only boat lantern
  const sunnyFx = resolveClockSceneEffects(offlineDayEn);
  assert.deepEqual(sunnyFx, {
    sunShining: true,
    dayBirds: true,
    eveningNestBirds: false,
    rainDrops: false,
    thunderBehind: false,
    lanternFlicker: false,
  });

  const dawnDate = new Date(2026, 11, 2, 5, 30);
  const dawnWx = buildClockAtmosphereDisplay(dawnDate, null, false, 'en', dawnDate.getTime());
  assert.equal(resolveClockSceneEffects(dawnWx).lanternFlicker, false);

  const duskDate = new Date(2026, 11, 2, 17, 25);
  const duskWx = buildClockAtmosphereDisplay(duskDate, null, false, 'en', duskDate.getTime());
  assert.deepEqual(resolveClockSceneEffects(duskWx), {
    sunShining: false,
    dayBirds: false,
    eveningNestBirds: true,
    rainDrops: false,
    thunderBehind: false,
    lanternFlicker: false,
  });

  const rainFx = resolveClockSceneEffects(onlineRainEn);
  assert.deepEqual(rainFx, {
    sunShining: false,
    dayBirds: false,
    eveningNestBirds: false,
    rainDrops: true,
    thunderBehind: true,
    lanternFlicker: false,
  });

  const rainyNight = buildClockAtmosphereDisplay(midnight, rainyWx, true, 'en', nowMs);
  assert.equal(resolveClockSceneEffects(rainyNight).lanternFlicker, true);

  const nightFx = resolveClockSceneEffects(offlineNightBn);
  assert.deepEqual(nightFx, {
    sunShining: false,
    dayBirds: false,
    eveningNestBirds: false,
    rainDrops: false,
    thunderBehind: false,
    lanternFlicker: true,
  });
});

test('PWA install translations and brand icon/package files stay clean and complete', async () => {
  const fs = await import('node:fs');
  const path = await import('node:path');
  const bnRegex = /[\u0980-\u09FF]/;
  const latinRegex = /[A-Za-z]/;

  assert.equal(bnRegex.test(T.bn.impBad), true);
  assert.equal(latinRegex.test(T.bn.impBad), false);

  const pwaKeys = ['installApp', 'installTitle', 'installIosDesc', 'installDesktopDesc', 'installGotIt'] as const;
  for (const k of pwaKeys) {
    assert.ok(T.en[k].trim().length > 0);
    assert.equal(bnRegex.test(T.en[k]), false);
    assert.equal(bnRegex.test(T.bn[k]), true);
  }

  const pkg = JSON.parse(fs.readFileSync(path.resolve(process.cwd(), 'package.json'), 'utf8')) as {
    name: string;
  };
  assert.equal(pkg.name, 'qualityhub');

  const meta = JSON.parse(fs.readFileSync(path.resolve(process.cwd(), 'metadata.json'), 'utf8')) as {
    name: string;
  };
  assert.equal(meta.name, 'QualityHub');

  for (const iconFile of [
    'public/icon.svg',
    'public/pwa-192x192.png',
    'public/pwa-512x512.png',
    'public/pwa-maskable-512x512.png',
    'public/apple-touch-icon.png',
    'src/assets/app-logo.png',
  ]) {
    const stat = fs.statSync(path.resolve(process.cwd(), iconFile));
    assert.ok(stat.size > 500, `Expected non-empty PWA icon: ${iconFile}`);
  }
  const iconSvg = fs.readFileSync(path.resolve(process.cwd(), 'public/icon.svg'), 'utf8');
  assert.equal(iconSvg.includes('M50 8L86 29'), false, 'Legacy hexagon logo must be removed from public/icon.svg');
  const brandTsx = fs.readFileSync(path.resolve(process.cwd(), 'src/components/BrandCard.tsx'), 'utf8');
  assert.equal(brandTsx.includes('M50 8L86 29'), false, 'Legacy hexagon logo must be removed from BrandCard.tsx');
});

test('pure-JS SHA-256/PBKDF2 fallback matches Node crypto bit-for-bit for standalone file:// usage', async () => {
  const nodeCrypto = await import('node:crypto');
  const sampleInput = 'QualityHub:StandardStitchesLtd:2026';
  const expectedSha = nodeCrypto.createHash('sha256').update(sampleInput, 'utf8').digest('hex');
  const actualSha = Buffer.from(sha256BytesPure(new TextEncoder().encode(sampleInput))).toString('hex');
  assert.equal(actualSha, expectedSha);

  const salt = Uint8Array.from([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16]);
  const expectedPbkdf2 = nodeCrypto.pbkdf2Sync('Admin#1234', salt, 1000, 32, 'sha256').toString('hex');
  const actualPbkdf2 = Buffer.from(pbkdf2Sha256Pure('Admin#1234', salt, 1000, 32)).toString('hex');
  assert.equal(actualPbkdf2, expectedPbkdf2);

  const fs = await import('node:fs');
  const path = await import('node:path');
  const standalonePath = path.resolve(process.cwd(), 'dist-standalone/index.html');
  assert.equal(fs.existsSync(standalonePath), true, 'Expected dist-standalone/index.html to exist');
  const html = fs.readFileSync(standalonePath, 'utf8');
  assert.equal(html.includes('<style>'), true);
  assert.equal(html.includes('<script>'), true);
  assert.equal(html.includes('data:image/png;base64,'), true);
  assert.equal(html.includes('data:image/svg+xml;charset=utf-8,'), true);
  assert.equal(html.includes('M50 8L86 29'), false, 'Legacy hexagon logo must not appear in standalone HTML');
  assert.equal(html.includes('script.google.com/macros/s/'), true);
  assert.equal(html.includes('QualityHub'), true);
  assert.equal(/<script[^>]+src=/i.test(html), false, 'Standalone HTML must not reference external scripts');
  assert.equal(/<link[^>]+rel="stylesheet"/i.test(html), false, 'Standalone HTML must not reference external stylesheets');
  assert.equal(html.includes('jsxDEV'), false, 'Standalone HTML must use production JSX runtime (never jsxDEV)');
  assert.equal(html.includes('viewport-fit=cover'), true);
  assert.equal(/user-scalable\s*=\s*no/i.test(html), false);
});

test('responsive display rules and 1080p+ wallpaper asset stay intact', async () => {
  const fs = await import('node:fs');
  const path = await import('node:path');
  const indexHtml = fs.readFileSync(path.resolve(process.cwd(), 'index.html'), 'utf8');
  assert.equal(indexHtml.includes('viewport-fit=cover'), true);
  assert.equal(/user-scalable\s*=\s*no/i.test(indexHtml), false);

  const css = fs.readFileSync(path.resolve(process.cwd(), 'src/index.css'), 'utf8');
  assert.equal(css.includes('@media (min-width: 1920px)'), true);
  assert.equal(css.includes('@media (min-width: 2560px)'), true);
  assert.equal(css.includes('.dash-grid'), true);
  assert.equal(css.includes('geometricPrecision'), true);

  const iconPath = path.resolve(process.cwd(), 'public/pwa-512x512.png');
  const buf = fs.readFileSync(iconPath);
  assert.ok(buf.length > 5_000, 'Expected high-resolution QualityHub PNG icon');

  assert.equal(
    fs.existsSync(path.resolve(process.cwd(), 'dist/download/index.html')),
    false,
    'Public dist/ must not expose offline index.html without auth',
  );
});

test('GET /download/index.html strictly rejects non-admins (403) and allows only Admin (200)', async () => {
  const http = await import('node:http');
  const { createApp, getAuthSigningKey } = await import('../../server');
  const signingKey = getAuthSigningKey();

  const bnRegex = /[\u0980-\u09FF]/;
  const latinRegex = /[A-Za-z]/;
  for (const k of ['backupTab', 'dlStandalone', 'dlStandaloneBusy', 'dlStandaloneFail', 'dlStandaloneAuthExpired'] as const) {
    assert.equal(bnRegex.test(T.bn[k]), true, `T.bn.${k} missing Bangla`);
    assert.equal(latinRegex.test(T.bn[k]), false, `Latin char leaked into T.bn.${k}`);
  }

  const origFetch = globalThis.fetch;
  globalThis.fetch = (async (url: string | URL | Request, init?: RequestInit) => {
    const u = typeof url === 'string' ? url : url instanceof URL ? url.toString() : url.url;
    if (u.includes('script.google.com')) {
      return new Response(JSON.stringify({ master: { pin: INITIAL_DATA.master.pin } }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    }
    return origFetch(url, init);
  }) as typeof fetch;

  const app = createApp();
  const srv = http.createServer(app);
  await new Promise<void>((resolve) => srv.listen(0, '127.0.0.1', () => resolve()));
  const addr = srv.address();
  const port = typeof addr === 'object' && addr ? addr.port : 0;

  try {
    // 1. Unauthenticated -> 403
    const rAnon = await origFetch(`http://127.0.0.1:${port}/download/index.html`);
    assert.equal(rAnon.status, 403);

    // 2. Quality Manager -> 403
    const qmTok = issueServerToken('qm', 'fin', 4, 'qm-hash', signingKey);
    const rQm = await origFetch(`http://127.0.0.1:${port}/download/index.html`, {
      headers: { Authorization: `Bearer ${qmTok}` },
    });
    assert.equal(rQm.status, 403);

    // 3. Floor Manager -> 403
    const mgrTok = issueServerToken('mgr', 'fin', 4, 'mgr-hash', signingKey);
    const rMgr = await origFetch(`http://127.0.0.1:${port}/download/index.html`, {
      headers: { Authorization: `Bearer ${mgrTok}` },
    });
    assert.equal(rMgr.status, 403);

    // 4. Controller 1 -> 403
    const c1Tok = issueServerToken('c1', 'fin', 4, 'c1-hash', signingKey);
    const rC1 = await origFetch(`http://127.0.0.1:${port}/download/index.html`, {
      headers: { Authorization: `Bearer ${c1Tok}` },
    });
    assert.equal(rC1.status, 403);

    // 5. Admin (master) -> 200 OK with full standalone HTML and no-store cache headers
    const masterTok = issueServerToken('master', 'fin', 4, INITIAL_DATA.master.pin, signingKey);
    const rMaster = await origFetch(`http://127.0.0.1:${port}/download/index.html`, {
      headers: { Authorization: `Bearer ${masterTok}` },
    });
    assert.equal(rMaster.status, 200);
    assert.equal(rMaster.headers.get('cache-control')?.includes('no-store'), true);
    const body = await rMaster.text();
    assert.equal(body.includes('QualityHub'), true);
    assert.equal(body.includes('<script>'), true);

    // 6. POST /api/download/standalone -> rejects non-admin (403) and returns 200 OK without attachment header for Admin
    const rPostNonAdmin = await origFetch(`http://127.0.0.1:${port}/api/download/standalone`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token: qmTok }),
    });
    assert.equal(rPostNonAdmin.status, 403);

    const rPostMaster = await origFetch(`http://127.0.0.1:${port}/api/download/standalone`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token: masterTok }),
    });
    assert.equal(rPostMaster.status, 200);
    assert.equal(rPostMaster.headers.get('content-disposition'), null);
    assert.equal(
      rPostMaster.headers.get('content-type')?.toLowerCase().startsWith('application/octet-stream'),
      true,
      'POST /api/download/standalone must return application/octet-stream to bypass nginx text/html sub_filter',
    );
    const postBody = await rPostMaster.text();
    assert.equal(postBody.includes('QualityHub'), true);
    assert.equal(postBody.includes('<script>'), true);
  } finally {
    globalThis.fetch = origFetch;
    await new Promise<void>((resolve) => srv.close(() => resolve()));
  }
});

test('standaloneDownload helpers reject non-admin, strip AI Studio preview wrapper, report 403 authExpired, and clear stale token in ControlTab', async () => {
  const fs = await import('node:fs');
  const path = await import('node:path');
  const {
    isValidStandaloneHtmlPayload,
    sanitizeStandaloneHtmlPayload,
    downloadStandaloneHtml,
    downloadStandaloneHtmlDetailed,
  } = await import('./standaloneDownload');

  assert.equal(
    isValidStandaloneHtmlPayload('<html><head><title>QualityHub</title></head><body><div id="root"></div><script>console.log(1)</script></body></html>'),
    true,
  );
  const proxyInjected =
    '<html><head><title>QualityHub</title><script src="/_aistudio-iframe.js?v=659ba4cc"></script></head><body><script>console.log(1)</script></body></html>';
  assert.equal(
    isValidStandaloneHtmlPayload(sanitizeStandaloneHtmlPayload(proxyInjected)),
    true,
    'Must strip harmless AI Studio nginx sub_filter iframe tag cleanly',
  );
  assert.equal(
    isValidStandaloneHtmlPayload(
      sanitizeStandaloneHtmlPayload(
        '<html><head><title>QualityHub</title><script src="/evil.js"></script></head><body><script>1</script></body></html>',
      ),
    ),
    false,
    'Must still reject arbitrary external scripts after sanitization',
  );
  assert.equal(
    isValidStandaloneHtmlPayload('<html><head><title>QualityHub</title><script type="module" src="/src/main.tsx"></script></head><body></body></html>'),
    false,
    'Must reject Vite dev HTML referencing external /src script',
  );
  assert.equal(
    isValidStandaloneHtmlPayload('<html><head><title>QualityHub</title><link rel="stylesheet" href="app.css"></head><body><script>1</script></body></html>'),
    false,
    'Must reject HTML referencing external stylesheet',
  );

  // When window is undefined / non-master, downloadStandaloneHtml strictly returns false
  assert.equal(await downloadStandaloneHtml('some-token', false), false);

  // Mock browser window + fetch returning 403 to verify structured authExpired diagnostic
  const origWindow = (globalThis as { window?: unknown }).window;
  const origFetch = globalThis.fetch;
  (globalThis as { window?: unknown }).window = { location: { protocol: 'https:', href: 'https://example.test/' } };
  globalThis.fetch = (async () =>
    new Response(JSON.stringify({ error: 'Only an authenticated Admin can download the offline HTML.' }), {
      status: 403,
      headers: { 'Content-Type': 'application/json' },
    })) as typeof fetch;
  try {
    const res = await downloadStandaloneHtmlDetailed('expired-token', true);
    assert.equal(res.ok, false);
    assert.equal(res.status, 403);
    assert.equal(res.authExpired, true);
  } finally {
    globalThis.fetch = origFetch;
    if (origWindow === undefined) {
      delete (globalThis as { window?: unknown }).window;
    } else {
      (globalThis as { window?: unknown }).window = origWindow;
    }
  }

  // ControlTab must isolate Backup & share data to its dedicated cp === 'backup' && isMaster tab
  const ctrlSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/components/control/ControlTab.tsx'), 'utf8');
  assert.equal(ctrlSrc.includes("cp === 'backup' && isMaster"), true);
  assert.equal(ctrlSrc.includes("['backup', tr(lang, 'backupTab')]"), true);
  assert.equal(ctrlSrc.includes('isStandaloneRuntimeEnvironment()'), true);
  assert.equal(ctrlSrc.includes('downloadStandaloneHtmlDetailed(serverToken, isMaster)'), true);
  assert.equal(ctrlSrc.includes("onSetServerToken('')"), true);
  assert.equal(ctrlSrc.includes('dlStandaloneAuthExpired'), true);
});

test('server auth endpoints reject client fallbackPinHash, enforce 429 lockout, and sanitize brand logo URIs', async () => {
  const http = await import('node:http');
  const nodeCrypto = await import('node:crypto');
  const { createApp } = await import('../../server');
  const { GAS_CODE_TEMPLATE } = await import('../data/gasOtpTemplate');

  // 1. normalizeData strips unsafe brand.logo values
  const dirty = structuredClone(INITIAL_DATA);
  dirty.brand.logo = 'javascript:alert(1)';
  assert.equal(normalizeData(dirty).brand.logo, '');
  dirty.brand.logo = 'data:image/svg+xml;base64,PHN2Zz4=';
  assert.equal(normalizeData(dirty).brand.logo, '');
  dirty.brand.logo = 'data:image/png;base64,iVBORw0KGgo=';
  assert.equal(normalizeData(dirty).brand.logo, 'data:image/png;base64,iVBORw0KGgo=');

  // 2. GAS Code.gs adminSession includes rate-limiting key
  assert.equal(GAS_CODE_TEMPLATE.includes('qh_admin_login_rl'), true);

  // 3. Server rejects client-supplied fallbackPinHash even when GAS fetch is unavailable, and locks out after 5 wrong PINs
  const origFetch = globalThis.fetch;
  globalThis.fetch = (async (url: string | URL | Request, init?: RequestInit) => {
    const u = typeof url === 'string' ? url : url instanceof URL ? url.toString() : url.url;
    if (u.includes('script.google.com')) {
      return new Response('', { status: 503 });
    }
    return origFetch(url, init);
  }) as typeof fetch;

  const app = createApp();
  const srv = http.createServer(app);
  await new Promise<void>((resolve) => srv.listen(0, '127.0.0.1', () => resolve()));
  const addr = srv.address();
  const port = typeof addr === 'object' && addr ? addr.port : 0;

  try {
    const forgedHash = nodeCrypto.createHash('sha256').update('qlt:master:9999').digest('hex');
    for (let i = 0; i < 4; i++) {
      const r = await origFetch(`http://127.0.0.1:${port}/api/auth/session`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          role: 'master',
          rsec: 'fin',
          rfl: 4,
          pin: '9999',
          fallbackPinHash: forgedHash,
        }),
      });
      assert.equal(r.status, 401);
    }

    // 5th consecutive failed attempt must trigger 429 lockout
    const r5 = await origFetch(`http://127.0.0.1:${port}/api/auth/session`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ role: 'master', rsec: 'fin', rfl: 4, pin: '9999', fallbackPinHash: forgedHash }),
    });
    assert.equal(r5.status, 429);
    assert.equal(r5.headers.get('x-content-type-options'), 'nosniff');
  } finally {
    globalThis.fetch = origFetch;
    await new Promise<void>((resolve) => srv.close(() => resolve()));
  }
});

test('PWA dist bundle uses relative subpath-safe paths and caches app shell for offline launch', async () => {
  const fs = await import('node:fs');
  const path = await import('node:path');

  const distHtml = fs.readFileSync(path.resolve(process.cwd(), 'dist/index.html'), 'utf8');
  assert.equal(distHtml.includes('./assets/'), true, 'dist/index.html must reference relative ./assets/');
  assert.equal(distHtml.includes('./manifest.webmanifest'), true, 'dist/index.html must reference relative ./manifest.webmanifest');
  assert.equal(distHtml.includes('./pwa-192x192.png'), true, 'dist/index.html must reference relative ./pwa-192x192.png');

  const manifest = JSON.parse(
    fs.readFileSync(path.resolve(process.cwd(), 'dist/manifest.webmanifest'), 'utf8'),
  ) as {
    id?: string;
    start_url?: string;
    scope?: string;
    display?: string;
    icons?: Array<{ src?: string }>;
  };
  assert.equal(manifest.id, './');
  assert.equal(manifest.start_url, './');
  assert.equal(manifest.scope, './');
  assert.equal(manifest.display, 'standalone');
  assert.equal(
    (manifest.icons || []).every((ic) => typeof ic.src === 'string' && !ic.src.startsWith('/')),
    true,
    'Manifest icons must use relative paths so subpath deployments work offline',
  );

  const distSw = fs.readFileSync(path.resolve(process.cwd(), 'dist/sw.js'), 'utf8');
  assert.equal(
    distSw.includes('createHandlerBoundToURL("/index.html")'),
    false,
    'Production sw.js must not hardcode root /index.html in NavigationRoute',
  );
  assert.equal(
    distSw.includes('createHandlerBoundToURL("index.html")') || distSw.includes('createHandlerBoundToURL("./index.html")'),
    true,
    'Production sw.js must bind NavigationRoute to relative index.html',
  );
  assert.equal(distSw.includes('pwa-512x512.png'), true);
  assert.equal(distSw.includes('assets/aistudio/'), false);
});

test('dashboard monthly leave stats handles invalid or extreme date spans cleanly without hanging', () => {
  const t0 = Date.now();
  const stats = computeMonthlyLeaveStats(
    [
      { id: '1', pid: 'p1', t: 'cl', f: '0001-01-01', to: '2999-12-31', d: 99999 },
      { id: '2', pid: 'p1', t: 'ml', f: 'bad-date', to: '2026-12-05', d: 1 },
      { id: '3', pid: 'p1', t: 'ab', f: '2026-12-02', to: '2026-12-03', d: 2 },
    ],
    2026,
    '',
  );
  assert.ok(Date.now() - t0 < 200, 'computeMonthlyLeaveStats must remain bounded');
  assert.equal(stats[11].ab, 2);
});

test('planCloudSyncReconciliation preserves offline pending edits across reconnect and never overwrites with stale/newer remote', () => {
  const localBase = normalizeData(INITIAL_DATA);
  const localEdited = structuredClone(localBase);
  localEdited.upd = '2026-12-09T10:00:00.000Z';
  localEdited.sections[0].teams.c1.notices.unshift({
    id: 'off_n1',
    t: 'Edited offline',
    d: '2026-12-09',
    pin: false,
  });

  // 1. Pending offline edit + newer remote clock skew -> must push local with monotonic upd > remote.upd
  const remoteNewer = structuredClone(localBase);
  remoteNewer.upd = '2026-12-09T12:00:00.000Z';
  const planSkew = planCloudSyncReconciliation(
    localEdited,
    remoteNewer,
    localEdited.upd,
    Date.parse('2026-12-09T11:00:00.000Z'),
  );
  assert.equal(planSkew.action, 'push-local');
  if (planSkew.action === 'push-local') {
    assert.ok(planSkew.data.upd > remoteNewer.upd, 'Pushed timestamp must strictly exceed remote.upd');
    assert.equal(planSkew.data.sections[0].teams.c1.notices[0].id, 'off_n1');
  }

  // 2. Pending + identical remote -> clear pending without redundant push
  const remoteSame = structuredClone(localEdited);
  remoteSame.upd = '2026-12-09T12:05:00.000Z';
  assert.deepEqual(
    planCloudSyncReconciliation(localEdited, remoteSame, localEdited.upd),
    { action: 'clear-pending' },
  );

  // 3. Pending + null/older remote -> push local as-is
  const remoteOlder = structuredClone(localBase);
  remoteOlder.upd = '2026-12-09T09:00:00.000Z';
  const planNull = planCloudSyncReconciliation(localEdited, null, localEdited.upd);
  assert.equal(planNull.action, 'push-local');
  const planOlder = planCloudSyncReconciliation(localEdited, remoteOlder, localEdited.upd);
  assert.equal(planOlder.action, 'push-local');

  // 4. Non-pending + newer different remote -> apply-remote
  const planRemote = planCloudSyncReconciliation(localBase, remoteNewer, '');
  assert.equal(planRemote.action, 'apply-remote');
});

test('authSecurity and standaloneDownload fail fast with offline:true when navigator.onLine is false', async () => {
  const navDesc = Object.getOwnPropertyDescriptor(globalThis, 'navigator');
  const origFetch = globalThis.fetch;
  const origWindow = (globalThis as { window?: unknown }).window;
  let fetchCount = 0;

  Object.defineProperty(globalThis, 'navigator', {
    value: { onLine: false },
    configurable: true,
  });
  (globalThis as { window?: unknown }).window = { location: { protocol: 'https:', href: 'https://example.test/' } };
  globalThis.fetch = (async () => {
    fetchCount += 1;
    throw new Error('fetch should not be called while offline');
  }) as typeof fetch;

  try {
    assert.equal(isOfflineNetwork(), true);

    const otpReq = await requestOtpViaApi('c1', 'fin', 4, '');
    assert.equal(otpReq.ok, false);
    assert.equal(otpReq.offline, true);

    const otpVer = await verifyOtpViaApi('c1', 'fin', 4, '123456', '9876');
    assert.equal(otpVer.ok, false);
    assert.equal(otpVer.offline, true);

    const encRes = await encryptRecoveryEmailViaApi('tok', 'c1', 'fin', 4, 'a@b.com');
    assert.equal(encRes.ok, false);
    assert.equal(encRes.offline, true);

    const mailRes = await fetchMailStatusViaApi();
    assert.equal(mailRes?.offline, true);

    const sesRes = await requestServerSessionTokenDetailed('master', 'fin', 4, '1234', 'hash');
    assert.equal(sesRes.token, null);
    assert.equal(sesRes.offline, true);

    const dlRes = await downloadStandaloneHtmlDetailed('tok', true);
    assert.equal(dlRes.ok, false);
    assert.equal(dlRes.offline, true);

    assert.equal(fetchCount, 0, 'Offline guards must short-circuit before calling fetch()');
  } finally {
    globalThis.fetch = origFetch;
    if (origWindow === undefined) {
      delete (globalThis as { window?: unknown }).window;
    } else {
      (globalThis as { window?: unknown }).window = origWindow;
    }
    if (navDesc) {
      Object.defineProperty(globalThis, 'navigator', navDesc);
    } else {
      delete (globalThis as { navigator?: unknown }).navigator;
    }
  }
});

test('offline i18n keys pass pure EN/BN checks and dist/sw.js precache has zero duplicate entries', () => {
  const bnRegex = /[\u0980-\u09FF]/;
  const latinRegex = /[A-Za-z]/;
  const offlineKeys = [
    'chkOffline',
    'dlStandaloneOffline',
    'otpOffline',
    'accOffline',
    'ctrlOfflineBanner',
    'ctrlPendingSyncBanner',
    'syncNowBtn',
    'syncingNow',
    'copyManualHint',
  ] as const;

  for (const k of offlineKeys) {
    assert.ok(T.en[k].trim().length > 0, `Empty T.en.${k}`);
    assert.equal(bnRegex.test(T.en[k]), false, `Bengali char leaked into T.en.${k}`);
    assert.equal(bnRegex.test(T.bn[k]), true, `T.bn.${k} missing Bangla`);
    assert.equal(latinRegex.test(T.bn[k]), false, `Latin char leaked into T.bn.${k}`);
  }

  const distSw = fs.readFileSync(path.resolve(process.cwd(), 'dist/sw.js'), 'utf8');
  assert.equal(distSw.includes('manifest.webmanifest'), true, 'dist/sw.js must precache manifest.webmanifest');
  assert.equal(distSw.includes('pwa-512x512.png'), true, 'dist/sw.js must precache pwa-512x512.png');
  const urlMatches = [...distSw.matchAll(/(?:"url"|url):\s*"([^"]+)"/g)].map((m) => m[1]);
  assert.ok(urlMatches.length > 5, 'Expected precache URLs in dist/sw.js');
  const uniqueUrls = new Set(urlMatches);
  assert.equal(uniqueUrls.size, urlMatches.length, 'dist/sw.js must not have duplicate precache entries');
});

test('resolveCloudPollIntervalMs throttles view-only devices to 2 minutes and keeps editors/pending edits responsive at 30 seconds', () => {
  assert.equal(CLOUD_VIEWER_POLL_MS, 120_000);
  assert.equal(CLOUD_EDITOR_POLL_MS, 30_000);
  assert.equal(resolveCloudPollIntervalMs(false, false), 120_000);
  assert.equal(resolveCloudPollIntervalMs(true, false), 30_000);
  assert.equal(resolveCloudPollIntervalMs(false, true), 30_000);
  assert.equal(resolveCloudPollIntervalMs(true, true), 30_000);
});

test('Finishing Quality roster has no duplicates and supports safe line assignment & upsert', () => {
  assert.equal(FINISHING_QUALITY_ROSTER.length, 38);

  const d = normalizeData(INITIAL_DATA);
  const fin = d.sections[0];
  const allTeamPeople = [...fin.teams.c1.people, ...fin.teams.c2.people];

  // No duplicate card numbers across c1 + c2
  const cards = allTeamPeople.map((p) => p.c).filter(Boolean);
  assert.equal(new Set(cards).size, cards.length, 'Every quality staff member must have a unique ID card');
  assert.equal(cards.length, 37);

  // Every built-in roster entry is represented accurately (37 team members + Floor Manager)
  for (const row of FINISHING_QUALITY_ROSTER) {
    const card = String(row.id_no ?? '').trim();
    const lineStr = String(row.line ?? '');
    if (row.designation === 'Floor Manager') {
      assert.equal(d.floors[0].mgr.c, card);
      assert.equal(d.floors[0].mgr.n, 'Md. Saiful Islam');
      continue;
    }
    const found = allTeamPeople.find((p) => p.c === card);
    assert.ok(found, `Missing Finishing staff card ${card} (${row.name})`);
    if (lineStr.includes('&')) {
      assert.equal(found.line, CONTROLLER_LINE);
      assert.equal(found.post, CONTROLLER_POST);
    } else {
      assert.equal(found.line, Number(lineStr));
    }
  }

  // Both Md. Abdul Malek entries are distinct and on their own lines (401 & 402)
  const maleks = fin.teams.c1.people.filter((p) => p.n === 'Md. Abdul Malek');
  assert.equal(maleks.length, 2);
  assert.deepEqual(
    maleks.map((m) => [m.c, m.line]).sort(),
    [
      ['270807', 401],
      ['279816', 402],
    ],
  );

  // Re-running upsert on already synced INITIAL_DATA adds/changes zero records
  const idempotent = upsertStaffRoster(d, FINISHING_QUALITY_ROSTER);
  assert.equal(idempotent.added, 0);
  assert.equal(idempotent.updated, 0);
  assert.equal(idempotent.changed, false);

  // Simulate legacy pre-roster stored data missing phones on c2 / old aliases -> updates in place cleanly
  const legacyLike = structuredClone(d);
  legacyLike.sections[0].teams.c1.people = legacyLike.sections[0].teams.c1.people.slice(0, 11);
  const rehana = legacyLike.sections[0].teams.c1.people.find((p) => p.id === 'mwqosigjrq0')!;
  rehana.n = 'Rehana';
  rehana.c = '';
  legacyLike.sections[0].teams.c2.people = legacyLike.sections[0].teams.c2.people.slice(0, 1);
  legacyLike.sections[0].teams.c2.people[0].n = 'Lutfar Rahman';
  legacyLike.sections[0].teams.c2.people[0].c = '';
  legacyLike.sections[0].teams.c2.people[0].line = 0;
  legacyLike.sections[0].teams.c2.people[0].post = '';
  legacyLike.floors[0].mgr.n = 'Saiful Islam';
  legacyLike.floors[0].mgr.c = '';

  const migrated = upsertStaffRoster(legacyLike, FINISHING_QUALITY_ROSTER);
  assert.equal(migrated.added, 25); // 6 new on c1 + 19 new on c2
  assert.ok(migrated.updated >= 3);
  const migratedRehana = migrated.data.sections[0].teams.c1.people.find((p) => p.id === 'mwqosigjrq0')!;
  assert.equal(migratedRehana.n, 'Mrs. Rehena Khatun');
  assert.equal(migratedRehana.c, '270885');
  assert.equal(migratedRehana.m, '01305647950'); // existing phone preserved
  assert.equal(migrated.data.floors[0].mgr.n, 'Md. Saiful Islam');
  assert.equal(migrated.data.floors[0].mgr.c, '142381');
  assert.equal(migrated.data.floors[0].mgr.m, '01704708789');

  // Parse JSON and CSV bulk import text without duplicating existing names
  const csvSample = 'Md. Al-Amin, 248490, 01711112222, QIF, 403\nNew Inspector, 998877, 01800001111, QIF, 404';
  const parsedCsv = parseRosterInputText(csvSample);
  assert.equal(parsedCsv.length, 2);
  const afterCsv = upsertStaffRoster(d, parsedCsv);
  assert.equal(afterCsv.added, 1);
  assert.equal(afterCsv.updated, 1);
  assert.equal(
    afterCsv.data.sections[0].teams.c2.people.find((p) => p.c === '248490')?.m,
    '01711112222',
  );
  assert.equal(
    afterCsv.data.sections[0].teams.c2.people.find((p) => p.c === '998877')?.line,
    404,
  );

  // formatPersonAssignment shows assigned line before post is set, and autoAllocatePosts honors pre-assigned line
  const lineOnlyPerson = d.sections[0].teams.c1.people.find((p) => p.c === '95465')!;
  assert.equal(lineOnlyPerson.line, 402);
  assert.equal(lineOnlyPerson.post, '');
  assert.equal(formatPersonAssignment(lineOnlyPerson, fin.teams.c1, 'en'), 'Line 402');

  const allocated = autoAllocatePosts(fin.teams.c2);
  const alAminAfter = allocated.people.find((p) => p.c === '248490')!;
  const jewelAfter = allocated.people.find((p) => p.c === '235410')!;
  assert.equal(alAminAfter.line, 403);
  assert.equal(jewelAfter.line, 404);

  // Pure EN/BN check on roster & line assignment translation keys
  const bnRegex = /[\u0980-\u09FF]/;
  const latinRegex = /[A-Za-z]/;
  const rosterKeys = [
    'bulk',
    'bulkH',
    'lineAndPost',
    'assignLineLabel',
    'lineUnassigned',
    'lineNoPost',
    'allFilter',
    'importListBtn',
    'importNone',
    'importSummaryAdded',
    'importSummaryUpdated',
  ] as const;
  for (const k of rosterKeys) {
    assert.ok(T.en[k].trim().length > 0, `Empty T.en.${k}`);
    assert.equal(bnRegex.test(T.en[k]), false, `Bengali leaked into T.en.${k}`);
    assert.equal(bnRegex.test(T.bn[k]), true, `T.bn.${k} missing Bangla`);
    assert.equal(latinRegex.test(T.bn[k]), false, `Latin leaked into T.bn.${k}`);
  }
});

test('dataVault AES-256-GCM local encryption and password-protected backups prevent reading and tampering', async () => {
  const {
    decryptBackupPayload,
    decryptWithKey,
    encryptBackupPayload,
    encryptWithKey,
    isEncryptedBackupEnvelope,
    isEncryptedVaultEnvelope,
  } = await import('./dataVault');

  const key = await globalThis.crypto.subtle.generateKey(
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt'],
  );
  const sample = JSON.stringify({ staff: 'Md. Shahinur Islam', card: '137880' });
  const env1 = await encryptWithKey(sample, key, 'qh-local-data-v1');
  const env2 = await encryptWithKey(sample, key, 'qh-local-data-v1');

  assert.equal(isEncryptedVaultEnvelope(env1), true);
  assert.notEqual(env1, env2, 'Each encryption must use a fresh random 96-bit IV');
  assert.equal(env1.includes('Shahinur'), false, 'Ciphertext must never expose plaintext');
  assert.equal(await decryptWithKey(env1, key, 'qh-local-data-v1'), sample);
  assert.equal(await decryptWithKey(env1, key, 'wrong-aad'), null, 'Wrong AAD must fail decryption');

  // Tamper with ciphertext tail
  const tamperedVault = env1.slice(0, -2) + (env1.endsWith('AA') ? 'BB' : 'AA');
  assert.equal(await decryptWithKey(tamperedVault, key, 'qh-local-data-v1'), null);

  // Password-protected backup round-trip
  await assert.rejects(() => encryptBackupPayload(sample, '12345'), /at least 6/i);
  const backupEnvelope = await encryptBackupPayload(sample, 'QualityHub#2026');
  assert.equal(isEncryptedBackupEnvelope(backupEnvelope), true);
  assert.equal(isEncryptedBackupEnvelope(sample), false);
  assert.equal(backupEnvelope.includes('137880'), false, 'Encrypted backup must hide staff IDs');
  assert.equal(await decryptBackupPayload(backupEnvelope, 'QualityHub#2026'), sample);
  await assert.rejects(() => decryptBackupPayload(backupEnvelope, 'WrongPass!'), /Wrong backup password/i);

  // Tamper with encrypted backup payload
  const parsed = JSON.parse(backupEnvelope) as { ct: string; [k: string]: unknown };
  const ctBytes = Buffer.from(parsed.ct, 'base64');
  ctBytes[0] = ctBytes[0] ^ 0xff;
  parsed.ct = ctBytes.toString('base64');
  await assert.rejects(
    () => decryptBackupPayload(JSON.stringify(parsed), 'QualityHub#2026'),
    /Wrong backup password|modified/i,
  );
});

test('server enforces CSP/security headers, avoids /tmp key files, and rate-limits OTP verify by IP', async () => {
  const serverSource = fs.readFileSync(path.resolve(process.cwd(), 'server.ts'), 'utf8');
  assert.equal(serverSource.includes('qualityhub-runtime-'), false, 'Server must not persist fallback keys to /tmp');
  assert.equal(serverSource.includes('os.tmpdir'), false, 'Server must not use os.tmpdir for secrets');

  const { createApp } = await import('../../server');
  const http = await import('node:http');
  const app = createApp();
  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', () => resolve()));

  try {
    const addr = server.address() as { port: number };
    const base = `http://127.0.0.1:${addr.port}`;

    const statusRes = await fetch(`${base}/api/auth/mail-status`);
    assert.equal(statusRes.headers.get('x-content-type-options'), 'nosniff');
    assert.equal(statusRes.headers.get('cross-origin-resource-policy'), 'same-origin');
    assert.ok(statusRes.headers.get('permissions-policy')?.includes('camera=()'));
    assert.ok(statusRes.headers.get('cache-control')?.includes('no-store'));
    const csp = statusRes.headers.get('content-security-policy') || '';
    assert.ok(csp.includes("object-src 'none'"));
    assert.ok(csp.includes("base-uri 'self'"));
    assert.ok(csp.includes('https://script.google.com'));
    assert.equal(csp.includes('frame-ancestors'), false, 'Must keep preview iframe embedding working');
    assert.equal(statusRes.headers.get('x-frame-options'), null, 'Must keep preview iframe embedding working');

    // 5 invalid OTP attempts from the same IP should trigger 429 lockout
    for (let i = 0; i < 4; i++) {
      const r = await fetch(`${base}/api/auth/otp/verify`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ role: 'c1', rsec: 'fin', rfl: 4, otp: '000000', newPin: '4321' }),
      });
      assert.equal(r.status, 401);
    }
    const fifth = await fetch(`${base}/api/auth/otp/verify`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ role: 'c1', rsec: 'fin', rfl: 4, otp: '000000', newPin: '4321' }),
    });
    assert.equal(fifth.status, 401);
    const locked = await fetch(`${base}/api/auth/otp/verify`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ role: 'c1', rsec: 'fin', rfl: 4, otp: '000000', newPin: '4321' }),
    });
    assert.equal(locked.status, 429);
    assert.ok(locked.headers.get('retry-after'));
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
});

test('Android manifest, extraction rules, and MainActivity enforce backup lockdown and safe WebView bridge', () => {
  const manifest = fs.readFileSync(path.resolve(process.cwd(), 'android/app/src/main/AndroidManifest.xml'), 'utf8');
  assert.ok(manifest.includes('android:allowBackup="false"'));
  assert.ok(manifest.includes('android:fullBackupContent="false"'));
  assert.ok(manifest.includes('android:dataExtractionRules="@xml/data_extraction_rules"'));

  const rules = fs.readFileSync(
    path.resolve(process.cwd(), 'android/app/src/main/res/xml/data_extraction_rules.xml'),
    'utf8',
  );
  assert.ok(rules.includes('<cloud-backup>'));
  assert.ok(rules.includes('<device-transfer>'));
  assert.ok(rules.includes('domain="sharedpref"'));
  assert.ok(rules.includes('domain="database"'));

  const mainActivity = fs.readFileSync(
    path.resolve(process.cwd(), 'android/app/src/main/java/com/standardstitches/qualityhub/MainActivity.java'),
    'utf8',
  );
  assert.ok(mainActivity.includes('WebView.setWebContentsDebuggingEnabled(false)'));
  assert.ok(mainActivity.includes('currentPageTrusted'));
  assert.ok(mainActivity.includes('sanitizeAllowedMime'));
});

test('classifyNightLogDate classifies duty, partial, explicit off, legacy, disabled weekday, planned, and empty dates with pure EN/BN labels', () => {
  const sc = structuredClone(normalizeData(INITIAL_DATA).sections[0]);
  // Enable Sunday-Thursday only (Friday=5, Saturday=6 disabled)
  sc.rot.days = [1, 1, 1, 1, 1, 0, 0];
  const today = '2026-12-15'; // Tuesday

  const recordsByTeam = {
    c1: [
      { id: 'r1', d: '2026-12-10', ln: 401, p: 'p1', o: '', w: '', n: '' }, // Thu combined duty
      { id: 'r2', d: '2026-12-13', ln: 401, p: 'p1', o: '', w: '', n: '' }, // Sun partial duty
      { id: 'r3', d: '2026-12-14', ln: 0, p: '', o: '', w: 'off', n: 'Holiday' }, // Mon explicit off
      { id: 'leg1', d: '2026-11-29', ln: 401, p: 'p1', o: '', w: '', n: '' }, // Legacy single-team duty
      { id: 'leg2', d: '2026-11-29', ln: 402, p: 'p2', o: '', w: '', n: '' },
      { id: 'loff1', d: '2026-12-01', ln: 401, p: '', o: '', w: 'off', n: '' }, // Legacy single-team off
      { id: 'loff2', d: '2026-12-01', ln: 402, p: '', o: '', w: 'off', n: '' },
    ],
    c2: [
      { id: 'r1b', d: '2026-12-10', ln: 403, p: 'p3', o: '', w: '', n: '' },
      { id: 'r3b', d: '2026-12-14', ln: 0, p: '', o: '', w: 'off', n: '' },
    ],
  };

  assert.deepEqual(classifyNightLogDate(sc, recordsByTeam, '2026-12-10', today), {
    state: 'duty',
    recordedCount: 2,
    legacyTeam: null,
    partial: false,
    explicitOff: false,
  });

  assert.deepEqual(classifyNightLogDate(sc, recordsByTeam, '2026-12-13', today), {
    state: 'duty',
    recordedCount: 1,
    legacyTeam: null,
    partial: true,
    explicitOff: false,
  });

  assert.deepEqual(classifyNightLogDate(sc, recordsByTeam, '2026-12-14', today), {
    state: 'off',
    recordedCount: 2,
    legacyTeam: null,
    partial: false,
    explicitOff: true,
  });

  assert.deepEqual(classifyNightLogDate(sc, recordsByTeam, '2026-11-29', today), {
    state: 'duty',
    recordedCount: 2,
    legacyTeam: 'c1',
    partial: false,
    explicitOff: false,
  });

  assert.deepEqual(classifyNightLogDate(sc, recordsByTeam, '2026-12-01', today), {
    state: 'off',
    recordedCount: 2,
    legacyTeam: 'c1',
    partial: false,
    explicitOff: true,
  });

  // Disabled Friday with no records -> off (red mark)
  assert.deepEqual(classifyNightLogDate(sc, recordsByTeam, '2026-12-11', today), {
    state: 'off',
    recordedCount: 0,
    legacyTeam: null,
    partial: false,
    explicitOff: false,
  });

  // Unrecorded future scheduled Wednesday -> planned
  assert.deepEqual(classifyNightLogDate(sc, recordsByTeam, '2026-12-16', today), {
    state: 'planned',
    recordedCount: 0,
    legacyTeam: null,
    partial: false,
    explicitOff: false,
  });

  // Unrecorded past scheduled Wednesday -> empty
  assert.deepEqual(classifyNightLogDate(sc, recordsByTeam, '2026-12-09', today), {
    state: 'empty',
    recordedCount: 0,
    legacyTeam: null,
    partial: false,
    explicitOff: false,
  });

  // EN/BN purity for all new calendar keys
  const calKeys = [
    'calMonthView',
    'calYearView',
    'calDutyDay',
    'calNoDutyDay',
    'calPlannedDay',
    'calPartialDuty',
    'calTapHint',
    'calUnrecorded',
    'calNightsShort',
    'calOffShort',
  ] as const;
  for (const k of calKeys) {
    assert.equal(/[\u0980-\u09FF]/.test(T.en[k]), false, `T.en.${k} must not contain Bengali`);
    assert.equal(/[A-Za-z]/.test(T.bn[k]), false, `T.bn.${k} must not contain Latin letters`);
  }
});

test('simulateCombinedNightPlanRange rotates upcoming assignments fairly across dates and skips disabled weekdays', () => {
  const sc = structuredClone(normalizeData(INITIAL_DATA).sections[0]);
  // Sunday-Thursday enabled (Fri=5, Sat=6 disabled)
  sc.rot.days = [1, 1, 1, 1, 1, 0, 0];
  const c1 = sc.teams.c1;
  const c2 = sc.teams.c2;
  const p401a = c1.people.find((p) => p.line === 401 && isNightEligiblePerson(p))!;
  const p402a = c1.people.find((p) => p.line === 402 && isNightEligiblePerson(p))!;
  const p403a = c2.people.find((p) => p.line === 403 && isNightEligiblePerson(p))!;
  const p404a = c2.people.find((p) => p.line === 404 && isNightEligiblePerson(p))!;
  c1.nd.order = [p401a.id, p402a.id];
  c2.nd.order = [p403a.id, p404a.id];
  c1.nd.log = [];
  c2.nd.log = [];
  c1.log = [];
  c2.log = [];

  // Empty range returns empty map
  assert.equal(simulateCombinedNightPlanRange(sc, '2026-12-20', '2026-12-10').size, 0);

  // Thu Dec 10 -> Sun Dec 13 (Fri Dec 11 & Sat Dec 12 skipped)
  const map = simulateCombinedNightPlanRange(sc, '2026-12-10', '2026-12-13');
  assert.equal(map.size, 2);
  assert.equal(map.has('2026-12-11'), false);
  assert.equal(map.has('2026-12-12'), false);
  assert.equal(map.get('2026-12-10')?.slots.c1.p, p401a.id);
  assert.equal(map.get('2026-12-10')?.slots.c2.p, p403a.id);
  assert.equal(map.get('2026-12-13')?.slots.c1.p, p402a.id);
  assert.equal(map.get('2026-12-13')?.slots.c2.p, p404a.id);
});

test('final cross-check safeguards: deep JSON guard, bounded maps, integer rfl check, vault boot safety, and form/search fixes', async () => {
  const http = await import('node:http');
  const nodeCrypto = await import('node:crypto');
  const { createApp } = await import('../../server');
  const { OtpStore, SessionRateLimiter } = await import('../server/otpService');
  const { parseCloudPayload } = await import('./cloudSync');

  // 1. parseCloudPayload stops safely on deeply nested wrapper JSON
  let nested: Record<string, unknown> = { sections: [INITIAL_DATA.sections[0]] };
  for (let i = 0; i < 12; i++) {
    nested = { data: nested };
  }
  assert.equal(parseCloudPayload(nested), null);

  // 2. OtpStore and SessionRateLimiter prune expired records once >200 entries accumulate
  const otpStore = new OtpStore(nodeCrypto.randomBytes(32));
  const t0 = 1_700_000_000_000;
  for (let i = 0; i < 210; i++) {
    otpStore.createChallenge(`c1:s${i}`, t0);
  }
  // 20 minutes later, inserting one fresh challenge should prune all 210 expired entries
  otpStore.createChallenge('c1:fresh', t0 + 20 * 60 * 1000);
  const storeInternal = otpStore as unknown as { challenges: Map<string, unknown>; sendRates: Map<string, unknown> };
  assert.ok(storeInternal.challenges.size < 10, 'Expired OTP challenges should be pruned');
  assert.ok(storeInternal.sendRates.size < 10, 'Expired OTP send rates should be pruned');

  const limiter = new SessionRateLimiter();
  for (let i = 0; i < 210; i++) {
    limiter.recordFailure(`ip-${i}`, t0);
  }
  limiter.recordFailure('ip-fresh', t0 + 20 * 60 * 1000);
  const limiterInternal = limiter as unknown as { attempts: Map<string, unknown> };
  assert.ok(limiterInternal.attempts.size < 10, 'Stale session limiter entries should be pruned');

  // 3. Server rejects non-integer / negative / oversized rfl on /api/auth/session
  const app = createApp();
  const srv = http.createServer(app);
  await new Promise<void>((resolve) => srv.listen(0, '127.0.0.1', () => resolve()));
  const addr = srv.address() as { port: number };
  try {
    for (const badRfl of [-1, 1.5, 999, '4']) {
      const res = await fetch(`http://127.0.0.1:${addr.port}/api/auth/session`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ role: 'master', rsec: 'fin', rfl: badRfl, pin: '1234' }),
      });
      assert.equal(res.status, 400, `Expected 400 for rfl=${String(badRfl)}`);
    }
  } finally {
    await new Promise<void>((resolve) => srv.close(() => resolve()));
  }

  // 4. Static regression checks for client bug & hygiene fixes
  const authSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/utils/authSecurity.ts'), 'utf8');
  assert.equal(authSrc.includes('JSON.stringify({ role, rsec, rfl, pin, fallbackPinHash })'), false);

  const storageSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/utils/storage.ts'), 'utf8');
  assert.ok(storageSrc.includes('export function hasEncryptedVaultEnvelope'));
  assert.ok(storageSrc.includes('if (memoryDirty && memoryStoredData)'));

  const appSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/App.tsx'), 'utf8');
  assert.ok(appSrc.includes('hasEncryptedVaultEnvelope()'));
  assert.ok(appSrc.includes('if (!vaultHydrated) return;'));

  const listSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/components/ListTab.tsx'), 'utf8');
  assert.ok(listSrc.includes('p.m2'));

  const spotSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/components/QuickSearchModal.tsx'), 'utf8');
  assert.ok(spotSrc.includes('p.m2'));

  const ctrlSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/components/control/ControlTab.tsx'), 'utf8');
  assert.ok(ctrlSrc.includes('min={leaveFrom || undefined}'));
  assert.ok(ctrlSrc.includes('min={editLogFrom || undefined}'));
  assert.ok(ctrlSrc.includes("setQzCat('quality')"));
  assert.ok(ctrlSrc.includes('line: addPersonLine'));
  assert.ok(ctrlSrc.includes('pTarget.line = editPersonLine'));
});

test('pass 2 cross-check: finite numeric normalization, strict leave dates, invalid date guards, safe tel links, and night serial ordering', async () => {
  const { formatShortDate, formatFullDate, daysUntilText, daysAgoText, tenureText } = await import('./date');
  const { shortName } = await import('./qualityLogic');

  // 1. normalizeData sanitizes NaN / non-numeric / negative backup inputs
  const corrupted = structuredClone(INITIAL_DATA) as unknown as Record<string, unknown>;
  const sec0 = (corrupted.sections as Array<Record<string, unknown>>)[0];
  sec0.floor = 'bad';
  (corrupted.floors as Array<Record<string, unknown>>)[0].n = -3;
  const c1 = (sec0.teams as Record<string, Record<string, unknown>>).c1;
  c1.lines = ['NaN', 402.9];
  const people = c1.people as Array<Record<string, unknown>>;
  people[0].cl = 'abc';
  people[0].ml = Infinity;
  people[0].ab = -5;
  people[0].line = -10;
  const normalized = normalizeData(corrupted);
  assert.equal(normalized.sections[0].floor, 4);
  assert.equal(normalized.floors[0].n, 0);
  assert.equal(normalized.sections[0].teams.c1.lines[0], 401);
  assert.equal(normalized.sections[0].teams.c1.lines[1], 402);
  assert.equal(normalized.sections[0].teams.c1.people[0].cl, 0);
  assert.equal(normalized.sections[0].teams.c1.people[0].ml, 0);
  assert.equal(normalized.sections[0].teams.c1.people[0].ab, 0);
  assert.equal(normalized.sections[0].teams.c1.people[0].line, 0);

  // 2. shortName safely returns empty string for blank input
  assert.equal(shortName(''), '');
  assert.equal(shortName('   '), '');

  // 3. applyLeaveEntry and updateLeaveEntry reject invalid date strings without producing NaN
  const team = structuredClone(INITIAL_DATA.sections[0].teams.c1);
  const pid = team.people[0].id;
  assert.equal(applyLeaveEntry(team, pid, 'cl', 'bad-date', '2026-12-10'), null);
  assert.equal(applyLeaveEntry(team, pid, 'cl', '2026-12-10', '2026-99-99'), null);
  assert.equal(applyLeaveEntry(team, pid, 'cl', '2026-12-15', '2026-12-10'), null);
  const added = applyLeaveEntry(team, pid, 'cl', '2026-12-10', '2026-12-11');
  assert.ok(added);
  const logId = added.log[0].id;
  assert.equal(updateLeaveEntry(added, logId, 'ml', 'not-a-date', '2026-12-12'), null);
  assert.equal(Number.isNaN(added.people[0].cl), false);

  // 4. date.ts helpers return empty string cleanly for malformed dates
  assert.equal(formatShortDate('invalid', 'en'), '');
  assert.equal(formatFullDate('invalid', 'bn'), '');
  assert.equal(daysUntilText('invalid', 'en', '2026-12-23'), '');
  assert.equal(daysAgoText('invalid', 'bn', '2026-12-23'), '');
  assert.equal(tenureText('invalid', 'en'), '');

  // 5. Static regression checks for safe tel: href, visible night serial ordering, and integer line/floor validation
  const commonSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/components/CommonBlocks.tsx'), 'utf8');
  assert.ok(commonSrc.includes('safeTelHref'));

  const nightCtrlSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/components/control/ControlNightSubtab.tsx'), 'utf8');
  assert.ok(nightCtrlSrc.includes('const visibleOrder = team.nd.order'));
  assert.ok(nightCtrlSrc.includes('disabled={!prevId}'));
  assert.ok(nightCtrlSrc.includes('disabled={!nextId}'));

  const ctrlSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/components/control/ControlTab.tsx'), 'utf8');
  assert.ok(ctrlSrc.includes('Number.isInteger(a) && Number.isInteger(b) && a > 0 && b > 0 && a !== b'));
  assert.ok(ctrlSrc.includes('Math.max(0, Math.floor(parsedFl))'));
});

test('day-month-year date formatting applies consistently across helpers, clock, footer, and date inputs', async () => {
  const { formatDateDMY, formatDateTimeDMY, formatFullDate, formatShortDate } = await import('./date');
  const bnRegex = /[\u0980-\u09FF]/;
  const latinRegex = /[A-Za-z]/;

  assert.equal(formatShortDate('2026-01-05', 'en'), '05-01-2026');
  assert.equal(formatFullDate('2026-12-23', 'en'), '23-12-2026');
  assert.equal(formatShortDate('2026-01-05', 'bn'), '০৫-০১-২০২৬');
  assert.equal(formatFullDate('2026-12-23', 'bn'), '২৩-১২-২০২৬');
  assert.equal(formatDateDMY(new Date(2026, 11, 23), 'en'), '23-12-2026');

  const dtEn = formatDateTimeDMY(new Date(2026, 11, 23, 14, 5), 'en');
  assert.equal(dtEn, '23-12-2026, 02:05 pm');
  const dtBn = formatDateTimeDMY(new Date(2026, 11, 23, 14, 5), 'bn');
  assert.equal(bnRegex.test(dtBn), true);
  assert.equal(latinRegex.test(dtBn), false);
  assert.equal(dtBn.startsWith('২৩-১২-২০২৬, ০২:০৫'), true);
  assert.equal(formatDateTimeDMY('not-a-date', 'en'), '');

  const appSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/App.tsx'), 'utf8');
  assert.ok(appSrc.includes('formatDateTimeDMY(data.upd, lang)'));
  assert.equal(appSrc.includes('toLocaleString('), false);

  const clkSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/components/ClockCard.tsx'), 'utf8');
  assert.ok(clkSrc.includes('formatDateDMY(now, lang)'));

  for (const rel of [
    'src/components/control/ControlTab.tsx',
    'src/components/control/ControlNightSubtab.tsx',
    'src/components/control/ProfileFormFields.tsx',
  ]) {
    const src = fs.readFileSync(path.resolve(process.cwd(), rel), 'utf8');
    assert.ok(src.includes('<DmyDateInput'), `${rel} should use DmyDateInput`);
    assert.equal(src.includes('type="date"'), false, `${rel} should not render raw type="date" directly`);
  }
});

test('selected/active buttons keep readable contrast on hover and avoid mobile sticky-hover washes', () => {
  const css = fs.readFileSync(path.resolve(process.cwd(), 'src/index.css'), 'utf8');
  assert.ok(css.includes('@media (hover: hover) and (pointer: fine)'));
  assert.ok(css.includes('.chip.on:hover:not(:disabled)'));
  assert.ok(css.includes('.ncal-seg-btn.on:hover:not(:disabled)'));
  assert.ok(css.includes('.tabs button.on:hover:not(:disabled)'));
  assert.ok(css.includes('.rail-nav button.on:hover:not(:disabled)'));
  assert.ok(css.includes('.sub button.on:hover:not(:disabled)'));
  assert.ok(css.includes('.ul-tabs button.on:hover:not(:disabled)'));
  assert.ok(css.includes('.qsel-opt.on:hover:not(:disabled)'));
  assert.ok(css.includes('.quiz-cta-btn.done:hover:not(:disabled)'));
  assert.ok(css.includes('.mob-plus:hover:not(:disabled)'));
});

test('AbsentBar shows red-outlined single bar with day count and ProfileTab displays leave dates via calendar only', () => {
  const commonSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/components/CommonBlocks.tsx'), 'utf8');
  assert.ok(commonSrc.includes('export function AbsentBar'));
  assert.ok(commonSrc.includes('absent-bar'));
  assert.ok(commonSrc.includes("safeCount === 1 ? 'day' : tr(lang, 'days')"));
  assert.equal(commonSrc.includes("full ? 'var(--ab)'"), false, 'Casual/Medical bars must never turn red like Absent');
  assert.equal(commonSrc.includes('is-full'), false);

  const profileSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/components/ProfileTab.tsx'), 'utf8');
  assert.ok(profileSrc.includes('<AbsentBar'));
  assert.equal(profileSrc.includes('LeaveEntryCard'), false, 'ProfileTab should not show the stacked Leave dates list');
  assert.ok(profileSrc.includes('cal-legend'));
  assert.ok(profileSrc.includes('LEAVE_COLORS[rec.t]'));
  assert.ok(profileSrc.includes('<Plus'));
  assert.equal(profileSrc.includes('is-ab'), false);

  const ctrlSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/components/control/ControlTab.tsx'), 'utf8');
  assert.ok(ctrlSrc.includes('<AbsentBar'));
  assert.ok(ctrlSrc.includes('<LeaveBar'));

  const css = fs.readFileSync(path.resolve(process.cwd(), 'src/index.css'), 'utf8');
  assert.ok(css.includes('.absent-bar'));
  assert.ok(css.includes('border-color: var(--ab)'));
  assert.equal(css.includes('.stitch-quota.is-full'), false);
  assert.ok(css.includes('.cal .cal-btn.l:hover:not(:disabled)'));
  assert.ok(css.includes('.cal-legend'));
  assert.ok(css.includes('.cal-detail'));
});
