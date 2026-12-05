/* ==================================================================
   The proposal display, rebuilt in Three.js from the reference photo.

   Two objects, side by side, leaning a little against a wall:
   - a felt letter board in a light oak frame:
       MAY / I / BE / YOUR / BOYFRIEND? / 12 DEC 25
   - an open black box holding a bouquet of red roses wrapped in
     black paper with a white tag, dried golden filler, a dark red
     ribbon, white shredded paper, warm fairy lights and a small
     brown teddy bear (a keychain bear, with a ring on its head).

   Everything is built in code: no model files to download.
   ================================================================== */
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const BOARD_LINES = ['MAY', 'I', 'BE', 'YOUR', 'BOYFRIEND?', '12 DEC 25'];

/* deterministic random, so the scene is the same on every visit */
let seed = 1212;
const rand = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
const rr = (a, b) => a + (b - a) * rand();

/* ------------------------------------------------------------------
   Canvas textures
   ------------------------------------------------------------------ */
function canvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return [c, c.getContext('2d')];
}

function woodTexture() {
  const [c, g] = canvas(1024, 128);
  g.fillStyle = '#9f8768';
  g.fillRect(0, 0, 1024, 128);
  // long grain lines, slightly weathered / whitewashed
  for (let i = 0; i < 90; i++) {
    const y0 = rand() * 128;
    const amp = rr(1, 5);
    const f = rr(0.004, 0.012);
    const ph = rand() * 10;
    g.strokeStyle = rand() < 0.5
      ? `rgba(92, 74, 54, ${rr(0.18, 0.45)})`
      : `rgba(200, 192, 178, ${rr(0.15, 0.35)})`;
    g.lineWidth = rr(0.6, 2.2);
    g.beginPath();
    for (let x = 0; x <= 1024; x += 8) {
      const y = y0 + Math.sin(x * f + ph) * amp;
      x === 0 ? g.moveTo(x, y) : g.lineTo(x, y);
    }
    g.stroke();
  }
  // a few knots / darker streaks
  for (let i = 0; i < 6; i++) {
    g.fillStyle = `rgba(95, 72, 48, ${rr(0.08, 0.18)})`;
    g.beginPath();
    g.ellipse(rand() * 1024, rand() * 128, rr(20, 60), rr(2, 5), 0, 0, Math.PI * 2);
    g.fill();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 4;
  return t;
}

/* The felt panel with its horizontal grooves and the white letters. */
async function feltTextures() {
  const S = 1024;
  const [c, g] = canvas(S, S);
  const [b, bg] = canvas(S, S); // bump

  const grooves = 36;
  const step = S / grooves;

  g.fillStyle = '#4f4b47';
  g.fillRect(0, 0, S, S);
  bg.fillStyle = '#808080';
  bg.fillRect(0, 0, S, S);

  for (let i = 0; i < grooves; i++) {
    const y = i * step;
    // each rib: lighter top, dark slot at the bottom
    const grad = g.createLinearGradient(0, y, 0, y + step);
    grad.addColorStop(0, 'rgba(255,255,255,0.05)');
    grad.addColorStop(0.55, 'rgba(255,255,255,0.0)');
    grad.addColorStop(0.86, 'rgba(0,0,0,0.18)');
    grad.addColorStop(1, 'rgba(0,0,0,0.42)');
    g.fillStyle = grad;
    g.fillRect(0, y, S, step);

    const bgrad = bg.createLinearGradient(0, y, 0, y + step);
    bgrad.addColorStop(0, '#9a9a9a');
    bgrad.addColorStop(0.7, '#8a8a8a');
    bgrad.addColorStop(0.9, '#303030');
    bgrad.addColorStop(1, '#101010');
    bg.fillStyle = bgrad;
    bg.fillRect(0, y, S, step);
  }
  // felt fibres
  for (let i = 0; i < 26000; i++) {
    const x = rand() * S, y = rand() * S;
    const v = rand() < 0.5 ? 0 : 255;
    g.fillStyle = `rgba(${v},${v},${v},${rr(0.02, 0.07)})`;
    g.fillRect(x, y, rr(1, 3), 1);
  }

  // letters
  try { await document.fonts.load('600 64px Inter'); } catch { /* fall back */ }
  const rowsY = [0.135, 0.265, 0.405, 0.545, 0.68, 0.825];
  const capH = S * 0.075;
  const font = `600 ${Math.round(capH * 1.4)}px Inter, "Helvetica Neue", Arial, sans-serif`;
  const tracking = capH * 0.14;

  const drawRow = (ctx, text, y, style) => {
    ctx.font = font;
    ctx.textBaseline = 'alphabetic';
    const widths = [...text].map((ch) => (ch === ' ' ? capH * 0.55 : ctx.measureText(ch).width));
    const total = widths.reduce((a, w) => a + w, 0) + tracking * (text.length - 1);
    let x = (S - total) / 2;
    [...text].forEach((ch, i) => {
      if (ch !== ' ') style(ctx, ch, x, y + capH / 2);
      x += widths[i] + tracking;
    });
  };

  BOARD_LINES.forEach((line, i) => {
    const y = rowsY[i] * S;
    // shadow cast onto the felt
    drawRow(g, line, y, (ctx, ch, x, yy) => {
      ctx.fillStyle = 'rgba(0,0,0,0.45)';
      ctx.filter = 'blur(3px)';
      ctx.fillText(ch, x + 3, yy + 5);
      ctx.filter = 'none';
    });
    // the plastic letter
    drawRow(g, line, y, (ctx, ch, x, yy) => {
      const lg = ctx.createLinearGradient(0, yy - capH, 0, yy);
      lg.addColorStop(0, '#f3eee4');
      lg.addColorStop(1, '#ddd5c6');
      ctx.fillStyle = lg;
      ctx.fillText(ch, x, yy);
    });
    drawRow(bg, line, y, (ctx, ch, x, yy) => {
      ctx.fillStyle = '#ffffff';
      ctx.fillText(ch, x, yy);
    });
  });

  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  const bump = new THREE.CanvasTexture(b);
  return { map, bump };
}

function noiseTexture(size = 256, strength = 1) {
  const [c, g] = canvas(size, size);
  const img = g.createImageData(size, size);
  for (let i = 0; i < img.data.length; i += 4) {
    const v = 128 + (rand() - 0.5) * 255 * strength;
    img.data[i] = img.data[i + 1] = img.data[i + 2] = v;
    img.data[i + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  // directional streaks so it reads as fibres
  for (let i = 0; i < size * 6; i++) {
    g.strokeStyle = `rgba(${rand() < 0.5 ? 0 : 255},0,0,0.0)`;
    g.fillStyle = `rgba(${rand() < 0.5 ? '40,40,40' : '220,220,220'},0.25)`;
    g.fillRect(rand() * size, rand() * size, 1, rr(2, 6));
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

function glowTexture() {
  const [c, g] = canvas(64, 64);
  const r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  r.addColorStop(0, 'rgba(255,236,200,1)');
  r.addColorStop(0.2, 'rgba(255,210,150,0.55)');
  r.addColorStop(1, 'rgba(255,190,120,0)');
  g.fillStyle = r;
  g.fillRect(0, 0, 64, 64);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/* ------------------------------------------------------------------
   Letter board  (≈ 30 × 28 cm; 1 unit = 10 cm)
   ------------------------------------------------------------------ */
async function buildBoard() {
  const W = 3.0, H = 2.8, D = 0.22, F = 0.2; // frame width F
  const group = new THREE.Group();

  const wood = woodTexture();
  const woodMat = (rot) => {
    const t = wood.clone();
    t.needsUpdate = true;
    t.rotation = rot ? Math.PI / 2 : 0;
    t.repeat.set(rot ? 0.25 : 1, 1);
    return new THREE.MeshStandardMaterial({ map: t, roughness: 0.72, metalness: 0, bumpMap: t, bumpScale: 0.6 });
  };
  const horiz = woodMat(false), vert = woodMat(true);

  const bevel = (w, h) => new THREE.BoxGeometry(w, h, D, 1, 1, 1);
  const top = new THREE.Mesh(bevel(W, F), horiz); top.position.y = H / 2 - F / 2;
  const bot = top.clone(); bot.position.y = -H / 2 + F / 2;
  const left = new THREE.Mesh(bevel(F, H - 2 * F), vert); left.position.x = -W / 2 + F / 2;
  const right = left.clone(); right.position.x = W / 2 - F / 2;
  [top, bot, left, right].forEach((m) => { m.castShadow = true; m.receiveShadow = true; group.add(m); });

  // felt, set slightly back inside the frame
  const { map, bump } = await feltTextures();
  const felt = new THREE.Mesh(
    new THREE.PlaneGeometry(W - 2 * F, H - 2 * F),
    new THREE.MeshStandardMaterial({ map, bumpMap: bump, bumpScale: 2.2, roughness: 0.95 }),
  );
  felt.position.z = D / 2 - 0.05;
  felt.receiveShadow = true;
  group.add(felt);

  // back panel
  const back = new THREE.Mesh(new THREE.BoxGeometry(W - 0.02, H - 0.02, 0.04),
    new THREE.MeshStandardMaterial({ color: 0x3a342d, roughness: 0.9 }));
  back.position.z = -D / 2 + 0.02;
  back.castShadow = true;
  group.add(back);

  group.userData.size = { W, H, D };
  return group;
}

/* ------------------------------------------------------------------
   Roses
   ------------------------------------------------------------------ */
/* Each petal is a slice of a bowl (a sphere patch): naturally cupped and
   round-edged. Inner petals rise above the rim and curl in; outer ones
   open out and hang lower, the way a rose does. */
function petalGeometry(r, t0, tl, phi0, phiLen, wobble) {
  const g = new THREE.SphereGeometry(r, 18, 12, phi0, phiLen, t0, tl);
  const p = g.attributes.position;
  const colors = [];
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const a = Math.atan2(z, x);
    // gentle irregularity along the petal edge
    const k = 1 + Math.sin(a * 5 + wobble) * 0.035 + Math.sin(y * 11 + wobble) * 0.02;
    p.setXYZ(i, x * k, y * 1.15, z * k);
    // deeper red inside, toward the base
    const depth = THREE.MathUtils.clamp((y / r + 1) / 1.6, 0, 1);
    const d = 0.5 + 0.5 * depth;
    colors.push(d, d * 0.92, d * 0.92);
  }
  g.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  g.computeVertexNormals();
  return g;
}

function roseGeometry(size) {
  const PI = Math.PI;
  const layers = [
    { n: 2, r: 0.16, t0: 0.26, span: 2.9 },
    { n: 3, r: 0.25, t0: 0.34, span: 2.4 },
    { n: 4, r: 0.34, t0: 0.42, span: 2.05 },
    { n: 5, r: 0.43, t0: 0.5,  span: 1.8 },
    { n: 5, r: 0.5,  t0: 0.58, span: 1.7 },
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
   Teddy bear (small keychain bear)
   ------------------------------------------------------------------ */
function buildBear(fur) {
  const bear = new THREE.Group();
  const furMat = new THREE.MeshPhysicalMaterial({
    color: 0x8e6038, roughness: 0.95, sheen: 1, sheenRoughness: 0.55,
    sheenColor: new THREE.Color(0xd6a46c), bumpMap: fur, bumpScale: 1.4,
  });
  const lightMat = furMat.clone();
  lightMat.color = new THREE.Color(0xb8875a);
  const eyeMat = new THREE.MeshPhysicalMaterial({ color: 0x0c0907, roughness: 0.15, clearcoat: 1 });
  const noseMat = new THREE.MeshStandardMaterial({ color: 0x2b1a12, roughness: 0.5 });
  const bowMat = new THREE.MeshStandardMaterial({ color: 0x4a2a1c, roughness: 0.6 });

  const add = (geo, mat, x, y, z, sx = 1, sy = 1, sz = 1) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z); m.scale.set(sx, sy, sz);
    m.castShadow = true; m.receiveShadow = true;
    bear.add(m); return m;
  };
  const sph = (r) => new THREE.SphereGeometry(r, 32, 24);

  add(sph(0.3), furMat, 0, 0.02, 0, 1, 1.12, 0.85);                 // body
  add(sph(0.11), lightMat, 0, 0.0, 0.21, 1.25, 1.3, 0.5);           // tummy
  add(sph(0.27), furMat, 0, 0.5, 0.04, 1.08, 0.98, 0.95);           // head
  add(sph(0.11), lightMat, 0, 0.44, 0.27, 1.25, 0.9, 0.85);         // muzzle
  add(sph(0.034), noseMat, 0, 0.47, 0.37, 1.35, 0.9, 0.8);          // nose
  add(sph(0.032), eyeMat, -0.105, 0.56, 0.255);                     // eyes
  add(sph(0.032), eyeMat, 0.105, 0.56, 0.255);
  [-1, 1].forEach((s) => {
    add(sph(0.09), furMat, s * 0.22, 0.73, 0.0, 1, 1, 0.55);         // ears
    add(sph(0.05), lightMat, s * 0.22, 0.72, 0.045, 1, 1, 0.3);
    const arm = add(new THREE.CapsuleGeometry(0.075, 0.2, 8, 16), furMat, s * 0.28, 0.08, 0.1);
    arm.rotation.z = s * 0.55; arm.rotation.x = -0.4;
    const leg = add(new THREE.CapsuleGeometry(0.09, 0.14, 8, 16), furMat, s * 0.15, -0.28, 0.17);
    leg.rotation.x = Math.PI / 2 - 0.2;
    add(sph(0.06), lightMat, s * 0.15, -0.3, 0.3, 1, 1, 0.4);        // paw pads
  });
  // bow at the neck
  const knot = add(sph(0.045), bowMat, 0, 0.27, 0.25);
  [-1, 1].forEach((s) => {
    const loop = add(new THREE.ConeGeometry(0.07, 0.14, 16), bowMat, s * 0.08, 0.27, 0.23);
    loop.rotation.z = s * Math.PI / 2;
    loop.scale.z = 0.5;
  });
  knot.scale.set(1, 0.9, 0.7);
  // keyring on top of the head
  const ring = add(new THREE.TorusGeometry(0.07, 0.012, 12, 32),
    new THREE.MeshStandardMaterial({ color: 0xcfcac2, metalness: 1, roughness: 0.25 }), 0, 0.84, 0);
  ring.rotation.y = Math.PI / 2;
  return bear;
}

/* ------------------------------------------------------------------
   The open box and everything in it  (≈ 20 × 33 cm)
   ------------------------------------------------------------------ */
function buildBox(glowTex) {
  const W = 2.0, H = 3.3, D = 0.8, T = 0.05;
  const box = new THREE.Group();
  const black = new THREE.MeshStandardMaterial({ color: 0x141414, roughness: 0.92, envMapIntensity: 0.35 });
  const inner = new THREE.MeshStandardMaterial({ color: 0x18181a, roughness: 0.95, envMapIntensity: 0.3 });

  const wall = (w, h, d, x, y, z, mat = black) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true;
    box.add(m); return m;
  };
  wall(W, H, T, 0, 0, -D / 2 + T / 2, inner);         // back (the base of the tray)
  wall(W, T, D, 0, H / 2 - T / 2, 0);                 // top
  wall(W, T, D, 0, -H / 2 + T / 2, 0);                // bottom
  wall(T, H, D, -W / 2 + T / 2, 0, 0);                // left
  wall(T, H, D, W / 2 - T / 2, 0, 0);                 // right

  const zb = -D / 2 + T;      // inside surface of the back
  const content = new THREE.Group();
  box.add(content);

  /* white shredded paper along the bottom */
  const shredGeo = new THREE.BoxGeometry(0.16, 0.012, 0.03);
  const shredMat = new THREE.MeshStandardMaterial({ color: 0xf1ece2, roughness: 0.85 });
  const shreds = new THREE.InstancedMesh(shredGeo, shredMat, 260);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
  for (let i = 0; i < 260; i++) {
    const x = rr(-0.9, 0.9);
    const y = -H / 2 + T + Math.pow(rand(), 1.6) * rr(0.2, 0.75) + (x < 0 ? 0.05 : 0);
    e.set(rand() * 3, rand() * 3, rand() * 3);
    q.setFromEuler(e);
    m4.compose(new THREE.Vector3(x, y, zb + rr(0.03, 0.5)), q, new THREE.Vector3(rr(0.6, 1.3), 1, 1));
    shreds.setMatrixAt(i, m4);
  }
  shreds.castShadow = true; shreds.receiveShadow = true;
  content.add(shreds);

  /* navy tissue behind the flowers */
  const tissueMat = new THREE.MeshStandardMaterial({ color: 0x1d2234, roughness: 0.55, metalness: 0.15, side: THREE.DoubleSide });
  for (let i = 0; i < 3; i++) {
    const g = new THREE.PlaneGeometry(0.9, 0.9, 8, 8);
    const p = g.attributes.position;
    for (let j = 0; j < p.count; j++) p.setZ(j, Math.sin(p.getX(j) * 9 + i) * 0.04 + Math.cos(p.getY(j) * 7) * 0.03);
    g.computeVertexNormals();
    const t = new THREE.Mesh(g, tissueMat);
    t.position.set(rr(-0.4, 0.5), rr(0.55, 1.15), zb + 0.08 + i * 0.02);
    t.rotation.z = rr(-0.6, 0.6);
    t.receiveShadow = true;
    content.add(t);
  }

  /* bouquet: black paper wrap (a folded cone) */
  const bouquet = new THREE.Group();
  const wrapPts = [];
  for (let i = 0; i <= 16; i++) {
    const t = i / 16;
    wrapPts.push(new THREE.Vector2(0.06 + Math.pow(t, 1.35) * 0.58, t * 1.75));
  }
  const wrapGeo = new THREE.LatheGeometry(wrapPts, 48, Math.PI * 0.05, Math.PI * 1.9);
  // folds in the paper
  const wp = wrapGeo.attributes.position;
  for (let i = 0; i < wp.count; i++) {
    const x = wp.getX(i), z = wp.getZ(i), y = wp.getY(i);
    const a = Math.atan2(z, x);
    const k = 1 + Math.sin(a * 7) * 0.05 * (y / 1.75);
    wp.setX(i, x * k); wp.setZ(i, z * k);
  }
  wrapGeo.computeVertexNormals();
  const wrapMat = new THREE.MeshPhysicalMaterial({
    color: 0x0e0e10, roughness: 0.42, clearcoat: 0.4, clearcoatRoughness: 0.5, side: THREE.DoubleSide,
  });
  const wrap = new THREE.Mesh(wrapGeo, wrapMat);
  wrap.castShadow = true; wrap.receiveShadow = true;
  wrap.scale.z = 0.55;  // flattened: it lies in a shallow box
  bouquet.add(wrap);

  // the roses
  const roseMat = new THREE.MeshPhysicalMaterial({
    color: 0xa30c18, roughness: 0.55, sheen: 0.5, sheenColor: new THREE.Color(0xff5048),
    sheenRoughness: 0.5, vertexColors: true, side: THREE.DoubleSide,
  });
  const roseSpots = [
    [-0.2, 1.84, 0.14, 0.7], [0.27, 1.9, 0.1, 0.74], [0.04, 2.2, -0.02, 0.66],
    [-0.4, 1.56, 0.2, 0.6], [0.34, 1.52, 0.22, 0.58],
  ];
  roseSpots.forEach(([x, y, z, s]) => {
    const r = new THREE.Mesh(roseGeometry(s), roseMat);
    r.position.set(x, y, z);
    r.rotation.set(1.05 + rr(-0.15, 0.15), rr(-3, 3), rr(-0.3, 0.3));
    r.castShadow = true; r.receiveShadow = true;
    bouquet.add(r);
  });

  // dried golden filler (gypsophila-like sprigs)
  const sprigMat = new THREE.MeshStandardMaterial({ color: 0xb08d57, roughness: 0.8 });
  const budGeo = new THREE.SphereGeometry(0.018, 6, 5);
  const buds = new THREE.InstancedMesh(budGeo, sprigMat, 420);
  let bi = 0;
  const stemMat = new THREE.LineBasicMaterial({ color: 0x8a6a40 });
  const sprigBases = [[0.5, 1.75], [0.45, 2.05], [0.3, 2.3], [-0.3, 2.05], [0.55, 1.5]];
  sprigBases.forEach(([sx, sy]) => {
    for (let k = 0; k < 6; k++) {
      const pts = [];
      let x = sx, y = sy, z = rr(0.0, 0.25);
      const dx = rr(-0.08, 0.06), dy = rr(0.05, 0.12);
      for (let s = 0; s < 6; s++) {
        pts.push(new THREE.Vector3(x, y, z));
        x += dx + rr(-0.04, 0.04); y += dy + rr(-0.03, 0.03); z += rr(-0.02, 0.03);
        for (let b = 0; b < 2 && bi < 420; b++) {
          m4.makeTranslation(x + rr(-0.04, 0.04), y + rr(-0.04, 0.04), z + rr(-0.02, 0.02));
          buds.setMatrixAt(bi++, m4);
        }
      }
      const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), stemMat);
      bouquet.add(line);
    }
  });
  buds.count = bi;
  buds.castShadow = true;
  bouquet.add(buds);

  // white tag on the wrap (left blank: its writing is not legible in the photo)
  const tagShape = new THREE.Shape();
  const tw = 0.5, th = 0.27, tr = 0.04;
  tagShape.moveTo(-tw / 2 + tr, -th / 2);
  tagShape.lineTo(tw / 2 - tr, -th / 2); tagShape.quadraticCurveTo(tw / 2, -th / 2, tw / 2, -th / 2 + tr);
  tagShape.lineTo(tw / 2, th / 2 - tr); tagShape.quadraticCurveTo(tw / 2, th / 2, tw / 2 - tr, th / 2);
  tagShape.lineTo(-tw / 2 + tr, th / 2); tagShape.quadraticCurveTo(-tw / 2, th / 2, -tw / 2, th / 2 - tr);
  tagShape.lineTo(-tw / 2, -th / 2 + tr); tagShape.quadraticCurveTo(-tw / 2, -th / 2, -tw / 2 + tr, -th / 2);
  const tag = new THREE.Mesh(new THREE.ShapeGeometry(tagShape),
    new THREE.MeshStandardMaterial({ color: 0xf2efe8, roughness: 0.6 }));
  const tagBorder = new THREE.Mesh(new THREE.ShapeGeometry(tagShape),
    new THREE.MeshStandardMaterial({ color: 0xa9a7a2, metalness: 0.8, roughness: 0.3 }));
  tagBorder.scale.set(1.06, 1.1, 1);
  tag.position.set(0.12, 0.95, 0.42); tagBorder.position.set(0.12, 0.95, 0.415);
  tag.rotation.z = tagBorder.rotation.z = 0.06;
  tag.castShadow = true;
  bouquet.add(tagBorder, tag);

  // dark red ribbon: a bow and two tails
  const ribbonMat = new THREE.MeshStandardMaterial({ color: 0x6e1420, roughness: 0.4, metalness: 0.05, side: THREE.DoubleSide });
  const bow = new THREE.Group();
  [-1, 1].forEach((s) => {
    const loop = new THREE.Mesh(new THREE.TorusGeometry(0.12, 0.045, 10, 28), ribbonMat);
    loop.scale.set(1.25, 0.75, 0.3);
    loop.rotation.z = s * 0.25;
    loop.position.x = s * 0.13;
    loop.castShadow = true;
    bow.add(loop);
    const tailCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(s * 0.08 + 0.1, -0.25, 0.02),
      new THREE.Vector3(s * 0.05 + 0.25, -0.55, -0.04),
      new THREE.Vector3(s * 0.1 + 0.3, -0.78, -0.02),
    ]);
    const tail = new THREE.Mesh(new THREE.TubeGeometry(tailCurve, 24, 0.04, 8), ribbonMat);
    tail.scale.z = 0.3;
    tail.castShadow = true;
    bow.add(tail);
  });
  bow.position.set(0.05, 0.38, 0.32);
  bouquet.add(bow);

  bouquet.position.set(0.2, -1.4, zb + 0.32);
  bouquet.rotation.z = 0.16;
  content.add(bouquet);

  /* the teddy bear, bottom left, sitting in the shredded paper */
  const bear = buildBear(noiseTexture(256, 0.8));
  bear.scale.setScalar(1.05);
  bear.position.set(-0.48, -1.12, zb + 0.32);
  bear.rotation.set(0.05, 0.15, 0.08);
  content.add(bear);

  /* warm fairy lights on a thin wire */
  const wirePts = [
    [-0.8, -1.3], [-0.2, -0.95], [0.6, -1.25], [0.75, -0.4], [0.2, 0.1],
    [-0.6, 0.35], [-0.7, 1.0], [-0.1, 1.45], [0.7, 1.2],
  ].map(([x, y], i) => new THREE.Vector3(x, y, zb + 0.18 + (i % 3) * 0.12));
  const wireCurve = new THREE.CatmullRomCurve3(wirePts);
  const wire = new THREE.Mesh(new THREE.TubeGeometry(wireCurve, 120, 0.006, 4),
    new THREE.MeshStandardMaterial({ color: 0x8c8172, metalness: 0.6, roughness: 0.4 }));
  content.add(wire);

  const bulbs = [];
  const bulbMat = new THREE.MeshBasicMaterial({ color: 0xfff1d6 });
  const spriteMat = new THREE.SpriteMaterial({
    map: glowTex, color: 0xffd9a0, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  });
  for (let i = 0; i < 16; i++) {
    const p = wireCurve.getPointAt((i + 0.5) / 16);
    const b = new THREE.Mesh(new THREE.SphereGeometry(0.018, 8, 6), bulbMat);
    b.position.copy(p);
    const s = new THREE.Sprite(spriteMat.clone());
    s.position.copy(p);
    s.scale.setScalar(0.22);
    content.add(b, s);
    bulbs.push({ sprite: s, phase: rand() * Math.PI * 2, speed: rr(0.6, 1.3) });
  }
  // the lights actually light the inside of the box
  const glowA = new THREE.PointLight(0xffc98a, 1.1, 2.4, 1.6);
  glowA.position.set(-0.2, -0.6, zb + 0.5);
  const glowB = new THREE.PointLight(0xffc98a, 0.8, 2.2, 1.6);
  glowB.position.set(0.1, 1.0, zb + 0.5);
  content.add(glowA, glowB);

  box.userData.size = { W, H, D };
  box.userData.bulbs = bulbs;
  return box;
}

/* ------------------------------------------------------------------
   Mount
   ------------------------------------------------------------------ */
export async function mountProposal(stage) {
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const small = Math.min(window.innerWidth, window.innerHeight) < 700;

  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, small ? 1.75 : 1.5));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.02;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0xe9e1d4);

  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.55;

  /* room: a floor and a wall, in the page's own warm tones */
  const WALL_Z = -0.9;
  const surface = new THREE.MeshStandardMaterial({ color: 0xd9cfbf, roughness: 0.96 });
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(40, 20), surface);
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  scene.add(floor);
  const wallM = new THREE.Mesh(new THREE.PlaneGeometry(40, 20), surface.clone());
  wallM.material.color = new THREE.Color(0xe9e1d4);
  wallM.position.set(0, 10, WALL_Z);
  wallM.receiveShadow = true;
  scene.add(wallM);

  /* the objects */
  const glowTex = glowTexture();
  const board = await buildBoard();
  const box = buildBox(glowTex);

  // both lean back a little, resting their top edge on the wall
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

  /* light: one soft warm key, a cool-ish fill from the environment */
  const key = new THREE.DirectionalLight(0xfff0dc, 2.6);
  key.position.set(-3.5, 6, 5);
  key.castShadow = true;
  key.shadow.mapSize.set(small ? 1024 : 2048, small ? 1024 : 2048);
  key.shadow.camera.left = -5; key.shadow.camera.right = 5;
  key.shadow.camera.top = 6; key.shadow.camera.bottom = -2;
  key.shadow.bias = -0.0004;
  key.shadow.normalBias = 0.02;
  key.shadow.radius = 6;
  scene.add(key);
  scene.add(new THREE.HemisphereLight(0xfff7ec, 0xc9bba5, 0.3));

  /* soft contact shadows where the objects meet the floor */
  const contact = (x, w, d) => {
    const [c, g] = canvas(128, 64);
    const r = g.createRadialGradient(64, 32, 0, 64, 32, 64);
    r.addColorStop(0, 'rgba(40,28,18,0.55)');
    r.addColorStop(0.5, 'rgba(40,28,18,0.22)');
    r.addColorStop(1, 'rgba(40,28,18,0)');
    g.fillStyle = r; g.fillRect(0, 0, 128, 64);
    const t = new THREE.CanvasTexture(c);
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d),
      new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false }));
    m.rotation.x = -Math.PI / 2;
    m.position.set(x, 0.004, -0.5);
    scene.add(m);
  };
  contact(-1.68, 3.8, 1.2);
  contact(1.28, 2.7, 1.4);

  /* camera, framed to the composition and the stage's shape */
  const camera = new THREE.PerspectiveCamera(28, 1, 0.1, 100);
  const target = new THREE.Vector3(-0.45, 1.6, 0);
  const comp = { w: 5.75, h: 3.7 };
  let baseDist = 10;

  const fit = () => {
    const w = stage.clientWidth, h = stage.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    const t = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    baseDist = Math.max(comp.h / 2 / t, comp.w / 2 / (t * camera.aspect)) * 1.08;
    camera.updateProjectionMatrix();
    needsRender = true;
  };

  /* gentle parallax: pointer on desktop, scroll position on touch */
  const look = { x: 0, y: 0, tx: 0, ty: 0 };
  const onPointer = (e) => {
    const r = stage.getBoundingClientRect();
    look.tx = ((e.clientX - r.left) / r.width - 0.5) * 2;
    look.ty = ((e.clientY - r.top) / r.height - 0.5) * 2;
  };
  const onScroll = () => {
    const r = stage.getBoundingClientRect();
    const p = (r.top + r.height / 2 - window.innerHeight / 2) / window.innerHeight;
    look.ty = THREE.MathUtils.clamp(p * 1.6, -1, 1);
    if (!matchMedia('(hover: hover)').matches) look.tx = THREE.MathUtils.clamp(p * -0.8, -1, 1);
  };
  if (!reduce) {
    if (matchMedia('(hover: hover)').matches) stage.addEventListener('pointermove', onPointer);
    stage.addEventListener('pointerleave', () => { look.tx = 0; });
    window.addEventListener('scroll', onScroll, { passive: true });
  }

  const place = () => {
    const yaw = THREE.MathUtils.degToRad(look.x * 3.2);
    const pitch = THREE.MathUtils.degToRad(7 + look.y * 2.2);
    camera.position.set(
      target.x + Math.sin(yaw) * Math.cos(pitch) * baseDist,
      target.y + Math.sin(pitch) * baseDist,
      target.z + Math.cos(yaw) * Math.cos(pitch) * baseDist,
    );
    camera.lookAt(target);
  };

  stage.appendChild(renderer.domElement);
  renderer.domElement.setAttribute('role', 'img');
  renderer.domElement.setAttribute('aria-label',
    'A reconstruction of the proposal display: a felt letter board reading “May I be your boyfriend? 12 Dec 25”, beside an open black box with red roses, fairy lights and a small teddy bear.');

  let needsRender = true;
  let visible = true;
  let raf = 0;
  const clock = new THREE.Clock();
  const bulbs = box.userData.bulbs;

  const frame = () => {
    raf = 0;
    if (!visible) return;
    const t = clock.getElapsedTime();
    const k = 0.06;
    look.x += (look.tx - look.x) * k;
    look.y += (look.ty - look.y) * k;
    // the fairy lights breathe, very slightly
    if (!reduce) bulbs.forEach((b) => { b.sprite.material.opacity = 0.78 + 0.22 * Math.sin(t * b.speed + b.phase); });
    place();
    renderer.render(scene, camera);
    needsRender = false;
    raf = requestAnimationFrame(frame);
  };

  new ResizeObserver(fit).observe(stage);
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    if (visible && !raf) { clock.getDelta(); raf = requestAnimationFrame(frame); }
  }).observe(stage);

  fit();
  place();
  renderer.render(scene, camera);
  if (!raf) raf = requestAnimationFrame(frame);
  return { renderer, scene, camera };
}
