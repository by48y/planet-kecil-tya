import * as THREE from 'three';
import {
  createPainterlyTexture,
  createHeartSpriteTexture,
  createZzzSpriteTexture,
  createNoteSpriteTexture,
  createRadialGlowTexture,
} from '../world/textures.js';

/**
 * Builds Tya's 3D chibi model with soft matte painterly clay aesthetics
 * (matching the cozy indie 3D reference bar) and Tya's signature curly
 * charcoal-black hair with warm chestnut-brown highlights & curls.
 */
export function createTyaModel() {
  const root = new THREE.Group();
  root.name = 'tya_root';

  // Visual pivot for squash & stretch, jump, sit, sleep
  const bodyPivot = new THREE.Group();
  root.add(bodyPivot);

  // Invisible generous touch/click hitbox for mobile & desktop petting
  const hitMesh = new THREE.Mesh(
    new THREE.CapsuleGeometry(0.3, 0.45, 4, 8),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  hitMesh.position.y = 0.42;
  hitMesh.userData = { isTya: true };
  root.add(hitMesh);

  // Soft contact ground shadow disc under Tya's dress
  const shadowDisc = new THREE.Mesh(
    new THREE.CircleGeometry(0.25, 24),
    new THREE.MeshBasicMaterial({
      map: createRadialGlowTexture('rgba(28,18,38,0.46)', 'rgba(28,18,38,0.18)'),
      transparent: true,
      depthWrite: false,
    })
  );
  shadowDisc.rotation.x = -Math.PI / 2;
  shadowDisc.position.y = 0.012;
  root.add(shadowDisc);

  // --- Materials (Soft matte painterly storybook look) ---
  const skinMat = new THREE.MeshStandardMaterial({
    map: createPainterlyTexture(0xfff1e4, 0xfffaf4, 0xf2d6c4, 11, 0.09),
    roughness: 0.92,
    metalness: 0.01,
    emissive: new THREE.Color(0x361f1a),
    emissiveIntensity: 0.05,
  });

  const hairBlackMat = new THREE.MeshStandardMaterial({
    map: createPainterlyTexture(0x231f29, 0x383142, 0x141118, 22, 0.2),
    roughness: 0.89,
    metalness: 0.03,
  });

  // Warm chestnut/caramel brown curly accents in Tya's hair!
  const hairBrownMat = new THREE.MeshStandardMaterial({
    map: createPainterlyTexture(0x87543c, 0xa86c4f, 0x5c3624, 33, 0.22),
    roughness: 0.87,
    metalness: 0.03,
  });

  const skirtMat = new THREE.MeshStandardMaterial({
    map: createPainterlyTexture(0xeb7fa5, 0xff9ec0, 0xc45b82, 44, 0.22),
    roughness: 0.9,
    metalness: 0.02,
  });

  const cloakMat = new THREE.MeshStandardMaterial({
    map: createPainterlyTexture(0x877299, 0xa38cb5, 0x675478, 55, 0.22),
    roughness: 0.91,
    metalness: 0.02,
  });

  const collarMat = new THREE.MeshStandardMaterial({
    color: 0xfff7ed,
    roughness: 0.92,
  });

  const claspMat = new THREE.MeshStandardMaterial({
    color: 0xff8da1,
    roughness: 0.82,
  });

  const bobbleMat = new THREE.MeshStandardMaterial({
    color: 0xffad85,
    roughness: 0.78,
  });

  const shoeMat = new THREE.MeshStandardMaterial({
    color: 0x5e4152,
    roughness: 0.85,
  });

  const darkFeatureMat = new THREE.MeshBasicMaterial({ color: 0x211922 });
  const blushMat = new THREE.MeshBasicMaterial({
    color: 0xff9b96,
    transparent: true,
    opacity: 0.68,
  });

  // --- 1. Shoes (subtle cute rounded tips peeking beneath dress hem) ---
  const footL = new THREE.Mesh(new THREE.SphereGeometry(0.048, 10, 8), shoeMat);
  footL.scale.set(0.95, 0.65, 1.35);
  footL.position.set(-0.075, 0.028, 0.04);
  const footR = footL.clone();
  footR.position.x = 0.075;
  bodyPivot.add(footL, footR);

  // --- 2. Torso: Bell-Shaped Pastel Skirt + Cozy Capelet Cloak + Peter Pan Collar ---
  const torsoGroup = new THREE.Group();
  bodyPivot.add(torsoGroup);

  // Bell skirt (lathe curve for soft storybook drape)
  const skirtPoints = [
    new THREE.Vector2(0.001, 0.02),
    new THREE.Vector2(0.225, 0.02),
    new THREE.Vector2(0.215, 0.11),
    new THREE.Vector2(0.18, 0.23),
    new THREE.Vector2(0.125, 0.36),
    new THREE.Vector2(0.0, 0.37),
  ];
  const skirtGeo = new THREE.LatheGeometry(skirtPoints, 24);
  const skirtMesh = new THREE.Mesh(skirtGeo, skirtMat);
  skirtMesh.castShadow = true;
  skirtMesh.receiveShadow = true;
  torsoGroup.add(skirtMesh);

  // Cozy A-line poncho capelet over upper dress
  const cloakPoints = [
    new THREE.Vector2(0.205, 0.175),
    new THREE.Vector2(0.185, 0.25),
    new THREE.Vector2(0.145, 0.34),
    new THREE.Vector2(0.095, 0.385),
    new THREE.Vector2(0.0, 0.39),
  ];
  const cloakGeo = new THREE.LatheGeometry(cloakPoints, 24);
  const cloakMesh = new THREE.Mesh(cloakGeo, cloakMat);
  cloakMesh.castShadow = true;
  torsoGroup.add(cloakMesh);

  // Cream pointed Peter Pan two-flap collar + coral-berry clasp
  const collarL = new THREE.Mesh(new THREE.SphereGeometry(0.088, 12, 8), collarMat);
  collarL.scale.set(1.05, 0.24, 1.18);
  collarL.position.set(-0.058, 0.375, 0.045);
  collarL.rotation.set(0.32, -0.25, -0.22);

  const collarR = new THREE.Mesh(new THREE.SphereGeometry(0.088, 12, 8), collarMat);
  collarR.scale.set(1.05, 0.24, 1.18);
  collarR.position.set(0.058, 0.375, 0.045);
  collarR.rotation.set(0.32, 0.25, 0.22);

  const clasp = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.036, 0.025), claspMat);
  clasp.position.set(0, 0.335, 0.135);
  clasp.rotation.x = -0.28;
  torsoGroup.add(collarL, collarR, clasp);

  // --- 3. Chibi Head & Expressive Face ---
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 0.535, 0);
  bodyPivot.add(headGroup);

  // Squished pill-oval chibi head
  const headMesh = new THREE.Mesh(new THREE.SphereGeometry(0.185, 28, 22), skinMat);
  headMesh.scale.set(1.13, 0.97, 1.04);
  headMesh.castShadow = true;
  headMesh.userData = { isTya: true };
  headGroup.add(headMesh);

  // Cute tiny ears
  const earL = new THREE.Mesh(new THREE.SphereGeometry(0.036, 10, 8), skinMat);
  earL.position.set(-0.198, -0.015, 0);
  const earR = earL.clone();
  earR.position.x = 0.198;
  headGroup.add(earL, earR);

  // Face Rig Container positioned cleanly on front surface of head
  const faceGroup = new THREE.Group();
  headGroup.add(faceGroup);

  // Open Oval Eyes (matte charcoal-dark, expressive eyelid & scale control)
  const eyeOpenGroup = new THREE.Group();
  faceGroup.add(eyeOpenGroup);

  const eyeGeo = new THREE.SphereGeometry(0.029, 14, 12);
  const eyeL = new THREE.Mesh(eyeGeo, darkFeatureMat);
  eyeL.scale.set(1.02, 1.16, 0.36);
  eyeL.position.set(-0.072, -0.012, 0.183);

  const eyeR = eyeL.clone();
  eyeR.position.x = 0.072;
  eyeOpenGroup.add(eyeL, eyeR);

  // Subtle soft eye glint (tiny warm starlight speck — keeps matte charm while feeling alive)
  const glintMat = new THREE.MeshBasicMaterial({ color: 0xfff8f0 });
  const glintL = new THREE.Mesh(new THREE.SphereGeometry(0.0065, 6, 6), glintMat);
  glintL.position.set(-0.063, 0.0, 0.194);
  const glintR = glintL.clone();
  glintR.position.x = 0.081;
  eyeOpenGroup.add(glintL, glintR);

  // Expressive Upper Eyelid / Brow Bars (for smug half-lids, sleepy lids, or cute pouty tilt!)
  const browGeo = new THREE.BoxGeometry(0.068, 0.016, 0.02);
  const browL = new THREE.Mesh(browGeo, darkFeatureMat);
  browL.position.set(-0.072, 0.028, 0.186);
  const browR = new THREE.Mesh(browGeo, darkFeatureMat);
  browR.position.set(0.072, 0.028, 0.186);
  faceGroup.add(browL, browR);

  // Happy / Petted / Sleeping Curved Crescent Eyes (^ ^ or ︶ ︶)
  const crescentGeo = new THREE.TorusGeometry(0.026, 0.0065, 6, 14, Math.PI * 0.85);
  const happyEyeL = new THREE.Mesh(crescentGeo, darkFeatureMat);
  happyEyeL.position.set(-0.072, -0.014, 0.186);
  happyEyeL.rotation.z = Math.PI * 0.075;
  happyEyeL.visible = false;

  const happyEyeR = new THREE.Mesh(crescentGeo, darkFeatureMat);
  happyEyeR.position.set(0.072, -0.014, 0.186);
  happyEyeR.rotation.z = Math.PI * 0.075;
  happyEyeR.visible = false;
  faceGroup.add(happyEyeL, happyEyeR);

  // Rosy Pastel Peach-Pink Cheek Blush Ovals
  const blushGeo = new THREE.SphereGeometry(0.032, 12, 8);
  const blushL = new THREE.Mesh(blushGeo, blushMat);
  blushL.scale.set(1.22, 0.72, 0.25);
  blushL.position.set(-0.112, -0.046, 0.168);

  const blushR = blushL.clone();
  blushR.position.x = 0.112;
  faceGroup.add(blushL, blushR);

  // Mouth Variants (smile curve, speaking/curious 'o' dot, cheerful open laugh)
  const mouthSmile = new THREE.Mesh(
    new THREE.TorusGeometry(0.016, 0.0045, 6, 12, Math.PI * 0.85),
    darkFeatureMat
  );
  mouthSmile.position.set(0, -0.045, 0.188);
  mouthSmile.rotation.z = Math.PI * 1.08;

  const mouthDot = new THREE.Mesh(new THREE.SphereGeometry(0.012, 10, 8), darkFeatureMat);
  mouthDot.scale.set(0.95, 1.15, 0.45);
  mouthDot.position.set(0, -0.052, 0.189);
  mouthDot.visible = false;

  const mouthHappyOpen = new THREE.Mesh(
    new THREE.SphereGeometry(0.019, 10, 8),
    new THREE.MeshBasicMaterial({ color: 0xd96b7e })
  );
  mouthHappyOpen.scale.set(1.15, 0.85, 0.38);
  mouthHappyOpen.position.set(0, -0.052, 0.188);
  mouthHappyOpen.visible = false;

  faceGroup.add(mouthSmile, mouthDot, mouthHappyOpen);

  // --- 4. Tya's Voluminous Curly Black Hair with Chestnut-Brown Highlights! ---
  const hairGroup = new THREE.Group();
  headGroup.add(hairGroup);

  // Back & upper crown cap
  const hairCap = new THREE.Mesh(new THREE.SphereGeometry(0.196, 24, 18), hairBlackMat);
  hairCap.scale.set(1.14, 1.0, 1.06);
  hairCap.position.set(0, 0.022, -0.022);
  hairCap.castShadow = true;
  hairGroup.add(hairCap);

  // Fluffy back curls draping behind neck
  const backCurlOffsets = [
    [-0.15, -0.06, -0.11, 0.085, false],
    [-0.08, -0.09, -0.14, 0.088, true],
    [0.0, -0.1, -0.15, 0.092, false],
    [0.08, -0.09, -0.14, 0.088, true],
    [0.15, -0.06, -0.11, 0.085, false],
  ];
  for (const [x, y, z, r, isBrown] of backCurlOffsets) {
    const puff = new THREE.Mesh(
      new THREE.SphereGeometry(r, 12, 10),
      isBrown ? hairBrownMat : hairBlackMat
    );
    puff.position.set(x, y, z);
    puff.castShadow = true;
    hairGroup.add(puff);
  }

  // Softly parted wavy/curly bangs across forehead (charcoal-black + warm brown accent lock!)
  const bangSpecs = [
    { pos: [-0.115, 0.095, 0.135], r: 0.072, scale: [1.05, 0.88, 0.85], brown: false },
    { pos: [-0.048, 0.105, 0.152], r: 0.068, scale: [0.95, 0.92, 0.82], brown: true },
    { pos: [0.038, 0.108, 0.152], r: 0.07, scale: [1.02, 0.9, 0.82], brown: false },
    { pos: [0.112, 0.094, 0.135], r: 0.074, scale: [1.06, 0.88, 0.85], brown: true },
    { pos: [0.0, 0.142, 0.115], r: 0.082, scale: [1.25, 0.78, 0.9], brown: false },
  ];
  for (const b of bangSpecs) {
    const m = new THREE.Mesh(
      new THREE.SphereGeometry(b.r, 12, 10),
      b.brown ? hairBrownMat : hairBlackMat
    );
    m.position.set(...b.pos);
    m.scale.set(...b.scale);
    m.castShadow = true;
    hairGroup.add(m);
  }

  // Bouncy inward-curling cheek ringlets framing both sides of face
  const cheekLockL = new THREE.Group();
  const cheekLockR = new THREE.Group();
  const lockChain = [
    { pos: [-0.195, 0.045, 0.075], r: 0.068, brown: false },
    { pos: [-0.205, -0.02, 0.088], r: 0.062, brown: true },
    { pos: [-0.182, -0.078, 0.102], r: 0.05, brown: false },
    { pos: [-0.152, -0.108, 0.112], r: 0.036, brown: true },
  ];
  for (const c of lockChain) {
    const pL = new THREE.Mesh(
      new THREE.SphereGeometry(c.r, 11, 9),
      c.brown ? hairBrownMat : hairBlackMat
    );
    pL.position.set(...c.pos);
    cheekLockL.add(pL);

    const pR = new THREE.Mesh(
      new THREE.SphereGeometry(c.r, 11, 9),
      c.brown ? hairBrownMat : hairBlackMat
    );
    pR.position.set(-c.pos[0], c.pos[1], c.pos[2]);
    cheekLockR.add(pR);
  }
  hairGroup.add(cheekLockL, cheekLockR);

  // Two Voluminous Fluffy Curly Twin Puff-Buns + Peach-Coral Bead Bobbles!
  function buildCurlyTwinBun(side = 1) {
    const bun = new THREE.Group();
    bun.position.set(side * 0.165, 0.175, -0.01);

    const curlPuffs = [
      { pos: [0, 0.035, 0], r: 0.095, brown: false },
      { pos: [side * 0.055, 0.055, 0.025], r: 0.072, brown: true },
      { pos: [-side * 0.045, 0.075, -0.02], r: 0.068, brown: false },
      { pos: [side * 0.072, -0.005, -0.02], r: 0.065, brown: false },
      { pos: [0.01, 0.095, 0.03], r: 0.056, brown: true },
      // Cute stray wispy curl ringlet!
      { pos: [side * 0.105, 0.04, 0.03], r: 0.042, brown: true },
    ];
    for (const cp of curlPuffs) {
      const m = new THREE.Mesh(
        new THREE.SphereGeometry(cp.r, 12, 10),
        cp.brown ? hairBrownMat : hairBlackMat
      );
      m.position.set(...cp.pos);
      m.castShadow = true;
      bun.add(m);
    }

    // Arc of 3 pastel peach-coral spherical bead hair ties at bun base
    const beadOffsets = [
      [-side * 0.038, -0.032, 0.058],
      [0, -0.015, 0.072],
      [side * 0.038, -0.034, 0.055],
    ];
    for (const bo of beadOffsets) {
      const bead = new THREE.Mesh(new THREE.SphereGeometry(0.024, 10, 8), bobbleMat);
      bead.position.set(...bo);
      bun.add(bead);
    }

    return bun;
  }

  const bunL = buildCurlyTwinBun(-1);
  const bunR = buildCurlyTwinBun(1);
  hairGroup.add(bunL, bunR);

  // --- 5. Floating Rayman-Style Chibi Sphere Hands & Interactive Held Props ---
  const handGeo = new THREE.SphereGeometry(0.045, 14, 12);
  const handL = new THREE.Mesh(handGeo, skinMat);
  handL.position.set(-0.22, 0.25, 0.08);
  handL.castShadow = true;

  const handR = new THREE.Mesh(handGeo, skinMat);
  handR.position.set(0.22, 0.25, 0.08);
  handR.castShadow = true;
  bodyPivot.add(handL, handR);

  // Prop A: Pastel Sky-Blue Mini Watering Can (attached to right hand)
  const wateringCan = new THREE.Group();
  const canMat = new THREE.MeshStandardMaterial({ color: 0x82cef9, roughness: 0.72 });
  const canTrimMat = new THREE.MeshStandardMaterial({ color: 0xfff5e4, roughness: 0.8 });
  const canBody = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.062, 0.095, 12), canMat);
  const canSpout = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.02, 0.095, 8), canTrimMat);
  canSpout.position.set(0, 0.02, 0.072);
  canSpout.rotation.x = Math.PI * 0.34;
  const canHandle = new THREE.Mesh(new THREE.TorusGeometry(0.038, 0.008, 6, 12), canTrimMat);
  canHandle.position.set(0, 0.03, -0.04);
  canHandle.rotation.y = Math.PI / 2;
  wateringCan.add(canBody, canSpout, canHandle);
  wateringCan.position.set(0.02, -0.02, 0.07);
  wateringCan.visible = false;
  handR.add(wateringCan);

  // Prop B: Vivid Scarlet Maple Leaf (charming nod to the TikTok reference!)
  const mapleLeaf = new THREE.Group();
  const leafMat = new THREE.MeshStandardMaterial({
    color: 0xe63b2e,
    emissive: new THREE.Color(0x9e1c14),
    emissiveIntensity: 0.16,
    roughness: 0.78,
    side: THREE.DoubleSide,
  });
  const lobeAngles = [-0.95, -0.48, 0, 0.48, 0.95];
  lobeAngles.forEach((ang, idx) => {
    const len = idx === 2 ? 0.13 : idx === 1 || idx === 3 ? 0.105 : 0.078;
    const lobe = new THREE.Mesh(new THREE.ConeGeometry(0.036, len, 4), leafMat);
    lobe.scale.z = 0.18;
    lobe.position.set(Math.sin(ang) * len * 0.42, Math.cos(ang) * len * 0.42 + 0.04, 0);
    lobe.rotation.z = -ang;
    mapleLeaf.add(lobe);
  });
  const leafStem = new THREE.Mesh(
    new THREE.CylinderGeometry(0.005, 0.006, 0.065, 5),
    new THREE.MeshBasicMaterial({ color: 0x6b231b })
  );
  leafStem.position.y = -0.01;
  mapleLeaf.add(leafStem);
  mapleLeaf.position.set(0, 0.31, 0.24);
  mapleLeaf.visible = false;
  bodyPivot.add(mapleLeaf);

  // Prop C: Sweet Pastel Strawberry Treat (for eating!)
  const snackProp = new THREE.Group();
  const cakeBase = new THREE.Mesh(
    new THREE.CylinderGeometry(0.052, 0.048, 0.048, 12),
    new THREE.MeshStandardMaterial({ color: 0xfff1d6, roughness: 0.85 })
  );
  const frosting = new THREE.Mesh(
    new THREE.CylinderGeometry(0.055, 0.055, 0.018, 12),
    new THREE.MeshStandardMaterial({ color: 0xff9ebb, roughness: 0.78 })
  );
  frosting.position.y = 0.025;
  const berry = new THREE.Mesh(
    new THREE.ConeGeometry(0.02, 0.032, 8),
    new THREE.MeshStandardMaterial({ color: 0xff476f, roughness: 0.7 })
  );
  berry.position.y = 0.046;
  snackProp.add(cakeBase, frosting, berry);
  snackProp.position.set(0, 0.31, 0.2);
  snackProp.visible = false;
  bodyPivot.add(snackProp);

  // --- 6. Cute Miniature Pastel Rocket for Inter-Planet Travel! ---
  const rocketGroup = new THREE.Group();
  rocketGroup.visible = false;
  const rocketBodyMat = new THREE.MeshStandardMaterial({
    map: createPainterlyTexture(0xfff5ec, 0xffffff, 0xf2d9c9, 77, 0.14),
    roughness: 0.78,
  });
  const rocketAccentMat = new THREE.MeshStandardMaterial({
    color: 0xff7fa5,
    roughness: 0.75,
  });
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
  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.31, 0.34, 18), rocketAccentMat);
  nose.position.y = 0.96;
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
  rocketGroup.add(hull, nose, portholeRim, porthole, flameMesh);
  root.add(rocketGroup);

  // --- 7. Floating Emote & Water Droplet VFX Pool around Tya ---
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
        sp.position.set(0.14 + (Math.random() - 0.5) * 0.14, 0.28, 0.24 + Math.random() * 0.14);
        sp.scale.setScalar(0.08 + Math.random() * 0.05);
        sp.userData = {
          vel: new THREE.Vector3((Math.random() - 0.5) * 0.25, -0.45 - Math.random() * 0.2, 0.28),
          life: 0.55,
          maxLife: 0.55,
        };
      } else {
        sp.position.set((Math.random() - 0.5) * 0.34, 0.78 + Math.random() * 0.16, (Math.random() - 0.5) * 0.2);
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

  // --- Facial Expression Controller ---
  let currentExpression = 'happy';
  let blinkTimer = 2.6;
  let blinkRemaining = 0;
  let speakingTimer = 0;

  function setExpression(expr) {
    currentExpression = expr || 'neutral';
  }

  function triggerSpeakAnimation(durationSec = 2.2) {
    speakingTimer = Math.max(speakingTimer, durationSec);
  }

  function updateFace(dt, elapsed) {
    // Natural blink rhythm
    if (blinkRemaining > 0) {
      blinkRemaining -= dt;
    } else {
      blinkTimer -= dt;
      if (blinkTimer <= 0) {
        blinkRemaining = 0.13;
        blinkTimer = 2.4 + Math.random() * 2.6;
      }
    }

    if (speakingTimer > 0) speakingTimer -= dt;

    const isCrescent =
      currentExpression === 'loved' ||
      currentExpression === 'excited' ||
      currentExpression === 'sleepy' ||
      currentExpression === 'sleep';

    const isBlinking = blinkRemaining > 0 && !isCrescent;

    eyeOpenGroup.visible = !isCrescent && !isBlinking;
    happyEyeL.visible = isCrescent || isBlinking;
    happyEyeR.visible = isCrescent || isBlinking;

    if (currentExpression === 'sleep' || currentExpression === 'sleepy') {
      // Peaceful downward closed lids ︶ ︶
      happyEyeL.rotation.z = Math.PI * 1.08;
      happyEyeR.rotation.z = Math.PI * 1.08;
      browL.visible = false;
      browR.visible = false;
    } else if (isCrescent || isBlinking) {
      // Joyful upward curved arcs ^ ^
      happyEyeL.rotation.z = Math.PI * 0.08;
      happyEyeR.rotation.z = Math.PI * 0.08;
      browL.visible = false;
      browR.visible = false;
    } else {
      browL.visible = true;
      browR.visible = true;
      if (currentExpression === 'smug' || currentExpression === 'calm') {
        // Half-lidded cozy smug look (just like the reference!)
        browL.position.y = 0.014;
        browR.position.y = 0.014;
        browL.rotation.z = 0;
        browR.rotation.z = 0;
        eyeL.scale.y = 0.92;
        eyeR.scale.y = 0.92;
      } else if (currentExpression === 'pout') {
        browL.position.y = 0.024;
        browR.position.y = 0.024;
        browL.rotation.z = -0.24;
        browR.rotation.z = 0.24;
        eyeL.scale.y = 1.05;
        eyeR.scale.y = 1.05;
      } else if (currentExpression === 'surprised') {
        browL.position.y = 0.038;
        browR.position.y = 0.038;
        browL.rotation.z = 0.1;
        browR.rotation.z = -0.1;
        eyeL.scale.y = 1.28;
        eyeR.scale.y = 1.28;
      } else {
        browL.position.y = 0.028;
        browR.position.y = 0.028;
        browL.rotation.z = 0.06;
        browR.rotation.z = -0.06;
        eyeL.scale.y = 1.16;
        eyeR.scale.y = 1.16;
      }
    }

    // Rosy blush intensity
    const blushBoost = currentExpression === 'loved' || currentExpression === 'excited' ? 0.92 : 0.66;
    blushMat.opacity += (blushBoost - blushMat.opacity) * Math.min(1, dt * 6);
    const blushScale = currentExpression === 'loved' ? 1.38 : 1.22;
    blushL.scale.x = blushScale;
    blushR.scale.x = blushScale;

    // Mouth selection + speech lip-sync pulse
    const talkOpen = speakingTimer > 0 && Math.sin(elapsed * 18) > -0.15;
    if (talkOpen || currentExpression === 'surprised' || currentExpression === 'curious') {
      mouthDot.visible = true;
      mouthSmile.visible = false;
      mouthHappyOpen.visible = false;
      const pulse = talkOpen ? 0.85 + Math.abs(Math.sin(elapsed * 18)) * 0.55 : 1.0;
      mouthDot.scale.set(0.95, 1.1 * pulse, 0.45);
    } else if (currentExpression === 'excited' || currentExpression === 'loved') {
      mouthHappyOpen.visible = true;
      mouthDot.visible = false;
      mouthSmile.visible = false;
    } else {
      mouthSmile.visible = true;
      mouthDot.visible = false;
      mouthHappyOpen.visible = false;
      mouthSmile.rotation.z = currentExpression === 'pout' ? Math.PI * 0.08 : Math.PI * 1.08;
    }
  }

  return {
    root,
    bodyPivot,
    torsoGroup,
    headGroup,
    bunL,
    bunR,
    cheekLockL,
    cheekLockR,
    handL,
    handR,
    footL,
    footR,
    wateringCan,
    mapleLeaf,
    snackProp,
    rocketGroup,
    flameMesh,
    hitMesh,
    shadowDisc,
    setExpression,
    triggerSpeakAnimation,
    spawnEmote,
    updateFace,
    updateVfx,
  };
}
