import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { GTAOPass } from 'three/examples/jsm/postprocessing/GTAOPass.js';
import { Reflector } from 'three/examples/jsm/objects/Reflector.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import type { Restaurant } from '../restaurants';
import { Sfx } from './audio';
import { CARD_W, disposeCard, makeCard } from './card';
import { CAPSULE_R, CapsulePit, makeCapsule, type Capsule } from './capsules';
import { Confetti } from './confetti';
import { loadStreetEnvironment, makeFallbackEnvironment } from './env';
import { buildMachine } from './machine';
import { buildStreet, GROUND } from './street';
import { ease, Tweens } from './tween';

export interface GachaOptions {
  restaurants: Restaurant[];
  onHint: (hint: string) => void;
}

export interface GachaHandle {
  dispose: () => void;
}

/** idle: waiting for a twist. ready: capsule in the tray. revealed: card showing. */
type Phase = 'idle' | 'busy' | 'ready' | 'revealed';

const CAPSULES_IN_DOME = 24;
const FULL_TURN = Math.PI * 2;
/** How far in front of the camera the capsule opens. */
const STAGE_DISTANCE = 3.2;
const CLICK_EVERY = Math.PI / 6;
const HINTS = {
  idle: 'Twist the dial',
  ready: 'Tap the capsule',
  revealed: 'Tap anywhere to go again',
};

/** The street mirrored in the wet ground: sharp in the puddles, faint elsewhere. */
const FloorReflectionShader = {
  name: 'FloorReflectionShader',
  uniforms: { color: { value: null }, tDiffuse: { value: null }, textureMatrix: { value: null }, tMask: { value: null } },
  vertexShader: /* glsl */ `
    uniform mat4 textureMatrix;
    varying vec4 vUv;
    varying vec3 vWorld;
    void main() {
      vUv = textureMatrix * vec4(position, 1.0);
      vWorld = (modelMatrix * vec4(position, 1.0)).xyz;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }`,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform sampler2D tMask;
    varying vec4 vUv;
    varying vec3 vWorld;
    void main() {
      vec2 uv = vUv.xy / vUv.w;
      // Standing water mirrors sharply; damp paving only a little, and blurred.
      vec2 maskUv = vec2((vWorld.x + GROUND_HALF_WIDTH) / (GROUND_HALF_WIDTH * 2.0), 1.0 - (vWorld.z - GROUND_BACK) / GROUND_DEPTH);
      float pool = texture2D(tMask, maskUv).r;
      float spread = mix(0.006, 0.0012, pool);
      vec3 sum = vec3(0.0);
      for (int x = -2; x <= 2; x++)
        for (int y = -2; y <= 2; y++)
          sum += texture2D(tDiffuse, uv + vec2(float(x), float(y)) * spread).rgb;
      gl_FragColor = vec4(sum / 25.0, mix(0.1, 0.78, pool));
    }`,
};

/** Lens vignette and a little film grain, applied last. */
const FilmShader = {
  uniforms: { tDiffuse: { value: null }, time: { value: 0 } },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }`,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform float time;
    varying vec2 vUv;
    float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
    void main() {
      vec4 c = texture2D(tDiffuse, vUv);
      float v = smoothstep(0.95, 0.25, length(vUv - 0.5));
      c.rgb *= mix(0.62, 1.0, v);
      c.rgb += (hash(gl_FragCoord.xy + fract(time) * 100.0) - 0.5) * 0.04;
      gl_FragColor = c;
    }`,
};

/** Hands out every restaurant once before repeating any. */
function shuffleBag<T>(items: T[]) {
  let bag: T[] = [];
  return () => {
    if (bag.length === 0) {
      bag = [...items];
      for (let i = bag.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [bag[i], bag[j]] = [bag[j], bag[i]];
      }
    }
    return bag.pop() as T;
  };
}

export function createGacha(canvas: HTMLCanvasElement, opts: GachaOptions): GachaHandle {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = 1.0;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;

  const scene = new THREE.Scene();
  // Reflections and fill light come from a photo of a real street at night.
  // A dim generated one stands in until that has loaded.
  let envMap = makeFallbackEnvironment(renderer);
  scene.environment = envMap;
  scene.environmentIntensity = 0.55;
  scene.environmentRotation.y = 1.9;
  scene.background = new THREE.Color(0x05060a);
  scene.fog = new THREE.FogExp2(0x07080f, 0.016);
  loadStreetEnvironment(renderer)
    .then((tex) => {
      if (disposed) return tex.dispose();
      envMap.dispose();
      envMap = tex;
      scene.environment = tex;
    })
    .catch(() => {
      // Keep the stand-in.
    });

  const camera = new THREE.PerspectiveCamera(26, 1, 1, 60);
  const lookAt = new THREE.Vector3(0, 2.0, 0);
  let camDistance = 10.5;

  // Key light: only here for the cast shadows. The studio map does the rest.
  // A street lamp overhead: cool, and the only light that casts shadows.
  const key = new THREE.DirectionalLight(0xdbe6ff, 1.5);
  key.position.set(-3.5, 10, 6.5);
  key.target.position.set(0, 1.6, 0);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  key.shadow.camera.left = -7;
  key.shadow.camera.right = 7;
  key.shadow.camera.top = 7;
  key.shadow.camera.bottom = -5;
  key.shadow.camera.near = 1;
  key.shadow.camera.far = 26;
  key.shadow.radius = 6;
  key.shadow.bias = -0.0004;
  key.shadow.normalBias = 0.03;
  scene.add(key, key.target);

  const street = buildStreet();
  scene.add(street.group);

  const mirror = new Reflector(new THREE.PlaneGeometry(18, 13), {
    textureWidth: 1024,
    textureHeight: 1024,
    clipBias: 0.002,
    shader: FloorReflectionShader,
  });
  const mirrorMaterial = mirror.material as THREE.ShaderMaterial;
  mirrorMaterial.defines = {
    GROUND_HALF_WIDTH: (GROUND.width / 2).toFixed(2),
    GROUND_BACK: GROUND.back.toFixed(2),
    GROUND_DEPTH: GROUND.depth.toFixed(2),
  };
  mirrorMaterial.uniforms.tMask.value = street.puddleMask;
  mirrorMaterial.transparent = true;
  mirrorMaterial.depthWrite = false;
  mirror.rotation.x = -Math.PI / 2;
  mirror.position.set(0, 0.004, 4);
  mirror.userData.noAO = true;
  scene.add(mirror);

  const machine = buildMachine(CAPSULE_R);
  scene.add(machine.group);

  const pit = new CapsulePit(scene, machine.domeCentre, machine.domeRadius, machine.floorY);
  pit.fill(CAPSULES_IN_DOME);

  const confetti = new Confetti();
  scene.add(confetti.mesh);

  // Post-processing: contact shading, highlight glow, then the film look.
  const composer = new EffectComposer(
    renderer,
    new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4 }),
  );
  composer.addPass(new RenderPass(scene, camera));
  const gtao = new GTAOPass(scene, camera, 1, 1);
  gtao.updateGtaoMaterial({ radius: 0.55, distanceExponent: 1.4, thickness: 1.2, scale: 1.25, samples: 16 });
  gtao.updatePdMaterial({ lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 6, rings: 2, samples: 16 });
  // Clear plastic must not shade what is behind it, so hide it while the
  // occlusion pass measures the scene.
  const internals = gtao as unknown as { _visibilityCache: THREE.Object3D[]; _overrideVisibility: () => void };
  internals._overrideVisibility = () => {
    scene.traverse((o) => {
      const skip = o instanceof THREE.Points || o instanceof THREE.Line || o.userData.noAO === true;
      if (skip && o.visible) {
        o.visible = false;
        internals._visibilityCache.push(o);
      }
    });
  };
  composer.addPass(gtao);
  composer.addPass(new UnrealBloomPass(new THREE.Vector2(1, 1), 0.13, 0.5, 1.5));
  composer.addPass(new OutputPass());
  const film = new ShaderPass(FilmShader);
  composer.addPass(film);

  const tweens = new Tweens();
  const sfx = new Sfx();
  const nextRestaurant = shuffleBag(opts.restaurants);

  let phase: Phase = 'idle';
  let disposed = false;
  let dialAngle = 0;
  let turnStart = 0;
  let lastClickStep = 0;
  let idleFor = 0;
  let prize: Capsule | null = null;
  let card: THREE.Mesh | null = null;
  let readyAt = 0;
  let cardTilt = 0;
  const forward = new THREE.Vector3();

  const setPhase = (p: Phase) => {
    phase = p;
    idleFor = 0;
    opts.onHint(p === 'busy' ? '' : HINTS[p]);
  };

  // ---------- the dial ----------

  function turnDial(delta: number) {
    dialAngle += delta;
    pit.stir(delta * 0.5);
    const step = Math.floor(dialAngle / CLICK_EVERY);
    if (step !== lastClickStep) {
      lastClickStep = step;
      sfx.click();
    }
  }

  async function autoTwist() {
    if (phase !== 'idle') return;
    setPhase('busy');
    const from = dialAngle;
    const remaining = FULL_TURN - (dialAngle - turnStart);
    let prev = 0;
    await tweens.add(
      0.9 * (remaining / FULL_TURN) + 0.2,
      (k) => {
        turnDial(from + remaining * k - (from + remaining * prev));
        prev = k;
      },
      ease.inOut,
    );
    await dispense();
  }

  // ---------- capsule out of the chute ----------

  async function dispense() {
    setPhase('busy');
    dialAngle = turnStart + FULL_TURN;
    turnStart = dialAngle;
    sfx.clunk();

    if (pit.count === 0) pit.fill(CAPSULES_IN_DOME);
    const taken = pit.take();
    const color = taken?.color ?? 0xff9eb5;
    if (taken) {
      // It drops through the hole in the floor of the dome.
      const g = taken.group;
      const y0 = g.position.y;
      await tweens.add(
        0.22,
        (k) => {
          g.position.y = y0 - k * CAPSULE_R * 1.6;
          g.scale.setScalar(1 - k * 0.98);
        },
        ease.in,
      );
      scene.remove(g);
    }
    pit.stir(0.25);
    sfx.thud(0.12);
    sfx.thud(0.3);
    await tweens.wait(0.45);

    const p = makeCapsule(color);
    prize = p;
    p.inner.rotation.set(0.5 + Math.random() * 0.5, Math.random() * 6.28, 0.4);
    scene.add(p.group);
    const from = machine.chuteStart;
    const to = machine.trayRest;
    sfx.thud(0.28);
    sfx.thud(0.52);
    await tweens.add(
      0.95,
      (k) => {
        const z = THREE.MathUtils.lerp(from.z, to.z, ease.out(k));
        const hop = Math.abs(Math.sin(k * Math.PI * 2.5)) * 0.14 * (1 - k) * (1 - k);
        p.group.position.set(to.x, to.y + hop, z);
        p.group.rotation.x = (z - from.z) / CAPSULE_R;
        // The capsule shoulders the flap open on its way out.
        const push = THREE.MathUtils.smoothstep(z, from.z + 0.25, from.z + 0.45) * (1 - THREE.MathUtils.smoothstep(z, to.z - 0.12, to.z));
        machine.flap.rotation.x = -1.45 * push;
      },
      ease.linear,
    );
    readyAt = elapsed;
    setPhase('ready');
  }

  // ---------- open it ----------

  /** A spot floating in front of the camera, and how big things can be there. */
  function stagePoint() {
    const dist = STAGE_DISTANCE;
    camera.getWorldDirection(forward);
    const point = camera.position.clone().addScaledVector(forward, dist);
    const viewH = 2 * dist * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    const viewW = viewH * camera.aspect;
    const scale = Math.min(1, (viewW * 0.8) / CARD_W);
    return { point, scale };
  }

  async function openPrize() {
    const p = prize;
    if (phase !== 'ready' || !p) return;
    setPhase('busy');
    const restaurant = nextRestaurant();
    const { point, scale } = stagePoint();
    const size = 1.5 * scale;

    // Fly up to the camera.
    const p0 = p.group.position.clone();
    const q0 = p.group.quaternion.clone();
    const qi0 = p.inner.quaternion.clone();
    const q1 = camera.quaternion.clone().multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(0.35, 0, -0.3)));
    const identity = new THREE.Quaternion();
    sfx.whoosh();
    await tweens.add(
      0.85,
      (k) => {
        p.group.position.lerpVectors(p0, point, k);
        p.group.position.y += Math.sin(k * Math.PI) * 0.45;
        p.group.quaternion.slerpQuaternions(q0, q1, k);
        p.inner.quaternion.slerpQuaternions(qi0, identity, k);
        p.inner.rotation.y += k * FULL_TURN;
        p.group.scale.setScalar(1 + (size - 1) * k);
      },
      ease.inOut,
    );

    // Wiggle, then the two halves twist against each other.
    await tweens.add(
      0.4,
      (k) => {
        p.group.position.x = point.x + Math.sin(k * 38) * 0.035 * scale * (1 - k);
      },
      ease.linear,
    );
    let clicks = 0;
    await tweens.add(
      0.55,
      (k) => {
        p.top.rotation.y = k * 1.9;
        p.bottom.rotation.y = -k * 1.9;
        const n = Math.floor(k * 5);
        if (n > clicks) {
          clicks = n;
          sfx.click();
        }
      },
      ease.inOut,
    );

    // Pop.
    const c = makeCard(restaurant);
    card = c;
    cardTilt = -0.6;
    c.scale.setScalar(0.001);
    scene.add(c);
    sfx.pop();
    p.scroll.visible = false;
    confetti.burst(point, scale);
    const flyOff = tweens.add(
      0.9,
      (k) => {
        const away = ease.out(Math.min(1, k * 1.6)) * 0.75 + k * k * 2.2;
        p.top.position.y = away;
        p.bottom.position.y = -away;
        p.top.rotation.z = k * 0.9;
        p.bottom.rotation.z = k * 0.7;
        const shrink = 1 - ease.in(Math.max(0, k - 0.45) / 0.55);
        p.top.scale.setScalar(shrink);
        p.bottom.scale.setScalar(shrink);
      },
      ease.linear,
    );
    await tweens.add(
      0.6,
      (k) => {
        c.scale.setScalar(Math.max(0.001, k) * scale);
        cardTilt = (1 - k) * -0.6 - 0.03;
      },
      ease.outBack,
    );
    sfx.chime();
    await flyOff;
    scene.remove(p.group);
    prize = null;
    setPhase('revealed');
  }

  async function reset() {
    const c = card;
    if (phase !== 'revealed' || !c) return;
    setPhase('busy');
    const s0 = c.scale.x;
    await tweens.add(0.3, (k) => c.scale.setScalar(Math.max(0.001, s0 * (1 - k))), ease.inBack);
    scene.remove(c);
    disposeCard(c);
    card = null;
    if (pit.count === 0) pit.fill(CAPSULES_IN_DOME);
    setPhase('idle');
  }

  // ---------- pointer and keyboard ----------

  const raycaster = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  const pointer = new THREE.Vector2();
  let drag: { id: number; lastAngle: number; moved: number } | null = null;

  function toNdc(e: PointerEvent) {
    const r = canvas.getBoundingClientRect();
    ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    return r;
  }

  function hits(target: THREE.Object3D) {
    raycaster.setFromCamera(ndc, camera);
    return raycaster.intersectObject(target, true).length > 0;
  }

  /** Angle of the pointer around the dial, on screen. Clockwise is positive. */
  function angleAroundDial(e: PointerEvent, r: DOMRect): number | null {
    const centre = machine.dial.getWorldPosition(new THREE.Vector3()).project(camera);
    const cx = r.left + ((centre.x + 1) / 2) * r.width;
    const cy = r.top + ((1 - centre.y) / 2) * r.height;
    const dx = e.clientX - cx;
    const dy = e.clientY - cy;
    if (Math.hypot(dx, dy) < 10) return null;
    return Math.atan2(dy, dx);
  }

  function onPointerDown(e: PointerEvent) {
    sfx.unlock();
    const r = toNdc(e);
    if (phase === 'idle' && hits(machine.dial)) {
      drag = { id: e.pointerId, lastAngle: angleAroundDial(e, r) ?? 0, moved: 0 };
      canvas.setPointerCapture(e.pointerId);
      canvas.style.cursor = 'grabbing';
      idleFor = 0;
    } else if (phase === 'ready' && prize && hits(prize.group)) {
      void openPrize();
    } else if (phase === 'revealed') {
      void reset();
    }
  }

  function onPointerMove(e: PointerEvent) {
    const r = toNdc(e);
    pointer.copy(ndc);
    if (drag && e.pointerId === drag.id) {
      const a = angleAroundDial(e, r);
      if (a === null) return;
      let delta = a - drag.lastAngle;
      if (delta > Math.PI) delta -= FULL_TURN;
      if (delta < -Math.PI) delta += FULL_TURN;
      drag.lastAngle = a;
      drag.moved += Math.abs(delta);
      // Ratchet: it only turns clockwise.
      if (delta > 0 && phase === 'idle') {
        turnDial(Math.min(delta, 0.8));
        if (dialAngle - turnStart >= FULL_TURN) {
          endDrag(e);
          void dispense();
        }
      }
      return;
    }
    if (phase === 'idle') canvas.style.cursor = hits(machine.dial) ? 'grab' : 'default';
    else if (phase === 'ready' && prize) canvas.style.cursor = hits(prize.group) ? 'pointer' : 'default';
    else canvas.style.cursor = phase === 'revealed' ? 'pointer' : 'default';
  }

  function endDrag(e: PointerEvent) {
    if (canvas.hasPointerCapture(e.pointerId)) canvas.releasePointerCapture(e.pointerId);
    drag = null;
    canvas.style.cursor = 'default';
  }

  function onPointerUp(e: PointerEvent) {
    if (!drag || e.pointerId !== drag.id) return;
    const tapped = drag.moved < 0.12;
    endDrag(e);
    // A plain tap on the dial turns it for you.
    if (tapped) void autoTwist();
  }

  function onKeyDown(e: KeyboardEvent) {
    if (e.key !== ' ' && e.key !== 'Enter') return;
    e.preventDefault();
    sfx.unlock();
    if (phase === 'idle') void autoTwist();
    else if (phase === 'ready') void openPrize();
    else if (phase === 'revealed') void reset();
  }

  canvas.addEventListener('pointerdown', onPointerDown);
  canvas.addEventListener('pointermove', onPointerMove);
  canvas.addEventListener('pointerup', onPointerUp);
  canvas.addEventListener('pointercancel', onPointerUp);
  window.addEventListener('keydown', onKeyDown);

  // ---------- sizing ----------

  function resize() {
    const w = canvas.clientWidth || 1;
    const h = canvas.clientHeight || 1;
    renderer.setSize(w, h, false);
    composer.setPixelRatio(renderer.getPixelRatio());
    composer.setSize(w, h);
    camera.aspect = w / h;
    const tanHalf = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    // Far enough back to fit the machine's height and its width.
    camDistance = Math.max(6.3 / (2 * tanHalf), 5.0 / (2 * tanHalf * camera.aspect));
    camera.updateProjectionMatrix();
  }
  const observer = new ResizeObserver(resize);
  observer.observe(canvas);
  resize();

  // ---------- frame loop ----------

  let last = performance.now();
  let elapsed = 0;
  const camPos = new THREE.Vector3(0, 2.6, camDistance);
  camera.position.copy(camPos);
  camera.lookAt(lookAt);
  let raf = 0;

  function frame() {
    if (disposed) return;
    raf = requestAnimationFrame(frame);
    const now = performance.now();
    const dt = Math.min((now - last) / 1000, 0.05);
    last = now;
    elapsed += dt;
    const t = elapsed;

    tweens.update(dt);
    pit.step(dt);
    confetti.update(dt);

    // The dial, with a little "turn me" wiggle when nobody has touched it.
    idleFor += dt;
    const nudge = phase === 'idle' && !drag && idleFor > 2.5 ? Math.sin(t * 9) * 0.07 * Math.max(0, Math.sin(t * 1.4)) : 0;
    machine.dial.rotation.z = -(dialAngle + nudge);

    // The capsule in the tray hops to ask for a tap.
    if (phase === 'ready' && prize) {
      const s = t - readyAt;
      prize.group.position.y = machine.trayRest.y + Math.abs(Math.sin(s * 5)) * 0.05 * Math.max(0, Math.sin(s * 1.6));
    }

    // Camera drifts a little with the pointer.
    camPos.set(pointer.x * 0.55, 2.6 + pointer.y * 0.3, camDistance);
    camera.position.lerp(camPos, 1 - Math.exp(-dt * 4));
    camera.lookAt(lookAt);

    // The card stays centred in front of the camera, swaying a little.
    if (card) {
      camera.getWorldDirection(forward);
      card.position.copy(camera.position).addScaledVector(forward, STAGE_DISTANCE);
      card.quaternion.copy(camera.quaternion);
      card.rotateZ(cardTilt + Math.sin(t * 1.3) * 0.012);
    }

    film.uniforms.time.value = t;
    composer.render(dt);
  }
  setPhase('idle');
  frame();

  return {
    dispose() {
      disposed = true;
      cancelAnimationFrame(raf);
      observer.disconnect();
      tweens.clear();
      canvas.removeEventListener('pointerdown', onPointerDown);
      canvas.removeEventListener('pointermove', onPointerMove);
      canvas.removeEventListener('pointerup', onPointerUp);
      canvas.removeEventListener('pointercancel', onPointerUp);
      window.removeEventListener('keydown', onKeyDown);
      envMap.dispose();
      composer.dispose();
      renderer.dispose();
    },
  };
}
