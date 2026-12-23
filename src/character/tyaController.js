import * as THREE from 'three';
import gsap from 'gsap';
import {
  POND_CENTER_DIR,
  POND_RADIUS_ANGLE,
  getTerrainRadius,
  isWaterDirection,
} from '../world/planetBuilder.js';

const UP = new THREE.Vector3(0, 1, 0);
const _tmpVec = new THREE.Vector3();
const _tmpQuat = new THREE.Quaternion();
const _lookTarget = new THREE.Vector3();

export function createTyaController({ tyaModel, planetWorld, camera, audio }) {
  // Upright Little-Prince / diorama upper-front meadow latitude so Tya faces the viewer upright on load!
  const currentDir = new THREE.Vector3(-0.10, 0.83, 0.548).normalize();
  const forwardTangent = new THREE.Vector3(0, 0, 1);

  // Soft warm fairy light so Tya's peachy skin & brown-black hair stay warm and luminous at night
  const nightFairyLight = new THREE.PointLight(0xffe0eb, 0, 2.0, 1.5);
  nightFairyLight.position.set(0, 0.62, 0.42);
  tyaModel.root.add(nightFairyLight);

  let state = 'idle'; // idle | walk | sit | water | plant | eat | play | wave | petted | sleep | rocket
  let stateTimer = 0;
  let idleDecisionTimer = 4.2;
  let emoteTick = 0;
  let walkTargetDir = null;
  let onArriveCallback = null;
  let currentTimeOfDay = 'siang';
  let isTraveling = false;

  // Footstep & cute hop tracking
  let walkCyclePhase = 0;
  let lastStepHalf = 0;
  let hopOffset = 0;
  let hopVelocity = 0;

  const activityDescriptions = {
    idle: 'lagi berdiri santai menikmati angin planet',
    walk: 'lagi jalan-jalan kecil keliling taman',
    sit: 'lagi duduk santai sambil goyang-goyang kaki',
    water: 'lagi menyiram bunga-bunga biar makin segar',
    plant: 'lagi menanam tunas baru di tanah yang lembut',
    eat: 'lagi nyemil kue stroberi manis, nyam nyam',
    play: 'lagi asyik main lempar daun merah & kejar kupu-kupu',
    wave: 'lagi melambai-lambai ceria ke arahmu',
    petted: 'lagi kesenangan dielus-elus kepalanya',
    sleep: 'lagi meringkuk bobo nyenyak sambil mimpi indah',
    rocket: 'lagi terbang naik roket kecil melintasi bintang',
  };

  function triggerHop(impulse = 0.85, playJumpSfx = true) {
    if (isTraveling || state === 'sleep') return;
    hopVelocity = impulse;
    if (playJumpSfx) audio?.playSfx('jump');
  }

  function placeOnSurface() {
    if (isTraveling) return;
    const r = getTerrainRadius(currentDir);
    tyaModel.root.position.copy(currentDir).multiplyScalar(r);

    _tmpQuat.setFromUnitVectors(UP, currentDir);
    tyaModel.root.quaternion.copy(_tmpQuat);

    const proj = _tmpVec
      .copy(forwardTangent)
      .addScaledVector(currentDir, -forwardTangent.dot(currentDir));
    if (proj.lengthSq() > 1e-5) {
      proj.normalize();
      forwardTangent.copy(proj);
      _lookTarget.copy(tyaModel.root.position).add(proj);
      const m = new THREE.Matrix4().lookAt(_lookTarget, tyaModel.root.position, currentDir);
      tyaModel.root.quaternion.setFromRotationMatrix(m);
    }
    planetWorld.setTyaWorldPos(tyaModel.root.position);
  }

  function faceTowardWorldPoint(worldPt) {
    const toPt = _tmpVec.copy(worldPt).sub(tyaModel.root.position);
    toPt.addScaledVector(currentDir, -toPt.dot(currentDir));
    if (toPt.lengthSq() > 1e-5) {
      forwardTangent.lerp(toPt.normalize(), 0.38).normalize();
    }
  }

  function faceCamera() {
    faceTowardWorldPoint(camera.position);
  }

  function resetPose() {
    tyaModel.wateringCan.visible = false;
    tyaModel.mapleLeaf.visible = false;
    tyaModel.snackProp.visible = false;
    tyaModel.bodyPivot.position.set(0, 0, 0);
    tyaModel.bodyPivot.rotation.set(0, 0, 0);
    tyaModel.bodyPivot.scale.set(1, 1, 1);
    tyaModel.headGroup.rotation.set(0, 0, 0);
    tyaModel.armL.rotation.set(0, 0, 0);
    tyaModel.armR.rotation.set(0, 0, 0);
    tyaModel.legL.rotation.set(0, 0, 0);
    tyaModel.legR.rotation.set(0, 0, 0);
  }

  function enterState(newState, duration = 3.0) {
    if (isTraveling && newState !== 'rocket') return;
    resetPose();
    state = newState;
    stateTimer = duration;
    emoteTick = 0;

    switch (newState) {
      case 'idle':
        tyaModel.setExpression(currentTimeOfDay === 'malam' ? 'sleepy' : 'happy');
        idleDecisionTimer = 3.6 + Math.random() * 3.4;
        break;
      case 'walk':
        tyaModel.setExpression('happy');
        walkCyclePhase = 0;
        lastStepHalf = 0;
        break;
      case 'sit':
        tyaModel.setExpression('calm');
        break;
      case 'water':
        tyaModel.wateringCan.visible = true;
        tyaModel.setExpression('happy');
        audio?.playSfx('water');
        break;
      case 'plant':
        tyaModel.setExpression('excited');
        break;
      case 'eat':
        tyaModel.snackProp.visible = true;
        tyaModel.setExpression('loved');
        tyaModel.spawnEmote('heart', 2);
        audio?.playSfx('eat');
        break;
      case 'play':
        tyaModel.mapleLeaf.visible = true;
        tyaModel.setExpression('excited');
        tyaModel.spawnEmote('note', 2);
        triggerHop(0.88, true);
        audio?.playSfx('happy');
        break;
      case 'wave':
        tyaModel.setExpression('excited');
        triggerHop(0.68, false);
        audio?.playSfx('happy');
        break;
      case 'petted':
        tyaModel.setExpression('loved');
        tyaModel.spawnEmote('heart', 3);
        triggerHop(0.75, false);
        audio?.playSfx('pet');
        gsap.fromTo(
          tyaModel.bodyPivot.scale,
          { x: 1.15, y: 0.86, z: 1.15 },
          { x: 1, y: 1, z: 1, duration: 0.44, ease: 'elastic.out(1.1, 0.42)' }
        );
        break;
      case 'sleep':
        tyaModel.setExpression('sleep');
        tyaModel.spawnEmote('zzz', 1);
        break;
      default:
        break;
    }
  }

  function walkToDirection(targetDir, callback = null) {
    if (!targetDir || isTraveling) return;
    walkTargetDir = targetDir.clone().normalize();
    onArriveCallback = callback;
    enterState('walk', 12);
  }

  function commandPlant(kind = 'flower', { nearPond = false, targetDir = null, onPlanted = null } = {}) {
    if (isTraveling) return;
    const spot =
      targetDir ||
      planetWorld.findValidDirection({
        nearPond,
        nearFront: !nearPond,
        preferNearDir: currentDir,
        minAngle: kind === 'tree' ? 0.16 : 0.072,
      });

    if (!spot) return;

    const approachDir = spot.clone().lerp(currentDir, 0.16).normalize();
    const standDir = isWaterDirection(approachDir, 0.015) ? spot : approachDir;

    walkToDirection(standDir, () => {
      faceTowardWorldPoint(spot.clone().multiplyScalar(getTerrainRadius(spot)));
      enterState('plant', 1.45);
      setTimeout(() => {
        if (isTraveling) return;
        const planted = planetWorld.plantAtDirection(kind, spot);
        tyaModel.spawnEmote('heart', 2);
        triggerHop(0.78, false);
        audio?.playSfx('plant');
        onPlanted?.(planted);
      }, 360);
    });
  }

  function commandWater(onWatered = null) {
    if (isTraveling) return;
    const flowerDir = planetWorld.getNearestFlowerDir(currentDir);
    const goDir = flowerDir ? flowerDir.clone().lerp(currentDir, 0.25).normalize() : currentDir.clone();

    const doWater = () => {
      enterState('water', 2.8);
      const count = planetWorld.waterNearbyPlants(currentDir);
      onWatered?.(count);
    };

    if (flowerDir && currentDir.angleTo(goDir) > 0.12 && !isWaterDirection(goDir, 0.02)) {
      walkToDirection(goDir, doWater);
    } else {
      doWater();
    }
  }

  function commandEat() {
    faceCamera();
    enterState('eat', 3.0);
  }

  function commandPlay() {
    faceCamera();
    enterState('play', 3.6);
  }

  function commandPet() {
    faceCamera();
    enterState('petted', 2.4);
  }

  function commandWave() {
    faceCamera();
    enterState('wave', 2.5);
  }

  function commandSit() {
    faceCamera();
    enterState('sit', 5.5);
  }

  function commandSleep() {
    enterState('sleep', 14.0);
  }

  function commandWake() {
    faceCamera();
    enterState('wave', 2.2);
  }

  function flyToPlanet(onMidpointSwap, onComplete) {
    if (isTraveling) return;
    isTraveling = true;
    resetPose();
    state = 'rocket';
    tyaModel.setExpression('excited');
    tyaModel.rocketGroup.visible = true;
    tyaModel.rocketGroup.scale.setScalar(0.01);
    audio?.playSfx('rocket');

    const startPos = tyaModel.root.position.clone();
    const upDir = currentDir.clone();

    const tl = gsap.timeline({
      onComplete: () => {
        tyaModel.rocketGroup.visible = false;
        tyaModel.bodyPivot.scale.set(1, 1, 1);
        isTraveling = false;
        currentDir.set(-0.10, 0.83, 0.548).normalize();
        placeOnSurface();
        faceCamera();
        enterState('wave', 2.6);
        triggerHop(0.85, true);
        tyaModel.spawnEmote('heart', 3);
        onComplete?.();
      },
    });

    tl.to(tyaModel.rocketGroup.scale, {
      x: 1,
      y: 1,
      z: 1,
      duration: 0.35,
      ease: 'back.out(1.7)',
    });
    tl.to(
      tyaModel.bodyPivot.scale,
      {
        x: 0.62,
        y: 0.62,
        z: 0.62,
        duration: 0.28,
      },
      '<'
    );

    const launchProxy = { dist: 0 };
    tl.to(launchProxy, {
      dist: 11.5,
      duration: 0.95,
      ease: 'power2.in',
      onUpdate: () => {
        tyaModel.root.position.copy(startPos).addScaledVector(upDir, launchProxy.dist);
      },
    });
    tl.to(
      planetWorld.root.scale,
      {
        x: 0.04,
        y: 0.04,
        z: 0.04,
        duration: 0.72,
        ease: 'power2.in',
      },
      '-=0.68'
    );

    tl.call(() => {
      onMidpointSwap?.();
      currentDir.set(-0.10, 0.83, 0.548).normalize();
      const landR = getTerrainRadius(currentDir);
      startPos.copy(currentDir).multiplyScalar(landR);
      upDir.copy(currentDir);
      _tmpQuat.setFromUnitVectors(UP, currentDir);
      tyaModel.root.quaternion.copy(_tmpQuat);
    });

    tl.to(planetWorld.root.scale, {
      x: 1,
      y: 1,
      z: 1,
      duration: 0.78,
      ease: 'back.out(1.25)',
    });
    tl.to(
      launchProxy,
      {
        dist: 0,
        duration: 0.85,
        ease: 'power2.out',
        onUpdate: () => {
          tyaModel.root.position.copy(startPos).addScaledVector(upDir, launchProxy.dist);
        },
      },
      '-=0.62'
    );

    tl.to(tyaModel.rocketGroup.scale, {
      x: 0.01,
      y: 0.01,
      z: 0.01,
      duration: 0.25,
      ease: 'power2.in',
    });
  }

  function setTimeContext(timeId) {
    currentTimeOfDay = timeId;
    nightFairyLight.intensity = timeId === 'malam' ? 1.05 : timeId === 'senja' ? 0.45 : 0;
    if (timeId === 'malam' && state === 'idle') {
      tyaModel.setExpression('sleepy');
    } else if (timeId !== 'malam' && state === 'sleep') {
      enterState('wave', 2.0);
    }
  }

  function update(dt, elapsed) {
    tyaModel.updateFace(dt, elapsed);
    tyaModel.updateVfx(dt);

    if (isTraveling) {
      tyaModel.flameMesh.scale.y = 0.85 + Math.sin(elapsed * 38) * 0.3;
      emoteTick += dt;
      if (emoteTick > 0.12) {
        emoteTick = 0;
        tyaModel.spawnEmote('note', 1);
      }
      return;
    }

    // Cute hop physics decay
    if (hopOffset > 0 || hopVelocity !== 0) {
      hopOffset += hopVelocity * dt;
      hopVelocity -= 5.8 * dt;
      if (hopOffset <= 0) {
        hopOffset = 0;
        hopVelocity = 0;
      }
    }

    // Walking movement along spherical surface
    if (state === 'walk' && walkTargetDir) {
      const ang = currentDir.angleTo(walkTargetDir);
      if (ang < 0.045) {
        const cb = onArriveCallback;
        walkTargetDir = null;
        onArriveCallback = null;
        if (cb) cb();
        else enterState('idle', 4.0);
      } else {
        const stepSpeed = 0.76;
        const t = Math.min(1, (stepSpeed * dt) / ang);
        let candidate = currentDir.clone().lerp(walkTargetDir, t).normalize();

        if (isWaterDirection(candidate, 0.014)) {
          const awayFromPond = candidate
            .clone()
            .addScaledVector(POND_CENTER_DIR, -candidate.dot(POND_CENTER_DIR));
          if (awayFromPond.lengthSq() > 1e-5) {
            awayFromPond.normalize();
            const safeAngle = POND_RADIUS_ANGLE + 0.095;
            candidate = POND_CENTER_DIR.clone()
              .multiplyScalar(Math.cos(safeAngle))
              .addScaledVector(awayFromPond, Math.sin(safeAngle))
              .normalize();
          }
        }

        forwardTangent.copy(candidate).sub(currentDir);
        currentDir.copy(candidate);
      }
    } else {
      if (state !== 'idle') {
        stateTimer -= dt;
        if (stateTimer <= 0) {
          enterState('idle', 4.0);
        }
      } else {
        idleDecisionTimer -= dt;
        if (idleDecisionTimer <= 0) {
          if (currentTimeOfDay === 'malam' && Math.random() < 0.5) {
            enterState('sleep', 9.0);
          } else {
            const roll = Math.random();
            if (roll < 0.42) {
              const wanderSpot = planetWorld.findValidDirection({ nearFront: true, minAngle: 0.12 });
              if (wanderSpot) walkToDirection(wanderSpot);
              else idleDecisionTimer = 4.0;
            } else if (roll < 0.64) {
              enterState('play', 3.4);
            } else if (roll < 0.84) {
              enterState('sit', 5.0);
            } else {
              faceCamera();
              enterState('wave', 2.2);
            }
          }
        }
      }
    }

    placeOnSurface();

    // --- Procedural Chibi Arm, Leg & Long Wavy Hair Choreography ---
    const breath = Math.sin(elapsed * 2.6) * 0.01;
    let hairSwayX = 0.02 + Math.sin(elapsed * 2.2) * 0.025;
    let hairSwayZ = Math.sin(elapsed * 1.7) * 0.022;

    if (state === 'walk') {
      walkCyclePhase += dt * 11.2;
      // Trigger gentle cute tap-squeak footstep SFX on each foot touchdown!
      const halfIndex = Math.floor(walkCyclePhase / Math.PI);
      if (halfIndex !== lastStepHalf) {
        lastStepHalf = halfIndex;
        audio?.playSfx('step', halfIndex % 2);
      }

      const swing = Math.sin(walkCyclePhase);
      const bob = Math.abs(swing) * 0.044;
      tyaModel.bodyPivot.position.y = bob + hopOffset;
      tyaModel.bodyPivot.rotation.z = swing * 0.065;
      tyaModel.headGroup.rotation.z = -swing * 0.045;

      // Cute alternating stubby leg & arm swing!
      tyaModel.legL.rotation.x = swing * 0.55;
      tyaModel.legR.rotation.x = -swing * 0.55;
      tyaModel.armL.rotation.x = -swing * 0.48;
      tyaModel.armR.rotation.x = swing * 0.48;
      tyaModel.armL.rotation.z = -0.14;
      tyaModel.armR.rotation.z = 0.14;

      // Long wavy hair trails backward slightly & sways gently without ever clipping forward into body!
      hairSwayX = 0.08 + Math.abs(swing) * 0.05;
      hairSwayZ = -swing * 0.055;
    } else if (state === 'sit') {
      tyaModel.bodyPivot.position.y = -0.085 + hopOffset;
      tyaModel.headGroup.rotation.z = Math.sin(elapsed * 1.8) * 0.075;
      // Kick short cute legs forward playfully!
      const kick = Math.sin(elapsed * 3.4) * 0.16;
      tyaModel.legL.rotation.x = -1.15 + kick;
      tyaModel.legR.rotation.x = -1.15 - kick;
      tyaModel.armL.rotation.set(-0.35, 0, -0.12);
      tyaModel.armR.rotation.set(-0.35, 0, 0.12);
      hairSwayX = 0.05;
    } else if (state === 'water') {
      const tilt = Math.sin(elapsed * 5.2) * 0.2;
      tyaModel.bodyPivot.position.y = breath + hopOffset;
      tyaModel.armR.rotation.set(-0.92 + tilt, -0.15, 0.12);
      tyaModel.armL.rotation.set(-0.2, 0, -0.18);
      tyaModel.headGroup.rotation.x = 0.12;
      emoteTick += dt;
      if (emoteTick > 0.14) {
        emoteTick = 0;
        tyaModel.spawnEmote('water', 2);
      }
    } else if (state === 'plant') {
      const pat = Math.abs(Math.sin(elapsed * 8.0));
      tyaModel.bodyPivot.position.y = -0.045 + pat * 0.025 + hopOffset;
      tyaModel.bodyPivot.rotation.x = 0.14;
      tyaModel.legL.rotation.x = -0.35;
      tyaModel.legR.rotation.x = -0.35;
      tyaModel.armL.rotation.set(-0.95 + pat * 0.25, 0.2, -0.05);
      tyaModel.armR.rotation.set(-0.95 + (1 - pat) * 0.25, -0.2, 0.05);
      hairSwayX = 0.06;
    } else if (state === 'eat') {
      const munch = Math.sin(elapsed * 9.0);
      tyaModel.bodyPivot.position.y = Math.abs(munch) * 0.022 + hopOffset;
      tyaModel.headGroup.rotation.z = munch * 0.06;
      tyaModel.armL.rotation.set(-1.05 + munch * 0.08, 0.38, 0.1);
      tyaModel.armR.rotation.set(-1.05 + munch * 0.08, -0.38, -0.1);
      tyaModel.snackProp.position.y = 0.29 + munch * 0.014;
    } else if (state === 'play') {
      const phase = (3.6 - stateTimer) / 3.6;
      faceCamera();
      tyaModel.bodyPivot.position.y = Math.abs(Math.sin(elapsed * 7)) * 0.032 + hopOffset;
      if (phase < 0.35) {
        tyaModel.armL.rotation.set(-0.95, 0.35, 0.08);
        tyaModel.armR.rotation.set(-0.95, -0.35, -0.08);
        tyaModel.mapleLeaf.position.set(0, 0.3, 0.22);
        tyaModel.mapleLeaf.rotation.z = Math.sin(elapsed * 5) * 0.15;
      } else {
        const airT = (phase - 0.35) / 0.65;
        const arcY = 0.3 + Math.sin(airT * Math.PI) * 0.54;
        const driftX = Math.sin(airT * Math.PI * 2) * 0.15;
        tyaModel.mapleLeaf.position.set(driftX, arcY, 0.22);
        tyaModel.mapleLeaf.rotation.z = airT * 4.2;
        tyaModel.armL.rotation.set(-1.35 + airT * 0.7, 0, -0.35);
        tyaModel.armR.rotation.set(-1.45 + airT * 0.7, 0, 0.35);
        tyaModel.headGroup.rotation.x = -Math.sin(airT * Math.PI) * 0.22;
        tyaModel.setExpression(airT < 0.68 ? 'surprised' : 'happy');
      }
      hairSwayX = 0.06 + hopOffset * 0.25;
    } else if (state === 'wave') {
      faceCamera();
      tyaModel.bodyPivot.position.y = Math.abs(Math.sin(elapsed * 6)) * 0.028 + hopOffset;
      tyaModel.headGroup.rotation.z = 0.1;
      tyaModel.armL.rotation.set(-0.1, 0, -0.15);
      // Cute cheerful high wave with her short right chibi arm!
      tyaModel.armR.rotation.set(-0.35, 0, 2.35 + Math.sin(elapsed * 14) * 0.34);
    } else if (state === 'petted') {
      faceCamera();
      const wiggle = Math.sin(elapsed * 14);
      tyaModel.bodyPivot.position.y = hopOffset;
      tyaModel.headGroup.rotation.z = wiggle * 0.1;
      tyaModel.armL.rotation.set(-1.1, 0.3, 0.15);
      tyaModel.armR.rotation.set(-1.1, -0.3, -0.15);
      hairSwayZ = wiggle * 0.06;
    } else if (state === 'sleep') {
      tyaModel.bodyPivot.position.y = -0.09 + Math.sin(elapsed * 1.6) * 0.008;
      tyaModel.bodyPivot.rotation.z = 0.2;
      tyaModel.headGroup.rotation.z = 0.16;
      tyaModel.headGroup.rotation.x = 0.14;
      tyaModel.legL.rotation.x = -0.95;
      tyaModel.legR.rotation.x = -0.95;
      tyaModel.armL.rotation.set(-0.65, 0.25, 0);
      tyaModel.armR.rotation.set(-0.65, -0.25, 0);
      emoteTick += dt;
      if (emoteTick > 1.7) {
        emoteTick = 0;
        tyaModel.spawnEmote('zzz', 1);
      }
    } else {
      faceCamera();
      const camDir = _tmpVec.copy(camera.position).sub(tyaModel.root.position).normalize();
      const upDot = THREE.MathUtils.clamp(camDir.dot(currentDir), -0.3, 0.75);
      tyaModel.headGroup.rotation.x = -upDot * 0.34;
      tyaModel.bodyPivot.position.y = breath + hopOffset;
      tyaModel.headGroup.rotation.z = Math.sin(elapsed * 1.3) * 0.042;
      tyaModel.armL.rotation.set(0, 0, -0.12 - breath * 1.5);
      tyaModel.armR.rotation.set(0, 0, 0.12 + breath * 1.5);
    }

    // Clamp hair sway strictly positive on X (outward away from back) so long hair NEVER clips into dress!
    tyaModel.hairFlowGroup.rotation.x = Math.max(0.01, hairSwayX);
    tyaModel.hairFlowGroup.rotation.z = hairSwayZ;
    tyaModel.sideLockL.rotation.z = -0.03 - Math.abs(hairSwayZ) * 0.4;
    tyaModel.sideLockR.rotation.z = 0.03 + Math.abs(hairSwayZ) * 0.4;
  }

  placeOnSurface();

  return {
    get state() {
      return state;
    },
    get isTraveling() {
      return isTraveling;
    },
    get currentDir() {
      return currentDir;
    },
    getActivityText() {
      return activityDescriptions[state] || activityDescriptions.idle;
    },
    triggerHop,
    commandPlant,
    commandWater,
    commandEat,
    commandPlay,
    commandPet,
    commandWave,
    commandSit,
    commandSleep,
    commandWake,
    flyToPlanet,
    setTimeContext,
    update,
  };
}
