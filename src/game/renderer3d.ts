import * as THREE from 'three';
import { GARDEN_LAMPS, GARDEN_PLANTS, getTableSeatOffsets, MAIN_ZONES, UPSTAIRS_ZONES, WORLD_H, WORLD_W } from './floorLayout';
import { buildFoodModel3D } from './foodModels3d';
import { CafeSimulation } from './simulation';
import { FloorId, HairStyle, MenuCategory, TableState } from './types';

const S = 0.04; // World scale: 1040x740 -> 41.6 x 29.6 Three.js units

function to3D(x: number, y: number): { wx: number; wz: number } {
  return {
    wx: (x - WORLD_W / 2) * S,
    wz: (y - WORLD_H / 2) * S,
  };
}

function getNightFactor(timeMinutes: number): number {
  const h = timeMinutes / 60;
  if (h <= 16.8) return 0;
  if (h >= 19.2) return 1;
  return (h - 16.8) / 2.4;
}

interface CharRig {
  group: THREE.Group;
  body: THREE.Mesh;
  head: THREE.Mesh;
  hair: THREE.Group;
  leftArm: THREE.Mesh;
  rightArm: THREE.Mesh;
  leftFoot: THREE.Mesh;
  rightFoot: THREE.Mesh;
  hat?: THREE.Group;
  crown?: THREE.Mesh;
  trayGroup: THREE.Group;
  traySignature: string;
  wasteMesh: THREE.Mesh;
  ring?: THREE.Mesh;
  lastX: number;
  lastZ: number;
  angle: number;
}

interface TableRig {
  group: THREE.Group;
  topMesh: THREE.Mesh;
  topMat: THREE.MeshStandardMaterial;
  lampMesh: THREE.Mesh;
  lampMat: THREE.MeshStandardMaterial;
  foodGroup: THREE.Group;
  foodSignature: string;
  dirtyGroup: THREE.Group;
}

function makeCheckerTexture(c1: string, c2: string, repeatX: number, repeatY: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = c1;
  ctx.fillRect(0, 0, 64, 64);
  ctx.fillStyle = c2;
  ctx.fillRect(0, 0, 32, 32);
  ctx.fillRect(32, 32, 32, 32);
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  return tex;
}

function createCharRig(
  shirtHex: string,
  hairHex: string,
  skinHex: string,
  options?: {
    isChef?: boolean;
    isOwner?: boolean;
    isVIP?: boolean;
    isWatchman?: boolean;
    apronColor?: string;
    hairStyle?: HairStyle;
  }
): CharRig {
  const group = new THREE.Group();

  // Soft ground shadow disc
  const shadow = new THREE.Mesh(
    new THREE.CircleGeometry(0.58, 20),
    new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.24 })
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.03;
  group.add(shadow);

  let ring: THREE.Mesh | undefined;
  if (options?.isOwner) {
    ring = new THREE.Mesh(
      new THREE.RingGeometry(0.66, 0.88, 32),
      new THREE.MeshBasicMaterial({ color: 0xfbbf24, side: THREE.DoubleSide, transparent: true, opacity: 0.94 })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.05;
    group.add(ring);
  }

  // Owner Nikitha: Black cropped sleeveless tank top + high-waisted blue bootcut jeans + butterfly cut hair (NO glasses, NO bag!)
  const isOwner = Boolean(options?.isOwner);
  const shoeMat = new THREE.MeshStandardMaterial({
    color: isOwner ? 0xcbd5e1 : 0x1e293b, // chic silver heels/sandals for Nikitha
    metalness: isOwner ? 0.55 : 0.1,
    roughness: isOwner ? 0.25 : 0.4,
  });
  const footGeo = new THREE.CapsuleGeometry(0.095, 0.12, 4, 8);
  const leftFoot = new THREE.Mesh(footGeo, shoeMat);
  leftFoot.rotation.x = Math.PI / 2;
  leftFoot.position.set(-0.18, 0.08, 0.06);
  leftFoot.castShadow = true;
  group.add(leftFoot);

  const rightFoot = new THREE.Mesh(footGeo, shoeMat);
  rightFoot.rotation.x = Math.PI / 2;
  rightFoot.position.set(0.18, 0.08, 0.06);
  rightFoot.castShadow = true;
  group.add(rightFoot);

  let body: THREE.Mesh;
  const handMat = new THREE.MeshStandardMaterial({ color: skinHex, roughness: 0.52 });

  if (isOwner) {
    // High-waisted medium-wash blue BOOTCUT JEANS (two flared legs!)
    const denimMat = new THREE.MeshStandardMaterial({ color: 0x3b689c, roughness: 0.72, metalness: 0.04 });
    const leftLeg = new THREE.Mesh(new THREE.CylinderGeometry(0.145, 0.21, 0.5, 14), denimMat);
    leftLeg.position.set(-0.16, 0.29, 0);
    leftLeg.castShadow = true;
    const rightLeg = new THREE.Mesh(new THREE.CylinderGeometry(0.145, 0.21, 0.5, 14), denimMat);
    rightLeg.position.set(0.16, 0.29, 0);
    rightLeg.castShadow = true;
    group.add(leftLeg, rightLeg);

    // High-waisted hip / waistband with silver button!
    const hips = new THREE.Mesh(new THREE.CylinderGeometry(0.27, 0.31, 0.2, 16), denimMat);
    hips.position.y = 0.54;
    hips.castShadow = true;
    group.add(hips);
    const btn = new THREE.Mesh(
      new THREE.SphereGeometry(0.032, 8, 8),
      new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.85, roughness: 0.2 })
    );
    btn.position.set(0, 0.58, 0.27);
    group.add(btn);

    // Subtle bare midriff strip between high-waist jeans and cropped tank top
    const waist = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.26, 0.09, 16), handMat);
    waist.position.y = 0.67;
    group.add(waist);

    // Fitted BLACK sleeveless high-neck cropped tank top!
    body = new THREE.Mesh(
      new THREE.CylinderGeometry(0.26, 0.25, 0.34, 18),
      new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.55, metalness: 0.05 })
    );
    body.position.y = 0.86;
    body.castShadow = true;
    group.add(body);

    // Delicate silver chain & pendant necklace (matching reference photo!)
    const chain = new THREE.Mesh(
      new THREE.TorusGeometry(0.19, 0.015, 6, 18, Math.PI),
      new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.9, roughness: 0.15 })
    );
    chain.position.set(0, 0.93, 0.15);
    chain.rotation.x = 0.6;
    group.add(chain);
    const pendant = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.038, 0),
      new THREE.MeshStandardMaterial({ color: 0xf8fafc, metalness: 0.85, roughness: 0.12 })
    );
    pendant.position.set(0, 0.82, 0.265);
    group.add(pendant);
  } else {
    body = new THREE.Mesh(
      new THREE.CylinderGeometry(0.32, 0.41, 0.78, 18),
      new THREE.MeshStandardMaterial({ color: shirtHex, roughness: 0.34, metalness: 0.06 })
    );
    body.position.y = 0.56;
    body.castShadow = true;
    group.add(body);

    const collar = new THREE.Mesh(
      new THREE.TorusGeometry(0.22, 0.045, 8, 18),
      new THREE.MeshStandardMaterial({
        color: options?.isChef ? 0xffffff : 0xf1f5f9,
        roughness: 0.3,
      })
    );
    collar.rotation.x = Math.PI / 2;
    collar.position.y = 0.94;
    group.add(collar);

    if (options?.apronColor || options?.isChef) {
      const apronMat = new THREE.MeshStandardMaterial({
        color: options?.apronColor ?? 0xffffff,
        roughness: 0.38,
      });
      const apron = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.54, 0.1), apronMat);
      apron.position.set(0, 0.49, 0.33);
      group.add(apron);

      if (options?.isChef) {
        const btnMat = new THREE.MeshBasicMaterial({ color: 0x334155 });
        for (const by of [0.68, 0.54]) {
          for (const bx of [-0.09, 0.09]) {
            const b = new THREE.Mesh(new THREE.SphereGeometry(0.035, 6, 6), btnMat);
            b.position.set(bx, by, 0.39);
            group.add(b);
          }
        }
      }
    }
  }

  // Arms (bare toned arms for Nikitha's sleeveless tank top!)
  const armGeo = new THREE.CapsuleGeometry(isOwner ? 0.09 : 0.105, isOwner ? 0.35 : 0.32, 4, 8);
  const armMat = isOwner ? handMat : new THREE.MeshStandardMaterial({ color: shirtHex, roughness: 0.38 });

  const leftArm = new THREE.Mesh(armGeo, armMat);
  leftArm.position.set(isOwner ? -0.35 : -0.42, isOwner ? 0.78 : 0.63, 0);
  leftArm.castShadow = true;
  if (!isOwner) {
    const handL = new THREE.Mesh(new THREE.SphereGeometry(0.095, 8, 8), handMat);
    handL.position.y = -0.22;
    leftArm.add(handL);
  }
  group.add(leftArm);

  const rightArm = new THREE.Mesh(armGeo, armMat);
  rightArm.position.set(isOwner ? 0.35 : 0.42, isOwner ? 0.78 : 0.63, 0);
  rightArm.castShadow = true;
  if (!isOwner) {
    const handR = new THREE.Mesh(new THREE.SphereGeometry(0.095, 8, 8), handMat);
    handR.position.y = -0.22;
    rightArm.add(handR);
  }
  group.add(rightArm);

  // Expressive Head
  const head = new THREE.Mesh(
    new THREE.SphereGeometry(0.4, 20, 18),
    new THREE.MeshStandardMaterial({ color: skinHex, roughness: 0.52 })
  );
  head.position.y = 1.29;
  head.castShadow = true;
  group.add(head);

  // Glossy dark eyes with bright white sparkle catchlights!
  const eyeMat = new THREE.MeshBasicMaterial({ color: 0x18181b });
  const glintMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  for (const ex of [-0.13, 0.13]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.058, 10, 10), eyeMat);
    eye.position.set(ex, 1.3, 0.355);
    group.add(eye);
    const glint = new THREE.Mesh(new THREE.SphereGeometry(0.022, 6, 6), glintMat);
    glint.position.set(ex + 0.02, 1.325, 0.405);
    group.add(glint);
  }

  // Soft rosy blush cheeks
  const blushMat = new THREE.MeshBasicMaterial({ color: 0xfb7185, transparent: true, opacity: 0.55 });
  for (const bx of [-0.24, 0.24]) {
    const blush = new THREE.Mesh(new THREE.CircleGeometry(0.06, 10), blushMat);
    blush.position.set(bx, 1.21, 0.33);
    blush.rotation.y = bx < 0 ? -0.45 : 0.45;
    group.add(blush);
  }

  // Cute gentle smile
  const smile = new THREE.Mesh(
    new THREE.TorusGeometry(0.06, 0.015, 6, 12, Math.PI),
    new THREE.MeshBasicMaterial({ color: options?.isOwner ? 0xbe123c : 0x7c2d12 })
  );
  smile.position.set(0, 1.2, 0.378);
  smile.rotation.z = Math.PI;
  group.add(smile);

  if (options?.isOwner) {
    // Delicate gold hoop earrings & sleek eyelashes!
    const hoopMat = new THREE.MeshStandardMaterial({ color: 0xfbbf24, metalness: 0.9, roughness: 0.15 });
    for (const ex of [-0.39, 0.39]) {
      const hoop = new THREE.Mesh(new THREE.TorusGeometry(0.055, 0.014, 8, 16), hoopMat);
      hoop.position.set(ex, 1.24, 0.05);
      hoop.rotation.y = Math.PI / 2;
      group.add(hoop);
    }
    // Fine sculpted brows/lashes
    const lashMat = new THREE.MeshBasicMaterial({ color: 0x18181b });
    for (const ex of [-0.13, 0.13]) {
      const brow = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.018, 0.02), lashMat);
      brow.position.set(ex, 1.4, 0.365);
      brow.rotation.z = ex < 0 ? 0.12 : -0.12;
      group.add(brow);
    }
    // Stylish rose-gold smartwatch on left wrist
    const watch = new THREE.Mesh(
      new THREE.TorusGeometry(0.095, 0.022, 6, 14),
      new THREE.MeshStandardMaterial({ color: 0xfda4af, metalness: 0.65, roughness: 0.2 })
    );
    watch.position.set(0, -0.12, 0);
    watch.rotation.x = Math.PI / 2;
    leftArm.add(watch);
  }

  // Sculpted Hairstyles!
  const hair = new THREE.Group();
  const hMat = new THREE.MeshStandardMaterial({ color: hairHex, roughness: 0.55 });
  const cap = new THREE.Mesh(new THREE.SphereGeometry(0.42, 18, 14, 0, Math.PI * 2, 0, Math.PI * 0.58), hMat);
  cap.position.set(0, 1.33, -0.04);
  cap.castShadow = true;
  hair.add(cap);

  const style: HairStyle = options?.hairStyle ?? (options?.isOwner ? 'bun' : 'short');
  if (options?.isOwner) {
    // Modern glamorous dark-espresso BUTTERFLY CUT hairstyle! (center-part curtain bangs + feathered wing layers + flowing back waves)
    // Center-parted curtain bangs framing both sides of the face
    const bangL = new THREE.Mesh(new THREE.CapsuleGeometry(0.1, 0.24, 6, 10), hMat);
    bangL.position.set(-0.22, 1.49, 0.25);
    bangL.rotation.set(0.25, 0, 0.52);
    const bangR = new THREE.Mesh(new THREE.CapsuleGeometry(0.1, 0.24, 6, 10), hMat);
    bangR.position.set(0.22, 1.49, 0.25);
    bangR.rotation.set(0.25, 0, -0.52);
    hair.add(bangL, bangR);

    // Feathered butterfly wing-out mid layers sweeping outward past cheekbones & jaw
    const wingL = new THREE.Mesh(new THREE.SphereGeometry(0.2, 12, 10), hMat);
    wingL.scale.set(0.75, 1.45, 0.85);
    wingL.position.set(-0.4, 1.23, -0.02);
    wingL.rotation.z = -0.28;
    const wingR = wingL.clone();
    wingR.position.set(0.4, 1.23, -0.02);
    wingR.rotation.z = 0.28;
    hair.add(wingL, wingR);

    // Long flowing layered back locks over shoulders
    const backMid = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.45, 0.52, 14), hMat);
    backMid.position.set(0, 1.07, -0.18);
    backMid.scale.set(1.0, 1.0, 0.55);
    const shoulderWaveL = new THREE.Mesh(new THREE.CapsuleGeometry(0.13, 0.34, 8, 12), hMat);
    shoulderWaveL.position.set(-0.28, 1.0, -0.16);
    shoulderWaveL.rotation.set(0.2, 0, 0.2);
    const shoulderWaveR = shoulderWaveL.clone();
    shoulderWaveR.position.set(0.28, 1.0, -0.16);
    shoulderWaveR.rotation.z = -0.2;
    hair.add(backMid, shoulderWaveL, shoulderWaveR);
  } else if (style === 'bun') {
    const bun = new THREE.Mesh(new THREE.SphereGeometry(0.18, 12, 12), hMat);
    bun.position.set(0, 1.62, -0.26);
    hair.add(bun);
  } else if (style === 'ponytail') {
    const pony = new THREE.Mesh(new THREE.CapsuleGeometry(0.11, 0.28, 6, 8), hMat);
    pony.position.set(0, 1.28, -0.44);
    pony.rotation.x = 0.45;
    hair.add(pony);
  } else if (style === 'bob') {
    const sideL = new THREE.Mesh(new THREE.SphereGeometry(0.2, 10, 10), hMat);
    sideL.scale.set(0.7, 1.25, 0.9);
    sideL.position.set(-0.34, 1.2, -0.08);
    const sideR = sideL.clone();
    sideR.position.x = 0.34;
    hair.add(sideL, sideR);
  } else if (style === 'sidepart') {
    const quiff = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.14, 0.24), hMat);
    quiff.position.set(0.06, 1.68, 0.16);
    quiff.rotation.z = -0.15;
    hair.add(quiff);
  }
  group.add(hair);

  // Tall Pleated Chef Toque Hat!
  let hat: THREE.Group | undefined;
  if (options?.isChef) {
    hat = new THREE.Group();
    const hatMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.45 });
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.31, 0.29, 0.24, 14), hatMat);
    band.position.y = 1.72;
    const puff = new THREE.Mesh(new THREE.SphereGeometry(0.36, 14, 12), hatMat);
    puff.scale.set(1, 0.65, 1);
    puff.position.y = 1.94;
    hat.add(band, puff);
    group.add(hat);
  } else if (options?.isWatchman) {
    hat = new THREE.Group();
    const capMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.4 });
    const crownCap = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.32, 0.22, 14), capMat);
    crownCap.position.y = 1.7;
    const visor = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.05, 0.28), capMat);
    visor.position.set(0, 1.62, 0.34);
    const badge = new THREE.Mesh(
      new THREE.SphereGeometry(0.06, 8, 8),
      new THREE.MeshStandardMaterial({ color: 0xfbbf24, metalness: 0.8 })
    );
    badge.position.set(0, 1.74, 0.34);
    hat.add(crownCap, visor, badge);
    group.add(hat);
  }

  // VIP golden crown
  let crown: THREE.Mesh | undefined;
  if (options?.isVIP) {
    crown = new THREE.Mesh(
      new THREE.ConeGeometry(0.28, 0.34, 5),
      new THREE.MeshStandardMaterial({ color: 0xfbbf24, metalness: 0.78, roughness: 0.18, emissive: 0xb45309, emissiveIntensity: 0.35 })
    );
    crown.position.y = 1.84;
    group.add(crown);
  }

  // Carried trays group (positioned in front!)
  const trayGroup = new THREE.Group();
  trayGroup.position.set(0, 0.94, 0.72);
  group.add(trayGroup);

  // Carried waste bag
  const wasteMesh = new THREE.Mesh(
    new THREE.DodecahedronGeometry(0.28, 1),
    new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.4 })
  );
  wasteMesh.position.set(-0.56, 0.7, 0.2);
  wasteMesh.visible = false;
  group.add(wasteMesh);

  return {
    group,
    body,
    head,
    hair,
    leftArm,
    rightArm,
    leftFoot,
    rightFoot,
    hat,
    crown,
    trayGroup,
    traySignature: '',
    wasteMesh,
    ring,
    lastX: 0,
    lastZ: 0,
    angle: 0,
  };
}

function buildPlant3D(kind: 'palm' | 'fern' | 'monstera' | 'bush', radius: number): THREE.Group {
  const g = new THREE.Group();
  const pot = new THREE.Mesh(
    new THREE.CylinderGeometry(radius * 0.42, radius * 0.3, radius * 0.52, 10),
    new THREE.MeshStandardMaterial({ color: 0x9c6644, roughness: 0.72 })
  );
  pot.position.y = radius * 0.26;
  pot.castShadow = true;
  pot.receiveShadow = true;
  g.add(pot);

  const leafColors = [0x16a34a, 0x22c55e, 0x15803d, 0x4ade80];
  if (kind === 'palm') {
    const trunk = new THREE.Mesh(
      new THREE.CylinderGeometry(0.09, 0.15, radius * 1.4, 8),
      new THREE.MeshStandardMaterial({ color: 0x8d5524, roughness: 0.85 })
    );
    trunk.position.y = radius * 0.92;
    trunk.castShadow = true;
    g.add(trunk);
    for (let i = 0; i < 6; i++) {
      const a = (Math.PI * 2 * i) / 6;
      const frond = new THREE.Mesh(
        new THREE.ConeGeometry(radius * 0.3, radius * 1.25, 5),
        new THREE.MeshStandardMaterial({ color: leafColors[i % leafColors.length], roughness: 0.55 })
      );
      frond.position.set(Math.cos(a) * radius * 0.48, radius * 1.5, Math.sin(a) * radius * 0.48);
      frond.rotation.z = -Math.PI * 0.42;
      frond.rotation.y = -a;
      frond.castShadow = true;
      g.add(frond);
    }
  } else {
    const count = kind === 'bush' ? 4 : 6;
    for (let i = 0; i < count; i++) {
      const a = (Math.PI * 2 * i) / count;
      const leaf = new THREE.Mesh(
        new THREE.DodecahedronGeometry(radius * (kind === 'bush' ? 0.5 : 0.42), 0),
        new THREE.MeshStandardMaterial({ color: leafColors[i % leafColors.length], roughness: 0.58 })
      );
      leaf.scale.set(1.1, 0.68, 1.1);
      leaf.position.set(
        Math.cos(a) * radius * 0.32,
        radius * 0.68 + (i % 2) * 0.16,
        Math.sin(a) * radius * 0.32
      );
      leaf.castShadow = true;
      g.add(leaf);
    }
  }
  return g;
}

function buildSpiralStairs(): THREE.Group {
  const g = new THREE.Group();
  const pole = new THREE.Mesh(
    new THREE.CylinderGeometry(0.18, 0.18, 3.0, 12),
    new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.65, roughness: 0.3 })
  );
  pole.position.y = 1.5;
  pole.castShadow = true;
  g.add(pole);

  const stepMat = new THREE.MeshStandardMaterial({ color: 0xf43f5e, roughness: 0.4, metalness: 0.2 });
  for (let i = 0; i < 12; i++) {
    const a = i * 0.52;
    const step = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.14, 0.52), stepMat);
    step.position.set(Math.cos(a) * 0.68, 0.2 + i * 0.22, Math.sin(a) * 0.68);
    step.rotation.y = -a;
    step.castShadow = true;
    step.receiveShadow = true;
    g.add(step);
  }
  return g;
}

// 3D Brick Pizza Oven inside the walk-in Kitchen (inspired directly by the video!)
function buildPizzaOven3D(): THREE.Group {
  const g = new THREE.Group();
  const stand = new THREE.Mesh(
    new THREE.BoxGeometry(2.2, 1.1, 1.6),
    new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.6 })
  );
  stand.position.y = 0.55;
  stand.castShadow = true;
  g.add(stand);

  const dome = new THREE.Mesh(
    new THREE.SphereGeometry(1.05, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.55),
    new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.45 })
  );
  dome.position.y = 1.05;
  dome.castShadow = true;
  g.add(dome);

  const mouth = new THREE.Mesh(
    new THREE.BoxGeometry(0.95, 0.58, 0.4),
    new THREE.MeshStandardMaterial({ color: 0x18181b, emissive: 0xf97316, emissiveIntensity: 1.6 })
  );
  mouth.position.set(0, 1.38, -0.82);
  g.add(mouth);

  const chimney = new THREE.Mesh(
    new THREE.CylinderGeometry(0.18, 0.2, 1.3, 10),
    new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.4 })
  );
  chimney.position.set(0, 2.3, 0.2);
  g.add(chimney);

  return g;
}

export class CafeRenderer3D {
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private hemiLight: THREE.HemisphereLight;
  private sunLight: THREE.DirectionalLight;
  private neonServiceLight: THREE.PointLight;
  private neonCashierLight: THREE.PointLight;
  private ovenFireLight: THREE.PointLight;
  private mainGroup = new THREE.Group();
  private upstairsGroup = new THREE.Group();
  private entityGroup = new THREE.Group();
  private trayGroup = new THREE.Group();
  private guideArrowsGroup = new THREE.Group();
  private cashierPadMesh!: THREE.Mesh;
  private kitchenPassPad!: THREE.Mesh;
  private fairyBulbs: THREE.Mesh[] = [];
  private gardenLampBulbs: THREE.MeshStandardMaterial[] = [];
  private gardenLampHalos: THREE.Mesh[] = [];
  private gardenLampLights: THREE.PointLight[] = [];
  private swayingPlants: THREE.Group[] = [];
  private tableRigs = new Map<string, TableRig>();
  private customerRigs = new Map<string, CharRig>();
  private companionRigs = new Map<string, CharRig>(); // ALL 2, 3, or 4 visible seated members!
  private staffRigs = new Map<string, CharRig>();
  private ownerRig: CharRig;
  private floorBuilt: FloorId = 'main';
  private camPos = new THREE.Vector3(0, 18, 16);
  private camTarget = new THREE.Vector3(0, 0, 2);
  private projVec = new THREE.Vector3();

  // Default to FOLLOW 3D portrait .io view (moves right along with owner Nikitha!)
  public cameraMode: 'follow' | 'overview' = 'follow';

  constructor(canvas: HTMLCanvasElement) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0xc8e6c9);
    this.scene.fog = new THREE.FogExp2(0xdcfce7, 0.0045);

    this.camera = new THREE.PerspectiveCamera(42, window.innerWidth / window.innerHeight, 0.5, 160);
    this.camera.position.copy(this.camPos);

    // Bright playful sunlit lighting (like Pizza Ready video!)
    this.hemiLight = new THREE.HemisphereLight(0xffffff, 0x86a789, 1.35);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(0xfff7e6, 1.55);
    this.sunLight.position.set(16, 32, 18);
    this.sunLight.castShadow = true;
    this.sunLight.shadow.mapSize.set(1024, 1024);
    this.sunLight.shadow.camera.near = 5;
    this.sunLight.shadow.camera.far = 80;
    const d = 28;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.bias = -0.0008;
    this.scene.add(this.sunLight);

    // Rose neon glow on Service Counter + Pizza Oven fire glow inside Kitchen
    const sc = to3D(MAIN_ZONES.serviceCounter.x, MAIN_ZONES.serviceCounter.y);
    this.neonServiceLight = new THREE.PointLight(0xf43f5e, 1.2, 14);
    this.neonServiceLight.position.set(sc.wx, 3.0, sc.wz);
    this.scene.add(this.neonServiceLight);

    this.ovenFireLight = new THREE.PointLight(0xf97316, 2.2, 9);
    this.ovenFireLight.position.set(sc.wx - 3.6, 2.0, sc.wz + 2.4);
    this.scene.add(this.ovenFireLight);

    // Cool sky-blue glow inside Cashier Booth
    const cash = to3D(MAIN_ZONES.cashier.x, MAIN_ZONES.cashier.y);
    this.neonCashierLight = new THREE.PointLight(0x38bdf8, 1.1, 10);
    this.neonCashierLight.position.set(cash.wx, 2.6, cash.wz + 1.0);
    this.scene.add(this.neonCashierLight);

    this.scene.add(this.mainGroup);
    this.scene.add(this.upstairsGroup);
    this.scene.add(this.trayGroup);
    this.scene.add(this.guideArrowsGroup);
    this.scene.add(this.entityGroup);

    // Build reusable ground chevron guide arrows (like the video's green floor arrows!)
    const arrowMat = new THREE.MeshBasicMaterial({ color: 0x10b981, transparent: true, opacity: 0.85, side: THREE.DoubleSide });
    for (let i = 0; i < 3; i++) {
      const cone = new THREE.Mesh(new THREE.ConeGeometry(0.42, 0.72, 3), arrowMat);
      cone.rotation.x = Math.PI / 2;
      cone.visible = false;
      this.guideArrowsGroup.add(cone);
    }

    this.buildMainFloor();
    this.buildUpstairsFloor();

    this.ownerRig = createCharRig('#18181b', '#1c1210', '#f6cdb0', {
      isOwner: true,
      hairStyle: 'bob',
    });
    this.entityGroup.add(this.ownerRig.group);
  }

  public dispose(): void {
    this.renderer.dispose();
  }

  public resize(w: number, h: number): void {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.renderer.setPixelRatio(dpr);
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }

  private buildMainFloor(): void {
    const fw = WORLD_W * S;
    const fh = WORLD_H * S;

    // Bright green garden lawn surrounding patio (Pizza Ready crispness!)
    const lawn = new THREE.Mesh(
      new THREE.PlaneGeometry(140, 140),
      new THREE.MeshStandardMaterial({ color: 0x4ca968, roughness: 0.95 })
    );
    lawn.rotation.x = -Math.PI / 2;
    lawn.position.y = -0.35;
    lawn.receiveShadow = true;
    this.mainGroup.add(lawn);

    // Warm sunlit dining patio slab (subtle soft checkered tiles like the video!)
    const patioTex = makeCheckerTexture('#f5eadc', '#efe1d0', 14, 10);
    const slab = new THREE.Mesh(
      new THREE.BoxGeometry(fw - 1.2, 0.4, fh - 1.2),
      new THREE.MeshStandardMaterial({ map: patioTex, roughness: 0.78 })
    );
    slab.position.y = -0.2;
    slab.receiveShadow = true;
    this.mainGroup.add(slab);

    // Low border garden hedge walls
    const hedgeMat = new THREE.MeshStandardMaterial({ color: 0x2d6a4f, roughness: 0.85 });
    const makeWall = (x: number, z: number, w: number, d: number, h = 0.72) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), hedgeMat);
      m.position.set(x, h / 2, z);
      m.castShadow = true;
      m.receiveShadow = true;
      this.mainGroup.add(m);
    };
    // North hedge wall split cleanly around the GRAND CENTER ENTRANCE (right under BUNS N ROSES!)
    const gateW = 5.6;
    const sideW = (fw - 1 - gateW) / 2;
    makeWall(-gateW / 2 - sideW / 2, -fh / 2 + 0.6, sideW, 0.65);
    makeWall(gateW / 2 + sideW / 2, -fh / 2 + 0.6, sideW, 0.65);
    makeWall(-fw / 2 + 0.6, 0, 0.65, fh - 1);
    makeWall(fw / 2 - 0.6, 0, 0.65, fh - 1);

    // Grand 3D Center Cafe Entrance Archway + Welcome Mat + Stepping Walkway!
    const archMat = new THREE.MeshStandardMaterial({ color: 0x1e1b20, metalness: 0.55, roughness: 0.35 });
    const roseTrim = new THREE.MeshStandardMaterial({
      color: 0xf43f5e,
      emissive: 0xe11d48,
      emissiveIntensity: 0.9,
      roughness: 0.3,
    });
    for (const ax of [-gateW / 2 + 0.15, gateW / 2 - 0.15]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.42, 4.1, 0.42), archMat);
      post.position.set(ax, 2.05, -fh / 2 + 0.65);
      post.castShadow = true;
      this.mainGroup.add(post);
      // Warm rose accent strip on archway posts
      const strip = new THREE.Mesh(new THREE.BoxGeometry(0.14, 3.3, 0.46), roseTrim);
      strip.position.set(ax, 1.9, -fh / 2 + 0.65);
      this.mainGroup.add(strip);
    }
    const lintel = new THREE.Mesh(new THREE.BoxGeometry(gateW + 0.6, 0.55, 0.5), archMat);
    lintel.position.set(0, 4.15, -fh / 2 + 0.65);
    lintel.castShadow = true;
    this.mainGroup.add(lintel);

    const lintelGlow = new THREE.Mesh(new THREE.BoxGeometry(gateW - 0.4, 0.12, 0.54), roseTrim);
    lintelGlow.position.set(0, 3.88, -fh / 2 + 0.65);
    this.mainGroup.add(lintelGlow);

    // Burgundy welcome mat + stone walkway leading straight into the garden!
    const welcomeMat = new THREE.Mesh(
      new THREE.BoxGeometry(3.4, 0.08, 1.8),
      new THREE.MeshStandardMaterial({ color: 0x9f1239, roughness: 0.9 })
    );
    welcomeMat.position.set(0, 0.03, -fh / 2 + 1.5);
    welcomeMat.receiveShadow = true;
    this.mainGroup.add(welcomeMat);

    const walkway = new THREE.Mesh(
      new THREE.BoxGeometry(4.2, 0.12, 5.2),
      new THREE.MeshStandardMaterial({ color: 0xe7d7c8, roughness: 0.85 })
    );
    walkway.position.set(0, -0.02, -fh / 2 - 2.0);
    walkway.receiveShadow = true;
    this.mainGroup.add(walkway);

    // Back-wall fairy lights (clean & unobstructed)
    const bulbMat = new THREE.MeshStandardMaterial({
      color: 0xffebb0,
      emissive: 0xfbbf24,
      emissiveIntensity: 0.8,
      roughness: 0.2,
    });
    for (let i = -8; i <= 8; i++) {
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 8), bulbMat.clone());
      bulb.position.set(i * 2.2, 3.8 - Math.abs(Math.sin(i * 0.4)) * 0.2, -fh / 2 + 1.1);
      this.fairyBulbs.push(bulb);
      this.mainGroup.add(bulb);
    }

    // 3D Garden Lamp Posts with real warm golden Night Lights & ground glow halos!
    const poleMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.65, roughness: 0.35 });
    const haloGeo = new THREE.CircleGeometry(3.2, 24);
    const haloBaseMat = new THREE.MeshBasicMaterial({
      color: 0xfbbf24,
      transparent: true,
      opacity: 0,
      depthWrite: false,
    });
    GARDEN_LAMPS.forEach((lp, idx) => {
      const p3 = to3D(lp.x, lp.y);
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.13, 3.2, 8), poleMat);
      pole.position.set(p3.wx, 1.6, p3.wz);
      pole.castShadow = true;
      this.mainGroup.add(pole);

      const cap = new THREE.Mesh(new THREE.ConeGeometry(0.38, 0.28, 6), poleMat);
      cap.position.set(p3.wx, 3.45, p3.wz);
      this.mainGroup.add(cap);

      const lMat = new THREE.MeshStandardMaterial({
        color: 0xfef3c7,
        emissive: 0xf59e0b,
        emissiveIntensity: 0.35,
        roughness: 0.2,
      });
      const globe = new THREE.Mesh(new THREE.SphereGeometry(0.26, 12, 10), lMat);
      globe.position.set(p3.wx, 3.18, p3.wz);
      this.mainGroup.add(globe);
      this.gardenLampBulbs.push(lMat);

      const halo = new THREE.Mesh(haloGeo, haloBaseMat.clone());
      halo.rotation.x = -Math.PI / 2;
      halo.position.set(p3.wx, 0.04, p3.wz);
      this.mainGroup.add(halo);
      this.gardenLampHalos.push(halo);

      // Use real Three.js PointLights on key strategic lamps (silky 60 FPS on mobile WebGL!)
      if (idx % 2 === 0) {
        const pt = new THREE.PointLight(0xffb84d, 0, 14, 1.5);
        pt.position.set(p3.wx, 3.0, p3.wz);
        this.mainGroup.add(pt);
        this.gardenLampLights.push(pt);
      }
    });

    // Center oval Plants planter
    const pl = to3D(MAIN_ZONES.plants.x, MAIN_ZONES.plants.y);
    const curb = new THREE.Mesh(
      new THREE.CylinderGeometry(1.15, 1.25, 0.52, 20),
      new THREE.MeshStandardMaterial({ color: 0x52b788, roughness: 0.6 })
    );
    curb.scale.set(2.8, 1, 0.95);
    curb.position.set(pl.wx, 0.26, pl.wz);
    curb.castShadow = true;
    curb.receiveShadow = true;
    this.mainGroup.add(curb);

    const soil = new THREE.Mesh(
      new THREE.CylinderGeometry(1.02, 1.02, 0.55, 20),
      new THREE.MeshStandardMaterial({ color: 0x4a3222, roughness: 1 })
    );
    soil.scale.set(2.7, 1, 0.88);
    soil.position.set(pl.wx, 0.27, pl.wz);
    this.mainGroup.add(soil);

    // Swaying lush 3D garden plants
    for (const plant of GARDEN_PLANTS) {
      const p3 = to3D(plant.x, plant.y);
      const pg = buildPlant3D(plant.kind, plant.r * S * 1.15);
      pg.position.set(p3.wx, 0, p3.wz);
      this.swayingPlants.push(pg);
      this.mainGroup.add(pg);
    }

    // Waiting benches
    const benchMat = new THREE.MeshStandardMaterial({ color: 0x6b4423, roughness: 0.55 });
    [MAIN_ZONES.waitingLeft, MAIN_ZONES.waitingRight].forEach((wz) => {
      const wp = to3D(wz.x, wz.y);
      const bench = new THREE.Mesh(new THREE.BoxGeometry(wz.w * S * 0.85, 0.45, 0.72), benchMat);
      bench.position.set(wp.wx, 0.22, wp.wz);
      bench.castShadow = true;
      bench.receiveShadow = true;
      this.mainGroup.add(bench);
    });

    // 3D Round Spiral Stairs
    const st = to3D(MAIN_ZONES.stairs.x, MAIN_ZONES.stairs.y);
    const stairs3D = buildSpiralStairs();
    stairs3D.position.set(st.wx, 0, st.wz);
    this.mainGroup.add(stairs3D);

    // Sakyaa Textiles neighboring shopfront
    const sk = to3D(MAIN_ZONES.sakyaa.x, MAIN_ZONES.sakyaa.y);
    const sak = new THREE.Mesh(
      new THREE.BoxGeometry(MAIN_ZONES.sakyaa.w * S, 2.2, MAIN_ZONES.sakyaa.h * S),
      new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.72 })
    );
    sak.position.set(sk.wx, 1.1, sk.wz);
    sak.castShadow = true;
    sak.receiveShadow = true;
    this.mainGroup.add(sak);

    // Hand wash / Restroom tiled room block
    const rr = to3D(MAIN_ZONES.restroom.x, MAIN_ZONES.restroom.y);
    const rest = new THREE.Mesh(
      new THREE.BoxGeometry(MAIN_ZONES.restroom.w * S, 1.9, MAIN_ZONES.restroom.h * S),
      new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.5 })
    );
    rest.position.set(rr.wx, 0.95, rr.wz);
    rest.castShadow = true;
    rest.receiveShadow = true;
    this.mainGroup.add(rest);

    // Vibrant 3D Trash Bin (like Pizza Ready's crisp blue/red TRASH bin!)
    const bn = to3D(MAIN_ZONES.dustbin.x, MAIN_ZONES.dustbin.y);
    const binBody = new THREE.Mesh(
      new THREE.BoxGeometry(0.95, 1.1, 0.85),
      new THREE.MeshStandardMaterial({ color: 0x2563eb, roughness: 0.42 })
    );
    binBody.position.set(bn.wx, 0.55, bn.wz);
    binBody.castShadow = true;
    this.mainGroup.add(binBody);
    const binLid = new THREE.Mesh(
      new THREE.BoxGeometry(1.02, 0.28, 0.92),
      new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.4 })
    );
    binLid.position.set(bn.wx, 1.18, bn.wz);
    this.mainGroup.add(binLid);

    // ============ WALK-IN KITCHEN BEHIND SERVICE COUNTER ============
    const kr = MAIN_ZONES.kitchenRoom;
    const krP = to3D(kr.x, kr.y);
    const kitchenTex = makeCheckerTexture('#f8fafc', '#e2e8f0', 8, 4);
    const kFloor = new THREE.Mesh(
      new THREE.PlaneGeometry(kr.w * S, kr.h * S),
      new THREE.MeshStandardMaterial({ map: kitchenTex, roughness: 0.5 })
    );
    kFloor.rotation.x = -Math.PI / 2;
    kFloor.position.set(krP.wx, 0.02, krP.wz);
    kFloor.receiveShadow = true;
    this.mainGroup.add(kFloor);

    // Back & side half-walls inside Kitchen (open side doorway on right so Nikitha walks right in!)
    const kWallMat = new THREE.MeshStandardMaterial({ color: 0xffe4e6, roughness: 0.65 });
    const kBack = new THREE.Mesh(new THREE.BoxGeometry(kr.w * S, 1.85, 0.24), kWallMat);
    kBack.position.set(krP.wx, 0.92, krP.wz + (kr.h * S) / 2);
    kBack.castShadow = true;
    this.mainGroup.add(kBack);

    const kLeft = new THREE.Mesh(new THREE.BoxGeometry(0.24, 1.85, kr.h * S), kWallMat);
    kLeft.position.set(krP.wx - (kr.w * S) / 2, 0.92, krP.wz);
    kLeft.castShadow = true;
    this.mainGroup.add(kLeft);

    // Service Counter front pass (bright rose-red pass like video + real Buns N Roses photo!)
    const sc = to3D(MAIN_ZONES.serviceCounter.x, MAIN_ZONES.serviceCounter.y);
    const scW = MAIN_ZONES.serviceCounter.w * S;
    const scH = MAIN_ZONES.serviceCounter.h * S;
    const scBase = new THREE.Mesh(
      new THREE.BoxGeometry(scW, 1.18, scH),
      new THREE.MeshStandardMaterial({ color: 0xe11d48, roughness: 0.35 })
    );
    scBase.position.set(sc.wx, 0.59, sc.wz);
    scBase.castShadow = true;
    scBase.receiveShadow = true;
    this.mainGroup.add(scBase);

    const scTop = new THREE.Mesh(
      new THREE.BoxGeometry(scW + 0.16, 0.16, scH + 0.28),
      new THREE.MeshStandardMaterial({ color: 0xfef2f2, roughness: 0.25 })
    );
    scTop.position.set(sc.wx, 1.24, sc.wz);
    this.mainGroup.add(scTop);

    // 3D Brick Pizza Oven inside Kitchen!
    const oven = buildPizzaOven3D();
    oven.position.set(krP.wx - 3.6, 0, krP.wz + 0.8);
    this.mainGroup.add(oven);

    // Dual Stainless Stove & sizzling pan inside Kitchen!
    const stove = new THREE.Mesh(
      new THREE.BoxGeometry(2.6, 1.0, 1.4),
      new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.7, roughness: 0.3 })
    );
    stove.position.set(krP.wx + 0.3, 0.5, krP.wz + 1.0);
    stove.castShadow = true;
    this.mainGroup.add(stove);

    const pan = new THREE.Mesh(
      new THREE.CylinderGeometry(0.45, 0.4, 0.14, 14),
      new THREE.MeshStandardMaterial({ color: 0x18181b, metalness: 0.5, roughness: 0.4 })
    );
    pan.position.set(krP.wx - 0.3, 1.08, krP.wz + 1.0);
    this.mainGroup.add(pan);

    // Prep & Mocktail/Coffee Bar inside right side of Kitchen!
    const prep = new THREE.Mesh(
      new THREE.BoxGeometry(2.4, 1.0, 1.3),
      new THREE.MeshStandardMaterial({ color: 0xfce7f3, roughness: 0.35 })
    );
    prep.position.set(krP.wx + 3.4, 0.5, krP.wz + 1.0);
    prep.castShadow = true;
    this.mainGroup.add(prep);

    // Green glowing pickup pad in front of Service Counter
    this.kitchenPassPad = new THREE.Mesh(
      new THREE.RingGeometry(0.85, 1.12, 24),
      new THREE.MeshBasicMaterial({ color: 0xf59e0b, side: THREE.DoubleSide, transparent: true, opacity: 0.78 })
    );
    this.kitchenPassPad.rotation.x = -Math.PI / 2;
    this.kitchenPassPad.position.set(sc.wx, 0.04, sc.wz - 1.35);
    this.mainGroup.add(this.kitchenPassPad);

    // ============ WALK-IN CASHIER BOOTH BEHIND CASH COUNTER ============
    const cb = MAIN_ZONES.cashierBooth;
    const cbP = to3D(cb.x, cb.y);
    const boothTex = makeCheckerTexture('#e0f2fe', '#bae6fd', 4, 4);
    const cFloor = new THREE.Mesh(
      new THREE.PlaneGeometry(cb.w * S, cb.h * S),
      new THREE.MeshStandardMaterial({ map: boothTex, roughness: 0.45 })
    );
    cFloor.rotation.x = -Math.PI / 2;
    cFloor.position.set(cbP.wx, 0.02, cbP.wz);
    cFloor.receiveShadow = true;
    this.mainGroup.add(cFloor);

    // Back wall of Cashier Booth (open on BOTH sides so Nikitha walks right in!)
    const cBack = new THREE.Mesh(
      new THREE.BoxGeometry(cb.w * S, 1.85, 0.24),
      new THREE.MeshStandardMaterial({ color: 0xdbeafe, roughness: 0.55 })
    );
    cBack.position.set(cbP.wx, 0.92, cbP.wz + (cb.h * S) / 2);
    cBack.castShadow = true;
    this.mainGroup.add(cBack);

    // Cashier Front Blue Desk (matching Image 1!)
    const cash = to3D(MAIN_ZONES.cashier.x, MAIN_ZONES.cashier.y);
    const cW = MAIN_ZONES.cashier.w * S;
    const cH = MAIN_ZONES.cashier.h * S;
    const cashBase = new THREE.Mesh(
      new THREE.BoxGeometry(cW, 1.18, cH),
      new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.35 })
    );
    cashBase.position.set(cash.wx, 0.59, cash.wz);
    cashBase.castShadow = true;
    this.mainGroup.add(cashBase);

    const cashTop = new THREE.Mesh(
      new THREE.BoxGeometry(cW + 0.16, 0.16, cH + 0.24),
      new THREE.MeshStandardMaterial({ color: 0xf0f9ff, roughness: 0.25 })
    );
    cashTop.position.set(cash.wx, 1.24, cash.wz);
    this.mainGroup.add(cashTop);

    // 3D Open Laptop on Cashier Desk
    const lapBase = new THREE.Mesh(
      new THREE.BoxGeometry(1.1, 0.08, 0.7),
      new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.5, roughness: 0.3 })
    );
    lapBase.position.set(cash.wx - 0.85, 1.36, cash.wz);
    this.mainGroup.add(lapBase);

    const lapScreen = new THREE.Mesh(
      new THREE.BoxGeometry(1.06, 0.65, 0.06),
      new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0284c7, emissiveIntensity: 1.15 })
    );
    lapScreen.position.set(cash.wx - 0.85, 1.66, cash.wz - 0.32);
    lapScreen.rotation.x = 0.2;
    this.mainGroup.add(lapScreen);

    // 3D Green PineLabs POS terminal
    const pine = new THREE.Mesh(
      new THREE.BoxGeometry(0.46, 0.58, 0.3),
      new THREE.MeshStandardMaterial({ color: 0x10b981, emissive: 0x059669, emissiveIntensity: 0.4, roughness: 0.35 })
    );
    pine.position.set(cash.wx + 0.9, 1.56, cash.wz);
    this.mainGroup.add(pine);

    // Rotating green dashed pad INSIDE Cashier Booth (just like Pizza Ready video!)
    this.cashierPadMesh = new THREE.Mesh(
      new THREE.RingGeometry(0.75, 1.05, 16),
      new THREE.MeshBasicMaterial({ color: 0x10b981, side: THREE.DoubleSide, transparent: true, opacity: 0.85 })
    );
    this.cashierPadMesh.rotation.x = -Math.PI / 2;
    this.cashierPadMesh.position.set(cbP.wx, 0.05, cbP.wz - 0.4);
    this.mainGroup.add(this.cashierPadMesh);

    // Store room block
    const sr = to3D(MAIN_ZONES.storeRoom.x, MAIN_ZONES.storeRoom.y);
    const store = new THREE.Mesh(
      new THREE.BoxGeometry(MAIN_ZONES.storeRoom.w * S, 1.9, MAIN_ZONES.storeRoom.h * S),
      new THREE.MeshStandardMaterial({ color: 0xe7e5e4, roughness: 0.72 })
    );
    store.position.set(sr.wx, 0.95, sr.wz);
    store.castShadow = true;
    this.mainGroup.add(store);
  }

  private buildUpstairsFloor(): void {
    const fw = WORLD_W * S;
    const fh = WORLD_H * S;
    const slabTex = makeCheckerTexture('#fff1f2', '#ffe4e6', 14, 10);
    const slab = new THREE.Mesh(
      new THREE.BoxGeometry(fw - 1.6, 0.45, fh - 1.6),
      new THREE.MeshStandardMaterial({ map: slabTex, roughness: 0.78 })
    );
    slab.position.y = -0.22;
    slab.receiveShadow = true;
    this.upstairsGroup.add(slab);

    const railMat = new THREE.MeshStandardMaterial({ color: 0xf43f5e, roughness: 0.4, metalness: 0.25 });
    const makeRail = (x: number, z: number, w: number, d: number) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, 0.62, d), railMat);
      m.position.set(x, 0.31, z);
      this.upstairsGroup.add(m);
    };
    makeRail(0, -fh / 2 + 0.9, fw - 2, 0.25);
    makeRail(-fw / 2 + 0.9, 0, 0.25, fh - 2);
    makeRail(fw / 2 - 0.9, 0, 0.25, fh - 2);
    makeRail(0, fh / 2 - 0.9, fw - 2, 0.25);

    const st = to3D(UPSTAIRS_ZONES.stairs.x, UPSTAIRS_ZONES.stairs.y);
    const stairs3D = buildSpiralStairs();
    stairs3D.position.set(st.wx, -1.2, st.wz);
    this.upstairsGroup.add(stairs3D);

    const ac = to3D(UPSTAIRS_ZONES.acRoom.x, UPSTAIRS_ZONES.acRoom.y);
    const acW = UPSTAIRS_ZONES.acRoom.w * S;
    const acH = UPSTAIRS_ZONES.acRoom.h * S;
    const acFloor = new THREE.Mesh(
      new THREE.BoxGeometry(acW, 0.12, acH),
      new THREE.MeshStandardMaterial({ color: 0xbae6fd, roughness: 0.35 })
    );
    acFloor.position.set(ac.wx, 0.04, ac.wz);
    acFloor.receiveShadow = true;
    this.upstairsGroup.add(acFloor);

    const frontGlass = new THREE.Mesh(
      new THREE.BoxGeometry(acW, 1.5, 0.1),
      new THREE.MeshStandardMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.24, roughness: 0.1 })
    );
    frontGlass.position.set(ac.wx, 0.75, ac.wz - acH / 2);
    this.upstairsGroup.add(frontGlass);

    const cf = to3D(UPSTAIRS_ZONES.coffeeArea.x, UPSTAIRS_ZONES.coffeeArea.y);
    const cfBase = new THREE.Mesh(
      new THREE.BoxGeometry(UPSTAIRS_ZONES.coffeeArea.w * S, 1.35, UPSTAIRS_ZONES.coffeeArea.h * S),
      new THREE.MeshStandardMaterial({ color: 0xf4cdd6, roughness: 0.38 })
    );
    cfBase.position.set(cf.wx, 0.67, cf.wz);
    cfBase.castShadow = true;
    this.upstairsGroup.add(cfBase);

    const esp = new THREE.Mesh(
      new THREE.BoxGeometry(1.4, 0.9, 1.1),
      new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.75, roughness: 0.25 })
    );
    esp.position.set(cf.wx, 1.8, cf.wz);
    this.upstairsGroup.add(esp);

    const sr = to3D(UPSTAIRS_ZONES.storeRoom.x, UPSTAIRS_ZONES.storeRoom.y);
    const store = new THREE.Mesh(
      new THREE.BoxGeometry(UPSTAIRS_ZONES.storeRoom.w * S, 1.8, UPSTAIRS_ZONES.storeRoom.h * S),
      new THREE.MeshStandardMaterial({ color: 0xe5e0dc, roughness: 0.75 })
    );
    store.position.set(sr.wx, 0.9, sr.wz);
    store.castShadow = true;
    this.upstairsGroup.add(store);

    const bn = to3D(UPSTAIRS_ZONES.dustbin.x, UPSTAIRS_ZONES.dustbin.y);
    const binMesh = new THREE.Mesh(
      new THREE.BoxGeometry(0.9, 1.0, 0.8),
      new THREE.MeshStandardMaterial({ color: 0x2563eb, roughness: 0.45 })
    );
    binMesh.position.set(bn.wx, 0.5, bn.wz);
    this.upstairsGroup.add(binMesh);

    this.upstairsGroup.visible = false;
  }

  private ensureTableRig(tb: TableState): TableRig {
    let rig = this.tableRigs.get(tb.def.id);
    if (rig) return rig;

    const { def } = tb;
    const p3 = to3D(def.x, def.y);
    const group = new THREE.Group();
    group.position.set(p3.wx, 0, p3.wz);

    const w = def.w * S;
    const d = def.h * S;
    const legMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.4, roughness: 0.55 });
    const topMat = new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.36 }); // Vibrant glossy coral-red / cream tabletop!

    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.24, 1.02, 8), legMat);
    leg.position.y = 0.51;
    leg.castShadow = true;
    group.add(leg);

    let topMesh: THREE.Mesh;
    if (def.shape === 'round') {
      topMesh = new THREE.Mesh(new THREE.CylinderGeometry(w / 2, w / 2, 0.16, 20), topMat);
    } else {
      topMesh = new THREE.Mesh(new THREE.BoxGeometry(w, 0.16, d), topMat);
    }
    topMesh.position.y = 1.06;
    topMesh.castShadow = true;
    topMesh.receiveShadow = true;
    group.add(topMesh);

    // Build chairs exactly matching getTableSeatOffsets()!
    const seatMat = new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.5 }); // Playful blue seats like Pizza Ready!
    const seats = getTableSeatOffsets(def);
    for (const s of seats) {
      const localX = (s.x - def.x) * S;
      const localZ = (s.y - def.y) * S;
      const cg = new THREE.Group();
      cg.position.set(localX, 0, localZ);
      // Orient backrest AWAY from center of table
      const backAngle = Math.atan2(localX, localZ);
      cg.rotation.y = backAngle;
      const seat = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.11, 0.72), seatMat);
      seat.position.y = 0.58;
      seat.castShadow = true;
      cg.add(seat);
      const back = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.58, 0.1), legMat);
      back.position.set(0, 0.9, 0.38);
      back.castShadow = true;
      cg.add(back);
      group.add(cg);
    }

    // Warm glowing table cube lamp
    const lampMat = new THREE.MeshStandardMaterial({
      color: 0xfde68a,
      emissive: 0xf59e0b,
      emissiveIntensity: 0.35,
      roughness: 0.2,
    });
    const lampMesh = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.32, 0.24), lampMat);
    lampMesh.position.set(w / 2 - 0.35, 1.3, -d / 2 + 0.35);
    group.add(lampMesh);

    // Distinct 3D served dishes group (dynamically populated from tb.servedCategories!)
    const foodGroup = new THREE.Group();
    foodGroup.position.y = 1.15;
    foodGroup.visible = false;
    group.add(foodGroup);

    // Dirty crumbs & waste bag group
    const dirtyGroup = new THREE.Group();
    dirtyGroup.position.y = 1.18;
    const bag = new THREE.Mesh(
      new THREE.DodecahedronGeometry(0.32, 0),
      new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.45 })
    );
    bag.position.set(0.18, 0.16, 0.14);
    dirtyGroup.add(bag);
    const cup = new THREE.Mesh(
      new THREE.CylinderGeometry(0.14, 0.12, 0.26, 8),
      new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.45 })
    );
    cup.rotation.z = 1.1;
    cup.position.set(-0.36, 0.08, 0.18);
    dirtyGroup.add(cup);
    dirtyGroup.visible = false;
    group.add(dirtyGroup);

    const parent = def.floor === 'main' ? this.mainGroup : this.upstairsGroup;
    parent.add(group);
    rig = { group, topMesh, topMat, lampMesh, lampMat, foodGroup, foodSignature: '', dirtyGroup };
    this.tableRigs.set(tb.def.id, rig);
    return rig;
  }

  private animateRig(
    rig: CharRig,
    x: number,
    y: number,
    walkCycle: number,
    isMoving: boolean,
    isSeated: boolean,
    forcedAngle: number | null,
    categories: MenuCategory[],
    hasWaste: boolean
  ) {
    const p = to3D(x, y);
    const dx = p.wx - rig.lastX;
    const dz = p.wz - rig.lastZ;
    if (forcedAngle !== null) {
      rig.angle = forcedAngle;
    } else if (Math.hypot(dx, dz) > 0.008) {
      rig.angle = Math.atan2(dx, dz);
    }
    rig.lastX = p.wx;
    rig.lastZ = p.wz;

    // Seated height puts the character visibly IN the chair (nudged forward off backrest so zero clipping!)
    const bob = isMoving ? Math.abs(Math.sin(walkCycle)) * 0.16 : isSeated ? Math.sin(performance.now() * 0.004 + x) * 0.03 : 0;
    const baseY = isSeated ? 0.38 : 0;
    const fwdShift = isSeated ? 0.2 : 0;
    rig.group.position.set(
      p.wx + Math.sin(rig.angle) * fwdShift,
      baseY + bob,
      p.wz + Math.cos(rig.angle) * fwdShift
    );
    rig.group.rotation.y = rig.angle;

    const swing = isMoving ? Math.sin(walkCycle) * 0.65 : 0;
    rig.leftArm.rotation.x = categories.length > 0 ? -0.9 : isSeated ? -0.45 : swing;
    rig.rightArm.rotation.x = categories.length > 0 ? -0.9 : isSeated ? -0.45 : -swing;

    // Alternating shoe stride!
    const stride = isMoving ? Math.sin(walkCycle) * 0.24 : 0;
    rig.leftFoot.position.z = 0.05 + stride;
    rig.rightFoot.position.z = 0.05 - stride;

    // Rebuild distinct 3D food tray stack when items change!
    const sig = categories.join('|');
    if (rig.traySignature !== sig) {
      rig.traySignature = sig;
      while (rig.trayGroup.children.length > 0) rig.trayGroup.remove(rig.trayGroup.children[0]);
      categories.forEach((cat, i) => {
        const model = buildFoodModel3D(cat, 0.92);
        model.position.y = i * 0.44;
        rig.trayGroup.add(model);
      });
    }
    rig.wasteMesh.visible = hasWaste;
  }

  public render(
    sim: CafeSimulation,
    overlayCanvas: HTMLCanvasElement,
    w: number,
    h: number
  ): void {
    const night =
      sim.lightingMode === 'night'
        ? 1
        : sim.lightingMode === 'day'
        ? 0
        : getNightFactor(sim.timeMinutes);
    const t = sim.elapsed;

    // Toggle 3D floors
    if (this.floorBuilt !== sim.currentFloor) {
      this.floorBuilt = sim.currentFloor;
      this.mainGroup.visible = sim.currentFloor === 'main';
      this.upstairsGroup.visible = sim.currentFloor === 'upstairs';
    }

    // Dynamic lighting Day (bright crisp Pizza Ready style!) -> Night (cozy neon Buns N Roses!)
    const dayBg = new THREE.Color(0xc8e6c9);
    const nightBg = new THREE.Color(0x0b0812);
    this.scene.background = dayBg.lerp(nightBg, night);
    (this.scene.fog as THREE.FogExp2).color.copy(this.scene.background as THREE.Color);
    this.hemiLight.intensity = 1.35 - night * 0.92;
    this.sunLight.intensity = 1.55 - night * 1.3;
    this.neonServiceLight.intensity = sim.currentFloor === 'main' ? 1.1 + night * 5.2 : 0;
    this.neonCashierLight.intensity = sim.currentFloor === 'main' ? 0.9 + night * 3.8 : 0;
    this.ovenFireLight.intensity = sim.currentFloor === 'main' ? 1.8 + night * 2.0 + Math.sin(t * 9) * 0.5 : 0;

    // Garden Lamp Posts ignite richly at Night!
    for (let i = 0; i < this.gardenLampBulbs.length; i++) {
      this.gardenLampBulbs[i].emissiveIntensity = 0.35 + night * 3.4 + Math.sin(t * 3.5 + i) * 0.15 * night;
    }
    for (let i = 0; i < this.gardenLampHalos.length; i++) {
      const m = this.gardenLampHalos[i].material as THREE.MeshBasicMaterial;
      m.opacity = night * 0.24;
    }
    for (let i = 0; i < this.gardenLampLights.length; i++) {
      this.gardenLampLights[i].intensity = night * 3.8;
    }

    // Rotate Cashier green floor pad + pulse Kitchen pass pad
    this.cashierPadMesh.rotation.z = t * 1.4;
    const padPulse = 1 + Math.sin(t * 5) * 0.08;
    this.kitchenPassPad.scale.set(padPulse, padPulse, 1);

    // Fairy bulbs glow at dusk/night
    for (let i = 0; i < this.fairyBulbs.length; i++) {
      const mat = this.fairyBulbs[i].material as THREE.MeshStandardMaterial;
      mat.emissiveIntensity = 0.4 + night * 2.4 + Math.sin(t * 3 + i) * 0.2;
    }

    // Sway plants gently
    for (let i = 0; i < this.swayingPlants.length; i++) {
      this.swayingPlants[i].rotation.z = Math.sin(t * 1.3 + i) * 0.03;
    }

    // Sync tables + DISTINCT 3D food models when eating!
    for (const tb of sim.tables) {
      const rig = this.ensureTableRig(tb);
      if (tb.def.floor !== sim.currentFloor) continue;
      rig.lampMat.emissiveIntensity = night > 0.25 ? 1.9 + night * 1.3 : 0.25;
      rig.topMat.color.setHex(
        tb.status === 'dirty'
          ? 0xd6bfa8
          : tb.def.isAC
          ? 0x38bdf8
          : night > 0.5
          ? 0xbe123c
          : 0xfefefe
      );

      if (tb.status === 'eating' && tb.servedCategories && tb.servedCategories.length > 0) {
        const sig = tb.servedCategories.join('|');
        if (rig.foodSignature !== sig) {
          rig.foodSignature = sig;
          while (rig.foodGroup.children.length > 0) rig.foodGroup.remove(rig.foodGroup.children[0]);
          const cats = tb.servedCategories.slice(0, 3);
          cats.forEach((cat, idx) => {
            const fm = buildFoodModel3D(cat, cats.length === 1 ? 1.05 : 0.85);
            if (cats.length === 1) fm.position.set(0, 0, 0);
            else if (cats.length === 2) fm.position.set(idx === 0 ? -0.45 : 0.45, 0, 0.08);
            else {
              const ang = (Math.PI * 2 * idx) / 3;
              fm.position.set(Math.cos(ang) * 0.48, 0, Math.sin(ang) * 0.36);
            }
            rig.foodGroup.add(fm);
          });
        }
        rig.foodGroup.visible = true;
      } else {
        rig.foodGroup.visible = false;
      }
      rig.dirtyGroup.visible = tb.status === 'dirty';
    }

    // Ready trays on Service Counter pass with DISTINCT 3D food models!
    while (this.trayGroup.children.length > 0) this.trayGroup.remove(this.trayGroup.children[0]);
    if (sim.currentFloor === 'main') {
      sim.readyTrays.slice(0, 5).forEach((tr, i) => {
        const tp = to3D(355 + i * 44, 580);
        const model = buildFoodModel3D(tr.category, 1.02);
        model.position.set(tp.wx, 1.38 + Math.sin(t * 5 + i) * 0.08, tp.wz);
        this.trayGroup.add(model);
      });
    }

    // Animated green floor chevron guide arrows toward active mission target!
    const mission = sim.getMissionGuide();
    if (mission.targetX !== undefined && mission.targetY !== undefined && mission.targetFloor === sim.currentFloor) {
      const o3 = to3D(sim.owner.x, sim.owner.y);
      const tg = to3D(mission.targetX, mission.targetY);
      const dx = tg.wx - o3.wx;
      const dz = tg.wz - o3.wz;
      const dist = Math.hypot(dx, dz);
      this.guideArrowsGroup.children.forEach((child, i) => {
        if (dist > 2.8) {
          child.visible = true;
          const frac = ((t * 0.9 + i * 0.33) % 1) * 0.72 + 0.14;
          child.position.set(o3.wx + dx * frac, 0.14, o3.wz + dz * frac);
          child.rotation.y = Math.atan2(dx, dz);
        } else {
          child.visible = false;
        }
      });
    } else {
      this.guideArrowsGroup.children.forEach((c) => (c.visible = false));
    }

    // Sync Owner Nikitha
    this.ownerRig.group.visible = sim.owner.floor === sim.currentFloor;
    if (this.ownerRig.ring) {
      const sc = 1 + Math.sin(t * 5) * 0.08;
      this.ownerRig.ring.scale.set(sc, sc, 1);
    }
    this.animateRig(
      this.ownerRig,
      sim.owner.x,
      sim.owner.y,
      sim.owner.walkCycle,
      Math.hypot(sim.owner.vx, sim.owner.vy) > 4,
      false,
      null,
      sim.owner.carryingTrays.map((tr) => tr.category),
      sim.owner.carryingWaste > 0
    );

    // Sync ALL Customer Parties (Leader + visibly seated companion members: 2, 3, or 4 total!)
    const activeCustIds = new Set<string>();
    const activeCompIds = new Set<string>();
    for (const c of sim.customers) {
      activeCustIds.add(c.id);
      let rig = this.customerRigs.get(c.id);
      if (!rig) {
        rig = createCharRig(c.shirtColor, c.hairColor, c.skinColor, {
          isVIP: c.isVIP,
          hairStyle: c.hairStyle,
        });
        this.entityGroup.add(rig.group);
        this.customerRigs.set(c.id, rig);
      }
      rig.group.visible = c.floor === sim.currentFloor;
      const tbl = sim.tables.find((tb) => tb.def.id === c.tableId);
      const seatOffsets = tbl ? getTableSeatOffsets(tbl.def) : [];
      const isSeatedLeader =
        c.state === 'reading_menu' || c.state === 'waiting_food' || c.state === 'eating';
      const isMoving =
        c.state === 'walking_to_table' ||
        c.state === 'walking_to_counter' ||
        c.state === 'returning_to_table' ||
        c.state === 'walking_to_pay' ||
        c.state === 'leaving';

      let leaderAngle: number | null = null;
      if (isSeatedLeader && tbl && seatOffsets[c.leaderSeatIndex]) {
        const seat = seatOffsets[c.leaderSeatIndex];
        leaderAngle = Math.atan2((tbl.def.x - seat.x) * S, (tbl.def.y - seat.y) * S);
      }
      this.animateRig(rig, c.x, c.y, c.walkCycle, isMoving, isSeatedLeader, leaderAngle, [], false);

      // Render ALL 1–3 OTHER group members visibly sitting in their chairs while leader reads/orders/waits/eats!
      if (
        tbl &&
        c.state !== 'walking_to_table' &&
        c.state !== 'leaving'
      ) {
        for (const pm of c.partyMembers) {
          if (pm.isLeader) continue;
          const seat = seatOffsets[pm.seatIndex];
          if (!seat) continue;
          activeCompIds.add(pm.id);
          let cRig = this.companionRigs.get(pm.id);
          if (!cRig) {
            cRig = createCharRig(pm.shirtColor, pm.hairColor, pm.skinColor, {
              hairStyle: pm.hairStyle,
            });
            this.entityGroup.add(cRig.group);
            this.companionRigs.set(pm.id, cRig);
          }
          cRig.group.visible = tbl.def.floor === sim.currentFloor;
          const faceAngle = Math.atan2((tbl.def.x - seat.x) * S, (tbl.def.y - seat.y) * S);
          this.animateRig(cRig, seat.x, seat.y, 0, false, true, faceAngle, [], false);
        }
      }
    }

    for (const [id, rig] of this.customerRigs.entries()) {
      if (!activeCustIds.has(id)) {
        this.entityGroup.remove(rig.group);
        this.customerRigs.delete(id);
      }
    }
    for (const [id, rig] of this.companionRigs.entries()) {
      if (!activeCompIds.has(id)) {
        this.entityGroup.remove(rig.group);
        this.companionRigs.delete(id);
      }
    }

    // Sync Staff (Dinesh, Arun, Gowthum, Raja inside Kitchen; Archana inside Cashier Booth!)
    for (const s of sim.staff) {
      let rig = this.staffRigs.get(s.def.id);
      if (!rig && s.hired) {
        const isChef =
          s.def.role === 'master_chef' ||
          s.def.role === 'bakery_chef' ||
          s.def.role === 'pizza_master' ||
          s.def.role === 'assistant_chef';
        rig = createCharRig(s.def.color, s.def.hairColor, '#e0ac69', {
          isChef,
          isWatchman: s.def.role === 'watchman',
          apronColor: s.def.apronColor,
          hairStyle: s.def.hairStyle,
        });
        this.entityGroup.add(rig.group);
        this.staffRigs.set(s.def.id, rig);
      }
      if (rig) {
        rig.group.visible = s.hired && s.floor === sim.currentFloor;
        const cats = s.carryingTray ? [s.carryingTray.category] : [];
        this.animateRig(
          rig,
          s.x,
          s.y,
          s.walkCycle,
          s.busyState !== 'idle' && s.busyState !== 'billing' && s.busyState !== 'cooking',
          false,
          s.def.role === 'cashier' || s.def.role === 'master_chef' ? Math.PI : null,
          cats,
          s.carryingWaste
        );
      }
    }

    // Smooth Portrait Follow Camera — glides RIGHT ALONG with owner Nikitha!
    const owner3 = to3D(sim.owner.x, sim.owner.y);
    const desiredTarget = new THREE.Vector3();
    const desiredPos = new THREE.Vector3();
    const isPortrait = h >= w;
    const aspect = Math.max(0.45, w / Math.max(1, h));

    if (this.cameraMode === 'follow' && sim.started) {
      desiredTarget.set(owner3.wx, 0.5, owner3.wz);
      desiredPos.set(
        owner3.wx + 0.5,
        isPortrait ? 15.8 : 13.5,
        owner3.wz + (isPortrait ? 13.2 : 12.2)
      );
    } else {
      const zoomFit = Math.max(1.0, 1.55 / aspect);
      desiredTarget.set(0, 0, 1.2);
      desiredPos.set(0, 27.5 * zoomFit, 24.5 * zoomFit);
    }

    this.camTarget.lerp(desiredTarget, 0.1);
    this.camPos.lerp(desiredPos, 0.1);
    this.camera.position.copy(this.camPos);
    this.camera.lookAt(this.camTarget);

    this.renderer.render(this.scene, this.camera);
    this.renderOverlay(sim, overlayCanvas, w, h);
  }

  private project(wx: number, wy: number, wz: number, w: number, h: number): { sx: number; sy: number; visible: boolean } {
    this.projVec.set(wx, wy, wz);
    this.projVec.project(this.camera);
    if (this.projVec.z > 1) return { sx: 0, sy: 0, visible: false };
    return {
      sx: (this.projVec.x * 0.5 + 0.5) * w,
      sy: (-this.projVec.y * 0.5 + 0.5) * h,
      visible: true,
    };
  }

  private renderOverlay(sim: CafeSimulation, canvas: HTMLCanvasElement, w: number, h: number): void {
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, w, h);

    const pill = (sx: number, sy: number, text: string, bg: string, fg: string, fontSize = 10, border?: string) => {
      ctx.save();
      ctx.font = `800 ${fontSize}px "Plus Jakarta Sans", sans-serif`;
      const tw = ctx.measureText(text).width + 12;
      const th = fontSize + 8;
      ctx.fillStyle = bg;
      ctx.beginPath();
      ctx.roundRect(sx - tw / 2, sy - th / 2, tw, th, 99);
      ctx.fill();
      if (border) {
        ctx.strokeStyle = border;
        ctx.lineWidth = 1.6;
        ctx.stroke();
      }
      ctx.fillStyle = fg;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(text, sx, sy + 0.5);
      ctx.restore();
    };

    if (sim.currentFloor === 'main') {
      const sign = this.project(0, 4.7, -WORLD_H * S / 2 + 0.65, w, h);
      if (sign.visible) {
        ctx.save();
        ctx.font = '700 22px "Cormorant Garamond", serif';
        ctx.textAlign = 'center';
        ctx.shadowColor = '#f43f5e';
        ctx.shadowBlur = 12;
        ctx.fillStyle = '#ffe4e6';
        ctx.fillText('BUNS N ROSES', sign.sx, sign.sy);
        ctx.restore();
      }
      const entS = this.project(0, 0.85, -WORLD_H * S / 2 + 1.5, w, h);
      if (entS.visible) pill(entS.sx, entS.sy, 'ENTRANCE ↓', 'rgba(159,18,57,0.9)', '#fef3c7', 9, '#fda4af');

      const krP = to3D(MAIN_ZONES.kitchenRoom.x, MAIN_ZONES.kitchenRoom.y);
      const krS = this.project(krP.wx, 2.35, krP.wz + 1.8, w, h);
      if (krS.visible) pill(krS.sx, krS.sy, '🍕 KITCHEN (Walk In)', 'rgba(190,18,60,0.9)', '#fff', 9.5, '#fda4af');

      const caP = to3D(MAIN_ZONES.cashierBooth.x, MAIN_ZONES.cashierBooth.y);
      const caS = this.project(caP.wx, 2.35, caP.wz + 1.8, w, h);
      if (caS.visible) pill(caS.sx, caS.sy, '💻 CASHIER (Walk In)', 'rgba(2,132,199,0.92)', '#fff', 9.5, '#bae6fd');

      const bnP = to3D(MAIN_ZONES.dustbin.x, MAIN_ZONES.dustbin.y);
      const bnS = this.project(bnP.wx, 1.8, bnP.wz, w, h);
      if (bnS.visible) pill(bnS.sx, bnS.sy, sim.owner.carryingWaste > 0 ? 'DROP BIN!' : 'TRASH', '#dc2626', '#fff', 9);

      const stP = to3D(MAIN_ZONES.stairs.x, MAIN_ZONES.stairs.y);
      const stS = this.project(stP.wx, 3.2, stP.wz, w, h);
      if (stS.visible) pill(stS.sx, stS.sy, sim.upstairsUnlocked ? 'Upstairs ↑' : 'Stairs (₹9k)', 'rgba(30,20,30,0.82)', '#fecdd3', 9);

      const skP = to3D(MAIN_ZONES.sakyaa.x, MAIN_ZONES.sakyaa.y);
      const skS = this.project(skP.wx, 2.6, skP.wz, w, h);
      if (skS.visible) pill(skS.sx, skS.sy, 'Sakyaa Textiles', 'rgba(30,41,59,0.75)', '#fde68a', 9);

      const cooking = sim.orders.find((o) => o.status === 'cooking');
      if (cooking) {
        const bar = this.project(krP.wx, 3.0, krP.wz - 1.5, w, h);
        if (bar.visible) {
          ctx.save();
          ctx.fillStyle = 'rgba(0,0,0,0.78)';
          ctx.beginPath();
          ctx.roundRect(bar.sx - 56, bar.sy - 9, 112, 18, 9);
          ctx.fill();
          ctx.fillStyle = '#fb7185';
          ctx.beginPath();
          ctx.roundRect(bar.sx - 54, bar.sy - 7, Math.max(6, 108 * cooking.cookProgress), 14, 7);
          ctx.fill();
          ctx.fillStyle = '#fff';
          ctx.font = '800 9px "Plus Jakarta Sans", sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(`${cooking.primaryCategory} #${cooking.assignedTableNumber}`, bar.sx, bar.sy);
          ctx.restore();
        }
      }
    }

    // Table labels (+ No., #1, WIPE, 😍 when eating!)
    for (const tb of sim.tables) {
      if (tb.def.floor !== sim.currentFloor) continue;
      const p3 = to3D(tb.def.x, tb.def.y);
      const sc = this.project(p3.wx, 1.85, p3.wz, w, h);
      if (!sc.visible) continue;

      if (tb.status === 'dirty') {
        pill(sc.sx, sc.sy - 16, 'WIPE 🧽', '#f59e0b', '#fff', 9.5);
      } else if (tb.status === 'eating') {
        ctx.save();
        ctx.font = '18px serif';
        ctx.textAlign = 'center';
        ctx.fillText('😍', sc.sx, sc.sy - 20);
        ctx.restore();
      }

      if (tb.assignedNumber !== null) {
        pill(sc.sx, sc.sy, `#${tb.assignedNumber}`, 'rgba(190,18,60,0.92)', '#fff', 10.5, '#fecdd3');
      } else if (tb.def.defaultLabel) {
        pill(sc.sx, sc.sy, `${tb.def.defaultLabel} (+No)`, 'rgba(30,41,59,0.82)', '#fff', 9);
      } else {
        pill(sc.sx, sc.sy, '+ No.', 'rgba(255,255,255,0.9)', '#334155', 9.5);
      }
    }

    // Customer leader bubbles (ORDER / ₹ BILL / 📖 / party count)
    for (const c of sim.customers) {
      if (c.floor !== sim.currentFloor) continue;
      const p3 = to3D(c.x, c.y);
      const s = this.project(p3.wx, 2.55, p3.wz, w, h);
      if (!s.visible) continue;

      if (c.state === 'reading_menu') pill(s.sx, s.sy, '📖', '#fef3c7', '#111', 10);
      else if (c.state === 'waiting_at_counter' || c.state === 'walking_to_counter')
        pill(s.sx, s.sy, `ORDER (${c.partySize}P)`, '#e11d48', '#fff', 8.5);
      else if (c.state === 'waiting_to_pay' || c.state === 'walking_to_pay')
        pill(s.sx, s.sy, '₹ BILL', '#0284c7', '#fff', 8.5);

      if (c.state === 'waiting_at_counter' || c.state === 'waiting_to_pay' || c.state === 'waiting_food') {
        const pct = Math.max(0, c.patience / c.maxPatience);
        ctx.fillStyle = 'rgba(0,0,0,0.72)';
        ctx.fillRect(s.sx - 14, s.sy + 11, 28, 4);
        ctx.fillStyle = pct > 0.55 ? '#10b981' : pct > 0.25 ? '#f59e0b' : '#ef4444';
        ctx.fillRect(s.sx - 13, s.sy + 12, 26 * pct, 2);
      }
    }

    // Staff names
    for (const st of sim.staff) {
      if (!st.hired || st.floor !== sim.currentFloor) continue;
      const p3 = to3D(st.x, st.y);
      const s = this.project(p3.wx, 2.3, p3.wz, w, h);
      if (s.visible) pill(s.sx, s.sy, st.def.name, 'rgba(15,23,42,0.84)', '#fde68a', 8.5);
    }

    // Owner Nikitha gold pill
    if (sim.owner.floor === sim.currentFloor) {
      const o3 = to3D(sim.owner.x, sim.owner.y);
      const s = this.project(o3.wx, 2.45, o3.wz, w, h);
      if (s.visible) pill(s.sx, s.sy, '★ Nikitha', '#be123c', '#fef08a', 9.5, '#fbbf24');
    }

    // Floating feedback text
    for (const f of sim.floatingTexts) {
      if (f.floor !== sim.currentFloor) continue;
      const p3 = to3D(f.x, f.y);
      const s = this.project(p3.wx, 2.7 + f.life * 1.4, p3.wz, w, h);
      if (!s.visible) continue;
      ctx.save();
      ctx.globalAlpha = Math.max(0, 1 - f.life / f.maxLife);
      ctx.font = `800 ${f.size ?? 14}px "Plus Jakarta Sans", sans-serif`;
      ctx.textAlign = 'center';
      ctx.lineWidth = 3.5;
      ctx.strokeStyle = 'rgba(0,0,0,0.85)';
      ctx.strokeText(f.text, s.sx, s.sy);
      ctx.fillStyle = f.color;
      ctx.fillText(f.text, s.sx, s.sy);
      ctx.restore();
    }
  }
}
