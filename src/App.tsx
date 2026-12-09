import { useEffect, useRef, useState } from 'react';
import Editor from './Editor';
import type { SetupAction } from './gacha/setup';
import { allowed, DISTANCES, loadPrefs, savePrefs } from './prefs';
import { googleBacked, googleFacts, hasGoogle, type GooglePhoto } from './gacha/google';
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
    const gacha = createGacha(canvas, { restaurants, onHint: setHint, onPick: setPicked, onSetup: (a) => onSetup.current(a) });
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

  // The first-visit steps are a card in the picture: the machine draws it, and says what was tapped.
  const [step, setStep] = useState<0 | 1>(0);
  useEffect(() => {
    gachaRef.current?.setSetup(
      onboarding
        ? {
            step,
            cuisines: [...new Set(restaurants.map((r) => r.cuisine))],
            off,
            within,
            count: count(off, within),
            distances: DISTANCES.map((d) => ({ ...d, left: count(off, d.km) })),
          }
        : null,
    );
  }, [onboarding, step, off, within]);
  const onSetup = useRef<(a: SetupAction) => void>(() => {});
  onSetup.current = (a) => {
    if (a.type === 'cuisine') toggle(a.cuisine);
    else if (a.type === 'within') reach(a.km);
    else if (a.type === 'back') setStep(0);
    else if (step === 0) setStep(1);
    else setOnboarding(false);
  };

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
    <Editor restaurants={restaurants} picked={picked} off={off} within={within} onToggle={toggle}
      onWithin={reach}
      onSetup={() => {
        setStep(0);
        setOnboarding(true);
      }}
    >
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
          {hasGoogle ? 'Open in Google Maps' : 'Get directions'}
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
    </Editor>
  );
}
