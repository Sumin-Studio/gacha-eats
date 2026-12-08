import type { ReactNode } from 'react';
import type { Restaurant } from './restaurants';
import styles from './Editor.module.scss';

/**
 * A pretend 3D-editor window around the picture: menus, a scene list, a
 * properties panel and a timeline. It is set dressing, so it is hidden from
 * screen readers and nothing in it can be clicked. The few live parts are
 * true: the scene list is the real restaurant list, the properties are the
 * real settings of the look, and the timeline runs while the machine is busy.
 */

interface Props {
  restaurants: Restaurant[];
  /** The restaurant on the open card, if there is one. */
  picked: Restaurant | null;
  /** The machine is in the middle of something. */
  busy: boolean;
  look: { rows: number; bulge: number; distance: number; levels: number };
  /** The picture itself. */
  children: ReactNode;
}

const MENUS = ['File', 'Edit', 'Capsule', 'Window', 'Help'];
const TABS = ['Machine', 'Capsules', 'Menu', 'Lighting', 'Sound'];
const VIEW_MENUS = ['View', 'Select', 'Add', 'Capsule'];
const PARTS = ['Cabinet', 'Handle', 'Coin slot', 'Flap'];
const TIMELINE_MENUS = ['Playback', 'Keying', 'View', 'Marker'];
/** The ruler runs from frame 0 to this. */
const LAST_FRAME = 240;
const FRAMES = [0, 50, 100, 150, 200];

function Row({ label, depth, kind, on }: { label: string; depth: number; kind: 'group' | 'mesh' | 'capsule'; on?: boolean }) {
  return (
    <div className={on ? styles.rowOn : styles.row} style={{ paddingLeft: `${6 + depth * 12}px` }}>
      <span className={styles[kind]} />
      <span className={styles.rowLabel}>{label}</span>
      <span className={styles.tick} />
      <span className={styles.eye} />
    </div>
  );
}

function Field({ label, value }: { label: string; value: string }) {
  return (
    <div className={styles.field}>
      <span className={styles.fieldLabel}>{label}</span>
      <span className={styles.fieldValue}>{value}</span>
    </div>
  );
}

export default function Editor({ restaurants, picked, busy, look, children }: Props) {
  return (
    <div className={styles.app}>
      <div className={styles.menubar} aria-hidden="true">
        <span className={styles.logo} />
        {MENUS.map((m) => (
          <span key={m} className={styles.menu}>
            {m}
          </span>
        ))}
        <span className={styles.divider} />
        {TABS.map((t, i) => (
          <span key={t} className={i === 0 ? styles.tabOn : styles.tab}>
            {t}
          </span>
        ))}
        <span className={styles.grow} />
        <span className={styles.pill}>Scene</span>
      </div>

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

      <aside className={styles.side} aria-hidden="true">
        <div className={styles.panel}>
          <div className={styles.panelHead}>Scene</div>
          <div className={styles.rows}>
            <Row label="Machine" depth={0} kind="group" />
            {PARTS.map((part) => (
              <Row key={part} label={part} depth={1} kind="mesh" />
            ))}
            <Row label={`Capsules (${restaurants.length})`} depth={0} kind="group" />
            {restaurants.map((r) => (
              <Row key={r.name} label={r.name} depth={1} kind="capsule" on={r === picked} />
            ))}
          </div>
        </div>
        <div className={styles.panel}>
          <div className={styles.panelHead}>Properties</div>
          <div className={styles.section}>Capsule</div>
          <Field label="Name" value={picked?.name ?? 'None'} />
          <Field label="Note" value={picked?.note ?? 'None'} />
          <div className={styles.section}>Lens</div>
          <Field label="Type" value="Fisheye" />
          <Field label="Bulge" value={look.bulge.toFixed(2)} />
          <Field label="Distance" value={`${look.distance.toFixed(1)} m`} />
          <div className={styles.section}>Pixels</div>
          <Field label="Rows" value={String(look.rows)} />
          <Field label="Colour steps" value={String(look.levels)} />
        </div>
      </aside>

      <div className={styles.timeline} aria-hidden="true">
        <div className={styles.timelineHead}>
          {TIMELINE_MENUS.map((m) => (
            <span key={m} className={styles.menu}>
              {m}
            </span>
          ))}
          <span className={styles.grow} />
          <span className={styles.record} />
          <span className={styles.back} />
          <span className={busy ? styles.pause : styles.play} />
          <span className={styles.forward} />
          <span className={styles.grow} />
          <span className={styles.pill}>{busy ? 'Playing' : 'Frame 1'}</span>
        </div>
        <div className={styles.ruler}>
          {FRAMES.map((f) => (
            <span key={f} className={styles.frame} style={{ left: `${(f / LAST_FRAME) * 100}%` }}>
              {f}
            </span>
          ))}
          <span className={busy ? styles.playheadOn : styles.playhead} />
        </div>
      </div>
    </div>
  );
}
