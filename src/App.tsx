import { useEffect, useRef, useState } from 'react';
import Editor from './Editor';
import Onboarding from './Onboarding';
import { allowed, loadPrefs, savePrefs } from './prefs';
import { googleBacked, googleFacts, type GooglePhoto } from './gacha/google';
import { createGacha, type GachaHandle } from './gacha/scene';
import { restaurants, type Restaurant } from './restaurants';
import styles from './App.module.scss';

export default function App() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const gachaRef = useRef<GachaHandle | null>(null);
  const [hint, setHint] = useState('');
  const [picked, setPicked] = useState<Restaurant | null>(null);
  /** What was chosen last time. None on a first visit, which gets the setting-up steps. */
  const [saved] = useState(loadPrefs);
  const [onboarding, setOnboarding] = useState(saved === null);
  /** Cuisines switched off. */
  const [off, setOff] = useState<ReadonlySet<string>>(saved?.off ?? new Set());
  /** How far from home a place may be, in kilometres. `null` is any distance. */
  const [within, setWithin] = useState<number | null>(saved?.within ?? null);
  const count = (o: ReadonlySet<string>, w: number | null) => restaurants.filter((r) => allowed(r, { off: o, within: w })).length;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const gacha = createGacha(canvas, { restaurants, onHint: setHint, onPick: setPicked });
    gachaRef.current = gacha;
    return () => {
      gachaRef.current = null;
      gacha.dispose();
    };
  }, []);

  // The machine only hands out places whose cuisine is switched on and that are near enough.
  useEffect(() => {
    gachaRef.current?.setRestaurants(restaurants.filter((r) => allowed(r, { off, within })));
    if (!onboarding) savePrefs({ off, within });
  }, [off, within, onboarding]);

  // The open card's photo credits, once its Google photos have loaded. The same ask the card made, so no new call.
  const [credits, setCredits] = useState<{ key: string; photos: GooglePhoto[] } | null>(null);
  useEffect(() => {
    if (!picked || !googleBacked(picked)) return;
    const key = picked.placeId;
    let live = true;
    googleFacts(key).then(
      (facts) => {
        if (live) setCredits({ key, photos: facts.photos.filter((p) => p.author) });
      },
      () => {},
    );
    return () => {
      live = false;
    };
  }, [picked]);
  const shown = picked?.placeId && credits?.key === picked.placeId && credits.photos.length ? credits.photos : [];

  const toggle = (cuisine: string) =>
    setOff((prev) => {
      const next = new Set(prev);
      if (!next.delete(cuisine)) next.add(cuisine);
      // The machine needs something to hand out: a change that would empty it is not made.
      return count(next, within) > 0 ? next : prev;
    });
  const reach = (km: number | null) => {
    if (count(off, km) > 0) setWithin(km);
  };

  return (
    <Editor restaurants={restaurants} picked={picked} off={off} within={within} onToggle={toggle} onWithin={reach}>
      <canvas
        ref={canvasRef}
        className={styles.canvas}
        tabIndex={0}
        role="img"
        aria-label="A gacha machine. Turn the handle, or press Space, to get a restaurant."
      />
      <p className={styles.hint} aria-live="polite">
        {hint}
      </p>
      {picked?.maps && (
        // While a card is up: the way to the place's own page on Google Maps.
        <a
          key={picked.maps}
          className={styles.maps}
          href={picked.maps}
          target="_blank"
          rel="noreferrer"
          // After a click, hand the keyboard back to the machine.
          onClick={(e) => e.currentTarget.blur()}
        >
          Open in Google Maps
        </a>
      )}
      {picked && shown.length > 0 && (
        // Who took the card's Google photos, each name to that photo on Google Maps.
        <p key={picked.placeId} className={styles.credits}>
          Photos:{' '}
          {shown.map((p, i) => (
            <span key={p.url}>
              {i > 0 && ', '}
              {p.link ? (
                <a href={p.link} target="_blank" rel="noreferrer" onClick={(e) => e.currentTarget.blur()}>
                  {p.author}
                </a>
              ) : (
                p.author
              )}
            </span>
          ))}
        </p>
      )}
      {onboarding && (
        <Onboarding
          cuisines={[...new Set(restaurants.map((r) => r.cuisine))]}
          off={off}
          within={within}
          count={count(off, within)}
          countWithin={(km) => count(off, km)}
          onToggle={toggle}
          onWithin={reach}
          onDone={() => setOnboarding(false)}
        />
      )}
    </Editor>
  );
}
