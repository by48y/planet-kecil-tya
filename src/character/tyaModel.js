import * as THREE from 'three';
import * as BufferGeometryUtils from 'three/addons/utils/BufferGeometryUtils.js';
import {
  createPainterlyTexture,
  createHeartSpriteTexture,
  createZzzSpriteTexture,
  createNoteSpriteTexture,
  createRadialGlowTexture,
  createHairTextures,
  createSparklyEyeTexture,
  createRosyBlushTexture,
} from '../world/textures.js';

function smoothstep(edge0, edge1, x) {
  const t = THREE.MathUtils.clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

/**
 * Builds the reference's plush, wide rounded chibi bob dome on top & sides,
 * flowing seamlessly downward past the shoulders into gentle, soft brown waves!
 */
function createReferenceWavyBrownHairGeometry(headRx, headRy, headRz) {
  const uSegs = 72;
  const wSegs = 46; // 0..30 outer hair surface, 31..46 rounded lower wave hem & inner volume lining
  const positions = [];
  const uvs = [];
  const indices = [];

  const maxAng = Math.PI * 0.68;

  function evalPoint(sNorm, wIdx) {
    const ang = sNorm * maxAng;
    const sinA = Math.sin(ang);
    const cosA = Math.cos(ang);

    const isOuter = wIdx <= 30;
    const v = isOuter
      ? wIdx / 30
      : Math.max(0.3, 1.0 - ((wIdx - 30) / (wSegs - 30)) * 0.7);

    let thicknessScale = 1.0;
    if (!isOuter) {
      const innerT = (wIdx - 30) / (wSegs - 30);
      thicknessScale = 1.0 - smoothstep(0.0, 0.36, innerT) * 0.145;
    }

    const edgeShorten = 1.0 - Math.pow(Math.abs(sNorm), 2.3) * 0.22;

    let y;
    let rx;
    let rz;

    if (v <= 0.44) {
      // Plush wide mushroom-bob upper dome (generous cute side fullness like reference!)
      const phi = (v / 0.44) * (Math.PI * 0.52);
      const sinP = Math.sin(phi);
      const cosP = Math.cos(phi);
      const sidePuff = 0.036 + 0.022 * sinP;
      const topIndent = phi < 0.32 ? -0.009 * Math.cos((phi / 0.32) * Math.PI * 0.5) : 0;
      y = cosP * (headRy + 0.03) + 0.01 + topIndent;
      rx = sinP * (headRx + sidePuff);
      rz = sinP * (headRz + 0.032 + 0.016 * sinP);
    } else {
      // Smooth shoulder-past extension with soft, gentle lower waves (zero tight curls!)
      const d = (v - 0.44) / 0.56;
      const baseRx = headRx + 0.058;
      const baseRz = headRz + 0.048;

      // Flares cleanly outside capelet & bell skirt (zero body penetration!)
      const flare = smoothstep(0.0, 0.7, d) * 0.044 + smoothstep(0.6, 1.0, d) * 0.024;
      const waveEnv = smoothstep(0.2, 1.0, d);
      const gentleWaveS = Math.sin(d * Math.PI * 2.1) * 0.016 * waveEnv;
      const softFlutes = Math.cos(sNorm * Math.PI * 4.5 + d * 1.4) * 0.013 * waveEnv;
      const tipTuck = -smoothstep(0.84, 1.0, d) * 0.016;

      rx = (baseRx + flare + gentleWaveS + softFlutes + tipTuck) * thicknessScale;
      rz = (baseRz + flare * 1.15 + gentleWaveS + softFlutes + tipTuck) * thicknessScale;

      const scallopedTips = Math.cos(sNorm * Math.PI * 4.5) * 0.013 * smoothstep(0.6, 1.0, d);
      y = -0.008 - d * 0.335 * edgeShorten + scallopedTips;
    }

    const sideSeal = !isOuter ? 1 : 1 - Math.pow(Math.max(0, Math.abs(sNorm) - 0.86) / 0.14, 2) * 0.08;
    const x = sinA * rx * sideSeal;
    const z = -cosA * rz * sideSeal - 0.006;

    return { x, y, z, v };
  }

  for (let w = 0; w <= wSegs; w++) {
    for (let u = 0; u <= uSegs; u++) {
      const sNorm = (u / uSegs) * 2 - 1;
      const pt = evalPoint(sNorm, w);
      positions.push(pt.x, pt.y, pt.z);
      uvs.push((u / uSegs) * 2.0, pt.v);
    }
  }

  const stride = uSegs + 1;
  for (let w = 0; w < wSegs; w++) {
    for (let u = 0; u < uSegs; u++) {
      const a = w * stride + u;
      const b = (w + 1) * stride + u;
      const c = (w + 1) * stride + (u + 1);
      const d = w * stride + (u + 1);
      indices.push(a, d, b, b, d, c);
    }
  }

  const rawGeo = new THREE.BufferGeometry();
  rawGeo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  rawGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  rawGeo.setIndex(indices);
  const geo = BufferGeometryUtils.mergeVertices(rawGeo, 1e-4);
  rawGeo.dispose();
  geo.computeVertexNormals();
  return geo;
}

/**
 * Thick, plush straight-across curved chibi bangs with the reference's cute subtle V-notch!
 */
function createReferencePlushBangsGeometry(headRx, headRy, headRz) {
  const uSegs = 46;
  const vSegs = 22;
  const positions = [];
  const uvs = [];
  const indices = [];

  const maxAng = Math.PI * 0.38;

  for (let vIdx = 0; vIdx <= vSegs; vIdx++) {
    const isOuter = vIdx <= 14;
    const t = isOuter ? vIdx / 14 : 1.0 - ((vIdx - 14) / (vSegs - 14)) * 0.34;
    const tuck = isOuter ? 1.0 : 1.0 - smoothstep(0, 1, (vIdx - 14) / (vSegs - 14)) * 0.095;

    for (let uIdx = 0; uIdx <= uSegs; uIdx++) {
      const s = (uIdx / uSegs) * 2 - 1;
      const ang = s * maxAng;

      // Single signature off-center V-notch + tiny secondary part crease just like final_step_33.png!
      const mainNotch = Math.exp(-Math.pow((s + 0.16) * 13.5, 2)) * 0.032;
      const microNotch = Math.exp(-Math.pow((s - 0.36) * 18.0, 2)) * 0.014;
      const sideCurve = Math.pow(Math.abs(s), 2.1) * 0.036;

      const bottomPhi = Math.PI * 0.455 - (mainNotch + microNotch) * 1.15 + sideCurve * 0.85;
      const phi = THREE.MathUtils.lerp(Math.PI * 0.035, bottomPhi, t);

      const sinP = Math.sin(phi);
      const cosP = Math.cos(phi);
      const puff = (0.03 + Math.sin(t * Math.PI) * 0.018) * tuck;

      const x = Math.sin(ang) * sinP * (headRx + puff + 0.012);
      const y = cosP * (headRy + 0.028) + 0.01;
      const z = Math.cos(ang) * sinP * (headRz + puff) - 0.003;

      positions.push(x, y, z);
      uvs.push(uIdx / uSegs, t * 0.42);
    }
  }

  const stride = uSegs + 1;
  for (let v = 0; v < vSegs; v++) {
    for (let u = 0; u < uSegs; u++) {
      const a = v * stride + u;
      const b = (v + 1) * stride + u;
      const c = (v + 1) * stride + (u + 1);
      const d = v * stride + (u + 1);
      indices.push(a, b, d, b, c, d);
    }
  }

  const rawGeo = new THREE.BufferGeometry();
  rawGeo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  rawGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  rawGeo.setIndex(indices);
  const geo = BufferGeometryUtils.mergeVertices(rawGeo, 1e-4);
  rawGeo.dispose();
  geo.computeVertexNormals();
  return geo;
}

/**
 * Thick, rounded cheek-cupping side lock (faithful to reference's plump cheek-hugging bob frame)
 * + smooth flowing wavy shoulder lock behind it!
 */
function createReferenceSideLocks(side, hairMat) {
  const group = new THREE.Group();

  // 1. Plump inward-curving cheek-hugger (root tucked seamlessly inside upper dome!)
  const cheekPts = [
    new THREE.Vector3(side * 0.135, 0.13, 0.068),
    new THREE.Vector3(side * 0.214, 0.02, 0.104),
    new THREE.Vector3(side * 0.212, -0.065, 0.116),
    new THREE.Vector3(side * 0.174, -0.132, 0.116),
  ];
  const cheekCurve = new THREE.CatmullRomCurve3(cheekPts);
  const cheekGeo = new THREE.TubeGeometry(cheekCurve, 20, 0.044, 12, false);
  const cPos = cheekGeo.attributes.position;
  const cUv = cheekGeo.attributes.uv;
  const center = new THREE.Vector3();
  for (let i = 0; i < cPos.count; i++) {
    const t = cUv.getX(i);
    cheekCurve.getPointAt(t, center);
    const rootEase = smoothstep(0.0, 0.28, t) * 0.48 + 0.52;
    const taper = rootEase * Math.pow(Math.max(0.18, 1 - Math.pow(t, 2.4)), 0.48);
    cPos.setXYZ(
      i,
      center.x + (cPos.getX(i) - center.x) * taper * 1.1,
      center.y + (cPos.getY(i) - center.y) * taper,
      center.z + (cPos.getZ(i) - center.z) * taper * 0.8
    );
    cUv.setXY(i, cUv.getY(i) * 0.4, 0.16 + t * 0.36);
  }
  cheekGeo.computeVertexNormals();
  const cheekMesh = new THREE.Mesh(cheekGeo, hairMat);
  cheekMesh.castShadow = true;
  group.add(cheekMesh);

  // 2. Smooth shoulder-past wavy side lock (root tucked cleanly inside dome, waving past shoulders!)
  const longPts = [
    new THREE.Vector3(side * 0.145, 0.115, 0.02),
    new THREE.Vector3(side * 0.222, 0.0, 0.046),
    new THREE.Vector3(side * 0.22, -0.095, 0.064),
    new THREE.Vector3(side * 0.206, -0.185, 0.08),
    new THREE.Vector3(side * 0.224, -0.26, 0.074),
    new THREE.Vector3(side * 0.198, -0.325, 0.088),
  ];
  const longCurve = new THREE.CatmullRomCurve3(longPts);
  const longGeo = new THREE.TubeGeometry(longCurve, 24, 0.041, 12, false);
  const lPos = longGeo.attributes.position;
  const lUv = longGeo.attributes.uv;
  for (let i = 0; i < lPos.count; i++) {
    const t = lUv.getX(i);
    longCurve.getPointAt(t, center);
    const rootEase = smoothstep(0.0, 0.24, t) * 0.45 + 0.55;
    const taper = rootEase * Math.pow(Math.max(0.1, 1 - Math.pow(t, 2.1)), 0.52);
    lPos.setXYZ(
      i,
      center.x + (lPos.getX(i) - center.x) * taper * 1.15,
      center.y + (lPos.getY(i) - center.y) * taper,
      center.z + (lPos.getZ(i) - center.z) * taper * 0.78
    );
    lUv.setXY(i, lUv.getY(i) * 0.45, 0.2 + t * 0.8);
  }
  longGeo.computeVertexNormals();
  const longMesh = new THREE.Mesh(longGeo, hairMat);
  longMesh.castShadow = true;
  group.add(longMesh);

  return group;
}

/**
 * Builds the reference's asymmetric draped poncho/capelet with a soft diagonal V-hem!
 */
function createReferencePonchoGeometry() {
  const rSegs = 36;
  const hSegs = 16;
  const positions = [];
  const uvs = [];
  const indices = [];

  for (let h = 0; h <= hSegs; h++) {
    const t = h / hSegs; // 0 at neck (y = 0.352) -> 1 at asymmetric hem
    for (let r = 0; r <= rSegs; r++) {
      const u = r / rSegs;
      const theta = u * Math.PI * 2;

      // Asymmetric handkerchief/poncho hem draping cleanly OUTSIDE the bell skirt (rad > skirtRad at every y!)
      const hemY = 0.155 - 0.028 * Math.cos(theta - 0.65);
      const topY = 0.354;
      const y = THREE.MathUtils.lerp(topY, hemY, t);

      const topRad = 0.096;
      const botRad = 0.198 + 0.012 * Math.cos(theta - 0.65);
      const rad = THREE.MathUtils.lerp(topRad, botRad, Math.pow(t, 0.78));

      positions.push(Math.sin(theta) * rad, y, Math.cos(theta) * rad);
      uvs.push(u, t);
    }
  }

  const stride = rSegs + 1;
  for (let h = 0; h < hSegs; h++) {
    for (let r = 0; r < rSegs; r++) {
      const a = h * stride + r;
      const b = (h + 1) * stride + r;
      const c = (h + 1) * stride + (r + 1);
      const d = h * stride + (r + 1);
      indices.push(a, b, d, b, c, d);
    }
  }

  const rawGeo = new THREE.BufferGeometry();
  rawGeo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  rawGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  rawGeo.setIndex(indices);
  const geo = BufferGeometryUtils.mergeVertices(rawGeo, 1e-4);
  rawGeo.dispose();
  geo.computeVertexNormals();
  return geo;
}

function evalMochiHeadRadius(nx, ny, nz, headRx, headRy, headRz) {
  // Wide, squished-pill plump baby-cheek mochi head matching reference proportions!
  const cheekZone =
    ny < 0.12 && ny > -0.78 && nz > -0.15
      ? Math.sin(THREE.MathUtils.clamp((0.12 - ny) / 0.9, 0, 1) * Math.PI) * 0.018
      : 0;
  return {
    x: nx * (headRx + cheekZone),
    y: ny * headRy,
    z: nz * (headRz + cheekZone * 0.48),
  };
}

function createFaceSurfacePatchGeometry(centerX, centerY, width, height, headRx, headRy, headRz, lift = 0.004) {
  const geo = new THREE.PlaneGeometry(width, height, 8, 8);
  const pos = geo.attributes.position;

  for (let i = 0; i < pos.count; i++) {
    const lx = centerX + pos.getX(i);
    const ly = centerY + pos.getY(i);
    const nx = lx / (headRx + 0.014);
    const ny = ly / headRy;
    const nz = Math.sqrt(Math.max(0.02, 1 - nx * nx - ny * ny));
    const surf = evalMochiHeadRadius(nx, ny, nz, headRx, headRy, headRz);
    pos.setXYZ(i, surf.x, surf.y, surf.z + lift);
  }
  geo.computeVertexNormals();
  return geo;
}

export function createTyaModel() {
  const root = new THREE.Group();
  root.name = 'tya_root';

  const bodyPivot = new THREE.Group();
  root.add(bodyPivot);

  const hitMesh = new THREE.Mesh(
    new THREE.CapsuleGeometry(0.3, 0.46, 4, 8),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  hitMesh.position.y = 0.38;
  hitMesh.userData = { isTya: true };
  root.add(hitMesh);

  // Soft circular contact shadow directly beneath floor-length bell skirt (like reference!)
  const shadowDisc = new THREE.Mesh(
    new THREE.CircleGeometry(0.24, 24),
    new THREE.MeshBasicMaterial({
      map: createRadialGlowTexture('rgba(28,18,38,0.44)', 'rgba(28,18,38,0.15)'),
      transparent: true,
      depthWrite: false,
    })
  );
  shadowDisc.rotation.x = -Math.PI / 2;
  shadowDisc.position.y = 0.01;
  root.add(shadowDisc);

  // --- Materials (Soft Matte Painterly Indie 3D Style) ---
  // Warm porcelain-cream natural skin (never greenish or harsh!)
  const skinMat = new THREE.MeshStandardMaterial({
    color: 0xfdebe0,
    roughness: 0.9,
    metalness: 0.0,
    emissive: new THREE.Color(0xffd2bf),
    emissiveIntensity: 0.16,
  });

  // Warm chestnut / milk-chocolate brown hair with fine painted strands & velvety soft sheen (no plastic pinpoint!)
  const hairTex = createHairTextures();
  const hairMat = new THREE.MeshPhysicalMaterial({
    map: hairTex.map,
    bumpMap: hairTex.bumpMap,
    bumpScale: 0.008,
    roughness: 0.68,
    metalness: 0.01,
    sheen: 0.85,
    sheenRoughness: 0.42,
    sheenColor: new THREE.Color(0xebb696),
  });

  // Sweet cottagecore outfit harmonizing with brown hair:
  // Warm mocha-cocoa poncho capelet + sweet dusty-berry-rose floor-length bell skirt + cream pointed collar!
  const ponchoCocoaMat = new THREE.MeshStandardMaterial({
    map: createPainterlyTexture(0x7c5a52, 0x967067, 0x5e423b, 211, 0.18),
    roughness: 0.91,
    metalness: 0.01,
    side: THREE.DoubleSide,
  });

  const skirtBerryMat = new THREE.MeshStandardMaterial({
    map: createPainterlyTexture(0xc9697e, 0xe38499, 0xa34d61, 222, 0.2),
    roughness: 0.91,
    metalness: 0.01,
  });

  const collarCreamMat = new THREE.MeshStandardMaterial({
    map: createPainterlyTexture(0xfff5e8, 0xffffff, 0xebd8c5, 233, 0.12),
    roughness: 0.92,
    metalness: 0.01,
  });

  const buttonMat = new THREE.MeshStandardMaterial({
    color: 0xf7dfc8,
    roughness: 0.85,
  });

  const shoeMat = new THREE.MeshStandardMaterial({
    color: 0x4f332c,
    roughness: 0.82,
  });

  // --- 1. Subtle Tucked Cute Little Feet under Floor-Length Bell Skirt ---
  // Hidden under the floor-length bell skirt while standing (matching reference!),
  // and peeking cutely only when she sits or takes big bouncy steps!
  function buildTuckedFoot(side = 1) {
    const legPivot = new THREE.Group();
    legPivot.position.set(side * 0.062, 0.095, 0);
    const foot = new THREE.Mesh(new THREE.SphereGeometry(0.036, 12, 10), shoeMat);
    foot.scale.set(0.95, 0.68, 1.25);
    foot.position.set(0, -0.068, 0.015);
    legPivot.add(foot);
    return legPivot;
  }

  const legL = buildTuckedFoot(-1);
  const legR = buildTuckedFoot(1);
  bodyPivot.add(legL, legR);

  // --- 2. Reference-Faithful Bell-Shaped Floor-Length Skirt + Draped Poncho + Pointed Two-Flap Collar ---
  const torsoGroup = new THREE.Group();
  bodyPivot.add(torsoGroup);

  // Wide bell-shaped floor-length skirt tucked cleanly inside poncho upper layer and flaring softly to ground
  const skirtPoints = [
    new THREE.Vector2(0.001, 0.016),
    new THREE.Vector2(0.208, 0.016),
    new THREE.Vector2(0.194, 0.088),
    new THREE.Vector2(0.166, 0.16),
    new THREE.Vector2(0.122, 0.265),
    new THREE.Vector2(0.08, 0.345),
    new THREE.Vector2(0.0, 0.348),
  ];
  const skirtMesh = new THREE.Mesh(new THREE.LatheGeometry(skirtPoints, 28), skirtBerryMat);
  skirtMesh.castShadow = true;
  skirtMesh.receiveShadow = true;
  torsoGroup.add(skirtMesh);

  // Asymmetric draped poncho capelet over upper torso
  const ponchoMesh = new THREE.Mesh(createReferencePonchoGeometry(), ponchoCocoaMat);
  ponchoMesh.castShadow = true;
  torsoGroup.add(ponchoMesh);

  // Two pointed cream Peter Pan collar flaps parting in a crisp front V + cute round button below!
  const collarL = new THREE.Mesh(new THREE.ConeGeometry(0.056, 0.11, 4), collarCreamMat);
  collarL.scale.set(1.0, 0.95, 0.26);
  collarL.position.set(-0.046, 0.332, 0.086);
  collarL.rotation.set(0.45, 0.25, Math.PI - 0.38);

  const collarR = new THREE.Mesh(new THREE.ConeGeometry(0.056, 0.11, 4), collarCreamMat);
  collarR.scale.set(1.0, 0.95, 0.26);
  collarR.position.set(0.046, 0.332, 0.086);
  collarR.rotation.set(0.45, -0.25, Math.PI + 0.38);

  const centerButton = new THREE.Mesh(new THREE.SphereGeometry(0.016, 12, 10), buttonMat);
  centerButton.scale.z = 0.6;
  centerButton.position.set(0, 0.286, 0.142);
  torsoGroup.add(collarL, collarR, centerButton);

  // --- 3. Reference-Faithful Detached Floating Round Sphere Hands! ---
  function buildFloatingHandRig(side = 1) {
    const armPivot = new THREE.Group();
    armPivot.position.set(side * 0.11, 0.33, 0.01);

    // No sleeve mesh — pure adorable floating cream sphere hand hovering beside her poncho!
    const hand = new THREE.Group();
    hand.position.set(side * 0.086, -0.105, 0.036);
    const sphereHand = new THREE.Mesh(new THREE.SphereGeometry(0.036, 16, 14), skinMat);
    sphereHand.castShadow = true;
    hand.add(sphereHand);

    armPivot.add(hand);
    return { armPivot, hand };
  }

  const leftArmRig = buildFloatingHandRig(-1);
  const rightArmRig = buildFloatingHandRig(1);
  const armL = leftArmRig.armPivot;
  const armR = rightArmRig.armPivot;
  const handL = leftArmRig.hand;
  const handR = rightArmRig.hand;
  bodyPivot.add(armL, armR);

  // --- 4. Oversized Squished-Mochi Chibi Head & Reference Minimalist Face (center y = 0.505) ---
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 0.505, 0);
  bodyPivot.add(headGroup);

  const headRx = 0.198;
  const headRy = 0.168;
  const headRz = 0.178;

  const headGeo = new THREE.SphereGeometry(1, 40, 32);
  const hPos = headGeo.attributes.position;
  for (let i = 0; i < hPos.count; i++) {
    const pt = evalMochiHeadRadius(hPos.getX(i), hPos.getY(i), hPos.getZ(i), headRx, headRy, headRz);
    hPos.setXYZ(i, pt.x, pt.y, pt.z);
  }
  headGeo.computeVertexNormals();

  const headMesh = new THREE.Mesh(headGeo, skinMat);
  headMesh.castShadow = true;
  headMesh.userData = { isTya: true };
  headGroup.add(headMesh);

  // Minimalist Reference Face: Simple Black Line/Oval Eyes + Soft Blush + Small Mouth (NO nose sphere!)
  const faceGroup = new THREE.Group();
  headGroup.add(faceGroup);

  const eyeTexOpenL = createSparklyEyeTexture('left', 'open');
  const eyeTexOpenR = createSparklyEyeTexture('right', 'open');
  const eyeTexWideL = createSparklyEyeTexture('left', 'wide');
  const eyeTexWideR = createSparklyEyeTexture('right', 'wide');
  const eyeTexHappyL = createSparklyEyeTexture('left', 'happy');
  const eyeTexHappyR = createSparklyEyeTexture('right', 'happy');
  const eyeTexSleepL = createSparklyEyeTexture('left', 'sleep');
  const eyeTexSleepR = createSparklyEyeTexture('right', 'sleep');

  const eyeMatL = new THREE.MeshBasicMaterial({
    map: eyeTexOpenL,
    transparent: true,
    depthWrite: false,
  });
  const eyeMatR = new THREE.MeshBasicMaterial({
    map: eyeTexOpenR,
    transparent: true,
    depthWrite: false,
  });

  const eyePatchL = new THREE.Mesh(
    createFaceSurfacePatchGeometry(-0.072, -0.026, 0.098, 0.092, headRx, headRy, headRz, 0.004),
    eyeMatL
  );
  const eyePatchR = new THREE.Mesh(
    createFaceSurfacePatchGeometry(0.072, -0.026, 0.098, 0.092, headRx, headRy, headRz, 0.004),
    eyeMatR
  );
  eyePatchL.renderOrder = 2;
  eyePatchR.renderOrder = 2;
  faceGroup.add(eyePatchL, eyePatchR);

  // Soft pastel peach-rose oval blush marks placed low on outer cheeks
  const blushMat = new THREE.MeshBasicMaterial({
    map: createRosyBlushTexture(),
    transparent: true,
    opacity: 0.85,
    depthWrite: false,
  });
  const blushL = new THREE.Mesh(
    createFaceSurfacePatchGeometry(-0.114, -0.064, 0.084, 0.052, headRx, headRy, headRz, 0.003),
    blushMat
  );
  const blushR = new THREE.Mesh(
    createFaceSurfacePatchGeometry(0.114, -0.064, 0.084, 0.052, headRx, headRy, headRz, 0.003),
    blushMat
  );
  blushL.renderOrder = 1;
  blushR.renderOrder = 1;
  faceGroup.add(blushL, blushR);

  // Tiny minimalist dark charcoal line mouth (plus small cute speaking 'o' dot!)
  const mouthDarkMat = new THREE.MeshBasicMaterial({ color: 0x211718 });
  const mouthSmile = new THREE.Mesh(
    new THREE.TorusGeometry(0.0125, 0.0032, 6, 14, Math.PI * 0.78),
    mouthDarkMat
  );
  mouthSmile.position.set(0, -0.064, headRz + 0.0035);
  mouthSmile.rotation.z = Math.PI * 1.11;

  const mouthOpenDot = new THREE.Mesh(new THREE.SphereGeometry(0.0105, 12, 10), mouthDarkMat);
  mouthOpenDot.scale.set(0.95, 1.1, 0.38);
  mouthOpenDot.position.set(0, -0.068, headRz + 0.0035);
  mouthOpenDot.visible = false;

  faceGroup.add(mouthSmile, mouthOpenDot);

  // --- 5. Reference-Shaped Plush Upper Bob Dome + Long Soft Wavy Chestnut-Brown Hair ---
  const hairRoot = new THREE.Group();
  headGroup.add(hairRoot);

  const hairFlowGroup = new THREE.Group();
  const hairMantleMesh = new THREE.Mesh(
    createReferenceWavyBrownHairGeometry(headRx, headRy, headRz),
    hairMat
  );
  hairMantleMesh.castShadow = true;
  hairMantleMesh.receiveShadow = true;
  hairFlowGroup.add(hairMantleMesh);
  hairRoot.add(hairFlowGroup);

  const bangsMesh = new THREE.Mesh(
    createReferencePlushBangsGeometry(headRx, headRy, headRz),
    hairMat
  );
  bangsMesh.castShadow = true;
  hairRoot.add(bangsMesh);

  const sideLockL = createReferenceSideLocks(-1, hairMat);
  const sideLockR = createReferenceSideLocks(1, hairMat);
  hairRoot.add(sideLockL, sideLockR);

  // --- 6. Held Interactive Props ---
  const wateringCan = new THREE.Group();
  const canMat = new THREE.MeshStandardMaterial({ color: 0x82cef9, roughness: 0.72 });
  const canTrimMat = new THREE.MeshStandardMaterial({ color: 0xfff5e4, roughness: 0.8 });
  const canBody = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.058, 0.088, 12), canMat);
  const canSpout = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.018, 0.088, 8), canTrimMat);
  canSpout.position.set(0, 0.018, 0.066);
  canSpout.rotation.x = Math.PI * 0.34;
  const canHandle = new THREE.Mesh(new THREE.TorusGeometry(0.035, 0.007, 6, 12), canTrimMat);
  canHandle.position.set(0, 0.026, -0.038);
  canHandle.rotation.y = Math.PI / 2;
  wateringCan.add(canBody, canSpout, canHandle);
  wateringCan.position.set(0.01, -0.015, 0.065);
  wateringCan.visible = false;
  handR.add(wateringCan);

  const mapleLeaf = new THREE.Group();
  const leafMat = new THREE.MeshStandardMaterial({
    color: 0xe63b2e,
    emissive: new THREE.Color(0x9e1c14),
    emissiveIntensity: 0.16,
    roughness: 0.78,
    side: THREE.DoubleSide,
  });
  [-0.95, -0.48, 0, 0.48, 0.95].forEach((ang, idx) => {
    const len = idx === 2 ? 0.125 : idx === 1 || idx === 3 ? 0.1 : 0.074;
    const lobe = new THREE.Mesh(new THREE.ConeGeometry(0.034, len, 4), leafMat);
    lobe.scale.z = 0.18;
    lobe.position.set(Math.sin(ang) * len * 0.42, Math.cos(ang) * len * 0.42 + 0.04, 0);
    lobe.rotation.z = -ang;
    mapleLeaf.add(lobe);
  });
  const leafStem = new THREE.Mesh(
    new THREE.CylinderGeometry(0.005, 0.006, 0.06, 5),
    new THREE.MeshBasicMaterial({ color: 0x6b231b })
  );
  leafStem.position.y = -0.01;
  mapleLeaf.add(leafStem);
  mapleLeaf.position.set(0, 0.28, 0.22);
  mapleLeaf.visible = false;
  bodyPivot.add(mapleLeaf);

  const snackProp = new THREE.Group();
  const cakeBase = new THREE.Mesh(
    new THREE.CylinderGeometry(0.048, 0.044, 0.044, 12),
    new THREE.MeshStandardMaterial({ color: 0xfff1d6, roughness: 0.85 })
  );
  const frosting = new THREE.Mesh(
    new THREE.CylinderGeometry(0.05, 0.05, 0.016, 12),
    new THREE.MeshStandardMaterial({ color: 0xff9ebb, roughness: 0.78 })
  );
  frosting.position.y = 0.022;
  const berry = new THREE.Mesh(
    new THREE.ConeGeometry(0.018, 0.03, 8),
    new THREE.MeshStandardMaterial({ color: 0xff476f, roughness: 0.7 })
  );
  berry.position.y = 0.042;
  snackProp.add(cakeBase, frosting, berry);
  snackProp.position.set(0, 0.27, 0.18);
  snackProp.visible = false;
  bodyPivot.add(snackProp);

  // --- 7. Cute Miniature Pastel Rocket ---
  const rocketGroup = new THREE.Group();
  rocketGroup.visible = false;
  const rocketBodyMat = new THREE.MeshStandardMaterial({
    map: createPainterlyTexture(0xfff5ec, 0xffffff, 0xf2d9c9, 77, 0.14),
    roughness: 0.78,
  });
  const rocketAccentMat = new THREE.MeshStandardMaterial({ color: 0xff7fa5, roughness: 0.75 });
  const rocketGlassMat = new THREE.MeshStandardMaterial({
    color: 0x9be8ff,
    emissive: new THREE.Color(0x56c8f5),
    emissiveIntensity: 0.35,
    roughness: 0.25,
    transparent: true,
    opacity: 0.78,
  });

  const hull = new THREE.Mesh(new THREE.CapsuleGeometry(0.32, 0.38, 10, 18), rocketBodyMat);
  hull.position.y = 0.52;
  const noseCone = new THREE.Mesh(new THREE.ConeGeometry(0.31, 0.34, 18), rocketAccentMat);
  noseCone.position.y = 0.96;
  const portholeRim = new THREE.Mesh(new THREE.TorusGeometry(0.155, 0.026, 8, 20), rocketAccentMat);
  portholeRim.position.set(0, 0.58, 0.29);
  const porthole = new THREE.Mesh(new THREE.SphereGeometry(0.145, 14, 10), rocketGlassMat);
  porthole.scale.z = 0.45;
  porthole.position.set(0, 0.58, 0.29);

  for (let f = 0; f < 3; f++) {
    const ang = (f / 3) * Math.PI * 2;
    const fin = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.26, 0.22), rocketAccentMat);
    fin.position.set(Math.sin(ang) * 0.33, 0.24, Math.cos(ang) * 0.33);
    fin.rotation.y = ang;
    rocketGroup.add(fin);
  }

  const flameMesh = new THREE.Mesh(
    new THREE.ConeGeometry(0.19, 0.42, 12),
    new THREE.MeshBasicMaterial({ color: 0xffbe55, transparent: true, opacity: 0.9 })
  );
  flameMesh.rotation.x = Math.PI;
  flameMesh.position.y = -0.02;
  rocketGroup.add(hull, noseCone, portholeRim, porthole, flameMesh);
  root.add(rocketGroup);

  // --- 8. Emote & Water Droplet VFX Pool ---
  const vfxGroup = new THREE.Group();
  root.add(vfxGroup);
  const heartTex = createHeartSpriteTexture();
  const zzzTex = createZzzSpriteTexture();
  const noteTex = createNoteSpriteTexture();
  const glowTex = createRadialGlowTexture('rgba(160,235,255,1)', 'rgba(110,205,255,0.45)');
  const activeSprites = [];

  function spawnEmote(type = 'heart', count = 1) {
    const tex =
      type === 'zzz' ? zzzTex : type === 'note' ? noteTex : type === 'water' ? glowTex : heartTex;
    for (let i = 0; i < count; i++) {
      const mat = new THREE.SpriteMaterial({
        map: tex,
        transparent: true,
        opacity: 0.95,
        depthWrite: false,
      });
      const sp = new THREE.Sprite(mat);
      if (type === 'water') {
        sp.position.set(0.14 + (Math.random() - 0.5) * 0.14, 0.26, 0.24 + Math.random() * 0.14);
        sp.scale.setScalar(0.08 + Math.random() * 0.05);
        sp.userData = {
          vel: new THREE.Vector3((Math.random() - 0.5) * 0.25, -0.45 - Math.random() * 0.2, 0.28),
          life: 0.55,
          maxLife: 0.55,
        };
      } else {
        sp.position.set((Math.random() - 0.5) * 0.34, 0.74 + Math.random() * 0.14, (Math.random() - 0.5) * 0.2);
        const s = type === 'zzz' ? 0.15 : 0.18 + Math.random() * 0.07;
        sp.scale.setScalar(s);
        sp.userData = {
          vel: new THREE.Vector3((Math.random() - 0.5) * 0.18, 0.38 + Math.random() * 0.16, 0),
          life: 1.25,
          maxLife: 1.25,
        };
      }
      vfxGroup.add(sp);
      activeSprites.push(sp);
    }
  }

  function updateVfx(dt) {
    for (let i = activeSprites.length - 1; i >= 0; i--) {
      const sp = activeSprites[i];
      sp.userData.life -= dt;
      if (sp.userData.life <= 0) {
        vfxGroup.remove(sp);
        sp.material.dispose();
        activeSprites.splice(i, 1);
        continue;
      }
      sp.position.addScaledVector(sp.userData.vel, dt);
      const t = sp.userData.life / sp.userData.maxLife;
      sp.material.opacity = Math.min(1, t * 1.4);
    }
  }

  // --- Minimalist Reference Face Expression & Mouth Sync ---
  let currentExpression = 'happy';
  let blinkTimer = 2.8;
  let blinkRemaining = 0;
  let speakingTimer = 0;
  let syllableOpenBoost = 0;

  function setExpression(expr) {
    currentExpression = expr || 'happy';
  }

  function triggerSpeakAnimation(durationSec = 2.0) {
    speakingTimer = Math.max(speakingTimer, durationSec);
  }

  function pulseSyllableMouth(strength = 1.0) {
    syllableOpenBoost = Math.max(syllableOpenBoost, strength);
  }

  function updateFace(dt, elapsed) {
    if (blinkRemaining > 0) {
      blinkRemaining -= dt;
    } else {
      blinkTimer -= dt;
      if (blinkTimer <= 0) {
        blinkRemaining = 0.12;
        blinkTimer = 2.7 + Math.random() * 2.8;
      }
    }

    if (speakingTimer > 0) speakingTimer -= dt;
    if (syllableOpenBoost > 0) syllableOpenBoost = Math.max(0, syllableOpenBoost - dt * 11);

    const isSleep = currentExpression === 'sleep' || currentExpression === 'sleepy';
    const isSmileArch = currentExpression === 'loved' || currentExpression === 'excited';
    const isWide = currentExpression === 'surprised';
    const isBlink = blinkRemaining > 0 && !isSleep && !isSmileArch;

    if (isSleep || isBlink) {
      eyeMatL.map = eyeTexSleepL;
      eyeMatR.map = eyeTexSleepR;
    } else if (isSmileArch) {
      eyeMatL.map = eyeTexHappyL;
      eyeMatR.map = eyeTexHappyR;
    } else if (isWide) {
      eyeMatL.map = eyeTexWideL;
      eyeMatR.map = eyeTexWideR;
    } else {
      // Iconic horizontal-bar + matte black pupil eye from reference!
      eyeMatL.map = eyeTexOpenL;
      eyeMatR.map = eyeTexOpenR;
    }

    const targetBlush = isSmileArch ? 0.96 : 0.82;
    blushMat.opacity += (targetBlush - blushMat.opacity) * Math.min(1, dt * 6);

    const waveTalk = speakingTimer > 0 && Math.sin(elapsed * 19) > -0.1;
    const isMouthOpen = syllableOpenBoost > 0.15 || waveTalk || isWide;

    if (isMouthOpen) {
      mouthOpenDot.visible = true;
      mouthSmile.visible = false;
      const openAmt =
        syllableOpenBoost > 0.15
          ? 0.65 + syllableOpenBoost * 0.6
          : waveTalk
          ? 0.6 + Math.abs(Math.sin(elapsed * 19)) * 0.6
          : 1.0;
      mouthOpenDot.scale.set(0.92, openAmt, 0.38);
    } else {
      mouthOpenDot.visible = false;
      mouthSmile.visible = true;
    }
  }

  return {
    root,
    bodyPivot,
    torsoGroup,
    headGroup,
    hairFlowGroup,
    sideLockL,
    sideLockR,
    armL,
    armR,
    handL,
    handR,
    legL,
    legR,
    wateringCan,
    mapleLeaf,
    snackProp,
    rocketGroup,
    flameMesh,
    hitMesh,
    shadowDisc,
    setExpression,
    triggerSpeakAnimation,
    pulseSyllableMouth,
    spawnEmote,
    updateFace,
    updateVfx,
  };
}
