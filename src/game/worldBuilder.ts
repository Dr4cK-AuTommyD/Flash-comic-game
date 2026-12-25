import * as THREE from 'three';
import { isActiveInUniverse, ROAD_HALF_WIDTH } from './rules';
import type {
  EnemySimState,
  ObstacleSimState,
  OrbSimState,
  PlatformSimState,
  PortalSimState,
  ProjectileSimState,
  UniverseConfig,
  UniverseId,
  WorldAffiliation,
} from './types';
import type { ProceduralTextureSet } from './textures';
import { buildHouseModel, type HouseModel } from './houseBuilder';

export interface ParticleSlot {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
  scale: number;
  color: THREE.Color;
}

export interface WorldPools {
  root: THREE.Group;
  house: HouseModel;
  setLevel: (level: 'house' | 'city') => void;
  roadSegments: THREE.Group[];
  cityChunks: THREE.Group[];
  roadMat: THREE.MeshStandardMaterial;
  curbMat: THREE.MeshStandardMaterial;
  laneGlowMat: THREE.MeshStandardMaterial;
  buildingMat: THREE.MeshStandardMaterial;
  buildingAccentMat: THREE.MeshStandardMaterial;
  underPlaneMat: THREE.MeshStandardMaterial;
  syncUniverseVisuals: (uni: UniverseConfig) => void;
  updateScenery: (playerZ: number, elapsed: number, isPhasing?: boolean) => void;
  syncEntities: (
    enemies: EnemySimState[],
    projectiles: ProjectileSimState[],
    orbs: OrbSimState[],
    obstacles: ObstacleSimState[],
    platforms: PlatformSimState[],
    portals: PortalSimState[],
    activeUniverse: UniverseId,
    elapsed: number
  ) => void;
  spawnBurst: (x: number, y: number, z: number, count: number, hexColor: number, speed?: number) => void;
  updateParticles: (dt: number) => void;
  updateTrail: (x: number, y: number, z: number, active: boolean, phasing: boolean, elapsed: number) => void;
  dispose: () => void;
}

const SEGMENT_LENGTH = 90;
const SEGMENT_COUNT = 4;
const PARTICLE_CAP = 180;
const TRAIL_POINTS = 22;

const _dummy = new THREE.Object3D();
const _tempColor = new THREE.Color();

export function buildWorldPools(textures: ProceduralTextureSet): WorldPools {
  const disposables: { dispose: () => void }[] = [];
  const track = <T extends { dispose: () => void }>(item: T): T => {
    disposables.push(item);
    return item;
  };

  const root = new THREE.Group();

  // Shared Materials
  const roadMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: textures.roadAlbedo,
      bumpMap: textures.roadBump,
      bumpScale: 0.04,
      roughness: 0.62,
      metalness: 0.15,
    })
  );

  const curbMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x334155,
      roughness: 0.45,
      metalness: 0.65,
    })
  );

  const laneGlowMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xf59e0b,
      emissive: 0xf59e0b,
      emissiveIntensity: 0.9,
      roughness: 0.25,
      metalness: 0.7,
    })
  );

  const buildingMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: textures.facadeAlbedo,
      roughnessMap: textures.facadeRoughness,
      roughness: 0.75,
      metalness: 0.35,
    })
  );

  const buildingAccentMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xd97706,
      emissive: 0xf59e0b,
      emissiveIntensity: 0.45,
      roughness: 0.3,
      metalness: 0.85,
    })
  );

  const underPlaneMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x0d1322,
      roughness: 0.9,
      metalness: 0.1,
    })
  );

  // Extended Horizon Ground Plane (prevents empty floating void!)
  const underPlaneGeo = track(new THREE.PlaneGeometry(1800, 1800));
  const underPlane = new THREE.Mesh(underPlaneGeo, underPlaneMat);
  underPlane.rotation.x = -Math.PI / 2;
  underPlane.position.y = -12;
  root.add(underPlane);

  // Playable House Level for Tait
  const house = buildHouseModel(textures);
  track(house);
  house.group.visible = false;
  root.add(house.group);

  let currentLevel: 'house' | 'city' = 'city';

  function setLevel(lvl: 'house' | 'city'): void {
    currentLevel = lvl;
    const isHouse = lvl === 'house';
    house.group.visible = isHouse;
    for (const seg of roadSegments) seg.visible = !isHouse;
    for (const chunk of cityChunks) chunk.visible = !isHouse;
    underPlane.visible = !isHouse;
  }

  // Rolling Highway Segments
  const roadGeo = track(new THREE.BoxGeometry(ROAD_HALF_WIDTH * 2, 0.8, SEGMENT_LENGTH));
  const curbGeo = track(new THREE.BoxGeometry(1.1, 1.15, SEGMENT_LENGTH));
  const railStripGeo = track(new THREE.BoxGeometry(0.18, 0.18, SEGMENT_LENGTH));
  const archPillarGeo = track(new THREE.BoxGeometry(1.4, 15.5, 1.8));
  const archBeamGeo = track(new THREE.BoxGeometry(ROAD_HALF_WIDTH * 2 + 4.4, 1.2, 1.8));
  const archCrownGeo = track(new THREE.BoxGeometry(12, 0.45, 2.2));

  const roadSegments: THREE.Group[] = [];
  for (let i = 0; i < SEGMENT_COUNT; i++) {
    const seg = new THREE.Group();
    seg.position.z = 30 - i * SEGMENT_LENGTH;

    const deck = new THREE.Mesh(roadGeo, roadMat);
    deck.position.y = -0.4;
    deck.receiveShadow = true;
    seg.add(deck);

    for (const side of [-1, 1]) {
      const curb = new THREE.Mesh(curbGeo, curbMat);
      curb.position.set(side * (ROAD_HALF_WIDTH + 0.55), 0.15, 0);
      curb.receiveShadow = true;
      seg.add(curb);

      const glowStrip = new THREE.Mesh(railStripGeo, laneGlowMat);
      glowStrip.position.set(side * (ROAD_HALF_WIDTH + 0.05), 0.78, 0);
      seg.add(glowStrip);
    }

    // Overhead Monumental Archways every segment (gives crisp forward vista & speed parallax)
    const archGroup = new THREE.Group();
    archGroup.position.z = -SEGMENT_LENGTH * 0.35;
    for (const side of [-1, 1]) {
      const pillar = new THREE.Mesh(archPillarGeo, curbMat);
      pillar.position.set(side * (ROAD_HALF_WIDTH + 1.5), 7.75, 0);
      pillar.castShadow = true;
      archGroup.add(pillar);
    }
    const beam = new THREE.Mesh(archBeamGeo, curbMat);
    beam.position.y = 15.2;
    archGroup.add(beam);

    const crown = new THREE.Mesh(archCrownGeo, buildingAccentMat);
    crown.position.y = 16.0;
    archGroup.add(crown);

    seg.add(archGroup);
    root.add(seg);
    roadSegments.push(seg);
  }

  // Rolling City Skyline Chunks (Composite multi-part architectural landmarks on both sides)
  const towerBaseGeo = track(new THREE.BoxGeometry(14, 14, 14));
  const towerShaftGeo = track(new THREE.BoxGeometry(10.5, 36, 10.5));
  const towerCrownGeo = track(new THREE.BoxGeometry(7.2, 6, 7.2));
  const towerSpireGeo = track(new THREE.ConeGeometry(1.4, 11, 6));

  const cityChunks: THREE.Group[] = [];
  for (let i = 0; i < SEGMENT_COUNT; i++) {
    const chunk = new THREE.Group();
    chunk.position.z = 30 - i * SEGMENT_LENGTH;

    for (const side of [-1, 1]) {
      for (let b = 0; b < 3; b++) {
        const tower = new THREE.Group();
        const zOff = (b - 1) * 28 + (side > 0 ? 5 : -5);
        const xOff = side * (25 + ((i + b) % 2) * 11);
        const heightScale = 0.75 + ((i * 3 + b * 7) % 5) * 0.24;

        tower.position.set(xOff, -12, zOff);

        const base = new THREE.Mesh(towerBaseGeo, curbMat);
        base.position.y = 7;
        tower.add(base);

        const shaft = new THREE.Mesh(towerShaftGeo, buildingMat);
        shaft.scale.y = heightScale;
        shaft.position.y = 14 + 18 * heightScale;
        tower.add(shaft);

        const crown = new THREE.Mesh(towerCrownGeo, buildingAccentMat);
        crown.position.y = 14 + 36 * heightScale + 3;
        tower.add(crown);

        const spire = new THREE.Mesh(towerSpireGeo, buildingAccentMat);
        spire.position.y = 14 + 36 * heightScale + 11;
        tower.add(spire);

        chunk.add(tower);
      }
    }
    root.add(chunk);
    cityChunks.push(chunk);
  }

  // Entity Mesh Caches (reused by entity ID)
  const enemyMeshes = new Map<number, THREE.Group>();
  const projMeshes = new Map<number, THREE.Group>();
  const orbMeshes = new Map<number, THREE.Group>();
  const obstacleMeshes = new Map<number, THREE.Group>();
  const platformMeshes = new Map<number, THREE.Group>();
  const portalMeshes = new Map<number, THREE.Group>();

  // Shared Geometries & Materials for dynamic entities
  const shadowGeo = track(new THREE.CircleGeometry(1.0, 18));
  const shadowMat = track(
    new THREE.MeshBasicMaterial({
      map: textures.contactShadow,
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
    })
  );

  // Orb assets
  const orbCoreGeo = track(new THREE.OctahedronGeometry(0.45, 0));
  const orbRingGeo = track(new THREE.TorusGeometry(0.68, 0.06, 8, 20));
  const orbCoreMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xfef08a,
      emissive: 0xf59e0b,
      emissiveIntensity: 1.2,
      roughness: 0.15,
      metalness: 0.8,
    })
  );
  const orbRingMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xfacc15,
      emissive: 0xd97706,
      emissiveIntensity: 0.7,
      roughness: 0.2,
      metalness: 0.9,
    })
  );
  const orbGhostMat = track(
    new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.22,
      wireframe: true,
    })
  );

  // Obstacle & Dual-World Skyway Platform assets
  const obsBaseGeo = track(new THREE.BoxGeometry(1, 0.65, 1));
  const obsPaneGeo = track(new THREE.BoxGeometry(0.94, 0.72, 0.24));
  const obsCapGeo = track(new THREE.BoxGeometry(1.04, 0.22, 0.95));
  const obsBaseMat = track(new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.5, metalness: 0.7 }));
  const obsShieldNormalMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xf97316,
      emissive: 0xea580c,
      emissiveIntensity: 0.6,
      transparent: true,
      opacity: 0.72,
      roughness: 0.15,
      metalness: 0.2,
    })
  );
  const obsShieldParallelMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x06b6d4,
      emissive: 0x0891b2,
      emissiveIntensity: 0.7,
      transparent: true,
      opacity: 0.74,
      roughness: 0.15,
      metalness: 0.2,
    })
  );
  const ghostWorldMat = track(
    new THREE.MeshBasicMaterial({
      color: 0x7dd3fc,
      transparent: true,
      opacity: 0.16,
      wireframe: true,
      depthWrite: false,
    })
  );

  const platDeckGeo = track(new THREE.BoxGeometry(1, 1, 1));
  const platTrimGeo = track(new THREE.BoxGeometry(1.04, 0.25, 1.02));
  const platNormalMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x334155,
      emissive: 0xd97706,
      emissiveIntensity: 0.22,
      roughness: 0.35,
      metalness: 0.75,
    })
  );
  const platParallelMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x0f172a,
      emissive: 0x06b6d4,
      emissiveIntensity: 0.38,
      roughness: 0.25,
      metalness: 0.85,
    })
  );
  const platTrimNormalMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xf59e0b,
      emissive: 0xf59e0b,
      emissiveIntensity: 0.9,
      roughness: 0.2,
      metalness: 0.8,
    })
  );
  const platTrimParallelMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x22d3ee,
      emissive: 0x06b6d4,
      emissiveIntensity: 1.0,
      roughness: 0.2,
      metalness: 0.8,
    })
  );

  // Portal assets
  const portalPillarGeo = track(new THREE.CylinderGeometry(0.35, 0.52, 5.2, 8));
  const portalRingGeo = track(new THREE.TorusGeometry(3.2, 0.26, 12, 32));
  const portalDiscGeo = track(new THREE.CircleGeometry(3.0, 28));
  const portalRingMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0284c7,
      emissiveIntensity: 1.3,
      roughness: 0.2,
      metalness: 0.85,
    })
  );
  const portalDiscMat = track(
    new THREE.MeshBasicMaterial({
      color: 0x7dd3fc,
      transparent: true,
      opacity: 0.42,
      side: THREE.DoubleSide,
      depthWrite: false,
    })
  );

  // Enemy shared geometries/materials
  const droneBodyGeo = track(new THREE.SphereGeometry(0.58, 14, 12));
  const droneWingGeo = track(new THREE.BoxGeometry(1.5, 0.14, 0.5));
  const droneEyeGeo = track(new THREE.SphereGeometry(0.22, 10, 10));
  const droneArmorMat = track(new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.3, metalness: 0.85 }));
  const droneEyeMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xfbbf24,
      emissive: 0xf59e0b,
      emissiveIntensity: 1.2,
    })
  );

  const pylonBaseGeo = track(new THREE.CylinderGeometry(0.65, 0.95, 0.8, 8));
  const pylonShaftGeo = track(new THREE.CylinderGeometry(0.38, 0.5, 1.8, 10));
  const pylonCrownGeo = track(new THREE.OctahedronGeometry(0.52, 0));

  const chargerTorsoGeo = track(new THREE.CylinderGeometry(0.38, 0.28, 1.15, 12));
  const chargerHeadGeo = track(new THREE.SphereGeometry(0.26, 12, 10));
  const chargerFinGeo = track(new THREE.ConeGeometry(0.18, 0.7, 6));
  const darkSpeedMat = track(new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.35, metalness: 0.65 }));
  const crimsonGlowMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xef4444,
      emissive: 0xdc2626,
      emissiveIntensity: 1.4,
      roughness: 0.2,
    })
  );

  const telegraphRingGeo = track(new THREE.RingGeometry(0.9, 1.25, 24));
  const telegraphMat = track(
    new THREE.MeshBasicMaterial({
      color: 0xef4444,
      transparent: true,
      opacity: 0.85,
      side: THREE.DoubleSide,
      depthWrite: false,
    })
  );

  const hitFlashMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      emissive: 0xffffff,
      emissiveIntensity: 2.0,
      roughness: 0.2,
    })
  );

  // Projectiles
  const playerBoltGeo = track(new THREE.OctahedronGeometry(0.36, 0));
  const enemyBoltGeo = track(new THREE.SphereGeometry(0.42, 10, 10));
  const playerBoltMat = track(
    new THREE.MeshBasicMaterial({ color: 0xfef08a })
  );
  const enemyBoltMat = track(
    new THREE.MeshBasicMaterial({ color: 0xf43f5e })
  );

  // Zero-GC Pooled Particle System (InstancedMesh)
  const particleGeo = track(new THREE.OctahedronGeometry(0.18, 0));
  const particleMat = track(
    new THREE.MeshBasicMaterial({
      color: 0xffffff,
    })
  );
  const particleMesh = new THREE.InstancedMesh(particleGeo, particleMat, PARTICLE_CAP);
  particleMesh.frustumCulled = false;
  particleMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  root.add(particleMesh);

  const particles: ParticleSlot[] = [];
  for (let i = 0; i < PARTICLE_CAP; i++) {
    particles.push({
      active: false,
      x: 0,
      y: -50,
      z: 0,
      vx: 0,
      vy: 0,
      vz: 0,
      life: 0,
      maxLife: 0.4,
      scale: 0,
      color: new THREE.Color(0xf59e0b),
    });
    _dummy.position.set(0, -50, 0);
    _dummy.scale.setScalar(0);
    _dummy.updateMatrix();
    particleMesh.setMatrixAt(i, _dummy.matrix);
    particleMesh.setColorAt(i, _tempColor.setHex(0xf59e0b));
  }
  particleMesh.instanceMatrix.needsUpdate = true;
  if (particleMesh.instanceColor) particleMesh.instanceColor.needsUpdate = true;

  let particleCursor = 0;

  // Speed Force Lightning Trail Ribbon
  const trailPositions = new Float32Array(TRAIL_POINTS * 3);
  const trailGeo = track(new THREE.BufferGeometry());
  trailGeo.setAttribute('position', new THREE.BufferAttribute(trailPositions, 3));
  const trailMat = track(
    new THREE.LineBasicMaterial({
      color: 0xfacc15,
      transparent: true,
      opacity: 0.85,
    })
  );
  const trailLine = new THREE.Line(trailGeo, trailMat);
  trailLine.frustumCulled = false;
  root.add(trailLine);
  const trailHistory: { x: number; y: number; z: number }[] = Array.from(
    { length: TRAIL_POINTS },
    () => ({ x: 0, y: 1.0, z: 0 })
  );

  function createEnemyGroup(enemy: EnemySimState): THREE.Group {
    const g = new THREE.Group();

    const sh = new THREE.Mesh(shadowGeo, shadowMat);
    sh.rotation.x = -Math.PI / 2;
    sh.position.y = 0.015;
    sh.scale.setScalar(enemy.radius * 1.1);
    g.add(sh);

    const tele = new THREE.Mesh(telegraphRingGeo, telegraphMat);
    tele.rotation.x = -Math.PI / 2;
    tele.position.y = 0.04;
    tele.visible = false;
    tele.name = 'telegraph';
    g.add(tele);

    const bodyGroup = new THREE.Group();
    bodyGroup.name = 'body';
    g.add(bodyGroup);

    if (enemy.archetype === 'drone') {
      const core = new THREE.Mesh(droneBodyGeo, droneArmorMat);
      core.castShadow = true;
      bodyGroup.add(core);
      const wing = new THREE.Mesh(droneWingGeo, droneArmorMat);
      bodyGroup.add(wing);
      const eye = new THREE.Mesh(droneEyeGeo, droneEyeMat);
      eye.position.z = 0.48;
      bodyGroup.add(eye);
    } else if (enemy.archetype === 'pylon') {
      const base = new THREE.Mesh(pylonBaseGeo, droneArmorMat);
      base.position.y = 0.4;
      bodyGroup.add(base);
      const shaft = new THREE.Mesh(pylonShaftGeo, darkSpeedMat);
      shaft.position.y = 1.5;
      bodyGroup.add(shaft);
      const crown = new THREE.Mesh(pylonCrownGeo, crimsonGlowMat);
      crown.position.y = 2.65;
      bodyGroup.add(crown);
    } else if (enemy.archetype === 'charger') {
      const torso = new THREE.Mesh(chargerTorsoGeo, darkSpeedMat);
      torso.position.y = 1.0;
      torso.castShadow = true;
      bodyGroup.add(torso);
      const head = new THREE.Mesh(chargerHeadGeo, darkSpeedMat);
      head.position.y = 1.75;
      bodyGroup.add(head);
      const crest = new THREE.Mesh(chargerFinGeo, crimsonGlowMat);
      crest.position.set(0, 1.15, 0.34);
      crest.rotation.x = Math.PI / 2;
      bodyGroup.add(crest);
      for (const s of [-1, 1]) {
        const ear = new THREE.Mesh(chargerFinGeo, crimsonGlowMat);
        ear.scale.setScalar(0.5);
        ear.position.set(s * 0.25, 1.85, -0.08);
        ear.rotation.z = s * -0.5;
        bodyGroup.add(ear);
      }
    } else {
      // Guardian Boss (large imposing 5-part frame)
      const torso = new THREE.Mesh(chargerTorsoGeo, darkSpeedMat);
      torso.scale.set(2.1, 1.8, 1.8);
      torso.position.y = 1.6;
      torso.castShadow = true;
      bodyGroup.add(torso);
      const head = new THREE.Mesh(chargerHeadGeo, darkSpeedMat);
      head.scale.setScalar(1.6);
      head.position.y = 2.95;
      bodyGroup.add(head);
      const core = new THREE.Mesh(pylonCrownGeo, crimsonGlowMat);
      core.scale.setScalar(1.4);
      core.position.set(0, 1.8, 0.65);
      bodyGroup.add(core);
      for (const s of [-1, 1]) {
        const horn = new THREE.Mesh(chargerFinGeo, crimsonGlowMat);
        horn.scale.set(1.2, 1.4, 1.2);
        horn.position.set(s * 0.85, 2.7, 0);
        horn.rotation.z = s * -0.45;
        bodyGroup.add(horn);
      }
    }

    root.add(g);
    return g;
  }

  function createOrbGroup(): THREE.Group {
    const g = new THREE.Group();
    const core = new THREE.Mesh(orbCoreGeo, orbCoreMat);
    core.name = 'core';
    g.add(core);
    const ring = new THREE.Mesh(orbRingGeo, orbRingMat);
    ring.name = 'ring';
    g.add(ring);
    const sh = new THREE.Mesh(shadowGeo, shadowMat);
    sh.rotation.x = -Math.PI / 2;
    sh.scale.setScalar(0.55);
    sh.position.y = -0.95;
    g.add(sh);
    root.add(g);
    return g;
  }

  function createObstacleGroup(obs: ObstacleSimState): THREE.Group {
    const g = new THREE.Group();
    const w = obs.halfWidth * 2;
    const h = obs.height;
    const d = obs.halfDepth * 2;
    const shieldMat = obs.world === 'parallel' ? obsShieldParallelMat : obsShieldNormalMat;

    const base = new THREE.Mesh(obsBaseGeo, obsBaseMat);
    base.scale.set(w, 1, d);
    base.position.y = 0.325;
    base.castShadow = true;
    base.receiveShadow = true;
    base.userData.solidMat = obsBaseMat;
    g.add(base);

    const pane = new THREE.Mesh(obsPaneGeo, shieldMat);
    pane.scale.set(w, h - 0.65, 1);
    pane.position.y = 0.65 + (h - 0.65) * 0.5;
    pane.userData.solidMat = shieldMat;
    g.add(pane);

    const cap = new THREE.Mesh(obsCapGeo, obsBaseMat);
    cap.scale.set(w, 1, d);
    cap.position.y = h;
    cap.userData.solidMat = obsBaseMat;
    g.add(cap);

    root.add(g);
    return g;
  }

  function createPlatformGroup(pl: PlatformSimState): THREE.Group {
    const g = new THREE.Group();
    const w = pl.halfWidth * 2;
    const d = pl.halfDepth * 2;
    const deckMat = pl.world === 'parallel' ? platParallelMat : platNormalMat;
    const trimMat = pl.world === 'parallel' ? platTrimParallelMat : platTrimNormalMat;

    const deck = new THREE.Mesh(platDeckGeo, deckMat);
    deck.scale.set(w, pl.thickness, d);
    deck.position.y = -pl.thickness * 0.5;
    deck.receiveShadow = true;
    deck.userData.solidMat = deckMat;
    g.add(deck);

    const trim = new THREE.Mesh(platTrimGeo, trimMat);
    trim.scale.set(w, 1, d);
    trim.position.y = -pl.thickness * 0.5;
    trim.userData.solidMat = trimMat;
    g.add(trim);

    root.add(g);
    return g;
  }

  function setWorldGroupActiveState(
    group: THREE.Group,
    world: WorldAffiliation,
    activeUniverse: UniverseId,
    ghostMat: THREE.Material
  ): void {
    const isSolid = isActiveInUniverse(world, activeUniverse);
    group.traverse((child) => {
      if ((child as THREE.Mesh).isMesh) {
        const m = child as THREE.Mesh;
        if (m.userData.solidMat) {
          m.material = isSolid ? (m.userData.solidMat as THREE.Material) : ghostMat;
        }
      }
    });
  }

  function createPortalGroup(): THREE.Group {
    const g = new THREE.Group();
    for (const s of [-1, 1]) {
      const p = new THREE.Mesh(portalPillarGeo, curbMat);
      p.position.set(s * 3.5, 2.6, 0);
      g.add(p);
    }
    const ring = new THREE.Mesh(portalRingGeo, portalRingMat);
    ring.position.y = 3.2;
    ring.name = 'portalRing';
    g.add(ring);

    const disc = new THREE.Mesh(portalDiscGeo, portalDiscMat);
    disc.position.y = 3.2;
    disc.name = 'portalDisc';
    g.add(disc);

    root.add(g);
    return g;
  }

  function createProjectileGroup(fromPlayer: boolean): THREE.Group {
    const g = new THREE.Group();
    const mesh = new THREE.Mesh(
      fromPlayer ? playerBoltGeo : enemyBoltGeo,
      fromPlayer ? playerBoltMat : enemyBoltMat
    );
    g.add(mesh);
    root.add(g);
    return g;
  }

  function syncUniverseVisuals(uni: UniverseConfig): void {
    roadMat.color.setHex(uni.roadTintHex).lerp(new THREE.Color(0xffffff), 0.55);
    laneGlowMat.color.setHex(uni.laneGlowHex);
    laneGlowMat.emissive.setHex(uni.laneGlowHex);
    buildingMat.color.setHex(uni.buildingPrimaryHex).lerp(new THREE.Color(0xffffff), 0.65);
    buildingAccentMat.color.setHex(uni.buildingAccentHex);
    buildingAccentMat.emissive.setHex(uni.buildingAccentHex);
    underPlaneMat.color.setHex(uni.fogHex).multiplyScalar(0.55);
  }

  function updateScenery(playerZ: number, elapsed: number, isPhasing = false): void {
    if (currentLevel === 'house') {
      house.update(elapsed, isPhasing);
      return;
    }
    const totalLength = SEGMENT_COUNT * SEGMENT_LENGTH;
    for (const seg of roadSegments) {
      if (seg.position.z > playerZ + SEGMENT_LENGTH * 1.1) {
        seg.position.z -= totalLength;
      } else if (seg.position.z < playerZ - totalLength + SEGMENT_LENGTH * 0.5) {
        seg.position.z += totalLength;
      }
    }
    for (const chunk of cityChunks) {
      if (chunk.position.z > playerZ + SEGMENT_LENGTH * 1.1) {
        chunk.position.z -= totalLength;
      } else if (chunk.position.z < playerZ - totalLength + SEGMENT_LENGTH * 0.5) {
        chunk.position.z += totalLength;
      }
    }
    underPlane.position.z = playerZ - 120;
  }

  function syncMap<T extends { id: number }>(
    items: T[],
    map: Map<number, THREE.Group>,
    creator: (item: T) => THREE.Group,
    updater: (item: T, group: THREE.Group) => void
  ): void {
    const activeIds = new Set<number>();
    for (const item of items) {
      activeIds.add(item.id);
      let g = map.get(item.id);
      if (!g) {
        g = creator(item);
        map.set(item.id, g);
      }
      updater(item, g);
    }
    for (const [id, g] of map.entries()) {
      if (!activeIds.has(id)) {
        root.remove(g);
        map.delete(id);
      }
    }
  }

  function syncEntities(
    enemies: EnemySimState[],
    projectiles: ProjectileSimState[],
    orbs: OrbSimState[],
    obstacles: ObstacleSimState[],
    platforms: PlatformSimState[],
    portals: PortalSimState[],
    activeUniverse: UniverseId,
    elapsed: number
  ): void {
    syncMap(enemies, enemyMeshes, createEnemyGroup, (e, g) => {
      g.position.set(e.x, e.y, e.z);
      const body = g.getObjectByName('body');
      const tele = g.getObjectByName('telegraph');
      if (body) {
        if (e.phase === 'ko') {
          body.rotation.x += 0.25;
          body.scale.setScalar(Math.max(0.05, e.koTimer / 0.38));
        } else {
          body.rotation.x = e.phase === 'windup' ? 0.32 : 0;
          body.scale.setScalar(1);
        }
        // Hit flash override
        body.traverse((child) => {
          if ((child as THREE.Mesh).isMesh) {
            const m = child as THREE.Mesh;
            if (!m.userData.origMat) m.userData.origMat = m.material;
            m.material = e.hitFlashTimer > 0 ? hitFlashMat : m.userData.origMat;
          }
        });
      }
      if (tele) {
        tele.visible = e.phase === 'windup';
        if (tele.visible) {
          tele.position.y = -e.y + 0.05;
          tele.scale.setScalar(1.1 + Math.sin(elapsed * 22) * 0.18);
        }
      }
    });

    syncMap(
      orbs.filter((o) => !o.collected),
      orbMeshes,
      () => createOrbGroup(),
      (o, g) => {
        g.position.set(o.x, o.y + Math.sin(elapsed * 4 + o.bobOffset) * 0.22, o.z);
        g.rotation.y = elapsed * 2.8 + o.bobOffset;
        const active = isActiveInUniverse(o.world, activeUniverse);
        const core = g.getObjectByName('core') as THREE.Mesh | undefined;
        const ring = g.getObjectByName('ring') as THREE.Mesh | undefined;
        if (core) core.material = active ? orbCoreMat : orbGhostMat;
        if (ring) ring.material = active ? orbRingMat : orbGhostMat;
      }
    );

    syncMap(obstacles, obstacleMeshes, createObstacleGroup, (obs, g) => {
      g.position.set(obs.x, 0, obs.z);
      setWorldGroupActiveState(g, obs.world, activeUniverse, ghostWorldMat);
    });

    syncMap(platforms, platformMeshes, createPlatformGroup, (pl, g) => {
      g.position.set(pl.x, pl.y, pl.z);
      setWorldGroupActiveState(g, pl.world, activeUniverse, ghostWorldMat);
    });

    syncMap(
      portals.filter((p) => !p.triggered),
      portalMeshes,
      () => createPortalGroup(),
      (po, g) => {
        g.position.set(po.x, 0, po.z);
        const ring = g.getObjectByName('portalRing');
        if (ring) {
          ring.rotation.z = elapsed * 2.2;
        }
      }
    );

    syncMap(
      projectiles.filter((pr) => pr.ttl > 0),
      projMeshes,
      (pr) => createProjectileGroup(pr.fromPlayer),
      (pr, g) => {
        g.position.set(pr.x, pr.y, pr.z);
        g.rotation.z += 0.28;
        g.rotation.x += 0.18;
      }
    );
  }

  function spawnBurst(
    x: number,
    y: number,
    z: number,
    count: number,
    hexColor: number,
    speed = 10
  ): void {
    for (let i = 0; i < count; i++) {
      const slot = particles[particleCursor];
      particleCursor = (particleCursor + 1) % PARTICLE_CAP;
      const theta = Math.random() * Math.PI * 2;
      const phi = (Math.random() - 0.3) * Math.PI;
      const v = speed * (0.45 + Math.random() * 0.85);
      slot.active = true;
      slot.x = x;
      slot.y = y;
      slot.z = z;
      slot.vx = Math.cos(theta) * Math.cos(phi) * v;
      slot.vy = Math.abs(Math.sin(phi)) * v + 1.5;
      slot.vz = Math.sin(theta) * Math.cos(phi) * v;
      slot.maxLife = 0.25 + Math.random() * 0.3;
      slot.life = slot.maxLife;
      slot.scale = 0.65 + Math.random() * 0.85;
      slot.color.setHex(hexColor);
    }
  }

  function updateParticles(dt: number): void {
    for (let i = 0; i < PARTICLE_CAP; i++) {
      const slot = particles[i];
      if (!slot.active) continue;
      slot.life -= dt;
      if (slot.life <= 0) {
        slot.active = false;
        _dummy.position.set(0, -50, 0);
        _dummy.scale.setScalar(0);
        _dummy.updateMatrix();
        particleMesh.setMatrixAt(i, _dummy.matrix);
        continue;
      }
      slot.vy -= 14 * dt;
      slot.x += slot.vx * dt;
      slot.y += slot.vy * dt;
      slot.z += slot.vz * dt;
      const t = slot.life / slot.maxLife;
      _dummy.position.set(slot.x, slot.y, slot.z);
      _dummy.rotation.set(slot.life * 8, slot.life * 6, 0);
      _dummy.scale.setScalar(slot.scale * t);
      _dummy.updateMatrix();
      particleMesh.setMatrixAt(i, _dummy.matrix);
      particleMesh.setColorAt(i, slot.color);
    }
    particleMesh.instanceMatrix.needsUpdate = true;
    if (particleMesh.instanceColor) particleMesh.instanceColor.needsUpdate = true;
  }

  function updateTrail(
    x: number,
    y: number,
    z: number,
    active: boolean,
    phasing: boolean,
    elapsed: number
  ): void {
    trailLine.visible = active;
    if (!active) return;

    for (let i = TRAIL_POINTS - 1; i > 0; i--) {
      trailHistory[i].x = trailHistory[i - 1].x;
      trailHistory[i].y = trailHistory[i - 1].y;
      trailHistory[i].z = trailHistory[i - 1].z;
    }
    trailHistory[0].x = x + Math.sin(elapsed * 45) * 0.25;
    trailHistory[0].y = y + 1.05 + Math.cos(elapsed * 38) * 0.14;
    trailHistory[0].z = z + 0.35;

    const posAttr = trailGeo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < TRAIL_POINTS; i++) {
      const pt = trailHistory[i];
      const jitter = i > 0 ? Math.sin(elapsed * 50 + i * 1.9) * 0.12 : 0;
      posAttr.setXYZ(i, pt.x + jitter, pt.y, pt.z + i * 0.22);
    }
    posAttr.needsUpdate = true;
    trailMat.color.setHex(phasing ? 0x38bdf8 : 0xfacc15);
  }

  return {
    root,
    house,
    setLevel,
    roadSegments,
    cityChunks,
    roadMat,
    curbMat,
    laneGlowMat,
    buildingMat,
    buildingAccentMat,
    underPlaneMat,
    syncUniverseVisuals,
    updateScenery,
    syncEntities,
    spawnBurst,
    updateParticles,
    updateTrail,
    dispose: () => {
      disposables.forEach((d) => d.dispose());
    },
  };
}
