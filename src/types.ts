export type Lang = 'en' | 'bn';
export type TabId = 'dash' | 'lines' | 'night' | 'prof' | 'list' | 'ctrl';
export type TeamKey = 'c1' | 'c2';
export type Role = '' | 'master' | 'qm' | 'mgr' | 'c1' | 'c2';
export type ControlSubTab = 'leave' | 'q' | 'post' | 'night' | 'notice' | 'team' | 'acc' | 'backup';
export type LeaveType = 'cl' | 'ml' | 'ab';
export type ThemeId =
  | 'auto'
  | 'matcha'
  | 'obsidian'
  | 'sage'
  | 'navy'
  | 'terra'
  | 'velour'
  | 'velvetLight'
  | 'velvetDark';
export type ClockStyle = 'dig' | 'ana';

export interface Notice {
  id: string;
  t: string;
  d: string;
  pin?: boolean;
}

export interface ProfileBase {
  n: string;
  c: string;
  m: string;
  m2?: string;
  ds: string;
  dp: string;
  l: string;
  j: string;
  pin: string;
  encEmail?: string;
}

export interface ManagerProfile extends ProfileBase {
  notices: Notice[];
}

export interface Person {
  id: string;
  n: string;
  c: string;
  m: string;
  m2?: string;
  ds: string;
  dp: string;
  l: string;
  j: string;
  line: number;
  post: string;
  cl: number;
  ml: number;
  ab: number;
  tm?: TeamKey;
}

export interface LeaveLog {
  id: string;
  pid: string;
  t: LeaveType;
  f: string;
  to: string;
  d: number;
}

export interface NightLogRecord {
  id: string;
  d: string;
  ln: number;
  p: string;
  o: string;
  w: string;
  n: string;
}

export interface NightDutyState {
  order: string[];
  hist?: Array<{ id?: string; pid: string; date: string }>;
  log: NightLogRecord[];
}

export interface Team {
  ctrl: ProfileBase;
  people: Person[];
  log: LeaveLog[];
  notices: Notice[];
  nd: NightDutyState;
  lines: [number, number];
}

export interface RotationConfig {
  start: string;
  first: TeamKey;
  wd: number;
  days: number[];
}

export interface Section {
  id: string;
  name: string;
  layout: boolean;
  floor: number;
  factory?: string;
  teams: Record<TeamKey, Team>;
  rot: RotationConfig;
}

export interface Floor {
  n: number;
  mgr: ManagerProfile;
}

export interface BrandConfig {
  n1: string;
  n2: string;
  n3: string;
  tag: string;
  logo: string;
  factories?: string[];
  activeFactory?: string;
}

export interface QuizQuestion {
  id: string;
  cat: 'quality' | 'tape';
  qEn: string;
  qBn?: string;
  optsEn: [string, string, string, string];
  optsBn?: [string, string, string, string];
  ans: number;
  expEn?: string;
  expBn?: string;
}

export interface QualityHubData {
  upd: string;
  master: { pin: string; encEmail?: string };
  brand: BrandConfig;
  sections: Section[];
  floors: Floor[];
  qm: ManagerProfile;
  quizCustom?: QuizQuestion[];
}

export interface NavSnapshot {
  tab: TabId;
  tf: 'all' | TeamKey;
  idx: number;
  q: string;
  cp: ControlSubTab;
  lt: TeamKey;
  ln: number;
  ct: TeamKey;
}
