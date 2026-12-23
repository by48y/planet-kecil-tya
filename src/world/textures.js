import * as THREE from 'three';

const cache = new Map();

function seededRandom(seed) {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

/**
 * Generates a subtle mottled watercolor / matte clay brushstroke texture
 * inspired by cozy indie 3D dioramas. Cached by colour key.
 */
export function createPainterlyTexture(baseHex, lightHex, darkHex, seed = 101, contrast = 0.18) {
  const key = `paint_${baseHex}_${lightHex}_${darkHex}_${seed}_${contrast}`;
  if (cache.has(key)) return cache.get(key);

  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const rand = seededRandom(seed);

  const base = new THREE.Color(baseHex);
  const light = new THREE.Color(lightHex || baseHex).lerp(new THREE.Color(0xffffff), 0.18);
  const dark = new THREE.Color(darkHex || baseHex).lerp(new THREE.Color(0x1a1426), 0.16);

  ctx.fillStyle = `#${base.getHexString()}`;
  ctx.fillRect(0, 0, size, size);

  // Soft broad watercolor washes
  for (let i = 0; i < 65; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const r = 18 + rand() * 44;
    const pickLight = rand() > 0.48;
    const col = pickLight ? light : dark;
    const alpha = (0.04 + rand() * 0.08) * (contrast / 0.18);
    const grad = ctx.createRadialGradient(x, y, r * 0.1, x, y, r);
    grad.addColorStop(0, `rgba(${Math.round(col.r * 255)}, ${Math.round(col.g * 255)}, ${Math.round(col.b * 255)}, ${alpha})`);
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Subtle short matte brush dabs (seamless wrap)
  for (let i = 0; i < 140; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const w = 6 + rand() * 18;
    const h = 3 + rand() * 8;
    const angle = rand() * Math.PI;
    const col = rand() > 0.5 ? light : dark;
    const alpha = (0.035 + rand() * 0.065) * (contrast / 0.18);

    for (const ox of [0, -size, size]) {
      for (const oy of [0, -size, size]) {
        if (x + ox < -30 || x + ox > size + 30 || y + oy < -30 || y + oy > size + 30) continue;
        ctx.save();
        ctx.translate(x + ox, y + oy);
        ctx.rotate(angle);
        ctx.fillStyle = `rgba(${Math.round(col.r * 255)}, ${Math.round(col.g * 255)}, ${Math.round(col.b * 255)}, ${alpha})`;
        ctx.beginPath();
        ctx.ellipse(0, 0, w, h, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  cache.set(key, tex);
  return tex;
}

export function createRadialGlowTexture(innerRgba = 'rgba(255,255,255,1)', midRgba = 'rgba(255,240,200,0.45)') {
  const key = `glow_${innerRgba}_${midRgba}`;
  if (cache.has(key)) return cache.get(key);

  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  const g = ctx.createRadialGradient(size / 2, size / 2, 2, size / 2, size / 2, size / 2);
  g.addColorStop(0, innerRgba);
  g.addColorStop(0.38, midRgba);
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  cache.set(key, tex);
  return tex;
}

export function createHeartSpriteTexture() {
  const key = 'heart_sprite';
  if (cache.has(key)) return cache.get(key);

  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  ctx.save();
  ctx.translate(size / 2, size / 2 + 8);
  ctx.scale(1.8, 1.8);
  ctx.beginPath();
  ctx.moveTo(0, 12);
  ctx.bezierCurveTo(-22, -4, -24, -24, -10, -24);
  ctx.bezierCurveTo(-2, -24, 0, -16, 0, -14);
  ctx.bezierCurveTo(0, -16, 2, -24, 10, -24);
  ctx.bezierCurveTo(24, -24, 22, -4, 0, 12);
  ctx.closePath();

  const grad = ctx.createLinearGradient(0, -26, 0, 14);
  grad.addColorStop(0, '#ff9ebb');
  grad.addColorStop(1, '#ff5d8f');
  ctx.shadowColor = 'rgba(255, 110, 160, 0.55)';
  ctx.shadowBlur = 10;
  ctx.fillStyle = grad;
  ctx.fill();
  ctx.restore();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  cache.set(key, tex);
  return tex;
}

export function createZzzSpriteTexture() {
  const key = 'zzz_sprite';
  if (cache.has(key)) return cache.get(key);

  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  ctx.font = '700 62px Fredoka, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.shadowColor = 'rgba(160, 190, 255, 0.7)';
  ctx.shadowBlur = 12;
  ctx.fillStyle = '#e4ecff';
  ctx.fillText('Z', size / 2, size / 2);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  cache.set(key, tex);
  return tex;
}

export function createNoteSpriteTexture() {
  const key = 'note_sprite';
  if (cache.has(key)) return cache.get(key);

  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  ctx.strokeStyle = '#ffd97d';
  ctx.fillStyle = '#ffd97d';
  ctx.lineWidth = 8;
  ctx.lineCap = 'round';
  ctx.shadowColor = 'rgba(255, 210, 110, 0.6)';
  ctx.shadowBlur = 10;

  ctx.beginPath();
  ctx.ellipse(44, 84, 14, 10, -0.3, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(86, 76, 14, 10, -0.3, 0, Math.PI * 2);
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(54, 82);
  ctx.lineTo(54, 34);
  ctx.lineTo(96, 26);
  ctx.lineTo(96, 74);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  cache.set(key, tex);
  return tex;
}

/**
 * High-detail blended brown-black hair texture with fine individual hair strands
 * and a soft natural angel-ring sheen gradient, plus a matching scalar bump map.
 */
/**
 * Warm chestnut / milk-chocolate brown hair texture with subtle painted hair-strand grooves
 * and a soft broad crown sheen band (inspired by the reference's smooth painterly hair shading).
 */
export function createHairTextures() {
  const key = 'tya_chestnut_brown_hair_v4';
  if (cache.has(key)) return cache.get(key);

  const w = 512;
  const h = 512;
  const colCanvas = document.createElement('canvas');
  colCanvas.width = w;
  colCanvas.height = h;
  const ctx = colCanvas.getContext('2d');

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = w;
  bumpCanvas.height = h;
  const bCtx = bumpCanvas.getContext('2d');

  // Warm rich chestnut & milk-chocolate brown vertical gradient
  const baseGrad = ctx.createLinearGradient(0, 0, 0, h);
  baseGrad.addColorStop(0.0, '#5a3626');
  baseGrad.addColorStop(0.22, '#6e4330');
  baseGrad.addColorStop(0.52, '#7d4d37');
  baseGrad.addColorStop(0.8, '#8d5840');
  baseGrad.addColorStop(1.0, '#593424');
  ctx.fillStyle = baseGrad;
  ctx.fillRect(0, 0, w, h);

  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, w, h);

  const rand = seededRandom(4108);
  const strandPalette = [
    'rgba(62, 35, 24, 0.30)',
    'rgba(82, 48, 33, 0.26)',
    'rgba(128, 80, 56, 0.28)',
    'rgba(158, 104, 75, 0.24)',
    'rgba(184, 126, 94, 0.18)',
  ];

  // Fine, smooth painted hair-strand lines
  for (let i = 0; i < 460; i++) {
    const baseX = (i / 460) * w + (rand() - 0.5) * 3;
    const waveAmp = 1.4 + rand() * 2.6;
    const phase = rand() * Math.PI * 2;
    const width = 0.7 + rand() * 1.35;
    const col = strandPalette[Math.floor(rand() * strandPalette.length)];
    const gray = Math.round(112 + rand() * 75);

    for (const offset of [0, -w, w]) {
      ctx.beginPath();
      bCtx.beginPath();
      for (let y = 0; y <= h; y += 16) {
        const lowerFactor = Math.max(0, (y / h - 0.4) / 0.6);
        const x = baseX + offset + Math.sin((y / h) * Math.PI * 3.0 + phase) * waveAmp * lowerFactor;
        if (y === 0) {
          ctx.moveTo(x, y);
          bCtx.moveTo(x, y);
        } else {
          ctx.lineTo(x, y);
          bCtx.lineTo(x, y);
        }
      }
      ctx.strokeStyle = col;
      ctx.lineWidth = width;
      ctx.stroke();

      bCtx.strokeStyle = `rgba(${gray},${gray},${gray},0.32)`;
      bCtx.lineWidth = width;
      bCtx.stroke();
    }
  }

  // Soft broad warm caramel-cream sheen halo across upper crown & soft lower wave luster
  const sheenGrad = ctx.createLinearGradient(0, 0, 0, h);
  sheenGrad.addColorStop(0.0, 'rgba(255,255,255,0)');
  sheenGrad.addColorStop(0.14, 'rgba(235, 185, 150, 0.08)');
  sheenGrad.addColorStop(0.24, 'rgba(255, 218, 188, 0.24)');
  sheenGrad.addColorStop(0.35, 'rgba(225, 170, 135, 0.07)');
  sheenGrad.addColorStop(0.68, 'rgba(240, 185, 148, 0.11)');
  sheenGrad.addColorStop(1.0, 'rgba(42, 22, 15, 0.18)');
  ctx.fillStyle = sheenGrad;
  ctx.fillRect(0, 0, w, h);

  const map = new THREE.CanvasTexture(colCanvas);
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.ClampToEdgeWrapping;
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.ClampToEdgeWrapping;

  const pair = { map, bumpMap };
  cache.set(key, pair);
  return pair;
}

/**
 * Minimalist solid matte-black line & oval chibi eyes matching the exact TikTok reference style:
 * - 'open': clean bold dark horizontal/slightly-angled top eyelid bar + solid matte-black rounded lower oval eye
 * - 'happy': simple clean upward-curved dark arch line ︵ (exact happy look from reference!)
 * - 'sleep': simple clean downward-curved dark closed line ︶
 * - 'wide': cute rounded matte-black oval eye when surprised/curious
 */
export function createSparklyEyeTexture(side = 'left', variant = 'open') {
  const key = `ref_minimal_eye_${side}_${variant}_v4`;
  if (cache.has(key)) return cache.get(key);

  const s = 256;
  const canvas = document.createElement('canvas');
  canvas.width = s;
  canvas.height = s;
  const ctx = canvas.getContext('2d');
  const flip = side === 'right' ? -1 : 1;

  ctx.save();
  ctx.translate(s / 2, s / 2);
  ctx.scale(flip, 1);
  ctx.strokeStyle = '#1e1618';
  ctx.fillStyle = '#1e1618';
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  if (variant === 'happy') {
    // Simple cute upward smiling arch line ︵ (just like top-right frame in reference!)
    ctx.lineWidth = 17;
    ctx.beginPath();
    ctx.arc(0, 34, 62, Math.PI * 1.18, Math.PI * 1.82);
    ctx.stroke();
  } else if (variant === 'sleep') {
    // Simple gentle closed downward curve ︶
    ctx.lineWidth = 16;
    ctx.beginPath();
    ctx.arc(0, -32, 60, Math.PI * 0.2, Math.PI * 0.8);
    ctx.stroke();
  } else if (variant === 'wide') {
    // Curious / surprised solid matte dark oval + thin brow line above
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.moveTo(-48, -68);
    ctx.quadraticCurveTo(0, -78, 48, -66);
    ctx.stroke();

    ctx.beginPath();
    ctx.ellipse(2, 6, 44, 54, 0, 0, Math.PI * 2);
    ctx.fill();
  } else {
    // Signature Reference Eye ('open'):
    // Subtle thin dark brow line high above + bold flat/gently-sloped upper eyelid bar + solid matte dark half-oval pupil below!
    ctx.lineWidth = 9.5;
    ctx.beginPath();
    ctx.moveTo(-44, -62);
    ctx.quadraticCurveTo(0, -68, 46, -58);
    ctx.stroke();

    // Bold horizontal top eyelid line
    ctx.lineWidth = 18;
    ctx.beginPath();
    ctx.moveTo(-66, -18);
    ctx.quadraticCurveTo(0, -22, 66, -14);
    ctx.stroke();

    // Solid matte charcoal-black rounded lower iris/pupil tucked right under top lid bar
    ctx.beginPath();
    ctx.moveTo(-44, -17);
    ctx.bezierCurveTo(-46, 52, 48, 52, 46, -14);
    ctx.closePath();
    ctx.fill();
  }

  ctx.restore();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  cache.set(key, tex);
  return tex;
}

/**
 * Clean, soft matte pastel peach-pink oval blush (no anime white slash marks — faithful to reference!).
 */
export function createRosyBlushTexture() {
  const key = 'tya_soft_matte_blush_v4';
  if (cache.has(key)) return cache.get(key);

  const s = 128;
  const canvas = document.createElement('canvas');
  canvas.width = s;
  canvas.height = s;
  const ctx = canvas.getContext('2d');

  ctx.save();
  ctx.translate(s / 2, s / 2);
  ctx.scale(1.25, 0.78);
  const g = ctx.createRadialGradient(0, 0, 4, 0, 0, 46);
  g.addColorStop(0.0, 'rgba(244, 142, 142, 0.76)');
  g.addColorStop(0.62, 'rgba(246, 158, 156, 0.42)');
  g.addColorStop(1.0, 'rgba(246, 165, 162, 0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(0, 0, 46, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  cache.set(key, tex);
  return tex;
}
