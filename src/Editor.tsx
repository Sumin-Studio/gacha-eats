import type { ReactNode } from 'react';
import type { Restaurant } from './restaurants';
import styles from './Editor.module.scss';

/**
 * The window around the picture, styled like a 3D editor. The marks laid over
 * the picture (mode menu, axes, tool buttons) are set dressing and hidden
 * from screen readers. The panels beside it are real: the list of food
 * options, and the configurations that decide which of them the machine can
 * hand out.
 */

interface Props {
  restaurants: Restaurant[];
  /** The restaurant on the open card, if there is one. */
  picked: Restaurant | null;
  /** Cuisines that are switched off. */
  off: ReadonlySet<string>;
  onToggle: (cuisine: string) => void;
  /** The picture itself. */
  children: ReactNode;
}

const VIEW_MENUS = ['View', 'Select', 'Add', 'Capsule'];

export default function Editor({ restaurants, picked, off, onToggle, children }: Props) {
  const cuisines = [...new Set(restaurants.map((r) => r.cuisine))];
  const inMachine = restaurants.filter((r) => !off.has(r.cuisine)).length;

  return (
    <div className={styles.app}>
      <main className={styles.viewport}>
        {children}
        <div className={styles.viewHeader} aria-hidden="true">
          <span className={styles.pill}>Play Mode</span>
          {VIEW_MENUS.map((m) => (
            <span key={m} className={styles.menu}>
              {m}
            </span>
          ))}
          <span className={styles.grow} />
          <span className={styles.pill}>Options</span>
        </div>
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
      </main>

      <aside className={styles.side}>
        <section className={styles.options} aria-labelledby="food-options">
          <h2 id="food-options" className={styles.panelHead}>
            Food options
            <span className={styles.count}>
              {inMachine} of {restaurants.length} in the machine
            </span>
          </h2>
          <ul className={styles.rows}>
            {restaurants.map((r) => {
              const out = off.has(r.cuisine);
              return (
                <li key={r.name} className={r === picked ? styles.rowOn : out ? styles.rowOut : styles.row}>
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
          <div className={styles.field}>
            <span className={styles.fieldLabel}>Within</span>
            <span className={styles.fieldValue}>Any distance</span>
          </div>
          <p className={styles.note}>Not working yet: it needs each place&rsquo;s location.</p>
        </section>
      </aside>
    </div>
  );
}
