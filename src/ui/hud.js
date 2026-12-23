import * as THREE from 'three';
import gsap from 'gsap';
import { PLANET_THEMES, PLANET_ORDER, TIME_PRESETS, WEATHER_PRESETS } from '../world/planetThemes.js';

const _projVec = new THREE.Vector3();
const _headWorld = new THREE.Vector3();
const _normalWorld = new THREE.Vector3();

export function createHudController({
  camera,
  tyaModel,
  tyaBrain,
  onAction,
  onSelectPlanet,
  onCycleTime,
  onCycleWeather,
  onToggleAudio,
  onSendChat,
}) {
  const elPlanetDot = document.getElementById('planet-dot');
  const elPlanetName = document.getElementById('planet-name');
  const elPlanetMeta = document.getElementById('planet-meta');
  const elStatFlowers = document.getElementById('stat-flowers');
  const elStatTrees = document.getElementById('stat-trees');
  const elStatHeart = document.getElementById('stat-heart');

  const btnTime = document.getElementById('btn-time');
  const lblTime = document.getElementById('lbl-time');
  const btnWeather = document.getElementById('btn-weather');
  const lblWeather = document.getElementById('lbl-weather');
  const btnPlanetsToggle = document.getElementById('btn-planets-toggle');
  const btnAudio = document.getElementById('btn-audio');
  const planetDrawer = document.getElementById('planet-drawer');
  const planetList = document.getElementById('planet-list');

  const speechBubble = document.getElementById('tya-speech-bubble');
  const speechText = document.getElementById('tya-speech-text');

  const chatForm = document.getElementById('chat-form');
  const chatInput = document.getElementById('chat-input');
  const btnHistory = document.getElementById('btn-history');
  const historyDrawer = document.getElementById('chat-history-drawer');
  const historyList = document.getElementById('chat-history-list');
  const btnCloseHistory = document.getElementById('btn-close-history');
  const toastHint = document.getElementById('floating-toast');

  let bubbleHideTween = null;
  let planetDrawerOpen = false;
  let historyOpen = false;

  // Build 5 planet selector chips inside drawer
  function renderPlanetButtons(activeId) {
    planetList.innerHTML = '';
    for (const id of PLANET_ORDER) {
      const theme = PLANET_THEMES[id];
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `planet-chip${id === activeId ? ' is-active' : ''}`;
      btn.dataset.planet = id;
      btn.innerHTML = `
        <span class="planet-chip-orb" style="background:${theme.badgeColor}"></span>
        <span class="planet-chip-label">${theme.name}</span>
      `;
      btn.addEventListener('click', () => {
        togglePlanetDrawer(false);
        onSelectPlanet(id);
      });
      planetList.appendChild(btn);
    }
  }

  function togglePlanetDrawer(force) {
    planetDrawerOpen = typeof force === 'boolean' ? force : !planetDrawerOpen;
    btnPlanetsToggle.setAttribute('aria-expanded', String(planetDrawerOpen));
    if (planetDrawerOpen) {
      planetDrawer.hidden = false;
      gsap.fromTo(
        planetDrawer,
        { autoAlpha: 0, y: -8, scale: 0.96 },
        { autoAlpha: 1, y: 0, scale: 1, duration: 0.22, ease: 'back.out(1.5)' }
      );
    } else {
      gsap.to(planetDrawer, {
        autoAlpha: 0,
        y: -6,
        scale: 0.96,
        duration: 0.16,
        ease: 'power2.in',
        onComplete: () => {
          planetDrawer.hidden = true;
        },
      });
    }
  }

  function toggleHistory(force) {
    historyOpen = typeof force === 'boolean' ? force : !historyOpen;
    btnHistory.setAttribute('aria-expanded', String(historyOpen));
    if (historyOpen) {
      renderHistory();
      historyDrawer.hidden = false;
      gsap.fromTo(
        historyDrawer,
        { autoAlpha: 0, y: 12, scale: 0.96 },
        { autoAlpha: 1, y: 0, scale: 1, duration: 0.22, ease: 'power2.out' }
      );
    } else {
      gsap.to(historyDrawer, {
        autoAlpha: 0,
        y: 10,
        scale: 0.97,
        duration: 0.16,
        ease: 'power2.in',
        onComplete: () => {
          historyDrawer.hidden = true;
        },
      });
    }
  }

  function renderHistory() {
    const items = tyaBrain.memory.history;
    historyList.innerHTML = '';
    if (items.length === 0) {
      const empty = document.createElement('p');
      empty.className = 'history-empty';
      empty.textContent = 'Belum ada obrolan. Sapa Tya atau beri perintah di kotak chat!';
      historyList.appendChild(empty);
      return;
    }
    for (const msg of items) {
      const row = document.createElement('div');
      row.className = `history-msg ${msg.role === 'user' ? 'is-user' : 'is-tya'}`;
      const cleanText = msg.text.replace(/\*\*(.*?)\*\*/g, '$1');
      row.innerHTML = `<span class="history-author">${msg.role === 'user' ? 'Kamu' : 'Tya'}</span><p>${cleanText}</p>`;
      historyList.appendChild(row);
    }
    historyList.scrollTop = historyList.scrollHeight;
  }

  function showSpeech(text, holdSeconds = 6.5) {
    if (!text) return;
    const formatted = text.replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>');
    speechText.innerHTML = formatted;
    speechBubble.hidden = false;

    if (bubbleHideTween) bubbleHideTween.kill();
    gsap.killTweensOf(speechBubble);

    gsap.fromTo(
      speechBubble,
      { autoAlpha: 0, scale: 0.88 },
      { autoAlpha: 1, scale: 1, duration: 0.28, ease: 'back.out(1.6)' }
    );

    bubbleHideTween = gsap.to(speechBubble, {
      autoAlpha: 0,
      scale: 0.94,
      delay: holdSeconds,
      duration: 0.28,
      ease: 'power2.in',
      onComplete: () => {
        speechBubble.hidden = true;
      },
    });

    if (historyOpen) renderHistory();
  }

  function showToast(message) {
    if (!toastHint) return;
    toastHint.textContent = message;
    toastHint.hidden = false;
    gsap.killTweensOf(toastHint);
    gsap.fromTo(toastHint, { autoAlpha: 0, y: -8 }, { autoAlpha: 1, y: 0, duration: 0.22, ease: 'power2.out' });
    gsap.to(toastHint, {
      autoAlpha: 0,
      y: -6,
      delay: 2.6,
      duration: 0.24,
      onComplete: () => {
        toastHint.hidden = true;
      },
    });
  }

  function updateStatus({ themeId, timeId, weatherId, flowerCount, treeCount, affection }) {
    const theme = PLANET_THEMES[themeId] || PLANET_THEMES.taman;
    const time = TIME_PRESETS[timeId] || TIME_PRESETS.siang;
    const weather = WEATHER_PRESETS[weatherId] || WEATHER_PRESETS.cerah;

    elPlanetDot.style.background = theme.badgeColor;
    elPlanetDot.style.boxShadow = `0 0 12px ${theme.badgeColor}`;
    elPlanetName.textContent = theme.name;
    elPlanetMeta.textContent = `${time.label} · ${weather.label}`;
    lblTime.textContent = time.label;
    lblWeather.textContent = weather.label;

    elStatFlowers.textContent = String(flowerCount);
    elStatTrees.textContent = String(treeCount);
    elStatHeart.textContent = `${affection}%`;

    renderPlanetButtons(themeId);
  }

  // Project Tya's 3D head world position cleanly to 2D screen coordinates (transform-only 60fps!)
  function updateBubblePosition() {
    if (speechBubble.hidden) return;

    tyaModel.headGroup.getWorldPosition(_headWorld);
    _normalWorld.copy(tyaModel.root.position).normalize();
    _projVec.copy(_headWorld).addScaledVector(_normalWorld, 0.44);

    // Check if Tya is on the far back side of the planet relative to camera
    const camToCenter = camera.position.clone().normalize();
    const facingDot = _normalWorld.dot(camToCenter);

    _projVec.project(camera);
    if (_projVec.z > 1 || facingDot < -0.25) {
      // Pin bubble neatly near top-center when Tya walks behind the horizon
      const cx = window.innerWidth * 0.5;
      const cy = 92;
      speechBubble.style.transform = `translate3d(${Math.round(cx)}px, ${Math.round(cy)}px, 0) translate(-50%, -100%)`;
      speechBubble.classList.add('is-pinned');
      return;
    }

    speechBubble.classList.remove('is-pinned');
    const halfW = window.innerWidth * 0.5;
    const halfH = window.innerHeight * 0.5;
    let sx = _projVec.x * halfW + halfW;
    let sy = -_projVec.y * halfH + halfH;

    // Clamp inside safe screen bounds so text NEVER overflows on 375px mobile or desktop!
    const bubbleW = Math.min(270, window.innerWidth - 28);
    const padX = bubbleW * 0.5 + 14;
    const minTop = 108;
    const maxBottom = window.innerHeight - 175;

    sx = THREE.MathUtils.clamp(sx, padX, window.innerWidth - padX);
    sy = THREE.MathUtils.clamp(sy, minTop, Math.max(minTop + 20, maxBottom));

    speechBubble.style.transform = `translate3d(${Math.round(sx)}px, ${Math.round(sy)}px, 0) translate(-50%, -100%)`;
  }

  // --- Wire UI Event Listeners ---
  document.querySelectorAll('[data-care]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const action = btn.dataset.care;
      onAction(action);
    });
  });

  document.querySelectorAll('[data-quick-prompt]').forEach((chip) => {
    chip.addEventListener('click', () => {
      const promptText = chip.dataset.quickPrompt;
      if (promptText) {
        onSendChat(promptText);
      }
    });
  });

  btnTime.addEventListener('click', () => onCycleTime());
  btnWeather.addEventListener('click', () => onCycleWeather());
  btnPlanetsToggle.addEventListener('click', () => togglePlanetDrawer());

  btnAudio.addEventListener('click', () => {
    const isOn = onToggleAudio();
    btnAudio.classList.toggle('is-muted', !isOn);
    btnAudio.setAttribute('aria-pressed', String(isOn));
    showToast(isOn ? 'Suara lembut diaktifkan' : 'Suara dimatikan');
  });

  btnHistory.addEventListener('click', () => toggleHistory());
  btnCloseHistory.addEventListener('click', () => toggleHistory(false));

  chatForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const val = chatInput.value.trim();
    if (!val) return;
    chatInput.value = '';
    onSendChat(val);
  });

  // Entrance stagger polish respecting prefers-reduced-motion
  if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    gsap.from('.hud-animate-in', {
      autoAlpha: 0,
      y: 14,
      duration: 0.42,
      stagger: 0.07,
      ease: 'power2.out',
    });
  }

  return {
    showSpeech,
    showToast,
    updateStatus,
    updateBubblePosition,
    closePopovers() {
      if (planetDrawerOpen) togglePlanetDrawer(false);
    },
  };
}
