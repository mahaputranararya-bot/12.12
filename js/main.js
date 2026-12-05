import { config } from './config.js';

const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const $ = (s) => document.querySelector(s);

/* ------------------------------------------------------------------
   Soft date gate (with a ?preview way past it)
   ------------------------------------------------------------------ */
function applyGate() {
  const { gate } = config;
  if (!gate.enabled) return false;
  const params = new URLSearchParams(location.search);
  if (params.has(gate.previewParam)) sessionStorage.setItem('preview', '1');
  if (sessionStorage.getItem('preview')) return false;
  if (Date.now() >= new Date(gate.opensAt).getTime()) return false;

  if (!$('.opening')) { location.replace('index.html'); return true; } // notes page
  document.documentElement.classList.add('gated');
  const note = $('#gate-note');
  if (note) { note.textContent = gate.note; note.hidden = false; }
  return true;
}

/* ------------------------------------------------------------------
   Words: split [data-split] text into words so they can arrive gently
   ------------------------------------------------------------------ */
function splitWords() {
  document.querySelectorAll('[data-split]').forEach((el) => {
    const words = el.textContent.trim().split(/\s+/);
    el.setAttribute('aria-label', el.textContent.trim());
    el.innerHTML = words
      .map((w, i) => `<span class="w" aria-hidden="true" style="--i:${i}">${w}</span>`)
      .join(' ');
  });
}

/* ------------------------------------------------------------------
   Reveals: fade + small rise, once. Text is never hidden without JS.
   ------------------------------------------------------------------ */
function setupReveals() {
  document.querySelectorAll('[data-reveal-children]').forEach((parent) => {
    [...parent.children].forEach((el) => el.classList.add('reveal'));
  });

  const items = document.querySelectorAll('.reveal, .closing__lines');
  if (reduceMotion || !('IntersectionObserver' in window)) {
    items.forEach((el) => el.classList.add('is-in'));
    return;
  }
  // a fully clipped element never counts as visible, so masked headings
  // are watched through their parent instead
  const proxies = new Map();
  const io = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (!entry.isIntersecting) return;
      (proxies.get(entry.target) || [entry.target]).forEach((el) => el.classList.add('is-in'));
      io.unobserve(entry.target);
    });
  }, { rootMargin: '0px 0px -12% 0px', threshold: 0.01 });
  items.forEach((el) => {
    if (!el.classList.contains('reveal--mask')) return io.observe(el);
    const host = el.parentElement;
    if (!proxies.has(host)) { proxies.set(host, []); io.observe(host); }
    proxies.get(host).push(el);
  });
}

/* ------------------------------------------------------------------
   Page furniture: reading progress, current section, ending warmth
   ------------------------------------------------------------------ */
function setupFurniture(onLeaveOpening) {
  const bar = $('#progress');
  const where = $('#whereabouts');
  const opening = $('.opening');
  const closing = $('.closing');

  let ticking = false;
  const update = () => {
    ticking = false;
    const max = document.documentElement.scrollHeight - innerHeight;
    if (bar) bar.style.transform = `scaleX(${max > 0 ? Math.min(scrollY / max, 1) : 0})`;
  };
  addEventListener('scroll', () => {
    if (!ticking) { ticking = true; requestAnimationFrame(update); }
  }, { passive: true });
  update();

  if (where) {
    const sections = document.querySelectorAll('[data-label]');
    const io = new IntersectionObserver((entries) => {
      entries.forEach((e) => {
        if (e.isIntersecting) {
          where.textContent = e.target.dataset.label;
          where.classList.add('is-on');
        } else if (where.textContent === e.target.dataset.label) {
          where.classList.remove('is-on');
        }
      });
    }, { rootMargin: '-45% 0px -45% 0px' });
    sections.forEach((s) => io.observe(s));
  }

  if (opening) {
    new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) onLeaveOpening();
    }, { threshold: 0.35 }).observe(opening);
  }
  if (closing) {
    new IntersectionObserver(([e]) => {
      document.body.classList.toggle('is-ending', e.isIntersecting);
    }, { threshold: 0.4 }).observe(closing);
  }
}

/* ------------------------------------------------------------------
   Gentle parallax on the proposal photograph
   ------------------------------------------------------------------ */
function setupPhotoParallax() {
  const stage = $('#proposal-stage');
  const img = stage && stage.querySelector('img');
  if (!img || reduceMotion) return;
  let ticking = false;
  const update = () => {
    ticking = false;
    const r = stage.getBoundingClientRect();
    if (r.bottom < 0 || r.top > innerHeight) return;
    const p = (r.top + r.height / 2 - innerHeight / 2) / innerHeight;
    img.style.transform = `scale(1.08) translate3d(0, ${(p * -3).toFixed(2)}%, 0)`;
  };
  addEventListener('scroll', () => {
    if (!ticking) { ticking = true; requestAnimationFrame(update); }
  }, { passive: true });
  update();
}

/* ------------------------------------------------------------------
   The keepsake in 3D. One canvas, which lives behind the opening and
   moves into the photograph's frame further down. The photograph
   stays underneath as the fallback.
   ------------------------------------------------------------------ */
function webglAvailable() {
  try {
    const c = document.createElement('canvas');
    return !!(c.getContext('webgl2') || c.getContext('webgl'));
  } catch { return false; }
}

async function setupKeepsake() {
  const hero = $('#opening-scene');
  const stage = $('#proposal-stage');
  if (!config.reconstruction.enabled || !webglAvailable() || (!hero && !stage)) return;

  let ks;
  try {
    const { createKeepsake } = await import('./scene/proposal.js');
    ks = await createKeepsake();
  } catch (err) {
    console.warn('3D view unavailable, keeping the photograph.', err);
    return;
  }

  let heroOn = false, stageOn = false, view = '3d';
  const decide = () => {
    if (stage && stageOn) {
      ks.attach(stage, 'stage');
      hero && hero.classList.remove('is-ready');
      requestAnimationFrame(() => stage.classList.toggle('show-3d', view === '3d'));
      ks.start();
    } else if (hero && heroOn) {
      ks.attach(hero, 'hero');
      stage && stage.classList.remove('show-3d');
      requestAnimationFrame(() => hero.classList.add('is-ready'));
      ks.start();
    } else {
      ks.stop();
    }
  };

  if (hero) new IntersectionObserver(([e]) => { heroOn = e.isIntersecting; decide(); }).observe(hero);
  if (stage) {
    new IntersectionObserver(([e]) => { stageOn = e.isIntersecting; decide(); }, { rootMargin: '25% 0px' }).observe(stage);
    const toggle = $('#view-toggle');
    if (toggle) {
      toggle.hidden = false;
      toggle.addEventListener('click', (e) => {
        const btn = e.target.closest('button[data-view]');
        if (!btn) return;
        view = btn.dataset.view;
        stage.classList.toggle('show-3d', view === '3d' && ks.host === stage);
        toggle.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', String(b === btn)));
      });
    }
  }
}

/* ------------------------------------------------------------------
   The opening's first scroll: the words drift away and the keepsake
   behind them comes into focus.
   ------------------------------------------------------------------ */
function setupOpeningDepth() {
  const opening = $('.opening');
  const sticky = $('.opening__sticky');
  if (!opening || !sticky) return;
  const blurMax = innerWidth < 700 ? 5 : 7;
  if (reduceMotion) {
    sticky.style.setProperty('--blur', `${blurMax * 0.6}px`);
    return;
  }
  let ticking = false;
  const update = () => {
    ticking = false;
    const r = opening.getBoundingClientRect();
    const span = Math.max(1, r.height - innerHeight);
    const p = Math.min(1, Math.max(0, -r.top / span));
    const ease = 1 - Math.pow(1 - p, 2);
    sticky.style.setProperty('--blur', `${(blurMax * (1 - ease)).toFixed(2)}px`);
    sticky.style.setProperty('--zoom', (1.06 - 0.06 * ease).toFixed(4));
    sticky.style.setProperty('--scrim', (1 - ease * 0.9).toFixed(3));
    sticky.style.setProperty('--words', Math.max(0, 1 - p * 1.8).toFixed(3));
    sticky.style.setProperty('--drift', `${(-p * 60).toFixed(1)}px`);
  };
  addEventListener('scroll', () => {
    if (!ticking) { ticking = true; requestAnimationFrame(update); }
  }, { passive: true });
  update();
}

/* ------------------------------------------------------------------
   Music: Spotify's iFrame API. It may start at the first tap; the
   sound button in the corner and the play button always control it.
   ------------------------------------------------------------------ */
function setupMusic() {
  const embed = $('#player-embed');
  const btn = $('#player-btn');
  const bar = $('#player-progress');
  const sound = $('#sound');
  if (!embed) return { reveal() {} };

  let controller = null;
  let started = false;
  let playing = false;
  let chosenSilence = false;   // the visitor turned it off: never start again by itself
  let pendingUntil = 0;        // a first tap that came before the player was ready

  const label = sound && sound.querySelector('.sound__label');
  const render = () => {
    if (btn) {
      btn.setAttribute('aria-pressed', String(playing));
      btn.setAttribute('aria-label', `${playing ? 'Pause' : 'Play'} “Always” by Daniel Caesar`);
    }
    if (sound) {
      sound.setAttribute('aria-pressed', String(playing));
      sound.setAttribute('aria-label', playing ? 'Turn the music off' : 'Turn the music on');
      if (label) label.textContent = playing ? 'sound on' : 'sound off';
    }
  };

  const start = () => {
    if (!controller) return;
    if (!started) { controller.play(); started = true; } else controller.resume();
  };
  const toggle = () => {
    if (!controller) return;
    if (playing) { controller.pause(); chosenSilence = true; } else start();
  };

  window.onSpotifyIframeApiReady = (IFrameAPI) => {
    IFrameAPI.createController(embed, { uri: config.music.spotifyUri, width: '100%', height: 80 }, (ctrl) => {
      controller = ctrl;
      if (btn) btn.disabled = false;
      ctrl.addListener('playback_update', (e) => {
        const { isPaused, position, duration } = e.data;
        playing = !isPaused;
        if (playing) started = true;
        if (bar && duration) bar.style.transform = `scaleX(${Math.min(position / duration, 1)})`;
        render();
      });
      if (pendingUntil && performance.now() < pendingUntil) start();
    });
  };

  btn && btn.addEventListener('click', (e) => { e.stopPropagation(); toggle(); });
  sound && sound.addEventListener('click', (e) => { e.stopPropagation(); toggle(); });

  // start at the first real interaction (a tap, a click, a key)
  if (config.music.startOnFirstTouch) {
    const kick = (e) => {
      if (e.target.closest && e.target.closest('#sound, #player-btn, a')) return;
      ['pointerup', 'keydown'].forEach((t) => removeEventListener(t, kick, true));
      if (chosenSilence || started) return;
      if (controller) start();
      else pendingUntil = performance.now() + 4000;
    };
    ['pointerup', 'keydown'].forEach((t) => addEventListener(t, kick, true));
  }

  // load Spotify's script once the page itself has settled
  const load = () => {
    const s = document.createElement('script');
    s.src = 'https://open.spotify.com/embed/iframe-api/v1';
    s.async = true;
    document.head.appendChild(s);
  };
  if ('requestIdleCallback' in window) requestIdleCallback(load, { timeout: 2500 });
  else setTimeout(load, 1200);

  render();
  return {
    reveal() {
      if (!sound) return;
      sound.hidden = false;
      requestAnimationFrame(() => sound.classList.add('is-on'));
    },
  };
}

/* ------------------------------------------------------------------ */
const gated = applyGate();
splitWords();
setupReveals();
if (!gated) {
  const music = setupMusic();
  setupFurniture(() => music.reveal());
  setupPhotoParallax();
  setupOpeningDepth();
  setupKeepsake();
}
