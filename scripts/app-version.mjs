import { execSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

function parseMajorMinorPatch(rawVersion) {
  const parts = String(rawVersion || '1.0.0')
    .trim()
    .split('.')
    .map((n) => Number.parseInt(n, 10));
  const major = Number.isFinite(parts[0]) && parts[0] >= 0 ? parts[0] : 1;
  const minor = Number.isFinite(parts[1]) && parts[1] >= 0 ? parts[1] : 0;
  const patch = Number.isFinite(parts[2]) && parts[2] >= 0 ? parts[2] : 0;
  return { major, minor, patch };
}

function detectGitCommitCount(rootDir) {
  try {
    const out = execSync('git rev-list --count HEAD', {
      cwd: rootDir,
      stdio: ['ignore', 'pipe', 'ignore'],
    })
      .toString('utf8')
      .trim();
    const count = Number.parseInt(out, 10);
    return Number.isFinite(count) && count > 0 ? count : null;
  } catch {
    return null;
  }
}

export function resolveAppVersionInfo(rootDir = process.cwd()) {
  const pkgPath = path.resolve(rootDir, 'package.json');
  const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf8'));
  const { major, minor, patch } = parseMajorMinorPatch(pkg.version);

  const envBuild = Number.parseInt(process.env.APP_BUILD_NUMBER || process.env.GITHUB_RUN_NUMBER || '', 10);
  const gitCount = detectGitCommitCount(rootDir);

  let build;
  if (Number.isFinite(envBuild) && envBuild > 0 && !gitCount) {
    build = envBuild;
  } else if (gitCount) {
    // Use git commit count so GitHub Pages and APK builds always resolve the exact same version
    build = gitCount;
  } else if (Number.isFinite(envBuild) && envBuild > 0) {
    build = envBuild;
  } else {
    build = patch;
  }

  const version = `${major}.${minor}.${build}`;
  return {
    version,
    build: Math.max(1, build),
    updatedAt: new Date().toISOString(),
  };
}

const isCli = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isCli) {
  const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
  const info = resolveAppVersionInfo(rootDir);
  const arg = process.argv[2] || '--json';
  if (arg === '--version') {
    process.stdout.write(info.version + '\n');
  } else if (arg === '--build') {
    process.stdout.write(String(info.build) + '\n');
  } else {
    process.stdout.write(JSON.stringify(info, null, 2) + '\n');
  }
}
