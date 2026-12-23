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
  // Tya's cozy front-meadow position facing camera at an inviting 3/4 eye-level angle
  const currentDir = new THREE.Vector3(-0.18, 0.34, 0.923).normalize();
  const forwardTangent = new THREE.Vector3(0, 0, 1);

  // Soft warm fairy light attached to Tya so she stays luminous & readable even on dark nights!
  const nightFairyLight = new THREE.PointLight(0xffd8e8, 0, 1.9, 1.5);
  nightFairyLight.position.set(0, 0.62, 0.38);
  tyaModel.root.add(nightFairyLight);

  let state = 'idle'; // idle | walk | sit | water | plant | eat | play | wave | petted | sleep | rocket
  let stateTimer = 0;
  let idleDecisionTimer = 4.2;
  let emoteTick = 0;
  let walkTargetDir = null;
  let onArriveCallback = null;
  let currentTimeOfDay = 'siang';
  let isTraveling = false;

  const activityDescriptions = {
    idle: 'lagi berdiri santai menikmati angin planet',
    walk: 'lagi jalan-jalan keliling taman',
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

  function placeOnSurface() {
    if (isTraveling) return;
    const r = getTerrainRadius(currentDir);
    tyaModel.root.position.copy(currentDir).multiplyScalar(r);

    // Align Tya's local +Y with spherical normal, facing forwardTangent
    _tmpQuat.setFromUnitVectors(UP, currentDir);
    tyaModel.root.quaternion.copy(_tmpQuat);

    // Project forwardTangent onto tangent plane at currentDir
    const proj = _tmpVec
      .copy(forwardTangent)
      .addScaledVector(currentDir, -forwardTangent.dot(currentDir));
    if (proj.lengthSq() > 1e-5) {
      proj.normalize();
      forwardTangent.copy(proj);
      // Matrix4.lookAt(eye, target, up) points local +Z FROM target TOWARD eye!
      // Passing (_lookTarget, root.position, currentDir) points Tya's +Z face toward _lookTarget!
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
      forwardTangent.lerp(toPt.normalize(), 0.35).normalize();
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
        idleDecisionTimer = 3.5 + Math.random() * 3.5;
        break;
      case 'walk':
        tyaModel.setExpression('happy');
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
        tyaModel.setExpression('smug');
        tyaModel.spawnEmote('note', 2);
        audio?.playSfx('play');
        break;
      case 'wave':
        tyaModel.setExpression('excited');
        audio?.playSfx('chime');
        break;
      case 'petted':
        tyaModel.setExpression('loved');
        tyaModel.spawnEmote('heart', 3);
        audio?.playSfx('pet');
        gsap.fromTo(
          tyaModel.bodyPivot.scale,
          { x: 1.18, y: 0.84, z: 1.18 },
          { x: 1, y: 1, z: 1, duration: 0.45, ease: 'elastic.out(1.1, 0.4)' }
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

  // --- Commandable Actions ---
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
        currentDir.set(-0.14, 0.42, 0.896).normalize();
        placeOnSurface();
        faceCamera();
        enterState('wave', 2.6);
        tyaModel.spawnEmote('heart', 3);
        onComplete?.();
      },
    });

    // 1. Rocket pops around Tya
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

    // 2. Blast off into space + spin planet transition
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

    // 3. Swap planet at deep-space midpoint!
    tl.call(() => {
      onMidpointSwap?.();
      currentDir.set(-0.14, 0.42, 0.896).normalize();
      const landR = getTerrainRadius(currentDir);
      startPos.copy(currentDir).multiplyScalar(landR);
      upDir.copy(currentDir);
      _tmpQuat.setFromUnitVectors(UP, currentDir);
      tyaModel.root.quaternion.copy(_tmpQuat);
    });

    // 4. New planet blooms in & Tya's rocket lands softly on meadow!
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

    // 5. Rocket folds away cleanly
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
    nightFairyLight.intensity = timeId === 'malam' ? 1.15 : timeId === 'senja' ? 0.55 : 0;
    if (timeId === 'malam' && state === 'idle') {
      tyaModel.setExpression('sleepy');
    } else if (timeId !== 'malam' && state === 'sleep') {
      enterState('wave', 2.0);
    }
  }

  // --- Frame Update (60fps Procedural Chibi Choreography) ---
  function update(dt, elapsed) {
    tyaModel.updateFace(dt, elapsed);
    tyaModel.updateVfx(dt);

    if (isTraveling) {
      // Flicker rocket flame & spawn star puffs
      tyaModel.flameMesh.scale.y = 0.85 + Math.sin(elapsed * 38) * 0.3;
      emoteTick += dt;
      if (emoteTick > 0.12) {
        emoteTick = 0;
        tyaModel.spawnEmote('note', 1);
      }
      return;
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
        const stepSpeed = 0.78; // brisk cute chibi walk rad/s
        const t = Math.min(1, (stepSpeed * dt) / ang);
        let candidate = currentDir.clone().lerp(walkTargetDir, t).normalize();

        if (isWaterDirection(candidate, 0.014)) {
          // Project candidate cleanly onto the dry pond shoreline ring while advancing toward target!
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
      // State countdown & autonomous life decisions!
      if (state !== 'idle') {
        stateTimer -= dt;
        if (stateTimer <= 0) {
          enterState('idle', 4.0);
        }
      } else {
        idleDecisionTimer -= dt;
        if (idleDecisionTimer <= 0) {
          if (currentTimeOfDay === 'malam' && Math.random() < 0.52) {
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

    // --- Procedural Chibi Limb, Hair & Dress Animation per State ---
    const breath = Math.sin(elapsed * 2.6) * 0.012;
    let bunBounce = Math.sin(elapsed * 2.6) * 0.04;

    if (state === 'walk') {
      const cycle = elapsed * 10.5;
      const bob = Math.abs(Math.sin(cycle)) * 0.048;
      tyaModel.bodyPivot.position.y = bob;
      tyaModel.bodyPivot.rotation.z = Math.sin(cycle) * 0.075;
      tyaModel.headGroup.rotation.z = -Math.sin(cycle) * 0.05;
      tyaModel.handL.position.set(-0.22, 0.25 + Math.sin(cycle) * 0.03, 0.08 + Math.cos(cycle) * 0.06);
      tyaModel.handR.position.set(0.22, 0.25 - Math.sin(cycle) * 0.03, 0.08 - Math.cos(cycle) * 0.06);
      tyaModel.footL.position.z = 0.04 + Math.sin(cycle) * 0.055;
      tyaModel.footR.position.z = 0.04 - Math.sin(cycle) * 0.055;
      bunBounce = Math.sin(cycle * 2) * 0.09;
    } else if (state === 'sit') {
      tyaModel.bodyPivot.position.y = -0.065;
      tyaModel.headGroup.rotation.z = Math.sin(elapsed * 1.8) * 0.08;
      tyaModel.handL.position.set(-0.16, 0.19, 0.15);
      tyaModel.handR.position.set(0.16, 0.19, 0.15);
      tyaModel.footL.position.set(-0.085, 0.035, 0.16 + Math.sin(elapsed * 3.2) * 0.025);
      tyaModel.footR.position.set(0.085, 0.035, 0.16 - Math.sin(elapsed * 3.2) * 0.025);
    } else if (state === 'water') {
      const tilt = Math.sin(elapsed * 5.2) * 0.18;
      tyaModel.bodyPivot.position.y = breath;
      tyaModel.handR.position.set(0.15, 0.31 + tilt * 0.1, 0.2);
      tyaModel.handR.rotation.x = 0.55 + tilt;
      tyaModel.handL.position.set(-0.19, 0.26, 0.1);
      tyaModel.headGroup.rotation.x = 0.14;
      emoteTick += dt;
      if (emoteTick > 0.14) {
        emoteTick = 0;
        tyaModel.spawnEmote('water', 2);
      }
    } else if (state === 'plant') {
      const pat = Math.abs(Math.sin(elapsed * 8.0));
      tyaModel.bodyPivot.position.y = -0.05 + pat * 0.03;
      tyaModel.bodyPivot.rotation.x = 0.16;
      tyaModel.handL.position.set(-0.1, 0.16 + pat * 0.05, 0.22);
      tyaModel.handR.position.set(0.1, 0.16 + (1 - pat) * 0.05, 0.22);
    } else if (state === 'eat') {
      const munch = Math.sin(elapsed * 9.0);
      tyaModel.bodyPivot.position.y = Math.abs(munch) * 0.025;
      tyaModel.headGroup.rotation.z = munch * 0.06;
      tyaModel.handL.position.set(-0.085, 0.31 + munch * 0.015, 0.19);
      tyaModel.handR.position.set(0.085, 0.31 + munch * 0.015, 0.19);
      tyaModel.snackProp.position.y = 0.31 + munch * 0.015;
    } else if (state === 'play') {
      // Adorable maple-leaf toss & catch choreography (inspired by reference!)
      const phase = (3.6 - stateTimer) / 3.6;
      faceCamera();
      if (phase < 0.35) {
        // Holding leaf with both round hands snugly in front of cloak
        tyaModel.handL.position.set(-0.07, 0.3, 0.2);
        tyaModel.handR.position.set(0.07, 0.3, 0.2);
        tyaModel.mapleLeaf.position.set(0, 0.32, 0.24);
        tyaModel.mapleLeaf.rotation.z = Math.sin(elapsed * 5) * 0.15;
        tyaModel.setExpression('smug');
      } else {
        // Tossing the red leaf high & watching it drift down with wide curious eyes!
        const airT = (phase - 0.35) / 0.65;
        const arcY = 0.32 + Math.sin(airT * Math.PI) * 0.55;
        const driftX = Math.sin(airT * Math.PI * 2) * 0.16;
        tyaModel.mapleLeaf.position.set(driftX, arcY, 0.24);
        tyaModel.mapleLeaf.rotation.z = airT * 4.2;
        tyaModel.handL.position.set(-0.21, 0.34 - airT * 0.08, 0.12);
        tyaModel.handR.position.set(0.21, 0.38 - airT * 0.1, 0.14);
        tyaModel.headGroup.rotation.x = -Math.sin(airT * Math.PI) * 0.22;
        tyaModel.bodyPivot.position.y = Math.abs(Math.sin(elapsed * 7)) * 0.035;
        tyaModel.setExpression(airT < 0.7 ? 'surprised' : 'happy');
      }
    } else if (state === 'wave') {
      faceCamera();
      tyaModel.bodyPivot.position.y = Math.abs(Math.sin(elapsed * 6)) * 0.03;
      tyaModel.headGroup.rotation.z = 0.12;
      tyaModel.handL.position.set(-0.21, 0.24, 0.08);
      tyaModel.handR.position.set(0.24 + Math.sin(elapsed * 14) * 0.06, 0.46, 0.14);
    } else if (state === 'petted') {
      faceCamera();
      const wiggle = Math.sin(elapsed * 14);
      tyaModel.headGroup.rotation.z = wiggle * 0.11;
      tyaModel.handL.position.set(-0.14, 0.36, 0.16);
      tyaModel.handR.position.set(0.14, 0.36, 0.16);
      bunBounce = wiggle * 0.12;
    } else if (state === 'sleep') {
      tyaModel.bodyPivot.position.y = -0.08 + Math.sin(elapsed * 1.6) * 0.01;
      tyaModel.bodyPivot.rotation.z = 0.22;
      tyaModel.headGroup.rotation.z = 0.18;
      tyaModel.headGroup.rotation.x = 0.15;
      tyaModel.handL.position.set(-0.12, 0.24, 0.15);
      tyaModel.handR.position.set(0.08, 0.26, 0.16);
      emoteTick += dt;
      if (emoteTick > 1.7) {
        emoteTick = 0;
        tyaModel.spawnEmote('zzz', 1);
      }
    } else {
      // Cozy breathing idle + subtle upward chin tilt toward camera so Tya's cute face greets the viewer!
      faceCamera();
      const camDir = _tmpVec.copy(camera.position).sub(tyaModel.root.position).normalize();
      const upDot = THREE.MathUtils.clamp(camDir.dot(currentDir), -0.3, 0.75);
      tyaModel.headGroup.rotation.x = -upDot * 0.38;
      tyaModel.bodyPivot.position.y = breath;
      tyaModel.headGroup.rotation.z = Math.sin(elapsed * 1.3) * 0.045;
      tyaModel.handL.position.set(-0.21, 0.24 + breath, 0.08);
      tyaModel.handR.position.set(0.21, 0.24 + breath, 0.08);
      tyaModel.handR.rotation.set(0, 0, 0);
      tyaModel.footL.position.set(-0.075, 0.028, 0.04);
      tyaModel.footR.position.set(0.075, 0.028, 0.04);
    }

    // Secondary spring motion on Tya's fluffy curly twin buns & cheek ringlets!
    tyaModel.bunL.rotation.z = 0.06 + bunBounce;
    tyaModel.bunR.rotation.z = -0.06 - bunBounce;
    tyaModel.cheekLockL.rotation.z = bunBounce * 0.45;
    tyaModel.cheekLockR.rotation.z = -bunBounce * 0.45;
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
