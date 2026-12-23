import * as THREE from 'three';
import {
  PLANET_RADIUS,
  POND_CENTER_DIR,
  getTerrainRadius,
  isWaterDirection,
  orientOnSphere,
} from './planetBuilder.js';
import { createRadialGlowTexture } from './textures.js';

const UP = new THREE.Vector3(0, 1, 0);
const _tmpDir = new THREE.Vector3();
const _tmpQuat = new THREE.Quaternion();

function randomLandDir() {
  for (let i = 0; i < 60; i++) {
    const u = Math.random();
    const v = Math.random();
    const theta = 2 * Math.PI * u;
    const phi = Math.acos(2 * v - 1);
    const d = new THREE.Vector3(
      Math.sin(phi) * Math.cos(theta),
      Math.cos(phi),
      Math.sin(phi) * Math.sin(theta)
    ).normalize();
    if (!isWaterDirection(d, 0.04)) return d;
  }
  return new THREE.Vector3(0, 1, 0);
}

export function createLivingCreatures(planetRoot) {
  const group = new THREE.Group();
  planetRoot.add(group);

  const butterfliesGroup = new THREE.Group();
  const birdsGroup = new THREE.Group();
  const crittersGroup = new THREE.Group();
  group.add(butterfliesGroup, birdsGroup, crittersGroup);

  const butterflies = [];
  const birds = [];
  const critters = [];

  // 1. Fireflies (Kunang-kunang) — warm pulsing points emerging at dusk & night!
  const fireflyCount = 48;
  const ffPositions = new Float32Array(fireflyCount * 3);
  const ffDirs = [];
  const ffPhases = [];

  for (let i = 0; i < fireflyCount; i++) {
    const nearPond = i < 16;
    const dir = nearPond
      ? POND_CENTER_DIR.clone()
          .add(new THREE.Vector3((Math.random() - 0.5) * 0.85, (Math.random() - 0.5) * 0.85, (Math.random() - 0.5) * 0.85))
          .normalize()
      : randomLandDir();
    ffDirs.push(dir);
    ffPhases.push(Math.random() * Math.PI * 2);
    const r = PLANET_RADIUS + 0.25 + Math.random() * 0.55;
    ffPositions[i * 3] = dir.x * r;
    ffPositions[i * 3 + 1] = dir.y * r;
    ffPositions[i * 3 + 2] = dir.z * r;
  }

  const fireflyGeo = new THREE.BufferGeometry();
  fireflyGeo.setAttribute('position', new THREE.BufferAttribute(ffPositions, 3));
  const fireflyMat = new THREE.PointsMaterial({
    map: createRadialGlowTexture('rgba(255,250,150,1)', 'rgba(195,245,90,0.45)'),
    size: 0.24,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const fireflies = new THREE.Points(fireflyGeo, fireflyMat);
  group.add(fireflies);

  // 2. Ambient & Weather Particles (Falling Leaves / Blossom Petals / Snow / Gentle Rain / Sparkles)
  const particleCount = 150;
  const particleMeshes = [];
  const particleGroup = new THREE.Group();
  group.add(particleGroup);

  const leafGeo = new THREE.PlaneGeometry(0.075, 0.075);
  for (let i = 0; i < particleCount; i++) {
    const mat = new THREE.MeshBasicMaterial({
      color: 0xffc86b,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.85,
    });
    const m = new THREE.Mesh(leafGeo, mat);
    const dir = randomLandDir();
    m.userData = {
      dir,
      height: 0.15 + Math.random() * 2.2,
      fallSpeed: 0.22 + Math.random() * 0.25,
      driftPhase: Math.random() * Math.PI * 2,
      spin: (Math.random() - 0.5) * 3.5,
    };
    particleGroup.add(m);
    particleMeshes.push(m);
  }

  let currentWeather = 'cerah';
  let currentTheme = null;
  let targetFireflyOpacity = 0;

  function clearGroup(g) {
    while (g.children.length > 0) g.remove(g.children[0]);
  }

  function buildCritterMesh(type) {
    const critter = new THREE.Group();

    if (type === 'penguin') {
      const darkMat = new THREE.MeshStandardMaterial({ color: 0x3b4866, roughness: 0.85 });
      const whiteMat = new THREE.MeshStandardMaterial({ color: 0xfafcff, roughness: 0.9 });
      const beakMat = new THREE.MeshStandardMaterial({ color: 0xffa94d, roughness: 0.7 });
      const scarfMat = new THREE.MeshStandardMaterial({ color: 0xff7b9c, roughness: 0.85 });

      const body = new THREE.Mesh(new THREE.SphereGeometry(0.075, 10, 8), darkMat);
      body.scale.set(0.95, 1.15, 0.9);
      body.position.y = 0.085;
      body.castShadow = true;
      const belly = new THREE.Mesh(new THREE.SphereGeometry(0.058, 10, 8), whiteMat);
      belly.position.set(0, 0.08, 0.03);
      const scarf = new THREE.Mesh(new THREE.TorusGeometry(0.052, 0.014, 6, 12), scarfMat);
      scarf.rotation.x = Math.PI / 2;
      scarf.position.y = 0.125;
      const beak = new THREE.Mesh(new THREE.ConeGeometry(0.018, 0.035, 6), beakMat);
      beak.rotation.x = Math.PI / 2;
      beak.position.set(0, 0.135, 0.072);
      critter.add(body, belly, scarf, beak);
    } else if (type === 'crab') {
      const crabMat = new THREE.MeshStandardMaterial({ color: 0xff7a66, roughness: 0.82 });
      const eyeMat = new THREE.MeshBasicMaterial({ color: 0x221c24 });
      const shell = new THREE.Mesh(new THREE.SphereGeometry(0.068, 10, 8), crabMat);
      shell.scale.set(1.25, 0.65, 0.95);
      shell.position.y = 0.05;
      shell.castShadow = true;
      const eyeL = new THREE.Mesh(new THREE.SphereGeometry(0.012, 6, 6), eyeMat);
      eyeL.position.set(-0.028, 0.09, 0.042);
      const eyeR = eyeL.clone();
      eyeR.position.x = 0.028;
      const clawL = new THREE.Mesh(new THREE.SphereGeometry(0.028, 7, 6), crabMat);
      clawL.position.set(-0.088, 0.055, 0.045);
      const clawR = clawL.clone();
      clawR.position.x = 0.088;
      critter.add(shell, eyeL, eyeR, clawL, clawR);
    } else if (type === 'puff') {
      const puffMat = new THREE.MeshStandardMaterial({
        color: 0xbef8f0,
        emissive: new THREE.Color(0x7be0d6),
        emissiveIntensity: 0.35,
        roughness: 0.5,
      });
      const eyeMat = new THREE.MeshBasicMaterial({ color: 0x231d2e });
      const body = new THREE.Mesh(new THREE.SphereGeometry(0.075, 12, 10), puffMat);
      body.scale.set(1.1, 0.88, 1.05);
      body.position.y = 0.068;
      const eyeL = new THREE.Mesh(new THREE.SphereGeometry(0.012, 6, 6), eyeMat);
      eyeL.position.set(-0.026, 0.078, 0.068);
      const eyeR = eyeL.clone();
      eyeR.position.x = 0.026;
      critter.add(body, eyeL, eyeR);
    } else {
      // Adorable chubby meadow bunny!
      const furColors = [0xfff6eb, 0xf3d5b5, 0xffe4ec];
      const furMat = new THREE.MeshStandardMaterial({
        color: furColors[Math.floor(Math.random() * furColors.length)],
        roughness: 0.92,
      });
      const eyeMat = new THREE.MeshBasicMaterial({ color: 0x241d26 });

      const body = new THREE.Mesh(new THREE.SphereGeometry(0.072, 10, 8), furMat);
      body.scale.set(0.95, 0.85, 1.18);
      body.position.y = 0.062;
      body.castShadow = true;

      const head = new THREE.Mesh(new THREE.SphereGeometry(0.052, 10, 8), furMat);
      head.position.set(0, 0.11, 0.062);

      const earGeo = new THREE.CapsuleGeometry(0.013, 0.048, 4, 6);
      const earL = new THREE.Mesh(earGeo, furMat);
      earL.position.set(-0.022, 0.168, 0.055);
      earL.rotation.z = 0.18;
      const earR = new THREE.Mesh(earGeo, furMat);
      earR.position.set(0.022, 0.168, 0.055);
      earR.rotation.z = -0.18;

      const tail = new THREE.Mesh(new THREE.SphereGeometry(0.024, 7, 6), furMat);
      tail.position.set(0, 0.065, -0.085);

      const eyeL = new THREE.Mesh(new THREE.SphereGeometry(0.009, 6, 6), eyeMat);
      eyeL.position.set(-0.022, 0.118, 0.106);
      const eyeR = eyeL.clone();
      eyeR.position.x = 0.022;

      critter.add(body, head, earL, earR, tail, eyeL, eyeR);
    }
    return critter;
  }

  function rebuildForTheme(theme) {
    currentTheme = theme;
    clearGroup(butterfliesGroup);
    clearGroup(birdsGroup);
    clearGroup(crittersGroup);
    butterflies.length = 0;
    birds.length = 0;
    critters.length = 0;

    // 1. 8 Fluttering 4-Wing V-Shaped Butterflies
    const wingColors = [0xff9ebb, 0xffe07d, 0x9be8ff, 0xd4b8ff, 0xffa86b];
    const upperWingGeo = new THREE.CircleGeometry(0.042, 8);
    upperWingGeo.translate(0.032, 0.014, 0);
    const lowerWingGeo = new THREE.CircleGeometry(0.028, 7);
    lowerWingGeo.translate(0.024, -0.022, 0);

    for (let i = 0; i < 8; i++) {
      const b = new THREE.Group();
      const wingMat = new THREE.MeshStandardMaterial({
        color: wingColors[i % wingColors.length],
        emissive: new THREE.Color(wingColors[i % wingColors.length]),
        emissiveIntensity: theme.id === 'kristal' || theme.id === 'bintang' ? 0.5 : 0.18,
        side: THREE.DoubleSide,
        roughness: 0.65,
      });
      const wingL = new THREE.Group();
      const wingR = new THREE.Group();
      const upR = new THREE.Mesh(upperWingGeo, wingMat);
      const loR = new THREE.Mesh(lowerWingGeo, wingMat);
      upR.rotation.x = Math.PI / 2;
      loR.rotation.x = Math.PI / 2;
      wingR.add(upR, loR);

      const upL = upR.clone();
      const loL = loR.clone();
      wingL.add(upL, loL);
      wingL.scale.x = -1;

      b.add(wingL, wingR);

      const axis = randomLandDir();
      const startDir = randomLandDir();
      butterfliesGroup.add(b);
      butterflies.push({
        mesh: b,
        wingL,
        wingR,
        dir: startDir,
        orbitAxis: axis,
        speed: 0.25 + Math.random() * 0.22,
        altBase: 0.28 + Math.random() * 0.42,
        phase: Math.random() * Math.PI * 2,
      });
    }

    // 2. 4 Chibi Flying Little Birds
    const birdColors =
      theme.id === 'salju'
        ? [0xf2f7ff, 0xbcd8ff]
        : theme.id === 'pantai'
        ? [0xffffff, 0xffe29e]
        : [0x7cc6fe, 0xffd166, 0xff9ebb];

    for (let i = 0; i < 4; i++) {
      const bird = new THREE.Group();
      const bMat = new THREE.MeshStandardMaterial({
        color: birdColors[i % birdColors.length],
        roughness: 0.85,
      });
      const body = new THREE.Mesh(new THREE.SphereGeometry(0.052, 9, 7), bMat);
      body.scale.set(0.9, 0.85, 1.25);
      const beak = new THREE.Mesh(
        new THREE.ConeGeometry(0.015, 0.032, 5),
        new THREE.MeshBasicMaterial({ color: 0xffa63b })
      );
      beak.rotation.x = Math.PI / 2;
      beak.position.z = 0.068;

      const wGeo = new THREE.PlaneGeometry(0.065, 0.042);
      wGeo.translate(0.032, 0, 0);
      const wL = new THREE.Mesh(wGeo, bMat);
      wL.material.side = THREE.DoubleSide;
      wL.rotation.x = Math.PI / 2;
      wL.scale.x = -1;
      const wR = new THREE.Mesh(wGeo, bMat);
      wR.rotation.x = Math.PI / 2;

      bird.add(body, beak, wL, wR);
      birdsGroup.add(bird);

      birds.push({
        mesh: bird,
        wL,
        wR,
        dir: randomLandDir(),
        axis: randomLandDir(),
        speed: 0.34 + Math.random() * 0.16,
        alt: 0.92 + Math.random() * 0.48,
        phase: i * 1.7,
      });
    }

    // 3. 4 Cute Ground Critters hopping/wandering around the meadow!
    for (let i = 0; i < 4; i++) {
      const mesh = buildCritterMesh(theme.critterType);
      const dir = randomLandDir();
      orientOnSphere(mesh, dir, 0, Math.random() * Math.PI * 2);
      crittersGroup.add(mesh);
      critters.push({
        mesh,
        dir: dir.clone(),
        targetDir: randomLandDir(),
        waitTimer: Math.random() * 2,
        hopPhase: Math.random() * Math.PI * 2,
        yaw: 0,
      });
    }

    syncParticleAppearance();
  }

  function syncParticleAppearance() {
    if (!currentTheme) return;
    const mode =
      currentWeather === 'hujan'
        ? 'rain'
        : currentWeather === 'salju'
        ? 'snow'
        : currentTheme.ambientParticle;

    for (let i = 0; i < particleMeshes.length; i++) {
      const m = particleMeshes[i];
      if (mode === 'rain') {
        m.material.color.setHex(0x9bdcff);
        m.material.opacity = 0.62;
        m.scale.set(0.22, 1.9, 0.22);
      } else if (mode === 'snow') {
        m.material.color.setHex(0xffffff);
        m.material.opacity = 0.88;
        m.scale.set(0.62, 0.62, 0.62);
      } else if (mode === 'sparkles') {
        const cols = currentTheme.particleColors;
        m.material.color.setHex(cols[i % cols.length]);
        m.material.opacity = 0.78;
        m.scale.set(0.52, 0.52, 0.52);
      } else {
        // Warm autumn & blossom leaves (nod to TikTok reference falling golden & red leaves!)
        const cols = currentTheme.particleColors;
        m.material.color.setHex(cols[i % cols.length]);
        m.material.opacity = 0.9;
        m.scale.set(0.95, 0.72, 0.95);
      }
    }
  }

  function setAtmosphereState({ weatherId, fireflyFactor }) {
    if (weatherId && weatherId !== currentWeather) {
      currentWeather = weatherId;
      syncParticleAppearance();
    }
    const themeBoost = currentTheme?.id === 'bintang' ? 0.85 : currentTheme?.id === 'kristal' ? 0.45 : 0;
    targetFireflyOpacity = Math.max(fireflyFactor || 0, themeBoost);
  }

  function update(dt, elapsed) {
    // 1. Butterflies
    for (const b of butterflies) {
      const prevPos = b.mesh.position.clone();
      b.dir.applyAxisAngle(b.orbitAxis, b.speed * dt * 0.55).normalize();
      const flutter = Math.sin(elapsed * 3.1 + b.phase) * 0.1;
      const r = getTerrainRadius(b.dir) + b.altBase + flutter;
      b.mesh.position.copy(b.dir).multiplyScalar(r);

      _tmpQuat.setFromUnitVectors(UP, b.dir);
      b.mesh.quaternion.copy(_tmpQuat);
      const moveVec = _tmpDir.copy(b.mesh.position).sub(prevPos);
      if (moveVec.lengthSq() > 1e-6) {
        b.mesh.lookAt(b.mesh.position.clone().add(moveVec));
      }

      const flap = 0.28 + Math.sin(elapsed * 16 + b.phase) * 0.72;
      b.wingL.rotation.z = -flap;
      b.wingR.rotation.z = flap;
    }

    // 2. Little Birds
    for (const bird of birds) {
      const prev = bird.mesh.position.clone();
      bird.dir.applyAxisAngle(bird.axis, bird.speed * dt * 0.48).normalize();
      const r = PLANET_RADIUS + bird.alt + Math.sin(elapsed * 2.3 + bird.phase) * 0.12;
      bird.mesh.position.copy(bird.dir).multiplyScalar(r);

      const vel = _tmpDir.copy(bird.mesh.position).sub(prev);
      if (vel.lengthSq() > 1e-6) {
        bird.mesh.up.copy(bird.dir);
        bird.mesh.lookAt(bird.mesh.position.clone().add(vel));
      }
      const flap = Math.sin(elapsed * 13 + bird.phase) * 0.7;
      bird.wL.rotation.y = flap;
      bird.wR.rotation.y = -flap;
    }

    // 3. Ground Critters (hopping along land, avoiding pond water)
    for (const c of critters) {
      if (c.waitTimer > 0) {
        c.waitTimer -= dt;
        orientOnSphere(c.mesh, c.dir, 0, c.yaw);
        continue;
      }

      const ang = c.dir.angleTo(c.targetDir);
      if (ang < 0.06) {
        c.targetDir = randomLandDir();
        c.waitTimer = 1.2 + Math.random() * 2.4;
        continue;
      }

      const nextDir = c.dir.clone().lerp(c.targetDir, Math.min(1, (dt * 0.22) / Math.max(0.05, ang))).normalize();
      if (isWaterDirection(nextDir, 0.035)) {
        c.targetDir = randomLandDir();
        continue;
      }

      const travelTan = _tmpDir.copy(nextDir).sub(c.dir);
      c.dir.copy(nextDir);
      c.hopPhase += dt * 9.5;
      const hop = Math.abs(Math.sin(c.hopPhase)) * 0.055;
      const r = getTerrainRadius(c.dir) + hop;
      c.mesh.position.copy(c.dir).multiplyScalar(r);
      if (travelTan.lengthSq() > 1e-7) {
        c.mesh.up.copy(c.dir);
        c.mesh.lookAt(c.mesh.position.clone().add(travelTan));
      }
    }

    // 4. Fireflies glow & gentle drift
    fireflyMat.opacity += (targetFireflyOpacity - fireflyMat.opacity) * Math.min(1, dt * 2.5);
    if (fireflyMat.opacity > 0.02) {
      const posAttr = fireflyGeo.attributes.position;
      for (let i = 0; i < fireflyCount; i++) {
        const d = ffDirs[i];
        const ph = ffPhases[i];
        const wobbleX = Math.sin(elapsed * 1.4 + ph) * 0.08;
        const wobbleY = Math.cos(elapsed * 1.7 + ph * 1.3) * 0.08;
        const r = PLANET_RADIUS + 0.22 + (Math.sin(elapsed * 1.9 + ph) * 0.5 + 0.5) * 0.45;
        posAttr.setXYZ(i, d.x * r + wobbleX, d.y * r + wobbleY, d.z * r);
      }
      posAttr.needsUpdate = true;
      fireflyMat.size = 0.21 + Math.sin(elapsed * 3.5) * 0.04;
    }

    // 5. Weather & Ambient Particles around the planet
    const isRain = currentWeather === 'hujan';
    const isWindy = currentWeather === 'angin';
    const speedMult = isRain ? 3.8 : isWindy ? 1.85 : 1.0;

    for (let i = 0; i < particleMeshes.length; i++) {
      const m = particleMeshes[i];
      const u = m.userData;
      u.height -= u.fallSpeed * speedMult * dt;
      if (u.height < 0.05) {
        u.height = 1.9 + Math.random() * 0.8;
        u.dir = randomLandDir();
      }
      if (isWindy || !isRain) {
        u.dir.applyAxisAngle(UP, (isWindy ? 0.45 : 0.12) * dt);
      }
      const r = PLANET_RADIUS + u.height;
      m.position.copy(u.dir).multiplyScalar(r);
      if (isRain) {
        _tmpQuat.setFromUnitVectors(UP, u.dir);
        m.quaternion.copy(_tmpQuat);
      } else {
        m.rotation.x += u.spin * dt;
        m.rotation.y += u.spin * 0.7 * dt;
      }
    }
  }

  return {
    group,
    rebuildForTheme,
    setAtmosphereState,
    update,
  };
}
