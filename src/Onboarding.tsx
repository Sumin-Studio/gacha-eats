import { useEffect, useRef, useState } from 'react';
import { DISTANCES } from './prefs';
import styles from './Onboarding.module.scss';

/**
 * The first-visit steps, in a small window over the picture: pick cuisines,
 * then how far to travel. The same choices stay under Configurations.
 */

interface Props {
  cuisines: string[];
  off: ReadonlySet<string>;
  within: number | null;
  /** How many places the machine would hand out with the choices as they stand. */
  count: number;
  /** How many places each distance would leave, with the cuisines as they stand. */
  countWithin: (km: number | null) => number;
  onToggle: (cuisine: string) => void;
  onWithin: (km: number | null) => void;
  onDone: () => void;
}

export default function Onboarding({ cuisines, off, within, count, countWithin, onToggle, onWithin, onDone }: Props) {
  const [step, setStep] = useState(0);
  const box = useRef<HTMLDivElement>(null);
  // Keys go to these steps, not to the machine behind them.
  useEffect(() => box.current?.focus(), [step]);

  return (
    <div className={styles.veil} onKeyDown={(e) => e.stopPropagation()}>
      <div ref={box} className={styles.box} role="dialog" aria-modal="true" aria-labelledby="onboarding-title" tabIndex={-1}>
        <h2 id="onboarding-title" className={styles.head}>
          Set up the machine
          <span className={styles.step}>Step {step + 1} of 2</span>
        </h2>
        {step === 0 ? (
          <>
            <p className={styles.ask}>What do you feel like?</p>
            <p className={styles.note}>Tap any you want left out.</p>
            <div className={styles.chips}>
              {cuisines.map((c) => (
                <button key={c} type="button" className={off.has(c) ? styles.chipOff : styles.chip} aria-pressed={!off.has(c)} onClick={() => onToggle(c)}>
                  {c}
                </button>
              ))}
            </div>
          </>
        ) : (
          <>
            <p className={styles.ask}>How far will you travel?</p>
            <p className={styles.note}>Measured from the middle of Sydney CBD.</p>
            <div className={styles.chips}>
              {DISTANCES.map((d) => {
                const left = countWithin(d.km);
                return (
                  <button
                    key={d.label}
                    type="button"
                    className={within === d.km ? styles.chip : styles.chipOff}
                    aria-pressed={within === d.km}
                    disabled={left === 0}
                    onClick={() => onWithin(d.km)}
                  >
                    {d.label}
                    <span className={styles.left}>{left}</span>
                  </button>
                );
              })}
            </div>
          </>
        )}
        <div className={styles.foot}>
          <span className={styles.count}>
            {count} {count === 1 ? 'place' : 'places'} in the machine
          </span>
          {step === 1 && (
            <button type="button" className={styles.back} onClick={() => setStep(0)}>
              Back
            </button>
          )}
          <button type="button" className={styles.next} onClick={step === 0 ? () => setStep(1) : onDone}>
            {step === 0 ? 'Next' : 'Start'}
          </button>
        </div>
      </div>
    </div>
  );
}
