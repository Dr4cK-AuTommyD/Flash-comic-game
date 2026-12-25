import * as THREE from 'three';
import type { ProceduralTextureSet } from './textures';

export interface HouseModel {
  group: THREE.Group;
  update: (elapsed: number, isPhasing: boolean) => void;
  dispose: () => void;
}

export function buildHouseModel(textures: ProceduralTextureSet): HouseModel {
  const disposables: { dispose: () => void }[] = [];
  const track = <T extends { dispose: () => void }>(item: T): T => {
    disposables.push(item);
    return item;
  };

  const group = new THREE.Group();
  group.name = 'TaitHouse';

  // --- Materials ---
  const floorWoodMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x8b5a2b,
      roughness: 0.38,
      metalness: 0.12,
      bumpMap: textures.roadBump,
      bumpScale: 0.02,
    })
  );

  const rugMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x7f1d1d,
      roughness: 0.85,
      metalness: 0.05,
    })
  );

  const rugBorderMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xd97706,
      roughness: 0.7,
      metalness: 0.2,
    })
  );

  const wallMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      roughness: 0.75,
      metalness: 0.1,
    })
  );

  const baseboardMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x334155,
      roughness: 0.4,
      metalness: 0.3,
    })
  );

  const ceilingMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x0f172a,
      roughness: 0.9,
      metalness: 0.05,
    })
  );

  const woodFurnitureMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x5c3818,
      roughness: 0.45,
      metalness: 0.15,
    })
  );

  const metalLegMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x94a3b8,
      roughness: 0.25,
      metalness: 0.85,
    })
  );

  const sofaFabricMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x1e3a5f,
      roughness: 0.7,
      metalness: 0.1,
    })
  );

  const cushionMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xb45309,
      roughness: 0.65,
      metalness: 0.1,
    })
  );

  const tvScreenMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x0284c7,
      emissive: 0x0369a1,
      emissiveIntensity: 0.85,
      roughness: 0.2,
      metalness: 0.8,
    })
  );

  const deskGlassMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0284c7,
      emissiveIntensity: 0.6,
      transparent: true,
      opacity: 0.65,
      roughness: 0.1,
      metalness: 0.4,
    })
  );

  const chemicalFlaskMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x10b981,
      emissive: 0x059669,
      emissiveIntensity: 0.9,
      transparent: true,
      opacity: 0.75,
      roughness: 0.15,
      metalness: 0.3,
    })
  );

  const doorWoodMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x78350f,
      roughness: 0.4,
      metalness: 0.2,
    })
  );

  const doorGlowMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0284c7,
      emissiveIntensity: 1.2,
      roughness: 0.2,
      metalness: 0.8,
    })
  );

  const frontDoorSignMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xf59e0b,
      emissive: 0xd97706,
      emissiveIntensity: 0.8,
      roughness: 0.3,
      metalness: 0.7,
    })
  );

  // --- 1. Floor & Ceiling ---
  const floorWidth = 15;
  const floorDepth = 15;
  const floorGeo = track(new THREE.BoxGeometry(floorWidth, 0.4, floorDepth));
  const floorMesh = new THREE.Mesh(floorGeo, floorWoodMat);
  floorMesh.position.y = -0.2;
  floorMesh.receiveShadow = true;
  group.add(floorMesh);

  const ceilingGeo = track(new THREE.BoxGeometry(floorWidth, 0.3, floorDepth));
  const ceilingMesh = new THREE.Mesh(ceilingGeo, ceilingMat);
  ceilingMesh.position.y = 4.2;
  group.add(ceilingMesh);

  // Cozy patterned carpet in center
  const rugGeo = track(new THREE.BoxGeometry(6.2, 0.04, 5.0));
  const rugMesh = new THREE.Mesh(rugGeo, rugMat);
  rugMesh.position.set(0, 0.02, -1.8);
  rugMesh.receiveShadow = true;
  group.add(rugMesh);

  const rugBorderGeo = track(new THREE.BoxGeometry(6.5, 0.03, 5.3));
  const rugBorder = new THREE.Mesh(rugBorderGeo, rugBorderMat);
  rugBorder.position.set(0, 0.015, -1.8);
  group.add(rugBorder);

  // --- 2. Walls & Doorways ---
  // Back Wall (z = -7.5)
  const backWallGeo = track(new THREE.BoxGeometry(floorWidth, 4.2, 0.4));
  const backWall = new THREE.Mesh(backWallGeo, wallMat);
  backWall.position.set(0, 2.1, -7.5);
  backWall.receiveShadow = true;
  group.add(backWall);

  // Left Wall (x = -7.5)
  const leftWallGeo = track(new THREE.BoxGeometry(0.4, 4.2, floorDepth));
  const leftWall = new THREE.Mesh(leftWallGeo, wallMat);
  leftWall.position.set(-7.5, 2.1, 0);
  leftWall.receiveShadow = true;
  group.add(leftWall);

  // Right Wall (x = 7.5)
  const rightWallGeo = track(new THREE.BoxGeometry(0.4, 4.2, floorDepth));
  const rightWall = new THREE.Mesh(rightWallGeo, wallMat);
  rightWall.position.set(7.5, 2.1, 0);
  rightWall.receiveShadow = true;
  group.add(rightWall);

  // Front Wall with Entrance Archway (z = 7.5)
  const frontWallLeftGeo = track(new THREE.BoxGeometry(5.8, 4.2, 0.4));
  const frontWallLeft = new THREE.Mesh(frontWallLeftGeo, wallMat);
  frontWallLeft.position.set(-4.6, 2.1, 7.5);
  group.add(frontWallLeft);

  const frontWallRightGeo = track(new THREE.BoxGeometry(5.8, 4.2, 0.4));
  const frontWallRight = new THREE.Mesh(frontWallRightGeo, wallMat);
  frontWallRight.position.set(4.6, 2.1, 7.5);
  group.add(frontWallRight);

  const frontDoorHeaderGeo = track(new THREE.BoxGeometry(3.4, 1.2, 0.4));
  const frontDoorHeader = new THREE.Mesh(frontDoorHeaderGeo, wallMat);
  frontDoorHeader.position.set(0, 3.6, 7.5);
  group.add(frontDoorHeader);

  // Front Entrance Exit Door / Threshold to Central City
  const exitDoorFrameGeo = track(new THREE.BoxGeometry(2.8, 3.0, 0.3));
  const exitDoorFrame = new THREE.Mesh(exitDoorFrameGeo, doorWoodMat);
  exitDoorFrame.position.set(0, 1.5, 7.4);
  group.add(exitDoorFrame);

  const exitSignGeo = track(new THREE.BoxGeometry(2.4, 0.4, 0.1));
  const exitSign = new THREE.Mesh(exitSignGeo, frontDoorSignMat);
  exitSign.position.set(0, 3.2, 7.25);
  group.add(exitSign);

  // Welcome Doormat
  const matGeo = track(new THREE.BoxGeometry(2.4, 0.03, 1.4));
  const mat = new THREE.Mesh(matGeo, rugBorderMat);
  mat.position.set(0, 0.02, 6.2);
  group.add(mat);

  // Baseboard trim around perimeter
  const baseboardBack = new THREE.Mesh(
    track(new THREE.BoxGeometry(floorWidth - 0.4, 0.25, 0.1)),
    baseboardMat
  );
  baseboardBack.position.set(0, 0.125, -7.25);
  group.add(baseboardBack);

  // --- 3. Living Room Furniture ---
  // A. Comfortable Living Room Sofa
  const sofaGroup = new THREE.Group();
  sofaGroup.position.set(0, 0, -4.4);

  const sofaBaseGeo = track(new THREE.BoxGeometry(4.8, 0.45, 1.8));
  const sofaBase = new THREE.Mesh(sofaBaseGeo, woodFurnitureMat);
  sofaBase.position.y = 0.225;
  sofaBase.castShadow = true;
  sofaGroup.add(sofaBase);

  const sofaBackGeo = track(new THREE.BoxGeometry(4.8, 1.1, 0.45));
  const sofaBack = new THREE.Mesh(sofaBackGeo, sofaFabricMat);
  sofaBack.position.set(0, 0.85, -0.65);
  sofaBack.castShadow = true;
  sofaGroup.add(sofaBack);

  for (const s of [-1, 1]) {
    const armGeo = track(new THREE.BoxGeometry(0.45, 0.85, 1.7));
    const arm = new THREE.Mesh(armGeo, sofaFabricMat);
    arm.position.set(s * 2.2, 0.7, 0);
    arm.castShadow = true;
    sofaGroup.add(arm);
  }

  for (let c = -1; c <= 1; c++) {
    const cushionGeo = track(new THREE.BoxGeometry(1.3, 0.28, 1.25));
    const cushion = new THREE.Mesh(cushionGeo, cushionMat);
    cushion.position.set(c * 1.4, 0.52, 0.1);
    sofaGroup.add(cushion);
  }
  group.add(sofaGroup);

  // B. Coffee Table (Jump Target!)
  const tableGroup = new THREE.Group();
  tableGroup.position.set(0, 0, -2.2);

  const tableTopGeo = track(new THREE.BoxGeometry(3.0, 0.18, 1.6));
  const tableTop = new THREE.Mesh(tableTopGeo, woodFurnitureMat);
  tableTop.position.y = 0.75;
  tableTop.castShadow = true;
  tableTop.receiveShadow = true;
  tableGroup.add(tableTop);

  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const legGeo = track(new THREE.CylinderGeometry(0.06, 0.06, 0.7, 8));
      const leg = new THREE.Mesh(legGeo, metalLegMat);
      leg.position.set(sx * 1.3, 0.35, sz * 0.65);
      tableGroup.add(leg);
    }
  }

  // Coffee cup and magazines on table
  const mugGeo = track(new THREE.CylinderGeometry(0.12, 0.1, 0.22, 10));
  const mug = new THREE.Mesh(mugGeo, rugBorderMat);
  mug.position.set(0.65, 0.95, -0.2);
  tableGroup.add(mug);
  group.add(tableGroup);

  // C. Television Console & Entertainment Center
  const tvConsole = new THREE.Group();
  tvConsole.position.set(0, 0, 1.5);

  const credenzaGeo = track(new THREE.BoxGeometry(4.2, 0.75, 1.2));
  const credenza = new THREE.Mesh(credenzaGeo, woodFurnitureMat);
  credenza.position.y = 0.375;
  credenza.castShadow = true;
  tvConsole.add(credenza);

  const tvScreenGeo = track(new THREE.BoxGeometry(3.4, 1.9, 0.15));
  const tvScreen = new THREE.Mesh(tvScreenGeo, tvScreenMat);
  tvScreen.position.set(0, 1.85, 0);
  tvConsole.add(tvScreen);

  const tvStandGeo = track(new THREE.BoxGeometry(1.2, 0.15, 0.6));
  const tvStand = new THREE.Mesh(tvStandGeo, metalLegMat);
  tvStand.position.set(0, 0.8, 0);
  tvConsole.add(tvStand);
  group.add(tvConsole);

  // --- 4. Tait's Forensics Lab Corner (Left Side) ---
  const labGroup = new THREE.Group();
  labGroup.position.set(-5.2, 0, -3.5);

  // Workbench
  const benchTopGeo = track(new THREE.BoxGeometry(3.4, 0.18, 2.0));
  const benchTop = new THREE.Mesh(benchTopGeo, woodFurnitureMat);
  benchTop.position.y = 1.0;
  benchTop.castShadow = true;
  labGroup.add(benchTop);

  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const legGeo = track(new THREE.BoxGeometry(0.12, 1.0, 0.12));
      const leg = new THREE.Mesh(legGeo, metalLegMat);
      leg.position.set(sx * 1.55, 0.5, sz * 0.85);
      labGroup.add(leg);
    }
  }

  // Microscope
  const scopeGeo = track(new THREE.CylinderGeometry(0.12, 0.16, 0.6, 8));
  const scope = new THREE.Mesh(scopeGeo, metalLegMat);
  scope.position.set(-0.85, 1.35, -0.4);
  labGroup.add(scope);

  // Laptop / Case Monitor
  const laptopGeo = track(new THREE.BoxGeometry(0.8, 0.05, 0.6));
  const laptop = new THREE.Mesh(laptopGeo, metalLegMat);
  laptop.position.set(0.3, 1.05, 0.2);
  labGroup.add(laptop);

  const laptopScreenGeo = track(new THREE.BoxGeometry(0.8, 0.55, 0.04));
  const laptopScreen = new THREE.Mesh(laptopScreenGeo, tvScreenMat);
  laptopScreen.position.set(0.3, 1.35, -0.05);
  laptopScreen.rotation.x = 0.2;
  labGroup.add(laptopScreen);

  // Chemical Flasks (green, blue, cyan - nod to origin chemical bath!)
  for (let i = 0; i < 3; i++) {
    const flaskGeo = track(new THREE.CylinderGeometry(0.08, 0.16, 0.42, 8));
    const flask = new THREE.Mesh(flaskGeo, i % 2 === 0 ? chemicalFlaskMat : deskGlassMat);
    flask.position.set(-0.2 + i * 0.35, 1.25, -0.5);
    labGroup.add(flask);
  }

  // Chalkboard on wall behind lab desk with speed formulas
  const boardGeo = track(new THREE.BoxGeometry(2.8, 1.6, 0.08));
  const board = new THREE.Mesh(boardGeo, baseboardMat);
  board.position.set(0, 2.6, -3.85);
  labGroup.add(board);

  const chalkGeo = track(new THREE.BoxGeometry(2.4, 1.2, 0.02));
  const chalkSurface = new THREE.Mesh(
    chalkGeo,
    track(new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.9 }))
  );
  chalkSurface.position.set(0, 2.6, -3.8);
  labGroup.add(chalkSurface);
  group.add(labGroup);

  // --- 5. Phaseable Hallway Door (Right Side) ---
  const doorGroup = new THREE.Group();
  doorGroup.position.set(4.8, 0, 0.5);

  const phaseWallGeo = track(new THREE.BoxGeometry(0.3, 4.2, 2.6));
  const phaseWall = new THREE.Mesh(phaseWallGeo, wallMat);
  phaseWall.position.set(0, 2.1, -1.8);
  doorGroup.add(phaseWall);

  const phaseDoorFrameGeo = track(new THREE.BoxGeometry(0.35, 3.2, 1.8));
  const phaseDoorFrame = new THREE.Mesh(phaseDoorFrameGeo, woodFurnitureMat);
  phaseDoorFrame.position.set(0, 1.6, 0.5);
  doorGroup.add(phaseDoorFrame);

  // Interactive Phase Door Mesh with glowing Speed Force trim
  const phaseDoorGeo = track(new THREE.BoxGeometry(0.12, 2.8, 1.4));
  const phaseDoor = new THREE.Mesh(phaseDoorGeo, doorWoodMat);
  phaseDoor.position.set(0, 1.5, 0.5);
  phaseDoor.name = 'phaseableDoor';
  doorGroup.add(phaseDoor);

  const phaseGlowLineGeo = track(new THREE.BoxGeometry(0.16, 2.9, 1.48));
  const phaseGlowLine = new THREE.Mesh(phaseGlowLineGeo, doorGlowMat);
  phaseGlowLine.position.set(0, 1.5, 0.5);
  phaseGlowLine.name = 'phaseGlow';
  doorGroup.add(phaseGlowLine);

  group.add(doorGroup);

  // --- 6. Warm Interior Lighting Rig ---
  const livingRoomLight = new THREE.PointLight(0xffedd5, 1.4, 18);
  livingRoomLight.position.set(0, 3.4, -1.8);
  livingRoomLight.castShadow = true;
  group.add(livingRoomLight);

  const deskLamp = new THREE.PointLight(0x67e8f9, 1.1, 10);
  deskLamp.position.set(-5.2, 2.2, -3.5);
  group.add(deskLamp);

  const porchLight = new THREE.PointLight(0xfde047, 1.2, 12);
  porchLight.position.set(0, 3.4, 6.8);
  group.add(porchLight);

  return {
    group,
    update: (elapsed: number, isPhasing: boolean) => {
      // Pulse door glow when near or phasing
      const glow = group.getObjectByName('phaseGlow') as THREE.Mesh | undefined;
      if (glow && (glow.material as THREE.MeshStandardMaterial).emissiveIntensity !== undefined) {
        const mat = glow.material as THREE.MeshStandardMaterial;
        mat.emissiveIntensity = isPhasing
          ? 2.2 + Math.sin(elapsed * 24) * 0.8
          : 0.8 + Math.sin(elapsed * 4) * 0.4;
      }
    },
    dispose: () => {
      disposables.forEach((d) => d.dispose());
    },
  };
}
