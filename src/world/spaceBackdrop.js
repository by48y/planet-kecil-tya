import * as THREE from 'three';
import { PLANET_THEMES, PLANET_ORDER } from './planetThemes.js';
import { createRadialGlowTexture, createPainterlyTexture } from './textures.js';

export function createSpaceBackdrop(scene) {
  const group = new THREE.Group();
  scene.add(group);

  // 1. Dreamy Cosmos + Soft Nebula Dome
  const domeUniforms = {
    uTime: { value: 0 },
    uTopColor: { value: new THREE.Color(0x4f68a8) },
    uMidColor: { value: new THREE.Color(0xb8c9e8) },
    uBottomColor: { value: new THREE.Color(0xf7ebd9) },
    uNebulaA: { value: new THREE.Color(0xd8c7ff) },
    uNebulaB: { value: new THREE.Color(0x9be2e8) },
    uStarStrength: { value: 0.2 },
  };

  const domeMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: domeUniforms,
    vertexShader: /* glsl */ `
      varying vec3 vWorldDir;
      void main() {
        vWorldDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uTopColor;
      uniform vec3 uMidColor;
      uniform vec3 uBottomColor;
      uniform vec3 uNebulaA;
      uniform vec3 uNebulaB;
      uniform float uStarStrength;
      varying vec3 vWorldDir;

      float hash(vec3 p) {
        p = fract(p * 0.3183099 + 0.1);
        p *= 17.0;
        return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
      }

      float noise(vec3 x) {
        vec3 i = floor(x);
        vec3 f = fract(x);
        f = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(mix(hash(i + vec3(0,0,0)), hash(i + vec3(1,0,0)), f.x),
              mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y),
          mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x),
              mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x), f.y),
          f.z
        );
      }

      float fbm(vec3 p) {
        float v = 0.0;
        float a = 0.5;
        for (int i = 0; i < 4; i++) {
          v += a * noise(p);
          p = p * 2.03 + vec3(0.7, 1.1, 0.4);
          a *= 0.5;
        }
        return v;
      }

      void main() {
        vec3 d = normalize(vWorldDir);
        float h = clamp(d.y * 0.5 + 0.5, 0.0, 1.0);

        vec3 sky = mix(uBottomColor, uMidColor, smoothstep(0.08, 0.54, h));
        sky = mix(sky, uTopColor, smoothstep(0.48, 0.96, h));

        // Soft drifting pastel nebula bands
        float n1 = fbm(d * 2.6 + vec3(uTime * 0.012, -uTime * 0.008, 0.0));
        float n2 = fbm(d * 3.8 - vec3(0.0, uTime * 0.01, uTime * 0.014));
        float nebMask = smoothstep(0.42, 0.82, n1) * (0.22 + 0.38 * uStarStrength);
        float nebMask2 = smoothstep(0.46, 0.86, n2) * (0.16 + 0.34 * uStarStrength);

        sky = mix(sky, uNebulaA, nebMask);
        sky = mix(sky, uNebulaB, nebMask2);

        gl_FragColor = vec4(sky, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });

  const domeMesh = new THREE.Mesh(new THREE.SphereGeometry(85, 32, 24), domeMat);
  group.add(domeMesh);

  // 2. Twinkling 3D Starfield
  const starCount = 520;
  const starPositions = new Float32Array(starCount * 3);
  const starSeeds = new Float32Array(starCount);
  const starSizes = new Float32Array(starCount);

  for (let i = 0; i < starCount; i++) {
    const u = Math.random();
    const v = Math.random();
    const theta = 2 * Math.PI * u;
    const phi = Math.acos(2 * v - 1);
    const r = 46 + Math.random() * 28;
    starPositions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
    starPositions[i * 3 + 1] = r * Math.cos(phi);
    starPositions[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
    starSeeds[i] = Math.random() * 100;
    starSizes[i] = 0.7 + Math.random() * 1.9;
  }

  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.BufferAttribute(starPositions, 3));
  starGeo.setAttribute('aSeed', new THREE.BufferAttribute(starSeeds, 1));
  starGeo.setAttribute('aSize', new THREE.BufferAttribute(starSizes, 1));

  const starUniforms = {
    uTime: { value: 0 },
    uOpacity: { value: 0.25 },
    uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) },
  };

  const starMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: starUniforms,
    vertexShader: /* glsl */ `
      attribute float aSeed;
      attribute float aSize;
      uniform float uTime;
      uniform float uPixelRatio;
      varying float vTwinkle;
      void main() {
        vTwinkle = 0.55 + 0.45 * sin(uTime * 2.2 + aSeed);
        vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
        gl_PointSize = aSize * uPixelRatio * (110.0 / -mvPosition.z) * (0.75 + 0.35 * vTwinkle);
        gl_Position = projectionMatrix * mvPosition;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uOpacity;
      varying float vTwinkle;
      void main() {
        float d = length(gl_PointCoord - vec2(0.5));
        float alpha = smoothstep(0.5, 0.05, d) * vTwinkle * uOpacity;
        if (alpha < 0.01) discard;
        gl_FragColor = vec4(1.0, 0.98, 0.92, alpha);
      }
    `,
  });

  const stars = new THREE.Points(starGeo, starMat);
  group.add(stars);

  // 3. Sun & Crescent Moon celestial bodies
  const glowTex = createRadialGlowTexture('rgba(255,250,225,1)', 'rgba(255,205,140,0.38)');
  const celestialGroup = new THREE.Group();
  group.add(celestialGroup);

  const sunBody = new THREE.Group();
  const sunCore = new THREE.Mesh(
    new THREE.SphereGeometry(1.45, 20, 16),
    new THREE.MeshBasicMaterial({ color: 0xfff3c4 })
  );
  const sunHalo = new THREE.Sprite(
    new THREE.SpriteMaterial({ map: glowTex, color: 0xffd28a, transparent: true, opacity: 0.72, blending: THREE.AdditiveBlending, depthWrite: false })
  );
  sunHalo.scale.set(9.5, 9.5, 1);
  sunBody.add(sunCore, sunHalo);
  sunBody.position.set(22, 18, -24);
  celestialGroup.add(sunBody);

  const moonBody = new THREE.Group();
  const moonCore = new THREE.Mesh(
    new THREE.SphereGeometry(1.2, 20, 16),
    new THREE.MeshBasicMaterial({ color: 0xf4f6ff })
  );
  const moonHalo = new THREE.Sprite(
    new THREE.SpriteMaterial({ map: glowTex, color: 0x9dbbff, transparent: true, opacity: 0.65, blending: THREE.AdditiveBlending, depthWrite: false })
  );
  moonHalo.scale.set(7.5, 7.5, 1);
  moonBody.add(moonCore, moonHalo);
  moonBody.position.set(-20, 17, -22);
  celestialGroup.add(moonBody);

  // 4. Distant Sister Planets floating in space (clickable to fly there!)
  const sisterPlanetsGroup = new THREE.Group();
  group.add(sisterPlanetsGroup);
  const sisterMeshes = [];

  const orbitSlots = [
    { pos: [-17, 7.5, -20], radius: 1.05, hasRing: true },
    { pos: [18, 8.8, -22], radius: 0.92, hasRing: false },
    { pos: [-19, -5.5, -21], radius: 0.88, hasRing: false },
    { pos: [17, -6.2, -19], radius: 1.0, hasRing: true },
  ];

  function rebuildSisterPlanets(activeThemeId) {
    while (sisterPlanetsGroup.children.length > 0) {
      sisterPlanetsGroup.remove(sisterPlanetsGroup.children[0]);
    }
    sisterMeshes.length = 0;

    const others = PLANET_ORDER.filter((id) => id !== activeThemeId);
    others.forEach((id, idx) => {
      const theme = PLANET_THEMES[id];
      const slot = orbitSlots[idx % orbitSlots.length];
      const holder = new THREE.Group();
      holder.position.set(...slot.pos);
      holder.userData = { sisterPlanetId: id, baseY: slot.pos[1], phase: idx * 1.6 };

      const tex = createPainterlyTexture(theme.groundBase, theme.groundLight, theme.groundDark, 300 + idx * 17, 0.24);
      const sphere = new THREE.Mesh(
        new THREE.SphereGeometry(slot.radius, 20, 16),
        new THREE.MeshStandardMaterial({
          map: tex,
          roughness: 0.88,
          metalness: 0.04,
          emissive: new THREE.Color(theme.atmosphereColor),
          emissiveIntensity: 0.14,
        })
      );
      sphere.userData = { sisterPlanetId: id, planetName: theme.name };
      holder.add(sphere);
      sisterMeshes.push(sphere);

      const halo = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: glowTex,
          color: theme.atmosphereColor,
          transparent: true,
          opacity: 0.36,
          depthWrite: false,
        })
      );
      halo.scale.set(slot.radius * 4.2, slot.radius * 4.2, 1);
      holder.add(halo);

      if (slot.hasRing) {
        const ring = new THREE.Mesh(
          new THREE.RingGeometry(slot.radius * 1.35, slot.radius * 1.85, 32),
          new THREE.MeshBasicMaterial({
            color: theme.atmosphereColor,
            side: THREE.DoubleSide,
            transparent: true,
            opacity: 0.42,
          })
        );
        ring.rotation.x = Math.PI * 0.38;
        ring.rotation.y = 0.35;
        holder.add(ring);
      }

      sisterPlanetsGroup.add(holder);
    });
  }

  // 5. Occasional Shooting Star at Dusk/Night
  const shootingStarGeo = new THREE.BufferGeometry().setFromPoints([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(-3.8, 1.4, 0),
  ]);
  const shootingStarMat = new THREE.LineBasicMaterial({
    color: 0xfff8dc,
    transparent: true,
    opacity: 0,
  });
  const shootingStar = new THREE.Line(shootingStarGeo, shootingStarMat);
  group.add(shootingStar);
  let shootTimer = 4;
  let shootLife = 0;
  const shootVel = new THREE.Vector3();

  // Target palette lerp state
  const targetColors = {
    top: new THREE.Color(0x4f68a8),
    mid: new THREE.Color(0xb8c9e8),
    bottom: new THREE.Color(0xf7ebd9),
    nebA: new THREE.Color(0xd8c7ff),
    nebB: new THREE.Color(0x9be2e8),
    starStrength: 0.2,
    isNight: false,
  };

  function applyAtmosphere(timePreset) {
    targetColors.top.setHex(timePreset.skyTop);
    targetColors.mid.setHex(timePreset.skyMid);
    targetColors.bottom.setHex(timePreset.skyBottom);
    targetColors.nebA.setHex(timePreset.nebulaA);
    targetColors.nebB.setHex(timePreset.nebulaB);
    targetColors.starStrength = timePreset.starStrength;
    targetColors.isNight = timePreset.id === 'malam' || timePreset.id === 'senja';
  }

  function update(dt, elapsed) {
    domeUniforms.uTime.value = elapsed;
    starUniforms.uTime.value = elapsed;

    const lerpRate = Math.min(1, dt * 2.8);
    domeUniforms.uTopColor.value.lerp(targetColors.top, lerpRate);
    domeUniforms.uMidColor.value.lerp(targetColors.mid, lerpRate);
    domeUniforms.uBottomColor.value.lerp(targetColors.bottom, lerpRate);
    domeUniforms.uNebulaA.value.lerp(targetColors.nebA, lerpRate);
    domeUniforms.uNebulaB.value.lerp(targetColors.nebB, lerpRate);
    domeUniforms.uStarStrength.value += (targetColors.starStrength - domeUniforms.uStarStrength.value) * lerpRate;
    starUniforms.uOpacity.value = domeUniforms.uStarStrength.value;

    stars.rotation.y = elapsed * 0.008;

    // Crossfade sun and moon gently
    const moonShow = domeUniforms.uStarStrength.value > 0.5 ? 1 : 0.08;
    const sunShow = domeUniforms.uStarStrength.value < 0.7 ? 1 : 0.0;
    sunBody.visible = sunShow > 0.02;
    moonBody.visible = moonShow > 0.1;
    sunBody.position.y = 16 + Math.sin(elapsed * 0.35) * 0.6;
    moonBody.position.y = 16.5 + Math.cos(elapsed * 0.32) * 0.6;

    // Float distant sister planets
    for (const holder of sisterPlanetsGroup.children) {
      holder.position.y = holder.userData.baseY + Math.sin(elapsed * 0.7 + holder.userData.phase) * 0.42;
      holder.rotation.y = elapsed * 0.14;
    }

    // Shooting stars when starry
    if (domeUniforms.uStarStrength.value > 0.45) {
      if (shootLife > 0) {
        shootLife -= dt;
        shootingStar.position.addScaledVector(shootVel, dt);
        shootingStarMat.opacity = Math.max(0, Math.sin((shootLife / 0.85) * Math.PI) * 0.9);
      } else {
        shootTimer -= dt;
        if (shootTimer <= 0) {
          shootTimer = 5 + Math.random() * 7;
          shootLife = 0.85;
          shootingStar.position.set(-18 + Math.random() * 26, 12 + Math.random() * 14, -26 - Math.random() * 10);
          shootVel.set(18 + Math.random() * 8, -7 - Math.random() * 4, 0);
        }
      }
    } else {
      shootingStarMat.opacity = 0;
    }
  }

  return {
    group,
    sisterMeshes,
    rebuildSisterPlanets,
    applyAtmosphere,
    update,
  };
}
