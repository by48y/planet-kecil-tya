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
