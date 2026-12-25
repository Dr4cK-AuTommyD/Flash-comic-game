import * as THREE from 'three';

export interface ProceduralTextureSet {
  roadAlbedo: THREE.CanvasTexture;
  roadBump: THREE.CanvasTexture;
  facadeAlbedo: THREE.CanvasTexture;
  facadeRoughness: THREE.CanvasTexture;
  contactShadow: THREE.CanvasTexture;
  chestEmblem: THREE.CanvasTexture;
  dispose: () => void;
}

export function createProceduralTextures(maxAnisotropy: number): ProceduralTextureSet {
  // 1. Highway Road Albedo
  const roadCanvas = document.createElement('canvas');
  roadCanvas.width = 512;
  roadCanvas.height = 512;
  const rCtx = roadCanvas.getContext('2d')!;
  rCtx.fillStyle = '#2a2f3d';
  rCtx.fillRect(0, 0, 512, 512);

  // Subtle asphalt aggregate speckles
  for (let i = 0; i < 4500; i++) {
    const x = (Math.sin(i * 17.3) * 0.5 + 0.5) * 512;
    const y = (Math.cos(i * 31.7) * 0.5 + 0.5) * 512;
    const v = 32 + (i % 24);
    rCtx.fillStyle = `rgb(${v},${v + 2},${v + 6})`;
    rCtx.fillRect(x, y, 2, 2);
  }

  // Outer highway shoulder stripes
  rCtx.fillStyle = '#e2e8f0';
  rCtx.fillRect(20, 0, 8, 512);
  rCtx.fillRect(484, 0, 8, 512);

  // 4 dashed lane dividers
  rCtx.fillStyle = '#f59e0b';
  for (const laneX of [136, 256, 376]) {
    for (let y = 16; y < 512; y += 128) {
      rCtx.fillRect(laneX - 4, y, 8, 68);
    }
  }

  const roadAlbedo = new THREE.CanvasTexture(roadCanvas);
  roadAlbedo.colorSpace = THREE.SRGBColorSpace;
  roadAlbedo.wrapS = THREE.RepeatWrapping;
  roadAlbedo.wrapT = THREE.RepeatWrapping;
  roadAlbedo.repeat.set(1, 14);
  roadAlbedo.anisotropy = maxAnisotropy;

  // 2. Road Bump Map (linear space)
  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = 256;
  bumpCanvas.height = 256;
  const bCtx = bumpCanvas.getContext('2d')!;
  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 3500; i++) {
    const x = (Math.sin(i * 23.1) * 0.5 + 0.5) * 256;
    const y = (Math.cos(i * 41.9) * 0.5 + 0.5) * 256;
    const shade = 95 + (i % 70);
    bCtx.fillStyle = `rgb(${shade},${shade},${shade})`;
    bCtx.fillRect(x, y, 2, 2);
  }
  const roadBump = new THREE.CanvasTexture(bumpCanvas);
  roadBump.wrapS = THREE.RepeatWrapping;
  roadBump.wrapT = THREE.RepeatWrapping;
  roadBump.repeat.set(2, 24);
  roadBump.anisotropy = maxAnisotropy;

  // 3. Skyscraper Facade Grid Albedo + Roughness
  const facCanvas = document.createElement('canvas');
  facCanvas.width = 256;
  facCanvas.height = 512;
  const fCtx = facCanvas.getContext('2d')!;
  fCtx.fillStyle = '#1e2433';
  fCtx.fillRect(0, 0, 256, 512);

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = 256;
  roughCanvas.height = 512;
  const rgCtx = roughCanvas.getContext('2d')!;
  rgCtx.fillStyle = '#d4d4d4';
  rgCtx.fillRect(0, 0, 256, 512);

  for (let row = 0; row < 16; row++) {
    for (let col = 0; col < 8; col++) {
      const lit = ((row * 7 + col * 13) % 11) > 4;
      const x = col * 32 + 5;
      const y = row * 32 + 6;
      fCtx.fillStyle = lit ? '#ffd98a' : '#2c3952';
      fCtx.fillRect(x, y, 22, 20);
      rgCtx.fillStyle = '#282828'; // glossy glass panes vs matte mullions
      rgCtx.fillRect(x, y, 22, 20);
    }
  }

  const facadeAlbedo = new THREE.CanvasTexture(facCanvas);
  facadeAlbedo.colorSpace = THREE.SRGBColorSpace;
  facadeAlbedo.wrapS = THREE.RepeatWrapping;
  facadeAlbedo.wrapT = THREE.RepeatWrapping;
  facadeAlbedo.anisotropy = maxAnisotropy;

  const facadeRoughness = new THREE.CanvasTexture(roughCanvas);
  facadeRoughness.wrapS = THREE.RepeatWrapping;
  facadeRoughness.wrapT = THREE.RepeatWrapping;
  facadeRoughness.anisotropy = maxAnisotropy;

  // 4. Radial Contact Shadow Disc
  const shCanvas = document.createElement('canvas');
  shCanvas.width = 128;
  shCanvas.height = 128;
  const sCtx = shCanvas.getContext('2d')!;
  const grad = sCtx.createRadialGradient(64, 64, 6, 64, 64, 62);
  grad.addColorStop(0, 'rgba(0, 0, 0, 0.72)');
  grad.addColorStop(0.55, 'rgba(0, 0, 0, 0.32)');
  grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  sCtx.fillStyle = grad;
  sCtx.fillRect(0, 0, 128, 128);
  const contactShadow = new THREE.CanvasTexture(shCanvas);

  // 5. Flash Chest Emblem Texture (white disk + gold border + crisp lightning)
  const emCanvas = document.createElement('canvas');
  emCanvas.width = 256;
  emCanvas.height = 256;
  const eCtx = emCanvas.getContext('2d')!;
  eCtx.clearRect(0, 0, 256, 256);
  eCtx.beginPath();
  eCtx.arc(128, 128, 114, 0, Math.PI * 2);
  eCtx.fillStyle = '#f8fafc';
  eCtx.fill();
  eCtx.lineWidth = 12;
  eCtx.strokeStyle = '#f59e0b';
  eCtx.stroke();

  const chestEmblem = new THREE.CanvasTexture(emCanvas);
  chestEmblem.colorSpace = THREE.SRGBColorSpace;
  chestEmblem.anisotropy = maxAnisotropy;

  return {
    roadAlbedo,
    roadBump,
    facadeAlbedo,
    facadeRoughness,
    contactShadow,
    chestEmblem,
    dispose: () => {
      roadAlbedo.dispose();
      roadBump.dispose();
      facadeAlbedo.dispose();
      facadeRoughness.dispose();
      contactShadow.dispose();
      chestEmblem.dispose();
    },
  };
}
