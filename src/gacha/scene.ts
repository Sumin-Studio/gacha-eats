import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { GTAOPass } from 'three/examples/jsm/postprocessing/GTAOPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import type { Restaurant } from '../restaurants';
import { Sfx } from './audio';
import { Card, CARD_H, CARD_W, preload } from './card';
import { Setup, SETUP_H, SETUP_W, type SetupAction, type SetupView } from './setup';
import { CAPSULE_R, CapsulePit, makeCapsule, type Capsule } from './capsules';
import { Confetti } from './confetti';
import { loadStudioEnvironment, makeFallbackEnvironment } from './env';
import { Hud } from './hud';
import { Lens, LENS_GLSL } from './lens';
import { Rays } from './rays';
import { scansLoading } from './textures';
import { buildMachine } from './machine';
import { buildSet } from './set';
import { ease, Tweens } from './tween';

export interface GachaOptions {
  restaurants: Restaurant[];
  onHint: (hint: string) => void;
  /** The restaurant on the card that just opened, or null once it is put away. */
  onPick?: (restaurant: Restaurant | null) => void;
  /** Something was tapped on the first-visit card. */
  onSetup?: (action: SetupAction) => void;
  /** How much of the lighting and surface scans has arrived, from 0 to 1. */
  onProgress?: (done: number) => void;
  /** Everything has arrived and been drawn once: the machine looks as it should and turns without a stutter. */
  onReady?: () => void;
}

export interface GachaHandle {
  /** Change which restaurants the machine hands out. An empty list is ignored. */
  setRestaurants: (restaurants: Restaurant[]) => void;
  /** Show the first-visit card with these choices on it, or put it away with `null`. The machine waits while it is up. */
  setSetup: (view: SetupView | null) => void;
  dispose: () => void;
}

/** idle: waiting for a twist. ready: capsule in the tray. revealed: card showing. */
type Phase = 'idle' | 'busy' | 'ready' | 'revealed';

const CAPSULES_IN_DOME = 34;
const FULL_TURN = Math.PI * 2;
/** The set is a white void. Brighter than white going in, so it is still white after tone mapping. */
const BACKDROP = new THREE.Color(0xffffff).multiplyScalar(3);
/** About how many rows of pixels a window that just fits the machine is drawn with, whatever its size. More is finer. */
const ROWS = 540;
/** The smallest a drawn pixel gets, in the screen's own pixels, so a small window still looks pixelled. */
const SMALLEST_BLOCK = 2;
/** Steps of each colour channel in the finished picture. */
const LEVELS = 20;
/** How much of the window the machine fills, on whichever side is tighter. */
const FILL = 0.86;
/**
 * The fisheye. The camera sits close, up and to one side, and takes in a wide
 * view; the lens then bends it (see lens.ts). Closer and a bigger bulge are
 * both more fisheye.
 */
const CAMERA_DISTANCE = 4.0;
/** Which way the camera is from the middle of the machine. */
const VIEW = new THREE.Vector3(0.32, 0.42, 0.85).normalize();
const BULGE = 1.55;
/**
 * How far the camera drifts as the pointer moves across the picture, side to
 * side and up and down, in scene units. Through the fisheye a little goes a
 * long way. 0 holds the scene still.
 */
const CAMERA_DRIFT = { x: 0.05, y: 0.025 };
/** How quickly it catches up with the pointer. Lower is lazier. */
const CAMERA_FOLLOW = 2.5;
/** How tall the view is where the capsule opens, in scene units. Smaller makes the capsule and card bigger. */
const STAGE_VIEW = 1.62;
/** How big the capsule is drawn there, against its size in the machine. */
const STAGE_CAPSULE = 1.64;
/** The card may take up this much of the picture's height, at most. */
const CARD_FILL = 0.8;
/** The handle clicks once every this much of a turn: 24 clicks all the way round. */
const CLICK_EVERY = Math.PI / 12;
/** The capsule rolls this far forward as it lands, nudging the flap open, so it shows from the camera's high angle. */
const PEEK = 0.22;
const FLAP_AJAR = -0.6;
/** Pointing at the outlet swings the flap all the way up and rolls the capsule this much further out. */
const FLAP_OPEN = -1.5;
const SLIDE_OUT = 0.2;
/** The spring that does it: how hard it pulls, and how quickly it settles. A little overshoot is wanted. */
const REVEAL_PULL = 240;
const REVEAL_DRAG = 19;
/** How far over the capsule has tumbled by the time it comes to rest in the outlet. */
const LANDED_ROLL = 2.4;

// The opening, in seconds and drawn pixels. Bigger numbers are more dramatic.
/** How long the capsule trembles and winds up before it bursts. */
const CHARGE = 0.75;
/** How much longer the capsule is drawn out by the end of the wind-up: 0.4 is 40% longer. */
const PULL = 0.4;
/** How far each half has crept from the seam by then, in scene units. The capsule is 0.24 across its radius. */
const STRAIN = 0.03;
/** How long everything freezes on the white frame at the moment it bursts. */
const HIT_STOP = 0.06;
/** How far the picture is thrown about just after, in drawn pixels. */
const QUAKE = 7;
/** How quickly the flash and the shake die away: bigger is quicker. */
const FLASH_FADE = 14;
const QUAKE_FADE = 7;
/** How far behind the capsule the rays sit, in capsule-stage units. */
const RAYS_BEHIND = 0.55;
/** The rays belong to the burst, not the card: they snap out, stay this long, then take this long to fade away. */
const RAYS_HOLD = 0.3;
const RAYS_FADE = 0.7;
/**
 * While a card is up, everything behind it sinks back toward the white, so the
 * card's word and mascot are not read against the capsules in the window.
 * 0 leaves the machine as it is, 1 hides it altogether.
 */
const HAZE = 0.5;
/** Seconds after the burst that the mascot starts to come up over the card, and that the word lands on it. */
const MASCOT_AT = 0.3;
const WORD_AT = 0.56;
const HINTS = {
  idle: 'Turn the handle',
  ready: 'Tap the capsule',
  revealed: 'Tap to go again',
};

/**
 * The look, applied to the finished picture: dream colours, then the few
 * colours and ordered dither of an early-2000s console. The chunky pixels
 * come from drawing the picture small and scaling it up unsmoothed.
 */
const RetroShader = {
  uniforms: {
    tDiffuse: { value: null },
    /** Steps of each colour channel. */
    levels: { value: LEVELS },
    /** Colour strength: 1 leaves it alone, less is more muted. */
    saturation: { value: 0.86 },
    /** Colour that the shadows drift toward. */
    shadowTint: { value: new THREE.Vector3(0.07, 0.06, 0.15) },
    /** How far everything is washed toward white. */
    wash: { value: 0.08 },
    /** The fisheye: see lens.ts. */
    lensPicture: { value: new THREE.Vector2(1, 1) },
    lensCamera: { value: new THREE.Vector2(1, 1) },
    lensBulge: { value: 1 },
    /** Size of the camera's picture, in pixels. */
    source: { value: new THREE.Vector2(1, 1) },
    /** Screen flash: 0 is none, 1 is a white frame. */
    flash: { value: 0 },
    /** Screen shake: how far the whole picture is shifted, as a part of its size. */
    shake: { value: new THREE.Vector2(0, 0) },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }`,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform float levels;
    uniform float saturation;
    uniform vec3 shadowTint;
    uniform float wash;
    uniform vec2 source;
    uniform float flash;
    uniform vec2 shake;
    varying vec2 vUv;
    ${LENS_GLSL}
    float bayer2(vec2 a) { a = floor(a); return fract(a.x / 2.0 + a.y * a.y * 0.75); }
    float bayer4(vec2 a) { return bayer2(0.5 * a) * 0.25 + bayer2(a); }
    void main() {
      // Read through the lens, from one whole pixel of the camera's picture, so edges stay hard.
      vec3 c = texture2D(tDiffuse, (floor(lens(vUv + shake) * source) + 0.5) / source).rgb;
      float luma = dot(c, vec3(0.299, 0.587, 0.114));
      c = mix(vec3(luma), c, saturation);
      c += (1.0 - luma) * (1.0 - luma) * shadowTint;
      c = mix(c, vec3(1.0), wash);
      // The backdrop arrives a hair under white: lift it to exactly white, or the dither speckles it.
      c *= 1.04;
      // The corners melt into the white.
      c = mix(c, vec3(1.0), 0.4 * smoothstep(0.45, 0.9, length(vUv - 0.5)));
      // The flash goes in before the dither, so it fades out in dots.
      c = mix(c, vec3(1.0), flash);
      float dither = bayer4(gl_FragCoord.xy) - 0.5;
      c = floor(clamp(c, 0.0, 1.0) * levels + dither + 0.5) / levels;
      gl_FragColor = vec4(c, 1.0);
    }`,
};

/** Hands out every restaurant once before repeating any, and never the same one twice running. */
function shuffleBag<T>(items: T[]) {
  let bag: T[] = [];
  let last: T | undefined;
  return () => {
    if (bag.length === 0) {
      bag = [...items];
      for (let i = bag.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [bag[i], bag[j]] = [bag[j], bag[i]];
      }
      // The next one out is the end of the bag: if that is the one just handed out, send it to the back.
      const end = bag.length - 1;
      if (end > 0 && bag[end] === last) [bag[0], bag[end]] = [bag[end], bag[0]];
    }
    last = bag.pop() as T;
    return last;
  };
}

export function createGacha(canvas: HTMLCanvasElement, opts: GachaOptions): GachaHandle {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = 1.0;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;

  const scene = new THREE.Scene();
  // Light and reflections come from a photo of a real photo studio with two
  // lamps added (see env.ts). A generated rig stands in until that has loaded.
  let envMap = makeFallbackEnvironment(renderer);
  scene.environment = envMap;
  scene.environmentIntensity = 0.72;
  scene.background = BACKDROP;
  const studioReady = loadStudioEnvironment(renderer)
    .then((tex) => {
      if (disposed) return tex.dispose();
      envMap.dispose();
      envMap = tex;
      scene.environment = tex;
    })
    .catch(() => {
      // Keep the stand-in.
    });

  const camera = new THREE.PerspectiveCamera(60, 1, 0.1, 60);
  const lookAt = new THREE.Vector3(0, 1.56, 0);
  /** Where the camera rests. */
  const home = lookAt.clone().addScaledVector(VIEW, CAMERA_DISTANCE);
  const lens = new Lens(BULGE);
  let stageDistance = 1.5;

  // Key light, from the same side as the softbox: it gives the firm cast shadows.
  const key = new THREE.DirectionalLight(0xfffdf9, 1.7);
  key.position.set(-6, 7, 5);
  key.target.position.set(0, 1.6, 0);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  key.shadow.camera.left = -5;
  key.shadow.camera.right = 5;
  key.shadow.camera.top = 6;
  key.shadow.camera.bottom = -5;
  key.shadow.camera.near = 1;
  key.shadow.camera.far = 30;
  key.shadow.radius = 4;
  key.shadow.bias = -0.0004;
  key.shadow.normalBias = 0.03;
  scene.add(key, key.target);

  const floor = new THREE.Mesh(new THREE.PlaneGeometry(60, 60), new THREE.ShadowMaterial({ color: 0x4a5580, opacity: 0.28 }));
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = 0.002;
  floor.receiveShadow = true;
  scene.add(floor);

  const set = buildSet(BACKDROP);
  scene.add(set.group);

  const machine = buildMachine(CAPSULE_R);
  scene.add(machine.group);

  // How far the machine reaches from the middle of the picture, across and up, seen through the lens from home.
  let reachX = 0;
  let reachY = 0;
  {
    const box = new THREE.Box3().setFromObject(machine.group);
    camera.position.copy(home);
    camera.lookAt(lookAt);
    camera.updateMatrixWorld();
    const corner = new THREE.Vector3();
    for (let i = 0; i < 8; i++) {
      corner
        .set(i & 1 ? box.max.x : box.min.x, i & 2 ? box.max.y : box.min.y, i & 4 ? box.max.z : box.min.z)
        .applyMatrix4(camera.matrixWorldInverse);
      const off = Math.hypot(corner.x, corner.y) / -corner.z;
      const k = lens.reach(off) / Math.max(off, 1e-6) / -corner.z;
      reachX = Math.max(reachX, Math.abs(corner.x) * k);
      reachY = Math.max(reachY, Math.abs(corner.y) * k);
    }
  }

  const pit = new CapsulePit(scene, machine.bin.min, machine.bin.max);
  pit.fill(CAPSULES_IN_DOME);

  const confetti = new Confetti();
  scene.add(confetti.mesh);
  const rays = new Rays();
  scene.add(rays.mesh);
  // The haze: a sheet of white right across the view, behind the card and the rays.
  const haze = new THREE.Mesh(
    new THREE.PlaneGeometry(40, 40),
    new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, depthWrite: false }),
  );
  haze.visible = false;
  haze.frustumCulled = false;
  haze.userData.noAO = true;
  // After the machine's clear panes, like the rays (see rays.ts).
  haze.renderOrder = 6;
  scene.add(haze);

  // Post-processing: contact shading, then the retro look.
  const composer = new EffectComposer(
    renderer,
    new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType }),
  );
  composer.addPass(new RenderPass(scene, camera));
  const gtao = new GTAOPass(scene, camera, 1, 1);
  gtao.updateGtaoMaterial({ radius: 0.45, distanceExponent: 1.4, thickness: 1.2, scale: 1.25, samples: 16 });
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
  composer.addPass(new OutputPass());
  const retro = new ShaderPass(RetroShader);
  retro.uniforms.lensBulge.value = BULGE;
  composer.addPass(retro);

  // The hint goes on last, pixel for pixel.
  const hud = new Hud();
  const draw = (dt?: number) => {
    composer.render(dt);
    hud.render(renderer);
  };

  const tweens = new Tweens();
  const sfx = new Sfx();
  let nextRestaurant = shuffleBag(opts.restaurants);
  /** The place in the capsule on its way out, chosen as the handle turns so its rating, photos and map can be fetched ahead. */
  let upcoming: Restaurant | null = null;
  let upcomingReady: Promise<void> = Promise.resolve();
  const lineUp = () => {
    if (upcoming) return;
    upcoming = nextRestaurant();
    upcomingReady = preload(upcoming);
  };
  // People who ask for less motion get a soft flash, a faint tremble and no screen shake.
  const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  let phase: Phase = 'idle';
  // In development, expose the scene so a change can be inspected from the console.
  if (import.meta.env.DEV) (window as unknown as { __gacha?: object }).__gacha = { scene, renderer, composer, key, draw, tick, camera, lens };

  let disposed = false;
  let dialAngle = 0;
  let turnStart = 0;
  let lastClickStep = 0;
  let idleFor = 0;
  let prize: Capsule | null = null;
  let card: Card | null = null;
  /** The first-visit card, while it is up. */
  let setup: Setup | null = null;
  let readyAt = 0;
  /** How far the waiting capsule has been coaxed out of the outlet, 0 to 1, and how fast that is changing. */
  let reveal = 0;
  let revealSpeed = 0;
  /** Is a mouse resting over the picture? A finger on a touch screen does not count: it cannot hover. */
  let hovering = false;
  let cardTilt = 0;
  /** How far the machine has sunk back behind a card: 0 is not at all, 1 is as far as HAZE lets it. */
  let sunk = 0;
  const forward = new THREE.Vector3();
  /** How big things are where the capsule opens: 1 on a wide window, less on a narrow one. */
  let stageScale = 1;
  /** Screen flash, 0 to 1, and screen shake in drawn pixels. Both die away by themselves. */
  let flash = 0;
  /** Seconds the flash stays at full before it starts to fade. */
  let flashHold = 0;
  let quake = 0;
  let jolt = 0;
  const drawn = new THREE.Vector2(1, 1);

  const setPhase = (p: Phase) => {
    phase = p;
    idleFor = 0;
    const hint = p === 'busy' || setup ? '' : HINTS[p];
    hud.setText(hint);
    opts.onHint(hint);
  };

  // ---------- the dial ----------

  function turnDial(delta: number) {
    dialAngle += delta;
    pit.stir(delta * 0.5);
    // One click for every tooth passed. A fast turn passes several in one frame: space those out, so none is lost.
    const step = Math.floor(dialAngle / CLICK_EVERY);
    const passed = Math.min(3, step - lastClickStep);
    lastClickStep = step;
    for (let i = 0; i < passed; i++) sfx.click(i * 0.014);
  }

  async function autoTwist() {
    if (phase !== 'idle') return;
    setPhase('busy');
    lineUp();
    const from = dialAngle;
    const remaining = FULL_TURN - (dialAngle - turnStart);
    let prev = 0;
    await tweens.add(
      0.9 * (remaining / FULL_TURN) + 0.2,
      (k) => {
        turnDial(from + remaining * k - (from + remaining * prev));
        prev = k;
      },
      // An even turn, so the clicks come as a steady ratchet and not a burst in the middle.
      ease.soft,
    );
    await dispense();
  }

  // ---------- capsule out of the chute ----------

  async function dispense() {
    setPhase('busy');
    lineUp();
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
    sfx.thud(0.26);
    sfx.thud(0.5);
    await tweens.add(
      0.8,
      (k) => {
        // It falls into the outlet, bounces, and rolls forward against the flap.
        const roll = THREE.MathUtils.smoothstep(k, 0.5, 1);
        p.group.position.set(to.x, THREE.MathUtils.lerp(from.y, to.y, ease.outBounce(k)), to.z + PEEK * roll);
        p.group.rotation.x = k * LANDED_ROLL;
        machine.flap.rotation.x = FLAP_AJAR * roll;
      },
      ease.linear,
    );
    readyAt = elapsed;
    reveal = 0;
    revealSpeed = 0;
    setPhase('ready');
  }

  // ---------- open it ----------

  /** Size the rays to reach well past the tighter side of the picture, so they frame the card. */
  function fitRays() {
    const behind = stageDistance + RAYS_BEHIND * stageScale;
    rays.radius = lens.spread(Math.min(lens.picture.x, lens.picture.y)) * behind * 1.9;
  }

  /** A spot floating in front of the camera, and how big things can be there. */
  function stagePoint() {
    camera.getWorldDirection(forward);
    const point = camera.position.clone().addScaledVector(forward, stageDistance);
    // The widest thing there that still shows inside most of the picture's width, through the lens.
    const viewW = 2 * stageDistance * lens.spread(lens.picture.x * 0.88);
    const scale = Math.min(1, viewW / CARD_W, (STAGE_VIEW * CARD_FILL) / CARD_H);
    return { point, scale };
  }

  async function openPrize() {
    const p = prize;
    if (phase !== 'ready' || !p) return;
    setPhase('busy');
    lineUp();
    const restaurant = upcoming as Restaurant;
    upcoming = null;
    // Its rating, photos and map were asked for as the handle turned. Nearly always they are in by now;
    // if not, wait a moment so the card comes out complete, but never for long.
    await Promise.race([upcomingReady, new Promise((r) => setTimeout(r, 1500))]);
    if (disposed) return;
    const { point, scale } = stagePoint();
    const size = STAGE_CAPSULE * scale;

    // Fly up to the camera.
    const p0 = p.group.position.clone();
    const q0 = p.group.quaternion.clone();
    const qi0 = p.inner.quaternion.clone();
    const q1 = camera.quaternion.clone().multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(0.35, 0, -0.3)));
    const identity = new THREE.Quaternion();
    const flap0 = machine.flap.rotation.x;
    sfx.whoosh();
    await tweens.add(
      0.85,
      (k) => {
        p.group.position.lerpVectors(p0, point, k);
        p.group.position.y += Math.sin(Math.max(0, k - 0.15) / 0.85 * Math.PI) * 0.45;
        p.group.quaternion.slerpQuaternions(q0, q1, k);
        p.inner.quaternion.slerpQuaternions(qi0, identity, k);
        p.inner.rotation.y += k * FULL_TURN;
        p.group.scale.setScalar(1 + (size - 1) * Math.max(0, k - 0.12) / 0.88);
        machine.flap.rotation.x =
          THREE.MathUtils.lerp(flap0, -1.5, THREE.MathUtils.smoothstep(k, 0, 0.06)) *
          (1 - THREE.MathUtils.smoothstep(k, 0.3, 0.55));
      },
      ease.inOut,
    );

    // Wind up: the halves twist against each other while the capsule trembles
    // harder and harder and is drawn out long, top from bottom, as if pulled
    // by both ends until the seam gives.
    stageScale = scale;
    const tremble = calm ? 0.25 : 1;
    const nudge = new THREE.Vector2();
    let clicks = 0;
    let beat = -1;
    await tweens.add(
      CHARGE,
      (k) => {
        const wound = ease.inOut(k);
        p.top.rotation.y = wound * 1.9;
        p.bottom.rotation.y = -wound * 1.9;
        const n = Math.floor(wound * 6);
        if (n > clicks) {
          clicks = n;
          sfx.click();
        }
        // A fresh nudge thirty times a second, so the tremble reads as steps and not a blur.
        const b = Math.floor(k * CHARGE * 30);
        if (b !== beat) {
          beat = b;
          const a = Math.random() * FULL_TURN;
          nudge.set(Math.cos(a), Math.sin(a));
        }
        const reach = (0.008 + 0.05 * k * k) * scale * tremble;
        p.group.position.set(point.x + nudge.x * reach, point.y + nudge.y * reach, point.z);
        p.inner.rotation.z = nudge.x * 0.22 * k * tremble;
        // Longer along the line the halves part on, and thinner across it. Never wider: it opens at the seam.
        const long = 1 + PULL * k * k;
        const thin = 1 / Math.sqrt(long);
        p.group.scale.set(size * thin, size * long, size * thin);
        // The seam starts to give.
        const gap = STRAIN * k * k * k;
        p.top.position.y = gap;
        p.bottom.position.y = -gap;
        quake = Math.max(quake, 1.6 * k * k * tremble);
      },
      ease.linear,
    );

    // Burst. Everything holds for a beat on a white frame, then lets go.
    sfx.pop();
    flash = calm ? 0.35 : 1;
    flashHold = HIT_STOP;
    await tweens.wait(HIT_STOP);
    quake = calm ? 0 : QUAKE;
    p.group.position.copy(point);
    p.group.scale.setScalar(size);
    p.inner.rotation.z = 0;

    const c = new Card(restaurant);
    card = c;
    cardTilt = -0.6;
    c.group.scale.setScalar(0.001);
    scene.add(c.group);
    p.scroll.visible = false;
    confetti.burst(point, scale);
    opts.onPick?.(restaurant);

    // The machine sinks back into the white behind it.
    void tweens.add(0.5, (k) => (sunk = k), ease.soft);

    // Rays snap out behind it, hold for a moment, and fade away to nothing.
    fitRays();
    rays.open = 0;
    rays.strength = 1;
    rays.mesh.visible = true;
    void tweens
      .add(0.45, (k) => (rays.open = k), ease.outBack)
      .then(() => tweens.wait(RAYS_HOLD))
      .then(() => tweens.add(RAYS_FADE, (k) => (rays.strength = 1 - k), ease.soft))
      .then(() => {
        rays.mesh.visible = false;
      });

    // Once the card is out, its mascot comes up over the top and its word lands with a jolt.
    void tweens.wait(MASCOT_AT).then(() => tweens.add(0.45, (k) => (c.peek = k), ease.outBack));
    void tweens
      .wait(WORD_AT)
      .then(() => tweens.add(0.14, (k) => (c.stamp = k), ease.linear))
      .then(() => {
        if (card === c && !calm) quake = Math.max(quake, 2.5);
      });

    const flyOff = tweens.add(
      0.9,
      (k) => {
        const away = STRAIN + ease.out(Math.min(1, k * 1.6)) * 0.75 + k * k * 2.2;
        p.top.position.y = away;
        p.bottom.position.y = -away;
        p.top.rotation.z = k * 0.9;
        p.bottom.rotation.z = k * 0.7;
        const shrink = 1 - ease.in(Math.max(0, k - 0.45) / 0.55);
        // Pulled out long while they are moving fastest, back to round as they slow.
        const long = 1 + 1.1 * Math.exp(-k * 7);
        const thin = 1 / Math.sqrt(long);
        p.top.scale.set(thin * shrink, long * shrink, thin * shrink);
        p.bottom.scale.set(thin * shrink, long * shrink, thin * shrink);
      },
      ease.linear,
    );
    await tweens.add(
      0.6,
      (u) => {
        // The card shoots out tall and thin, overshoots into a squat wobble, then settles.
        const k = ease.outBack(u);
        const grown = Math.max(0.001, k) * scale;
        const early = Math.pow(1 - u, 3);
        const wobble = Math.sin(u * Math.PI * 3) * (1 - u) * 0.16;
        c.group.scale.set(grown * (1 - early * 0.5 + wobble), grown * (1 + early * 0.9 - wobble), grown);
        cardTilt = (1 - k) * -0.6 - 0.03;
      },
      ease.linear,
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
    const s0 = c.group.scale.x;
    const sunk0 = sunk;
    void tweens.add(0.3, (k) => (sunk = sunk0 * (1 - k)), ease.soft);
    await tweens.add(0.3, (k) => c.group.scale.setScalar(Math.max(0.001, s0 * (1 - k))), ease.inBack);
    rays.mesh.visible = false;
    scene.remove(c.group);
    c.dispose();
    card = null;
    opts.onPick?.(null);
    if (pit.count === 0) pit.fill(CAPSULES_IN_DOME);
    setPhase('idle');
  }

  // ---------- pointer and keyboard ----------

  const raycaster = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  const aim = new THREE.Vector2();
  const pointer = new THREE.Vector2();
  let drag: { id: number; lastAngle: number; moved: number } | null = null;

  function toNdc(e: PointerEvent) {
    const r = canvas.getBoundingClientRect();
    ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    return r;
  }

  /** Aim through the lens: what shows at a spot in the picture is not where the camera has it. */
  function aimAt(spot: THREE.Vector2) {
    raycaster.setFromCamera(lens.toCamera(aim.copy(spot)), camera);
  }

  function hits(target: THREE.Object3D) {
    aimAt(ndc);
    return raycaster.intersectObject(target, true).length > 0;
  }

  /** Is this spot in the picture on the waiting capsule, or on the outlet it sits in? */
  function onPrize(spot: THREE.Vector2) {
    if (!prize) return false;
    aimAt(spot);
    return raycaster.ray.intersectsBox(machine.outlet) || raycaster.intersectObject(prize.group, true).length > 0;
  }

  /** Angle of the pointer around the dial, on screen. Clockwise is positive. */
  function angleAroundDial(e: PointerEvent, r: DOMRect): number | null {
    const centre = machine.dial.getWorldPosition(new THREE.Vector3()).project(camera);
    lens.toPicture(aim.set(centre.x, centre.y));
    const cx = r.left + ((aim.x + 1) / 2) * r.width;
    const cy = r.top + ((1 - aim.y) / 2) * r.height;
    const dx = e.clientX - cx;
    const dy = e.clientY - cy;
    if (Math.hypot(dx, dy) < 10) return null;
    return Math.atan2(dy, dx);
  }

  function onPointerDown(e: PointerEvent) {
    sfx.unlock();
    const r = toNdc(e);
    if (setup) {
      aimAt(ndc);
      const { action } = setup.hit(raycaster);
      if (action) {
        sfx.click(0);
        opts.onSetup?.(action);
      }
      return;
    }
    if (phase === 'idle' && hits(machine.dial)) {
      drag = { id: e.pointerId, lastAngle: angleAroundDial(e, r) ?? 0, moved: 0 };
      canvas.setPointerCapture(e.pointerId);
      canvas.style.cursor = 'grabbing';
      idleFor = 0;
    } else if (phase === 'ready' && onPrize(ndc)) {
      void openPrize();
    } else if (phase === 'revealed') {
      void reset();
    }
  }

  function onPointerMove(e: PointerEvent) {
    const r = toNdc(e);
    pointer.copy(ndc);
    hovering = e.pointerType !== 'touch';
    if (setup) {
      aimAt(ndc);
      canvas.style.cursor = setup.hit(raycaster).action ? 'pointer' : 'default';
      return;
    }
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
    // While a capsule waits, the frame loop looks after the cursor: the capsule moves under a still mouse.
    if (phase === 'idle') canvas.style.cursor = hits(machine.dial) ? 'grab' : 'default';
    else if (phase !== 'ready') canvas.style.cursor = phase === 'revealed' ? 'pointer' : 'default';
  }

  function onPointerLeave() {
    hovering = false;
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
    // A key pressed on a control beside the picture belongs to that control.
    if (e.target instanceof Element && e.target.closest('button, a, input, select, textarea')) return;
    e.preventDefault();
    sfx.unlock();
    if (setup) {
      opts.onSetup?.({ type: 'next' });
      return;
    }
    if (phase === 'idle') void autoTwist();
    else if (phase === 'ready') void openPrize();
    else if (phase === 'revealed') void reset();
  }

  canvas.addEventListener('pointerdown', onPointerDown);
  canvas.addEventListener('pointermove', onPointerMove);
  canvas.addEventListener('pointerup', onPointerUp);
  canvas.addEventListener('pointercancel', onPointerUp);
  canvas.addEventListener('pointerleave', onPointerLeave);
  window.addEventListener('keydown', onKeyDown);

  // ---------- sizing ----------

  /** The most finely the camera draws under the lens: 3 times, less on a slow graphics card. */
  let finest = 3;

  function resize() {
    const w = canvas.clientWidth || 1;
    const h = canvas.clientHeight || 1;
    const aspect = w / h;
    // Draw small: each drawn pixel covers a block of screen pixels, and the page scales it up unsmoothed.
    // A tall, narrow window shows the machine smaller, so it gets smaller blocks to keep the same detail.
    // The block is a whole number of the screen's own pixels, which on a sharp screen are finer than CSS ones.
    const sharp = window.devicePixelRatio || 1;
    const block = Math.max(SMALLEST_BLOCK, Math.round((Math.min(h, (w * reachY) / reachX) * sharp) / ROWS));
    renderer.setPixelRatio(sharp / block);
    renderer.setSize(w, h, false);
    renderer.getDrawingBufferSize(drawn);
    hud.resize(drawn.x, drawn.y);

    // Take in enough to fit the machine, up and across.
    const half = Math.max(reachY, reachX / aspect) / FILL;
    lens.fit(aspect, half);
    camera.aspect = aspect;
    camera.fov = lens.fov;
    camera.updateProjectionMatrix();
    stageDistance = STAGE_VIEW / (2 * half);

    // The lens enlarges the middle of what the camera drew, so the camera draws that much finer.
    const finer = Math.min(finest, Math.ceil(lens.zoom));
    composer.setPixelRatio(1);
    composer.setSize(drawn.x * finer, drawn.y * finer);
    retro.uniforms.lensPicture.value.copy(lens.picture);
    retro.uniforms.lensCamera.value.copy(lens.camera);
    retro.uniforms.source.value.set(drawn.x * finer, drawn.y * finer);
    set.layout(camera, home, lookAt, (p) => lens.toCamera(p));
    // An open card is re-fitted, so turning a phone round does not leave it the wrong size.
    if (card && phase === 'revealed') {
      stageScale = stagePoint().scale;
      card.group.scale.setScalar(stageScale);
      fitRays();
    }
  }
  // Resizing wipes the canvas, so draw again straight away or the picture blinks.
  const observer = new ResizeObserver(() => {
    resize();
    draw(0);
  });
  observer.observe(canvas);
  resize();

  // ---------- frame loop ----------

  let last = performance.now();
  let elapsed = 0;
  const camPos = home.clone();
  camera.position.copy(camPos);
  camera.lookAt(lookAt);
  let raf = 0;

  function frame() {
    if (disposed) return;
    raf = requestAnimationFrame(frame);
    const now = performance.now();
    const dt = Math.min((now - last) / 1000, 0.05);
    last = now;
    tick(dt);
  }

  /** Move everything on by `dt` seconds and draw it. */
  function tick(dt: number) {
    elapsed += dt;
    const t = elapsed;

    tweens.update(dt);
    pit.step(dt);
    confetti.update(dt);

    // The dial, with a little "turn me" wiggle when nobody has touched it.
    idleFor += dt;
    const nudge = phase === 'idle' && !drag && idleFor > 2.5 ? Math.sin(t * 9) * 0.07 * Math.max(0, Math.sin(t * 1.4)) : 0;
    machine.dial.rotation.z = -(dialAngle + nudge);

    // The capsule in the tray hops to ask for a tap. Point at the outlet and
    // the flap swings right up and the capsule rolls out to meet the pointer.
    if (phase === 'ready' && prize) {
      const over = hovering && onPrize(pointer);
      canvas.style.cursor = over ? 'pointer' : 'default';
      revealSpeed += ((over ? 1 : 0) - reveal) * REVEAL_PULL * dt - revealSpeed * REVEAL_DRAG * dt;
      reveal += revealSpeed * dt;
      const out = SLIDE_OUT * reveal;
      const s = t - readyAt;
      const hop = Math.abs(Math.sin(s * 5)) * 0.05 * Math.max(0, Math.sin(s * 1.6));
      const still = 1 - THREE.MathUtils.clamp(reveal, 0, 1);
      prize.group.position.set(machine.trayRest.x, machine.trayRest.y + hop * still, machine.trayRest.z + PEEK + out);
      // It rolls as it comes, and once out it rocks a little: pick me up.
      prize.group.rotation.x = LANDED_ROLL + out / CAPSULE_R;
      prize.group.rotation.z = Math.sin(t * 7) * 0.09 * (1 - still);
      machine.flap.rotation.x = THREE.MathUtils.lerp(FLAP_AJAR, FLAP_OPEN, reveal);
    }

    // Camera drifts a touch with the pointer. Not at all for people who ask for less motion.
    const drift = calm ? 0 : 1;
    camPos.set(home.x + pointer.x * CAMERA_DRIFT.x * drift, home.y + pointer.y * CAMERA_DRIFT.y * drift, home.z);
    camera.position.lerp(camPos, 1 - Math.exp(-dt * CAMERA_FOLLOW));
    camera.lookAt(lookAt);

    // The card stays centred in front of the camera, swaying a little. The rays, while they last, are behind it.
    camera.getWorldDirection(forward);
    const behind = stageDistance + RAYS_BEHIND * stageScale;
    rays.update(dt, camera, forward, behind);
    haze.visible = sunk * HAZE > 0;
    haze.material.opacity = sunk * HAZE;
    haze.position.copy(camera.position).addScaledVector(forward, behind + 0.05);
    haze.quaternion.copy(camera.quaternion);
    // The contact shading goes with it. It is worked out from the machine alone, and
    // would print the shade between the capsules straight through the card's word and mascot.
    gtao.blendIntensity = 1 - sunk;
    if (setup) {
      // As big as the picture lets it be, square on to the camera, with the same slow sway as a card.
      const wide = 2 * stageDistance * lens.spread(lens.picture.x * 0.9);
      const tall = 2 * stageDistance * lens.spread(lens.picture.y * 0.86);
      setup.group.scale.setScalar(Math.min(wide / SETUP_W, tall / SETUP_H, 1.25));
      setup.group.position.copy(camera.position).addScaledVector(forward, stageDistance);
      setup.group.quaternion.copy(camera.quaternion);
      setup.group.rotateZ(Math.sin(t * 1.3) * 0.01);
    }
    if (card) {
      card.group.position.copy(camera.position).addScaledVector(forward, stageDistance);
      card.group.quaternion.copy(camera.quaternion);
      card.group.rotateZ(cardTilt + Math.sin(t * 1.3) * 0.012);
      card.update(t);
    }

    // The flash and the shake die away on their own. The shake moves in whole
    // drawn pixels, thirty times a second, so it is as chunky as the picture.
    if (flashHold > 0) flashHold -= dt;
    else flash *= Math.exp(-dt * FLASH_FADE);
    quake *= Math.exp(-dt * QUAKE_FADE);
    jolt -= dt;
    if (jolt <= 0) {
      jolt = 1 / 30;
      const a = Math.random() * FULL_TURN;
      retro.uniforms.shake.value.set(Math.round(Math.cos(a) * quake) / drawn.x, Math.round(Math.sin(a) * quake) / drawn.y);
    }
    retro.uniforms.flash.value = flash < 0.01 ? 0 : flash;

    set.update(t);
    hud.update(t);
    draw(dt);
  }
  setPhase('idle');
  frame();

  // ---------- loading ----------

  // The lighting and the surface scans arrive one by one, and each makes the
  // machine's materials rebuild. All that happens behind the page's loading
  // screen: once everything is in, the shaders are built, a few frames are
  // drawn so the pictures are on the graphics card, and only then is it shown.
  const parts = [studioReady, ...scansLoading()];
  let arrived = 0;
  for (const part of parts) void part.finally(() => !disposed && opts.onProgress?.(++arrived / parts.length));
  void Promise.allSettled(parts)
    .then(() => renderer.compileAsync(scene, camera))
    .catch(() => {})
    .then(() => frames(3))
    .then(() => {
      if (disposed) return;
      opts.onReady?.();
      watchSpeed();
      // Getting the sound ready takes a moment: do it now, while nothing moves, not on the first turn.
      (window.requestIdleCallback ?? ((f: () => void) => setTimeout(f, 200)))(() => !disposed && sfx.prepare());
    });
  const frames = (n: number) => new Promise<void>((done) => {
    const next = () => (n-- <= 0 ? done() : requestAnimationFrame(next));
    next();
  });

  /**
   * A slower graphics card (an older phone or laptop) can't keep up with the
   * contact shading, the most costly step. If frames come slowly for a couple
   * of seconds, it is switched off, then step by step the extra-fine drawing
   * under the lens, until the machine turns smoothly. The first step barely
   * shows; the last makes the middle of the picture a little softer.
   */
  function watchSpeed() {
    const times: number[] = [];
    let before = performance.now();
    let spent = 0;
    let level = 0;
    const check = () => {
      if (disposed || level >= 3) return;
      requestAnimationFrame(check);
      const now = performance.now();
      const dt = now - before;
      before = now;
      // A hidden page is held back by the browser: that says nothing about speed.
      if (document.hidden || dt > 1000) return void ((times.length = 0), (spent = 0));
      times.push(dt);
      spent += dt;
      // Judge every two seconds, by the typical frame.
      if (spent < 2000) return;
      const typical = [...times].sort((a, b) => a - b)[times.length >> 1];
      times.length = 0;
      spent = 0;
      if (typical < 22) return;
      level++;
      if (level === 1) gtao.enabled = false;
      else {
        finest = level === 2 ? 2 : 1;
        resize();
      }
    };
    requestAnimationFrame(check);
  }

  return {
    setRestaurants(list) {
      if (list.length > 0) {
        nextRestaurant = shuffleBag(list);
        // A place lined up before the change may no longer be allowed: unless its capsule is already out, choose again.
        if (phase === 'idle') upcoming = null;
      }
    },
    setSetup(view) {
      if (view) {
        if (!setup) {
          setup = new Setup();
          scene.add(setup.group);
          sunk = 1;
          hud.setText('');
          opts.onHint('');
        }
        setup.paint(view);
      } else if (setup) {
        scene.remove(setup.group);
        setup.dispose();
        setup = null;
        canvas.style.cursor = 'default';
        if (!card) void tweens.add(0.5, (k) => (sunk = 1 - k), ease.soft);
        if (phase !== 'busy') {
          hud.setText(HINTS[phase]);
          opts.onHint(HINTS[phase]);
        }
      }
    },
    dispose() {
      disposed = true;
      cancelAnimationFrame(raf);
      observer.disconnect();
      tweens.clear();
      canvas.removeEventListener('pointerdown', onPointerDown);
      canvas.removeEventListener('pointermove', onPointerMove);
      canvas.removeEventListener('pointerup', onPointerUp);
      canvas.removeEventListener('pointercancel', onPointerUp);
      canvas.removeEventListener('pointerleave', onPointerLeave);
      window.removeEventListener('keydown', onKeyDown);
      envMap.dispose();
      set.dispose();
      rays.dispose();
      haze.geometry.dispose();
      haze.material.dispose();
      hud.dispose();
      composer.dispose();
      renderer.dispose();
    },
  };
}
