import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { SoundEngine } from './audio';
import { animateFlashRig, buildFlashModel, type FlashRig } from './flashModel';
import {
  buildHudSnapshot,
  createInitialState,
  resetForRun,
  respawnPlayer,
  setupHouseTutorial,
  stepSimulation,
  transitionToCity,
} from './rules';
import { createProceduralTextures, type ProceduralTextureSet } from './textures';
import type {
  GamePhase,
  HudSnapshot,
  InputSnapshot,
  SimEvent,
  SimulationState,
  UniverseId,
} from './types';
import { UNIVERSES } from './universes';
import { buildWorldPools, type WorldPools } from './worldBuilder';

const _camDesiredPos = new THREE.Vector3();
const _camLookTarget = new THREE.Vector3();

function detectSoftwareWebGL(): boolean {
  const probeCanvas = document.createElement('canvas');
  const gl = probeCanvas.getContext('webgl2');
  if (!gl) return true;
  const ext = gl.getExtension('WEBGL_debug_renderer_info');
  const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
  const gpu = String(gl.getParameter(param));
  gl.getExtension('WEBGL_lose_context')?.loseContext();
  return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
}

export interface FlashEngineCallbacks {
  onHudUpdate: (snapshot: HudSnapshot) => void;
  onWebglError?: (message: string) => void;
}

export class FlashEngine {
  private container: HTMLElement;
  private callbacks: FlashEngineCallbacks;
  private renderer!: THREE.WebGLRenderer;
  private composer!: EffectComposer;
  private scene!: THREE.Scene;
  private camera!: THREE.PerspectiveCamera;
  private isSoftwareGl: boolean;
  private textures!: ProceduralTextureSet;
  private flashRig!: FlashRig;
  private world!: WorldPools;
  private sound = new SoundEngine();

  private keyLight!: THREE.DirectionalLight;
  private hemiLight!: THREE.HemisphereLight;
  private rimLight!: THREE.DirectionalLight;
  private fog!: THREE.FogExp2;

  private sim: SimulationState;
  private activeUniverse: UniverseId;
  private currentWorldLevel: 'house' | 'city' = 'city';
  private keysHeld = new Set<string>();
  private jumpQueued = false;
  private lightningQueued = false;
  private riftQueued = false;
  private touchMoveX = 0;
  private touchPhaseHeld = false;
  private pointerNormX = 0;
  private pointerNormY = 0;
  private prevGamepadButtons: boolean[] = [];

  private frameId = 0;
  private disposed = false;
  private lastTimestamp = 0;
  private hudSyncAccumulator = 0;
  private resizeObserver: ResizeObserver | null = null;
  private envRT: THREE.WebGLRenderTarget | null = null;

  constructor(
    container: HTMLElement,
    callbacks: FlashEngineCallbacks,
    autostart: boolean,
    initialUniverse: UniverseId = 'earth1'
  ) {
    this.container = container;
    this.callbacks = callbacks;
    this.isSoftwareGl = detectSoftwareWebGL();
    this.sim = createInitialState(initialUniverse, this.readSavedBest());
    this.activeUniverse = this.sim.universe;

    if (autostart) {
      this.sim = resetForRun(this.sim, initialUniverse);
    }
    this.syncBodyDataset();

    try {
      this.initThree();
      this.bindEvents();
      this.applyUniverseAtmosphere(this.sim.universe);
      this.callbacks.onHudUpdate(buildHudSnapshot(this.sim));
      this.lastTimestamp = performance.now();
      this.tick(this.lastTimestamp);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to initialize 3D WebGL viewport.';
      this.callbacks.onWebglError?.(msg);
    }
  }

  private readSavedBest(): number {
    try {
      const raw = window.localStorage.getItem('flash_parallel_best_score');
      const parsed = raw ? Number(raw) : 0;
      return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
    } catch {
      return 0;
    }
  }

  private saveBest(score: number): void {
    try {
      window.localStorage.setItem('flash_parallel_best_score', String(Math.round(score)));
    } catch {
      // Ignore storage errors
    }
  }

  private syncBodyDataset(): void {
    document.body.dataset.state = this.sim.phase;
    document.body.dataset.universe = this.sim.universe;
  }

  private initThree(): void {
    const width = Math.max(1, this.container.clientWidth || window.innerWidth);
    const height = Math.max(1, this.container.clientHeight || window.innerHeight);

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;
    this.renderer.setPixelRatio(
      this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2)
    );
    this.renderer.setSize(width, height);
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    const uni = UNIVERSES[this.sim.universe];
    this.scene.background = new THREE.Color(uni.skyHex);
    this.fog = new THREE.FogExp2(uni.fogHex, uni.fogDensity);
    this.scene.fog = this.fog;

    // Studio Environment Reflections on every device (mandatory for gold & clearcoat!)
    const pmremGenerator = new THREE.PMREMGenerator(this.renderer);
    const roomEnv = new RoomEnvironment();
    this.envRT = pmremGenerator.fromScene(roomEnv, 0.04);
    this.scene.environment = this.envRT.texture;
    roomEnv.dispose();
    pmremGenerator.dispose();

    this.camera = new THREE.PerspectiveCamera(58, width / height, 0.2, 420);
    if (this.sim.phase === 'title') {
      this.camera.position.set(1.6, 1.85, 3.8);
      this.camera.lookAt(0, 1.15, 0);
    } else {
      this.camera.position.set(0, 3.6, 7.6);
      this.camera.lookAt(0, 1.4, -12);
    }

    // 3-Point Warm/Cool Lighting Rig
    this.keyLight = new THREE.DirectionalLight(uni.keyLightHex, uni.keyLightIntensity);
    this.keyLight.position.set(16, 26, 14);
    this.keyLight.castShadow = !this.isSoftwareGl;
    this.keyLight.shadow.mapSize.set(1024, 1024);
    this.keyLight.shadow.camera.near = 2;
    this.keyLight.shadow.camera.far = 90;
    const d = 24;
    this.keyLight.shadow.camera.left = -d;
    this.keyLight.shadow.camera.right = d;
    this.keyLight.shadow.camera.top = d;
    this.keyLight.shadow.camera.bottom = -d;
    this.keyLight.shadow.bias = -0.0005;
    this.keyLight.shadow.normalBias = 0.02;
    this.scene.add(this.keyLight);
    this.scene.add(this.keyLight.target);

    this.hemiLight = new THREE.HemisphereLight(
      uni.hemiSkyHex,
      uni.hemiGroundHex,
      uni.hemiIntensity
    );
    this.scene.add(this.hemiLight);

    this.rimLight = new THREE.DirectionalLight(uni.rimLightHex, uni.rimIntensity);
    this.rimLight.position.set(-14, 10, -22);
    this.scene.add(this.rimLight);
    this.scene.add(this.rimLight.target);

    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    this.textures = createProceduralTextures(maxAniso);
    this.flashRig = buildFlashModel(this.textures.chestEmblem, this.textures.contactShadow);
    this.scene.add(this.flashRig.root);

    this.world = buildWorldPools(this.textures);
    this.scene.add(this.world.root);

    // AAA Cinematic Post-Processing Chain (RenderPass + Custom Speed Motion Blur Pass)
    const composer = new EffectComposer(this.renderer);
    composer.addPass(new RenderPass(this.scene, this.camera));

    const speedBlurShader: THREE.ShaderMaterialParameters = {
      uniforms: {
        tDiffuse: { value: null },
        uSpeedFactor: { value: 0.0 },
      },
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform sampler2D tDiffuse;
        uniform float uSpeedFactor;
        varying vec2 vUv;
        void main() {
          vec2 uv = vUv;
          vec4 color = texture2D(tDiffuse, uv);
          if (uSpeedFactor > 0.05) {
            vec2 dir = vec2(0.5, 0.5) - uv;
            float dist = length(dir);
            dir = normalize(dir);
            vec4 sum = color;
            float weight = 1.0;
            int samples = int(min(8.0, 3.0 + uSpeedFactor * 5.0));
            for (int i = 1; i < 8; i++) {
              if (i >= samples) break;
              float f = float(i) / 8.0;
              sum += texture2D(tDiffuse, uv - dir * f * uSpeedFactor * 0.025);
              weight += 1.0;
            }
            color = sum / weight;
            // Add slight speed chromatic aberration fringe
            color.r = texture2D(tDiffuse, uv - dir * uSpeedFactor * 0.015).r;
            color.b = texture2D(tDiffuse, uv + dir * uSpeedFactor * 0.015).b;
          }
          gl_FragColor = color;
        }
      `,
    };

    const blurPass = new ShaderPass(speedBlurShader);
    blurPass.renderToScreen = true;
    composer.addPass(blurPass);
    this.composer = composer;

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }
  }

  private applyUniverseAtmosphere(universeId: UniverseId): void {
    const uni = UNIVERSES[universeId];
    (this.scene.background as THREE.Color).setHex(uni.skyHex);
    this.fog.color.setHex(uni.fogHex);
    this.fog.density = uni.fogDensity;
    this.keyLight.color.setHex(uni.keyLightHex);
    this.keyLight.intensity = uni.keyLightIntensity;
    this.hemiLight.color.setHex(uni.hemiSkyHex);
    this.hemiLight.groundColor.setHex(uni.hemiGroundHex);
    this.hemiLight.intensity = uni.hemiIntensity;
    this.rimLight.color.setHex(uni.rimLightHex);
    this.rimLight.intensity = uni.rimIntensity;
    this.world.syncUniverseVisuals(uni);
  }

  private clearInputs(): void {
    this.keysHeld.clear();
    this.jumpQueued = false;
    this.lightningQueued = false;
    this.riftQueued = false;
    this.touchMoveX = 0;
    this.touchPhaseHeld = false;
  }

  private onKeyDown = (e: KeyboardEvent): void => {
    const code = e.code;
    if (
      ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(code)
    ) {
      e.preventDefault();
    }

    this.sound.unlock();

    if (code === 'KeyM' && !e.repeat) {
      this.toggleMute();
      return;
    }

    if ((code === 'Escape' || code === 'KeyP') && !e.repeat) {
      if (this.sim.phase === 'playing') {
        this.pauseGame();
      } else if (this.sim.phase === 'paused') {
        this.resumeGame();
      }
      return;
    }

    if (code === 'KeyR' && !e.repeat && (this.sim.phase === 'playing' || this.sim.phase === 'paused')) {
      this.startRun(this.sim.universe);
      return;
    }

    if ((code === 'Enter' || code === 'Space') && !e.repeat && this.sim.phase === 'title') {
      this.startRun(this.sim.universe);
      return;
    }

    if (this.sim.phase !== 'playing') return;

    if (!this.keysHeld.has(code)) {
      if (code === 'Space') this.jumpQueued = true;
      if (code === 'KeyF') this.lightningQueued = true;
      if (code === 'KeyE') this.riftQueued = true;
    }
    this.keysHeld.add(code);
  };

  private onKeyUp = (e: KeyboardEvent): void => {
    this.keysHeld.delete(e.code);
  };

  private onPointerMove = (e: PointerEvent): void => {
    const rect = this.container.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    this.pointerNormX = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    this.pointerNormY = ((e.clientY - rect.top) / rect.height) * 2 - 1;
  };

  private onCanvasPointerDown = (e: PointerEvent): void => {
    this.sound.unlock();
    if (this.sim.phase !== 'playing') return;
    if (e.button === 0) {
      this.lightningQueued = true;
    } else if (e.button === 2) {
      this.touchPhaseHeld = true;
    }
  };

  private onCanvasPointerUp = (e: PointerEvent): void => {
    if (e.button === 2) this.touchPhaseHeld = false;
  };

  private onBlurOrHide = (): void => {
    this.clearInputs();
  };

  private onContextMenu = (e: MouseEvent): void => {
    if (this.sim.phase === 'playing') e.preventDefault();
  };

  private handleResize = (): void => {
    if (this.disposed || !this.renderer || !this.camera) return;
    const w = Math.max(1, this.container.clientWidth || window.innerWidth);
    const h = Math.max(1, this.container.clientHeight || window.innerHeight);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
    this.composer?.setSize(w, h);
  };

  private bindEvents(): void {
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('blur', this.onBlurOrHide);
    document.addEventListener('visibilitychange', this.onBlurOrHide);
    this.container.addEventListener('pointermove', this.onPointerMove);
    this.renderer.domElement.addEventListener('pointerdown', this.onCanvasPointerDown);
    window.addEventListener('pointerup', this.onCanvasPointerUp);
    this.renderer.domElement.addEventListener('contextmenu', this.onContextMenu);

    if (typeof ResizeObserver !== 'undefined') {
      this.resizeObserver = new ResizeObserver(this.handleResize);
      this.resizeObserver.observe(this.container);
    } else {
      window.addEventListener('resize', this.handleResize);
    }
  }

  public startRun(universe?: UniverseId): void {
    this.sound.unlock();
    const targetUni = universe ?? this.sim.universe;
    this.sim = resetForRun(this.sim, targetUni);
    this.activeUniverse = targetUni;
    this.currentWorldLevel = 'city';
    this.world.setLevel('city');
    this.applyUniverseAtmosphere(targetUni);
    this.clearInputs();
    this.syncBodyDataset();
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
    this.callbacks.onHudUpdate(buildHudSnapshot(this.sim));
  }

  public startHouseTutorial(): void {
    this.sound.unlock();
    setupHouseTutorial(this.sim);
    this.activeUniverse = this.sim.universe;
    this.currentWorldLevel = 'house';
    this.world.setLevel('house');
    this.applyUniverseAtmosphere(this.sim.universe);
    this.clearInputs();
    this.syncBodyDataset();
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
    this.callbacks.onHudUpdate(buildHudSnapshot(this.sim));
  }

  public exitHouseToCity(): void {
    this.sound.unlock();
    const events: SimEvent[] = [];
    transitionToCity(this.sim, events);
    this.currentWorldLevel = 'city';
    this.world.setLevel('city');
    this.callbacks.onHudUpdate(buildHudSnapshot(this.sim));
  }

  public respawnPlayer(): void {
    this.sound.unlock();
    respawnPlayer(this.sim);
    this.syncBodyDataset();
    this.callbacks.onHudUpdate(buildHudSnapshot(this.sim));
  }

  public previewUniverseOnTitle(universe: UniverseId): void {
    if (this.sim.phase !== 'title') return;
    this.sim.universe = universe;
    this.activeUniverse = universe;
    this.applyUniverseAtmosphere(universe);
    this.syncBodyDataset();
    this.callbacks.onHudUpdate(buildHudSnapshot(this.sim));
  }

  public pauseGame(): void {
    if (this.sim.phase !== 'playing') return;
    this.sim.phase = 'paused';
    this.clearInputs();
    this.syncBodyDataset();
    this.callbacks.onHudUpdate(buildHudSnapshot(this.sim));
  }

  public resumeGame(): void {
    if (this.sim.phase !== 'paused') return;
    this.sim.phase = 'playing';
    this.clearInputs();
    this.lastTimestamp = performance.now();
    this.syncBodyDataset();
    this.callbacks.onHudUpdate(buildHudSnapshot(this.sim));
  }

  public returnToTitle(): void {
    this.sim = createInitialState(this.sim.universe, Math.max(this.sim.bestScore, this.sim.score));
    this.activeUniverse = this.sim.universe;
    this.applyUniverseAtmosphere(this.sim.universe);
    this.clearInputs();
    this.syncBodyDataset();
    this.callbacks.onHudUpdate(buildHudSnapshot(this.sim));
  }

  public toggleMute(): boolean {
    const next = !this.sound.isMuted();
    this.sound.setMuted(next);
    return next;
  }

  public isMuted(): boolean {
    return this.sound.isMuted();
  }

  public setTouchSteer(x: number): void {
    this.touchMoveX = x;
  }

  public setTouchPhase(held: boolean): void {
    this.sound.unlock();
    this.touchPhaseHeld = held;
  }

  public triggerTouchJump(): void {
    this.sound.unlock();
    this.jumpQueued = true;
  }

  public triggerTouchLightning(): void {
    this.sound.unlock();
    this.lightningQueued = true;
  }

  public triggerTouchRift(): void {
    this.sound.unlock();
    this.riftQueued = true;
  }

  private pollGamepad(): {
    moveX: number;
    moveZ: number;
    jumpHeld: boolean;
    phaseHeld: boolean;
  } {
    const out = { moveX: 0, moveZ: 0, jumpHeld: false, phaseHeld: false };
    if (typeof navigator === 'undefined' || !navigator.getGamepads) return out;
    const pads = navigator.getGamepads();
    let pad: Gamepad | null = null;
    for (let i = 0; i < pads.length; i++) {
      if (pads[i] && pads[i]!.connected) {
        pad = pads[i];
        break;
      }
    }
    if (!pad) return out;

    const deadzone = 0.2;
    const ax = pad.axes[0] ?? 0;
    const ay = pad.axes[1] ?? 0;
    if (Math.abs(ax) > deadzone) out.moveX = ax;
    if (Math.abs(ay) > deadzone) out.moveZ = ay;

    // D-pad Left/Right/Up/Down (14, 15, 12, 13)
    const btn = (idx: number) => Boolean(pad.buttons[idx]?.pressed);
    if (btn(14)) out.moveX -= 1;
    if (btn(15)) out.moveX += 1;
    if (btn(12)) out.moveZ -= 1;
    if (btn(13)) out.moveZ += 1;

    const justPressed = (idx: number) => btn(idx) && !this.prevGamepadButtons[idx];

    // Start (9) pauses/resumes; A (0) starts on Title or Jumps in-game
    if (justPressed(9)) {
      if (this.sim.phase === 'playing') this.pauseGame();
      else if (this.sim.phase === 'paused') this.resumeGame();
    }
    if (this.sim.phase === 'title' && justPressed(0)) {
      this.startRun(this.sim.universe);
    }

    if (this.sim.phase === 'playing') {
      out.jumpHeld = btn(0); // A / Cross
      out.phaseHeld = btn(4) || (pad.buttons[6]?.value ?? 0) > 0.25; // LB or LT
      if (justPressed(0)) this.jumpQueued = true;
      if (justPressed(2) || justPressed(7)) this.lightningQueued = true; // X / RT
      if (justPressed(1) || justPressed(5)) this.riftQueued = true; // B / RB
    }

    for (let i = 0; i < pad.buttons.length; i++) {
      this.prevGamepadButtons[i] = btn(i);
    }
    return out;
  }

  private buildInputSnapshot(): InputSnapshot {
    const gp = this.pollGamepad();
    let moveX = this.touchMoveX + gp.moveX;
    if (this.keysHeld.has('KeyA') || this.keysHeld.has('ArrowLeft')) moveX -= 1;
    if (this.keysHeld.has('KeyD') || this.keysHeld.has('ArrowRight')) moveX += 1;

    let moveZ = gp.moveZ;
    if (this.keysHeld.has('KeyW') || this.keysHeld.has('ArrowUp')) moveZ -= 1;
    if (this.keysHeld.has('KeyS') || this.keysHeld.has('ArrowDown')) moveZ += 1;

    const snap: InputSnapshot = {
      moveX: Math.max(-1, Math.min(1, moveX)),
      moveZ: Math.max(-1, Math.min(1, moveZ)),
      jumpHeld: this.keysHeld.has('Space') || gp.jumpHeld,
      jumpJustPressed: this.jumpQueued,
      phaseHeld:
        this.keysHeld.has('ShiftLeft') ||
        this.keysHeld.has('ShiftRight') ||
        this.touchPhaseHeld ||
        gp.phaseHeld,
      lightningJustPressed: this.lightningQueued,
      riftJustPressed: this.riftQueued,
    };

    this.jumpQueued = false;
    this.lightningQueued = false;
    this.riftQueued = false;
    return snap;
  }

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) {
        if (sync) gl.deleteSync(sync);
        return;
      }
      const status = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (status === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private tick = (now: number): void => {
    if (this.disposed) return;
    const rawDt = (now - this.lastTimestamp) / 1000;
    this.lastTimestamp = now;
    const dt = Math.min(Math.max(rawDt, 0.001), 0.05);

    const prevPhase: GamePhase = this.sim.phase;
    const input = this.buildInputSnapshot();

    if (this.sim.phase === 'playing') {
      const events = stepSimulation(this.sim, input, dt);
      if (this.sim.currentLevel !== this.currentWorldLevel) {
        this.currentWorldLevel = this.sim.currentLevel;
        this.world.setLevel(this.sim.currentLevel);
        this.callbacks.onHudUpdate(buildHudSnapshot(this.sim));
      }
      if (this.sim.universe !== this.activeUniverse) {
        this.activeUniverse = this.sim.universe;
        this.applyUniverseAtmosphere(this.activeUniverse);
        this.syncBodyDataset();
        this.callbacks.onHudUpdate(buildHudSnapshot(this.sim));
      }
      if (this.sim.phase !== prevPhase) {
        this.saveBest(this.sim.bestScore);
        this.syncBodyDataset();
        this.callbacks.onHudUpdate(buildHudSnapshot(this.sim));
      }

      // Trigger particle bursts & audio from simulation events
      this.sound.handleEvents(events);
      for (const ev of events) {
        if (ev.type === 'orb_pickup') {
          this.world.spawnBurst(ev.x ?? 0, ev.y ?? 1, ev.z ?? 0, 8, 0xfacc15, 7);
        } else if (ev.type === 'enemy_hit') {
          this.world.spawnBurst(ev.x ?? 0, ev.y ?? 1, ev.z ?? 0, 10, 0xfef08a, 11);
        } else if (ev.type === 'enemy_ko') {
          this.world.spawnBurst(ev.x ?? 0, ev.y ?? 1, ev.z ?? 0, 24, 0xf97316, 15);
        } else if (ev.type === 'player_hurt') {
          this.world.spawnBurst(ev.x ?? 0, ev.y ?? 1, ev.z ?? 0, 18, 0xef4444, 12);
        } else if (ev.type === 'rift_shift') {
          this.world.spawnBurst(ev.x ?? 0, ev.y ?? 1, ev.z ?? 0, 26, 0x38bdf8, 16);
        } else if (ev.type === 'lightning_cast') {
          this.world.spawnBurst(ev.x ?? 0, ev.y ?? 1, ev.z ?? 0, 5, 0xfde047, 8);
        } else if (ev.type === 'enter_city') {
          this.world.spawnBurst(ev.x ?? 0, ev.y ?? 1, ev.z ?? 0, 35, 0xfacc15, 14);
        }
      }

      // Continuous Speed Force sparks when sprinting fast
      if (Math.random() < (this.sim.player.phasing ? 0.85 : 0.45)) {
        this.world.spawnBurst(
          this.sim.player.x + (Math.random() - 0.5) * 0.5,
          this.sim.player.y + 0.4 + Math.random() * 0.8,
          this.sim.player.z + 0.4,
          1,
          this.sim.player.phasing ? 0x38bdf8 : 0xfacc15,
          3.5
        );
      }

      this.hudSyncAccumulator += dt;
      if (this.hudSyncAccumulator >= 0.1) {
        this.hudSyncAccumulator = 0;
        this.callbacks.onHudUpdate(buildHudSnapshot(this.sim));
      }
    } else if (this.sim.phase === 'title') {
      this.sim.elapsed += dt;
    }

    // Update 3D Flash Rig, Scenery, Entities, Particles & Camera
    const p = this.sim.player;
    const isTitle = this.sim.phase === 'title';

    animateFlashRig(this.flashRig, p, isTitle, this.sim.elapsed, dt);
    this.world.updateScenery(isTitle ? 0 : p.z, this.sim.elapsed, p.phasing);
    this.world.syncEntities(
      this.sim.enemies,
      this.sim.projectiles,
      this.sim.orbs,
      this.sim.obstacles,
      this.sim.platforms,
      this.sim.portals,
      this.sim.universe,
      this.sim.elapsed
    );
    this.world.updateParticles(dt);
    this.world.updateTrail(
      p.x,
      p.y,
      p.z,
      this.sim.phase === 'playing',
      p.phasing,
      this.sim.elapsed
    );

    // Move key/rim light rigs with Flash so shadow frustum always stays centered!
    this.keyLight.position.set(p.x + 16, 26, p.z + 14);
    this.keyLight.target.position.set(p.x, 0, p.z - 12);
    this.rimLight.position.set(p.x - 14, 10, p.z - 22);
    this.rimLight.target.position.set(p.x, 1, p.z);

    // Camera choreography
    if (isTitle) {
      // Showcase Flash in the right/center negative-space framing with cursor parallax
      const orbitAngle = Math.sin(this.sim.elapsed * 0.45) * 0.25 + this.pointerNormX * 0.55;
      const camX = -0.65 + Math.sin(orbitAngle) * 3.4;
      const camZ = Math.cos(orbitAngle) * 3.4 + 0.5;
      const camY = 1.45 - this.pointerNormY * 0.35;
      _camDesiredPos.set(camX, camY, camZ);
      _camLookTarget.set(-0.55, 1.05, 0);
      this.camera.position.lerp(_camDesiredPos, 1 - Math.exp(-6 * dt));
      this.camera.lookAt(_camLookTarget);
      if (Math.abs(this.camera.fov - 50) > 0.2) {
        this.camera.fov += (50 - this.camera.fov) * (1 - Math.exp(-6 * dt));
        this.camera.updateProjectionMatrix();
      }
    } else {
      // 360-Degree Open-World Sandbox Chase Camera following Flash from behind based on facing heading
      const speedNorm = Math.min(1, Math.hypot(p.vx, p.vz) / 38);
      const targetFov = 58 + speedNorm * 12 + (p.phasing ? 6 : 0);
      this.camera.fov += (targetFov - this.camera.fov) * (1 - Math.exp(-7 * dt));
      this.camera.updateProjectionMatrix();

      const shake = this.sim.cameraTrauma * this.sim.cameraTrauma;
      const shakeX = (Math.sin(this.sim.elapsed * 57) * 0.5 + (Math.random() - 0.5) * 0.5) * shake * 0.65;
      const shakeY = (Math.cos(this.sim.elapsed * 63) * 0.5 + (Math.random() - 0.5) * 0.5) * shake * 0.45;

      const isHouse = this.sim.currentLevel === 'house';
      const camDist = isHouse ? 4.2 : 7.8;
      const camHeight = isHouse ? 2.3 : 3.5;
      const idealCamX = p.x - Math.sin(p.facingYaw) * camDist;
      const idealCamZ = p.z - Math.cos(p.facingYaw) * camDist;

      _camDesiredPos.set(idealCamX + shakeX, p.y + camHeight + shakeY, idealCamZ);
      _camLookTarget.set(p.x, p.y + (isHouse ? 1.05 : 1.25), p.z);

      this.camera.position.lerp(_camDesiredPos, 1 - Math.exp((isHouse ? 14 : 11) * dt));
      this.camera.lookAt(_camLookTarget);
    }

    const speedNormForBlur = Math.min(1, Math.abs(p.vz) / 42);
    const blurPass = this.composer.passes[1] as { uniforms?: { uSpeedFactor: { value: number } } };
    if (blurPass?.uniforms?.uSpeedFactor) {
      blurPass.uniforms.uSpeedFactor.value = speedNormForBlur * (p.phasing ? 1.4 : 0.85);
    }
    this.composer.render();

    if (this.isSoftwareGl) {
      this.afterDraw(() => {
        if (!this.disposed) this.tick(performance.now());
      });
    } else {
      this.frameId = requestAnimationFrame(this.tick);
    }
  };

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('blur', this.onBlurOrHide);
    document.removeEventListener('visibilitychange', this.onBlurOrHide);
    this.container.removeEventListener('pointermove', this.onPointerMove);
    window.removeEventListener('pointerup', this.onCanvasPointerUp);
    window.removeEventListener('resize', this.handleResize);
    this.resizeObserver?.disconnect();

    if (this.renderer) {
      this.renderer.domElement.removeEventListener('pointerdown', this.onCanvasPointerDown);
      this.renderer.domElement.removeEventListener('contextmenu', this.onContextMenu);
      this.renderer.dispose();
      if (this.renderer.domElement.parentNode === this.container) {
        this.container.removeChild(this.renderer.domElement);
      }
    }
    this.envRT?.dispose();
    this.flashRig?.dispose();
    this.world?.dispose();
    this.textures?.dispose();
    this.sound.dispose();
  }
}
