import * as THREE from 'three';
import * as BufferGeometryUtils from 'three/addons/utils/BufferGeometryUtils.js';
import gsap from 'gsap';
import { createRadialGlowTexture } from './textures.js';

export const PLANET_RADIUS = 3.2;
export const WATER_RADIUS = PLANET_RADIUS - 0.035;
export const POND_CENTER_DIR = new THREE.Vector3(0.54, 0.67, 0.509).normalize();
export const POND_RADIUS_ANGLE = 0.39;

const UP = new THREE.Vector3(0, 1, 0);
const _tmpVec = new THREE.Vector3();
const _tmpQuat = new THREE.Quaternion();

function makeSeededRng(seedInput) {
  let s = (seedInput * 16807) % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

function pondBoundaryAngle(dir) {
  const tangentA = new THREE.Vector3(-POND_CENTER_DIR.z, 0, POND_CENTER_DIR.x).normalize();
  const tangentB = new THREE.Vector3().crossVectors(POND_CENTER_DIR, tangentA).normalize();
  const ax = dir.dot(tangentA);
  const ay = dir.dot(tangentB);
  const theta = Math.atan2(ay, ax);
  return POND_RADIUS_ANGLE + 0.042 * Math.sin(theta * 2.0 + 0.6) + 0.024 * Math.cos(theta * 3.0);
}

export function getTerrainRadius(dir) {
  const nx = dir.x;
  const ny = dir.y;
  const nz = dir.z;

  const hills =
    0.042 * Math.sin(nx * 3.1 + nz * 2.2) +
    0.03 * Math.cos(ny * 3.6 - nx * 2.4) +
    0.018 * Math.sin((nx + ny + nz) * 4.5);

  const dotPond = THREE.MathUtils.clamp(dir.dot(POND_CENTER_DIR), -1, 1);
  const angleToPond = Math.acos(dotPond);
  const edge = pondBoundaryAngle(dir);

  let pondDip = 0;
  if (angleToPond < edge + 0.12) {
    const t = THREE.MathUtils.clamp(1 - angleToPond / (edge + 0.08), 0, 1);
    const smooth = t * t * (3 - 2 * t);
    pondDip = -0.26 * smooth;
  }

  return PLANET_RADIUS + hills * (1 - Math.min(1, Math.abs(pondDip) * 4)) + pondDip;
}

export function isWaterDirection(dir, margin = 0.018) {
  return getTerrainRadius(dir) < WATER_RADIUS + margin;
}

export function orientOnSphere(obj, dir, radiusOffset = 0, yaw = 0) {
  const r = getTerrainRadius(dir) + radiusOffset;
  obj.position.copy(dir).multiplyScalar(r);
  _tmpQuat.setFromUnitVectors(UP, dir);
  obj.quaternion.copy(_tmpQuat);
  if (yaw !== 0) {
    obj.rotateY(yaw);
  }
}

export function createPlanetWorld(scene) {
  const root = new THREE.Group();
  scene.add(root);

  const propsGroup = new THREE.Group();
  const cloudsGroup = new THREE.Group();
  root.add(propsGroup, cloudsGroup);

  let terrainMesh = null;
  let waterMesh = null;
  let atmosphereMesh = null;
  let grassInstanced = null;
  let lanternLight = null;
  let lanternHalo = null;
  let currentTheme = null;

  const obstacles = [];
  const plantedItems = [];
  const swayingProps = [];
  const lanternMaterials = [];

  const windUniforms = {
    uTime: { value: 0 },
    uWindStrength: { value: 1.0 },
    uTyaPos: { value: new THREE.Vector3(0, 99, 0) },
  };

  function clearChildren(group) {
    while (group.children.length > 0) {
      group.remove(group.children[0]);
    }
  }

  function canPlaceAt(dir, minAngle, allowNearWater = false) {
    if (isWaterDirection(dir, allowNearWater ? 0.006 : 0.026)) return false;
    const spawnDir = new THREE.Vector3(-0.10, 0.83, 0.548).normalize();
    if (dir.angleTo(spawnDir) < minAngle + 0.16) return false;

    for (const obs of obstacles) {
      if (dir.angleTo(obs.dir) < minAngle + obs.minAngle) return false;
    }
    return true;
  }

  function randomSphereDir(rng = Math.random) {
    const u = rng();
    const v = rng();
    const theta = 2 * Math.PI * u;
    const phi = Math.acos(2 * v - 1);
    return new THREE.Vector3(
      Math.sin(phi) * Math.cos(theta),
      Math.cos(phi),
      Math.sin(phi) * Math.sin(theta)
    ).normalize();
  }

  function findValidDirection({
    nearPond = false,
    nearFront = false,
    minAngle = 0.12,
    preferNearDir = null,
    rng = Math.random,
  } = {}) {
    const tangentA = new THREE.Vector3(-POND_CENTER_DIR.z, 0, POND_CENTER_DIR.x).normalize();
    const tangentB = new THREE.Vector3().crossVectors(POND_CENTER_DIR, tangentA).normalize();

    if (nearPond && preferNearDir) {
      // Deterministically scan pond shoreline starting closest to Tya so she never has to cross water!
      const toTya = preferNearDir.clone().sub(POND_CENTER_DIR);
      const baseTheta = Math.atan2(toTya.dot(tangentB), toTya.dot(tangentA));
      for (let ring = 0; ring < 3; ring++) {
        const ringAngle = POND_RADIUS_ANGLE + 0.11 + ring * 0.055;
        for (let step = 0; step <= 18; step++) {
          const sign = step % 2 === 0 ? 1 : -1;
          const offset = Math.ceil(step / 2) * 0.17 * sign;
          const theta = baseTheta + offset;
          const dir = new THREE.Vector3()
            .copy(POND_CENTER_DIR)
            .multiplyScalar(Math.cos(ringAngle))
            .addScaledVector(tangentA, Math.sin(ringAngle) * Math.cos(theta))
            .addScaledVector(tangentB, Math.sin(ringAngle) * Math.sin(theta))
            .normalize();
          if (canPlaceAt(dir, minAngle, true)) return dir;
        }
      }
    }

    for (let attempt = 0; attempt < 240; attempt++) {
      let dir;
      if (nearPond) {
        const theta = rng() * Math.PI * 2;
        const ringAngle = POND_RADIUS_ANGLE + 0.09 + rng() * 0.13;
        dir = new THREE.Vector3()
          .copy(POND_CENTER_DIR)
          .multiplyScalar(Math.cos(ringAngle))
          .addScaledVector(tangentA, Math.sin(ringAngle) * Math.cos(theta))
          .addScaledVector(tangentB, Math.sin(ringAngle) * Math.sin(theta))
          .normalize();
      } else if (nearFront) {
        dir = new THREE.Vector3(
          (rng() - 0.5) * 1.25,
          -0.15 + rng() * 0.9,
          0.38 + rng() * 0.88
        ).normalize();
      } else {
        dir = randomSphereDir(rng);
      }

      if (canPlaceAt(dir, minAngle, nearPond)) {
        return dir;
      }
    }
    return null;
  }

  // --- Procedural Prop Builders ---
  function buildTreeMesh(theme, variantIndex = 0) {
    const tree = new THREE.Group();
    const trunkMat = new THREE.MeshStandardMaterial({
      color: theme.trunkColor,
      roughness: 0.92,
      metalness: 0.02,
    });
    const paletteHex = theme.canopyColors[variantIndex % theme.canopyColors.length];
    const canopyMat = new THREE.MeshStandardMaterial({
      color: paletteHex,
      roughness: 0.88,
      metalness: 0.03,
      emissive:
        theme.treeStyle === 'crystal' || theme.treeStyle === 'star'
          ? new THREE.Color(paletteHex)
          : new THREE.Color(0x000000),
      emissiveIntensity: theme.treeStyle === 'crystal' ? 0.28 : theme.treeStyle === 'star' ? 0.18 : 0,
    });

    if (theme.treeStyle === 'pine') {
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.085, 0.34, 8), trunkMat);
      trunk.position.y = 0.14;
      trunk.castShadow = true;
      tree.add(trunk);

      for (let tier = 0; tier < 3; tier++) {
        const cone = new THREE.Mesh(
          new THREE.ConeGeometry(0.32 - tier * 0.065, 0.36 - tier * 0.04, 10),
          canopyMat
        );
        cone.position.y = 0.36 + tier * 0.2;
        cone.castShadow = true;
        cone.receiveShadow = true;
        tree.add(cone);
      }
    } else if (theme.treeStyle === 'palm') {
      let prevY = 0;
      let prevX = 0;
      for (let s = 0; s < 5; s++) {
        const seg = new THREE.Mesh(
          new THREE.CylinderGeometry(0.048 - s * 0.004, 0.06 - s * 0.004, 0.18, 8),
          trunkMat
        );
        prevX += s * 0.016;
        prevY += 0.15;
        seg.position.set(prevX, prevY - 0.06, 0);
        seg.rotation.z = -s * 0.09;
        seg.castShadow = true;
        tree.add(seg);
      }
      const crown = new THREE.Group();
      crown.position.set(prevX + 0.03, prevY + 0.03, 0);
      for (let f = 0; f < 6; f++) {
        const frond = new THREE.Mesh(new THREE.SphereGeometry(0.22, 9, 7), canopyMat);
        frond.scale.set(1.25, 0.22, 0.42);
        const ang = (f / 6) * Math.PI * 2;
        frond.position.set(Math.cos(ang) * 0.18, -0.02, Math.sin(ang) * 0.18);
        frond.rotation.y = -ang;
        frond.rotation.z = -0.42;
        frond.castShadow = true;
        crown.add(frond);
      }
      tree.add(crown);
    } else if (theme.treeStyle === 'crystal') {
      const crystalMat = new THREE.MeshStandardMaterial({
        color: paletteHex,
        roughness: 0.28,
        metalness: 0.12,
        emissive: new THREE.Color(paletteHex),
        emissiveIntensity: 0.34,
      });
      for (let c = 0; c < 4; c++) {
        const h = c === 0 ? 0.68 : 0.34 + (c % 2) * 0.14;
        const r = c === 0 ? 0.14 : 0.09;
        const shard = new THREE.Mesh(new THREE.OctahedronGeometry(r, 0), crystalMat);
        shard.scale.set(1, h / (r * 1.4), 1);
        const ang = (c / 4) * Math.PI * 2;
        shard.position.set(
          c === 0 ? 0 : Math.cos(ang) * 0.12,
          h * 0.45,
          c === 0 ? 0 : Math.sin(ang) * 0.12
        );
        shard.rotation.z = c === 0 ? 0.05 : -0.28 * Math.cos(ang);
        shard.rotation.x = c === 0 ? 0 : 0.28 * Math.sin(ang);
        shard.castShadow = true;
        tree.add(shard);
      }
    } else {
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.095, 0.46, 9), trunkMat);
      trunk.position.y = 0.2;
      trunk.rotation.z = 0.06;
      trunk.castShadow = true;
      tree.add(trunk);

      const branch = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.045, 0.24, 7), trunkMat);
      branch.position.set(0.1, 0.34, 0.02);
      branch.rotation.z = -0.65;
      tree.add(branch);

      const puffs = [
        { pos: [0, 0.56, 0], r: 0.26 },
        { pos: [-0.16, 0.48, 0.08], r: 0.19 },
        { pos: [0.18, 0.47, -0.05], r: 0.2 },
        { pos: [0.04, 0.5, 0.16], r: 0.17 },
      ];
      puffs.forEach((p) => {
        const puff = new THREE.Mesh(new THREE.IcosahedronGeometry(p.r, 2), canopyMat);
        puff.position.set(...p.pos);
        puff.scale.y = 0.86;
        puff.castShadow = true;
        puff.receiveShadow = true;
        tree.add(puff);
      });
    }

    return tree;
  }

  function buildFlowerMesh(theme, variantIndex = 0) {
    const flower = new THREE.Group();
    const pal = theme.flowerPalettes[variantIndex % theme.flowerPalettes.length];

    const stemMat = new THREE.MeshStandardMaterial({ color: 0x5ea64c, roughness: 0.9 });
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.013, 0.017, 0.18, 6), stemMat);
    stem.position.y = 0.08;
    flower.add(stem);

    const leafGeo = new THREE.SphereGeometry(0.032, 7, 5);
    const leafL = new THREE.Mesh(leafGeo, stemMat);
    leafL.scale.set(1.3, 0.35, 0.65);
    leafL.position.set(-0.034, 0.068, 0);
    leafL.rotation.z = 0.35;
    flower.add(leafL);

    const head = new THREE.Group();
    head.position.y = 0.175;
    head.rotation.x = 0.22;

    const isGlow = theme.id === 'kristal' || theme.id === 'bintang';
    const petalMat = new THREE.MeshStandardMaterial({
      color: pal.petal,
      roughness: 0.82,
      metalness: 0.02,
      emissive: isGlow ? new THREE.Color(pal.petal) : new THREE.Color(0x000000),
      emissiveIntensity: isGlow ? 0.3 : 0.04,
    });
    const centerMat = new THREE.MeshStandardMaterial({
      color: pal.center,
      roughness: 0.75,
      emissive: new THREE.Color(pal.center),
      emissiveIntensity: isGlow ? 0.45 : 0.12,
    });

    const petalCount = 6;
    const petalGeo = new THREE.SphereGeometry(0.044, 9, 7);
    for (let p = 0; p < petalCount; p++) {
      const ang = (p / petalCount) * Math.PI * 2;
      const petal = new THREE.Mesh(petalGeo, petalMat);
      petal.scale.set(1.15, 0.42, 0.78);
      petal.position.set(Math.cos(ang) * 0.052, 0, Math.sin(ang) * 0.052);
      petal.rotation.y = -ang;
      head.add(petal);
    }

    const center = new THREE.Mesh(new THREE.SphereGeometry(0.034, 9, 7), centerMat);
    center.scale.y = 0.65;
    center.position.y = 0.01;
    head.add(center);

    flower.add(head);
    return flower;
  }

  function buildRockMesh(theme, scale = 1) {
    const rock = new THREE.Mesh(
      new THREE.DodecahedronGeometry(0.125 * scale, 1),
      new THREE.MeshStandardMaterial({ color: theme.rockColor, roughness: 0.93, metalness: 0.03 })
    );
    rock.scale.set(1.2, 0.7, 0.95);
    rock.position.y = 0.035 * scale;
    rock.castShadow = true;
    rock.receiveShadow = true;
    const wrap = new THREE.Group();
    wrap.add(rock);
    return wrap;
  }

  function buildCozyBenchAndLantern() {
    const group = new THREE.Group();
    const woodMat = new THREE.MeshStandardMaterial({
      color: 0xa67754,
      roughness: 0.9,
    });

    const seat = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.035, 0.16), woodMat);
    seat.position.y = 0.11;
    seat.castShadow = true;
    const back = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.11, 0.03), woodMat);
    back.position.set(0, 0.19, -0.065);
    back.rotation.x = -0.12;
    back.castShadow = true;

    for (const lx of [-0.16, 0.16]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.12, 0.14), woodMat);
      leg.position.set(lx, 0.05, 0);
      group.add(leg);
    }
    group.add(seat, back);

    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.024, 0.44, 7), woodMat);
    post.position.set(0.29, 0.21, 0.02);
    post.castShadow = true;
    group.add(post);

    const lampMat = new THREE.MeshStandardMaterial({
      color: 0xfff3c8,
      emissive: new THREE.Color(0xffb85c),
      emissiveIntensity: 0.4,
      roughness: 0.35,
    });
    lanternMaterials.push(lampMat);

    const lampBulb = new THREE.Mesh(new THREE.SphereGeometry(0.064, 12, 10), lampMat);
    lampBulb.position.set(0.29, 0.43, 0.02);
    const lampCap = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.068, 8), woodMat);
    lampCap.position.set(0.29, 0.49, 0.02);
    group.add(lampBulb, lampCap);

    // Real warm amber PointLight + halo sprite for cozy dusk & night glow!
    lanternLight = new THREE.PointLight(0xffb35c, 0.3, 2.8, 1.6);
    lanternLight.position.set(0.29, 0.44, 0.06);
    group.add(lanternLight);

    lanternHalo = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: createRadialGlowTexture('rgba(255,220,140,0.95)', 'rgba(255,175,90,0.32)'),
        transparent: true,
        opacity: 0.15,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    lanternHalo.position.set(0.29, 0.43, 0.02);
    lanternHalo.scale.set(0.55, 0.55, 1);
    group.add(lanternHalo);

    return group;
  }

  function buildClouds(theme) {
    clearChildren(cloudsGroup);
    // Bright creamy un-muddy clouds with gentle self-illumination and NO shadow-map blobs
    const cloudMat = new THREE.MeshLambertMaterial({
      color: theme.cloudColor,
      emissive: new THREE.Color(theme.cloudColor),
      emissiveIntensity: 0.22,
      transparent: true,
      opacity: 0.92,
    });

    const cloudSpecs = [
      { lat: 0.48, lon: 0.6, rOff: 1.56 },
      { lat: -0.35, lon: 1.85, rOff: 1.68 },
      { lat: 0.22, lon: 3.1, rOff: 1.6 },
      { lat: -0.45, lon: 4.35, rOff: 1.72 },
      { lat: 0.55, lon: 5.4, rOff: 1.64 },
    ];

    cloudSpecs.forEach((spec, i) => {
      const cloud = new THREE.Group();
      const puffOffsets = [
        [0, 0.05, 0, 0.25],
        [-0.2, 0.0, 0.04, 0.19],
        [0.21, 0.01, -0.03, 0.2],
        [-0.08, 0.02, -0.12, 0.17],
        [0.09, 0.03, 0.12, 0.17],
      ];
      for (const [px, py, pz, pr] of puffOffsets) {
        const puff = new THREE.Mesh(new THREE.SphereGeometry(pr, 14, 10), cloudMat);
        puff.position.set(px, py, pz);
        puff.scale.y = 0.72;
        puff.castShadow = false;
        cloud.add(puff);
      }

      cloud.userData = {
        orbitRadius: PLANET_RADIUS + spec.rOff,
        lat: spec.lat,
        lon: spec.lon,
        speed: 0.055 + (i % 3) * 0.02,
        bobPhase: i * 1.4,
      };
      cloudsGroup.add(cloud);
    });
  }

  function buildInstancedGrass(theme) {
    if (grassInstanced) {
      root.remove(grassInstanced);
      grassInstanced.geometry.dispose();
      grassInstanced.material.dispose();
      grassInstanced = null;
    }

    // Soft curved flat ribbon blade (looks like cozy storybook meadow grass, not cones!)
    const isSnow = theme.id === 'salju';
    const bladeGeo = isSnow
      ? new THREE.SphereGeometry(0.036, 6, 5)
      : new THREE.ConeGeometry(0.019, 0.135, 3, 2);
    if (isSnow) {
      bladeGeo.scale(1.15, 0.55, 1.0);
      bladeGeo.translate(0, 0.012, 0);
    } else {
      bladeGeo.scale(1.3, 1.0, 0.38);
      bladeGeo.translate(0, 0.062, 0);
    }

    const grassMat = new THREE.MeshLambertMaterial({
      color: theme.grassTip,
    });

    grassMat.onBeforeCompile = (shader) => {
      shader.uniforms.uTime = windUniforms.uTime;
      shader.uniforms.uWindStrength = windUniforms.uWindStrength;
      shader.uniforms.uTyaPos = windUniforms.uTyaPos;
      shader.vertexShader = shader.vertexShader
        .replace(
          '#include <common>',
          /* glsl */ `
          #include <common>
          uniform float uTime;
          uniform float uWindStrength;
          uniform vec3 uTyaPos;
          `
        )
        .replace(
          '#include <begin_vertex>',
          /* glsl */ `
          #include <begin_vertex>
          vec4 instWorld = instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
          float distToTya = distance(instWorld.xyz, uTyaPos);
          // Smoothly flatten grass under Tya's dress so zero blades poke through her skirt!
          float tyaClear = smoothstep(0.18, 0.40, distToTya);
          transformed *= mix(0.08, 1.0, tyaClear);

          float tipFactor = clamp(position.y / 0.135, 0.0, 1.0);
          float wave = sin(uTime * 2.3 + instWorld.x * 2.8 + instWorld.z * 2.8 + instWorld.y * 1.9);
          transformed.x += wave * 0.042 * tipFactor * tipFactor * uWindStrength * tyaClear;
          transformed.z += cos(uTime * 1.9 + instWorld.z * 3.1) * 0.028 * tipFactor * tipFactor * uWindStrength * tyaClear;
          `
        );
    };

    // Fibonacci sphere sampling for uniform, bald-spot-free grass coverage across the entire planet!
    const totalSamples = isSnow ? 850 : 1900;
    grassInstanced = new THREE.InstancedMesh(bladeGeo, grassMat, totalSamples);
    grassInstanced.receiveShadow = true;

    const dummy = new THREE.Object3D();
    const baseCol = new THREE.Color(theme.grassBase);
    const tipCol = new THREE.Color(theme.grassTip);
    const workCol = new THREE.Color();
    const goldenAngle = Math.PI * (3 - Math.sqrt(5));
    const rng = makeSeededRng(707);

    let count = 0;
    for (let i = 0; i < totalSamples; i++) {
      const y = 1 - (i / (totalSamples - 1)) * 2;
      const rad = Math.sqrt(Math.max(0, 1 - y * y));
      const theta = goldenAngle * i + (rng() - 0.5) * 0.18;
      const dir = new THREE.Vector3(
        Math.cos(theta) * rad + (rng() - 0.5) * 0.04,
        y + (rng() - 0.5) * 0.04,
        Math.sin(theta) * rad + (rng() - 0.5) * 0.04
      ).normalize();

      if (isWaterDirection(dir, 0.028)) continue;

      const r = getTerrainRadius(dir) - 0.01;
      dummy.position.copy(dir).multiplyScalar(r);
      _tmpQuat.setFromUnitVectors(UP, dir);
      dummy.quaternion.copy(_tmpQuat);
      dummy.rotateY(rng() * Math.PI * 2);
      dummy.rotateX((rng() - 0.5) * 0.2);
      const s = 0.78 + rng() * 0.55;
      dummy.scale.set(s, s * (0.85 + rng() * 0.45), s);
      dummy.updateMatrix();

      grassInstanced.setMatrixAt(count, dummy.matrix);
      workCol.copy(baseCol).lerp(tipCol, 0.3 + rng() * 0.7);
      grassInstanced.setColorAt(count, workCol);
      count++;
    }

    grassInstanced.count = count;
    grassInstanced.instanceMatrix.needsUpdate = true;
    if (grassInstanced.instanceColor) grassInstanced.instanceColor.needsUpdate = true;
    grassInstanced.computeBoundingSphere();
    root.add(grassInstanced);
  }

  const waterUniforms = {
    uTime: { value: 0 },
    uDeepColor: { value: new THREE.Color(0x3ea8be) },
    uShallowColor: { value: new THREE.Color(0x7be0e6) },
    uFoamColor: { value: new THREE.Color(0xffffff) },
    uPondDir: { value: POND_CENTER_DIR.clone() },
  };

  function buildPlanet(theme) {
    currentTheme = theme;
    obstacles.length = 0;
    plantedItems.length = 0;
    swayingProps.length = 0;
    lanternMaterials.length = 0;
    lanternLight = null;
    lanternHalo = null;
    clearChildren(propsGroup);

    if (terrainMesh) {
      root.remove(terrainMesh);
      terrainMesh.geometry.dispose();
      terrainMesh.material.dispose();
    }
    if (waterMesh) {
      root.remove(waterMesh);
      waterMesh.geometry.dispose();
      waterMesh.material.dispose();
    }
    if (atmosphereMesh) {
      root.remove(atmosphereMesh);
      atmosphereMesh.geometry.dispose();
      atmosphereMesh.material.dispose();
    }

    // 1. High-subdivision Velvet-Smooth Spherical Terrain (mergeVertices -> smooth shared normals!)
    const rawGeo = new THREE.IcosahedronGeometry(PLANET_RADIUS, 26);
    rawGeo.deleteAttribute('uv');
    rawGeo.deleteAttribute('normal');
    const geo = BufferGeometryUtils.mergeVertices(rawGeo, 1e-4);
    rawGeo.dispose();
    const pos = geo.attributes.position;
    const colors = new Float32Array(pos.count * 3);
    const cGround = new THREE.Color(theme.groundBase);
    const cLight = new THREE.Color(theme.groundLight);
    const cDark = new THREE.Color(theme.groundDark);
    const cShore = new THREE.Color(theme.groundLight).lerp(new THREE.Color(0xfff1d0), 0.35);
    const cBed = new THREE.Color(theme.pondDeep).lerp(new THREE.Color(0x1f3a5c), 0.3);
    const cWork = new THREE.Color();

    for (let i = 0; i < pos.count; i++) {
      _tmpVec.fromBufferAttribute(pos, i).normalize();
      const r = getTerrainRadius(_tmpVec);
      pos.setXYZ(i, _tmpVec.x * r, _tmpVec.y * r, _tmpVec.z * r);

      // Continuous 3D spherical watercolor mottling (completely free of UV seams or pole pinching!)
      const mottling =
        0.5 +
        0.25 * Math.sin(_tmpVec.x * 7.3 + _tmpVec.y * 5.1) +
        0.25 * Math.cos(_tmpVec.z * 8.1 - _tmpVec.x * 4.7);

      if (r < WATER_RADIUS - 0.035) {
        cWork.copy(cBed);
      } else if (r < WATER_RADIUS + 0.03) {
        cWork.copy(cShore);
      } else {
        cWork.copy(cDark).lerp(cGround, 0.55).lerp(cLight, mottling * 0.55);
      }
      colors[i * 3] = cWork.r;
      colors[i * 3 + 1] = cWork.g;
      colors[i * 3 + 2] = cWork.b;
    }
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geo.computeVertexNormals();

    const terrainMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.93,
      metalness: 0.01,
    });
    terrainMesh = new THREE.Mesh(geo, terrainMat);
    terrainMesh.receiveShadow = true;
    terrainMesh.name = 'planet_ground';
    root.add(terrainMesh);

    // 2. Smooth Organic Pond Water with Soft Shoreline Foam & Multi-Wave Shimmer
    waterUniforms.uDeepColor.value.setHex(theme.pondDeep);
    waterUniforms.uShallowColor.value.setHex(theme.pondShallow);
    waterUniforms.uFoamColor.value.setHex(theme.pondFoam);

    const waterGeo = new THREE.IcosahedronGeometry(WATER_RADIUS, 26);
    const waterMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: waterUniforms,
      vertexShader: /* glsl */ `
        uniform float uTime;
        varying vec3 vNormalDir;
        varying vec3 vWorldNormal;
        void main() {
          vNormalDir = normalize(position);
          float ripple = sin(position.x * 8.0 + uTime * 2.1) * cos(position.y * 8.0 - uTime * 1.8) * 0.006;
          vec3 displaced = position + vNormalDir * ripple;
          vWorldNormal = normalize(normalMatrix * vNormalDir);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(displaced, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        uniform float uTime;
        uniform vec3 uDeepColor;
        uniform vec3 uShallowColor;
        uniform vec3 uFoamColor;
        uniform vec3 uPondDir;
        varying vec3 vNormalDir;
        varying vec3 vWorldNormal;

        void main() {
          vec3 d = normalize(vNormalDir);
          vec3 pDir = normalize(uPondDir);
          vec3 tA = normalize(vec3(-pDir.z, 0.0, pDir.x));
          vec3 tB = normalize(cross(pDir, tA));
          float theta = atan(dot(d, tB), dot(d, tA));
          float edge = 0.39 + 0.042 * sin(theta * 2.0 + 0.6) + 0.024 * cos(theta * 3.0);

          float ang = acos(clamp(dot(d, pDir), -1.0, 1.0));
          if (ang > edge + 0.035) discard;

          float depthT = smoothstep(0.05, edge, ang);
          vec3 col = mix(uDeepColor, uShallowColor, depthT);

          // Soft concentric water ripples + gentle sparkle
          float ring1 = sin((edge - ang) * 58.0 - uTime * 2.6) * 0.5 + 0.5;
          float ring2 = sin(ang * 32.0 + theta * 3.0 + uTime * 1.8) * 0.5 + 0.5;
          col += uFoamColor * smoothstep(0.74, 0.98, ring1 * 0.6 + ring2 * 0.4) * 0.16;

          // Smooth shoreline foam band & feathered alpha edge (no jagged polygon cutout!)
          float foamBand = smoothstep(edge - 0.055, edge - 0.008, ang);
          col = mix(col, uFoamColor, foamBand * (0.55 + 0.3 * ring1));
          float alpha = 0.88 * (1.0 - smoothstep(edge - 0.012, edge + 0.032, ang));

          float fresnel = pow(1.0 - abs(vWorldNormal.z), 2.4);
          col += vec3(0.18, 0.24, 0.3) * fresnel;

          gl_FragColor = vec4(col, alpha);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }
      `,
    });
    waterMesh = new THREE.Mesh(waterGeo, waterMat);
    waterMesh.name = 'planet_pond';
    root.add(waterMesh);

    // 3. Gentle Dreamy Atmospheric Fresnel Halo (subtle, never harsh white ring!)
    const atmoMat = new THREE.ShaderMaterial({
      transparent: true,
      side: THREE.BackSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uColor: { value: new THREE.Color(theme.atmosphereColor) },
      },
      vertexShader: /* glsl */ `
        varying vec3 vNormalView;
        void main() {
          vNormalView = normalize(normalMatrix * normal);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        uniform vec3 uColor;
        varying vec3 vNormalView;
        void main() {
          float rim = pow(clamp(0.66 + dot(vNormalView, vec3(0.0, 0.0, 1.0)), 0.0, 1.0), 3.4);
          gl_FragColor = vec4(uColor, rim * 0.14);
        }
      `,
    });
    atmosphereMesh = new THREE.Mesh(new THREE.SphereGeometry(PLANET_RADIUS * 1.11, 32, 24), atmoMat);
    root.add(atmosphereMesh);

    // Deterministic seeded RNG per theme so initial prop counts (11 trees, 24 flowers) are 100% consistent across reloads!
    const themeSeed =
      theme.id.split('').reduce((acc, ch) => acc + ch.charCodeAt(0) * 31, 0) + 1234;
    const seededRng = makeSeededRng(themeSeed);

    // 4. Cozy Garden Bench & Warm Lantern
    const benchDir = new THREE.Vector3(-0.54, 0.68, 0.495).normalize();
    const bench = buildCozyBenchAndLantern();
    orientOnSphere(bench, benchDir, -0.015, 0.45);
    propsGroup.add(bench);
    obstacles.push({ dir: benchDir.clone(), minAngle: 0.2, kind: 'bench', mesh: bench });

    // 5. Rocks & Pond Shoreline Stones
    for (let i = 0; i < 8; i++) {
      const nearPond = i < 4;
      const dir = findValidDirection({ nearPond, minAngle: 0.11, rng: seededRng });
      if (!dir) continue;
      const rock = buildRockMesh(theme, 0.75 + seededRng() * 0.55);
      orientOnSphere(rock, dir, -0.02, seededRng() * Math.PI * 2);
      propsGroup.add(rock);
      obstacles.push({ dir: dir.clone(), minAngle: 0.11, kind: 'rock', mesh: rock });
    }

    // 6. Initial Lush Trees (exact 11)
    let treesPlaced = 0;
    for (let i = 0; i < 40 && treesPlaced < 11; i++) {
      const dir = findValidDirection({ minAngle: 0.18, rng: seededRng });
      if (!dir) continue;
      spawnPropInternal('tree', dir, treesPlaced, false, seededRng);
      treesPlaced++;
    }

    // 7. Initial Wildflowers (exact 24)
    let flowersPlaced = 0;
    for (let i = 0; i < 80 && flowersPlaced < 24; i++) {
      const dir = findValidDirection({
        nearPond: flowersPlaced < 6,
        minAngle: 0.075,
        rng: seededRng,
      });
      if (!dir) continue;
      spawnPropInternal('flower', dir, flowersPlaced, false, seededRng);
      flowersPlaced++;
    }

    // 8. Instanced Meadow Grass + High-Orbit Fluffy Clouds
    buildInstancedGrass(theme);
    buildClouds(theme);
  }

  function spawnPropInternal(
    kind,
    dir,
    variantIndex = Math.floor(Math.random() * 12),
    animatePop = true,
    rng = Math.random
  ) {
    const mesh =
      kind === 'tree'
        ? buildTreeMesh(currentTheme, variantIndex)
        : buildFlowerMesh(currentTheme, variantIndex);

    const scaleTarget = kind === 'tree' ? 0.88 + rng() * 0.32 : 0.92 + rng() * 0.34;
    orientOnSphere(mesh, dir, -0.015, rng() * Math.PI * 2);
    propsGroup.add(mesh);

    const minAngle = kind === 'tree' ? 0.17 : 0.075;
    const item = {
      kind,
      dir: dir.clone(),
      minAngle,
      mesh,
      baseScale: scaleTarget,
      waterBoost: 1.0,
      swayPhase: rng() * Math.PI * 2,
      baseQuat: mesh.quaternion.clone(),
    };
    obstacles.push(item);
    plantedItems.push(item);
    swayingProps.push(item);

    if (animatePop) {
      mesh.scale.setScalar(0.01);
      gsap.to(mesh.scale, {
        x: scaleTarget,
        y: scaleTarget,
        z: scaleTarget,
        duration: 0.52,
        ease: 'back.out(1.75)',
      });
    } else {
      mesh.scale.setScalar(scaleTarget);
    }
    return item;
  }

  function plantAtDirection(kind, dir, animatePop = true) {
    const norm = dir.clone().normalize();
    const minAngle = kind === 'tree' ? 0.15 : 0.068;
    let targetDir = norm;
    if (!canPlaceAt(targetDir, minAngle, true)) {
      const tangentA = new THREE.Vector3(-norm.z, 0, norm.x);
      if (tangentA.lengthSq() < 0.001) tangentA.set(1, 0, 0);
      tangentA.normalize();
      const tangentB = new THREE.Vector3().crossVectors(norm, tangentA).normalize();
      let found = null;
      for (let ring = 1; ring <= 6 && !found; ring++) {
        for (let s = 0; s < 12; s++) {
          const a = (s / 12) * Math.PI * 2;
          const candidate = norm
            .clone()
            .addScaledVector(tangentA, Math.cos(a) * ring * 0.08)
            .addScaledVector(tangentB, Math.sin(a) * ring * 0.08)
            .normalize();
          if (canPlaceAt(candidate, minAngle, true)) {
            found = candidate;
            break;
          }
        }
      }
      targetDir = found || findValidDirection({ nearFront: true, minAngle });
    }
    if (!targetDir) return null;
    return spawnPropInternal(kind, targetDir, Math.floor(Math.random() * 20), animatePop);
  }

  function waterNearbyPlants(centerDir = null) {
    let wateredCount = 0;
    for (const item of plantedItems) {
      if (centerDir && item.dir.angleTo(centerDir) > 0.85) continue;
      item.waterBoost = Math.min(1.26, item.waterBoost + 0.09);
      const targetS = item.baseScale * item.waterBoost;
      gsap.to(item.mesh.scale, {
        x: targetS,
        y: targetS * 1.06,
        z: targetS,
        duration: 0.42,
        ease: 'back.out(1.8)',
      });
      wateredCount++;
    }
    return wateredCount;
  }

  function getNearestFlowerDir(fromDir) {
    let best = null;
    let bestAng = Infinity;
    for (const item of plantedItems) {
      if (item.kind !== 'flower') continue;
      const ang = fromDir.angleTo(item.dir);
      if (ang < bestAng) {
        bestAng = ang;
        best = item.dir.clone();
      }
    }
    return best;
  }

  function setEnvironmentFactors({ windMultiplier = 1, lanternGlow = 0.2, cloudScale = 1 }) {
    windUniforms.uWindStrength.value = windMultiplier;
    for (const mat of lanternMaterials) {
      mat.emissiveIntensity = 0.25 + lanternGlow * 1.8;
    }
    if (lanternLight) {
      lanternLight.intensity = lanternGlow * 2.4;
    }
    if (lanternHalo) {
      lanternHalo.material.opacity = 0.08 + lanternGlow * 0.72;
    }
    for (const cloud of cloudsGroup.children) {
      cloud.scale.setScalar(cloudScale);
    }
  }

  function setTyaWorldPos(worldVec) {
    windUniforms.uTyaPos.value.copy(worldVec);
  }

  function update(dt, elapsed) {
    windUniforms.uTime.value = elapsed;
    waterUniforms.uTime.value = elapsed;

    for (const cloud of cloudsGroup.children) {
      const u = cloud.userData;
      u.lon += u.speed * dt;
      const cosLat = Math.cos(u.lat);
      const dir = _tmpVec
        .set(
          cosLat * Math.cos(u.lon),
          Math.sin(u.lat) + Math.sin(elapsed * 0.6 + u.bobPhase) * 0.03,
          cosLat * Math.sin(u.lon)
        )
        .normalize();
      cloud.position.copy(dir).multiplyScalar(u.orbitRadius);
      _tmpQuat.setFromUnitVectors(UP, dir);
      cloud.quaternion.copy(_tmpQuat);
      cloud.rotateY(u.lon + Math.PI * 0.5);
    }

    const windAmp = 0.025 * windUniforms.uWindStrength.value;
    for (let i = 0; i < swayingProps.length; i++) {
      const p = swayingProps[i];
      const sway =
        Math.sin(elapsed * 2.1 + p.swayPhase) * (p.kind === 'flower' ? windAmp * 1.6 : windAmp * 0.55);
      p.mesh.quaternion.copy(p.baseQuat);
      p.mesh.rotateZ(sway);
    }
  }

  return {
    root,
    get terrainMesh() {
      return terrainMesh;
    },
    get waterMesh() {
      return waterMesh;
    },
    obstacles,
    plantedItems,
    buildPlanet,
    findValidDirection,
    plantAtDirection,
    waterNearbyPlants,
    getNearestFlowerDir,
    setEnvironmentFactors,
    setTyaWorldPos,
    update,
  };
}
