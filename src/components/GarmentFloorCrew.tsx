import { useEffect, useMemo, useState } from 'react';

/* -------------------------------------------------------------------------- */
/*  Types & math helpers                                                       */
/* -------------------------------------------------------------------------- */

type WalkSegment = {
  kind: 'walk';
  toX: number;
};

type StopSegment = {
  kind: 'stop';
  durationSec: number;
  gesture: 'point' | 'talk';
  paper: boolean;
  faceDir: 1 | -1;
};

type SupervisorSegment = WalkSegment | StopSegment;

interface CompiledSupervisorTrack {
  durStr: string;
  keyTimes: string;
  xVals: string;
  faceVals: string;
  bobVals: string;
  legAVals: string;
  legBVals: string;
  fShoulderVals: string;
  fElbowVals: string;
  bShoulderVals: string;
  bElbowVals: string;
  headVals: string;
  paperOpacityVals: string;
}

interface IKPose {
  ex: number;
  ey: number;
  hx: number;
  hy: number;
}

interface CompiledArmPaths {
  keyTimes: string;
  upperX2: string;
  upperY2: string;
  foreX1: string;
  foreY1: string;
  foreX2: string;
  foreY2: string;
  handX: string;
  handY: string;
  sleeveAngle: string;
  still: IKPose;
}

const r2 = (n: number) => (Math.round(n * 100) / 100).toString();

/**
 * Exact 2-bone inverse kinematics solver.
 * Guarantees upper arm (L1) and forearm (L2) ALWAYS keep fixed human lengths —
 * hands can never stretch or detach across any frame.
 */
function solveArmIK(
  sx: number,
  sy: number,
  tx: number,
  ty: number,
  L1: number,
  L2: number,
  bendSign: 1 | -1,
): IKPose {
  const dx = tx - sx;
  const dy = ty - sy;
  const rawDist = Math.hypot(dx, dy) || 0.001;
  const maxReach = (L1 + L2) * 0.975;
  const minReach = Math.abs(L1 - L2) + 0.8;
  const d = Math.max(minReach, Math.min(maxReach, rawDist));

  const ux = dx / rawDist;
  const uy = dy / rawDist;
  const hx = sx + ux * d;
  const hy = sy + uy * d;

  const a = (L1 * L1 - L2 * L2 + d * d) / (2 * d);
  const hSq = Math.max(0, L1 * L1 - a * a);
  const h = Math.sqrt(hSq);

  const px = sx + ux * a;
  const py = sy + uy * a;

  // Perpendicular vector pointing downward when character faces right
  const ex = px - uy * h * bendSign;
  const ey = py + ux * h * bendSign;

  return { ex, ey, hx, hy };
}

function buildIKArmTrack(
  sx: number,
  sy: number,
  L1: number,
  L2: number,
  bendSign: 1 | -1,
  keyframes: ReadonlyArray<{ t: number; tx: number; ty: number }>,
): CompiledArmPaths {
  const poses = keyframes.map((kf) => ({
    t: kf.t,
    ...solveArmIK(sx, sy, kf.tx, kf.ty, L1, L2, bendSign),
  }));

  const sleeveDeg = (p: IKPose) =>
    (Math.atan2(p.ey - sy, p.ex - sx) * 180) / Math.PI - 90;

  return {
    keyTimes: poses.map((p) => p.t.toString()).join(';'),
    upperX2: poses.map((p) => r2(p.ex)).join(';'),
    upperY2: poses.map((p) => r2(p.ey)).join(';'),
    foreX1: poses.map((p) => r2(p.ex)).join(';'),
    foreY1: poses.map((p) => r2(p.ey)).join(';'),
    foreX2: poses.map((p) => r2(p.hx)).join(';'),
    foreY2: poses.map((p) => r2(p.hy)).join(';'),
    handX: poses.map((p) => r2(p.hx)).join(';'),
    handY: poses.map((p) => r2(p.hy)).join(';'),
    sleeveAngle: poses.map((p) => r2(sleeveDeg(p))).join(';'),
    still: poses[0],
  };
}

/* -------------------------------------------------------------------------- */
/*  Supervisor timeline compiler (segments -> SMIL keyframes)                  */
/* -------------------------------------------------------------------------- */

const WALK_SPEED_UNITS_PER_SEC = 12;
const STEP_PERIOD_SEC = 0.4;

function compileSupervisorTrack(
  startX: number,
  initialDir: 1 | -1,
  segments: SupervisorSegment[],
): CompiledSupervisorTrack {
  type Frame = {
    t: number;
    x: number;
    dir: 1 | -1;
    bob: number;
    legA: number;
    legB: number;
    fShoulder: number;
    fElbow: number;
    bShoulder: number;
    bElbow: number;
    head: number;
    paper: number;
  };

  const frames: Frame[] = [];
  let t = 0;
  let curX = startX;
  let curDir: 1 | -1 = initialDir;

  const push = (f: Omit<Frame, 't'>, time: number) => {
    const prev = frames[frames.length - 1];
    if (prev && Math.abs(prev.t - time) < 0.001) {
      frames[frames.length - 1] = { t: time, ...f };
      return;
    }
    frames.push({ t: time, ...f });
  };

  push(
    {
      x: curX,
      dir: curDir,
      bob: 0,
      legA: 0,
      legB: 0,
      fShoulder: 0,
      fElbow: -12,
      bShoulder: 0,
      bElbow: -10,
      head: 0,
      paper: 0,
    },
    0,
  );

  for (const seg of segments) {
    if (seg.kind === 'walk') {
      const dist = Math.abs(seg.toX - curX);
      if (dist < 0.5) continue;
      const dir: 1 | -1 = seg.toX >= curX ? 1 : -1;
      curDir = dir;
      const dur = dist / WALK_SPEED_UNITS_PER_SEC;
      const halfSteps = Math.max(2, Math.round(dur / (STEP_PERIOD_SEC / 2)));
      const fromX = curX;

      push(
        {
          x: fromX,
          dir,
          bob: 0,
          legA: 0,
          legB: 0,
          fShoulder: 0,
          fElbow: -14,
          bShoulder: 0,
          bElbow: -12,
          head: 0,
          paper: 0,
        },
        t + 0.01,
      );

      for (let i = 1; i <= halfSteps; i++) {
        const frac = i / halfSteps;
        const stepTime = t + dur * frac;
        const x = fromX + (seg.toX - fromX) * frac;
        const isPeak = i % 2 === 1;
        const swingSign = Math.floor((i - 1) / 2) % 2 === 0 ? 1 : -1;
        const endFade = i === halfSteps ? 0 : 1;
        const legSwing = isPeak ? 20 * swingSign * endFade : 0;
        const armSwing = isPeak ? -19 * swingSign * endFade : 0;
        const bob = isPeak ? -1.15 : 0;

        push(
          {
            x,
            dir,
            bob,
            legA: legSwing,
            legB: -legSwing,
            fShoulder: armSwing,
            fElbow: isPeak ? -20 : -12,
            bShoulder: -armSwing,
            bElbow: isPeak ? -18 : -10,
            head: isPeak ? -1.5 : 0,
            paper: 0,
          },
          stepTime,
        );
      }

      t += dur;
      curX = seg.toX;
    } else {
      const dur = Math.max(1.2, seg.durationSec);
      curDir = seg.faceDir;
      const paperVal = seg.paper ? 1 : 0;
      const ticks = Math.max(4, Math.round(dur / 0.55));
      for (let i = 0; i <= ticks; i++) {
        const frac = i / ticks;
        const st = t + dur * frac + (i === 0 ? 0.01 : 0);
        const wave = Math.sin(frac * Math.PI * 2 * Math.max(1, Math.round(dur / 1.4)));
        if (seg.gesture === 'point') {
          // Pointing arm raises cleanly forward; when holding paper, back arm holds clipboard up
          push(
            {
              x: curX,
              dir: curDir,
              bob: 0,
              legA: 0,
              legB: 0,
              fShoulder: -70 + wave * 4,
              fElbow: -12 + wave * 4,
              bShoulder: seg.paper ? -38 : 6,
              bElbow: seg.paper ? -52 : -10,
              head: 4 + wave * 2.2,
              paper: paperVal,
            },
            st,
          );
        } else {
          // Talking gesture with bent elbow + head nods
          push(
            {
              x: curX,
              dir: curDir,
              bob: 0,
              legA: 0,
              legB: 0,
              fShoulder: -38 + wave * 10,
              fElbow: -42 + wave * 10,
              bShoulder: seg.paper ? -36 : -14 - wave * 6,
              bElbow: seg.paper ? -50 : -26 - wave * 8,
              head: 3 + wave * 5,
              paper: paperVal,
            },
            st,
          );
        }
      }
      t += dur;
    }
  }

  // Smooth loop return to startX
  if (Math.abs(curX - startX) > 0.5) {
    const dir: 1 | -1 = startX >= curX ? 1 : -1;
    const dist = Math.abs(startX - curX);
    const dur = dist / WALK_SPEED_UNITS_PER_SEC;
    const halfSteps = Math.max(2, Math.round(dur / (STEP_PERIOD_SEC / 2)));
    const fromX = curX;
    push(
      {
        x: fromX,
        dir,
        bob: 0,
        legA: 0,
        legB: 0,
        fShoulder: 0,
        fElbow: -12,
        bShoulder: 0,
        bElbow: -10,
        head: 0,
        paper: 0,
      },
      t + 0.01,
    );
    for (let i = 1; i <= halfSteps; i++) {
      const frac = i / halfSteps;
      const isPeak = i % 2 === 1;
      const swingSign = Math.floor((i - 1) / 2) % 2 === 0 ? 1 : -1;
      const endFade = i === halfSteps ? 0 : 1;
      const legSwing = isPeak ? 20 * swingSign * endFade : 0;
      const armSwing = isPeak ? -19 * swingSign * endFade : 0;
      push(
        {
          x: fromX + (startX - fromX) * frac,
          dir,
          bob: isPeak ? -1.15 : 0,
          legA: legSwing,
          legB: -legSwing,
          fShoulder: armSwing,
          fElbow: isPeak ? -20 : -12,
          bShoulder: -armSwing,
          bElbow: isPeak ? -18 : -10,
          head: isPeak ? -1.5 : 0,
          paper: 0,
        },
        t + dur * frac,
      );
    }
    t += dur;
  }

  const totalDur = Math.max(1, t);
  let lastKt = -1;
  const keyTimes = frames
    .map((f, idx) => {
      if (idx === 0) {
        lastKt = 0;
        return '0';
      }
      if (idx === frames.length - 1) return '1';
      let kt = Math.min(0.99999, Math.max(lastKt + 0.00001, f.t / totalDur));
      kt = Number(kt.toFixed(5));
      if (kt <= lastKt) kt = Number(Math.min(0.99999, lastKt + 0.00001).toFixed(5));
      lastKt = kt;
      return kt.toString();
    })
    .join(';');

  return {
    durStr: `${totalDur.toFixed(2)}s`,
    keyTimes,
    xVals: frames.map((f) => `${r2(f.x)} 0`).join(';'),
    faceVals: frames.map((f) => `${f.dir} 1`).join(';'),
    bobVals: frames.map((f) => `0 ${r2(f.bob)}`).join(';'),
    legAVals: frames.map((f) => r2(f.legA)).join(';'),
    legBVals: frames.map((f) => r2(f.legB)).join(';'),
    fShoulderVals: frames.map((f) => r2(f.fShoulder)).join(';'),
    fElbowVals: frames.map((f) => r2(f.fElbow)).join(';'),
    bShoulderVals: frames.map((f) => r2(f.bShoulder)).join(';'),
    bElbowVals: frames.map((f) => r2(f.bElbow)).join(';'),
    headVals: frames.map((f) => r2(f.head)).join(';'),
    paperOpacityVals: frames.map((f) => String(f.paper)).join(';'),
  };
}

// Supervisor 1 (black hair, starts left, loop ~44s)
const SUP1_SEGMENTS: SupervisorSegment[] = [
  { kind: 'walk', toX: 58 },
  { kind: 'stop', durationSec: 2.8, gesture: 'point', paper: false, faceDir: -1 },
  { kind: 'walk', toX: 114 },
  { kind: 'stop', durationSec: 3.0, gesture: 'talk', paper: true, faceDir: 1 },
  { kind: 'walk', toX: 170 },
  { kind: 'stop', durationSec: 3.0, gesture: 'point', paper: true, faceDir: -1 },
  { kind: 'walk', toX: 212 },
  { kind: 'stop', durationSec: 2.8, gesture: 'talk', paper: false, faceDir: -1 },
  { kind: 'walk', toX: 18 },
];

// Supervisor 2 (grey hair, starts right, loop ~47s)
const SUP2_SEGMENTS: SupervisorSegment[] = [
  { kind: 'walk', toX: 208 },
  { kind: 'stop', durationSec: 3.2, gesture: 'talk', paper: true, faceDir: 1 },
  { kind: 'walk', toX: 150 },
  { kind: 'stop', durationSec: 3.0, gesture: 'point', paper: false, faceDir: -1 },
  { kind: 'walk', toX: 94 },
  { kind: 'stop', durationSec: 3.2, gesture: 'point', paper: true, faceDir: -1 },
  { kind: 'walk', toX: 58 },
  { kind: 'stop', durationSec: 2.4, gesture: 'talk', paper: false, faceDir: 1 },
  { kind: 'walk', toX: 270 },
];

/* -------------------------------------------------------------------------- */
/*  Fixed palette (never changes with theme)                                   */
/* -------------------------------------------------------------------------- */

const FIXED = {
  skin1: '#EAB992',
  skin2: '#CE9670',
  skinMan1: '#DFAD86',
  skinMan2: '#E4B38C',
  skinSup1: '#DCAA82',
  skinSup2: '#CFA07D',
  hairBrown: '#3A2317',
  hairBlack: '#16161B',
  hairGrey: '#8B95A6',
  shoe: '#26211E',
  belt: '#3D2719',
  buckle: '#E7C37A',
  tableTop: '#E2E8F0',
  tableEdge: '#B4C0D0',
  tableLeg: '#536073',
  chair: '#566275',
  chairDark: '#3E4857',
  shirt: '#E8F2FC',
  shirtShade: '#C8DDF2',
  shirtLine: '#8FB0D4',
  shirtLabel: '#E6B85C',
  pants: '#4E7299',
  pantsDark: '#2F4C6E',
  tape: '#FFB224',
  tapeTick: '#4A3104',
  cap: '#14161B',
  tick: '#22C55E',
  paper: '#FFFFFF',
  paperEdge: '#CBD5E1',
  paperLine: '#1D4ED8',
  glasses: '#1E293B',
  clipboard: '#8C5B32',
};

function usePrefersReducedMotion(): boolean {
  const [reduced, setReduced] = useState<boolean>(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return false;
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  });

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const onChange = (e: MediaQueryListEvent) => setReduced(e.matches);
    setReduced(mq.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  return reduced;
}

/* -------------------------------------------------------------------------- */
/*  Reusable articulated arm component (fixed-length 2-bone IK)                */
/* -------------------------------------------------------------------------- */

function IKArm({
  sx,
  sy,
  track,
  skinColor,
  sleeveColor,
  sleeveLen = 4.6,
  strokeWidth = 3.1,
  dur,
  begin,
  reduced,
  dim = false,
}: {
  sx: number;
  sy: number;
  track: CompiledArmPaths;
  skinColor: string;
  sleeveColor: string;
  sleeveLen?: number;
  strokeWidth?: number;
  dur: string;
  begin?: string;
  reduced: boolean;
  dim?: boolean;
}) {
  const s = track.still;
  const stillAngle = (Math.atan2(s.ey - sy, s.ex - sx) * 180) / Math.PI - 90;

  return (
    <g opacity={dim ? 0.92 : 1}>
      {/* Upper arm */}
      <line
        x1={sx}
        y1={sy}
        x2={r2(s.ex)}
        y2={r2(s.ey)}
        stroke={skinColor}
        strokeWidth={strokeWidth}
        strokeLinecap="round"
      >
        {!reduced ? (
          <>
            <animate
              attributeName="x2"
              values={track.upperX2}
              keyTimes={track.keyTimes}
              dur={dur}
              begin={begin}
              repeatCount="indefinite"
            />
            <animate
              attributeName="y2"
              values={track.upperY2}
              keyTimes={track.keyTimes}
              dur={dur}
              begin={begin}
              repeatCount="indefinite"
            />
          </>
        ) : null}
      </line>
      {/* Forearm */}
      <line
        x1={r2(s.ex)}
        y1={r2(s.ey)}
        x2={r2(s.hx)}
        y2={r2(s.hy)}
        stroke={skinColor}
        strokeWidth={strokeWidth - 0.35}
        strokeLinecap="round"
      >
        {!reduced ? (
          <>
            <animate
              attributeName="x1"
              values={track.foreX1}
              keyTimes={track.keyTimes}
              dur={dur}
              begin={begin}
              repeatCount="indefinite"
            />
            <animate
              attributeName="y1"
              values={track.foreY1}
              keyTimes={track.keyTimes}
              dur={dur}
              begin={begin}
              repeatCount="indefinite"
            />
            <animate
              attributeName="x2"
              values={track.foreX2}
              keyTimes={track.keyTimes}
              dur={dur}
              begin={begin}
              repeatCount="indefinite"
            />
            <animate
              attributeName="y2"
              values={track.foreY2}
              keyTimes={track.keyTimes}
              dur={dur}
              begin={begin}
              repeatCount="indefinite"
            />
          </>
        ) : null}
      </line>
      {/* Rounded hand */}
      <circle cx={r2(s.hx)} cy={r2(s.hy)} r="1.55" fill={skinColor}>
        {!reduced ? (
          <>
            <animate
              attributeName="cx"
              values={track.handX}
              keyTimes={track.keyTimes}
              dur={dur}
              begin={begin}
              repeatCount="indefinite"
            />
            <animate
              attributeName="cy"
              values={track.handY}
              keyTimes={track.keyTimes}
              dur={dur}
              begin={begin}
              repeatCount="indefinite"
            />
          </>
        ) : null}
      </circle>
      {/* Sleeve cuff anchored at shoulder and oriented along upper arm */}
      <g transform={`translate(${sx}, ${sy})`}>
        <g transform={`rotate(${r2(stillAngle)})`}>
          {!reduced ? (
            <animateTransform
              attributeName="transform"
              type="rotate"
              values={track.sleeveAngle}
              keyTimes={track.keyTimes}
              dur={dur}
              begin={begin}
              repeatCount="indefinite"
            />
          ) : null}
          <rect
            x={-(strokeWidth + 1.1) / 2}
            y="-1.3"
            width={strokeWidth + 1.1}
            height={sleeveLen}
            rx="2"
            fill={sleeveColor}
          />
        </g>
      </g>
    </g>
  );
}

/* -------------------------------------------------------------------------- */
/*  Precomputed IK tracks for scenes 1, 2, 3                                   */
/* -------------------------------------------------------------------------- */

// Girl local coords: standing at x=0, facing right, shoulder=(2.1, 29.8)
// Table left edge relative to girl center (girl at 21.5, table left at 28) => x=6.5, top y=40
// Garment lifts between x=11.5..19.5 relative to girl center, y=28..39
const GIRL_STEADY_ARM = buildIKArmTrack(1.8, 29.8, 6.8, 6.6, 1, [
  { t: 0, tx: 10.6, ty: 38.8 },
  { t: 0.5, tx: 10.8, ty: 38.8 },
  { t: 1, tx: 10.6, ty: 38.8 },
]);

const GIRL_WORK_ARM = buildIKArmTrack(2.2, 29.8, 7.8, 7.6, 1, [
  { t: 0, tx: 12.2, ty: 37.8 },
  { t: 0.14, tx: 16.0, ty: 37.2 },
  { t: 0.24, tx: 13.8, ty: 33.4 },
  { t: 0.30, tx: 12.4, ty: 29.4 },
  { t: 0.36, tx: 13.2, ty: 35.8 },
  { t: 0.48, tx: 12.2, ty: 37.8 },
  { t: 0.62, tx: 16.0, ty: 37.2 },
  { t: 0.72, tx: 13.8, ty: 33.4 },
  { t: 0.78, tx: 12.4, ty: 29.4 },
  { t: 0.84, tx: 13.2, ty: 35.8 },
  { t: 1, tx: 12.2, ty: 37.8 },
]);

// Measuring man local coords: standing at x=0 (world x=25), shoulder=(2.0, 29.8)
// Table starts world x=29 (local x=4), shirt tape case world x=34 (local x=9)
// Hand slides along shirt/pants local x=11.5..18.5, y=36.8
const MEASURE_BACK_ARM = buildIKArmTrack(1.5, 29.8, 6.8, 6.5, 1, [
  { t: 0, tx: 8.6, ty: 38.2 },
  { t: 0.5, tx: 8.6, ty: 38.2 },
  { t: 1, tx: 8.6, ty: 38.2 },
]);

const MEASURE_WORK_ARM = buildIKArmTrack(2.2, 29.8, 9.2, 9.0, 1, [
  { t: 0, tx: 11.4, ty: 36.8 },
  { t: 0.5, tx: 18.2, ty: 36.8 },
  { t: 1, tx: 11.4, ty: 36.8 },
]);

// Seated report writer local coords: anchored at x=0 (world x=28), shoulder=(2.2, 30.2)
// Paper sits at local x=10.5..24, top y=33..38
const REPORT_BACK_ARM = buildIKArmTrack(1.4, 30.4, 6.8, 6.5, 1, [
  { t: 0, tx: 9.8, ty: 38.8 },
  { t: 0.5, tx: 9.8, ty: 38.8 },
  { t: 1, tx: 9.8, ty: 38.8 },
]);

const REPORT_WRITE_KF = [
  { t: 0, tx: 12.2, ty: 34.4 },
  { t: 0.2, tx: 18.8, ty: 34.4 },
  { t: 0.24, tx: 12.2, ty: 36.1 },
  { t: 0.44, tx: 18.8, ty: 36.1 },
  { t: 0.48, tx: 12.2, ty: 37.8 },
  { t: 0.66, tx: 17.6, ty: 37.8 },
  { t: 0.84, tx: 12.2, ty: 34.4 },
  { t: 1, tx: 12.2, ty: 34.4 },
];

const REPORT_WORK_ARM = buildIKArmTrack(2.2, 30.2, 9.5, 9.2, 1, REPORT_WRITE_KF);
const REPORT_PEN_BASE = REPORT_WRITE_KF.map((kf) => ({
  t: kf.t,
  ...solveArmIK(2.2, 30.2, kf.tx, kf.ty, 9.5, 9.2, 1),
}));

/* -------------------------------------------------------------------------- */
/*  Garment silhouettes (recognizable shapes, front & back)                    */
/* -------------------------------------------------------------------------- */

function ShirtFront() {
  return (
    <g>
      <path
        d="M-5.2 -7.2 L-9.2 -4.2 L-7.2 -0.8 L-5.2 -2.2 L-5.2 7.4 L5.2 7.4 L5.2 -2.2 L7.2 -0.8 L9.2 -4.2 L5.2 -7.2 L2.6 -7.2 Q0 -4.8 -2.6 -7.2 Z"
        fill={FIXED.shirt}
      />
      <path d="M-2.7 -7.2 Q0 -4.6 2.7 -7.2 L1.8 -5.4 L0 -4.2 L-1.8 -5.4 Z" fill={FIXED.shirtShade} />
      <line x1="0" y1="-4.4" x2="0" y2="7.2" stroke={FIXED.shirtLine} strokeWidth="0.65" />
      <circle cx="0" cy="-2.2" r="0.55" fill={FIXED.shirtLine} />
      <circle cx="0" cy="0.6" r="0.55" fill={FIXED.shirtLine} />
      <circle cx="0" cy="3.4" r="0.55" fill={FIXED.shirtLine} />
    </g>
  );
}

function ShirtBack() {
  return (
    <g>
      <path
        d="M-5.2 -7.2 L-9.2 -4.2 L-7.2 -0.8 L-5.2 -2.2 L-5.2 7.4 L5.2 7.4 L5.2 -2.2 L7.2 -0.8 L9.2 -4.2 L5.2 -7.2 Z"
        fill={FIXED.shirt}
      />
      {/* Neck band */}
      <path d="M-2.8 -7.2 Q0 -5.6 2.8 -7.2 L2.8 -6.1 Q0 -4.8 -2.8 -6.1 Z" fill={FIXED.shirtShade} />
      {/* Label */}
      <rect x="-1.4" y="-5.1" width="2.8" height="1.25" rx="0.25" fill={FIXED.shirtLabel} />
      {/* Yoke seam */}
      <line x1="-5.2" y1="-2.2" x2="5.2" y2="-2.2" stroke={FIXED.shirtLine} strokeWidth="0.7" />
    </g>
  );
}

function PantsFront() {
  return (
    <g>
      <path
        d="M-5.8 -7.6 L5.8 -7.6 L6.4 7.4 L1.6 7.4 L0 0.2 L-1.6 7.4 L-6.4 7.4 Z"
        fill={FIXED.pants}
      />
      {/* Waistband */}
      <rect x="-5.8" y="-7.6" width="11.6" height="2.2" rx="0.5" fill={FIXED.pantsDark} />
      {/* Button & fly */}
      <circle cx="0" cy="-6.5" r="0.55" fill={FIXED.buckle} />
      <line x1="0" y1="-5.4" x2="0" y2="-0.2" stroke={FIXED.pantsDark} strokeWidth="0.85" />
    </g>
  );
}

function PantsBack() {
  return (
    <g>
      <path
        d="M-5.8 -7.6 L5.8 -7.6 L6.4 7.4 L1.6 7.4 L0 0.2 L-1.6 7.4 L-6.4 7.4 Z"
        fill={FIXED.pants}
      />
      {/* Waistband & yoke seam */}
      <rect x="-5.8" y="-7.6" width="11.6" height="2.0" rx="0.5" fill={FIXED.pantsDark} />
      <path d="M-5.8 -4.4 Q0 -2.6 5.8 -4.4" fill="none" stroke={FIXED.pantsDark} strokeWidth="0.75" />
      {/* Two back pockets */}
      <path d="M-4.6 -3.0 L-1.0 -3.0 L-1.0 -0.4 L-2.8 0.5 L-4.6 -0.4 Z" fill={FIXED.pantsDark} />
      <path d="M1.0 -3.0 L4.6 -3.0 L4.6 -0.4 L2.8 0.5 L1.0 -0.4 Z" fill={FIXED.pantsDark} />
    </g>
  );
}

function CheckBadge({ x, y, begin, reduced }: { x: number; y: number; begin?: string; reduced: boolean }) {
  return (
    <g transform={`translate(${x}, ${y})`} opacity="0">
      {!reduced ? (
        <>
          <animate
            attributeName="opacity"
            values="0;0;1;1;0;0;1;1;0;0"
            keyTimes="0;0.33;0.36;0.45;0.48;0.80;0.83;0.92;0.95;1"
            dur="10s"
            begin={begin}
            repeatCount="indefinite"
          />
          <animateTransform
            attributeName="transform"
            type="translate"
            values={`${x} ${y + 2};${x} ${y + 2};${x} ${y - 2.5};${x} ${y - 2.5};${x} ${y + 2};${x} ${y + 2};${x} ${y - 2.5};${x} ${y - 2.5};${x} ${y + 2};${x} ${y + 2}`}
            keyTimes="0;0.33;0.36;0.45;0.48;0.80;0.83;0.92;0.95;1"
            dur="10s"
            begin={begin}
            repeatCount="indefinite"
          />
        </>
      ) : null}
      <circle cx="0" cy="0" r="4.3" fill={FIXED.tick} />
      <path
        d="M-1.9 0.15 L-0.4 1.65 L2.1 -1.4"
        fill="none"
        stroke="#FFFFFF"
        strokeWidth="1.45"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </g>
  );
}

/* -------------------------------------------------------------------------- */
/*  SCENE 1 — Two girls checking garments (10s loops, offset -3.2s)            */
/* -------------------------------------------------------------------------- */

function GirlFigure({
  x,
  flip,
  skin,
  hair,
  gownVar,
  begin,
  reduced,
}: {
  x: number;
  flip: boolean;
  skin: string;
  hair: string;
  gownVar: string;
  begin?: string;
  reduced: boolean;
}) {
  return (
    <g transform={`translate(${x}, 0)${flip ? ' scale(-1, 1)' : ''}`}>
      {/* Shoes peeking neatly below gown hem */}
      <ellipse cx="-1.2" cy="61.6" rx="3.0" ry="1.45" fill={FIXED.shoe} />
      <ellipse cx="3.8" cy="61.6" rx="3.2" ry="1.45" fill={FIXED.shoe} />

      {/* Back steadying arm */}
      <IKArm
        sx={1.8}
        sy={29.8}
        track={GIRL_STEADY_ARM}
        skinColor={skin}
        sleeveColor={gownVar}
        sleeveLen={4.2}
        strokeWidth={2.9}
        dur="10s"
        begin={begin}
        reduced={reduced}
        dim
      />

      {/* Flowing long A-line gown: skirt + drape shadow + cinched waist + fitted bodice */}
      <path
        d="M-2.8 39.2 L3.4 39.2 Q6.6 50 8.2 60.2 Q1.2 62.0 -6.8 60.2 Q-5.2 49.5 -2.8 39.2 Z"
        fill={gownVar}
      />
      {/* Subtle skirt drape fold for depth */}
      <path
        d="M-1.2 40.5 Q-3.2 51 -4.4 60.0 L-1.8 60.6 Q-0.8 51 0.4 40.5 Z"
        fill="rgba(0,0,0,0.09)"
      />
      {/* Waistband */}
      <rect x="-3.4" y="37.4" width="7.2" height="2.2" rx="1.1" fill="rgba(0,0,0,0.16)" />
      {/* Fitted bodice */}
      <path
        d="M-2.6 27.6 Q0.4 26.8 3.2 27.8 L3.6 37.8 L-3.2 37.8 Z"
        fill={gownVar}
      />

      {/* Neck + head + swaying long hair */}
      <g transform="translate(0.5, 26.4)">
        <g>
          {!reduced ? (
            <animateTransform
              attributeName="transform"
              type="rotate"
              values="0;6;10;5;8;3;0"
              keyTimes="0;0.18;0.30;0.48;0.66;0.82;1"
              dur="10s"
              begin={begin}
              repeatCount="indefinite"
            />
          ) : null}
          {/* Long hair behind head swaying smoothly */}
          <g transform="translate(-3.4, -4.4)">
            <g>
              {!reduced ? (
                <animateTransform
                  attributeName="transform"
                  type="rotate"
                  values="-4 2 0;9 2 0;-2 2 0;8 2 0;-4 2 0"
                  keyTimes="0;0.25;0.5;0.75;1"
                  dur="10s"
                  begin={begin}
                  repeatCount="indefinite"
                />
              ) : null}
              <path
                d="M-2.4 0.5 Q-5.6 8.5 -3.0 16.5 Q0.8 17.6 2.6 12.2 Q2.4 5.5 2.0 0 Z"
                fill={hair}
              />
            </g>
          </g>
          <rect x="-1.45" y="-1.8" width="2.9" height="3.8" rx="1.1" fill={skin} />
          <ellipse cx="0.6" cy="-5.2" rx="4.7" ry="4.9" fill={skin} />
          <path
            d="M-4.3 -5.6 Q-3.8 -11.0 1.8 -10.3 Q5.4 -9.5 5.0 -5.6 Q1.4 -7.8 -1.8 -6.4 Z"
            fill={hair}
          />
          <circle cx="3.0" cy="-5.0" r="0.65" fill="#1F1916" />
        </g>
      </g>

      {/* Working articulated front arm */}
      <IKArm
        sx={2.2}
        sy={29.8}
        track={GIRL_WORK_ARM}
        skinColor={skin}
        sleeveColor={gownVar}
        sleeveLen={4.4}
        strokeWidth={3.0}
        dur="10s"
        begin={begin}
        reduced={reduced}
      />
    </g>
  );
}

function FlippingGarment({
  x,
  y,
  begin,
  reduced,
  front,
  back,
}: {
  x: number;
  y: number;
  begin?: string;
  reduced: boolean;
  front: React.ReactNode;
  back: React.ReactNode;
}) {
  // Lies angled low on the table (scaleY ~0.35), lifts upright while inspecting & flipping edge-on
  return (
    <g transform={`translate(${x}, ${y})`}>
      <g>
        {!reduced ? (
          <animateTransform
            attributeName="transform"
            type="translate"
            values="0 0;0 0;0 -8.5;0 -9.2;0 -8.5;0 0;0 0;0 -8.5;0 -9.2;0 -8.5;0 0;0 0"
            keyTimes="0;0.18;0.24;0.29;0.34;0.42;0.66;0.72;0.77;0.82;0.90;1"
            dur="10s"
            begin={begin}
            repeatCount="indefinite"
          />
        ) : null}
        <g transform="scale(1, 0.34)">
          {!reduced ? (
            <animateTransform
              attributeName="transform"
              type="scale"
              values="1 0.36;1 0.36;0.96 0.96;0.06 0.96;0.96 0.96;1 0.36;1 0.36;0.96 0.96;0.06 0.96;0.96 0.96;1 0.36;1 0.36"
              keyTimes="0;0.18;0.24;0.29;0.34;0.42;0.66;0.72;0.77;0.82;0.90;1"
              dur="10s"
              begin={begin}
              repeatCount="indefinite"
            />
          ) : null}
          <g>
            {!reduced ? (
              <animate
                attributeName="opacity"
                values="1;1;0;0;0;1;1"
                keyTimes="0;0.285;0.295;0.765;0.775;0.785;1"
                dur="10s"
                begin={begin}
                repeatCount="indefinite"
              />
            ) : null}
            {front}
          </g>
          <g opacity="0">
            {!reduced ? (
              <animate
                attributeName="opacity"
                values="0;0;1;1;1;0;0"
                keyTimes="0;0.285;0.295;0.765;0.775;0.785;1"
                dur="10s"
                begin={begin}
                repeatCount="indefinite"
              />
            ) : null}
            {back}
          </g>
        </g>
      </g>
    </g>
  );
}

function GirlsCheckingScene({ reduced }: { reduced: boolean }) {
  return (
    <svg className="crew-scene" viewBox="0 0 96 64" aria-hidden="true">
      {/* Modern sleek table */}
      <rect x="31" y="42.5" width="3.2" height="20.5" rx="1.2" fill={FIXED.tableLeg} />
      <rect x="61.8" y="42.5" width="3.2" height="20.5" rx="1.2" fill={FIXED.tableLeg} />
      <rect x="27" y="40" width="42" height="3.2" rx="1.4" fill={FIXED.tableTop} />
      <rect x="27" y="41.8" width="42" height="1.4" rx="0.6" fill={FIXED.tableEdge} />

      {/* Two girls standing close to opposite sides of the table */}
      <GirlFigure
        x={21.5}
        flip={false}
        skin={FIXED.skin1}
        hair={FIXED.hairBrown}
        gownVar="var(--crew-gown)"
        reduced={reduced}
      />
      <GirlFigure
        x={74.5}
        flip={true}
        skin={FIXED.skin2}
        hair={FIXED.hairBlack}
        gownVar="var(--crew-gown2)"
        begin="-3.2s"
        reduced={reduced}
      />

      {/* Shirt (left) and Pants (right) — lift up cleanly for front/back flip inspection */}
      <FlippingGarment
        x={38.5}
        y={37.6}
        reduced={reduced}
        front={<ShirtFront />}
        back={<ShirtBack />}
      />
      <FlippingGarment
        x={57.5}
        y={37.6}
        begin="-3.2s"
        reduced={reduced}
        front={<PantsFront />}
        back={<PantsBack />}
      />

      {/* Green check ticks pop up after each inspected side */}
      <CheckBadge x={38.5} y={19} reduced={reduced} />
      <CheckBadge x={57.5} y={19} begin="-3.2s" reduced={reduced} />
    </svg>
  );
}

/* -------------------------------------------------------------------------- */
/*  SCENE 2 — Man measuring (2.4s loop, always-black hip-hop cap)              */
/* -------------------------------------------------------------------------- */

function ManMeasuringScene({ reduced }: { reduced: boolean }) {
  return (
    <svg className="crew-scene" viewBox="0 0 96 64" aria-hidden="true">
      {/* Sleek measuring table */}
      <rect x="33" y="42.5" width="3.2" height="20.5" rx="1.2" fill={FIXED.tableLeg} />
      <rect x="77" y="42.5" width="3.2" height="20.5" rx="1.2" fill={FIXED.tableLeg} />
      <rect x="29" y="40" width="55" height="3.2" rx="1.4" fill={FIXED.tableTop} />
      <rect x="29" y="41.8" width="55" height="1.4" rx="0.6" fill={FIXED.tableEdge} />

      {/* Recognizable flat shirt (left) and denim pants (right) laid on table */}
      <g transform="translate(42.5, 37.8) scale(1.02, 0.34)">
        <ShirtFront />
      </g>
      <g transform="translate(65.5, 37.8) scale(1.08, 0.32)">
        <PantsFront />
      </g>

      {/* Yellow measuring tape stretching in sync with hand (2.4s loop) */}
      <rect x="34" y="35.9" width="2.5" height="1.9" rx="0.6" fill={FIXED.tape}>
        {!reduced ? (
          <animate
            attributeName="width"
            values="2.5;9.2;2.5"
            keyTimes="0;0.5;1"
            dur="2.4s"
            repeatCount="indefinite"
          />
        ) : null}
      </rect>
      <line
        x1="34.8"
        y1="36.3"
        x2="36.5"
        y2="36.3"
        stroke={FIXED.tapeTick}
        strokeWidth="1.05"
        strokeDasharray="1 1.8"
      >
        {!reduced ? (
          <animate
            attributeName="x2"
            values="36.2;42.9;36.2"
            keyTimes="0;0.5;1"
            dur="2.4s"
            repeatCount="indefinite"
          />
        ) : null}
      </line>
      {/* Fixed round tape case resting on the shirt */}
      <circle cx="34" cy="36.8" r="2.7" fill={FIXED.tape} />
      <circle cx="34" cy="36.8" r="0.95" fill={FIXED.tapeTick} />

      {/* Man standing close to table, facing right, always-black hip-hop cap */}
      <g transform="translate(25, 0)">
        {/* Back resting arm */}
        <IKArm
          sx={1.5}
          sy={29.8}
          track={MEASURE_BACK_ARM}
          skinColor={FIXED.skinMan1}
          sleeveColor="var(--crew-s1)"
          sleeveLen={4.2}
          strokeWidth={2.9}
          dur="2.4s"
          reduced={reduced}
          dim
        />

        {/* Shoes + distinct trousers legs */}
        <ellipse cx="-1.3" cy="61.6" rx="3.4" ry="1.5" fill={FIXED.shoe} />
        <ellipse cx="4.0" cy="61.6" rx="3.4" ry="1.5" fill={FIXED.shoe} />
        <rect x="-3.4" y="40.2" width="4.1" height="20.6" rx="1.8" fill="var(--crew-p1)" opacity="0.88" />
        <rect x="0.8" y="40.2" width="4.2" height="20.6" rx="1.8" fill="var(--crew-p1)" />

        {/* Belt + buckle */}
        <rect x="-3.8" y="38.2" width="9.2" height="2.3" rx="1" fill={FIXED.belt} />
        <rect x="1.8" y="38.6" width="1.9" height="1.5" rx="0.35" fill={FIXED.buckle} />

        {/* Collared shirt */}
        <path
          d="M-3.5 27.6 Q0.8 26.8 4.4 27.8 L4.8 38.6 L-3.8 38.6 Z"
          fill="var(--crew-s1)"
        />
        <path d="M-0.5 27.6 L3.2 27.6 L1.5 30.4 Z" fill="rgba(255,255,255,0.42)" />

        {/* Head with gentle nod + always-black hip-hop cap */}
        <g transform="translate(0.8, 26.4)">
          <g>
            {!reduced ? (
              <animateTransform
                attributeName="transform"
                type="rotate"
                values="0;5;0"
                keyTimes="0;0.5;1"
                dur="2.4s"
                repeatCount="indefinite"
              />
            ) : null}
            <rect x="-1.5" y="-1.8" width="3.0" height="3.8" rx="1.1" fill={FIXED.skinMan1} />
            <ellipse cx="0.6" cy="-5.2" rx="4.7" ry="4.9" fill={FIXED.skinMan1} />
            <circle cx="3.1" cy="-5.0" r="0.65" fill="#1F1916" />
            {/* Always-black hip-hop cap: domed crown, top button, flat brim pointing right, gold star */}
            <path d="M-4.4 -6.4 Q-4.1 -12.0 1.0 -12.0 Q5.3 -12.0 5.1 -6.4 Z" fill={FIXED.cap} />
            <circle cx="0.6" cy="-12.5" r="0.85" fill={FIXED.cap} />
            <rect x="-0.8" y="-7.3" width="9.8" height="1.8" rx="0.9" fill={FIXED.cap} />
            {/* Small gold star logo */}
            <path
              d="M2.4 -9.7 L2.8 -8.8 L3.7 -8.7 L3.0 -8.1 L3.2 -7.2 L2.4 -7.7 L1.6 -7.2 L1.8 -8.1 L1.1 -8.7 L2.0 -8.8 Z"
              fill={FIXED.tape}
            />
          </g>
        </g>

        {/* Articulated measuring arm tracking the yellow tape end */}
        <IKArm
          sx={2.2}
          sy={29.8}
          track={MEASURE_WORK_ARM}
          skinColor={FIXED.skinMan1}
          sleeveColor="var(--crew-s1)"
          sleeveLen={4.6}
          strokeWidth={3.1}
          dur="2.4s"
          reduced={reduced}
        />
      </g>
    </svg>
  );
}

/* -------------------------------------------------------------------------- */
/*  SCENE 3 — Man writing a report (7s loop, glasses, no laptop)               */
/* -------------------------------------------------------------------------- */

function ManReportScene({ reduced }: { reduced: boolean }) {
  const penKt = REPORT_PEN_BASE.map((p) => p.t.toString()).join(';');
  const penX1 = REPORT_PEN_BASE.map((p) => r2(p.hx)).join(';');
  const penY1 = REPORT_PEN_BASE.map((p) => r2(p.hy)).join(';');
  const penX2 = REPORT_PEN_BASE.map((p) => r2(p.hx + 2.4)).join(';');
  const penY2 = REPORT_PEN_BASE.map((p) => r2(p.hy - 3.6)).join(';');
  const p0 = REPORT_PEN_BASE[0];

  return (
    <svg className="crew-scene" viewBox="0 0 96 64" aria-hidden="true">
      {/* Sleek office chair */}
      <rect x="17.5" y="30" width="3.2" height="19.5" rx="1.4" fill={FIXED.chair} />
      <rect x="18" y="45.8" width="14.5" height="3.0" rx="1.4" fill={FIXED.chairDark} />
      <rect x="19" y="48" width="2.6" height="15" rx="1.1" fill={FIXED.chair} />
      <rect x="28.5" y="48" width="2.6" height="15" rx="1.1" fill={FIXED.chair} />

      {/* Sleek desk (no laptop) */}
      <rect x="38" y="42.5" width="3.2" height="20.5" rx="1.2" fill={FIXED.tableLeg} />
      <rect x="75" y="42.5" width="3.2" height="20.5" rx="1.2" fill={FIXED.tableLeg} />
      <rect x="34" y="40" width="48" height="3.2" rx="1.4" fill={FIXED.tableTop} />
      <rect x="34" y="41.8" width="48" height="1.4" rx="0.6" fill={FIXED.tableEdge} />

      {/* Angled white report paper with 3 sequential ink lines synced to pen tip */}
      <g transform="translate(38.5, 32.5)">
        <rect x="0" y="0" width="12.6" height="7.6" rx="1.1" fill={FIXED.paper} />
        <rect x="0" y="6.6" width="12.6" height="1.0" rx="0.4" fill={FIXED.paperEdge} />
        <line
          x1="1.7"
          y1="2.0"
          x2="8.4"
          y2="2.0"
          stroke={FIXED.paperLine}
          strokeWidth="0.95"
          strokeLinecap="round"
          strokeDasharray="6.8"
          strokeDashoffset={reduced ? '0' : '6.8'}
        >
          {!reduced ? (
            <animate
              attributeName="stroke-dashoffset"
              values="6.8;0;0;0;6.8;6.8"
              keyTimes="0;0.2;0.78;0.84;0.88;1"
              dur="7s"
              repeatCount="indefinite"
            />
          ) : null}
        </line>
        <line
          x1="1.7"
          y1="3.8"
          x2="8.4"
          y2="3.8"
          stroke={FIXED.paperLine}
          strokeWidth="0.95"
          strokeLinecap="round"
          strokeDasharray="6.8"
          strokeDashoffset={reduced ? '0' : '6.8'}
        >
          {!reduced ? (
            <animate
              attributeName="stroke-dashoffset"
              values="6.8;6.8;0;0;0;6.8;6.8"
              keyTimes="0;0.24;0.44;0.78;0.84;0.88;1"
              dur="7s"
              repeatCount="indefinite"
            />
          ) : null}
        </line>
        <line
          x1="1.7"
          y1="5.6"
          x2="7.2"
          y2="5.6"
          stroke={FIXED.paperLine}
          strokeWidth="0.95"
          strokeLinecap="round"
          strokeDasharray="5.6"
          strokeDashoffset={reduced ? '0' : '5.6'}
        >
          {!reduced ? (
            <animate
              attributeName="stroke-dashoffset"
              values="5.6;5.6;0;0;0;5.6;5.6"
              keyTimes="0;0.48;0.66;0.78;0.84;0.88;1"
              dur="7s"
              repeatCount="indefinite"
            />
          ) : null}
        </line>
      </g>

      {/* Seated man right up close to desk, glasses, collared shirt, belt, pants */}
      <g transform="translate(28, 0)">
        {/* Back resting arm */}
        <IKArm
          sx={1.4}
          sy={30.4}
          track={REPORT_BACK_ARM}
          skinColor={FIXED.skinMan2}
          sleeveColor="var(--crew-s2)"
          sleeveLen={4.2}
          strokeWidth={2.9}
          dur="7s"
          reduced={reduced}
          dim
        />

        {/* Shoes */}
        <ellipse cx="13.2" cy="61.6" rx="3.4" ry="1.45" fill={FIXED.shoe} />
        <ellipse cx="17.2" cy="61.6" rx="3.3" ry="1.45" fill={FIXED.shoe} />

        {/* Seated legs: thigh + bent calf */}
        <path
          d="M-2.8 43.2 L10.8 43.2 L12.4 60.4"
          fill="none"
          stroke="var(--crew-p2)"
          strokeWidth="5.0"
          strokeLinecap="round"
          strokeLinejoin="round"
        />

        {/* Belt + buckle */}
        <rect x="-4.4" y="39.4" width="8.8" height="2.2" rx="1" fill={FIXED.belt} />
        <rect x="1.6" y="39.7" width="1.8" height="1.5" rx="0.35" fill={FIXED.buckle} />

        {/* Collared shirt */}
        <path
          d="M-4.2 28.2 Q0 27.4 4.2 28.4 L4.6 39.8 L-4.5 39.8 Z"
          fill="var(--crew-s2)"
        />
        <path d="M-0.8 28.2 L3.0 28.2 L1.2 31.0 Z" fill="rgba(0,0,0,0.12)" />

        {/* Head with glasses + slight nod */}
        <g transform="translate(0.5, 27.0)">
          <g>
            {!reduced ? (
              <animateTransform
                attributeName="transform"
                type="rotate"
                values="4;8;5;9;4"
                keyTimes="0;0.25;0.5;0.75;1"
                dur="7s"
                repeatCount="indefinite"
              />
            ) : null}
            <rect x="-1.45" y="-1.8" width="2.9" height="3.8" rx="1.1" fill={FIXED.skinMan2} />
            <ellipse cx="0.6" cy="-5.2" rx="4.7" ry="4.9" fill={FIXED.skinMan2} />
            <path
              d="M-4.3 -5.8 Q-3.7 -10.9 1.8 -10.2 Q5.2 -9.4 4.9 -6.0 Q1.3 -7.8 -2.0 -6.4 Z"
              fill={FIXED.hairBlack}
            />
            {/* Glasses */}
            <rect
              x="0.8"
              y="-6.5"
              width="4.2"
              height="2.7"
              rx="0.8"
              fill="rgba(220,235,250,0.38)"
              stroke={FIXED.glasses}
              strokeWidth="0.85"
            />
            <line x1="-1.2" y1="-5.3" x2="0.8" y2="-5.3" stroke={FIXED.glasses} strokeWidth="0.75" />
          </g>
        </g>

        {/* Writing articulated arm */}
        <IKArm
          sx={2.2}
          sy={30.2}
          track={REPORT_WORK_ARM}
          skinColor={FIXED.skinMan2}
          sleeveColor="var(--crew-s2)"
          sleeveLen={4.5}
          strokeWidth={3.0}
          dur="7s"
          reduced={reduced}
        />

        {/* Pen gripped directly in hand */}
        <line
          x1={r2(p0.hx)}
          y1={r2(p0.hy)}
          x2={r2(p0.hx + 2.4)}
          y2={r2(p0.hy - 3.6)}
          stroke={FIXED.paperLine}
          strokeWidth="1.35"
          strokeLinecap="round"
        >
          {!reduced ? (
            <>
              <animate attributeName="x1" values={penX1} keyTimes={penKt} dur="7s" repeatCount="indefinite" />
              <animate attributeName="y1" values={penY1} keyTimes={penKt} dur="7s" repeatCount="indefinite" />
              <animate attributeName="x2" values={penX2} keyTimes={penKt} dur="7s" repeatCount="indefinite" />
              <animate attributeName="y2" values={penY2} keyTimes={penKt} dur="7s" repeatCount="indefinite" />
            </>
          ) : null}
        </line>
      </g>
    </svg>
  );
}

/* -------------------------------------------------------------------------- */
/*  OVERLAY — Two walking supervisors with articulated bent elbows & clipboard */
/* -------------------------------------------------------------------------- */

function SupervisorFigure({
  track,
  stillX,
  shirtVar,
  pantsVar,
  tieVar,
  hairColor,
  skinColor,
  reduced,
}: {
  track: CompiledSupervisorTrack;
  stillX: number;
  shirtVar: string;
  pantsVar: string;
  tieVar: string;
  hairColor: string;
  skinColor: string;
  reduced: boolean;
}) {
  return (
    <g transform={`translate(${stillX}, 0)`}>
      {!reduced ? (
        <animateTransform
          attributeName="transform"
          type="translate"
          values={track.xVals}
          keyTimes={track.keyTimes}
          dur={track.durStr}
          repeatCount="indefinite"
        />
      ) : null}

      {/* Turn to face travel / stop direction */}
      <g>
        {!reduced ? (
          <animateTransform
            attributeName="transform"
            type="scale"
            values={track.faceVals}
            keyTimes={track.keyTimes}
            calcMode="discrete"
            dur={track.durStr}
            repeatCount="indefinite"
          />
        ) : null}

        {/* Vertical step bob */}
        <g>
          {!reduced ? (
            <animateTransform
              attributeName="transform"
              type="translate"
              values={track.bobVals}
              keyTimes={track.keyTimes}
              dur={track.durStr}
              repeatCount="indefinite"
            />
          ) : null}

          {/* Back leg + shoe */}
          <g transform="translate(0, 40.5)">
            <g>
              {!reduced ? (
                <animateTransform
                  attributeName="transform"
                  type="rotate"
                  values={track.legBVals}
                  keyTimes={track.keyTimes}
                  dur={track.durStr}
                  repeatCount="indefinite"
                />
              ) : null}
              <rect x="-2.0" y="0" width="4.0" height="20.4" rx="1.8" fill={pantsVar} opacity="0.86" />
              <ellipse cx="1.0" cy="21.0" rx="3.2" ry="1.45" fill={FIXED.shoe} />
            </g>
          </g>

          {/* Back articulated arm + optional clipboard paper */}
          <g transform="translate(0.2, 28.6)">
            <g>
              {!reduced ? (
                <animateTransform
                  attributeName="transform"
                  type="rotate"
                  values={track.bShoulderVals}
                  keyTimes={track.keyTimes}
                  dur={track.durStr}
                  repeatCount="indefinite"
                />
              ) : null}
              <rect x="-1.45" y="0" width="2.9" height="6.8" rx="1.4" fill={skinColor} />
              <rect x="-2.0" y="-1.0" width="4.0" height="4.4" rx="1.7" fill={shirtVar} opacity="0.92" />
              <g transform="translate(0, 6.2)">
                <g>
                  {!reduced ? (
                    <animateTransform
                      attributeName="transform"
                      type="rotate"
                      values={track.bElbowVals}
                      keyTimes={track.keyTimes}
                      dur={track.durStr}
                      repeatCount="indefinite"
                    />
                  ) : null}
                  <rect x="-1.3" y="-0.6" width="2.6" height="6.6" rx="1.3" fill={skinColor} />
                  <circle cx="0" cy="5.8" r="1.4" fill={skinColor} />
                  {/* Clipboard paper held cleanly when stop has paper: true */}
                  <g opacity="0">
                    {!reduced ? (
                      <animate
                        attributeName="opacity"
                        values={track.paperOpacityVals}
                        keyTimes={track.keyTimes}
                        calcMode="discrete"
                        dur={track.durStr}
                        repeatCount="indefinite"
                      />
                    ) : null}
                    <g transform="translate(-0.8, 5.2) rotate(82)">
                      <rect x="-2.8" y="-3.8" width="5.8" height="7.6" rx="0.9" fill={FIXED.clipboard} />
                      <rect x="-2.0" y="-3.0" width="4.2" height="6.0" rx="0.5" fill={FIXED.paper} />
                      <line x1="-1.1" y1="-1.4" x2="1.3" y2="-1.4" stroke={FIXED.paperLine} strokeWidth="0.6" />
                      <line x1="-1.1" y1="0.3" x2="1.3" y2="0.3" stroke={FIXED.paperLine} strokeWidth="0.6" />
                    </g>
                  </g>
                </g>
              </g>
            </g>
          </g>

          {/* Front leg + shoe */}
          <g transform="translate(0, 40.5)">
            <g>
              {!reduced ? (
                <animateTransform
                  attributeName="transform"
                  type="rotate"
                  values={track.legAVals}
                  keyTimes={track.keyTimes}
                  dur={track.durStr}
                  repeatCount="indefinite"
                />
              ) : null}
              <rect x="-2.0" y="0" width="4.0" height="20.4" rx="1.8" fill={pantsVar} />
              <ellipse cx="1.0" cy="21.0" rx="3.2" ry="1.45" fill={FIXED.shoe} />
            </g>
          </g>

          {/* Belt + buckle + collared shirt + tie + ID badge */}
          <rect x="-4.0" y="38.4" width="8.0" height="2.2" rx="1" fill={FIXED.belt} />
          <rect x="1.5" y="38.8" width="1.7" height="1.4" rx="0.35" fill={FIXED.buckle} />
          <path d="M-3.8 26.8 Q0 26.0 3.8 27.0 L4.2 38.8 L-4.1 38.8 Z" fill={shirtVar} />
          {/* Tie using theme --crew-gown or --crew-s1 */}
          <path d="M1.1 27.8 L2.4 27.8 L2.8 34.8 L1.75 36.4 L0.7 34.8 Z" fill={tieVar} />
          {/* ID card badge */}
          <rect x="-2.6" y="30.8" width="2.8" height="3.6" rx="0.55" fill={FIXED.paper} />
          <rect x="-2.1" y="31.7" width="1.8" height="0.9" rx="0.2" fill="#3B82F6" />

          {/* Head + hair */}
          <g transform="translate(0.5, 25.8)">
            <g>
              {!reduced ? (
                <animateTransform
                  attributeName="transform"
                  type="rotate"
                  values={track.headVals}
                  keyTimes={track.keyTimes}
                  dur={track.durStr}
                  repeatCount="indefinite"
                />
              ) : null}
              <rect x="-1.4" y="-1.8" width="2.8" height="3.6" rx="1.0" fill={skinColor} />
              <ellipse cx="0.5" cy="-5.0" rx="4.5" ry="4.7" fill={skinColor} />
              <path
                d="M-4.2 -5.4 Q-3.6 -10.5 1.8 -9.8 Q5.0 -9.0 4.7 -5.6 Q1.2 -7.4 -1.9 -6.2 Z"
                fill={hairColor}
              />
              <circle cx="2.9" cy="-4.8" r="0.62" fill="#1F1916" />
            </g>
          </g>

          {/* Front articulated arm (swings opposite legs while walking, points/talks when stopped) */}
          <g transform="translate(0.4, 28.6)">
            <g>
              {!reduced ? (
                <animateTransform
                  attributeName="transform"
                  type="rotate"
                  values={track.fShoulderVals}
                  keyTimes={track.keyTimes}
                  dur={track.durStr}
                  repeatCount="indefinite"
                />
              ) : null}
              <rect x="-1.45" y="0" width="2.9" height="6.8" rx="1.4" fill={skinColor} />
              <rect x="-2.0" y="-1.0" width="4.0" height="4.4" rx="1.7" fill={shirtVar} />
              <g transform="translate(0, 6.2)">
                <g>
                  {!reduced ? (
                    <animateTransform
                      attributeName="transform"
                      type="rotate"
                      values={track.fElbowVals}
                      keyTimes={track.keyTimes}
                      dur={track.durStr}
                      repeatCount="indefinite"
                    />
                  ) : null}
                  <rect x="-1.3" y="-0.6" width="2.6" height="6.6" rx="1.3" fill={skinColor} />
                  <circle cx="0" cy="5.8" r="1.4" fill={skinColor} />
                </g>
              </g>
            </g>
          </g>
        </g>
      </g>
    </g>
  );
}

export function GarmentFloorCrew() {
  const reduced = usePrefersReducedMotion();

  const sup1Track = useMemo(() => compileSupervisorTrack(18, 1, SUP1_SEGMENTS), []);
  const sup2Track = useMemo(() => compileSupervisorTrack(270, -1, SUP2_SEGMENTS), []);

  return (
    <div className="crew-strip" aria-hidden="true">
      <div className="crew-scenes">
        <GirlsCheckingScene reduced={reduced} />
        <ManMeasuringScene reduced={reduced} />
        <ManReportScene reduced={reduced} />
      </div>
      <svg className="crew-overlay" viewBox="0 0 288 64" aria-hidden="true">
        <SupervisorFigure
          track={sup1Track}
          stillX={96}
          shirtVar="var(--crew-v1)"
          pantsVar="var(--crew-vp1)"
          tieVar="var(--crew-gown)"
          hairColor={FIXED.hairBlack}
          skinColor={FIXED.skinSup1}
          reduced={reduced}
        />
        <SupervisorFigure
          track={sup2Track}
          stillX={192}
          shirtVar="var(--crew-v2)"
          pantsVar="var(--crew-vp2)"
          tieVar="var(--crew-s1)"
          hairColor={FIXED.hairGrey}
          skinColor={FIXED.skinSup2}
          reduced={reduced}
        />
      </svg>
    </div>
  );
}
