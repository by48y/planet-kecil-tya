import * as THREE from 'three';
import gsap from 'gsap';
import { createPainterlyTexture } from './textures.js';

export const PLANET_RADIUS = 3.2;
export const WATER_RADIUS = PLANET_RADIUS - 0.035;
// Pond centered in upper-right-front hemisphere so both meadow & pond show right on load
export const POND_CENTER_DIR = new THREE.Vector3(0.56, 0.48, 0.675).normalize();
export const POND_RADIUS_ANGLE = 0.39;

const UP = new THREE.Vector3(0, 1, 0);
const _tmpVec = new THREE.Vector3();
const _tmpQuat = new THREE.Quaternion();

function pondBoundaryAngle(dir) {
  // Organic clover/kidney shoreline modulation around POND_CENTER_DIR
  const tangentA = new THREE.Vector3(-POND_CENTER_DIR.z, 0, POND_CENTER_DIR.x).normalize();
  const tangentB = new THREE.Vector3().crossVectors(POND_CENTER_DIR, tangentA).normalize();
  const ax = dir.dot(tangentA);
  const ay = dir.dot(tangentB);
  const theta = Math.atan2(ay, ax);
  return POND_RADIUS_ANGLE + 0.045 * Math.sin(theta * 2.0 + 0.6) + 0.025 * Math.cos(theta * 3.0);
}

/**
 * Deterministic spherical terrain height for any normalized direction vector.
 * Ensures Tya, trees, flowers, grass, and critters sit flush on the surface with 0 gaps.
 */
export function getTerrainRadius(dir) {
  const nx = dir.x;
  const ny = dir.y;
  const nz = dir.z;

  // Gentle storybook rolling hills
  const hills =
    0.045 * Math.sin(nx * 3.1 + nz * 2.2) +
    0.032 * Math.cos(ny * 3.6 - nx * 2.4) +
    0.02 * Math.sin((nx + ny + nz) * 4.5);

  // Smooth pond basin depression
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
  let currentTheme = null;
  const obstacles = [];
  const plantedItems = [];
  const swayingProps = [];
  const lanternMaterials = [];

  // Shared wind uniform injected into grass shader
  const windUniforms = {
    uTime: { value: 0 },
    uWindStrength: { value: 1.0 },
  };

  function clearChildren(group) {
    while (group.children.length > 0) {
      const child = group.children[0];
      group.remove(child);
    }
  }

  function canPlaceAt(dir, minAngle, allowNearWater = false) {
    if (isWaterDirection(dir, allowNearWater ? 0.004 : 0.026)) return false;
    // Keep Tya's initial spawn clearing at front-center open
    const spawnDir = new THREE.Vector3(-0.14, 0.42, 0.896).normalize();
    if (dir.angleTo(spawnDir) < minAngle + 0.16) return false;

    for (const obs of obstacles) {
      if (dir.angleTo(obs.dir) < minAngle + obs.minAngle) return false;
    }
    return true;
  }

  function randomSphereDir() {
    const u = Math.random();
    const v = Math.random();
    const theta = 2 * Math.PI * u;
    const phi = Math.acos(2 * v - 1);
    return new THREE.Vector3(
      Math.sin(phi) * Math.cos(theta),
      Math.cos(phi),
      Math.sin(phi) * Math.sin(theta)
    ).normalize();
  }

  function findValidDirection({ nearPond = false, nearFront = false, minAngle = 0.12 } = {}) {
    const tangentA = new THREE.Vector3(-POND_CENTER_DIR.z, 0, POND_CENTER_DIR.x).normalize();
    const tangentB = new THREE.Vector3().crossVectors(POND_CENTER_DIR, tangentA).normalize();

    for (let attempt = 0; attempt < 180; attempt++) {
      let dir;
      if (nearPond) {
        const theta = Math.random() * Math.PI * 2;
        const ringAngle = POND_RADIUS_ANGLE + 0.08 + Math.random() * 0.14;
        dir = new THREE.Vector3()
          .copy(POND_CENTER_DIR)
          .multiplyScalar(Math.cos(ringAngle))
          .addScaledVector(tangentA, Math.sin(ringAngle) * Math.cos(theta))
          .addScaledVector(tangentB, Math.sin(ringAngle) * Math.sin(theta))
          .normalize();
      } else if (nearFront) {
        dir = new THREE.Vector3(
          (Math.random() - 0.5) * 1.3,
          -0.15 + Math.random() * 0.95,
          0.35 + Math.random() * 0.9
        ).normalize();
      } else {
        dir = randomSphereDir();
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
    const trunkTex = createPainterlyTexture(theme.trunkColor, theme.trunkColor, 0x2b1d16, 40 + variantIndex);
    const trunkMat = new THREE.MeshStandardMaterial({ map: trunkTex, roughness: 0.92, metalness: 0.02 });
    const paletteHex = theme.canopyColors[variantIndex % theme.canopyColors.length];
    const canopyTex = createPainterlyTexture(paletteHex, paletteHex, theme.groundDark, 80 + variantIndex, 0.22);
    const canopyMat = new THREE.MeshStandardMaterial({
      map: canopyTex,
      roughness: 0.88,
      metalness: 0.03,
      emissive: theme.treeStyle === 'crystal' || theme.treeStyle === 'star' ? new THREE.Color(paletteHex) : new THREE.Color(0x000000),
      emissiveIntensity: theme.treeStyle === 'crystal' ? 0.28 : theme.treeStyle === 'star' ? 0.18 : 0,
    });

    if (theme.treeStyle === 'pine') {
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.085, 0.34, 8), trunkMat);
      trunk.position.y = 0.14;
      trunk.castShadow = true;
      tree.add(trunk);

      for (let tier = 0; tier < 3; tier++) {
        const cone = new THREE.Mesh(
          new THREE.ConeGeometry(0.32 - tier * 0.065, 0.36 - tier * 0.04, 9),
          canopyMat
        );
        cone.position.y = 0.36 + tier * 0.2;
        cone.castShadow = true;
        cone.receiveShadow = true;
        tree.add(cone);
      }
    } else if (theme.treeStyle === 'palm') {
      // Curved segmented coconut trunk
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
        const frond = new THREE.Mesh(new THREE.SphereGeometry(0.22, 8, 6), canopyMat);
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
        shard.position.set(c === 0 ? 0 : Math.cos(ang) * 0.12, h * 0.45, c === 0 ? 0 : Math.sin(ang) * 0.12);
        shard.rotation.z = c === 0 ? 0.05 : -0.28 * Math.cos(ang);
        shard.rotation.x = c === 0 ? 0 : 0.28 * Math.sin(ang);
        shard.castShadow = true;
        tree.add(shard);
      }
    } else {
      // Storybook puff-cloud tree (meadow & star themes — cozy gnarly trunk + clustered round puffs)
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
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.018, 0.19, 6), stemMat);
    stem.position.y = 0.085;
    flower.add(stem);

    // Two tiny leaves on stem
    const leafGeo = new THREE.SphereGeometry(0.035, 7, 5);
    const leafL = new THREE.Mesh(leafGeo, stemMat);
    leafL.scale.set(1.3, 0.35, 0.65);
    leafL.position.set(-0.035, 0.07, 0);
    leafL.rotation.z = 0.35;
    flower.add(leafL);

    const head = new THREE.Group();
    head.position.y = 0.185;
    head.rotation.x = 0.22; // Slightly tilted upward & outward so petals read clearly

    const isGlow = theme.id === 'kristal' || theme.id === 'bintang';
    const petalMat = new THREE.MeshStandardMaterial({
      color: pal.petal,
      roughness: 0.82,
      metalness: 0.02,
      emissive: isGlow ? new THREE.Color(pal.petal) : new THREE.Color(0x000000),
      emissiveIntensity: isGlow ? 0.3 : 0,
    });
    const centerMat = new THREE.MeshStandardMaterial({
      color: pal.center,
      roughness: 0.75,
      emissive: new THREE.Color(pal.center),
      emissiveIntensity: isGlow ? 0.45 : 0.1,
    });

    const petalCount = 6;
    const petalGeo = new THREE.SphereGeometry(0.044, 8, 6);
    for (let p = 0; p < petalCount; p++) {
      const ang = (p / petalCount) * Math.PI * 2;
      const petal = new THREE.Mesh(petalGeo, petalMat);
      petal.scale.set(1.15, 0.42, 0.78);
      petal.position.set(Math.cos(ang) * 0.052, 0, Math.sin(ang) * 0.052);
      petal.rotation.y = -ang;
      head.add(petal);
    }

    const center = new THREE.Mesh(new THREE.SphereGeometry(0.034, 8, 6), centerMat);
    center.scale.y = 0.65;
    center.position.y = 0.01;
    head.add(center);

    flower.add(head);
    return flower;
  }

  function buildRockMesh(theme, scale = 1) {
    const rockTex = createPainterlyTexture(theme.rockColor, 0xffffff, 0x3a3542, 222, 0.2);
    const rock = new THREE.Mesh(
      new THREE.DodecahedronGeometry(0.13 * scale, 1),
      new THREE.MeshStandardMaterial({ map: rockTex, roughness: 0.93, metalness: 0.03 })
    );
    rock.scale.set(1.2, 0.72, 0.95);
    rock.position.y = 0.04 * scale;
    rock.castShadow = true;
    rock.receiveShadow = true;
    const wrap = new THREE.Group();
    wrap.add(rock);
    return wrap;
  }

  function buildCozyBenchAndLantern(theme) {
    const group = new THREE.Group();
    const woodMat = new THREE.MeshStandardMaterial({
      map: createPainterlyTexture(0xa87956, 0xc79873, 0x6e4a32, 91),
      roughness: 0.9,
    });

    // Cute miniature park bench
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

    // Warm cozy garden lantern beside bench (glows softly at dusk & night!)
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.024, 0.42, 7), woodMat);
    post.position.set(0.29, 0.2, 0.02);
    post.castShadow = true;
    group.add(post);

    const lampMat = new THREE.MeshStandardMaterial({
      color: 0xfff0c2,
      emissive: new THREE.Color(0xffb85c),
      emissiveIntensity: 0.35,
      roughness: 0.4,
    });
    lanternMaterials.push(lampMat);

    const lampBulb = new THREE.Mesh(new THREE.SphereGeometry(0.062, 10, 8), lampMat);
    lampBulb.position.set(0.29, 0.42, 0.02);
    const lampCap = new THREE.Mesh(new THREE.ConeGeometry(0.085, 0.065, 8), woodMat);
    lampCap.position.set(0.29, 0.48, 0.02);
    group.add(lampBulb, lampCap);

    return group;
  }

  function buildClouds(theme) {
    clearChildren(cloudsGroup);
    const cloudMat = new THREE.MeshStandardMaterial({
      color: theme.cloudColor,
      roughness: 0.95,
      metalness: 0,
      transparent: true,
      opacity: 0.9,
    });

    const cloudCount = 6;
    for (let i = 0; i < cloudCount; i++) {
      const cloud = new THREE.Group();
      const puffs = 3 + (i % 2);
      for (let p = 0; p < puffs; p++) {
        const r = p === 1 ? 0.26 : 0.19;
        const puff = new THREE.Mesh(new THREE.SphereGeometry(r, 12, 10), cloudMat);
        puff.position.set((p - (puffs - 1) / 2) * 0.21, p === 1 ? 0.04 : 0, (p % 2) * 0.04);
        puff.scale.y = 0.72;
        cloud.add(puff);
      }

      const orbitRadius = PLANET_RADIUS + 1.25 + (i % 3) * 0.24;
      const lat = -0.55 + (i / (cloudCount - 1)) * 1.15;
      const lon = (i / cloudCount) * Math.PI * 2;
      cloud.userData = {
        orbitRadius,
        lat,
        lon,
        speed: 0.07 + (i % 3) * 0.025,
        bobPhase: i * 1.3,
      };
      cloudsGroup.add(cloud);
    }
  }

  function buildInstancedGrass(theme) {
    if (grassInstanced) {
      root.remove(grassInstanced);
      grassInstanced.geometry.dispose();
      grassInstanced.material.dispose();
      grassInstanced = null;
    }

    // Stylized tapered meadow grass blade geometry
    const bladeGeo = new THREE.ConeGeometry(0.026, 0.17, 4, 3);
    bladeGeo.translate(0, 0.08, 0);

    const grassMat = new THREE.MeshLambertMaterial({
      color: theme.grassTip,
    });

    grassMat.onBeforeCompile = (shader) => {
      shader.uniforms.uTime = windUniforms.uTime;
      shader.uniforms.uWindStrength = windUniforms.uWindStrength;
      shader.vertexShader = shader.vertexShader
        .replace(
          '#include <common>',
          /* glsl */ `
          #include <common>
          uniform float uTime;
          uniform float uWindStrength;
          `
        )
        .replace(
          '#include <begin_vertex>',
          /* glsl */ `
          #include <begin_vertex>
          float tipFactor = clamp(position.y / 0.17, 0.0, 1.0);
          vec4 instPos = instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
          float wave = sin(uTime * 2.4 + instPos.x * 2.8 + instPos.z * 2.8 + instPos.y * 1.9);
          transformed.x += wave * 0.048 * tipFactor * tipFactor * uWindStrength;
          transformed.z += cos(uTime * 1.9 + instPos.z * 3.1) * 0.032 * tipFactor * tipFactor * uWindStrength;
          `
        );
    };

    const maxBlades = 1550;
    grassInstanced = new THREE.InstancedMesh(bladeGeo, grassMat, maxBlades);
    grassInstanced.receiveShadow = true;

    const dummy = new THREE.Object3D();
    const baseCol = new THREE.Color(theme.grassBase);
    const tipCol = new THREE.Color(theme.grassTip);
    const workCol = new THREE.Color();

    let count = 0;
    let guard = 0;
    while (count < maxBlades && guard < maxBlades * 4) {
      guard++;
      const dir = randomSphereDir();
      if (isWaterDirection(dir, 0.028)) continue;

      const r = getTerrainRadius(dir) - 0.012;
      dummy.position.copy(dir).multiplyScalar(r);
      _tmpQuat.setFromUnitVectors(UP, dir);
      dummy.quaternion.copy(_tmpQuat);
      dummy.rotateY(Math.random() * Math.PI * 2);
      const s = 0.72 + Math.random() * 0.75;
      dummy.scale.set(s, s * (0.8 + Math.random() * 0.55), s);
      dummy.updateMatrix();

      grassInstanced.setMatrixAt(count, dummy.matrix);
      workCol.copy(baseCol).lerp(tipCol, Math.random() * 0.85);
      grassInstanced.setColorAt(count, workCol);
      count++;
    }

    grassInstanced.count = count;
    grassInstanced.instanceMatrix.needsUpdate = true;
    if (grassInstanced.instanceColor) grassInstanced.instanceColor.needsUpdate = true;
    grassInstanced.computeBoundingSphere();
    root.add(grassInstanced);
  }

  // Water shader uniforms (persisted across updates)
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

    // 1. Sculpted Spherical Terrain with vertex shading around pond shore
    const geo = new THREE.IcosahedronGeometry(PLANET_RADIUS, 22);
    const pos = geo.attributes.position;
    const colors = new Float32Array(pos.count * 3);
    const cGround = new THREE.Color(0xffffff);
    const cShore = new THREE.Color(theme.groundLight).lerp(new THREE.Color(0xfff1d0), 0.35);
    const cBed = new THREE.Color(theme.pondDeep).lerp(new THREE.Color(0x1d3557), 0.35);
    const cWork = new THREE.Color();

    for (let i = 0; i < pos.count; i++) {
      _tmpVec.fromBufferAttribute(pos, i).normalize();
      const r = getTerrainRadius(_tmpVec);
      pos.setXYZ(i, _tmpVec.x * r, _tmpVec.y * r, _tmpVec.z * r);

      if (r < WATER_RADIUS - 0.04) {
        cWork.copy(cBed);
      } else if (r < WATER_RADIUS + 0.035) {
        cWork.copy(cShore);
      } else {
        cWork.copy(cGround);
      }
      colors[i * 3] = cWork.r;
      colors[i * 3 + 1] = cWork.g;
      colors[i * 3 + 2] = cWork.b;
    }
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geo.computeVertexNormals();

    const terrainTex = createPainterlyTexture(theme.groundBase, theme.groundLight, theme.groundDark, 505, 0.24);
    terrainTex.repeat.set(4, 4);

    const terrainMat = new THREE.MeshStandardMaterial({
      map: terrainTex,
      vertexColors: true,
      roughness: 0.92,
      metalness: 0.02,
    });
    terrainMesh = new THREE.Mesh(geo, terrainMat);
    terrainMesh.receiveShadow = true;
    terrainMesh.name = 'planet_ground';
    root.add(terrainMesh);

    // 2. Rippling Spherical Pond Water
    waterUniforms.uDeepColor.value.setHex(theme.pondDeep);
    waterUniforms.uShallowColor.value.setHex(theme.pondShallow);
    waterUniforms.uFoamColor.value.setHex(theme.pondFoam);

    const waterGeo = new THREE.IcosahedronGeometry(WATER_RADIUS, 18);
    const waterMat = new THREE.ShaderMaterial({
      transparent: true,
      uniforms: waterUniforms,
      vertexShader: /* glsl */ `
        uniform float uTime;
        varying vec3 vNormalDir;
        varying vec3 vWorldNormal;
        void main() {
          vNormalDir = normalize(position);
          float ripple = sin(position.x * 9.0 + uTime * 2.4) * cos(position.z * 9.0 - uTime * 2.0) * 0.009;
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
          float ang = acos(clamp(dot(normalize(vNormalDir), normalize(uPondDir)), -1.0, 1.0));
          if (ang > 0.56) discard;

          float rim = smoothstep(0.08, 0.39, ang);
          vec3 col = mix(uDeepColor, uShallowColor, rim);

          // Gentle animated water caustics & shoreline foam ring
          float waveRing = sin(ang * 44.0 - uTime * 3.0) * 0.5 + 0.5;
          float shimmer = sin(vNormalDir.x * 26.0 + uTime * 2.7) * cos(vNormalDir.y * 26.0 - uTime * 2.1);
          col += uFoamColor * max(0.0, shimmer) * 0.14;
          col = mix(col, uFoamColor, smoothstep(0.33, 0.41, ang) * (0.45 + 0.35 * waveRing));

          // Soft Fresnel highlight
          float fresnel = pow(1.0 - abs(vWorldNormal.z), 2.2);
          col += vec3(0.22, 0.28, 0.32) * fresnel;

          gl_FragColor = vec4(col, 0.88);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }
      `,
    });
    waterMesh = new THREE.Mesh(waterGeo, waterMat);
    waterMesh.name = 'planet_pond';
    root.add(waterMesh);

    // 3. Soft Atmospheric Fresnel Rim Shell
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
          float rim = pow(clamp(0.72 + dot(vNormalView, vec3(0.0, 0.0, 1.0)), 0.0, 1.0), 2.8);
          gl_FragColor = vec4(uColor, rim * 0.24);
        }
      `,
    });
    atmosphereMesh = new THREE.Mesh(new THREE.SphereGeometry(PLANET_RADIUS * 1.13, 28, 20), atmoMat);
    root.add(atmosphereMesh);

    // 4. Cozy Garden Bench & Lantern placed overlooking the meadow & pond!
    const benchDir = new THREE.Vector3(-0.46, 0.56, 0.688).normalize();
    const bench = buildCozyBenchAndLantern(theme);
    orientOnSphere(bench, benchDir, -0.015, 0.45);
    propsGroup.add(bench);
    obstacles.push({ dir: benchDir.clone(), minAngle: 0.2, kind: 'bench', mesh: bench });

    // 5. Rocks & Pond Shoreline Stones
    for (let i = 0; i < 9; i++) {
      const nearPond = i < 5;
      const dir = findValidDirection({ nearPond, minAngle: 0.11 });
      if (!dir) continue;
      const rock = buildRockMesh(theme, 0.75 + Math.random() * 0.65);
      orientOnSphere(rock, dir, -0.02, Math.random() * Math.PI * 2);
      propsGroup.add(rock);
      obstacles.push({ dir: dir.clone(), minAngle: 0.11, kind: 'rock', mesh: rock });
    }

    // 6. Initial Lush Trees (11 around the globe)
    for (let i = 0; i < 11; i++) {
      const dir = findValidDirection({ minAngle: 0.2 });
      if (!dir) continue;
      spawnPropInternal('tree', dir, i, false);
    }

    // 7. Initial Wildflower Clusters (24 scattered across meadow & pond shore)
    for (let i = 0; i < 24; i++) {
      const dir = findValidDirection({ nearPond: i < 6, minAngle: 0.085 });
      if (!dir) continue;
      spawnPropInternal('flower', dir, i, false);
    }

    // 8. Instanced Wind-Swaying Grass + Orbiting Miniature Clouds
    buildInstancedGrass(theme);
    buildClouds(theme);
  }

  function spawnPropInternal(kind, dir, variantIndex = Math.floor(Math.random() * 12), animatePop = true) {
    const mesh =
      kind === 'tree'
        ? buildTreeMesh(currentTheme, variantIndex)
        : buildFlowerMesh(currentTheme, variantIndex);

    const scaleTarget = kind === 'tree' ? 0.88 + Math.random() * 0.34 : 0.92 + Math.random() * 0.38;
    orientOnSphere(mesh, dir, -0.015, Math.random() * Math.PI * 2);
    propsGroup.add(mesh);

    const minAngle = kind === 'tree' ? 0.19 : 0.085;
    const item = {
      kind,
      dir: dir.clone(),
      minAngle,
      mesh,
      baseScale: scaleTarget,
      waterBoost: 1.0,
      swayPhase: Math.random() * Math.PI * 2,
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

  function plantAtDirection(kind, dir) {
    const norm = dir.clone().normalize();
    const minAngle = kind === 'tree' ? 0.17 : 0.075;
    let targetDir = norm;
    if (!canPlaceAt(targetDir, minAngle, true)) {
      // Nudge slightly to nearest valid spot around requested direction
      const tangentA = new THREE.Vector3(-norm.z, 0, norm.x);
      if (tangentA.lengthSq() < 0.001) tangentA.set(1, 0, 0);
      tangentA.normalize();
      const tangentB = new THREE.Vector3().crossVectors(norm, tangentA).normalize();
      let found = null;
      for (let ring = 1; ring <= 5 && !found; ring++) {
        for (let s = 0; s < 10; s++) {
          const a = (s / 10) * Math.PI * 2;
          const candidate = norm
            .clone()
            .addScaledVector(tangentA, Math.cos(a) * ring * 0.09)
            .addScaledVector(tangentB, Math.sin(a) * ring * 0.09)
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
    return spawnPropInternal(kind, targetDir, Math.floor(Math.random() * 20), true);
  }

  function waterNearbyPlants(centerDir = null) {
    let wateredCount = 0;
    for (const item of plantedItems) {
      if (centerDir && item.dir.angleTo(centerDir) > 0.75) continue;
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
      mat.emissiveIntensity = 0.2 + lanternGlow * 1.6;
    }
    for (const cloud of cloudsGroup.children) {
      cloud.scale.setScalar(cloudScale);
    }
  }

  function update(dt, elapsed) {
    windUniforms.uTime.value = elapsed;
    waterUniforms.uTime.value = elapsed;

    // Orbit miniature clouds gently around the planet
    for (const cloud of cloudsGroup.children) {
      const u = cloud.userData;
      u.lon += u.speed * dt;
      const cosLat = Math.cos(u.lat);
      const dir = _tmpVec.set(
        cosLat * Math.cos(u.lon),
        Math.sin(u.lat) + Math.sin(elapsed * 0.6 + u.bobPhase) * 0.03,
        cosLat * Math.sin(u.lon)
      ).normalize();
      cloud.position.copy(dir).multiplyScalar(u.orbitRadius);
      _tmpQuat.setFromUnitVectors(UP, dir);
      cloud.quaternion.copy(_tmpQuat);
      cloud.rotateY(u.lon + Math.PI * 0.5);
    }

    // Subtle breeze sway on flowers & tree crowns
    const windAmp = 0.025 * windUniforms.uWindStrength.value;
    for (let i = 0; i < swayingProps.length; i++) {
      const p = swayingProps[i];
      const sway = Math.sin(elapsed * 2.1 + p.swayPhase) * (p.kind === 'flower' ? windAmp * 1.6 : windAmp * 0.55);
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
    update,
  };
}
