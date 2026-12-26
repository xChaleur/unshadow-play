import { useEffect, useState } from 'react';
import fallback from '../../../promo.json' with { type: 'json' };
import { useUpdate } from '../Context/UpdateContext';
import { sendMessageToBackend } from '../Utils/MessageUtils';

// The card's text lives in promo.json on GitHub, so it can change without an app update
const PROMO_URL = `${__REPO_URL__.replace('github.com', 'raw.githubusercontent.com')}/main/promo.json`;
const RELOAD_MS = 12 * 60 * 60 * 1000;

type Promo = typeof fallback;

const isPromo = (value: unknown): value is Promo => {
  const promo = value as Promo | null;
  return (
    typeof promo?.show === 'boolean' &&
    [promo.title, promo.text, promo.button, promo.url].every((v) => typeof v === 'string') &&
    promo.url.startsWith('https://')
  );
};

export default function PromoCard() {
  const { updateInfo } = useUpdate();
  const [promo, setPromo] = useState<Promo>(fallback);

  useEffect(() => {
    const load = async () => {
      try {
        const response = await fetch(PROMO_URL);
        const latest: unknown = response.ok ? await response.json() : null;
        if (isPromo(latest)) setPromo(latest);
      } catch {
        // Offline or not published yet: keep what is showing
      }
    };
    load();
    const timer = setInterval(load, RELOAD_MS);
    return () => clearInterval(timer);
  }, []);

  // A waiting update uses the same space
  if (!promo.show || (updateInfo && updateInfo.status !== 'error')) return null;

  return (
    <div className="mx-3 mb-3 rounded-xl border border-base-400 bg-base-100/60 p-4">
      {promo.sponsored === true && (
        <div className="mb-1 text-[11px] font-medium text-gray-400">Sponsored</div>
      )}
      <div className="text-sm font-medium line-clamp-2">{promo.title}</div>
      <p className="mt-1 text-xs leading-relaxed text-gray-400 line-clamp-4">{promo.text}</p>
      <button
        className="mt-2.5 max-w-full truncate text-xs font-medium text-primary cursor-pointer hover:underline"
        onClick={() => sendMessageToBackend('OpenInBrowser', { Url: promo.url })}
      >
        {promo.button}
      </button>
    </div>
  );
}
