import { useEffect, useRef, useState } from 'react';
import Editor from './Editor';
import { createGacha, LOOK } from './gacha/scene';
import { restaurants, type Restaurant } from './restaurants';
import styles from './App.module.scss';

export default function App() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [hint, setHint] = useState('');
  const [picked, setPicked] = useState<Restaurant | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const gacha = createGacha(canvas, { restaurants, onHint: setHint, onPick: setPicked });
    return () => gacha.dispose();
  }, []);

  return (
    <Editor restaurants={restaurants} picked={picked} busy={hint === ''} look={LOOK}>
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
    </Editor>
  );
}
