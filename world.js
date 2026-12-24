import * as THREE from 'three';

export const LANES = [-2.2, 0, 2.2];
const HIT = { low: [0, 0.85], high: [1.15, 3], tall: [0, 3] };   // blocked height range
const rnd = (a, b) => a + Math.random() * (b - a), pick = a => a[Math.random() * a.length | 0];
const cube = new THREE.BoxGeometry(1, 1, 1);
const lit = (color, o = {}) => new THREE.MeshBasicMaterial({ color, ...o });
const CYAN = lit(0x00f0ff), VIOLET = lit(0x8a4bff), PINK = lit(0xff2bd6), GOLD = lit(0xffc94a), NEON = [CYAN, VIOLET, PINK];
const DARK = new THREE.MeshStandardMaterial({ color: 0x222b66, metalness: 0.5, roughness: 0.4, emissive: 0x0a0c2c });
const HOLO = lit(0x00f0ff, { transparent: true, opacity: 0.25 });
const coinGeo = new THREE.OctahedronGeometry(0.27), orbGeo = new THREE.IcosahedronGeometry(0.34), ringGeo = new THREE.TorusGeometry(0.55, 0.05, 6, 24);

function box(parent, mat, w, h, d, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(cube, mat); m.scale.set(w, h, d); m.position.set(x, y, z); parent.add(m); return m;
}
function tex(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'));
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
const orb = mat => g => g.add(new THREE.Mesh(orbGeo, mat), new THREE.Mesh(ringGeo, mat));
const MAKE = {
  low(g) { box(g, PINK, 1.7, 0.16, 0.2, 0, 0.76); box(g, PINK, 1.7, 0.08, 0.2, 0, 0.42); for (const x of [-0.86, 0.86]) box(g, DARK, 0.16, 0.85, 0.5, x, 0.42); },
  high(g) { for (const x of [-0.95, 0.95]) box(g, DARK, 0.14, 2.5, 0.3, x, 1.25); box(g, CYAN, 1.9, 0.13, 0.2, 0, 1.22); box(g, CYAN, 1.9, 0.13, 0.2, 0, 2.4); box(g, HOLO, 1.76, 1.05, 0.05, 0, 1.81); },
  tall(g) { box(g, DARK, 1.7, 2.4, 1.2, 0, 1.2); for (const y of [0.3, 1.2, 2.2]) box(g, VIOLET, 1.74, 0.09, 1.24, 0, y); box(g, PINK, 0.9, 0.4, 0.05, 0, 1.7, 0.62); },
  coin(g) { g.add(new THREE.Mesh(coinGeo, GOLD)); },
  shield: orb(CYAN), magnet: orb(PINK), x2: orb(GOLD)
};

export function createWorld(scene) {
  scene.background = new THREE.Color(0x0d0a2c);
  scene.fog = new THREE.Fog(0x0d0a2c, 28, 180);
  scene.add(new THREE.HemisphereLight(0x9fb0ff, 0x2a0a40, 1.8));
  for (const [c, x, z] of [[0x00f0ff, -5, 3], [0xff2bd6, 5, -3]]) { const l = new THREE.DirectionalLight(c, 2); l.position.set(x, 4, z); scene.add(l); }

  const movers = [], extra = [], cars = [], signs = [];
  const place = (o, x, y, z, ultraOnly) => { o.position.set(x, y, z); scene.add(o); movers.push(o); if (ultraOnly) extra.push(o); return o; };

  // Road with painted light reflections
  const road = tex(256, 512, g => {
    g.fillStyle = '#090c24'; g.fillRect(0, 0, 256, 512);
    g.globalAlpha = 0.1;
    for (let i = 0; i < 60; i++) { g.fillStyle = pick(['#00f0ff', '#ff2bd6', '#8a4bff']); g.fillRect(rnd(0, 250), rnd(0, 420), rnd(2, 9), rnd(30, 90)); }
    g.globalAlpha = 0.5; g.fillStyle = '#2c378c'; for (let y = 0; y < 512; y += 64) g.fillRect(0, y, 256, 2);
    g.globalAlpha = 1; g.fillStyle = '#48dce8'; for (let y = 0; y < 512; y += 128) { g.fillRect(84, y, 4, 70); g.fillRect(168, y, 4, 70); }
  });
  road.wrapT = THREE.RepeatWrapping; road.repeat.set(1, 22);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(7.4, 220), lit(0xffffff, { map: road }));
  floor.rotation.x = -Math.PI / 2; floor.position.z = -100; scene.add(floor);

  for (const s of [-1, 1]) {
    box(scene, s < 0 ? CYAN : PINK, 0.12, 0.16, 220, s * 3.75, 0.08, -100);
    box(scene, DARK, 2.2, 0.35, 220, s * 8.2, 4.6, -100);                        // side highways
    box(scene, s < 0 ? VIOLET : CYAN, 0.1, 0.1, 220, s * 7.1, 4.75, -100);
    for (let i = 0; i < 10; i++) place(new THREE.Mesh(cube, DARK), s * 8.6, -1, -i * 20).scale.set(0.5, 11, 0.5);
  }

  const windows = [0, 1, 2].map(k => lit(0xffffff, { map: tex(64, 256, g => {
    g.fillStyle = '#0b0d2e'; g.fillRect(0, 0, 64, 256);
    for (let y = 4; y < 252; y += 9) for (let x = 4; x < 58; x += 11) if (Math.random() < 0.38) {
      g.fillStyle = Math.random() < 0.15 ? '#ffe9a8' : ['#14b8e0', '#8a5cf0', '#d93fba'][k]; g.fillRect(x, y, 7, 4);
    }
  }) }));
  for (let i = 0; i < 44; i++) {
    const far = i >= 28, n = far ? i - 28 : i, side = n % 2 ? 1 : -1, g = new THREE.Group(), h = rnd(14, far ? 50 : 30), w = rnd(4, 8);
    box(g, windows[i % 3], w, h, w, 0, h / 2);
    box(g, NEON[i % 3], 0.18, h, 0.18, -side * w / 2, h / 2, w / 2);
    box(g, NEON[(i + 1) % 3], w + 0.3, 0.2, w + 0.3, 0, h);
    place(g, side * (far ? rnd(24, 36) : rnd(13, 17)), -6, 8 - (n >> 1) * (far ? 25 : 200 / 14), far);
  }

  const hex = new THREE.TorusGeometry(5.8, 0.08, 4, 6);                          // neon gates and tunnel
  [-45, -120, -127, -134, -141, -148].forEach((z, i) => place(new THREE.Mesh(hex, NEON[i % 3]), 0, 1.6, z));
  const portal = new THREE.Mesh(new THREE.TorusGeometry(24, 0.6, 6, 6), lit(0x8a4bff, { fog: false }));
  portal.position.set(0, 10, -215); scene.add(portal);

  ['NOVA CITY', 'X-BOT LABS', 'HYPERLOOP', 'SYNTH 24H', 'SKYLINE 9', 'NEON ID'].forEach((text, i) => {
    const color = i % 2 ? '#ff2bd6' : '#00f0ff', side = i % 2 ? 1 : -1;
    const map = tex(256, 128, g => {
      g.fillStyle = '#140b40'; g.fillRect(0, 0, 256, 128);
      g.strokeStyle = g.fillStyle = color; g.lineWidth = 6; g.strokeRect(6, 6, 244, 116);
      g.font = 'bold 34px sans-serif'; g.textAlign = 'center'; g.fillText(text, 128, 62);
      for (let y = 82; y < 110; y += 9) g.fillRect(40, y, rnd(60, 176), 3);
    });
    const m = new THREE.Mesh(new THREE.PlaneGeometry(4.4, 2.2), lit(0xffffff, { map, transparent: true }));
    m.rotation.y = -side * 0.5; signs.push(m); place(m, side * 7.8, 6.3, -20 - i * 32, i > 3);
  });

  for (let i = 0; i < 8; i++) {                                                  // flying vehicles
    const g = new THREE.Group(); box(g, DARK, 1.4, 0.4, 3); box(g, NEON[i % 3], 1.5, 0.09, 3.1, 0, -0.2);
    g.position.set(rnd(-16, 16), rnd(9, 17), rnd(-150, -10)); scene.add(g); extra.push(g);
    cars.push([g, rnd(8, 26) * (i % 2 ? 1 : -0.6)]);
  }

  const dust = new Float32Array(900 * 3);
  for (let i = 0; i < 900; i++) dust.set([rnd(-14, 14), rnd(0.2, 11), rnd(-90, 5)], i * 3);
  const dustGeo = new THREE.BufferGeometry(); dustGeo.setAttribute('position', new THREE.BufferAttribute(dust, 3));
  scene.add(new THREE.Points(dustGeo, new THREE.PointsMaterial({ color: 0x9fdcff, size: 0.06 })));

  const sparks = Array.from({ length: 90 }, (_, i) => { const m = box(scene, NEON[i % 3], 1, 1, 1); m.visible = false; return { m, v: new THREE.Vector3(), t: 0 }; });
  let nextSpark = 0, time = 0, gap = 16;
  function spark(pos, vx, vy, vz, life = 0.4, size = 0.1) {
    const s = sparks[nextSpark++ % sparks.length];
    s.m.position.copy(pos); s.v.set(vx, vy, vz); s.t = s.life = life; s.size = size; s.m.scale.setScalar(size); s.m.visible = true;
  }

  // Pooled obstacles and pickups: meshes are reused, never re-created per run
  const obstacles = [], pickups = [], pool = {};
  function add(list, key, x, y, z) {
    let o = (pool[key] ||= []).pop();
    if (!o) { o = new THREE.Group(); MAKE[key](o); scene.add(o); }
    o.visible = true; o.position.set(x, y, z); list.push({ o, key });
  }
  function remove(list, i) { const e = list[i]; e.o.visible = false; pool[e.key].push(e.o); list.splice(i, 1); }

  function row(z, hard) {
    const l = [0, 1, 2].sort(() => Math.random() - 0.5), count = Math.random() < 0.25 + 0.5 * hard ? 2 : 1;
    let arc = false;
    for (let i = 0; i < count; i++) {                                             // one lane is always free
      const key = pick(['low', 'high', 'tall']);
      add(obstacles, key, LANES[l[i]], 0, z);
      if (key === 'low' && !arc && Math.random() < 0.4) { arc = true; for (let k = -2; k <= 2; k++) add(pickups, 'coin', LANES[l[i]], 2.3 - k * k * 0.32, z + k * 1.4); }
    }
    if (Math.random() < 0.1) add(pickups, pick(['shield', 'magnet', 'x2']), LANES[l[2]], 1.1, z);
    else if (!arc) for (let i = 0; i < 5; i++) add(pickups, 'coin', LANES[l[2]], 1, z + 3 - i * 1.6);
  }

  return {
    spark, obstacles, pickups,
    clear(entry) { const i = obstacles.indexOf(entry); if (i >= 0) remove(obstacles, i); },
    reset(withRows) {
      while (obstacles.length) remove(obstacles, 0);
      while (pickups.length) remove(pickups, 0);
      if (withRows) for (let z = -50; z > -115; z -= 18) row(z, 0);
      gap = 16;
    },
    advance(move, dt, p) {
      let coins = 0, power = null, hit = null;
      road.offset.y = (road.offset.y + move / 10) % 1;
      for (const o of movers) { o.position.z += move; if (o.position.z > 14) o.position.z -= 200; }
      const hard = Math.min(1, p.dist / 2500);
      if ((gap -= move) <= 0) { row(-110, hard); gap = p.speed * (1.15 - 0.3 * hard) + rnd(0, 5); }
      for (let i = obstacles.length; i--;) {
        const e = obstacles[i], q = e.o.position, d = e.key === 'tall' ? 0.6 : 0.15, [y0, y1] = HIT[e.key];
        q.z += move;
        // swept test so fast obstacles cannot skip past the robot between frames
        if (q.z + d > -0.3 && q.z - d - move < 0.3 && Math.abs(q.x - p.x) < 1 && p.y < y1 && p.y + p.h > y0) hit = e;
        else if (q.z > 8) remove(obstacles, i);
      }
      for (let i = pickups.length; i--;) {
        const e = pickups[i], q = e.o.position;
        q.z += move; e.o.rotation.y += dt * 4;
        if (p.magnet && e.key === 'coin' && q.z > -14 && q.z < 1) {
          const k = Math.min(1, dt * 12); q.x += (p.x - q.x) * k; q.y += (p.y + 0.9 - q.y) * k; q.z -= q.z * k;
        }
        if (q.z > -0.5 && q.z - move < 0.5 && Math.abs(q.x - p.x) < 0.9 && Math.abs(q.y - p.y - 0.9) < 1.3) {
          if (e.key === 'coin') coins++; else power = e.key;
          for (let k = 0; k < 8; k++) spark(q, rnd(-3, 3), rnd(-1, 4), rnd(-3, 3));
          remove(pickups, i);
        } else if (q.z > 8) remove(pickups, i);
      }
      return { coins, power, hit };
    },
    update(dt, speed) {
      time += dt;
      for (const [g, v] of cars) { g.position.z += v * dt; if (g.position.z > 20) g.position.z -= 180; if (g.position.z < -160) g.position.z += 180; }
      for (let i = 2; i < dust.length; i += 3) { dust[i] += (speed * 1.2 + 1.5) * dt; if (dust[i] > 5) dust[i] -= 95; }
      dustGeo.attributes.position.needsUpdate = true;
      signs.forEach((m, i) => (m.material.opacity = 0.84 + 0.16 * Math.sin(time * 2 + i)));
      for (const s of sparks) if (s.t > 0) {
        s.t -= dt; s.m.position.addScaledVector(s.v, dt); s.m.scale.setScalar(s.size * Math.max(0, s.t / s.life)); s.m.visible = s.t > 0;
      }
    },
    setQuality(ultra) { extra.forEach(o => (o.visible = ultra)); dustGeo.setDrawRange(0, ultra ? 900 : 150); }
  };
}
