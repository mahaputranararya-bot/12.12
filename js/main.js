import { config } from './config.js';

const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/* ------------------------------------------------------------------
   Soft date gate
   ------------------------------------------------------------------ */
function applyGate() {
  const { gate } = config;
  if (!gate.enabled) return false;
  if (Date.now() >= new Date(gate.opensAt).getTime()) return false;
  document.documentElement.classList.add('gated');
  const note = document.getElementById('gate-note');
  if (note) { note.textContent = gate.note; note.hidden = false; }
  return true;
}

/* ------------------------------------------------------------------
   Reveals: fade + small rise, once, when an element is ~85% up the
   viewport. Text is never hidden if this script fails.
   ------------------------------------------------------------------ */
function setupReveals() {
  // children of [data-reveal-children] reveal one by one
  document.querySelectorAll('[data-reveal-children]').forEach((parent) => {
    [...parent.children].forEach((el) => el.classList.add('reveal'));
  });

  const items = document.querySelectorAll('.reveal');
  if (reduceMotion || !('IntersectionObserver' in window)) {
    items.forEach((el) => el.classList.add('is-in'));
    return;
  }

  const io = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (!entry.isIntersecting) return;
      entry.target.classList.add('is-in');
      io.unobserve(entry.target);
    });
  }, { rootMargin: '0px 0px -12% 0px', threshold: 0.01 });

  items.forEach((el) => io.observe(el));
}

/* ------------------------------------------------------------------
   Gentle parallax on the proposal photograph (until 3D replaces it)
   ------------------------------------------------------------------ */
function setupPhotoParallax() {
  const stage = document.getElementById('proposal-stage');
  const img = stage && stage.querySelector('img');
  if (!img || reduceMotion) return;

  img.style.transform = 'scale(1.08)';
  let ticking = false;
  const update = () => {
    ticking = false;
    const r = stage.getBoundingClientRect();
    const vh = window.innerHeight;
    if (r.bottom < 0 || r.top > vh) return;
    const p = (r.top + r.height / 2 - vh / 2) / vh; // -1 … 1
    img.style.transform = `scale(1.08) translate3d(0, ${(p * -3).toFixed(2)}%, 0)`;
  };
  window.addEventListener('scroll', () => {
    if (!ticking) { ticking = true; requestAnimationFrame(update); }
  }, { passive: true });
  update();
}

/* ------------------------------------------------------------------
   3D reconstruction: loaded only when enabled, supported, and near
   ------------------------------------------------------------------ */
function webglAvailable() {
  try {
    const c = document.createElement('canvas');
    return !!(c.getContext('webgl2') || c.getContext('webgl'));
  } catch { return false; }
}

function setupReconstruction() {
  const stage = document.getElementById('proposal-stage');
  if (!stage || !config.reconstruction.enabled || reduceMotion || !webglAvailable()) return;

  const io = new IntersectionObserver(async (entries) => {
    if (!entries.some((e) => e.isIntersecting)) return;
    io.disconnect();
    try {
      const { mountProposal } = await import('./scene/proposal.js');
      await mountProposal(stage);
      stage.classList.add('show-3d');
      setupViewToggle(stage);
    } catch (err) {
      console.warn('3D view unavailable, keeping the photograph.', err);
    }
  }, { rootMargin: '100% 0px' });
  io.observe(stage);
}

function setupViewToggle(stage) {
  const toggle = document.getElementById('view-toggle');
  if (!toggle) return;
  toggle.hidden = false;
  toggle.addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-view]');
    if (!btn) return;
    const show3d = btn.dataset.view === '3d';
    stage.classList.toggle('show-3d', show3d);
    toggle.querySelectorAll('button').forEach((b) =>
      b.setAttribute('aria-pressed', String(b === btn)));
  });
}

/* ------------------------------------------------------------------
   Music: Spotify's iFrame API, loaded when the section is near.
   Never autoplays. The compact Spotify embed stays visible.
   ------------------------------------------------------------------ */
function setupMusic() {
  const player = document.getElementById('player');
  const embed = document.getElementById('player-embed');
  const btn = document.getElementById('player-btn');
  const bar = document.getElementById('player-progress');
  if (!player || !embed || !btn) return;

  let controller = null;

  window.onSpotifyIframeApiReady = (IFrameAPI) => {
    IFrameAPI.createController(embed, {
      uri: player.dataset.spotify,
      width: '100%',
      height: 80,
    }, (ctrl) => {
      controller = ctrl;
      btn.disabled = false;
      ctrl.addListener('playback_update', (e) => {
        const { isPaused, position, duration } = e.data;
        btn.setAttribute('aria-pressed', String(!isPaused));
        btn.setAttribute('aria-label', `${isPaused ? 'Play' : 'Pause'} “Always” by Daniel Caesar`);
        if (bar && duration) bar.style.transform = `scaleX(${Math.min(position / duration, 1)})`;
      });
    });
  };

  btn.addEventListener('click', () => controller && controller.togglePlay());

  const io = new IntersectionObserver((entries) => {
    if (!entries.some((e) => e.isIntersecting)) return;
    io.disconnect();
    const s = document.createElement('script');
    s.src = 'https://open.spotify.com/embed/iframe-api/v1';
    s.async = true;
    document.head.appendChild(s);
  }, { rootMargin: '150% 0px' });
  io.observe(player);
}

/* ------------------------------------------------------------------ */
const gated = applyGate();
setupReveals();
if (!gated) {
  setupPhotoParallax();
  setupReconstruction();
  setupMusic();
}
