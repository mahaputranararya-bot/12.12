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
  // 2–4. the page's colour follows the section in the middle of the screen
  const toned = document.querySelectorAll('[data-tone]');
  if (toned.length) {
    const root = document.documentElement;
    const io = new IntersectionObserver((entries) => {
      entries.forEach((e) => { if (e.isIntersecting) root.style.setProperty('--bg', e.target.dataset.tone); });
    }, { rootMargin: '-50% 0px -50% 0px' });
    toned.forEach((s) => io.observe(s));
    if (opening) {
      new IntersectionObserver(([e]) => {
        if (e.isIntersecting) root.style.removeProperty('--bg');
      }, { rootMargin: '-50% 0px -50% 0px' }).observe(opening);
    }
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

let keepsake = null;

async function setupKeepsake() {
  const hero = $('#opening-scene');
  const stage = $('#proposal-stage');
  if (!config.reconstruction.enabled || !webglAvailable() || (!hero && !stage)) {
    if (document.readyState === 'complete') hideLoader();
    else addEventListener('load', hideLoader, { once: true });
    return;
  }

  let ks;
  try {
    const { createKeepsake } = await import('./scene/proposal.js');
    ks = await createKeepsake();
    keepsake = ks;
    // let the first frame paint before the curtain lifts
    requestAnimationFrame(() => requestAnimationFrame(hideLoader));
    window.dispatchEvent(new Event('scroll'));
  } catch (err) {
    console.warn('3D view unavailable, keeping the photograph.', err);
    hideLoader();
    return;
  }

  let heroOn = false, stageOn = false, view = '3d', viewerOpen = false;
  const openBtn = $('#viewer-open');
  const decide = () => {
    if (viewerOpen) return;
    if (openBtn) openBtn.hidden = !(stage && stageOn && view === '3d');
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

  /* the full-screen viewer: turn it around, come closer */
  const viewer = $('#viewer');
  const viewerStage = $('#viewer-stage');
  const closeBtn = $('#viewer-close');
  if (viewer && viewerStage && stage && openBtn && closeBtn) {
    const hint = $('#viewer-hint');
    if (hint && window.matchMedia('(hover: hover) and (pointer: fine)').matches) {
      hint.textContent = 'drag to turn · scroll to come closer';
    }
    let lastFocus = null, shutting = false;
    const onKey = (e) => {
      if (e.key === 'Escape') { e.preventDefault(); close(); }
      if (e.key === 'Tab') { e.preventDefault(); closeBtn.focus(); }
    };
    const open = () => {
      if (viewerOpen) return;
      viewerOpen = true;
      lastFocus = document.activeElement;
      viewer.hidden = false;
      document.documentElement.classList.add('viewer-open');
      stage.classList.remove('show-3d');
      ks.attach(viewerStage, 'viewer');
      ks.start();
      requestAnimationFrame(() => requestAnimationFrame(() => viewer.classList.add('is-open')));
      closeBtn.focus({ preventScroll: true });
      addEventListener('keydown', onKey);
      // the phone's back gesture closes the viewer instead of leaving the page
      history.pushState({ viewer: true }, '');
    };
    const close = (fromHistory = false) => {
      if (!viewerOpen || shutting) return;
      shutting = true;
      removeEventListener('keydown', onKey);
      viewer.classList.remove('is-open');
      if (!fromHistory && history.state && history.state.viewer) history.back();
      setTimeout(() => {
        viewer.hidden = true;
        document.documentElement.classList.remove('viewer-open');
        viewerOpen = false;
        shutting = false;
        decide();
        if (lastFocus && lastFocus.focus) lastFocus.focus({ preventScroll: true });
      }, 450);
    };
    addEventListener('popstate', () => { if (viewerOpen) close(true); });
    openBtn.addEventListener('click', (e) => { e.stopPropagation(); open(); });
    stage.addEventListener('click', () => { if (view === '3d' && stage.classList.contains('show-3d')) open(); });
    closeBtn.addEventListener('click', () => close());
  }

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
        if (openBtn) openBtn.hidden = view !== '3d';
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
  if (reduceMotion) return;
  let ticking = false;
  const update = () => {
    ticking = false;
    const r = opening.getBoundingClientRect();
    const span = Math.max(1, r.height - innerHeight * 1.55);
    const p = Math.min(1, Math.max(0, -r.top / span));
    const ease = 1 - Math.pow(1 - p, 2);
    if (keepsake) keepsake.setProgress(p);
    sticky.style.setProperty('--scrim', (1 - ease).toFixed(3));
    sticky.style.setProperty('--words', Math.max(0, 1 - p * 1.8).toFixed(3));
    sticky.style.setProperty('--drift', `${(-p * 60).toFixed(1)}px`);
  };
  addEventListener('scroll', () => {
    if (!ticking) { ticking = true; requestAnimationFrame(update); }
  }, { passive: true });
  update();
}

/* ------------------------------------------------------------------
   Music: "Always". Plays the site's own file when there is one (so it
   can start at the first tap), otherwise Spotify's player. The sound
   button in the corner and the play button always control it.
   ------------------------------------------------------------------ */
function setupMusic() {
  const embed = $('#player-embed');
  const btn = $('#player-btn');
  const bar = $('#player-progress');
  const sound = $('#sound');
  if (!btn && !sound) return { reveal() {} };

  let playing = false;
  let chosenSilence = false;   // she turned it off: never start again by itself
  const label = sound && sound.querySelector('.sound__label');
  const render = () => {
    if (btn) {
      btn.setAttribute('aria-pressed', String(playing));
      const song = current === 'ending' ? 'the end of “Who Knows”' : '“Always”';
      btn.setAttribute('aria-label', `${playing ? 'Pause' : 'Play'} ${song} by Daniel Caesar`);
    }
    if (sound) {
      sound.setAttribute('aria-pressed', String(playing));
      sound.setAttribute('aria-label', playing ? 'Turn the music off' : 'Turn the music on');
      if (label) label.textContent = playing ? 'sound on' : 'sound off';
    }
  };

  let play, pause;
  let tracks = null, current = 'main', wanted = false, goTo = () => {}, endingShim = null;
  if (config.music.file) {
    /* the site's own audio files: "Always", and the ending of "Who Knows" */
    if (embed) embed.remove();
    const mk = (src) => { const a = new Audio(src); a.preload = 'auto'; return a; };
    const main = mk(config.music.file);
    main.loop = true;
    const end = config.music.ending;
    tracks = { main };
    if (end && end.file) tracks.ending = true;

    // volume goes through Web Audio where it can: iPhones ignore audio.volume,
    // and fades are what make the change from one song to the other gentle
    const AC = window.AudioContext || window.webkitAudioContext;
    let ctx = null;
    const gains = {}, vol = {}, fades = {};
    const wire = () => {
      if (ctx || !AC) return;
      try {
        if (navigator.audioSession) navigator.audioSession.type = 'playback'; // play even on silent
        ctx = new AC();
        ['main', 'ending'].forEach((k) => {
          const g = ctx.createGain();
          g.gain.value = vol[k] || 0;
          g.connect(ctx.destination);
          gains[k] = g;
        });
        ctx.createMediaElementSource(main).connect(gains.main);
      } catch { ctx = null; }
    };
    const setVol = (k, v) => {
      vol[k] = v;
      if (ctx && gains[k]) gains[k].gain.value = v;
      else if (k === 'main') main.volume = v;
      else if (endEl) endEl.volume = v;
    };
    const fadeTo = (k, v, ms, done) => {
      cancelAnimationFrame(fades[k]);
      const from = vol[k] || 0, t0 = performance.now();
      const step = (now) => {
        const p = Math.min(1, (now - t0) / ms);
        setVol(k, Math.min(1, Math.max(0, from + (v - from) * p)));
        if (p < 1) fades[k] = requestAnimationFrame(step); else if (done) done();
      };
      fades[k] = requestAnimationFrame(step);
    };

    /* The ending. Phones only let a song start inside a tap, and the ending
       begins much later, on a scroll. So it is decoded into memory during her
       first tap and played through the same, already running, audio context:
       that needs no tap of its own. Only without Web Audio does it fall back
       to a plain audio element. */
    const shim = new EventTarget();          // what setupEnding listens to
    let buf = null, loading = null, src = null, startAt = 0, offset = 0, tick = 0, endEl = null;
    shim.muted = false;
    Object.defineProperty(shim, 'currentTime', {
      get: () => endEl ? endEl.currentTime : (src ? ctx.currentTime - startAt : offset),
    });
    Object.defineProperty(shim, 'paused', { get: () => endEl ? endEl.paused : !src });
    const useEl = () => {
      if (endEl || !tracks.ending) return;
      endEl = mk(end.file);
      if (ctx) { try { ctx.createMediaElementSource(endEl).connect(gains.ending); } catch {} }
      endEl.addEventListener('timeupdate', () => shim.dispatchEvent(new Event('timeupdate')));
      endEl.addEventListener('play', () => { if (current === 'ending') { playing = true; render(); } });
      ['pause', 'ended'].forEach((n) => endEl.addEventListener(n, () => { if (current === 'ending') { playing = false; render(); } }));
    };
    const load = () => {
      if (loading || !tracks.ending) return loading;
      if (!ctx) { useEl(); return (loading = Promise.resolve()); }
      loading = fetch(end.file)
        .then((r) => { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); })
        .then((ab) => new Promise((res, rej) => ctx.decodeAudioData(ab, res, rej)))
        .then((b) => { buf = b; }, () => { useEl(); });
      return loading;
    };
    const halt = () => {                     // stop the ending, keeping its place
      cancelAnimationFrame(tick);
      if (!src) return;
      const s = src; src = null;
      offset = Math.max(0, ctx.currentTime - startAt);
      try { s.stop(); } catch {}
    };
    const startEnding = (fromStart) => {
      if (fromStart) offset = 0;
      if (endEl) {
        if (fromStart || endEl.ended) endEl.currentTime = 0;
        const p = endEl.play();
        if (p && p.catch) p.catch(() => {});
        return;
      }
      if (!buf) {
        const l = load();
        if (l) l.then(() => { if (current === 'ending' && wanted && (buf || endEl)) start('ending', fromStart); });
        return;
      }
      halt();
      if (offset >= buf.duration - 0.05) offset = 0;
      if (ctx.state !== 'running') ctx.resume();
      const s = ctx.createBufferSource();
      s.buffer = buf;
      s.connect(gains.ending);
      s.onended = () => {
        if (src !== s) return;               // stopped on purpose
        src = null; offset = buf.duration;
        if (current === 'ending') { playing = false; render(); }
      };
      startAt = ctx.currentTime - offset;
      s.start(0, offset);
      src = s;
      if (current === 'ending') { playing = true; render(); }
      const loop = () => {
        if (src !== s) return;
        shim.dispatchEvent(new Event('timeupdate'));
        tick = requestAnimationFrame(loop);
      };
      tick = requestAnimationFrame(loop);
    };
    const pauseEnding = () => {
      if (endEl) { endEl.pause(); return; }
      halt();
      if (current === 'ending') { playing = false; render(); }
    };

    const start = (k, fromStart) => {
      setVol(k, 0);
      if (k === 'ending') startEnding(fromStart);
      else {
        if (fromStart || main.ended) main.currentTime = 0;
        const p = main.play();
        if (p && p.catch) p.catch(() => {});
      }
      fadeTo(k, 1, k === 'main' ? 2500 : 900);
    };
    const stop = (k, ms) => fadeTo(k, 0, ms, () => (k === 'ending' ? pauseEnding() : main.pause()));

    play = () => {
      wire();
      if (ctx && ctx.state !== 'running') ctx.resume();
      wanted = true;
      load();                                // ready the ending while we are inside her tap
      start(current, false);
    };
    pause = () => { wanted = false; stop(current, 600); };
    // a phone can suspend the audio (a call, the lock screen): her next touch wakes it
    document.addEventListener('pointerdown', () => {
      if (ctx && wanted && ctx.state !== 'running') ctx.resume();
    }, { passive: true });

    // from one song to the other: the first fades out, then the next comes in
    goTo = (k) => {
      if (!tracks[k] || k === current) return;
      const prev = current;
      current = k;
      if (!wanted) { render(); return; }
      // a crossfade: the next one begins while the first is still fading
      stop(prev, k === 'ending' ? 1400 : 1800);
      setTimeout(() => { if (current === k && wanted) start(k, k === 'ending'); }, k === 'ending' ? 250 : 900);
    };

    main.addEventListener('play', () => { if (current === 'main') { playing = true; render(); } });
    ['pause', 'ended'].forEach((n) => main.addEventListener(n, () => { if (current === 'main') { playing = false; render(); } }));
    main.addEventListener('timeupdate', () => {
      if (bar && main.duration) bar.style.transform = `scaleX(${main.currentTime / main.duration})`;
    });
    endingShim = tracks.ending ? shim : null;
    if (btn) btn.disabled = false;
  } else if (embed) {
    /* Spotify's iFrame API */
    let controller = null, started = false, pendingUntil = 0;
    play = () => {
      if (!controller) { pendingUntil = performance.now() + 4000; return; }
      if (!started) { controller.play(); started = true; } else controller.resume();
    };
    pause = () => controller && controller.pause();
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
        if (pendingUntil && performance.now() < pendingUntil) play();
      });
    };
    const load = () => {
      const s = document.createElement('script');
      s.src = 'https://open.spotify.com/embed/iframe-api/v1';
      s.async = true;
      document.head.appendChild(s);
    };
    if ('requestIdleCallback' in window) requestIdleCallback(load, { timeout: 2500 });
    else setTimeout(load, 1200);
  } else {
    return { reveal() {} };
  }

  const toggle = () => {
    if (playing) { pause(); chosenSilence = true; } else play();
  };
  btn && btn.addEventListener('click', (e) => { e.stopPropagation(); toggle(); });
  sound && sound.addEventListener('click', (e) => { e.stopPropagation(); toggle(); });

  // start at her first touch, tap, click or key
  if (config.music.startOnFirstTouch) {
    const events = ['touchend', 'pointerup', 'click', 'keydown'];
    const kick = (e) => {
      if (e.target.closest && e.target.closest('#sound, #player-btn')) return;
      events.forEach((t) => removeEventListener(t, kick, true));
      if (!chosenSilence && !playing) play();
    };
    events.forEach((t) => addEventListener(t, kick, { capture: true, passive: true }));
  }

  render();
  return {
    goTo: (k) => goTo(k),
    ending: endingShim,
    isOn: () => wanted && !chosenSilence,
    reveal() {
      if (!sound) return;
      sound.hidden = false;
      requestAnimationFrame(() => sound.classList.add('is-on'));
    },
  };
}

/* ------------------------------------------------------------------
   Loading screen: stays until the opening is ready, then lifts
   ------------------------------------------------------------------ */
const loaderStart = performance.now();
function hideLoader() {
  const el = $('#loader');
  if (!el || el.classList.contains('is-done')) return;
  const wait = Math.max(0, 900 - (performance.now() - loaderStart));
  setTimeout(() => {
    el.classList.add('is-done');
    document.documentElement.classList.remove('is-loading');
  }, wait);
}
window.__hideLoader = hideLoader;

/* ------------------------------------------------------------------
   The letter arrives sealed in an envelope; one tap opens it.
   Without JS, or with reduced motion, the letter is simply there.
   ------------------------------------------------------------------ */
function setupEnvelope() {
  const section = $('#letter');
  const stage = $('#envelope-stage');
  const env = $('#envelope');
  const paper = $('#letter-paper');
  if (!section || !stage || !env || !paper) return;
  let opened = false;
  try { opened = sessionStorage.getItem('letter-opened') === '1'; } catch { /* private mode */ }
  if (reduceMotion || opened) return;

  section.classList.add('is-sealed');
  stage.hidden = false;
  env.addEventListener('click', () => {
    if (env.classList.contains('is-opening')) return;
    env.classList.add('is-opening');
    try { sessionStorage.setItem('letter-opened', '1'); } catch { /* fine */ }
    setTimeout(() => section.classList.add('is-unsealing'), 1500);
    setTimeout(() => {
      stage.hidden = true;
      section.classList.remove('is-sealed', 'is-unsealing');
      paper.classList.add('is-arriving');
      const title = $('#letter-title');
      if (title) title.focus({ preventScroll: true });
      // bring the start of the letter into view, gently
      const top = section.getBoundingClientRect().top + scrollY - 24;
      if (Math.abs(scrollY - top) > 40) scrollTo({ top, behavior: 'smooth' });
    }, 2200);
  });
}

/* ------------------------------------------------------------------
   The end: "Always" fades, the ending of "Who Knows" comes in, and its
   last four lines appear as they are sung. Scrolling back up brings
   "Always" back.
   ------------------------------------------------------------------ */
function setupEnding(music) {
  const closing = $('#closing');
  const items = [...document.querySelectorAll('#closing .lyric')];
  if (!closing || !items.length) return;
  const times = (config.music.ending && config.music.ending.lines) || [];
  const ending = music.ending;
  const wait = $('#closing-wait');
  const showAll = () => items.forEach((el, i) => {
    if (wait) wait.classList.remove('is-on');
    if (el.classList.contains('is-in')) return;
    el.style.setProperty('--d', `${300 + i * 900}ms`);
    el.classList.add('is-in');
  });
  if (reduceMotion || !('IntersectionObserver' in window)) { showAll(); }
  let check = 0;
  new IntersectionObserver(([e]) => {
    if (e.isIntersecting && e.intersectionRatio >= 0.3) {
      music.goTo && music.goTo('ending');
      if (ending && music.isOn && music.isOn()) {
        // a quiet "wait for it…" until the first line is sung
        if (wait && !items[0].classList.contains('is-in')) wait.classList.add('is-on');
        // follow the singing; if the ending does not start, show the words anyway
        clearTimeout(check);
        check = setTimeout(() => { if (ending.paused || ending.currentTime < 0.3) showAll(); }, 4500);
      } else {
        showAll();
      }
    } else if (e.boundingClientRect.top > 0) {
      clearTimeout(check);
      music.goTo && music.goTo('main');
    }
  }, { threshold: [0, 0.3] }).observe(closing);
  if (ending) {
    ending.addEventListener('timeupdate', () => {
      if (ending.muted) return;
      const t = ending.currentTime;
      items.forEach((el, i) => {
        if (times[i] != null && t >= times[i] && !el.classList.contains('is-in')) {
          if (i === 0 && wait) wait.classList.remove('is-on');
          el.style.setProperty('--d', '0ms');
          el.classList.add('is-in');
        }
      });
    });
  }
}

/* ------------------------------------------------------------------
   The few seconds of film: plays quietly while it is on screen.
   With reduced motion it waits, with its controls, to be played.
   ------------------------------------------------------------------ */
function setupFilm() {
  const v = $('#film');
  if (!v || reduceMotion || !('IntersectionObserver' in window)) return;
  v.removeAttribute('controls');
  v.muted = true;
  new IntersectionObserver(([e]) => {
    if (e.isIntersecting) { const p = v.play(); if (p && p.catch) p.catch(() => { v.controls = true; }); }
    else v.pause();
  }, { threshold: 0.35 }).observe(v);
}

/* ------------------------------------------------------------------ */
const gated = applyGate();
splitWords();
setupEnvelope();
setupReveals();
if (gated || !$('#opening-scene')) {
  if (document.readyState === 'complete') hideLoader();
  else addEventListener('load', hideLoader, { once: true });
}
if (!gated) {
  const music = setupMusic();
  setupFurniture(() => music.reveal());
  setupEnding(music);
  setupFilm();
  setupPhotoParallax();
  setupOpeningDepth();
  setupKeepsake();
}
