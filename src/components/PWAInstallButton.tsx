import { useState } from 'react';
import { Download } from 'lucide-react';
import type { Lang } from '../types';
import { tr } from '../i18n/translations';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  lang: Lang;
  id?: string;
}

export function PWAInstallButton({ lang, id = 'pwaInstallBtn' }: PWAInstallButtonProps) {
  const { isInstallable, isInstalled, isIos, promptInstall } = usePWAInstall();
  const [guideOpen, setGuideOpen] = useState(false);

  if (isInstalled) return null;

  const handleClick = async () => {
    if (isInstallable) {
      const result = await promptInstall();
      if (result === 'unavailable') {
        setGuideOpen(true);
      }
      return;
    }
    setGuideOpen(true);
  };

  return (
    <>
      <button
        type="button"
        id={id}
        className="sm"
        aria-label={tr(lang, 'installApp')}
        title={tr(lang, 'installTitle')}
        onClick={() => void handleClick()}
        style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}
      >
        <Download size={13} aria-hidden="true" />
        <span>{tr(lang, 'installApp')}</span>
      </button>

      {guideOpen ? (
        <div
          className="qmodal-bk"
          role="dialog"
          aria-modal="true"
          aria-labelledby={`${id}-guide-title`}
          onClick={() => setGuideOpen(false)}
        >
          <div className="c qmodal qmodal-greet" onClick={(e) => e.stopPropagation()}>
            <div className="qg-glow" aria-hidden="true">
              🖥️
            </div>
            <b id={`${id}-guide-title`} style={{ fontSize: 16, display: 'block' }}>
              {tr(lang, 'installTitle')}
            </b>
            <p className="m" style={{ marginTop: 10, lineHeight: 1.55 }}>
              {isIos ? tr(lang, 'installIosDesc') : tr(lang, 'installDesktopDesc')}
            </p>
            <div style={{ marginTop: 14 }}>
              <button
                type="button"
                className="p"
                style={{ width: '100%' }}
                onClick={() => setGuideOpen(false)}
              >
                ✔ {tr(lang, 'installGotIt')}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}
