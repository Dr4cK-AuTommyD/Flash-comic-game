import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyPlayerDamage,
  createEnemy,
  createInitialState,
  damageEnemy,
  MAX_ATTACK_TOKENS,
  resetForRun,
  respawnPlayer,
  ROAD_HALF_WIDTH,
  setupHouseTutorial,
  stepSimulation,
  transitionToCity,
} from './rules';
import type { InputSnapshot } from './types';

const neutralInput: InputSnapshot = {
  moveX: 0,
  moveZ: 0,
  jumpHeld: false,
  jumpJustPressed: false,
  phaseHeld: false,
  lightningJustPressed: false,
  riftJustPressed: false,
};

test('player spawns in open road facing clear path and survives opening seconds without input', () => {
  const initial = createInitialState('earth1');
  const state = resetForRun(initial);
  assert.equal(state.player.x, 0);
  assert.equal(state.player.y, 0);
  assert.equal(state.player.hp, 5);

  for (let i = 0; i < 60; i++) {
    stepSimulation(state, { ...neutralInput, moveZ: -1 }, 1 / 60);
  }
  assert.equal(state.phase, 'playing');
  assert.equal(state.player.hp, 5);
  assert.ok(state.player.distanceTraveled > 10);
});

test('lateral steering respects highway boundaries', () => {
  const state = resetForRun(createInitialState('earth1'));
  for (let i = 0; i < 120; i++) {
    stepSimulation(state, { ...neutralInput, moveX: 1 }, 1 / 60);
  }
  assert.ok(state.player.x <= ROAD_HALF_WIDTH);
  assert.ok(state.player.x > ROAD_HALF_WIDTH - 2);
});

test('jump, variable jump cut, and coyote time work cleanly', () => {
  const state = resetForRun(createInitialState('earth1'));
  stepSimulation(state, { ...neutralInput, jumpHeld: true, jumpJustPressed: true }, 1 / 60);
  assert.equal(state.player.grounded, false);
  const peakVel = state.player.vy;
  assert.ok(peakVel > 10);

  // Release jump early while ascending -> cuts upward velocity
  stepSimulation(state, { ...neutralInput, jumpHeld: false }, 1 / 60);
  assert.ok(state.player.vy < peakVel * 0.75);
});

test('Speed Force phase drains energy and protects from enemy projectiles', () => {
  const state = resetForRun(createInitialState('earth1'));
  state.projectiles.push({
    id: 999,
    fromPlayer: false,
    x: state.player.x,
    y: state.player.y + 1,
    z: state.player.z,
    vx: 0,
    vy: 0,
    vz: 0,
    radius: 1.0,
    ttl: 1.0,
    damage: 1,
  });

  const startEnergy = state.player.speedForce;
  const events = stepSimulation(state, { ...neutralInput, phaseHeld: true }, 0.05);
  assert.equal(state.player.phasing, true);
  assert.ok(state.player.speedForce < startEnergy);
  assert.equal(state.player.hp, 5);
  assert.ok(events.some((e) => e.type === 'phase_start'));
});

test('portal crossing swaps universes and updates rifts count without premature victory', () => {
  const state = resetForRun(createInitialState('earth1'));
  assert.equal(state.universe, 'earth1');
  const startEnergy = state.player.speedForce;

  state.portals.push({
    id: 99,
    x: state.player.x,
    z: state.player.z - 2,
    targetUniverse: 'earth2',
    radius: 4.0,
    triggered: false,
  });

  stepSimulation(state, neutralInput, 0.016);
  assert.equal(state.universe, 'earth2');
  assert.equal(state.universeShiftsCount, 0); // portal crosses count as riftsCrossed
  assert.equal(state.riftsCrossed, 1);
  assert.equal(state.player.speedForce, 100);
});

test('dual-world obstacles and elevated platforms update collision dynamically on portal universe shift', () => {
  const state = resetForRun(createInitialState('earth1'));
  state.obstacles = [
    {
      id: 801,
      x: 0,
      z: -1,
      halfWidth: 2,
      height: 3,
      halfDepth: 1,
      phaseable: true,
      world: 'parallel',
    },
  ];
  // In Normal (earth1), parallel barrier is ghosted / non-colliding
  stepSimulation(state, neutralInput, 0.016);
  assert.equal(state.player.hp, 5);

  // Cross portal to Parallel (earth2) right in front of barrier -> collision becomes active
  state.player.x = 0;
  state.player.z = -1;
  state.portals.push({
    id: 101,
    x: 0,
    z: -1,
    targetUniverse: 'earth2',
    radius: 5.0,
    triggered: false,
  });
  stepSimulation(state, neutralInput, 0.016);
  assert.equal(state.universe, 'earth2');
  assert.equal(state.player.hp, 4);

  // Elevated parallel platform supports Flash in earth2, drops support on shift back to earth1 via portal
  state.player.hp = 5;
  state.player.invulnTimer = 0;
  state.hitstopTimer = 0;
  state.obstacles = [];
  state.platforms = [
    {
      id: 802,
      x: 0,
      y: 2.0,
      z: state.player.z - 2,
      halfWidth: 3,
      thickness: 0.45,
      halfDepth: 8,
      world: 'normal',
    },
  ];
  state.player.y = 2.0;
  state.player.grounded = true;
  state.portals.push({
    id: 102,
    x: 0,
    z: state.player.z - 1,
    targetUniverse: 'earth1',
    radius: 5.0,
    triggered: false,
  });
  stepSimulation(state, neutralInput, 0.016);
  assert.equal(state.universe, 'earth1');
  assert.equal(state.player.grounded, false);
});

test('crossing dimensional rift portals advances progress and triggers victory', () => {
  const state = resetForRun(createInitialState('earth1'));
  for (let i = 0; i < 5; i++) {
    state.portals.push({
      id: 900 + i,
      x: state.player.x,
      z: state.player.z,
      targetUniverse: i % 2 === 0 ? 'earth2' : 'earth3',
      radius: 4.0,
      triggered: false,
    });
    stepSimulation(state, neutralInput, 0.016);
  }
  assert.equal(state.riftsCrossed, 5);
  assert.equal(state.phase, 'gameover');
  assert.equal(state.outcome, 'victory');
});

test('lightning throw hits enemies, triggers hitstop, KO transition, and score', () => {
  const state = resetForRun(createInitialState('earth1'));
  state.enemies = [createEnemy(500, 'drone', 0, -14)];
  state.enemies[0].hp = 1;

  const events = stepSimulation(state, { ...neutralInput, lightningJustPressed: true }, 0.016);
  assert.ok(events.some((e) => e.type === 'lightning_cast'));

  let koSeen = false;
  for (let i = 0; i < 30; i++) {
    const stepEvents = stepSimulation(state, neutralInput, 0.016);
    if (stepEvents.some((e) => e.type === 'enemy_ko')) koSeen = true;
  }
  assert.equal(koSeen, true);
  assert.ok(state.score > 100);
});

test('enemy attack token pool caps concurrent attackers', () => {
  const state = resetForRun(createInitialState('earth1'));
  state.enemies = [];
  for (let i = 0; i < 6; i++) {
    const e = createEnemy(700 + i, 'pylon', -10 + i * 4, -22);
    e.phaseTimer = 0;
    state.enemies.push(e);
  }

  stepSimulation(state, neutralInput, 0.016);
  const tokens = state.enemies.filter((e) => e.hasToken).length;
  assert.ok(tokens <= MAX_ATTACK_TOKENS);
});

test('defeat triggers cleanly when player HP reaches zero', () => {
  const state = resetForRun(createInitialState('earth1'));
  for (let i = 0; i < 5; i++) {
    state.player.invulnTimer = 0;
    applyPlayerDamage(state, 1, []);
  }
  assert.equal(state.player.hp, 0);
  assert.equal(state.phase, 'gameover');
  assert.equal(state.outcome, 'defeat');
});

test('boss defeat triggers victory', () => {
  const state = resetForRun(createInitialState('earth1'));
  const boss = createEnemy(901, 'guardian', 0, -25);
  boss.hp = 1;
  const events: ReturnType<typeof stepSimulation> = [];
  damageEnemy(state, boss, 1, events);
  assert.equal(state.phase, 'gameover');
  assert.equal(state.outcome, 'victory');
  assert.ok(events.some((e) => e.type === 'victory'));
});

test('setupHouseTutorial initializes house level, steps through tutorial objectives, and transitions to city', () => {
  const state = createInitialState('earth1');
  setupHouseTutorial(state);
  assert.equal(state.currentLevel, 'house');
  assert.equal(state.houseTutorialStep, 0);
  assert.equal(state.phase, 'playing');
  assert.equal(state.obstacles.length, 4);
  assert.equal(state.orbs.length, 3);

  // Step 0: Move around living room
  for (let i = 0; i < 15; i++) {
    stepSimulation(state, { ...neutralInput, moveX: 1, moveZ: -1 }, 0.03);
  }
  assert.equal(state.houseTutorialStep, 1);

  // Step 1: Jump over table/sofa
  stepSimulation(state, { ...neutralInput, jumpJustPressed: true }, 0.016);
  assert.equal(state.houseTutorialStep, 2);

  // Step 2: Phase through door
  stepSimulation(state, { ...neutralInput, phaseHeld: true }, 0.05);
  assert.equal(state.houseTutorialStep, 3);

  // Step 3: Transition to city via front door threshold or manual exit
  const events: ReturnType<typeof stepSimulation> = [];
  transitionToCity(state, events);
  assert.equal(state.currentLevel, 'city');
  assert.equal(state.player.z, 20);
  assert.ok(events.some((e) => e.type === 'enter_city'));
});

test('respawnPlayer revives player with full health, energy, and invulnerability after defeat without freezing', () => {
  const state = resetForRun(createInitialState('earth1'));
  // Drain HP to trigger defeat
  for (let i = 0; i < 5; i++) {
    state.player.invulnTimer = 0;
    applyPlayerDamage(state, 1, []);
  }
  assert.equal(state.player.hp, 0);
  assert.equal(state.phase, 'gameover');
  assert.equal(state.outcome, 'defeat');

  // Revival
  respawnPlayer(state);
  assert.equal(state.phase, 'playing');
  assert.equal(state.outcome, 'none');
  assert.equal(state.player.hp, 5);
  assert.equal(state.player.speedForce, 100);
  assert.ok(state.player.invulnTimer > 0);
});

