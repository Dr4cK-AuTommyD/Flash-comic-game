export type GamePhase = 'title' | 'playing' | 'paused' | 'gameover';

export type UniverseId = 'earth1' | 'earth2' | 'earth3';

export type ControlScheme = 'keyboard' | 'gamepad' | 'touch';

export type WorldAffiliation = 'both' | 'normal' | 'parallel';

export type EnemyArchetype = 'drone' | 'pylon' | 'charger' | 'guardian';

export type EnemyActionPhase = 'patrol' | 'windup' | 'active' | 'recover' | 'ko';

export interface UniverseConfig {
  id: UniverseId;
  code: string;
  name: string;
  subtitle: string;
  scoreMultiplier: number;
  speedBonus: number;
  skyHex: number;
  fogHex: number;
  fogDensity: number;
  keyLightHex: number;
  keyLightIntensity: number;
  hemiSkyHex: number;
  hemiGroundHex: number;
  hemiIntensity: number;
  rimLightHex: number;
  rimIntensity: number;
  roadTintHex: number;
  laneGlowHex: number;
  buildingPrimaryHex: number;
  buildingAccentHex: number;
  accentCss: string;
}

export interface PlayerSimState {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  facingYaw: number;
  grounded: boolean;
  coyoteTimer: number;
  jumpBufferTimer: number;
  jumpsRemaining: number;
  hp: number;
  maxHp: number;
  ghostHp: number;
  invulnTimer: number;
  speedForce: number;
  maxSpeedForce: number;
  phasing: boolean;
  lightningCooldown: number;
  riftCooldown: number;
  squashX: number;
  squashY: number;
  stridePhase: number;
  lastStepHalfCycle: number;
  distanceTraveled: number;
  peakMph: number;
  currentMph: number;
}

export interface EnemySimState {
  id: number;
  archetype: EnemyArchetype;
  x: number;
  y: number;
  z: number;
  vx: number;
  vz: number;
  hp: number;
  maxHp: number;
  radius: number;
  phase: EnemyActionPhase;
  phaseTimer: number;
  hitFlashTimer: number;
  koTimer: number;
  orbitAngle: number;
  chargeDirX: number;
  chargeDirZ: number;
  hasToken: boolean;
}

export interface ProjectileSimState {
  id: number;
  fromPlayer: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  radius: number;
  ttl: number;
  damage: number;
}

export interface OrbSimState {
  id: number;
  x: number;
  y: number;
  z: number;
  value: number;
  collected: boolean;
  bobOffset: number;
  world: WorldAffiliation;
}

export interface ObstacleSimState {
  id: number;
  x: number;
  z: number;
  halfWidth: number;
  height: number;
  halfDepth: number;
  phaseable: boolean;
  world: WorldAffiliation;
}

export interface PlatformSimState {
  id: number;
  x: number;
  y: number;
  z: number;
  halfWidth: number;
  thickness: number;
  halfDepth: number;
  world: WorldAffiliation;
}

export interface PortalSimState {
  id: number;
  x: number;
  z: number;
  targetUniverse: UniverseId;
  radius: number;
  triggered: boolean;
}

export interface InputSnapshot {
  moveX: number;
  moveZ: number;
  jumpHeld: boolean;
  jumpJustPressed: boolean;
  phaseHeld: boolean;
  lightningJustPressed: boolean;
  riftJustPressed: boolean;
}

export interface SimEvent {
  type:
    | 'jump'
    | 'land'
    | 'footstep'
    | 'lightning_cast'
    | 'enemy_hit'
    | 'enemy_ko'
    | 'player_hurt'
    | 'orb_pickup'
    | 'rift_shift'
    | 'phase_start'
    | 'house_tutorial_step'
    | 'enter_city'
    | 'victory'
    | 'defeat';
  x?: number;
  y?: number;
  z?: number;
  heavy?: boolean;
}

export interface SimulationState {
  phase: GamePhase;
  outcome: 'none' | 'victory' | 'defeat';
  currentLevel: 'house' | 'city';
  houseTutorialStep: number; // 0: Walk/Explore, 1: Leap over furniture, 2: Molecular Phasing, 3: Tachyon Orbs, 4: Ready for City
  houseOrbsCollected: number;
  universe: UniverseId;
  parallelUniverse: 'earth2' | 'earth3';
  universesVisited: UniverseId[];
  riftsCrossed: number;
  targetRiftsForVictory: number;
  universeShiftsCount: number;
  score: number;
  bestScore: number;
  combo: number;
  comboTimer: number;
  elapsed: number;
  hitstopTimer: number;
  cameraTrauma: number;
  nextEntityId: number;
  spawnCursorZ: number;
  guardianSpawned: boolean;
  player: PlayerSimState;
  enemies: EnemySimState[];
  projectiles: ProjectileSimState[];
  orbs: OrbSimState[];
  obstacles: ObstacleSimState[];
  platforms: PlatformSimState[];
  portals: PortalSimState[];
}

export interface HudSnapshot {
  phase: GamePhase;
  outcome: 'none' | 'victory' | 'defeat';
  currentLevel: 'house' | 'city';
  houseTutorialStep: number;
  houseOrbsCollected: number;
  universe: UniverseId;
  isParallel: boolean;
  universeName: string;
  universeCode: string;
  accentCss: string;
  hp: number;
  maxHp: number;
  ghostHp: number;
  speedForce: number;
  maxSpeedForce: number;
  phasing: boolean;
  mph: number;
  peakMph: number;
  score: number;
  bestScore: number;
  combo: number;
  riftsCrossed: number;
  targetRiftsForVictory: number;
  lightningCooldown: number;
  riftCooldown: number;
  distanceMeters: number;
  elapsedSeconds: number;
  universesVisitedCount: number;
  hurtFlash: boolean;
}
