/* ==================================================================
   The proposal display, rebuilt in Three.js from the reference photo.

   Two objects, side by side, leaning a little against a wall:
   - a felt letter board in a light oak frame:
       MAY / I / BE / YOUR / BOYFRIEND? / 12 DEC 25
   - an open black box holding a bouquet of red roses wrapped in
     black paper with a white tag, dried golden filler, a dark red
     ribbon, white shredded paper, warm fairy lights and a small
     brown teddy bear (a keychain bear, with a ring on its head).

   Everything is built in code, letters included.

   One scene and one canvas. The canvas is moved between "hosts":
   the opening (as a soft background) and the photograph frame.
   ================================================================== */
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

const BOARD_LINES = ['MAY', 'I', 'BE', 'YOUR', 'BOYFRIEND?', '12 DEC 25'];
const ROWS_Y = [0.135, 0.265, 0.405, 0.545, 0.68, 0.825]; // from the top of the felt

/* deterministic random, so the scene is the same on every visit */
let seed = 1212;
const rand = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
const rr = (a, b) => a + (b - a) * rand();

const SMALL = Math.min(window.innerWidth, window.innerHeight) < 700;

/* ------------------------------------------------------------------
   Canvas textures
   ------------------------------------------------------------------ */
function canvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return [c, c.getContext('2d')];
}
function tex(c, srgb = true, repeat = false) {
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 8;
  return t;
}

/* light oak, a little weathered: colour + a matching grain for bump/roughness */
function woodTextures() {
  const W = 2048, H = 256;
  const [c, g] = canvas(W, H);
  const [r, rg] = canvas(W, H);
  const base = g.createLinearGradient(0, 0, 0, H);
  base.addColorStop(0, '#9e8463'); base.addColorStop(0.5, '#a98f6d'); base.addColorStop(1, '#987e5e');
  g.fillStyle = base; g.fillRect(0, 0, W, H);
  rg.fillStyle = '#9a9a9a'; rg.fillRect(0, 0, W, H);

  for (let i = 0; i < 220; i++) {
    const y0 = rand() * H, amp = rr(1, 7), f = rr(0.002, 0.008), ph = rand() * 10;
    const dark = rand() < 0.55;
    g.strokeStyle = dark ? `rgba(78,58,40,${rr(0.2, 0.55)})` : `rgba(214,204,186,${rr(0.1, 0.32)})`;
    rg.strokeStyle = dark ? `rgba(40,40,40,${rr(0.2, 0.5)})` : `rgba(200,200,200,${rr(0.1, 0.3)})`;
    const lw = rr(0.5, 2.6);
    g.lineWidth = rg.lineWidth = lw;
    [g, rg].forEach((ctx) => {
      ctx.beginPath();
      for (let x = 0; x <= W; x += 10) {
        const y = y0 + Math.sin(x * f + ph) * amp + Math.sin(x * f * 3.1 + ph) * amp * 0.3;
        x === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
      }
      ctx.stroke();
    });
  }
  // pores
  for (let i = 0; i < 9000; i++) {
    const x = rand() * W, y = rand() * H;
    g.fillStyle = `rgba(70,52,36,${rr(0.08, 0.25)})`;
    g.fillRect(x, y, rr(2, 7), 1);
    rg.fillStyle = 'rgba(30,30,30,0.35)';
    rg.fillRect(x, y, rr(2, 7), 1);
  }
  // a couple of knots
  for (let i = 0; i < 4; i++) {
    const x = rand() * W, y = rand() * H;
    for (let k = 0; k < 6; k++) {
      g.strokeStyle = `rgba(90,66,44,${0.25 - k * 0.03})`;
      g.lineWidth = 1.5;
      g.beginPath(); g.ellipse(x, y, 10 + k * 9, 3 + k * 2.2, 0, 0, Math.PI * 2); g.stroke();
    }
  }
  return { map: tex(c, true, true), grain: tex(r, false, true) };
}

/* the felt: ribbed grooves and fibres; letters only drawn as a fallback */
function feltTextures(drawLetters) {
  const S = 2048;
  const [c, g] = canvas(S, S);
  const [b, bg] = canvas(S, S);
  const grooves = 36, step = S / grooves;

  g.fillStyle = '#4c4844'; g.fillRect(0, 0, S, S);
  bg.fillStyle = '#808080'; bg.fillRect(0, 0, S, S);

  for (let i = 0; i < grooves; i++) {
    const y = i * step;
    const grad = g.createLinearGradient(0, y, 0, y + step);
    grad.addColorStop(0, 'rgba(255,255,255,0.06)');
    grad.addColorStop(0.5, 'rgba(255,255,255,0.0)');
    grad.addColorStop(0.82, 'rgba(0,0,0,0.16)');
    grad.addColorStop(0.93, 'rgba(0,0,0,0.5)');
    grad.addColorStop(1, 'rgba(0,0,0,0.28)');
    g.fillStyle = grad; g.fillRect(0, y, S, step);

    const bgrad = bg.createLinearGradient(0, y, 0, y + step);
    bgrad.addColorStop(0, '#a0a0a0');
    bgrad.addColorStop(0.6, '#909090');
    bgrad.addColorStop(0.86, '#3a3a3a');
    bgrad.addColorStop(0.95, '#101010');
    bgrad.addColorStop(1, '#505050');
    bg.fillStyle = bgrad; bg.fillRect(0, y, S, step);
  }
  // felt fibres: short random hairs, mostly horizontal
  for (let i = 0; i < 70000; i++) {
    const x = rand() * S, y = rand() * S, l = rr(2, 7), a = rr(-0.6, 0.6);
    const v = rand() < 0.5 ? 20 : 230;
    g.strokeStyle = `rgba(${v},${v},${v},${rr(0.03, 0.09)})`;
    g.lineWidth = 1;
    g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke();
    if (i % 3 === 0) {
      bg.strokeStyle = `rgba(${v},${v},${v},0.12)`;
      bg.beginPath(); bg.moveTo(x, y); bg.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); bg.stroke();
    }
  }
  // the frame shades the felt a little at its edges
  const edge = (x0, y0, x1, y1) => {
    const lg = g.createLinearGradient(x0, y0, x1, y1);
    lg.addColorStop(0, 'rgba(0,0,0,0.45)'); lg.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = lg; g.fillRect(0, 0, S, S);
  };
  edge(0, 0, 0, 70); edge(0, S, 0, S - 50); edge(0, 0, 60, 0); edge(S, 0, S - 60, 0);

  if (drawLetters) {
    const capH = S * 0.075;
    const font = `bold ${Math.round(capH * 1.4)}px Helvetica, Arial, sans-serif`;
    const tracking = capH * 0.14;
    const row = (ctx, text, y, draw) => {
      ctx.font = font;
      const ws = [...text].map((ch) => (ch === ' ' ? capH * 0.55 : ctx.measureText(ch).width));
      let x = (S - ws.reduce((a, w) => a + w, 0) - tracking * (text.length - 1)) / 2;
      [...text].forEach((ch, i) => { if (ch !== ' ') draw(ctx, ch, x, y + capH / 2); x += ws[i] + tracking; });
    };
    BOARD_LINES.forEach((line, i) => {
      const y = ROWS_Y[i] * S;
      row(g, line, y, (ctx, ch, x, yy) => {
        ctx.fillStyle = 'rgba(0,0,0,0.45)'; ctx.filter = 'blur(4px)';
        ctx.fillText(ch, x + 5, yy + 8); ctx.filter = 'none';
      });
      row(g, line, y, (ctx, ch, x, yy) => { ctx.fillStyle = '#ebe5d9'; ctx.fillText(ch, x, yy); });
      row(bg, line, y, (ctx, ch, x, yy) => { ctx.fillStyle = '#fff'; ctx.fillText(ch, x, yy); });
    });
  }
  return { map: tex(c), bump: tex(b, false) };
}

/* paper/plaster grain for walls, box card and wrapping */
function grainTexture(size = 512, contrast = 1, streak = 0) {
  const [c, g] = canvas(size, size);
  const img = g.createImageData(size, size);
  for (let i = 0; i < img.data.length; i += 4) {
    const v = 128 + (rand() - 0.5) * 120 * contrast;
    img.data[i] = img.data[i + 1] = img.data[i + 2] = v; img.data[i + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  g.filter = 'blur(0.6px)'; g.drawImage(c, 0, 0); g.filter = 'none';
  for (let i = 0; i < streak; i++) {
    g.strokeStyle = `rgba(${rand() < 0.5 ? '30,30,30' : '230,230,230'},${rr(0.05, 0.2)})`;
    g.lineWidth = rr(1, 3);
    g.beginPath();
    const x = rand() * size, y = rand() * size, a = rand() * Math.PI;
    g.moveTo(x, y); g.lineTo(x + Math.cos(a) * rr(20, 120), y + Math.sin(a) * rr(20, 120)); g.stroke();
  }
  return tex(c, false, true);
}

/* fur strands for the bear's shells: dense dots of varying length */
function furStrandTexture() {
  const S = 256;
  const [c, g] = canvas(S, S);
  g.fillStyle = '#000'; g.fillRect(0, 0, S, S);
  for (let i = 0; i < 9000; i++) {
    const v = Math.floor(rr(40, 255));
    g.fillStyle = `rgb(${v},${v},${v})`;
    g.beginPath(); g.arc(rand() * S, rand() * S, rr(0.5, 1.3), 0, Math.PI * 2); g.fill();
  }
  return tex(c, false, true);
}

function glowTexture() {
  const [c, g] = canvas(128, 128);
  const r = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  r.addColorStop(0, 'rgba(255,244,220,1)');
  r.addColorStop(0.12, 'rgba(255,214,150,0.6)');
  r.addColorStop(0.4, 'rgba(255,180,100,0.12)');
  r.addColorStop(1, 'rgba(255,170,90,0)');
  g.fillStyle = r; g.fillRect(0, 0, 128, 128);
  return tex(c);
}

function softSpot(alpha = 0.55) {
  const [c, g] = canvas(256, 128);
  const r = g.createRadialGradient(128, 64, 0, 128, 64, 128);
  r.addColorStop(0, `rgba(38,26,16,${alpha})`);
  r.addColorStop(0.45, `rgba(38,26,16,${alpha * 0.4})`);
  r.addColorStop(1, 'rgba(38,26,16,0)');
  g.fillStyle = r; g.fillRect(0, 0, 256, 128);
  return tex(c);
}

/* push a material's vertices along their normals (for fur shells) */
function shellMaterial(base, offset, alphaTest, strands, color) {
  const m = new THREE.MeshStandardMaterial({
    color, roughness: 1, alphaMap: strands, alphaTest, side: THREE.FrontSide,
  });
  m.alphaMap.repeat.set(7, 7);
  m.onBeforeCompile = (s) => {
    s.uniforms.uOff = { value: offset };
    s.vertexShader = 'uniform float uOff;\n' + s.vertexShader.replace(
      '#include <begin_vertex>',
      'vec3 transformed = position + normal * uOff;',
    );
  };
  m.customProgramCacheKey = () => 'fur-shell';
  return m;
}

/* ------------------------------------------------------------------
   Letter-board letters: thin plastic strokes, drawn from simple
   centre lines (in cap-height units, x to the right, y up), like the
   light sans letters that come with these boards.
   ------------------------------------------------------------------ */
const arc = (cx, cy, rx, ry, a0, a1) => {
  const n = Math.max(4, Math.ceil(Math.abs(a1 - a0) / 12));
  const pts = [];
  for (let i = 0; i <= n; i++) {
    const a = THREE.MathUtils.degToRad(a0 + (a1 - a0) * (i / n));
    pts.push([cx + Math.cos(a) * rx, cy + Math.sin(a) * ry]);
  }
  return pts;
};
const GLYPHS = {
  M: { w: 0.8, s: [[[0, 0], [0, 1], [0.4, 0.2], [0.8, 1], [0.8, 0]]] },
  A: { w: 0.72, s: [[[0, 0], [0.36, 1], [0.72, 0]], [[0.13, 0.32], [0.59, 0.32]]] },
  Y: { w: 0.66, s: [[[0, 1], [0.33, 0.5]], [[0.66, 1], [0.33, 0.5], [0.33, 0]]] },
  // the Y in BOYFRIEND on the real board: arms as usual, but the stem
  // below the fork leans off to the left
  Yb: { w: 0.66, s: [[[0, 1], [0.35, 0.53]], [[0.66, 1], [0.35, 0.53], [0.1, 0]]] },
  I: { w: 0, s: [[[0, 0], [0, 1]]] },
  B: { w: 0.6, s: [
    [[0.33, 0], [0, 0], [0, 1], [0.31, 1]],
    [[0, 0.53], [0.34, 0.53]],
    arc(0.31, 0.765, 0.235, 0.235, 90, -90),
    arc(0.34, 0.265, 0.26, 0.265, 90, -90),
  ] },
  E: { w: 0.54, s: [[[0.54, 1], [0, 1], [0, 0], [0.54, 0]], [[0, 0.52], [0.48, 0.52]]] },
  O: { w: 0.84, s: [arc(0.42, 0.5, 0.42, 0.5, 0, 360)] },
  U: { w: 0.66, s: [[[0, 1], [0, 0.34]], arc(0.33, 0.34, 0.33, 0.34, 180, 360), [[0.66, 0.34], [0.66, 1]]] },
  R: { w: 0.6, s: [
    [[0, 0], [0, 1], [0.32, 1]], arc(0.32, 0.75, 0.25, 0.25, 90, -90),
    [[0.32, 0.5], [0, 0.5]], [[0.3, 0.5], [0.6, 0]],
  ] },
  F: { w: 0.5, s: [[[0.5, 1], [0, 1], [0, 0]], [[0, 0.53], [0.44, 0.53]]] },
  N: { w: 0.66, s: [[[0, 0], [0, 1], [0.66, 0], [0.66, 1]]] },
  D: { w: 0.68, s: [[[0.3, 1], [0, 1], [0, 0], [0.3, 0]], arc(0.3, 0.5, 0.38, 0.5, 90, -90)] },
  '?': { w: 0.52, s: [
    [...arc(0.26, 0.74, 0.26, 0.26, 160, -55), [0.25, 0.4], [0.25, 0.27]],
    [[0.25, 0.02], [0.25, 0.04]],
  ] },
  1: { w: 0.3, s: [[[0, 0.78], [0.3, 1], [0.3, 0]]] },
  2: { w: 0.58, s: [[...arc(0.29, 0.72, 0.28, 0.28, 165, -38), [0, 0], [0.58, 0]]] },
  C: { w: 0.7, s: [arc(0.41, 0.5, 0.41, 0.5, 42, 318)] },
  5: { w: 0.58, s: [
    [[0.54, 1], [0.08, 1], [0.04, 0.56]],
    arc(0.29, 0.33, 0.29, 0.33, 128, -148),
  ] },
};

/* one round-ended bar from a to b, extruded into a thin plastic piece */
function strokeBar(a, b, half, depth) {
  const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const s = new THREE.Shape();
  s.moveTo(0, -half);
  s.lineTo(len, -half);
  s.absarc(len, 0, half, -Math.PI / 2, Math.PI / 2, false);
  s.lineTo(0, half);
  s.absarc(0, 0, half, Math.PI / 2, Math.PI * 1.5, false);
  const g = new THREE.ExtrudeGeometry(s, {
    depth, curveSegments: 4, bevelEnabled: true,
    bevelThickness: depth * 0.25, bevelSize: half * 0.3, bevelSegments: 1,
  });
  g.rotateZ(Math.atan2(b[1] - a[1], b[0] - a[0]));
  g.translate(a[0], a[1], 0);
  return g;
}

/* a glyph's pieces, sized to the cap height; origin at its bottom-left */
function glyphGeometry(ch, capH, weight, depth) {
  const gl = GLYPHS[ch];
  if (!gl) return null;
  const half = (weight * capH) / 2 / 1.3; // the bevel adds the rest
  const parts = [];
  gl.s.forEach((line) => {
    for (let i = 0; i < line.length - 1; i++) {
      const a = [line[i][0] * capH, line[i][1] * capH];
      const b = [line[i + 1][0] * capH, line[i + 1][1] * capH];
      parts.push(strokeBar(a, b, half, depth));
    }
  });
  return { g: mergeGeometries(parts), w: gl.w * capH };
}

/* ------------------------------------------------------------------
   The board: an oak frame of four mitred pieces (the joints run
   diagonally into the corners), ribbed grey felt, white letters.
   ------------------------------------------------------------------ */
function framePiece(len, F, D, b) {
  // canonical piece: along x, outer edge on y = 0, inner edge on y = -F
  const k = 1 + Math.SQRT2;          // how far an acute corner moves in when inset
  const k2 = Math.SQRT2 - 1;         // and an obtuse one
  const s = new THREE.Shape();
  s.moveTo(-len / 2 + b * k, -b);
  s.lineTo(len / 2 - b * k, -b);
  s.lineTo(len / 2 - F + b * k2, -F + b);
  s.lineTo(-len / 2 + F - b * k2, -F + b);
  s.closePath();
  const g = new THREE.ExtrudeGeometry(s, {
    depth: D - 2 * b, curveSegments: 1, bevelEnabled: true,
    bevelThickness: b, bevelSize: b, bevelSegments: 2,
  });
  g.translate(0, 0, -D / 2 + b);
  return g;
}

function buildBoard() {
  const W = 3.0, H = 2.8, D = 0.22, F = 0.2;
  const group = new THREE.Group();

  const { map, grain } = woodTextures();
  const woodMat = (vertical, offset) => {
    const m = map.clone(), r = grain.clone();
    [m, r].forEach((t) => {
      t.needsUpdate = true;
      t.center.set(0.5, 0.5);
      t.rotation = vertical ? Math.PI / 2 : 0;
      t.repeat.set(vertical ? 0.22 : 1, vertical ? 1 : 0.22);
      t.offset.set(0, offset * 0.37); // no seam in the middle of a piece
    });
    return new THREE.MeshStandardMaterial({
      map: m, roughnessMap: r, roughness: 0.78, bumpMap: r, bumpScale: 0.9,
    });
  };

  // four mitred pieces; the grain follows each piece
  const pieces = [
    { len: W, rot: 0, x: 0, y: H / 2, vertical: false, off: 0.0 },
    { len: W, rot: Math.PI, x: 0, y: -H / 2, vertical: false, off: 0.41 },
    { len: H, rot: Math.PI / 2, x: -W / 2, y: 0, vertical: true, off: 0.17 },
    { len: H, rot: -Math.PI / 2, x: W / 2, y: 0, vertical: true, off: 0.63 },
  ];
  pieces.forEach((pc) => {
    const g = framePiece(pc.len, F, D, 0.012);
    g.rotateZ(pc.rot);
    g.translate(pc.x, pc.y, 0);
    g.computeBoundingBox();
    const bb = g.boundingBox, p = g.attributes.position, uv = g.attributes.uv;
    for (let i = 0; i < p.count; i++) {
      uv.setXY(i, (p.getX(i) - bb.min.x) / (bb.max.x - bb.min.x), (p.getY(i) - bb.min.y) / (bb.max.y - bb.min.y));
    }
    uv.needsUpdate = true;
    const m = new THREE.Mesh(g, woodMat(pc.vertical, pc.off));
    m.castShadow = true; m.receiveShadow = true;
    group.add(m);
  });

  const fw = W - 2 * F, fh = H - 2 * F;
  const { map: feltMap, bump } = feltTextures(false);
  const felt = new THREE.Mesh(
    new THREE.PlaneGeometry(fw, fh),
    new THREE.MeshStandardMaterial({ map: feltMap, bumpMap: bump, bumpScale: 3, roughness: 0.97 }),
  );
  const feltZ = D / 2 - 0.06;
  felt.position.z = feltZ;
  felt.receiveShadow = true;
  group.add(felt);

  // the letters: thin white plastic, set by hand (a little uneven)
  const capH = fh * 0.068;
  const tracking = capH * 0.42;
  const letterMat = new THREE.MeshPhysicalMaterial({
    color: 0xf0ebe0, roughness: 0.42, clearcoat: 0.25, clearcoatRoughness: 0.5, sheen: 0.2,
  });
  const parts = [];
  BOARD_LINES.forEach((line, i) => {
    const glyphs = [...line].map((ch, j) => {
      if (ch === ' ') return { w: capH * 0.5 };
      const variant = line === 'BOYFRIEND?' && j === 2 ? 'Yb' : ch;
      return glyphGeometry(variant, capH, 0.135, 0.016);
    });
    const total = glyphs.reduce((a, gl) => a + gl.w, 0) + tracking * (glyphs.length - 1);
    let x = -total / 2;
    const yc = fh / 2 - ROWS_Y[i] * fh;
    glyphs.forEach((gl, j) => {
      if (gl.g) {
        const tilt = rr(-0.025, 0.025);
        gl.g.translate(-gl.w / 2, -capH / 2, 0);
        gl.g.rotateZ(tilt);
        gl.g.translate(x + gl.w / 2 + rr(-0.004, 0.004), yc + rr(-0.003, 0.003), feltZ + 0.004);
        parts.push(gl.g);
      }
      x += gl.w + tracking;
    });
  });
  const letters = new THREE.Mesh(mergeGeometries(parts), letterMat);
  letters.castShadow = true; letters.receiveShadow = true;
  group.add(letters);

  // the back: plain hardboard, set into the frame a little (not flush with
  // the frame's own back, which made the two surfaces flicker)
  const back = new THREE.Mesh(new THREE.BoxGeometry(W - 2 * F + 0.06, H - 2 * F + 0.06, 0.03),
    new THREE.MeshStandardMaterial({ color: 0x5b4c3c, roughness: 0.92 }));
  back.position.z = -D / 2 + 0.012 + 0.015;
  back.castShadow = true;
  group.add(back);

  // a fold-out stand at the back, only shown when the board stands on its own
  const leg = new THREE.Mesh(new RoundedBoxGeometry(0.42, 1, 0.035, 2, 0.01), back.material);
  leg.castShadow = true;
  leg.visible = false;
  group.add(leg);

  group.userData.size = { W, H, D };
  group.userData.leg = leg;
  return group;
}

/* ------------------------------------------------------------------
   Roses: each petal is a slice of a bowl (a sphere patch), naturally
   cupped and round-edged. Inner petals curl in; outer ones open out.
   ------------------------------------------------------------------ */
function petalGeometry(r, t0, tl, phi0, phiLen, wobble) {
  const g = new THREE.SphereGeometry(r, 20, 14, phi0, phiLen, t0, tl);
  const p = g.attributes.position;
  const uv = g.attributes.uv;
  const colors = [];
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const a = Math.atan2(z, x);
    const u = uv.getX(i), v = uv.getY(i);
    // the rim of a petal rolls outward a little
    const rim = Math.pow(Math.max(0, v - 0.75) / 0.25, 2);
    const k = 1 + Math.sin(a * 5 + wobble) * 0.035 + Math.sin(y * 11 + wobble) * 0.02 + rim * 0.08;
    // petal edges thin and lift
    const edge = Math.sin(u * Math.PI);
    p.setXYZ(i, x * k, y * 1.15 + rim * r * 0.06 * edge, z * k);
    const depth = THREE.MathUtils.clamp((y / r + 1) / 1.6, 0, 1);
    const d = 0.72 + 0.26 * depth + rim * 0.06;
    colors.push(d, d * 0.9, d * 0.92);
  }
  g.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  g.computeVertexNormals();
  return g;
}

function roseGeometry(size) {
  const PI = Math.PI;
  const layers = [
    { n: 2, r: 0.14, t0: 0.24, span: 3.0 },
    { n: 3, r: 0.21, t0: 0.3,  span: 2.6 },
    { n: 4, r: 0.29, t0: 0.37, span: 2.2 },
    { n: 5, r: 0.37, t0: 0.44, span: 1.95 },
    { n: 5, r: 0.45, t0: 0.51, span: 1.8 },
    { n: 6, r: 0.52, t0: 0.58, span: 1.6 },
  ];
  const parts = [];
  let a0 = rand() * PI;
  layers.forEach((L) => {
    for (let i = 0; i < L.n; i++) {
      const phi0 = a0 + (i / L.n) * PI * 2 + rr(-0.12, 0.12);
      const t0 = (L.t0 + rr(-0.03, 0.03)) * PI;
      parts.push(petalGeometry(L.r * size, t0, PI * 0.93 - t0, phi0, L.span, rand() * 6));
    }
    a0 += PI / L.n;
  });
  return mergeGeometries(parts);
}

/* ------------------------------------------------------------------
   Teddy bear (small keychain bear) with layered fur
   ------------------------------------------------------------------ */
function buildBear(strands) {
  const bear = new THREE.Group();
  const furColor = new THREE.Color(0x8a5c34);
  const lightColor = new THREE.Color(0xb88658);
  const base = (color) => new THREE.MeshPhysicalMaterial({
    color, roughness: 1, sheen: 1, sheenRoughness: 0.6, sheenColor: new THREE.Color(0xd8a56c),
  });
  const furMat = base(furColor.clone().multiplyScalar(0.85));
  const lightMat = base(lightColor.clone().multiplyScalar(0.88));
  const eyeMat = new THREE.MeshPhysicalMaterial({ color: 0x0a0706, roughness: 0.08, clearcoat: 1 });
  const noseMat = new THREE.MeshPhysicalMaterial({ color: 0x24150e, roughness: 0.35, clearcoat: 0.6 });
  const threadMat = new THREE.MeshStandardMaterial({ color: 0x2a1a12, roughness: 0.8 });
  const bowMat = new THREE.MeshStandardMaterial({ color: 0x4a2a1c, roughness: 0.55, side: THREE.DoubleSide });
  const metal = new THREE.MeshStandardMaterial({ color: 0xd7d2ca, metalness: 1, roughness: 0.22 });

  const SHELLS = SMALL ? 9 : 14, LEN = 0.035;
  const shellMats = (color) => Array.from({ length: SHELLS }, (_, i) => {
    const t = (i + 1) / SHELLS;
    const c = color.clone().multiplyScalar(0.86 + 0.22 * t);
    return shellMaterial(null, LEN * t, 0.18 + 0.72 * t, strands, c);
  });
  const furShells = shellMats(furColor), lightShells = shellMats(lightColor);

  const add = (geo, mat, x, y, z, sx = 1, sy = 1, sz = 1, shells = null) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z); m.scale.set(sx, sy, sz);
    m.castShadow = true; m.receiveShadow = true;
    bear.add(m);
    if (shells) shells.forEach((sm) => { const s = new THREE.Mesh(geo, sm); m.add(s); });
    return m;
  };
  const sph = (r) => new THREE.SphereGeometry(r, 36, 26);

  add(sph(0.3), furMat, 0, 0.02, 0, 1, 1.12, 0.85, furShells);               // body
  add(sph(0.12), lightMat, 0, 0.0, 0.2, 1.2, 1.25, 0.5, lightShells);        // tummy
  add(sph(0.27), furMat, 0, 0.5, 0.04, 1.08, 0.98, 0.95, furShells);         // head
  add(sph(0.11), lightMat, 0, 0.44, 0.27, 1.25, 0.9, 0.85, lightShells);     // muzzle
  add(sph(0.034), noseMat, 0, 0.475, 0.385, 1.35, 0.85, 0.8);                // nose
  add(sph(0.03), eyeMat, -0.105, 0.565, 0.262);                              // eyes
  add(sph(0.03), eyeMat, 0.105, 0.565, 0.262);
  // stitched mouth
  const mouth = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.045, 0.41, 0.37), new THREE.Vector3(0, 0.43, 0.385), new THREE.Vector3(0.045, 0.41, 0.37),
  ]);
  bear.add(new THREE.Mesh(new THREE.TubeGeometry(mouth, 12, 0.005, 5), threadMat));
  bear.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.LineCurve3(
    new THREE.Vector3(0, 0.455, 0.39), new THREE.Vector3(0, 0.43, 0.388)), 2, 0.005, 5), threadMat));

  [-1, 1].forEach((s) => {
    add(sph(0.09), furMat, s * 0.22, 0.73, 0.0, 1, 1, 0.55, furShells);       // ears
    add(sph(0.05), lightMat, s * 0.22, 0.72, 0.04, 1, 1, 0.3);
    const arm = add(new THREE.CapsuleGeometry(0.075, 0.2, 8, 18), furMat, s * 0.28, 0.08, 0.1, 1, 1, 1, furShells);
    arm.rotation.z = s * 0.55; arm.rotation.x = -0.4;
    const leg = add(new THREE.CapsuleGeometry(0.09, 0.14, 8, 18), furMat, s * 0.15, -0.28, 0.17, 1, 1, 1, furShells);
    leg.rotation.x = Math.PI / 2 - 0.2;
    add(sph(0.06), lightMat, s * 0.15, -0.3, 0.31, 1, 1, 0.35);              // foot pads
  });

  // ribbon bow at the neck
  const knot = add(sph(0.04), bowMat, 0, 0.27, 0.26, 1, 0.9, 0.7);
  [-1, 1].forEach((s) => {
    const loop = new THREE.Mesh(new THREE.TorusGeometry(0.055, 0.02, 8, 20), bowMat);
    loop.scale.set(1.3, 0.75, 0.45);
    loop.position.set(s * 0.075, 0.27, 0.25);
    loop.rotation.z = s * 0.25;
    loop.castShadow = true;
    bear.add(loop);
  });
  knot.renderOrder = 1;

  // keyring and a little chain on top of the head
  const ring = add(new THREE.TorusGeometry(0.07, 0.011, 12, 36), metal, 0, 0.93, 0.02);
  ring.rotation.y = Math.PI / 2;
  [0.8, 0.84].forEach((y, i) => {
    const l = add(new THREE.TorusGeometry(0.022, 0.006, 8, 16), metal, 0, y, 0.02);
    l.rotation.y = i % 2 ? Math.PI / 2 : 0;
    l.scale.y = 1.4;
  });
  return bear;
}

/* ------------------------------------------------------------------
   The open box and everything in it  (≈ 20 × 33 cm)
   ------------------------------------------------------------------ */
function buildBox(glowTex) {
  const W = 2.0, H = 3.3, D = 0.8, T = 0.05;
  const box = new THREE.Group();
  const card = grainTexture(512, 0.9, 30);
  card.repeat.set(2, 3);
  const black = new THREE.MeshStandardMaterial({
    color: 0x151515, roughness: 0.86, roughnessMap: card, bumpMap: card, bumpScale: 0.4, envMapIntensity: 0.4,
  });

  const wall = (w, h, d, x, y, z, mat = black) => {
    const m = new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 2, 0.012), mat);
    m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true;
    box.add(m); return m;
  };
  // the inside of the tray: darkest in the corners (baked occlusion)
  const [ac, ag] = canvas(256, 384);
  ag.fillStyle = '#1b1b1d'; ag.fillRect(0, 0, 256, 384);
  const vg = ag.createRadialGradient(128, 192, 60, 128, 192, 240);
  vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,0.75)');
  ag.fillStyle = vg; ag.fillRect(0, 0, 256, 384);
  const innerMat = new THREE.MeshStandardMaterial({ map: tex(ac), roughness: 0.95, envMapIntensity: 0.25 });

  wall(W, H, T, 0, 0, -D / 2 + T / 2, innerMat);      // back (the base of the tray)
  wall(W, H, 0.01, 0, 0, -D / 2 - 0.004);             // its plain black outside
  wall(W, T, D, 0, H / 2 - T / 2, 0);                 // top
  wall(W, T, D, 0, -H / 2 + T / 2, 0);                // bottom
  wall(T, H, D, -W / 2 + T / 2, 0, 0);                // left
  wall(T, H, D, W / 2 - T / 2, 0, 0);                 // right
  // the thin inner lip of the tray
  const lip = 0.035, ld = 0.04;
  wall(W - 2 * T, lip, ld, 0, H / 2 - T - lip / 2, D / 2 - ld / 2);
  wall(W - 2 * T, lip, ld, 0, -H / 2 + T + lip / 2, D / 2 - ld / 2);
  wall(lip, H - 2 * T, ld, -W / 2 + T + lip / 2, 0, D / 2 - ld / 2);
  wall(lip, H - 2 * T, ld, W / 2 - T - lip / 2, 0, D / 2 - ld / 2);

  const zb = -D / 2 + T;
  const content = new THREE.Group();
  box.add(content);

  /* white shredded paper: thin crinkled strips */
  const strip = new THREE.PlaneGeometry(0.24, 0.022, 10, 1);
  const sp = strip.attributes.position;
  for (let i = 0; i < sp.count; i++) {
    const x = sp.getX(i);
    sp.setZ(i, Math.sin(x * 38) * 0.012 + Math.sin(x * 13) * 0.02);
    sp.setY(i, sp.getY(i) + Math.sin(x * 9) * 0.01);
  }
  strip.computeVertexNormals();
  const shredMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.8, side: THREE.DoubleSide });
  const N = SMALL ? 320 : 460;
  const shreds = new THREE.InstancedMesh(strip, shredMat, N);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
  const col = new THREE.Color();
  for (let i = 0; i < N; i++) {
    const x = rr(-0.9, 0.9);
    const y = -H / 2 + T + Math.pow(rand(), 1.7) * rr(0.15, 0.8) + (x < 0 ? 0.05 : 0);
    e.set(rr(-1.2, 1.2), rand() * 6.28, rand() * 6.28);
    q.setFromEuler(e);
    m4.compose(new THREE.Vector3(x, y, zb + rr(0.13, 0.55)), q, new THREE.Vector3(rr(0.6, 1.3), 1, 1));
    shreds.setMatrixAt(i, m4);
    col.setHSL(0.1, 0.25, rr(0.84, 0.95));
    shreds.setColorAt(i, col);
  }
  shreds.castShadow = true; shreds.receiveShadow = true;
  content.add(shreds);

  /* navy tissue behind the flowers */
  const tissueMat = new THREE.MeshStandardMaterial({
    color: 0x1c2133, roughness: 0.5, metalness: 0.2, side: THREE.DoubleSide,
    bumpMap: grainTexture(256, 1.4, 60), bumpScale: 1.2,
  });
  for (let i = 0; i < 4; i++) {
    const g = new THREE.PlaneGeometry(0.95, 0.95, 14, 14);
    const p = g.attributes.position;
    for (let j = 0; j < p.count; j++) {
      p.setZ(j, Math.sin(p.getX(j) * 11 + i) * 0.04 + Math.cos(p.getY(j) * 9 + i * 2) * 0.035 + rr(-0.01, 0.01));
    }
    g.computeVertexNormals();
    const t = new THREE.Mesh(g, tissueMat);
    t.position.set(rr(-0.45, 0.5), rr(0.5, 1.2), zb + 0.07 + i * 0.02);
    t.rotation.z = rr(-0.7, 0.7);
    t.receiveShadow = true;
    content.add(t);
  }

  /* bouquet: black paper wrap (a folded, crinkled cone) */
  const bouquet = new THREE.Group();
  const wrapPts = [];
  for (let i = 0; i <= 20; i++) {
    const t = i / 20;
    wrapPts.push(new THREE.Vector2(0.06 + Math.pow(t, 1.35) * 0.6, t * 1.75));
  }
  const wrapGeo = new THREE.LatheGeometry(wrapPts, 72, Math.PI * 0.05, Math.PI * 1.9);
  const wp = wrapGeo.attributes.position;
  for (let i = 0; i < wp.count; i++) {
    const x = wp.getX(i), z = wp.getZ(i), y = wp.getY(i);
    const a = Math.atan2(z, x);
    const k = 1 + (Math.sin(a * 7) * 0.05 + Math.sin(a * 17 + y * 3) * 0.012) * (y / 1.75);
    wp.setX(i, x * k); wp.setZ(i, z * k);
    // the top edge is cut unevenly
    let ny = y > 1.6 ? y + Math.sin(a * 4) * 0.06 : y;
    // the paper opens toward the front, so the roses sit in front of it
    const front = Math.max(0, z / Math.max(0.001, Math.hypot(x, z)));
    ny *= 1 - 0.42 * Math.pow(front, 1.5) * Math.min(1, y / 0.9);
    wp.setY(i, ny);
  }
  wrapGeo.computeVertexNormals();
  const crinkle = grainTexture(512, 1.2, 140);
  crinkle.repeat.set(2, 2);
  const wrapMat = new THREE.MeshPhysicalMaterial({
    color: 0x0d0d0f, roughness: 0.38, roughnessMap: crinkle, bumpMap: crinkle, bumpScale: 1.5,
    clearcoat: 0.5, clearcoatRoughness: 0.45, side: THREE.DoubleSide,
  });
  const wrap = new THREE.Mesh(wrapGeo, wrapMat);
  wrap.castShadow = true; wrap.receiveShadow = true;
  wrap.scale.z = 0.55;
  bouquet.add(wrap);

  // the roses, each a slightly different red
  const roseSpots = [
    [-0.2, 1.84, 0.14, 0.72], [0.28, 1.9, 0.1, 0.76], [0.04, 2.22, 0.07, 0.68],
    [-0.42, 1.55, 0.2, 0.62], [0.36, 1.5, 0.22, 0.6],
  ];
  roseSpots.forEach(([x, y, z, s], i) => {
    const roseMat = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color().setHSL(0.99 + rr(-0.01, 0.01), 0.85, 0.255 + rr(-0.025, 0.025)),
      roughness: 0.5, sheen: 0.6, sheenColor: new THREE.Color(0xff5a4e), sheenRoughness: 0.45,
      emissive: 0x2a0306, emissiveIntensity: 0.6, // a little light through the petals
      vertexColors: true, side: THREE.DoubleSide,
    });
    const r = new THREE.Mesh(roseGeometry(s), roseMat);
    r.position.set(x, y, z);
    r.rotation.set(1.05 + rr(-0.15, 0.15), rr(-3, 3), rr(-0.3, 0.3));
    r.castShadow = true;
    r.userData.i = i;
    bouquet.add(r);
  });

  // dried golden filler (gypsophila-like sprigs)
  const sprigMat = new THREE.MeshStandardMaterial({ color: 0xb48f58, roughness: 0.75 });
  const budGeo = new THREE.IcosahedronGeometry(0.018, 0);
  const MAXB = 520;
  const buds = new THREE.InstancedMesh(budGeo, sprigMat, MAXB);
  let bi = 0;
  const stemMat = new THREE.MeshStandardMaterial({ color: 0x8a6a40, roughness: 0.8 });
  const stems = [];
  const sprigBases = [[0.5, 1.75], [0.45, 2.05], [0.3, 2.3], [-0.3, 2.05], [0.55, 1.5]];
  sprigBases.forEach(([sx, sy]) => {
    for (let k = 0; k < 6; k++) {
      const pts = [];
      let x = sx, y = sy, z = rr(0.0, 0.25);
      const dx = rr(-0.08, 0.06), dy = rr(0.05, 0.12);
      for (let s = 0; s < 6; s++) {
        pts.push(new THREE.Vector3(x, y, z));
        x += dx + rr(-0.04, 0.04); y += dy + rr(-0.03, 0.03); z += rr(-0.02, 0.03);
        for (let b = 0; b < 2 && bi < MAXB; b++) {
          const sc = rr(0.7, 1.4);
          m4.compose(new THREE.Vector3(x + rr(-0.04, 0.04), y + rr(-0.04, 0.04), z + rr(-0.02, 0.02)),
            q.setFromEuler(e.set(rand() * 3, rand() * 3, 0)), new THREE.Vector3(sc, sc, sc));
          buds.setMatrixAt(bi++, m4);
        }
      }
      stems.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 12, 0.005, 4));
    }
  });
  const stemMesh = new THREE.Mesh(mergeGeometries(stems), stemMat);
  stemMesh.castShadow = true;
  bouquet.add(stemMesh);
  buds.count = bi;
  buds.castShadow = true;
  bouquet.add(buds);

  // white tag with a silver edge (blank: its writing is not legible in the photo)
  const tagShape = new THREE.Shape();
  const tw = 0.5, th = 0.27, tr = 0.04;
  tagShape.moveTo(-tw / 2 + tr, -th / 2);
  tagShape.lineTo(tw / 2 - tr, -th / 2); tagShape.quadraticCurveTo(tw / 2, -th / 2, tw / 2, -th / 2 + tr);
  tagShape.lineTo(tw / 2, th / 2 - tr); tagShape.quadraticCurveTo(tw / 2, th / 2, tw / 2 - tr, th / 2);
  tagShape.lineTo(-tw / 2 + tr, th / 2); tagShape.quadraticCurveTo(-tw / 2, th / 2, -tw / 2, th / 2 - tr);
  tagShape.lineTo(-tw / 2, -th / 2 + tr); tagShape.quadraticCurveTo(-tw / 2, -th / 2, -tw / 2 + tr, -th / 2);
  const tagGeo = new THREE.ExtrudeGeometry(tagShape, { depth: 0.006, bevelEnabled: false });
  const tag = new THREE.Mesh(tagGeo, new THREE.MeshStandardMaterial({ color: 0xf3f0ea, roughness: 0.55 }));
  const tagBorder = new THREE.Mesh(tagGeo,
    new THREE.MeshStandardMaterial({ color: 0xb9b6b0, metalness: 0.9, roughness: 0.28 }));
  tagBorder.scale.set(1.07, 1.12, 1);
  tag.position.set(0.12, 0.95, 0.425); tagBorder.position.set(0.12, 0.95, 0.418);
  tag.rotation.z = tagBorder.rotation.z = 0.06;
  tag.castShadow = true; tagBorder.castShadow = true;
  bouquet.add(tagBorder, tag);

  // dark red satin ribbon: a flat bow and two tails
  const satin = new THREE.MeshPhysicalMaterial({
    color: 0x6a1220, roughness: 0.32, sheen: 1, sheenColor: new THREE.Color(0xc0485a), sheenRoughness: 0.3,
    side: THREE.DoubleSide,
  });
  const ribbon = (points, width) => {
    // a flat band that follows a curve
    const curve = new THREE.CatmullRomCurve3(points);
    const seg = 40, pos = [], idx = [];
    const up = new THREE.Vector3(0, 0, 1);
    for (let i = 0; i <= seg; i++) {
      const t = i / seg, p = curve.getPoint(t), tg = curve.getTangent(t);
      const side = new THREE.Vector3().crossVectors(tg, up).normalize()
        .applyAxisAngle(tg, Math.sin(t * 6) * 0.5).multiplyScalar(width / 2);
      pos.push(p.x - side.x, p.y - side.y, p.z - side.z, p.x + side.x, p.y + side.y, p.z + side.z);
      if (i < seg) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setIndex(idx); g.computeVertexNormals();
    const m = new THREE.Mesh(g, satin);
    m.castShadow = true;
    return m;
  };
  const bow = new THREE.Group();
  [-1, 1].forEach((s) => {
    bow.add(ribbon([
      new THREE.Vector3(0, 0, 0.02), new THREE.Vector3(s * 0.12, 0.09, 0.05), new THREE.Vector3(s * 0.26, 0.04, 0.03),
      new THREE.Vector3(s * 0.22, -0.07, 0.01), new THREE.Vector3(s * 0.08, -0.04, 0.03), new THREE.Vector3(0, 0, 0.02),
    ], 0.07));
    bow.add(ribbon([
      new THREE.Vector3(0, 0, 0.02), new THREE.Vector3(s * 0.06 + 0.08, -0.22, 0.04),
      new THREE.Vector3(s * 0.04 + 0.22, -0.5, 0.0), new THREE.Vector3(s * 0.1 + 0.3, -0.8, -0.02),
    ], 0.06));
  });
  const knot = new THREE.Mesh(new THREE.SphereGeometry(0.04, 16, 12), satin);
  knot.scale.set(1, 0.8, 0.6); knot.position.z = 0.03;
  bow.add(knot);
  bow.position.set(0.05, 0.38, 0.3);
  bouquet.add(bow);

  bouquet.position.set(0.2, -1.4, zb + 0.32);
  bouquet.rotation.z = 0.16;
  content.add(bouquet);

  /* the teddy bear, bottom left, sitting in the shredded paper */
  const bear = buildBear(furStrandTexture());
  bear.scale.setScalar(1.05);
  bear.position.set(-0.48, -1.12, zb + 0.32);
  bear.rotation.set(0.05, 0.15, 0.08);
  content.add(bear);

  /* warm fairy lights on a thin copper wire */
  const wirePts = [
    [-0.8, -1.3], [-0.2, -0.95], [0.6, -1.25], [0.75, -0.4], [0.2, 0.1],
    [-0.6, 0.35], [-0.7, 1.0], [-0.1, 1.45], [0.7, 1.2],
  ].map(([x, y], i) => new THREE.Vector3(x, y, zb + 0.18 + (i % 3) * 0.12));
  const wireCurve = new THREE.CatmullRomCurve3(wirePts);
  content.add(new THREE.Mesh(new THREE.TubeGeometry(wireCurve, 160, 0.005, 4),
    new THREE.MeshStandardMaterial({ color: 0xa8774f, metalness: 0.85, roughness: 0.35 })));

  const bulbs = [];
  const bulbGeo = new THREE.SphereGeometry(0.016, 10, 8);
  for (let i = 0; i < 18; i++) {
    const p = wireCurve.getPointAt((i + 0.5) / 18);
    const b = new THREE.Mesh(bulbGeo, new THREE.MeshBasicMaterial({ color: 0xfff3dc }));
    b.position.copy(p);
    const s = new THREE.Sprite(new THREE.SpriteMaterial({
      map: glowTex, color: 0xffd7a0, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    }));
    s.position.copy(p);
    s.scale.setScalar(0.32);
    content.add(b, s);
    bulbs.push({ sprite: s, phase: rand() * Math.PI * 2, speed: rr(0.5, 1.2) });
  }
  const glowA = new THREE.PointLight(0xffc887, 1.3, 2.4, 1.6);
  glowA.position.set(-0.2, -0.6, zb + 0.5);
  const glowB = new THREE.PointLight(0xffc887, 0.9, 2.2, 1.6);
  glowB.position.set(0.1, 1.0, zb + 0.5);
  content.add(glowA, glowB);

  box.userData.size = { W, H, D };
  box.userData.bulbs = bulbs;
  box.userData.glows = [glowA, glowB];
  return box;
}

/* ------------------------------------------------------------------
   The photobooth polaroid (only in the opening): the real, graded
   photograph in a white frame with its handwritten date
   ------------------------------------------------------------------ */
async function buildPolaroid() {
  const img = new Image();
  img.src = 'assets/photos/photobooth-700.jpg';
  await img.decode();
  try { await document.fonts.load('90px Caveat'); } catch { /* fall back */ }

  // one canvas for the face: paper, photograph, caption
  const CW = 820, CH = 1340, M = 55, PW = CW - 2 * M, PH = Math.round(PW * 1.5);
  const [c, g] = canvas(CW, CH);
  const [r, rg] = canvas(CW, CH);
  g.fillStyle = '#fbfaf6'; g.fillRect(0, 0, CW, CH);
  for (let i = 0; i < 9000; i++) {
    g.fillStyle = `rgba(120,110,95,${rr(0.015, 0.05)})`;
    g.fillRect(rand() * CW, rand() * CH, 1, 1);
  }
  g.drawImage(img, M, M, PW, PH);
  // a faint inner shadow where the print meets the frame
  g.strokeStyle = 'rgba(0,0,0,0.12)'; g.lineWidth = 3; g.strokeRect(M, M, PW, PH);
  g.fillStyle = '#4a453f';
  g.font = '92px Caveat, "Segoe Print", cursive';
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText('12 · 12 · 2025', CW / 2, M + PH + (CH - M - PH) / 2);
  // matte paper frame, glossy print
  rg.fillStyle = '#d0d0d0'; rg.fillRect(0, 0, CW, CH);
  rg.fillStyle = '#5a5a5a'; rg.fillRect(M, M, PW, PH);

  const W = 0.9, H = W * CH / CW;
  // a very slight curl, like a real print
  const bent = () => {
    const geo = new THREE.PlaneGeometry(W, H, 18, 4);
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i) / (W / 2), y = pos.getY(i) / (H / 2);
      pos.setZ(i, 0.025 * x * x + 0.01 * y * y);
    }
    geo.computeVertexNormals();
    return geo;
  };
  const group = new THREE.Group();
  const face = new THREE.Mesh(bent(), new THREE.MeshStandardMaterial({
    map: tex(c), roughnessMap: tex(r, false), roughness: 1, envMapIntensity: 0.8,
  }));
  face.castShadow = true; face.receiveShadow = true;
  const back = new THREE.Mesh(bent(), new THREE.MeshStandardMaterial({ color: 0xf1eee8, roughness: 0.9 }));
  back.rotation.y = Math.PI;
  back.position.z = -0.004;
  back.castShadow = true;
  group.add(face, back);
  group.userData.size = { W, H };
  return group;
}

/* ------------------------------------------------------------------
   The world: built once
   ------------------------------------------------------------------ */
async function buildWorld(renderer) {
  seed = 1212;
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0xe7dfd2);

  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.45;

  /* the room: a plaster wall and a floor, in the page's own warm tones */
  const WALL_Z = -0.9;
  const plaster = grainTexture(512, 0.5, 0);
  plaster.repeat.set(10, 5);
  const room = [];
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(60, 30),
    new THREE.MeshStandardMaterial({ color: 0xd8cdbc, roughness: 0.8, bumpMap: plaster, bumpScale: 0.3, transparent: true }));
  room.push(floor.material);
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  scene.add(floor);
  const wall = new THREE.Mesh(new THREE.PlaneGeometry(60, 30),
    new THREE.MeshStandardMaterial({ color: 0xe8e0d3, roughness: 0.95, bumpMap: plaster, bumpScale: 0.5, transparent: true }));
  room.push(wall.material);
  wall.position.set(0, 15, WALL_Z);
  wall.receiveShadow = true;
  scene.add(wall);
  // a soft skirting shadow where the wall meets the floor
  const skirt = new THREE.Mesh(new THREE.PlaneGeometry(60, 0.6),
    new THREE.MeshBasicMaterial({ map: (() => {
      const [c, g] = canvas(8, 64);
      const lg = g.createLinearGradient(0, 0, 0, 64);
      lg.addColorStop(0, 'rgba(50,36,24,0)'); lg.addColorStop(1, 'rgba(50,36,24,0.22)');
      g.fillStyle = lg; g.fillRect(0, 0, 8, 64); return tex(c);
    })(), transparent: true, depthWrite: false }));
  skirt.position.set(0, 0.3, WALL_Z + 0.002);
  room.push(skirt.material);
  scene.add(skirt);
  // catches the shadows of the floating objects while the room is not there
  const catcher = new THREE.Mesh(new THREE.PlaneGeometry(60, 30), new THREE.ShadowMaterial({ opacity: 0.16 }));
  catcher.rotation.x = -Math.PI / 2;
  catcher.position.y = 0.001;
  catcher.receiveShadow = true;
  scene.add(catcher);

  /* the objects */
  const board = buildBoard();
  const box = buildBox(glowTexture());

  const leanOn = (obj, x, lean) => {
    const { H, D } = obj.userData.size;
    const c = Math.cos(lean), s = Math.sin(lean);
    let minY = Infinity, minZ = Infinity;
    for (const y of [-H / 2, H / 2]) for (const z of [-D / 2, D / 2]) {
      minY = Math.min(minY, y * c - z * s);
      minZ = Math.min(minZ, y * s + z * c);
    }
    obj.rotation.x = lean;
    obj.position.set(x, -minY + 0.002, WALL_Z + 0.01 - minZ);
  };
  leanOn(board, -1.68, -0.1);
  leanOn(box, 1.28, -0.09);
  scene.add(board, box);

  /* contact shadows where they touch the floor and the wall */
  const spotTex = softSpot();
  const contact = (x, w, d, z, rotX = -Math.PI / 2, y = 0.004) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d),
      new THREE.MeshBasicMaterial({ map: spotTex, transparent: true, depthWrite: false }));
    room.push(m.material);
    m.rotation.x = rotX;
    m.position.set(x, y, z);
    scene.add(m);
  };
  contact(-1.68, 3.6, 0.9, -0.55);
  contact(1.28, 2.5, 1.2, -0.45);
  contact(-1.68, 3.4, 0.5, WALL_Z + 0.004, 0, 2.75);
  contact(1.28, 2.3, 0.5, WALL_Z + 0.004, 0, 3.22);

  /* light: a warm, soft spotlight from the upper left, like a lamp,
     and a faint cool fill from the right */
  const key = new THREE.SpotLight(0xffe9cf, 210, 30, 0.75, 1, 1.6);
  key.position.set(-4.2, 7.2, 6.2);
  key.target.position.set(-0.3, 1.2, -0.6);
  key.castShadow = true;
  key.shadow.mapSize.set(SMALL ? 1024 : 2048, SMALL ? 1024 : 2048);
  key.shadow.bias = -0.0003;
  key.shadow.normalBias = 0.02;
  key.shadow.camera.near = 4; key.shadow.camera.far = 20;
  scene.add(key, key.target);
  const fill = new THREE.DirectionalLight(0xe6ebf2, 0.55);
  fill.position.set(6, 3, 5);
  scene.add(fill);
  scene.add(new THREE.HemisphereLight(0xfff6ea, 0xc6b7a0, 0.55));

  // where each object rests, and where it floats in the opening
  const pose = (obj, dPos, rot) => {
    const rest = { p: obj.position.clone(), q: obj.quaternion.clone() };
    const fp = rest.p.clone().add(dPos);
    const fq = new THREE.Quaternion().setFromEuler(new THREE.Euler(rot[0], rot[1], rot[2]));
    return { obj, rest, float: { p: fp, q: fq } };
  };
  const poses = [
    pose(board, new THREE.Vector3(-0.85, 0.15, 1.1), [-0.16, 0.58, -0.09]),
    pose(box, new THREE.Vector3(0.85, -0.05, 0.8), [0.14, -0.64, 0.12]),
  ];

  // the polaroid floats nearest, then comes to rest lying on the floor
  // in front of the board, a little turned, as if it had been set down
  let polaroid = null;
  try {
    polaroid = await buildPolaroid();
    polaroid.rotation.set(-Math.PI / 2, 0, 0.32);
    polaroid.position.set(-0.55, 0.03, 0.75);
    scene.add(polaroid);
    poses.push(pose(polaroid, new THREE.Vector3(0.45, 2.2, 2.2), [0.12, -0.3, 0.14]));
  } catch { polaroid = null; }

  /* standing on their own, for the 360° viewer: the board on its stand,
     leaning back a little; the box upright beside it */
  const views = (() => {
    const out = [];
    const { H, D } = board.userData.size;
    const lean = -0.12, c = Math.cos(lean), s = Math.sin(lean);
    let minY = Infinity;
    for (const y of [-H / 2, H / 2]) for (const z of [-D / 2, D / 2]) minY = Math.min(minY, y * c - z * s);
    const hy = H * 0.16, hz = -D / 2 - 0.006, beta = 0.42;
    const L = (hy * c - hz * s - minY) / Math.cos(beta + lean);
    const leg = board.userData.leg;
    leg.scale.y = L;
    leg.rotation.x = beta;
    leg.position.set(0, hy - (L / 2) * Math.cos(beta), hz - (L / 2) * Math.sin(beta));
    out.push({ obj: board, p: new THREE.Vector3(-1.75, -minY + 0.002, 0), q: new THREE.Quaternion().setFromEuler(new THREE.Euler(lean, 0, 0)) });
    out.push({ obj: box, p: new THREE.Vector3(1.35, box.userData.size.H / 2 + 0.002, 0), q: new THREE.Quaternion() });
    return out;
  })();
  // a soft light from behind, so the backs are not lost in the viewer
  const rim = new THREE.DirectionalLight(0xfff1e0, 0);
  rim.position.set(2.5, 5, -7);
  scene.add(rim);

  return {
    scene, board, box, key, keyBase: key.position.clone(), bulbs: box.userData.bulbs, glows: box.userData.glows,
    room, catcher, poses, polaroid, views, rim,
  };
}

/* ------------------------------------------------------------------
   The keepsake: one renderer, moved between hosts
   ------------------------------------------------------------------ */
export async function createKeepsake() {
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const hover = window.matchMedia('(hover: hover)').matches;

  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = 1.0;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const canvasEl = renderer.domElement;
  canvasEl.setAttribute('role', 'img');
  canvasEl.setAttribute('aria-label',
    'A reconstruction of the proposal display: a felt letter board reading “May I be your boyfriend? 12 Dec 25”, beside an open black box with red roses, fairy lights and a small teddy bear.');

  const world = await buildWorld(renderer);
  const { scene, key, keyBase, bulbs, glows, room, catcher, poses, polaroid, views, rim, board } = world;
  const roomBg = scene.background;
  let progress = 0;  // 0: floating (opening) … 1: at rest against the wall

  const camera = new THREE.PerspectiveCamera(28, 1, 0.1, 100);
  const target = new THREE.Vector3();
  let dist = 10, pitchBase = 7;

  /* framing per host */
  const FRAMES = {
    stage: { cx: -0.45, cy: 1.6, w: 5.75, h: 3.7, margin: 1.08, lift: 0, pitch: 7, fov: 28 },
    // in the opening the objects sit low, leaving the wall for the words
    hero:  { cx: -0.45, cy: 1.75, w: 6.4, h: 4.2, margin: 1.5, lift: 0.14, pitch: 5, fov: 30 },
  };
  let host = null, mode = 'stage', spread = 1;

  /* the 360° viewer: free turning and zooming, full screen */
  const VIEW = { target: new THREE.Vector3(-0.2, 1.55, 0), w: 6.4, h: 4.4, pitch: 9, fov: 32 };
  let controls = null, nudge = null;
  const enterViewer = () => {
    const w = host.clientWidth, h = host.clientHeight;
    camera.fov = VIEW.fov; camera.aspect = w / h; camera.updateProjectionMatrix();
    const t = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    const d = Math.max(VIEW.h / 2 / t, VIEW.w / 2 / (t * camera.aspect)) * 1.12;
    const pitch = THREE.MathUtils.degToRad(VIEW.pitch);
    camera.position.set(VIEW.target.x, VIEW.target.y + Math.sin(pitch) * d, VIEW.target.z + Math.cos(pitch) * d);
    camera.lookAt(VIEW.target);
    views.forEach((v) => { v.obj.position.copy(v.p); v.obj.quaternion.copy(v.q); });
    board.userData.leg.visible = true;
    if (polaroid) polaroid.visible = false;
    rim.intensity = 1.1;
    controls = new OrbitControls(camera, canvasEl);
    controls.target.copy(VIEW.target);
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
    controls.enablePan = false;
    controls.rotateSpeed = 0.75;
    controls.zoomSpeed = 0.8;
    controls.minDistance = d * 0.32;
    controls.maxDistance = d * 1.5;
    controls.minPolarAngle = 0.12;
    controls.maxPolarAngle = Math.PI / 2 - 0.03; // never below the floor
    controls.addEventListener('start', () => { nudge = null; });
    controls.update();
    // a small turn on its own at first, to show that it can be turned
    nudge = reduce ? null : { t0: performance.now() + 700, az: 0 };
  };
  const leaveViewer = () => {
    if (controls) { controls.dispose(); controls = null; }
    nudge = null;
    canvasEl.style.touchAction = '';
    board.userData.leg.visible = false;
    rim.intensity = 0;
  };

  const fit = () => {
    if (!host) return;
    const w = host.clientWidth, h = host.clientHeight;
    if (!w || !h) return;
    if (mode === 'viewer') {
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, SMALL ? 2 : 1.5));
      renderer.setSize(w, h, false);
      camera.aspect = w / h; camera.updateProjectionMatrix();
      return;
    }
    const f = FRAMES[mode];
    const portrait = w / h < 0.8;
    spread = portrait ? 0.2 : 1; // on a tall screen they float closer together
    const ratio = mode === 'hero' ? 1.5 : (SMALL ? 1.75 : 1.5);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, ratio));
    renderer.setSize(w, h, false);
    camera.fov = f.fov;
    camera.aspect = w / h;
    const t = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    const margin = mode === 'hero' && portrait ? 1.04 : f.margin;
    dist = Math.max(f.h / 2 / t, f.w / 2 / (t * camera.aspect)) * margin;
    // lift the aim so the objects settle into the lower part of the frame
    const visibleH = 2 * t * dist;
    const lift = mode === 'hero' ? (portrait ? 0.14 : f.lift) : 0;
    target.set(f.cx, f.cy + visibleH * lift, 0);
    pitchBase = f.pitch;
    camera.updateProjectionMatrix();
    if (reduce && host && mode !== 'viewer') { running = true; frame(); running = false; cancelAnimationFrame(raf); raf = 0; }
  };
  const ro = new ResizeObserver(() => fit());

  /* looking around: the cursor, or a finger on the screen */
  const look = { x: 0, y: 0, tx: 0, ty: 0, boost: 0 };
  const setFrom = (cx, cy) => {
    const r = host ? host.getBoundingClientRect() : { left: 0, top: 0, width: innerWidth, height: innerHeight };
    const vw = Math.max(1, r.width), vh = Math.max(1, Math.min(r.height, innerHeight));
    look.tx = THREE.MathUtils.clamp(((cx - r.left) / vw - 0.5) * 2, -1, 1);
    look.ty = THREE.MathUtils.clamp(((cy - Math.max(r.top, 0)) / vh - 0.5) * 2, -1, 1);
  };
  if (!reduce) {
    if (hover) {
      addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse') setFrom(e.clientX, e.clientY); }, { passive: true });
      document.addEventListener('mouseleave', () => { look.tx = 0; look.ty = 0; });
    }
    const onTouch = (e) => { const t = e.touches[0]; if (t) setFrom(t.clientX, t.clientY); };
    addEventListener('touchstart', onTouch, { passive: true });
    addEventListener('touchmove', onTouch, { passive: true });
    addEventListener('touchend', () => { look.tx *= 0.3; look.ty *= 0.3; }, { passive: true });
    // a tap or click makes the little lights glow up for a moment
    addEventListener('pointerdown', () => { look.boost = 1; }, { passive: true });
  }

  let running = false, raf = 0;
  const _q = new THREE.Quaternion(), _fq = new THREE.Quaternion(), _e = new THREE.Euler(), _v = new THREE.Vector3();
  const clock = new THREE.Clock();

  const frame = () => {
    raf = 0;
    if (!running) return;
    const t = clock.getElapsedTime();
    const k = hover ? 0.05 : 0.07;
    look.x += (look.tx - look.x) * k;
    look.y += (look.ty - look.y) * k;
    look.boost *= 0.965;

    if (mode === 'viewer') {
      if (nudge) {
        const k2 = (performance.now() - nudge.t0) / 2600;
        if (k2 >= 1) nudge = null;
        else if (k2 > 0) {
          const az = Math.sin(k2 * Math.PI * 2) * 0.38 * (1 - k2 * 0.3);
          const rot = az - nudge.az; nudge.az = az;
          camera.position.sub(controls.target).applyAxisAngle(THREE.Object3D.DEFAULT_UP, rot).add(controls.target);
        }
      }
      controls.update();
      room.forEach((m) => { m.visible = false; });
      catcher.material.opacity = 0.2;
      scene.background = null;
      key.position.copy(keyBase);
      bulbs.forEach((b) => { b.sprite.material.opacity = Math.min(1, 0.72 + 0.2 * Math.sin(t * b.speed + b.phase) + look.boost * 0.4); });
      renderer.render(scene, camera);
      raf = requestAnimationFrame(frame);
      return;
    }

    const yaw = THREE.MathUtils.degToRad(look.x * (mode === 'hero' ? 2.5 : 3.2));
    const pitch = THREE.MathUtils.degToRad(pitchBase + look.y * 2.4);
    camera.position.set(
      target.x + Math.sin(yaw) * Math.cos(pitch) * dist,
      target.y + Math.sin(pitch) * dist,
      target.z + Math.cos(yaw) * Math.cos(pitch) * dist,
    );
    camera.lookAt(target);

    // the objects: floating and turning in the opening, at rest otherwise
    const p = mode === 'hero' ? progress : 1;
    const e = p * p * (3 - 2 * p); // smoothstep
    const settle = 1 - e;
    // the polaroid belongs to the opening only; the frame below stays faithful to the photo
    if (polaroid) polaroid.visible = mode === 'hero';
    poses.forEach((ps, i) => {
      const sway = reduce ? 0 : settle;
      const bob = Math.sin(t * 0.7 + i * 1.9) * 0.06 * sway;
      const turn = Math.sin(t * 0.33 + i * 2.4) * 0.12 * sway + look.x * 0.32 * settle;
      const nod = Math.sin(t * 0.41 + i) * 0.04 * sway + look.y * 0.14 * settle;
      _q.setFromEuler(_e.set(nod, turn, 0));
      _fq.copy(ps.float.q).multiply(_q);
      ps.obj.quaternion.slerpQuaternions(_fq, ps.rest.q, e);
      _v.copy(ps.float.p);
      _v.x = ps.rest.p.x + (_v.x - ps.rest.p.x) * spread;
      _v.z = ps.rest.p.z + (_v.z - ps.rest.p.z) * (0.4 + 0.6 * spread);
      ps.obj.position.lerpVectors(_v, ps.rest.p, e);
      ps.obj.position.y += bob;
    });
    const roomA = mode === 'hero' ? THREE.MathUtils.smoothstep(p, 0.55, 1) : 1;
    room.forEach((m) => { m.opacity = roomA; m.visible = roomA > 0.01; });
    catcher.material.opacity = 0.16 * (1 - roomA);
    scene.background = mode === 'hero' ? null : roomBg;

    // the lamp drifts a little with the hand, so the shadows move
    key.position.set(keyBase.x + look.x * 1.6, keyBase.y - look.y * 0.8, keyBase.z);

    if (!reduce) {
      bulbs.forEach((b) => {
        b.sprite.material.opacity = Math.min(1, 0.72 + 0.2 * Math.sin(t * b.speed + b.phase) + look.boost * 0.4);
        b.sprite.scale.setScalar(0.32 * (1 + look.boost * 0.5));
      });
      glows[0].intensity = 1.3 * (1 + look.boost * 0.8);
      glows[1].intensity = 0.9 * (1 + look.boost * 0.8);
    }
    renderer.render(scene, camera);
    raf = requestAnimationFrame(frame);
  };

  return {
    canvas: canvasEl,
    get host() { return host; },
    /* move the canvas into a host element and frame the scene for it */
    attach(el, m) {
      if (host === el) return;
      if (host) ro.unobserve(host);
      if (mode === 'viewer') leaveViewer();
      host = el; mode = m;
      host.appendChild(canvasEl);
      ro.observe(host);
      fit();
      if (mode === 'viewer') enterViewer();
    },
    start() {
      if (reduce && mode !== 'viewer') {
        // a single still frame, no motion
        running = true; frame(); running = false;
        cancelAnimationFrame(raf); raf = 0;
        return;
      }
      if (running) return;
      running = true;
      clock.getDelta();
      if (!raf) raf = requestAnimationFrame(frame);
    },
    stop() { running = false; },
    /* how far the opening has been scrolled, 0 … 1 */
    setProgress(v) { progress = Math.min(1, Math.max(0, v)); },
  };
}
