import * as THREE from 'three';
import type { PlayerSimState } from './types';

export interface FlashRig {
  root: THREE.Group;
  bodyPivot: THREE.Group;
  torso: THREE.Group;
  head: THREE.Group;
  leftShoulder: THREE.Group;
  leftElbow: THREE.Group;
  rightShoulder: THREE.Group;
  rightElbow: THREE.Group;
  leftHip: THREE.Group;
  leftKnee: THREE.Group;
  rightHip: THREE.Group;
  rightKnee: THREE.Group;
  suitMaterial: THREE.MeshPhysicalMaterial;
  goldMaterial: THREE.MeshPhysicalMaterial;
  emblemBoltMat: THREE.MeshStandardMaterial;
  auraRing: THREE.Mesh;
  contactShadow: THREE.Mesh;
  dispose: () => void;
}

function createLightningBoltGeometry(scale = 1, depth = 0.04): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(0.14 * scale, 0.44 * scale);
  shape.lineTo(-0.18 * scale, 0.06 * scale);
  shape.lineTo(-0.02 * scale, 0.04 * scale);
  shape.lineTo(-0.16 * scale, -0.44 * scale);
  shape.lineTo(0.2 * scale, -0.04 * scale);
  shape.lineTo(0.03 * scale, -0.02 * scale);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness: 0.008 * scale,
    bevelSize: 0.008 * scale,
    bevelSegments: 2,
  });
  geo.center();
  return geo;
}

function createEarWingGeometry(): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(0, -0.05);
  shape.lineTo(0.04, 0.04);
  shape.lineTo(0.24, 0.16);
  shape.lineTo(0.11, 0.02);
  shape.lineTo(0.2, -0.03);
  shape.lineTo(0.03, -0.09);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.018,
    bevelEnabled: true,
    bevelThickness: 0.005,
    bevelSize: 0.005,
    bevelSegments: 2,
  });
  return geo;
}

export function buildFlashModel(
  chestEmblemTex: THREE.Texture,
  contactShadowTex: THREE.Texture
): FlashRig {
  const disposables: { dispose: () => void }[] = [];
  const track = <T extends { dispose: () => void }>(item: T): T => {
    disposables.push(item);
    return item;
  };

  // Materials matching the 8-angle turnaround sheet:
  // Crimson suit with subtle satin/clearcoat athletic fabric sheen
  const suitMaterial = track(
    new THREE.MeshPhysicalMaterial({
      color: 0xc81e1e,
      roughness: 0.42,
      metalness: 0.08,
      clearcoat: 0.3,
      clearcoatRoughness: 0.35,
      sheen: 0.4,
      sheenColor: new THREE.Color(0xff6b6b),
    })
  );

  // Deeper crimson anatomical panel accents (shoulders, ribs, quads)
  const crimsonAccentMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x8f1111,
      roughness: 0.58,
      metalness: 0.12,
    })
  );

  // Metallic gold lightning trim, belt, cuffs, ear wings, and winged boots
  const goldMaterial = track(
    new THREE.MeshPhysicalMaterial({
      color: 0xf6c331,
      roughness: 0.2,
      metalness: 0.88,
      clearcoat: 0.65,
      clearcoatRoughness: 0.15,
      emissive: 0x4a2c00,
      emissiveIntensity: 0.2,
    })
  );

  const emblemBoltMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xfacc15,
      roughness: 0.18,
      metalness: 0.85,
      emissive: 0xf59e0b,
      emissiveIntensity: 0.55,
    })
  );

  const skinMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xe2ad8c,
      roughness: 0.68,
      metalness: 0.02,
    })
  );

  const whiteDiskMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: chestEmblemTex,
      roughness: 0.3,
      metalness: 0.05,
      emissive: 0xffffff,
      emissiveIntensity: 0.1,
    })
  );

  const eyeGlowMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      emissive: 0xe0f2fe,
      emissiveIntensity: 0.9,
      roughness: 0.1,
    })
  );

  const root = new THREE.Group();

  // Contact shadow disc grounded at y = 0.015
  const shadowGeo = track(new THREE.CircleGeometry(0.88, 24));
  const shadowMat = track(
    new THREE.MeshBasicMaterial({
      map: contactShadowTex,
      transparent: true,
      opacity: 0.48,
      depthWrite: false,
    })
  );
  const contactShadow = new THREE.Mesh(shadowGeo, shadowMat);
  contactShadow.rotation.x = -Math.PI / 2;
  contactShadow.position.y = 0.015;
  root.add(contactShadow);

  // Speed Force ground aura ring (hidden on idle/normal, visible during active Phase)
  const auraGeo = track(new THREE.RingGeometry(0.72, 0.82, 32));
  const auraMat = track(
    new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      depthWrite: false,
    })
  );
  const auraRing = new THREE.Mesh(auraGeo, auraMat);
  auraRing.rotation.x = -Math.PI / 2;
  auraRing.position.y = 0.025;
  auraRing.visible = false;
  root.add(auraRing);

  // Body Pivot centered at pelvis height (~0.98m above ground)
  const bodyPivot = new THREE.Group();
  bodyPivot.position.y = 0.98;
  root.add(bodyPivot);

  // Pelvis / Hips
  const pelvisGeo = track(new THREE.CylinderGeometry(0.21, 0.19, 0.24, 16));
  const pelvisMesh = new THREE.Mesh(pelvisGeo, suitMaterial);
  pelvisMesh.scale.set(1.18, 1, 0.82);
  pelvisMesh.castShadow = true;
  bodyPivot.add(pelvisMesh);

  // Torso Group (rotates slightly for lean & twist)
  const torso = new THREE.Group();
  torso.position.y = 0.1;
  bodyPivot.add(torso);

  // Sculpted Abdomen + Ribcage + Chest
  const abdomenGeo = track(new THREE.CylinderGeometry(0.24, 0.2, 0.28, 16));
  const abdomenMesh = new THREE.Mesh(abdomenGeo, crimsonAccentMat);
  abdomenMesh.position.y = 0.12;
  abdomenMesh.scale.set(1.15, 1, 0.78);
  abdomenMesh.castShadow = true;
  torso.add(abdomenMesh);

  const chestGeo = track(new THREE.CylinderGeometry(0.295, 0.235, 0.36, 18));
  const chestMesh = new THREE.Mesh(chestGeo, suitMaterial);
  chestMesh.position.y = 0.4;
  chestMesh.scale.set(1.22, 1, 0.82);
  chestMesh.castShadow = true;
  torso.add(chestMesh);

  // Sculpted Pectoral Plates
  const pecGeo = track(new THREE.SphereGeometry(0.145, 14, 12));
  for (const side of [-1, 1]) {
    const pec = new THREE.Mesh(pecGeo, suitMaterial);
    pec.position.set(side * 0.125, 0.44, 0.13);
    pec.scale.set(1.1, 0.85, 0.65);
    pec.castShadow = true;
    torso.add(pec);
  }

  // Sculpted Back Lats / Spine definition (for 135°, 180°, 225° turnaround fidelity)
  const latGeo = track(new THREE.SphereGeometry(0.15, 14, 12));
  for (const side of [-1, 1]) {
    const lat = new THREE.Mesh(latGeo, crimsonAccentMat);
    lat.position.set(side * 0.12, 0.42, -0.11);
    lat.scale.set(1.05, 1.1, 0.65);
    torso.add(lat);
  }

  // Chest White Disk + 3D Extruded Gold Lightning Emblem (facing -Z in game forward OR +Z? Wait: Flash faces -Z when running!)
  // Let's orient Flash model so his FRONT faces -Z (into the screen / down the highway), OR build him facing +Z and rotate bodyPivot?
  // Wait: In Three.js right-handed coordinates, camera behind player at +Z looks toward -Z!
  // Wait: If Flash runs toward -Z, his BACK faces +Z (the camera) during gameplay, and on the Title screen we orbit the camera around him to show his FRONT (-Z or rotate root.rotation.y = Math.PI on title!).
  // Let's build Flash facing +Z locally (standard Three.js character front = +Z) so front features are at +Z, and during gameplay we set root.rotation.y = Math.PI (so he faces -Z away from the chase camera), while on Title screen root.rotation.y = 0 (facing camera at +Z) + subtle turntable orbit! That makes Title showcase look awesome AND matches standard Three.js conventions!

  // Chest Emblem at +Z (flush against sculpted chest)
  const diskGeo = track(new THREE.CylinderGeometry(0.14, 0.14, 0.018, 24));
  const diskMesh = new THREE.Mesh(diskGeo, whiteDiskMat);
  diskMesh.rotation.x = Math.PI / 2 - 0.06;
  diskMesh.position.set(0, 0.44, 0.215);
  torso.add(diskMesh);

  const boltGeo = track(createLightningBoltGeometry(0.31, 0.024));
  const boltMesh = new THREE.Mesh(boltGeo, emblemBoltMat);
  boltMesh.position.set(0, 0.44, 0.228);
  boltMesh.rotation.x = -0.06;
  torso.add(boltMesh);

  // V-Dipped Gold Lightning Belt wrapping front & back (matching turnaround!)
  const beltPoints = [
    new THREE.Vector3(0, 0.03, 0.195),     // front V dip
    new THREE.Vector3(0.15, 0.085, 0.165), // front right chevron
    new THREE.Vector3(0.245, 0.07, 0.02),  // right hip
    new THREE.Vector3(0.16, 0.09, -0.155), // back right
    new THREE.Vector3(0, 0.04, -0.185),    // back V dip
    new THREE.Vector3(-0.16, 0.09, -0.155),
    new THREE.Vector3(-0.245, 0.07, 0.02),
    new THREE.Vector3(-0.15, 0.085, 0.165),
  ];
  const beltCurve = new THREE.CatmullRomCurve3(beltPoints, true, 'catmullrom', 0.2);
  const beltGeo = track(new THREE.TubeGeometry(beltCurve, 40, 0.026, 8, true));
  const beltMesh = new THREE.Mesh(beltGeo, goldMaterial);
  torso.add(beltMesh);

  // Neck + Cowl Head Group
  const neckGeo = track(new THREE.CylinderGeometry(0.085, 0.1, 0.14, 12));
  const neckMesh = new THREE.Mesh(neckGeo, suitMaterial);
  neckMesh.position.y = 0.62;
  torso.add(neckMesh);

  const head = new THREE.Group();
  head.position.set(0, 0.74, 0.01);
  torso.add(head);

  // Cowl Cranium
  const craniumGeo = track(new THREE.SphereGeometry(0.142, 18, 16));
  const craniumMesh = new THREE.Mesh(craniumGeo, suitMaterial);
  craniumMesh.scale.set(0.9, 1.08, 1.02);
  craniumMesh.castShadow = true;
  head.add(craniumMesh);

  // Cowl Cheek Guards + Brow Ridge framing the open jaw
  const browGeo = track(new THREE.BoxGeometry(0.16, 0.028, 0.05));
  const browMesh = new THREE.Mesh(browGeo, suitMaterial);
  browMesh.position.set(0, 0.045, 0.122);
  head.add(browMesh);

  const cheekGeo = track(new THREE.BoxGeometry(0.036, 0.11, 0.09));
  for (const side of [-1, 1]) {
    const cheek = new THREE.Mesh(cheekGeo, suitMaterial);
    cheek.position.set(side * 0.082, -0.055, 0.05);
    cheek.rotation.y = side * 0.24;
    head.add(cheek);
  }

  // Open Jaw / Chin (exposed lower face matching turnaround!)
  const jawGeo = track(new THREE.CylinderGeometry(0.082, 0.062, 0.11, 12));
  const jawMesh = new THREE.Mesh(jawGeo, skinMat);
  jawMesh.position.set(0, -0.072, 0.048);
  jawMesh.scale.set(0.96, 1, 0.92);
  head.add(jawMesh);

  // Cowl Chin Strap / Nose Bridge
  const noseBridgeGeo = track(new THREE.BoxGeometry(0.032, 0.072, 0.048));
  const noseBridge = new THREE.Mesh(noseBridgeGeo, suitMaterial);
  noseBridge.position.set(0, -0.002, 0.13);
  head.add(noseBridge);

  // Glowing Eyes
  const eyeGeo = track(new THREE.BoxGeometry(0.038, 0.015, 0.02));
  for (const side of [-1, 1]) {
    const eye = new THREE.Mesh(eyeGeo, eyeGlowMat);
    eye.position.set(side * 0.046, 0.016, 0.132);
    eye.rotation.z = side * -0.16;
    head.add(eye);
  }

  // Golden Ear Lightning Wings (Left & Right)
  const earWingGeo = track(createEarWingGeometry());
  const earCapGeo = track(new THREE.CylinderGeometry(0.038, 0.038, 0.025, 12));
  for (const side of [-1, 1]) {
    const earCap = new THREE.Mesh(earCapGeo, goldMaterial);
    earCap.rotation.z = Math.PI / 2;
    earCap.position.set(side * 0.13, 0.01, 0);
    head.add(earCap);

    const wing = new THREE.Mesh(earWingGeo, goldMaterial);
    wing.position.set(side * 0.128, 0.01, -0.02);
    wing.rotation.y = side > 0 ? -Math.PI / 2 + 0.18 : Math.PI / 2 - 0.18;
    if (side < 0) wing.scale.x = -1;
    head.add(wing);
  }

  // Arms (Integrated Deltoid + Upper Arm + Forearm + Gold Lightning Cuff + Fist)
  const deltoidGeo = track(new THREE.SphereGeometry(0.102, 14, 12));
  const upperArmGeo = track(new THREE.CylinderGeometry(0.082, 0.07, 0.28, 12));
  const forearmGeo = track(new THREE.CylinderGeometry(0.072, 0.055, 0.27, 12));
  const cuffGeo = track(new THREE.TorusGeometry(0.066, 0.016, 8, 16));
  const fistGeo = track(new THREE.SphereGeometry(0.064, 12, 10));

  const buildArm = (side: -1 | 1) => {
    const shoulder = new THREE.Group();
    shoulder.position.set(side * 0.315, 0.51, 0);
    torso.add(shoulder);

    const deltoid = new THREE.Mesh(deltoidGeo, suitMaterial);
    deltoid.scale.set(0.92, 0.96, 0.9);
    deltoid.castShadow = true;
    shoulder.add(deltoid);

    const upperArm = new THREE.Mesh(upperArmGeo, suitMaterial);
    upperArm.position.y = -0.15;
    upperArm.castShadow = true;
    shoulder.add(upperArm);

    const elbow = new THREE.Group();
    elbow.position.y = -0.29;
    shoulder.add(elbow);

    const forearm = new THREE.Mesh(forearmGeo, suitMaterial);
    forearm.position.y = -0.13;
    forearm.castShadow = true;
    elbow.add(forearm);

    // Golden Lightning Forearm Band
    const cuff = new THREE.Mesh(cuffGeo, goldMaterial);
    cuff.rotation.x = Math.PI / 2 + 0.22;
    cuff.position.y = -0.17;
    elbow.add(cuff);

    const cuff2 = new THREE.Mesh(cuffGeo, goldMaterial);
    cuff2.rotation.x = Math.PI / 2 - 0.18;
    cuff2.position.y = -0.14;
    cuff2.scale.setScalar(1.03);
    elbow.add(cuff2);

    const fist = new THREE.Mesh(fistGeo, suitMaterial);
    fist.position.y = -0.29;
    fist.scale.set(0.88, 1.15, 0.95);
    fist.castShadow = true;
    elbow.add(fist);

    return { shoulder, elbow };
  };

  const leftArm = buildArm(-1);
  const rightArm = buildArm(1);

  // Legs (Sculpted Quad + Knee + Gold Winged Boot + Foot)
  const thighGeo = track(new THREE.CylinderGeometry(0.118, 0.088, 0.44, 14));
  const bootShaftGeo = track(new THREE.CylinderGeometry(0.086, 0.068, 0.42, 14));
  const bootRimGeo = track(new THREE.TorusGeometry(0.086, 0.014, 8, 18));
  const footGeo = track(new THREE.BoxGeometry(0.125, 0.095, 0.25));
  const bootWingGeo = track(createEarWingGeometry());

  const buildLeg = (side: -1 | 1) => {
    const hip = new THREE.Group();
    hip.position.set(side * 0.145, -0.05, 0);
    bodyPivot.add(hip);

    const thigh = new THREE.Mesh(thighGeo, suitMaterial);
    thigh.position.y = -0.22;
    thigh.scale.set(1.02, 1, 1.08);
    thigh.castShadow = true;
    hip.add(thigh);

    const knee = new THREE.Group();
    knee.position.y = -0.45;
    hip.add(knee);

    // Tall Golden Boot
    const bootShaft = new THREE.Mesh(bootShaftGeo, goldMaterial);
    bootShaft.position.y = -0.21;
    bootShaft.castShadow = true;
    knee.add(bootShaft);

    const bootRim = new THREE.Mesh(bootRimGeo, goldMaterial);
    bootRim.rotation.x = Math.PI / 2 - 0.18;
    bootRim.position.y = -0.02;
    knee.add(bootRim);

    // Outer Gold Lightning Wing Fin on each boot (matching turnaround!)
    const bootWing = new THREE.Mesh(bootWingGeo, goldMaterial);
    bootWing.scale.set(0.95, 0.95, 0.95);
    bootWing.position.set(side * 0.082, -0.06, -0.02);
    bootWing.rotation.y = side > 0 ? -Math.PI / 2 + 0.1 : Math.PI / 2 - 0.1;
    if (side < 0) bootWing.scale.x = -0.95;
    knee.add(bootWing);

    const foot = new THREE.Mesh(footGeo, goldMaterial);
    foot.position.set(0, -0.43, 0.055);
    foot.castShadow = true;
    knee.add(foot);

    return { hip, knee };
  };

  const leftLeg = buildLeg(-1);
  const rightLeg = buildLeg(1);

  // Start in hero ready stance facing camera on title screen
  root.rotation.y = 0;

  return {
    root,
    bodyPivot,
    torso,
    head,
    leftShoulder: leftArm.shoulder,
    leftElbow: leftArm.elbow,
    rightShoulder: rightArm.shoulder,
    rightElbow: rightArm.elbow,
    leftHip: leftLeg.hip,
    leftKnee: leftLeg.knee,
    rightHip: rightLeg.hip,
    rightKnee: rightLeg.knee,
    suitMaterial,
    goldMaterial,
    emblemBoltMat,
    auraRing,
    contactShadow,
    dispose: () => {
      disposables.forEach((d) => d.dispose());
    },
  };
}

export function animateFlashRig(
  rig: FlashRig,
  player: PlayerSimState,
  isTitle: boolean,
  elapsed: number,
  dt: number
): void {
  if (isTitle) {
    // Heroic breathing & ready stance matching the turnaround showcase
    rig.root.position.set(0, 0, 0);
    rig.root.rotation.y = 0;
    rig.bodyPivot.position.y = 0.98 + Math.sin(elapsed * 2.2) * 0.015;
    rig.bodyPivot.rotation.set(0.04, 0, 0);
    rig.bodyPivot.scale.set(1, 1, 1);

    rig.torso.rotation.set(0.03, Math.sin(elapsed * 1.1) * 0.04, 0);
    rig.head.rotation.set(-0.03, Math.sin(elapsed * 0.9) * 0.06, 0);

    rig.leftShoulder.rotation.set(0.08, 0, -0.14);
    rig.leftElbow.rotation.set(-0.28, 0, 0);
    rig.rightShoulder.rotation.set(0.08, 0, 0.14);
    rig.rightElbow.rotation.set(-0.28, 0, 0);

    rig.leftHip.rotation.set(-0.04, 0, -0.05);
    rig.leftKnee.rotation.set(0.06, 0, 0);
    rig.rightHip.rotation.set(0.04, 0, 0.05);
    rig.rightKnee.rotation.set(0.06, 0, 0);

    rig.suitMaterial.transparent = false;
    rig.suitMaterial.opacity = 1;
    rig.suitMaterial.emissive.setHex(0x000000);
    rig.auraRing.visible = false;
    rig.contactShadow.scale.setScalar(1);
    return;
  }

  // Gameplay positioning: Flash runs toward -Z, so rotate local +Z front by PI + steering yaw
  rig.root.position.set(player.x, player.y, player.z);
  rig.root.rotation.y = Math.PI + player.facingYaw;

  // Squash & stretch on bodyPivot
  rig.bodyPivot.scale.set(player.squashX, player.squashY, player.squashX);

  // Contact shadow shrinks & softens with altitude
  const shadowScale = Math.max(0.35, 1 - player.y * 0.12);
  rig.contactShadow.position.y = -player.y + 0.015;
  rig.contactShadow.scale.setScalar(shadowScale);
  (rig.contactShadow.material as THREE.MeshBasicMaterial).opacity = 0.52 * shadowScale;

  // Ground aura ring (only active when Speed Force Phasing!)
  rig.auraRing.position.y = -player.y + 0.025;
  const auraMat = rig.auraRing.material as THREE.MeshBasicMaterial;
  if (player.phasing) {
    rig.auraRing.visible = true;
    auraMat.color.setHex(0x38bdf8);
    auraMat.opacity = 0.6;
    rig.auraRing.scale.setScalar(1.25 + Math.sin(elapsed * 18) * 0.1);
  } else {
    rig.auraRing.visible = false;
  }

  // Phase / Invuln suit shimmer
  if (player.phasing) {
    rig.suitMaterial.transparent = true;
    rig.suitMaterial.opacity = 0.58;
    rig.suitMaterial.emissive.setHex(0x0ea5e9);
    rig.suitMaterial.emissiveIntensity = 0.55;
  } else if (player.invulnTimer > 0) {
    const blink = Math.sin(elapsed * 32) > 0;
    rig.suitMaterial.transparent = true;
    rig.suitMaterial.opacity = blink ? 0.45 : 0.95;
    rig.suitMaterial.emissive.setHex(0xef4444);
    rig.suitMaterial.emissiveIntensity = blink ? 0.5 : 0.1;
  } else {
    rig.suitMaterial.transparent = false;
    rig.suitMaterial.opacity = 1;
    rig.suitMaterial.emissive.setHex(0x000000);
    rig.suitMaterial.emissiveIntensity = 0;
  }

  // Sprint kinematics synced to distance traveled (stridePhase)
  const forwardSpeed = Math.abs(player.vz);
  const speedNorm = Math.min(1.2, forwardSpeed / 30);
  const leanAngle = 0.25 + speedNorm * 0.24;
  const bankAngle = -player.vx * 0.022;

  if (player.grounded) {
    const s = player.stridePhase;
    const strideSin = Math.sin(s);
    const strideCos = Math.cos(s);

    rig.bodyPivot.position.y = 0.94 + Math.abs(strideCos) * 0.08 * speedNorm;
    rig.bodyPivot.rotation.set(leanAngle, 0, bankAngle);
    rig.torso.rotation.set(0.08, strideSin * 0.16, 0);
    rig.head.rotation.set(-leanAngle * 0.72, -strideSin * 0.1, 0);

    // Legs driving forward & kicking back
    rig.leftHip.rotation.x = strideSin * 0.95 * speedNorm;
    rig.leftKnee.rotation.x = Math.max(0.08, -strideCos * 1.15 * speedNorm + 0.35);
    rig.rightHip.rotation.x = -strideSin * 0.95 * speedNorm;
    rig.rightKnee.rotation.x = Math.max(0.08, strideCos * 1.15 * speedNorm + 0.35);

    // Opposing energetic Speedster arm pump
    rig.leftShoulder.rotation.set(-strideSin * 0.9 * speedNorm, 0, -0.18);
    rig.leftElbow.rotation.set(-1.35 + strideCos * 0.25, 0, 0);
    rig.rightShoulder.rotation.set(strideSin * 0.9 * speedNorm, 0, 0.18);
    rig.rightElbow.rotation.set(-1.35 - strideCos * 0.25, 0, 0);
  } else {
    // Dynamic airborne superhero leap pose
    const targetLean = 0.35 - player.vy * 0.015;
    rig.bodyPivot.position.y = 0.98;
    rig.bodyPivot.rotation.x += (targetLean - rig.bodyPivot.rotation.x) * (1 - Math.exp(-10 * dt));
    rig.bodyPivot.rotation.z = bankAngle;
    rig.torso.rotation.set(0.1, 0.12, 0);
    rig.head.rotation.set(-0.22, -0.08, 0);

    rig.leftHip.rotation.x = -0.65;
    rig.leftKnee.rotation.x = 1.1;
    rig.rightHip.rotation.x = 0.45;
    rig.rightKnee.rotation.x = 0.45;

    rig.leftShoulder.rotation.set(0.7, 0, -0.35);
    rig.leftElbow.rotation.set(-1.1, 0, 0);
    rig.rightShoulder.rotation.set(-0.85, 0, 0.35);
    rig.rightElbow.rotation.set(-1.2, 0, 0);
  }
}
