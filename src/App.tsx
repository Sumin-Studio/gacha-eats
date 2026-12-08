import { useEffect, useRef, useState } from 'react';
import { createGacha } from './gacha/scene';
import { restaurants } from './restaurants';
import styles from './App.module.scss';

export default function App() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [hint, setHint] = useState('');

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const gacha = createGacha(canvas, { restaurants, onHint: setHint });
    return () => gacha.dispose();
  }, []);

  return (
    <main className={styles.stage}>
      <canvas
        ref={canvasRef}
        className={styles.canvas}
        tabIndex={0}
        role="img"
        aria-label="A gacha machine. Turn the handle, or press Space, to get a restaurant."
      />
      <p className={`${styles.hint} ${hint ? '' : styles.hintHidden}`} aria-live="polite">
        {hint}
      </p>
    </main>
  );
}
