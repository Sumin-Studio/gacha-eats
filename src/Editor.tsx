import { useEffect, useRef, useState, type ReactNode } from 'react';
import { hasGoogle } from './gacha/google';
import { allowed, DISTANCES, type Home } from './prefs';
import type { Restaurant } from './restaurants';
import styles from './Editor.module.scss';

/**
 * The window around the picture, styled like a 3D editor. The marks laid over
 * the picture (view name, axes, tool buttons) are set dressing and hidden
 * from screen readers. The panels beside it are real: the list of food
 * options, and the configurations that decide which of them the machine can
 * hand out. The tab on the edge of the picture folds them away, to give the
 * picture the whole window.
 */

interface Props {
  restaurants: Restaurant[];
  /** The restaurant on the open card, if there is one. */
  picked: Restaurant | null;
  /** Where distance is measured from. */
  home: Home;
  /** Cuisines that are switched off. */
  off: ReadonlySet<string>;
  /** How far from home a place may be, in kilometres. `null` is any distance. */
  within: number | null;
  onToggle: (cuisine: string) => void;
  onWithin: (km: number | null) => void;
  /** Bring the first-visit steps back. */
  onSetup: () => void;
  /** The picture itself. */
  children: ReactNode;
}

export default function Editor({ restaurants, picked, home, off, within, onToggle, onWithin, onSetup, children }: Props) {
  const cuisines = [...new Set(restaurants.map((r) => r.cuisine))];
  const prefs = { home, off, within };
  const inMachine = restaurants.filter((r) => allowed(r, prefs)).length;
  const [open, setOpen] = useState(true);
  const fold = open ? 'Hide the side panel' : 'Show the side panel';

  // The list is long: bring the place on the open card into view.
  const pickedRow = useRef<HTMLLIElement>(null);
  useEffect(() => {
    if (picked) pickedRow.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }, [picked]);

  return (
    <div className={open ? styles.app : styles.appShut}>
      <main className={styles.viewport}>
        {children}
        <div className={styles.caption} aria-hidden="true">
          Fisheye
          <br />
          (1) Machine
        </div>
        <svg className={styles.gizmo} viewBox="-30 -30 60 60" aria-hidden="true">
          <line className={styles.axisX} x1="0" y1="0" x2="20" y2="8" />
          <line className={styles.axisY} x1="0" y1="0" x2="-16" y2="10" />
          <line className={styles.axisZ} x1="0" y1="0" x2="0" y2="-22" />
          <circle className={styles.dotX} cx="20" cy="8" r="6" />
          <circle className={styles.dotY} cx="-16" cy="10" r="6" />
          <circle className={styles.dotZ} cx="0" cy="-22" r="6" />
        </svg>
        <div className={styles.tools} aria-hidden="true">
          <span className={styles.tool} />
          <span className={styles.tool} />
          <span className={styles.tool} />
          <span className={styles.tool} />
        </div>
        <button
          type="button"
          className={open ? styles.fold : styles.foldShut}
          aria-label={fold}
          title={fold}
          aria-expanded={open}
          aria-controls="side-panel"
          onClick={(e) => {
            setOpen((was) => !was);
            // After a click with the mouse, hand the keyboard back to the machine: Space should turn the handle.
            if (e.detail > 0) e.currentTarget.blur();
          }}
        />
      </main>

      <aside id="side-panel" className={styles.side} hidden={!open}>
        <section className={styles.options} aria-labelledby="food-options">
          <h2 id="food-options" className={styles.panelHead}>
            Food options
            <span className={styles.count}>
              {inMachine} of {restaurants.length} in the machine
            </span>
          </h2>
          <ul className={styles.rows}>
            {restaurants.map((r, i) => {
              const out = !allowed(r, prefs);
              const on = r === picked;
              return (
                <li key={i} ref={on ? pickedRow : undefined} className={on ? styles.rowOn : out ? styles.rowOut : styles.row}>
                  <span className={styles.capsule} aria-hidden="true" />
                  <span className={styles.rowLabel}>{r.name}</span>
                  <span className={styles.tag}>{r.cuisine}</span>
                </li>
              );
            })}
          </ul>
        </section>

        <section className={styles.config} aria-labelledby="configurations">
          <h2 id="configurations" className={styles.panelHead}>
            Configurations
          </h2>
          <h3 className={styles.section}>Cuisines</h3>
          <div className={styles.chips}>
            {cuisines.map((c) => (
              <button
                key={c}
                type="button"
                className={off.has(c) ? styles.chipOff : styles.chip}
                aria-pressed={!off.has(c)}
                onClick={() => onToggle(c)}
              >
                {c}
              </button>
            ))}
          </div>
          <p className={styles.note}>Tap a cuisine to leave it out. One always stays in.</p>
          <h3 className={styles.section}>Distance</h3>
          <div className={styles.chips}>
            {DISTANCES.map((d) => (
              <button
                key={d.label}
                type="button"
                className={within === d.km ? styles.chip : styles.chipFree}
                aria-pressed={within === d.km}
                onClick={(e) => {
                  onWithin(d.km);
                  if (e.detail > 0) e.currentTarget.blur();
                }}
              >
                {d.label}
              </button>
            ))}
          </div>
          <p className={styles.note}>Measured from {home.label}.</p>
          <div className={styles.chips}>
            <button
              type="button"
              className={styles.again}
              onClick={(e) => {
                onSetup();
                if (e.detail > 0) e.currentTarget.blur();
              }}
            >
              Change map or location
            </button>
          </div>
          {!hasGoogle && (
            <p className={styles.note}>
              Want ratings and photos on the card?{' '}
              <a href="https://github.com/Sumin-Studio/gacha-eats#ratings-photos-and-the-map-from-google" target="_blank" rel="noreferrer">
                Download the project
              </a>{' '}
              and add your own Google key.
            </p>
          )}
          <p className={styles.note}>
            Maps ©{' '}
            <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">
              OpenStreetMap
            </a>{' '}
            contributors
          </p>
        </section>
      </aside>
    </div>
  );
}
