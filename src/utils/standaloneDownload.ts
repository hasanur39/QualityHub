import { isOfflineNetwork } from './cloudSync';

export interface StandaloneDownloadResult {
  ok: boolean;
  status?: number;
  offline?: boolean;
  authExpired?: boolean;
  missingBuild?: boolean;
  invalidPayload?: boolean;
  error?: string;
}

const AI_STUDIO_IFRAME_TAG_RE =
  /<script\b[^>]*\bsrc=["']\/_aistudio-iframe\.js(?:\?[^"']*)?["'][^>]*>\s*<\/script>/gi;

export function sanitizeStandaloneHtmlPayload(html: string): string {
  if (typeof html !== 'string' || !html) return '';
  return html.replace(AI_STUDIO_IFRAME_TAG_RE, '');
}

export function isValidStandaloneHtmlPayload(html: string): boolean {
  if (typeof html !== 'string' || !html) return false;
  if (!html.includes('<html') || !html.includes('QualityHub') || !html.includes('<script')) {
    return false;
  }
  if (/<script[^>]+src=/i.test(html)) return false;
  if (/<link[^>]+rel=["']?stylesheet["']?/i.test(html)) return false;
  return true;
}

export function serializeCleanStandaloneDom(doc: Document): string | null {
  if (!doc?.documentElement) return null;
  const clone = doc.documentElement.cloneNode(true) as HTMLElement;
  clone.removeAttribute('data-qh');
  clone.setAttribute('lang', 'en');

  const root = clone.querySelector('#root');
  if (root) {
    root.innerHTML = '';
  }

  // Strip any third-party injected external scripts or external stylesheets
  clone.querySelectorAll('script[src]').forEach((el) => el.remove());
  clone.querySelectorAll('link[rel~="stylesheet"]').forEach((el) => el.remove());

  const html = `<!doctype html>\n${clone.outerHTML}`;
  return isValidStandaloneHtmlPayload(html) ? html : null;
}

export function isStandaloneRuntimeEnvironment(): boolean {
  if (typeof __STANDALONE_HTML__ !== 'undefined' && __STANDALONE_HTML__) {
    return true;
  }
  if (
    typeof window !== 'undefined' &&
    (window.location?.protocol === 'file:' || window.location?.protocol === 'content:')
  ) {
    return true;
  }
  return false;
}

function triggerHtmlFileDownload(html: string): void {
  const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'index.html';
  a.rel = 'noopener';
  a.style.display = 'none';
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

async function readApiErrorText(res: Response): Promise<string> {
  try {
    const raw = await res.text();
    if (raw.trim().startsWith('{')) {
      const parsed = JSON.parse(raw) as { error?: string };
      return parsed.error || '';
    }
    return raw.trim();
  } catch {
    return '';
  }
}

export async function downloadStandaloneHtmlDetailed(
  serverToken: string,
  isMaster: boolean = true,
): Promise<StandaloneDownloadResult> {
  if (typeof window === 'undefined' || !isMaster) {
    return { ok: false };
  }

  if (isStandaloneRuntimeEnvironment()) {
    if (!isOfflineNetwork() && /^https?:$/i.test(window.location?.protocol || '')) {
      const candidates = [window.location.href.split('#')[0], 'index.html'];
      for (const target of candidates) {
        try {
          const res = await fetch(target, {
            cache: 'no-store',
            credentials: 'same-origin',
            signal: AbortSignal.timeout(8000),
          });
          if (!res.ok) continue;
          const html = sanitizeStandaloneHtmlPayload(await res.text());
          if (isValidStandaloneHtmlPayload(html)) {
            triggerHtmlFileDownload(html);
            return { ok: true, status: res.status };
          }
        } catch {
          // Try next candidate or DOM snapshot fallback
        }
      }
    }

    const domHtml = serializeCleanStandaloneDom(document);
    if (domHtml) {
      triggerHtmlFileDownload(domHtml);
      return { ok: true };
    }
    return { ok: false, invalidPayload: true };
  }

  if (isOfflineNetwork()) {
    return { ok: false, offline: true };
  }

  const tok = serverToken.trim();
  if (!tok || tok.startsWith('gas:')) {
    return { ok: false, authExpired: true };
  }

  // Primary: POST /api/download/standalone bypasses Service Worker GET interception,
  // Content-Disposition attachment download managers, and Cloud Run/IAM Bearer proxy headers.
  let res: Response;
  try {
    res = await fetch('api/download/standalone', {
      method: 'POST',
      cache: 'no-store',
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token: tok }),
      signal: AbortSignal.timeout(15000),
    });
    if (res.status === 404) {
      res = await fetch('download/index.html', {
        cache: 'no-store',
        credentials: 'same-origin',
        headers: { 'X-Admin-Token': tok },
        signal: AbortSignal.timeout(15000),
      });
    }
  } catch {
    try {
      res = await fetch('download/index.html', {
        cache: 'no-store',
        credentials: 'same-origin',
        headers: { Authorization: `Bearer ${tok}` },
        signal: AbortSignal.timeout(15000),
      });
    } catch {
      return {
        ok: false,
        offline: isOfflineNetwork() || undefined,
        error: 'Network error downloading offline HTML.',
      };
    }
  }

  if (!res.ok) {
    const errText = await readApiErrorText(res);
    if (res.status === 401 || res.status === 403) {
      return { ok: false, status: res.status, authExpired: true, error: errText };
    }
    if (res.status === 404) {
      return { ok: false, status: 404, missingBuild: true, error: errText };
    }
    return { ok: false, status: res.status, error: errText };
  }

  const html = sanitizeStandaloneHtmlPayload(await res.text());
  if (!isValidStandaloneHtmlPayload(html)) {
    return { ok: false, status: res.status, invalidPayload: true };
  }

  triggerHtmlFileDownload(html);
  return { ok: true, status: res.status };
}

export async function downloadStandaloneHtml(
  serverToken: string,
  isMaster: boolean = true,
): Promise<boolean> {
  const res = await downloadStandaloneHtmlDetailed(serverToken, isMaster);
  return res.ok;
}
