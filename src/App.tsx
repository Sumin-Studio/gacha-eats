import { useEffect, useRef, useState } from 'react';
import Editor from './Editor';
import type { SetupAction, SetupView } from './gacha/setup';
import { loadingAt, loadingDone } from './loading';
import { findHome, findPlaces, linesOf } from './places';
import { allowed, DISTANCES, HOME, loadPrefs, savePrefs, type Home, type Source } from './prefs';
import { googleBacked, googleFacts, hasGoogle, type GooglePhoto } from './gacha/google';
import { createGacha, type GachaHandle } from './gacha/scene';
import { restaurants, type Restaurant } from './restaurants';
import { shareLink } from './share';
import styles from './App.module.scss';

/** What the visitor's own spot is called, when the browser gave it. */
const HERE = 'Your location';

interface Props {
  /** The places of a machine a mate sent as a link. With them the page is play only: nothing to set up, change or save. */
  shared: Restaurant[] | null;
}

export default function App({ shared }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const gachaRef = useRef<GachaHandle | null>(null);
  const [hint, setHint] = useState('');
  const [picked, setPicked] = useState<Restaurant | null>(null);
  /** What was chosen last time. None on a first visit, which gets the setting-up steps. */
  const [saved] = useState(() => (shared ? null : loadPrefs()));
  const [onboarding, setOnboarding] = useState(!shared && saved === null);
  /** Whose places fill the machine: the list that comes with it, or the visitor's own. */
  const [source, setSource] = useState<Source>(saved?.source ?? 'simon');
  const [own, setOwn] = useState<Restaurant[]>(saved?.own ?? []);
  /** Where the visitor is. Not said yet on a first visit: Simon's map then measures from Sydney CBD. */
  const [home, setHome] = useState<Home | null>(saved?.home ?? null);
  const from = home ?? HOME;
  /** Cuisines switched off. */
  const [off, setOff] = useState<ReadonlySet<string>>(saved?.off ?? new Set());
  /** How far from home a place may be, in kilometres. `null` is any distance. */
  const [within, setWithin] = useState<number | null>(saved?.within ?? null);
  /** Everything the machine could hand out, before cuisines and distance narrow it. */
  const mine = source === 'own' && own.length > 0;
  const base = shared ?? (mine ? own : restaurants);
  const count = (o: ReadonlySet<string>, w: number | null) => base.filter((r) => allowed(r, { home: from, off: o, within: w })).length;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const gacha = createGacha(canvas, {
      restaurants,
      onHint: setHint,
      onPick: setPicked,
      onSetup: (a) => onSetup.current(a),
      // The rest of the bar is the lighting and the surface scans.
      onProgress: (done) => loadingAt(0.3 + done * 0.6),
      onReady: loadingDone,
    });
    gachaRef.current = gacha;
    return () => {
      gachaRef.current = null;
      gacha.dispose();
    };
  }, []);

  // The machine only hands out places whose cuisine is switched on and that are near enough.
  useEffect(() => {
    gachaRef.current?.setRestaurants(base.filter((r) => allowed(r, { home: from, off, within })));
    if (!onboarding && !shared) savePrefs({ source, home: from, off, within, own });
  }, [base, from, source, own, off, within, onboarding]);

  // The link that sends this machine to a mate. Made ahead of the click, so the copy can happen at once.
  const [link, setLink] = useState('');
  useEffect(() => {
    if (shared || onboarding) return;
    let live = true;
    const machine = mine ? { source: 'own' as const, places: own.filter((r) => allowed(r, { home: from, off, within })) } : { source: 'simon' as const, home: from, off, within };
    shareLink(machine).then((made) => {
      if (live) setLink(made);
    });
    return () => {
      live = false;
    };
  }, [shared, onboarding, mine, own, from, off, within]);

  // A new list or a new home can leave nothing within reach: then any distance goes.
  useEffect(() => {
    if (within !== null && count(off, within) === 0) setWithin(null);
  }, [base, from]);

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
  type Step = 'source' | 'home' | 'list' | 'cuisine' | 'distance';
  const [step, setStep] = useState<Step>('source');
  /** What is typed in the "where are you" box, and the typing the present home was found from. */
  const [typed, setTyped] = useState('');
  const [typedFor, setTypedFor] = useState('');
  /** What is typed in the list box, and the typing the present places were found from. */
  const [listed, setListed] = useState(() => (saved?.own ?? []).map((r) => r.name).join('\n'));
  const [listedFor, setListedFor] = useState(listed);
  /** What is being waited for, and what went right or wrong last time. */
  const [busy, setBusy] = useState('');
  const [said, setSaid] = useState('');
  const cuisines = [...new Set(base.map((r) => r.cuisine))];
  const steps: Step[] = ['source', 'home', ...(source === 'own' ? (['list'] as const) : []), ...(cuisines.length > 1 ? (['cuisine'] as const) : []), 'distance'];
  const typing = onboarding && (step === 'home' || step === 'list');
  const boxRef = useRef<HTMLTextAreaElement>(null);
  useEffect(() => {
    if (typing) boxRef.current?.focus({ preventScroll: true });
  }, [typing, step]);

  const inMachine = `${count(off, within)} ${count(off, within) === 1 ? 'place' : 'places'} in the machine`;
  const view = (): SetupView => {
    const at = steps.indexOf(step) + 1;
    const frame = { at, of: steps.length, chips: [], next: 'Next', back: at > 1 };
    if (step === 'source')
      return {
        ...frame,
        title: 'Whose map?',
        sub: 'Use Simon’s places around Sydney, or fill it with your own.',
        chips: [
          { label: 'Simon’s Sydney map', extra: String(restaurants.length), on: source === 'simon', action: { type: 'source', source: 'simon' } },
          { label: 'Make your own', on: source === 'own', action: { type: 'source', source: 'own' } },
        ],
        foot: '',
      };
    if (step === 'home')
      return {
        ...frame,
        title: 'Where are you?',
        sub: said || 'Distance is measured from here.',
        field: { text: typed, hint: 'Type a suburb or city', tall: false },
        chips: [
          ...(source === 'simon' ? [{ label: 'Sydney CBD', on: from.label === HOME.label, action: { type: 'home', home: 'cbd' } as SetupAction }] : []),
          { label: 'Use my location', on: home?.label === HERE, action: { type: 'home', home: 'here' } },
        ],
        foot: busy || (home || source === 'simon' ? `Set to ${from.label}` : 'Not set yet'),
        next: typed.trim() && typed !== typedFor ? 'Find it' : 'Next',
      };
    if (step === 'list') {
      const lines = linesOf(listed).length;
      const fresh = listed === listedFor && own.length > 0;
      return {
        ...frame,
        title: 'What’s on your list?',
        sub: said || 'Paste or type your places, one on each line.',
        field: { text: listed, hint: 'Mamak\nChat Thai Haymarket', tall: true },
        foot: busy || (fresh ? `${own.length} found` : `${lines} ${lines === 1 ? 'line' : 'lines'}`),
        next: fresh ? 'Next' : 'Find them',
      };
    }
    if (step === 'cuisine')
      return {
        ...frame,
        title: 'What do you feel like?',
        sub: 'Tap any you want left out.',
        chips: cuisines.map((c) => ({ label: c, on: !off.has(c), struck: off.has(c), action: { type: 'cuisine', cuisine: c } })),
        foot: inMachine,
      };
    return {
      ...frame,
      title: 'How far will you travel?',
      sub: `Measured from ${from.label}.`,
      chips: DISTANCES.map((d) => ({ label: d.label, extra: String(count(off, d.km)), on: within === d.km, dead: count(off, d.km) === 0, action: { type: 'within', km: d.km } })),
      foot: inMachine,
      next: 'Start',
    };
  };
  useEffect(() => {
    gachaRef.current?.setSetup(onboarding ? view() : null);
  });

  const move = (by: 1 | -1) => {
    setSaid('');
    setStep(steps[steps.indexOf(step) + by] ?? step);
  };
  /** Turn what is typed into a spot on the map. */
  const lookUpHome = async () => {
    const q = typed;
    setBusy('Looking…');
    const found = await findHome(q.trim(), home ?? (source === 'simon' ? HOME : null)).catch(() => null);
    setBusy('');
    if (found) {
      setHome(found);
      setTypedFor(q);
      setSaid('');
    } else setSaid(`Couldn’t find “${q.trim()}”. Try a suburb or city.`);
  };
  /** Ask the browser where the visitor is. It asks them first. */
  const lookUpHere = () => {
    if (!navigator.geolocation) return setSaid('This browser can’t share your location. Type it instead.');
    setBusy('Looking…');
    navigator.geolocation.getCurrentPosition(
      (p) => {
        setBusy('');
        setSaid('');
        setTyped('');
        setTypedFor('');
        setHome({ lat: p.coords.latitude, lng: p.coords.longitude, label: HERE });
      },
      () => {
        setBusy('');
        setSaid('Couldn’t get your location. Type it instead.');
      },
      { timeout: 10000, maximumAge: 600000 },
    );
  };
  /** Find every line of the visitor's list on the map. */
  const lookUpList = async () => {
    const text = listed;
    const lines = linesOf(text);
    if (lines.length === 0) return setSaid('Add at least one place first.');
    setBusy(`Finding 0 of ${lines.length}…`);
    const { places, missed } = await findPlaces(lines, from, (done) => setBusy(`Finding ${done} of ${lines.length}…`));
    setBusy('');
    if (places.length === 0) return setSaid('None of those were found. Try adding the suburb to each.');
    setOwn(places);
    setListedFor(text);
    setOff(new Set());
    setSaid(missed.length ? `Not found: ${missed.join(', ')}` : 'Found every one.');
  };

  const onSetup = useRef<(a: SetupAction) => void>(() => {});
  onSetup.current = (a) => {
    if (a.type === 'field') return boxRef.current?.focus({ preventScroll: true });
    if (busy) return;
    if (a.type === 'cuisine') toggle(a.cuisine);
    else if (a.type === 'within') reach(a.km);
    else if (a.type === 'source') {
      if (a.source !== source) setOff(new Set());
      setSource(a.source);
    } else if (a.type === 'home') {
      if (a.home === 'here') return lookUpHere();
      setHome(HOME);
      setTyped('');
      setTypedFor('');
      setSaid('');
    } else if (a.type === 'back') move(-1);
    else if (step === 'home' && typed.trim() && typed !== typedFor) void lookUpHome();
    else if (step === 'home' && !home && source === 'own') setSaid('Say where you are first, so your places can be found nearby.');
    else if (step === 'list' && !(listed === listedFor && own.length > 0)) void lookUpList();
    else if (step === 'distance') setOnboarding(false);
    else move(1);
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
    <Editor restaurants={base} picked={picked} home={from} off={off} within={within} shared={!!shared} link={onboarding ? '' : link} onToggle={toggle}
      onWithin={reach}
      onSetup={() => {
        setStep('source');
        setSaid('');
        setOnboarding(true);
      }}
    >
      {typing && (
        // The typing for the card's box happens here, out of sight: the card shows what is in it.
        <textarea
          ref={boxRef}
          className={styles.box}
          aria-label={step === 'home' ? 'Where you are: a suburb or city' : 'Your places, one on each line'}
          value={step === 'home' ? typed : listed}
          autoCapitalize="words"
          autoCorrect="off"
          spellCheck={false}
          onChange={(e) => (step === 'home' ? setTyped(e.target.value.replace(/\n/g, '')) : setListed(e.target.value))}
          onKeyDown={(e) => {
            if (e.key !== 'Enter' || step !== 'home') return;
            e.preventDefault();
            onSetup.current({ type: 'next' });
          }}
        />
      )}
      <canvas
        ref={canvasRef}
        className={styles.canvas}
        // While there is a box to type in, a click on the picture leaves the keyboard with that box.
        onMouseDown={(e) => typing && e.preventDefault()}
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
