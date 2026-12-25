import type {
  EnemyArchetype,
  EnemySimState,
  HudSnapshot,
  InputSnapshot,
  PlatformSimState,
  PortalSimState,
  SimEvent,
  SimulationState,
  UniverseId,
  WorldAffiliation,
} from './types';
import { getNextUniverse, UNIVERSES } from './universes';

export const ROAD_HALF_WIDTH = 13.5;
export const PLAYER_RADIUS = 0.72;
export const GRAVITY = 36;
export const JUMP_VELOCITY = 14.8;
export const BASE_RUN_SPEED = 24;
export const BOOST_RUN_SPEED = 36;
export const BRAKE_RUN_SPEED = 11;
export const LATERAL_SPEED = 22;
export const MAX_ATTACK_TOKENS = 3;
export const TARGET_RIFTS_FOR_VICTORY = 5;

export function isActiveInUniverse(
  world: WorldAffiliation,
  universe: UniverseId
): boolean {
  if (world === 'both') return true;
  if (world === 'normal') return universe === 'earth1';
  return universe !== 'earth1';
}

export function createInitialState(
  startingUniverse: UniverseId = 'earth1',
  bestScore = 0
): SimulationState {
  const parallelUniverse: 'earth2' | 'earth3' =
    startingUniverse === 'earth3' ? 'earth3' : 'earth2';
  const state: SimulationState = {
    phase: 'title',
    outcome: 'none',
    currentLevel: 'city',
    houseTutorialStep: 0,
    houseOrbsCollected: 0,
    universe: startingUniverse,
    parallelUniverse,
    universesVisited: [startingUniverse],
    riftsCrossed: 0,
    targetRiftsForVictory: TARGET_RIFTS_FOR_VICTORY,
    universeShiftsCount: 0,
    score: 0,
    bestScore,
    combo: 1,
    comboTimer: 0,
    elapsed: 0,
    hitstopTimer: 0,
    cameraTrauma: 0,
    nextEntityId: 1,
    spawnCursorZ: -58,
    guardianSpawned: false,
    player: {
      x: 0,
      y: 0,
      z: 0,
      vx: 0,
      vy: 0,
      vz: -BASE_RUN_SPEED,
      facingYaw: 0,
      grounded: true,
      coyoteTimer: 0.11,
      jumpBufferTimer: 0,
      jumpsRemaining: 2,
      hp: 5,
      maxHp: 5,
      ghostHp: 5,
      invulnTimer: 0,
      speedForce: 100,
      maxSpeedForce: 100,
      phasing: false,
      lightningCooldown: 0,
      riftCooldown: 0,
      squashX: 1,
      squashY: 1,
      stridePhase: 0,
      lastStepHalfCycle: 0,
      distanceTraveled: 0,
      peakMph: 0,
      currentMph: 0,
    },
    enemies: [],
    projectiles: [],
    orbs: [],
    obstacles: [],
    platforms: [],
    portals: [],
  };

  // Seed opening Speed Force tachyon orbs in a welcoming arc ahead of spawn
  for (let i = 0; i < 6; i++) {
    state.orbs.push({
      id: state.nextEntityId++,
      x: Math.sin(i * 0.65) * 3.5,
      y: 1.0,
      z: -16 - i * 5.5,
      value: 50,
      collected: false,
      bobOffset: i * 0.7,
      world: 'both',
    });
  }

  // Pre-populate upcoming track chunks cleanly beyond the 55m safe zone
  populateTrackAhead(state, -190);
  return state;
}

export function resetForRun(
  state: SimulationState,
  startingUniverse: UniverseId = state.universe
): SimulationState {
  const best = Math.max(state.bestScore, state.score);
  const fresh = createInitialState(startingUniverse, best);
  fresh.phase = 'playing';
  return fresh;
}

export function setupHouseTutorial(state: SimulationState): void {
  state.currentLevel = 'house';
  state.houseTutorialStep = 0;
  state.houseOrbsCollected = 0;
  state.phase = 'playing';
  state.outcome = 'none';
  state.player.x = 0;
  state.player.y = 0;
  state.player.z = 0;
  state.player.vx = 0;
  state.player.vy = 0;
  state.player.vz = 0;
  state.player.hp = state.player.maxHp;
  state.player.ghostHp = state.player.maxHp;
  state.player.speedForce = state.player.maxSpeedForce;
  state.player.distanceTraveled = 0;
  state.enemies = [];
  state.projectiles = [];
  state.portals = [];
  state.platforms = [];

  // House interactive obstacles (sofa, coffee table, desk, phaseable door)
  state.obstacles = [
    {
      id: state.nextEntityId++,
      x: 0,
      z: -2.2,
      halfWidth: 1.5,
      height: 0.85,
      halfDepth: 0.8,
      phaseable: true,
      world: 'both',
    },
    {
      id: state.nextEntityId++,
      x: 0,
      z: -4.4,
      halfWidth: 2.4,
      height: 1.3,
      halfDepth: 1.0,
      phaseable: true,
      world: 'both',
    },
    {
      id: state.nextEntityId++,
      x: -5.2,
      z: -3.5,
      halfWidth: 1.8,
      height: 1.1,
      halfDepth: 1.1,
      phaseable: true,
      world: 'both',
    },
    {
      id: state.nextEntityId++,
      x: 4.8,
      z: 0.5,
      halfWidth: 0.25,
      height: 2.8,
      halfDepth: 1.0,
      phaseable: true,
      world: 'both',
    },
  ];

  // 3 House Tachyon Orbs
  state.orbs = [
    {
      id: state.nextEntityId++,
      x: 0,
      y: 1.4,
      z: -2.2,
      value: 100,
      collected: false,
      bobOffset: 0,
      world: 'both',
    },
    {
      id: state.nextEntityId++,
      x: -5.2,
      y: 1.6,
      z: -3.5,
      value: 100,
      collected: false,
      bobOffset: 1.2,
      world: 'both',
    },
    {
      id: state.nextEntityId++,
      x: 5.6,
      y: 1.2,
      z: 0.5,
      value: 100,
      collected: false,
      bobOffset: 2.4,
      world: 'both',
    },
  ];
}

export function transitionToCity(state: SimulationState, events: SimEvent[]): void {
  state.currentLevel = 'city';
  state.player.x = 0;
  state.player.y = 0;
  state.player.z = 20;
  state.player.vx = 0;
  state.player.vz = 0;
  state.player.distanceTraveled = 0;
  state.obstacles = [];
  state.platforms = [];
  state.orbs = [];
  state.enemies = [];
  state.portals = [];
  state.spawnCursorZ = -58;
  state.guardianSpawned = false;

  for (let i = 0; i < 6; i++) {
    state.orbs.push({
      id: state.nextEntityId++,
      x: Math.sin(i * 0.65) * 3.5,
      y: 1.0,
      z: -16 - i * 5.5,
      value: 50,
      collected: false,
      bobOffset: i * 0.7,
      world: 'both',
    });
  }
  populateTrackAhead(state, -190);
  events.push({ type: 'enter_city', x: 0, y: 1, z: 20 });
}

export function respawnPlayer(state: SimulationState): void {
  state.player.hp = state.player.maxHp;
  state.player.ghostHp = state.player.maxHp;
  state.player.speedForce = state.player.maxSpeedForce;
  state.player.invulnTimer = 2.0;
  state.player.vx = 0;
  state.player.vy = 0;
  state.player.vz = 0;
  state.phase = 'playing';
  state.outcome = 'none';
  if (state.currentLevel === 'house') {
    state.player.x = 0;
    state.player.y = 0;
    state.player.z = 0;
  } else {
    state.player.y = 0;
    state.player.grounded = true;
  }
}

export function getDifficultyFactor(state: SimulationState): number {
  const distFactor = Math.min(1.5, state.player.distanceTraveled / 900);
  const riftFactor = Math.min(1.0, state.riftsCrossed * 0.22);
  return 1 + distFactor * 0.65 + riftFactor * 0.45;
}

function deterministicHash(seed: number): number {
  const s = Math.sin(seed * 12.9898 + 78.233) * 43758.5453;
  return s - Math.floor(s);
}

export function populateTrackAhead(state: SimulationState, targetZ: number): void {
  while (state.spawnCursorZ > targetZ) {
    const z = state.spawnCursorZ;
    const stepIndex = Math.abs(Math.round(z / 28));
    const r1 = deterministicHash(stepIndex * 3 + 1);
    const r2 = deterministicHash(stepIndex * 7 + 2);
    const r3 = deterministicHash(stepIndex * 11 + 3);
    const diff = getDifficultyFactor(state);

    // Every ~120m spawn a Dimensional Rift Portal
    if (stepIndex > 0 && stepIndex % 4 === 0) {
      const portalX = (r1 - 0.5) * 8;
      const portal: PortalSimState = {
        id: state.nextEntityId++,
        x: portalX,
        z: z - 6,
        targetUniverse: getNextUniverse(state.universe),
        radius: 3.4,
        triggered: false,
      };
      state.portals.push(portal);

      // Lead-in orbs guiding toward the portal
      for (let k = 0; k < 3; k++) {
        state.orbs.push({
          id: state.nextEntityId++,
          x: portalX,
          y: 1.1,
          z: z + 8 - k * 4.5,
          value: 75,
          collected: false,
          bobOffset: k * 0.9,
          world: 'both',
        });
      }
    } else {
      // Spawn dual-world barrier with guaranteed open lanes + alternate world elevated platform
      const laneX = (r1 - 0.5) * (ROAD_HALF_WIDTH * 1.4);
      const obsWorld: WorldAffiliation =
        stepIndex % 3 === 1 ? 'normal' : stepIndex % 3 === 2 ? 'parallel' : 'both';

      state.obstacles.push({
        id: state.nextEntityId++,
        x: laneX,
        z,
        halfWidth: 1.85 + r2 * 1.05,
        height: 2.15 + (r3 > 0.65 ? 1.1 : 0),
        halfDepth: 0.85,
        phaseable: true,
        world: obsWorld,
      });

      // Spawn an elevated dual-world skyway platform on the adjacent lane
      const platLane = laneX > 0 ? -Math.min(8.5, laneX * 0.65 + 3.2) : Math.min(8.5, -laneX * 0.65 + 3.2);
      const platWorld: WorldAffiliation =
        obsWorld === 'normal' ? 'parallel' : obsWorld === 'parallel' ? 'normal' : 'both';
      const platY = 1.9 + (r2 > 0.55 ? 0.55 : 0);

      const platform: PlatformSimState = {
        id: state.nextEntityId++,
        x: platLane,
        y: platY,
        z: z - 2,
        halfWidth: 2.6,
        thickness: 0.45,
        halfDepth: 5.5,
        world: platWorld,
      };
      state.platforms.push(platform);

      // Bonus tachyon orbs along the skyway platform (active in that same world)
      for (let k = 0; k < 3; k++) {
        state.orbs.push({
          id: state.nextEntityId++,
          x: platLane,
          y: platY + 1.05,
          z: z + 2.2 - k * 3.8,
          value: platWorld === 'both' ? 50 : 85,
          collected: false,
          bobOffset: k * 0.6,
          world: platWorld,
        });
      }
    }

    // Spawn an enemy encounter based on difficulty ramp
    const spawnChance = Math.min(0.88, 0.52 + (diff - 1) * 0.25);
    if (r2 < spawnChance && state.enemies.length < 7) {
      let archetype: EnemyArchetype = 'drone';
      if (r3 > 0.66) archetype = 'charger';
      else if (r3 > 0.34) archetype = 'pylon';

      const enemyX = (r1 - 0.5) * (ROAD_HALF_WIDTH * 1.3);
      state.enemies.push(createEnemy(state.nextEntityId++, archetype, enemyX, z - 12));
    }

    const spacing = Math.max(20, 30 - (diff - 1) * 5.5);
    state.spawnCursorZ -= spacing;
  }

  // Spawn Rift Guardian boss after 3 rifts crossed if not yet defeated
  if (state.riftsCrossed >= 3 && !state.guardianSpawned) {
    state.guardianSpawned = true;
    state.enemies.push(createEnemy(state.nextEntityId++, 'guardian', 0, state.player.z - 56));
  }
}

export function createEnemy(
  id: number,
  archetype: EnemyArchetype,
  x: number,
  z: number
): EnemySimState {
  const specs: Record<EnemyArchetype, { hp: number; radius: number; y: number }> = {
    drone: { hp: 2, radius: 1.05, y: 1.7 },
    pylon: { hp: 2, radius: 1.0, y: 0 },
    charger: { hp: 3, radius: 0.95, y: 0 },
    guardian: { hp: 8, radius: 1.9, y: 1.2 },
  };
  const spec = specs[archetype];
  return {
    id,
    archetype,
    x,
    y: spec.y,
    z,
    vx: 0,
    vz: 0,
    hp: spec.hp,
    maxHp: spec.hp,
    radius: spec.radius,
    phase: 'patrol',
    phaseTimer: archetype === 'guardian' ? 1.1 : 0.8 + (id % 4) * 0.25,
    hitFlashTimer: 0,
    koTimer: 0,
    orbitAngle: id * 1.3,
    chargeDirX: 0,
    chargeDirZ: 1,
    hasToken: false,
  };
}

export function toggleUniverseInstant(
  state: SimulationState,
  events: SimEvent[]
): void {
  const targetUniverse: UniverseId =
    state.universe === 'earth1' ? state.parallelUniverse : 'earth1';
  state.universe = targetUniverse;
  if (!state.universesVisited.includes(targetUniverse)) {
    state.universesVisited.push(targetUniverse);
  }
  state.universeShiftsCount += 1;
  state.player.riftCooldown = 0.14;
  state.cameraTrauma = Math.min(1, state.cameraTrauma + 0.22);
  events.push({ type: 'rift_shift', x: state.player.x, y: state.player.y + 1, z: state.player.z });
}

export function triggerRiftShift(
  state: SimulationState,
  targetUniverse: UniverseId,
  events: SimEvent[]
): void {
  const uni = UNIVERSES[targetUniverse];
  state.universe = targetUniverse;
  if (targetUniverse === 'earth2' || targetUniverse === 'earth3') {
    state.parallelUniverse = targetUniverse;
  }
  if (!state.universesVisited.includes(targetUniverse)) {
    state.universesVisited.push(targetUniverse);
  }
  state.riftsCrossed += 1;
  state.score += Math.round(250 * uni.scoreMultiplier * state.combo);
  state.bestScore = Math.max(state.bestScore, state.score);
  state.combo = Math.min(8, state.combo + 1);
  state.comboTimer = 5.5;
  state.player.speedForce = Math.min(state.player.maxSpeedForce, state.player.speedForce + 30);
  state.cameraTrauma = Math.min(1, state.cameraTrauma + 0.45);
  events.push({ type: 'rift_shift', x: state.player.x, y: state.player.y + 1, z: state.player.z, heavy: true });

  if (state.riftsCrossed >= state.targetRiftsForVictory) {
    state.phase = 'gameover';
    state.outcome = 'victory';
    state.score += Math.round(1000 * uni.scoreMultiplier);
    state.bestScore = Math.max(state.bestScore, state.score);
    events.push({ type: 'victory' });
  }
}

export function applyPlayerDamage(
  state: SimulationState,
  amount: number,
  events: SimEvent[]
): boolean {
  if (state.player.invulnTimer > 0 || state.player.phasing || state.phase !== 'playing') {
    return false;
  }
  state.player.hp = Math.max(0, state.player.hp - amount);
  state.player.invulnTimer = 1.15;
  state.combo = 1;
  state.hitstopTimer = 0.06;
  state.cameraTrauma = Math.min(1, state.cameraTrauma + 0.65);
  events.push({
    type: 'player_hurt',
    x: state.player.x,
    y: state.player.y + 1,
    z: state.player.z,
    heavy: true,
  });

  if (state.player.hp <= 0) {
    state.phase = 'gameover';
    state.outcome = 'defeat';
    state.bestScore = Math.max(state.bestScore, state.score);
    events.push({ type: 'defeat' });
  }
  return true;
}

export function damageEnemy(
  state: SimulationState,
  enemy: EnemySimState,
  amount: number,
  events: SimEvent[]
): void {
  if (enemy.phase === 'ko') return;
  enemy.hp = Math.max(0, enemy.hp - amount);
  enemy.hitFlashTimer = 0.07;
  state.hitstopTimer = Math.max(state.hitstopTimer, 0.038);
  state.cameraTrauma = Math.min(1, state.cameraTrauma + 0.25);

  const mult = UNIVERSES[state.universe].scoreMultiplier;
  if (enemy.hp <= 0) {
    enemy.phase = 'ko';
    enemy.koTimer = 0.38;
    enemy.hasToken = false;
    const pts = enemy.archetype === 'guardian' ? 800 : 180;
    state.score += Math.round(pts * mult * state.combo);
    state.bestScore = Math.max(state.bestScore, state.score);
    state.combo = Math.min(8, state.combo + 1);
    state.comboTimer = 4.5;
    state.player.speedForce = Math.min(state.player.maxSpeedForce, state.player.speedForce + 18);
    state.cameraTrauma = Math.min(1, state.cameraTrauma + 0.35);
    events.push({ type: 'enemy_ko', x: enemy.x, y: enemy.y + 1, z: enemy.z, heavy: true });

    if (enemy.archetype === 'guardian') {
      state.phase = 'gameover';
      state.outcome = 'victory';
      state.score += Math.round(1200 * mult);
      state.bestScore = Math.max(state.bestScore, state.score);
      events.push({ type: 'victory' });
    }
  } else {
    state.score += Math.round(45 * mult);
    state.bestScore = Math.max(state.bestScore, state.score);
    events.push({ type: 'enemy_hit', x: enemy.x, y: enemy.y + 1, z: enemy.z });
  }
}

export function stepSimulation(
  state: SimulationState,
  input: InputSnapshot,
  rawDt: number
): SimEvent[] {
  const events: SimEvent[] = [];
  if (state.phase !== 'playing') return events;

  const dt = Math.min(Math.max(rawDt, 0), 0.05);
  state.elapsed += dt;

  // Decay visual timers even during hitstop
  state.cameraTrauma = Math.max(0, state.cameraTrauma - dt * 1.9);
  state.player.ghostHp += (state.player.hp - state.player.ghostHp) * (1 - Math.exp(-3.5 * dt));

  for (const enemy of state.enemies) {
    if (enemy.hitFlashTimer > 0) {
      enemy.hitFlashTimer = Math.max(0, enemy.hitFlashTimer - dt);
    }
  }

  if (state.hitstopTimer > 0) {
    state.hitstopTimer = Math.max(0, state.hitstopTimer - dt);
    return events;
  }

  const p = state.player;
  const uni = UNIVERSES[state.universe];

  // Cooldowns & timers
  p.invulnTimer = Math.max(0, p.invulnTimer - dt);
  p.lightningCooldown = Math.max(0, p.lightningCooldown - dt);
  p.riftCooldown = Math.max(0, p.riftCooldown - dt);
  if (state.comboTimer > 0) {
    state.comboTimer -= dt;
    if (state.comboTimer <= 0) state.combo = 1;
  }

  // Speed Force Phasing / Bullet Time
  const wasPhasing = p.phasing;
  if (input.phaseHeld && p.speedForce > 4) {
    p.phasing = true;
    p.speedForce = Math.max(0, p.speedForce - 28 * dt);
    if (p.speedForce <= 0.5) p.phasing = false;
  } else {
    p.phasing = false;
    p.speedForce = Math.min(p.maxSpeedForce, p.speedForce + 14 * dt);
  }
  if (!wasPhasing && p.phasing) {
    events.push({ type: 'phase_start', x: p.x, y: p.y + 1, z: p.z });
  }

  const worldTimeScale = p.phasing ? 0.35 : 1.0;
  const worldDt = dt * worldTimeScale;

  // Quantum dimension slip check: if running out of Speed Force (< 8) or taking hits, chance to slip between universes randomly
  if ((p.speedForce < 8 && Math.random() < 0.012 * worldTimeScale) || (p.invulnTimer > 0.95 && Math.random() < 0.02)) {
    const targetSlip: UniverseId = state.universe === 'earth1' ? state.parallelUniverse : 'earth1';
    toggleUniverseInstant(state, events);
  }

  // Re-evaluate support if standing on an elevated dual-world platform before kinematics
  if (p.grounded && p.y > 0.05) {
    const stillSupported = state.platforms.some(
      (pl) =>
        isActiveInUniverse(pl.world, state.universe) &&
        Math.abs(p.x - pl.x) <= pl.halfWidth + PLAYER_RADIUS * 0.5 &&
        Math.abs(p.z - pl.z) <= pl.halfDepth + PLAYER_RADIUS * 0.5 &&
        Math.abs(p.y - pl.y) <= 0.35
    );
    if (!stillSupported) {
      p.grounded = false;
    }
  }

  // Player 360-degree Open-World Sandbox Kinematics
  const inputLen = Math.hypot(input.moveX, input.moveZ);
  const speedMagnitude =
    inputLen > 0.05 ? (BASE_RUN_SPEED + uni.speedBonus) * (p.phasing ? 1.25 : 1.0) : 0;

  const targetVx = inputLen > 0.05 ? (input.moveX / inputLen) * speedMagnitude : 0;
  const targetVz = inputLen > 0.05 ? (input.moveZ / inputLen) * speedMagnitude : 0;

  p.vx += (targetVx - p.vx) * (1 - Math.exp(-12 * dt));
  p.vz += (targetVz - p.vz) * (1 - Math.exp(-12 * dt));

  if (inputLen > 0.05) {
    const targetYaw = Math.atan2(input.moveX, input.moveZ);
    let diffYaw = targetYaw - p.facingYaw;
    while (diffYaw < -Math.PI) diffYaw += Math.PI * 2;
    while (diffYaw > Math.PI) diffYaw -= Math.PI * 2;
    p.facingYaw += diffYaw * (1 - Math.exp(-16 * dt));
  }

  const prevX = p.x;
  const prevZ = p.z;
  p.x += p.vx * dt;
  p.z += p.vz * dt;

  if (state.currentLevel === 'house') {
    p.x = Math.max(-6.5, Math.min(6.5, p.x));
    p.z = Math.max(-6.5, Math.min(6.8, p.z));

    // House Tutorial Step Progress
    if (state.houseTutorialStep === 0 && p.distanceTraveled > 2.2) {
      state.houseTutorialStep = 1;
      events.push({ type: 'house_tutorial_step' });
    } else if (state.houseTutorialStep === 1 && input.jumpJustPressed) {
      state.houseTutorialStep = 2;
      events.push({ type: 'house_tutorial_step' });
    } else if (state.houseTutorialStep === 2 && p.phasing) {
      state.houseTutorialStep = 3;
      events.push({ type: 'house_tutorial_step' });
    }

    // Front door exit to Central City
    if (state.houseTutorialStep >= 2 && p.z > 5.5 && Math.abs(p.x) < 2.2) {
      transitionToCity(state, events);
    }
  } else {
    p.x = Math.max(-ROAD_HALF_WIDTH + PLAYER_RADIUS, Math.min(ROAD_HALF_WIDTH - PLAYER_RADIUS, p.x));
    p.z = Math.max(-350, Math.min(120, p.z));
  }

  const dz = Math.hypot(p.x - prevX, p.z - prevZ);
  p.distanceTraveled += dz;

  // Speed readout in MPH (cinematic superhero scaling)
  const speed3d = Math.hypot(p.vx, p.vz);
  p.currentMph = Math.round(speed3d * 7.8);
  if (p.currentMph > p.peakMph) p.peakMph = p.currentMph;
  p.stridePhase += dz * 0.65;

  const halfCycle = Math.floor(p.stridePhase / Math.PI);
  if (p.grounded && halfCycle > p.lastStepHalfCycle) {
    p.lastStepHalfCycle = halfCycle;
    events.push({ type: 'footstep', x: p.x, y: p.y, z: p.z });
  } else if (!p.grounded) {
    p.lastStepHalfCycle = halfCycle;
  }

  // Distance score trickle
  state.score += Math.round(dz * 0.6 * uni.scoreMultiplier);
  state.bestScore = Math.max(state.bestScore, state.score);

  // Jump buffering & coyote time
  if (input.jumpJustPressed) {
    p.jumpBufferTimer = 0.12;
  } else {
    p.jumpBufferTimer = Math.max(0, p.jumpBufferTimer - dt);
  }

  if (p.grounded) {
    p.coyoteTimer = 0.11;
    p.jumpsRemaining = 2;
  } else {
    p.coyoteTimer = Math.max(0, p.coyoteTimer - dt);
  }

  if (p.jumpBufferTimer > 0 && (p.coyoteTimer > 0 || p.jumpsRemaining > 0)) {
    p.vy = p.coyoteTimer > 0 ? JUMP_VELOCITY : JUMP_VELOCITY * 0.92;
    p.grounded = false;
    p.coyoteTimer = 0;
    p.jumpBufferTimer = 0;
    p.jumpsRemaining = Math.max(0, p.jumpsRemaining - 1);
    p.squashX = 0.84;
    p.squashY = 1.2;
    events.push({ type: 'jump', x: p.x, y: p.y, z: p.z });
  }

  // Variable jump cut when releasing Jump early while ascending
  if (!input.jumpHeld && p.vy > 3.5) {
    p.vy *= 0.65;
  }

  // Vertical integration & Dual-World platform/ground clamping
  const prevY = p.y;
  if (!p.grounded) {
    p.vy -= GRAVITY * dt;
    p.y += p.vy * dt;

    // Land on active elevated dual-world platform when descending across its top surface
    if (p.vy <= 0) {
      for (const pl of state.platforms) {
        if (!isActiveInUniverse(pl.world, state.universe)) continue;
        const onXZ =
          Math.abs(p.x - pl.x) <= pl.halfWidth + PLAYER_RADIUS * 0.5 &&
          Math.abs(p.z - pl.z) <= pl.halfDepth + PLAYER_RADIUS * 0.5;
        if (onXZ && prevY >= pl.y - 0.25 && p.y <= pl.y) {
          p.y = pl.y;
          p.vy = 0;
          p.grounded = true;
          p.squashX = 1.2;
          p.squashY = 0.8;
          events.push({ type: 'land', x: p.x, y: pl.y, z: p.z });
          break;
        }
      }
    }

    if (!p.grounded && p.y <= 0) {
      p.y = 0;
      p.vy = 0;
      p.grounded = true;
      p.squashX = 1.22;
      p.squashY = 0.78;
      events.push({ type: 'land', x: p.x, y: 0, z: p.z });
    }
  } else if (p.y > 0.05) {
    // Verify we haven't stepped off the end/edge of the active skyway platform
    const stillOnPlatform = state.platforms.some(
      (pl) =>
        isActiveInUniverse(pl.world, state.universe) &&
        Math.abs(p.x - pl.x) <= pl.halfWidth + PLAYER_RADIUS * 0.5 &&
        Math.abs(p.z - pl.z) <= pl.halfDepth + PLAYER_RADIUS * 0.5 &&
        Math.abs(p.y - pl.y) <= 0.35
    );
    if (!stillOnPlatform) {
      p.grounded = false;
    }
  }

  // Squash & stretch recovery
  p.squashX += (1 - p.squashX) * (1 - Math.exp(-14 * dt));
  p.squashY += (1 - p.squashY) * (1 - Math.exp(-14 * dt));

  // Lightning Throw (F / Click)
  if (input.lightningJustPressed && p.lightningCooldown <= 0) {
    p.lightningCooldown = 0.28;
    let aimVx = 0;
    let aimVy = 0;
    let aimVz = -68;

    // Soft target-assist toward nearest forward enemy within cone
    let bestDist = 48;
    let targetEnemy: EnemySimState | null = null;
    for (const enemy of state.enemies) {
      if (enemy.phase === 'ko') continue;
      const dx = enemy.x - p.x;
      const dzEnemy = enemy.z - p.z;
      if (dzEnemy < 2 && dzEnemy > -52) {
        const d = Math.hypot(dx, dzEnemy);
        if (d < bestDist && Math.abs(dx) < Math.abs(dzEnemy) * 0.75 + 4) {
          bestDist = d;
          targetEnemy = enemy;
        }
      }
    }

    if (targetEnemy) {
      const dx = targetEnemy.x - p.x;
      const dy = targetEnemy.y + 0.9 - (p.y + 1.2);
      const dzE = targetEnemy.z - p.z;
      const len = Math.max(0.01, Math.hypot(dx, dy, dzE));
      const boltSpeed = 72;
      aimVx = (dx / len) * boltSpeed;
      aimVy = (dy / len) * boltSpeed;
      aimVz = (dzE / len) * boltSpeed;
    }

    state.projectiles.push({
      id: state.nextEntityId++,
      fromPlayer: true,
      x: p.x,
      y: p.y + 1.25,
      z: p.z - 0.8,
      vx: aimVx,
      vy: aimVy,
      vz: aimVz,
      radius: 0.65,
      ttl: 1.1,
      damage: 1,
    });
    events.push({ type: 'lightning_cast', x: p.x, y: p.y + 1.25, z: p.z - 0.8 });
  }

  // Generate new track chunks well ahead of Flash in city
  if (state.currentLevel === 'city') {
    populateTrackAhead(state, p.z - 210);
  }

  // Update & collide Orbs (respecting Dual-World affiliation!)
  for (const orb of state.orbs) {
    if (orb.collected || !isActiveInUniverse(orb.world, state.universe)) continue;
    const dx = orb.x - p.x;
    const dy = orb.y - (p.y + 1.0);
    const dzO = orb.z - p.z;
    const distSq = dx * dx + dy * dy + dzO * dzO;
    // Slight Speed Force magnetism when close
    if (distSq < 12) {
      orb.x += (p.x - orb.x) * (1 - Math.exp(-10 * dt));
      orb.z += (p.z - orb.z) * (1 - Math.exp(-10 * dt));
    }
    if (distSq < 2.6) {
      orb.collected = true;
      p.speedForce = Math.min(p.maxSpeedForce, p.speedForce + 10);
      state.score += Math.round(orb.value * uni.scoreMultiplier * state.combo);
      state.bestScore = Math.max(state.bestScore, state.score);
      state.comboTimer = Math.max(state.comboTimer, 3.0);
      if (state.currentLevel === 'house') {
        state.houseOrbsCollected++;
        if (state.houseOrbsCollected >= 3 && state.houseTutorialStep === 3) {
          state.houseTutorialStep = 4;
          events.push({ type: 'house_tutorial_step' });
        }
      }
      events.push({ type: 'orb_pickup', x: orb.x, y: orb.y, z: orb.z });
    }
  }

  // Update & collide Dimensional Portals
  for (const portal of state.portals) {
    if (portal.triggered) continue;
    const dx = portal.x - p.x;
    const dzP = portal.z - p.z;
    if (dx * dx + dzP * dzP < portal.radius * portal.radius) {
      portal.triggered = true;
      triggerRiftShift(state, portal.targetUniverse, events);
      if (state.phase !== 'playing') return events;
    }
  }

  // Collide Obstacles (skip when phasing OR when obstacle belongs to the OTHER universe!)
  if (!p.phasing) {
    for (const obs of state.obstacles) {
      if (!isActiveInUniverse(obs.world, state.universe)) continue;
      const dx = Math.abs(p.x - obs.x);
      const dzObs = Math.abs(p.z - obs.z);
      if (dx < obs.halfWidth + PLAYER_RADIUS * 0.75 && dzObs < obs.halfDepth + PLAYER_RADIUS * 0.75) {
        if (p.y < obs.height - 0.15) {
          applyPlayerDamage(state, 1, events);
          if (state.phase !== 'playing') return events;
        }
      }
    }
  }

  // Count active enemy attack tokens
  let activeTokens = 0;
  for (const enemy of state.enemies) {
    if (enemy.hasToken && enemy.phase !== 'ko') activeTokens++;
  }

  const diff = getDifficultyFactor(state);

  // Update Enemies (3+ genuinely distinct AI policies + KO transition)
  for (const enemy of state.enemies) {
    if (enemy.phase === 'ko') {
      enemy.koTimer -= dt;
      enemy.y -= dt * 1.5;
      continue;
    }

    // Keep pace roughly ahead of Flash so encounters stay playable rather than instantly left behind
    const relZ = enemy.z - p.z;
    if (relZ > 18) {
      // Passed behind camera; release token and mark for cleanup
      enemy.hasToken = false;
      continue;
    }

    const dxToPlayer = p.x - enemy.x;
    const dzToPlayer = p.z - enemy.z;
    const dist = Math.hypot(dxToPlayer, dzToPlayer);

    if (enemy.archetype === 'drone') {
      // Policy 1: Orbit-Kiter — weaves laterally and maintains forward lead distance
      enemy.orbitAngle += worldDt * 2.4;
      const desiredZ = p.z - 22;
      enemy.z += (desiredZ - enemy.z) * (1 - Math.exp(-2.2 * worldDt));
      const targetX = Math.max(
        -ROAD_HALF_WIDTH + 2,
        Math.min(ROAD_HALF_WIDTH - 2, p.x + Math.sin(enemy.orbitAngle) * 6.5)
      );
      enemy.x += (targetX - enemy.x) * (1 - Math.exp(-3.0 * worldDt));
      enemy.y = 1.7 + Math.sin(enemy.orbitAngle * 1.6) * 0.35;

      enemy.phaseTimer -= worldDt;
      if (enemy.phase === 'patrol' && enemy.phaseTimer <= 0 && dist < 44) {
        if (activeTokens < MAX_ATTACK_TOKENS) {
          enemy.hasToken = true;
          activeTokens++;
          enemy.phase = 'windup';
          enemy.phaseTimer = 0.48;
        } else {
          enemy.phaseTimer = 0.4;
        }
      } else if (enemy.phase === 'windup' && enemy.phaseTimer <= 0) {
        enemy.phase = 'active';
        enemy.phaseTimer = 0.15;
        const speed = 28 * diff;
        const len = Math.max(0.01, Math.hypot(dxToPlayer, dzToPlayer));
        state.projectiles.push({
          id: state.nextEntityId++,
          fromPlayer: false,
          x: enemy.x,
          y: enemy.y,
          z: enemy.z + 0.8,
          vx: (dxToPlayer / len) * speed,
          vy: (p.y + 0.9 - enemy.y) * 0.7,
          vz: (dzToPlayer / len) * speed,
          radius: 0.5,
          ttl: 2.2,
          damage: 1,
        });
      } else if (enemy.phase === 'active' && enemy.phaseTimer <= 0) {
        enemy.hasToken = false;
        enemy.phase = 'recover';
        enemy.phaseTimer = 1.35;
      } else if (enemy.phase === 'recover' && enemy.phaseTimer <= 0) {
        enemy.phase = 'patrol';
        enemy.phaseTimer = 0.9;
      }
    } else if (enemy.archetype === 'pylon') {
      // Policy 2: Grounded Area-Denial Turret — stationary on road, telegraphs laser ring then fires twin bolts
      enemy.phaseTimer -= worldDt;
      if (enemy.phase === 'patrol' && enemy.phaseTimer <= 0 && dist < 52 && enemy.z < p.z - 6) {
        if (activeTokens < MAX_ATTACK_TOKENS) {
          enemy.hasToken = true;
          activeTokens++;
          enemy.phase = 'windup';
          enemy.phaseTimer = 0.6;
        } else {
          enemy.phaseTimer = 0.35;
        }
      } else if (enemy.phase === 'windup' && enemy.phaseTimer <= 0) {
        enemy.phase = 'active';
        enemy.phaseTimer = 0.2;
        const speed = 26 * diff;
        for (const spread of [-0.22, 0.22]) {
          state.projectiles.push({
            id: state.nextEntityId++,
            fromPlayer: false,
            x: enemy.x,
            y: 1.25,
            z: enemy.z + 0.8,
            vx: spread * speed,
            vy: 0,
            vz: speed,
            radius: 0.55,
            ttl: 2.0,
            damage: 1,
          });
        }
      } else if (enemy.phase === 'active' && enemy.phaseTimer <= 0) {
        enemy.hasToken = false;
        enemy.phase = 'recover';
        enemy.phaseTimer = 1.5;
      } else if (enemy.phase === 'recover' && enemy.phaseTimer <= 0) {
        enemy.phase = 'patrol';
        enemy.phaseTimer = 0.8;
      }
    } else if (enemy.archetype === 'charger') {
      // Policy 3: Line-of-Sight Charger (Dark Speedster) — crouches with 0.55s windup, locks vector, dashes fast!
      enemy.phaseTimer -= worldDt;
      if (enemy.phase === 'patrol') {
        const paceZ = p.z - 28;
        if (enemy.z < paceZ) {
          enemy.z += 12 * worldDt;
        } else {
          enemy.z += p.vz * 0.65 * worldDt;
        }
        enemy.x += Math.sign(dxToPlayer) * Math.min(Math.abs(dxToPlayer), 7 * worldDt);
        if (enemy.phaseTimer <= 0 && dist < 44 && enemy.z < p.z - 8) {
          if (activeTokens < MAX_ATTACK_TOKENS) {
            enemy.hasToken = true;
            activeTokens++;
            enemy.phase = 'windup';
            enemy.phaseTimer = 0.55;
            const len = Math.max(0.01, Math.hypot(dxToPlayer, dzToPlayer));
            enemy.chargeDirX = dxToPlayer / len;
            enemy.chargeDirZ = dzToPlayer / len;
          } else {
            enemy.phaseTimer = 0.35;
          }
        }
      } else if (enemy.phase === 'windup' && enemy.phaseTimer <= 0) {
        enemy.phase = 'active';
        enemy.phaseTimer = 0.65;
      } else if (enemy.phase === 'active') {
        const dashSpeed = 36 * diff;
        enemy.x += enemy.chargeDirX * dashSpeed * worldDt;
        enemy.z += enemy.chargeDirZ * dashSpeed * worldDt;
        enemy.x = Math.max(-ROAD_HALF_WIDTH + 1, Math.min(ROAD_HALF_WIDTH - 1, enemy.x));
        if (enemy.phaseTimer <= 0) {
          enemy.hasToken = false;
          enemy.phase = 'recover';
          enemy.phaseTimer = 1.0;
        }
      } else if (enemy.phase === 'recover' && enemy.phaseTimer <= 0) {
        enemy.phase = 'patrol';
        enemy.phaseTimer = 0.8;
      }
    } else if (enemy.archetype === 'guardian') {
      // Boss: Antimatter Rift Guardian — stays 24m ahead of player, orbits & fires 3-bolt fan
      enemy.orbitAngle += worldDt * 1.8;
      const desiredZ = p.z - 25;
      enemy.z += (desiredZ - enemy.z) * (1 - Math.exp(-4.5 * worldDt));
      const targetX = Math.sin(enemy.orbitAngle) * 8.5;
      enemy.x += (targetX - enemy.x) * (1 - Math.exp(-3.5 * worldDt));
      enemy.y = 1.3 + Math.sin(enemy.orbitAngle * 2) * 0.4;

      enemy.phaseTimer -= worldDt;
      if (enemy.phase === 'patrol' && enemy.phaseTimer <= 0) {
        enemy.phase = 'windup';
        enemy.phaseTimer = 0.55;
      } else if (enemy.phase === 'windup' && enemy.phaseTimer <= 0) {
        enemy.phase = 'active';
        enemy.phaseTimer = 0.2;
        const speed = 29;
        for (const angleOffset of [-0.28, 0, 0.28]) {
          const len = Math.max(0.01, Math.hypot(dxToPlayer, dzToPlayer));
          const baseVx = dxToPlayer / len;
          const baseVz = dzToPlayer / len;
          const cos = Math.cos(angleOffset);
          const sin = Math.sin(angleOffset);
          state.projectiles.push({
            id: state.nextEntityId++,
            fromPlayer: false,
            x: enemy.x,
            y: enemy.y + 0.3,
            z: enemy.z + 1.4,
            vx: (baseVx * cos - baseVz * sin) * speed,
            vy: 0,
            vz: (baseVx * sin + baseVz * cos) * speed,
            radius: 0.65,
            ttl: 2.4,
            damage: 1,
          });
        }
      } else if (enemy.phase === 'active' && enemy.phaseTimer <= 0) {
        enemy.phase = 'recover';
        enemy.phaseTimer = 1.25;
      } else if (enemy.phase === 'recover' && enemy.phaseTimer <= 0) {
        enemy.phase = 'patrol';
        enemy.phaseTimer = 0.8;
      }
    }

    // Contact collision between player and enemy
    const hitDist = PLAYER_RADIUS + enemy.radius;
    const dxE = p.x - enemy.x;
    const dzE = p.z - enemy.z;
    const dyE = p.y + 0.9 - (enemy.y + 0.8);
    if (dxE * dxE + dzE * dzE < hitDist * hitDist && Math.abs(dyE) < 1.8) {
      if (p.phasing) {
        // Speed Force Phase Strike! Damaging enemies when phasing right through them
        damageEnemy(state, enemy, 2, events);
      } else {
        applyPlayerDamage(state, 1, events);
        if (state.phase !== 'playing') return events;
      }
    }
  }

  // Update Projectiles
  for (const proj of state.projectiles) {
    const stepDt = proj.fromPlayer ? dt : worldDt;
    proj.x += proj.vx * stepDt;
    proj.y += proj.vy * stepDt;
    proj.z += proj.vz * stepDt;
    proj.ttl -= stepDt;

    if (proj.ttl <= 0) continue;

    if (proj.fromPlayer) {
      for (const enemy of state.enemies) {
        if (enemy.phase === 'ko') continue;
        const r = proj.radius + enemy.radius;
        const dx = proj.x - enemy.x;
        const dzP = proj.z - enemy.z;
        const dy = proj.y - (enemy.y + 1.0);
        if (dx * dx + dzP * dzP < r * r && Math.abs(dy) < 2.2) {
          proj.ttl = 0;
          damageEnemy(state, enemy, proj.damage, events);
          break;
        }
      }
    } else if (!p.phasing) {
      const r = proj.radius + PLAYER_RADIUS;
      const dx = proj.x - p.x;
      const dzP = proj.z - p.z;
      const dy = proj.y - (p.y + 1.0);
      if (dx * dx + dzP * dzP < r * r && Math.abs(dy) < 1.5) {
        proj.ttl = 0;
        applyPlayerDamage(state, proj.damage, events);
        if (state.phase !== 'playing') return events;
      }
    }
  }

  // Prune behind-camera and expired entities
  const cullZ = p.z + 24;
  state.enemies = state.enemies.filter(
    (e) => (e.phase !== 'ko' || e.koTimer > 0) && e.z < cullZ
  );
  state.projectiles = state.projectiles.filter((pr) => pr.ttl > 0 && pr.z < cullZ + 20);
  state.orbs = state.orbs.filter((o) => !o.collected && o.z < cullZ);
  state.obstacles = state.obstacles.filter((o) => o.z < cullZ);
  state.platforms = state.platforms.filter((pl) => pl.z + pl.halfDepth < cullZ);
  state.portals = state.portals.filter((po) => !po.triggered && po.z < cullZ);

  return events;
}

export function buildHudSnapshot(state: SimulationState): HudSnapshot {
  const uni = UNIVERSES[state.universe];
  return {
    phase: state.phase,
    outcome: state.outcome,
    currentLevel: state.currentLevel,
    houseTutorialStep: state.houseTutorialStep,
    houseOrbsCollected: state.houseOrbsCollected,
    universe: state.universe,
    isParallel: state.universe !== 'earth1',
    universeName: uni.name,
    universeCode: uni.code,
    accentCss: uni.accentCss,
    hp: state.player.hp,
    maxHp: state.player.maxHp,
    ghostHp: state.player.ghostHp,
    speedForce: Math.round(state.player.speedForce),
    maxSpeedForce: state.player.maxSpeedForce,
    phasing: state.player.phasing,
    mph: state.player.currentMph,
    peakMph: state.player.peakMph,
    score: Math.round(state.score),
    bestScore: Math.round(state.bestScore),
    combo: state.combo,
    riftsCrossed: state.riftsCrossed,
    targetRiftsForVictory: state.targetRiftsForVictory,
    lightningCooldown: state.player.lightningCooldown,
    riftCooldown: state.player.riftCooldown,
    distanceMeters: Math.round(state.player.distanceTraveled),
    elapsedSeconds: Math.round(state.elapsed),
    universesVisitedCount: state.universesVisited.length,
    hurtFlash: state.player.invulnTimer > 0.85,
  };
}
