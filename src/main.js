import './style.css';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { PLANET_THEMES, TIME_PRESETS, WEATHER_PRESETS } from './world/planetThemes.js';
import { createSpaceBackdrop } from './world/spaceBackdrop.js';
import { createPlanetWorld } from './world/planetBuilder.js';
import { createLivingCreatures } from './world/creatures.js';
import { createTyaModel } from './character/tyaModel.js';
import { createTyaController } from './character/tyaController.js';
import { createTyaBrain } from './character/tyaBrain.js';
import { createCozyAudio } from './ui/audio.js';
import { createHudController } from './ui/hud.js';

const container = document.getElementById('canvas-container');

// 1. Renderer Setup (capped DPR <= 2 for mobile & laptop 60fps smoothness)
const renderer = new THREE.WebGLRenderer({
  antialias: true,
  powerPreference: 'high-performance',
});
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.06;
container.appendChild(renderer.domElement);

// 2. Scene & Responsive Camera
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(45, window.innerWidth / window.innerHeight, 0.1, 180);

function getIdealCameraDistance() {
  const aspect = window.innerWidth / Math.max(1, window.innerHeight);
  if (aspect < 0.56) return 15.6; // Tall mobile portrait (e.g. 375x812): shows full round planet + clouds + space!
  if (aspect < 0.78) return 13.0; // Tablet / wide mobile portrait
  if (aspect < 1.1) return 10.2;
  return 8.6; // Desktop widescreen
}

// Cozy diorama framing: whole planet centered & Tya standing upright facing the viewer!
camera.position.set(-0.25, 3.25, getIdealCameraDistance());

const controls = new OrbitControls(camera, renderer.domElement);
controls.target.set(0, 0.88, 0);
controls.enableDamping = true;
controls.dampingFactor = 0.065;
controls.enablePan = false;
controls.minDistance = 4.35;
controls.maxDistance = 19.5;
controls.rotateSpeed = 0.78;
controls.zoomSpeed = 0.85;

// 3. Storybook Soft Lighting (Hemisphere + Warm Directional Sun with crisp 2048 soft shadow frustum)
const hemiLight = new THREE.HemisphereLight(0xfff8ee, 0x829168, 1.28);
scene.add(hemiLight);

const sunLight = new THREE.DirectionalLight(0xfff1d6, 2.15);
sunLight.position.set(6, 9, 8);
sunLight.castShadow = true;
sunLight.shadow.mapSize.set(2048, 2048);
sunLight.shadow.radius = 3;
sunLight.shadow.camera.near = 1;
sunLight.shadow.camera.far = 24;
const sBound = 6.4;
sunLight.shadow.camera.left = -sBound;
sunLight.shadow.camera.right = sBound;
sunLight.shadow.camera.top = sBound;
sunLight.shadow.camera.bottom = -sBound;
sunLight.shadow.bias = -0.0004;
sunLight.shadow.normalBias = 0.038;
scene.add(sunLight);

// Soft rim fill light from back-left so night & dusk silhouettes stay colorful and lush
const rimLight = new THREE.DirectionalLight(0xb9c8ff, 0.55);
rimLight.position.set(-7, -4, -6);
scene.add(rimLight);

// 4. World, Character, Audio & AI Initialization
const audio = createCozyAudio();
const tyaBrain = createTyaBrain();
const backdrop = createSpaceBackdrop(scene);
const planetWorld = createPlanetWorld(scene);
const creatures = createLivingCreatures(planetWorld.root);

const tyaModel = createTyaModel();
planetWorld.root.add(tyaModel.root);

const tyaController = createTyaController({
  tyaModel,
  planetWorld,
  camera,
  audio,
});

// Active Environment State
const TIME_ORDER = ['pagi', 'siang', 'senja', 'malam'];
const WEATHER_ORDER = ['cerah', 'angin', 'hujan', 'salju'];

let currentThemeId = PLANET_THEMES[tyaBrain.memory.currentPlanet] ? tyaBrain.memory.currentPlanet : 'taman';
let currentTimeId = PLANET_THEMES[currentThemeId].defaultTime;
let currentWeatherId = PLANET_THEMES[currentThemeId].defaultWeather;

// Target lighting lerp state for buttery-smooth day/night/weather transitions
const lightTargets = {
  hemiSky: new THREE.Color(0xfff8ee),
  hemiGround: new THREE.Color(0x829168),
  hemiIntensity: 1.25,
  sunColor: new THREE.Color(0xfff1d6),
  sunIntensity: 2.15,
  sunPos: new THREE.Vector3(6, 10, 7),
};

function syncHudStatus() {
  const flowers = planetWorld.plantedItems.filter((i) => i.kind === 'flower').length;
  const trees = planetWorld.plantedItems.filter((i) => i.kind === 'tree').length;
  hud.updateStatus({
    themeId: currentThemeId,
    timeId: currentTimeId,
    weatherId: currentWeatherId,
    flowerCount: flowers,
    treeCount: trees,
    affection: tyaBrain.memory.affection,
  });
}

function applyAtmosphereState(announceReaction = false) {
  const theme = PLANET_THEMES[currentThemeId];
  const timePreset = TIME_PRESETS[currentTimeId];
  const weatherPreset = WEATHER_PRESETS[currentWeatherId];

  tyaBrain.recordEvent('time', currentTimeId);
  tyaBrain.recordEvent('weather', currentWeatherId);

  backdrop.applyAtmosphere(timePreset);

  lightTargets.hemiSky.setHex(timePreset.hemiSky);
  lightTargets.hemiGround.setHex(timePreset.hemiGround);
  lightTargets.hemiIntensity = timePreset.hemiIntensity * weatherPreset.dimLight;
  lightTargets.sunColor.setHex(timePreset.sunColor);
  lightTargets.sunIntensity = timePreset.sunIntensity * weatherPreset.dimLight;
  lightTargets.sunPos.set(...timePreset.sunPos);

  planetWorld.setEnvironmentFactors({
    windMultiplier: weatherPreset.windMultiplier,
    lanternGlow: timePreset.lanternGlow,
    cloudScale: weatherPreset.cloudScale,
  });

  creatures.setAtmosphereState({
    weatherId: currentWeatherId,
    fireflyFactor: timePreset.fireflyFactor,
  });

  tyaController.setTimeContext(currentTimeId);
  audio.setMood({
    scale: theme.musicScale,
    night: currentTimeId === 'malam' || currentTimeId === 'senja',
  });

  syncHudStatus();
  if (announceReaction) {
    tyaSpeak(tyaBrain.getReactionLine('time', currentTimeId));
  }
}

function loadPlanetTheme(themeId, adoptDefaults = true) {
  const theme = PLANET_THEMES[themeId] || PLANET_THEMES.taman;
  currentThemeId = theme.id;
  if (adoptDefaults) {
    currentTimeId = theme.defaultTime;
    currentWeatherId = theme.defaultWeather;
  }

  tyaBrain.recordEvent('planet', currentThemeId);
  planetWorld.buildPlanet(theme);

  // Restore any user-planted flowers & trees persisted on this planet!
  const savedCustom = tyaBrain.memory.customPlantsByPlanet?.[currentThemeId];
  if (Array.isArray(savedCustom)) {
    for (const entry of savedCustom) {
      if (entry && Array.isArray(entry.dir) && entry.dir.length === 3) {
        planetWorld.plantAtDirection(
          entry.kind === 'tree' ? 'tree' : 'flower',
          new THREE.Vector3(entry.dir[0], entry.dir[1], entry.dir[2]).normalize(),
          false
        );
      }
    }
  }

  creatures.rebuildForTheme(theme);
  backdrop.rebuildSisterPlanets(currentThemeId);
  applyAtmosphereState(false);
}

function tyaSpeak(line, duration = 6.5) {
  if (!line) return;
  const speakSecs = Math.min(2.6, Math.max(1.1, line.length * 0.026));
  tyaModel.triggerSpeakAnimation(speakSecs);
  audio.playSpeechStream(line, (strength) => {
    tyaModel.pulseSyllableMouth(strength);
  });
  hud.showSpeech(line, duration);
}

// --- Direct Actions & AI Command Execution ---
function handleCareAction(action, options = {}) {
  audio.unlock();
  if (tyaController.isTraveling) return;

  if (action === 'flower') {
    tyaController.commandPlant('flower', {
      nearPond: Boolean(options.nearPond),
      targetDir: options.targetDir || null,
      onPlanted: (planted) => {
        tyaBrain.recordEvent('flower', options.nearPond ? 'nearPond' : '');
        if (planted?.dir) tyaBrain.rememberCustomPlant(currentThemeId, 'flower', planted.dir);
        syncHudStatus();
        if (!options.silentReaction) {
          tyaSpeak(
            tyaBrain.getReactionLine(
              options.nearPond ? 'planted_flower_pond' : 'planted_flower'
            )
          );
        }
      },
    });
  } else if (action === 'tree') {
    tyaController.commandPlant('tree', {
      nearPond: Boolean(options.nearPond),
      targetDir: options.targetDir || null,
      onPlanted: (planted) => {
        tyaBrain.recordEvent('tree', options.nearPond ? 'nearPond' : '');
        if (planted?.dir) tyaBrain.rememberCustomPlant(currentThemeId, 'tree', planted.dir);
        syncHudStatus();
        if (!options.silentReaction) {
          tyaSpeak(tyaBrain.getReactionLine('planted_tree'));
        }
      },
    });
  } else if (action === 'water') {
    tyaController.commandWater(() => {
      tyaBrain.recordEvent('water');
      syncHudStatus();
      if (!options.silentReaction) tyaSpeak(tyaBrain.getReactionLine('watered'));
    });
  } else if (action === 'eat') {
    tyaBrain.recordEvent('eat');
    tyaController.commandEat();
    syncHudStatus();
    if (!options.silentReaction) tyaSpeak(tyaBrain.getReactionLine('fed'));
  } else if (action === 'play') {
    tyaBrain.recordEvent('play');
    tyaController.commandPlay();
    syncHudStatus();
    if (!options.silentReaction) tyaSpeak(tyaBrain.getReactionLine('played'));
  } else if (action === 'pet') {
    tyaBrain.recordEvent('pet');
    tyaController.commandPet();
    syncHudStatus();
    if (!options.silentReaction) tyaSpeak(tyaBrain.getReactionLine('petted'));
  }
}

function handleTravelToPlanet(targetId, skipPreSpeech = false) {
  audio.unlock();
  if (tyaController.isTraveling) return;
  if (!PLANET_THEMES[targetId]) return;

  if (targetId === currentThemeId) {
    hud.showToast(`Sudah berada di ${PLANET_THEMES[targetId].name}`);
    return;
  }

  if (!skipPreSpeech) {
    tyaSpeak(`Siap meluncur ke ${PLANET_THEMES[targetId].name} naik roket kecil! Wuuush~`, 3.4);
  }

  tyaController.flyToPlanet(
    () => {
      loadPlanetTheme(targetId, true);
    },
    () => {
      tyaSpeak(tyaBrain.getReactionLine('arrived', targetId), 7.0);
    }
  );
}

async function handleUserChat(messageText) {
  audio.unlock();
  const theme = PLANET_THEMES[currentThemeId];
  const decision = await tyaBrain.askTya(messageText, {
    planetName: theme.name,
    activityText: tyaController.getActivityText(),
  });

  if (!decision) return;

  tyaModel.setExpression(decision.emotion || 'happy');
  tyaSpeak(decision.reply, 7.2);

  const act = decision.action;
  if (!act || act.type === 'none') return;

  if (act.type === 'plant') {
    handleCareAction(act.kind === 'tree' ? 'tree' : 'flower', {
      nearPond: act.nearPond,
      silentReaction: true,
    });
  } else if (act.type === 'travel') {
    handleTravelToPlanet(act.planetId, true);
  } else if (act.type === 'water') {
    handleCareAction('water', { silentReaction: true });
  } else if (act.type === 'eat') {
    handleCareAction('eat', { silentReaction: true });
  } else if (act.type === 'play') {
    handleCareAction('play', { silentReaction: true });
  } else if (act.type === 'pet') {
    handleCareAction('pet', { silentReaction: true });
  } else if (act.type === 'sleep') {
    tyaController.commandSleep();
  } else if (act.type === 'wake') {
    tyaController.commandWake();
  } else if (act.type === 'sit') {
    tyaController.commandSit();
  } else if (act.type === 'wave') {
    tyaController.commandWave();
  } else if (act.type === 'setTime' && TIME_PRESETS[act.timeId]) {
    currentTimeId = act.timeId;
    applyAtmosphereState(false);
  } else if (act.type === 'setWeather' && WEATHER_PRESETS[act.weatherId]) {
    currentWeatherId = act.weatherId;
    applyAtmosphereState(false);
  }
}

// 5. HUD Wiring
const hud = createHudController({
  camera,
  tyaModel,
  tyaBrain,
  onAction: (action) => handleCareAction(action),
  onSelectPlanet: (planetId) => handleTravelToPlanet(planetId),
  onCycleTime: () => {
    audio.unlock();
    const idx = (TIME_ORDER.indexOf(currentTimeId) + 1) % TIME_ORDER.length;
    currentTimeId = TIME_ORDER[idx];
    applyAtmosphereState(true);
    hud.showToast(`Waktu: ${TIME_PRESETS[currentTimeId].label}`);
  },
  onCycleWeather: () => {
    audio.unlock();
    const idx = (WEATHER_ORDER.indexOf(currentWeatherId) + 1) % WEATHER_ORDER.length;
    currentWeatherId = WEATHER_ORDER[idx];
    applyAtmosphereState(false);
    hud.showToast(`Cuaca: ${WEATHER_PRESETS[currentWeatherId].label}`);
  },
  onToggleAudio: () => audio.toggle(),
  onSendChat: (txt) => handleUserChat(txt),
});

// Unlock Web Audio cleanly on first user interaction anywhere on the page
window.addEventListener('pointerdown', () => audio.unlock(), { passive: true });
window.addEventListener('keydown', () => audio.unlock(), { passive: true });

// Boot initial planet & warm greeting!
loadPlanetTheme(currentThemeId, true);
setTimeout(() => {
  tyaController.commandWave();
  tyaSpeak(tyaBrain.getReactionLine('welcome'), 8.0);
}, 550);

// 6. Unified Pointer Raycasting (Tap Tya to Pet, Tap Distant Planet to Travel, Double-Tap Meadow to Plant!)
const raycaster = new THREE.Raycaster();
const pointerNdc = new THREE.Vector2();
let downPos = { x: 0, y: 0, time: 0 };
let lastGroundTapTime = 0;

function updatePointerNdc(event) {
  const rect = renderer.domElement.getBoundingClientRect();
  pointerNdc.set(
    ((event.clientX - rect.left) / rect.width) * 2 - 1,
    -((event.clientY - rect.top) / rect.height) * 2 + 1
  );
}

renderer.domElement.addEventListener('pointerdown', (e) => {
  audio.unlock();
  hud.closePopovers();
  downPos = { x: e.clientX, y: e.clientY, time: performance.now() };
});

renderer.domElement.addEventListener('pointerup', (e) => {
  const dist = Math.hypot(e.clientX - downPos.x, e.clientY - downPos.y);
  const dtMs = performance.now() - downPos.time;
  if (dist > 8 || dtMs > 420) return; // Drag orbit, not a tap

  updatePointerNdc(e);
  raycaster.setFromCamera(pointerNdc, camera);

  // A. Check if user tapped Tya directly!
  const tyaHits = raycaster.intersectObject(tyaModel.hitMesh, true);
  if (tyaHits.length > 0) {
    handleCareAction('pet');
    return;
  }

  // B. Check if user tapped a distant sister planet in outer space!
  if (backdrop.sisterMeshes.length > 0) {
    const sisterHits = raycaster.intersectObjects(backdrop.sisterMeshes, false);
    if (sisterHits.length > 0) {
      const pid = sisterHits[0].object.userData?.sisterPlanetId;
      if (pid) {
        handleTravelToPlanet(pid);
        return;
      }
    }
  }

  // C. Double-tap on planet surface plants a flower right where tapped!
  if (planetWorld.terrainMesh) {
    const groundHits = raycaster.intersectObject(planetWorld.terrainMesh, false);
    if (groundHits.length > 0) {
      const now = performance.now();
      if (now - lastGroundTapTime < 360) {
        const hitDir = groundHits[0].point.clone().normalize();
        handleCareAction('flower', { targetDir: hitDir });
        lastGroundTapTime = 0;
      } else {
        lastGroundTapTime = now;
      }
    }
  }
});

// Subtle pointer cursor feedback when hovering Tya or distant sister planets
renderer.domElement.addEventListener('pointermove', (e) => {
  if (e.buttons !== 0) return;
  updatePointerNdc(e);
  raycaster.setFromCamera(pointerNdc, camera);
  const hoverTya = raycaster.intersectObject(tyaModel.hitMesh, false).length > 0;
  const hoverSister =
    !hoverTya &&
    backdrop.sisterMeshes.length > 0 &&
    raycaster.intersectObjects(backdrop.sisterMeshes, false).length > 0;
  renderer.domElement.style.cursor = hoverTya || hoverSister ? 'pointer' : '';
});

// 7. Responsive Resize (adapts camera distance cleanly when switching between desktop & mobile portrait!)
let lastIdealDist = getIdealCameraDistance();
window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / Math.max(1, window.innerHeight);
  camera.updateProjectionMatrix();
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(window.innerWidth, window.innerHeight);

  const nextIdeal = getIdealCameraDistance();
  if (Math.abs(nextIdeal - lastIdealDist) > 0.4) {
    const dirFromTarget = camera.position.clone().sub(controls.target).normalize();
    camera.position.copy(controls.target).addScaledVector(dirFromTarget, nextIdeal);
    lastIdealDist = nextIdeal;
  }
});

renderer.domElement.addEventListener('webglcontextlost', (e) => {
  e.preventDefault();
});

// 8. 60fps Main Animation Loop (visibility-safe timer with clamped dt <= 1/30s)
let lastFrameMs = performance.now();
let elapsed = 0;

document.addEventListener('visibilitychange', () => {
  if (!document.hidden) lastFrameMs = performance.now();
});

function animate() {
  const nowMs = performance.now();
  const dt = Math.min(Math.max(0.0001, (nowMs - lastFrameMs) / 1000), 1 / 30);
  lastFrameMs = nowMs;
  elapsed += dt;

  // Smooth lighting transitions
  const lRate = Math.min(1, dt * 3.0);
  hemiLight.color.lerp(lightTargets.hemiSky, lRate);
  hemiLight.groundColor.lerp(lightTargets.hemiGround, lRate);
  hemiLight.intensity += (lightTargets.hemiIntensity - hemiLight.intensity) * lRate;
  sunLight.color.lerp(lightTargets.sunColor, lRate);
  sunLight.intensity += (lightTargets.sunIntensity - sunLight.intensity) * lRate;
  sunLight.position.lerp(lightTargets.sunPos, lRate);

  controls.update();
  backdrop.update(dt, elapsed);
  planetWorld.update(dt, elapsed);
  creatures.update(dt, elapsed);
  tyaController.update(dt, elapsed);
  audio.update(dt);

  renderer.render(scene, camera);
  hud.updateBubblePosition();
}

renderer.setAnimationLoop(animate);
