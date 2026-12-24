import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { createWorld, LANES } from './world.js';
import { loadPlayer } from './player.js';
import { audio } from './audio.js';
import { chosen, earn, initShop } from './shop.js';

const $ = s => document.querySelector(s), $$ = s => document.querySelectorAll(s);
const load = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
const save = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} };
const weak = (navigator.deviceMemory || 8) <= 4 || (navigator.hardwareConcurrency || 8) <= 4;
const cfg = { music: true, sfx: true, vib: true, sens: 5, gfx: weak ? 'light' : 'ultra', ...load('nr.cfg', {}) };
let scores = load('nr.scores', []);

const renderer = new THREE.WebGLRenderer({ canvas: $('#c'), antialias: true, powerPreference: 'high-performance' });
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(60, 1, 0.1, 280);
const world = createWorld(scene);
world.setTheme(chosen('map'));
const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));
composer.addPass(new UnrealBloomPass(new THREE.Vector2(256, 256), 0.6, 0.45, 0.55));
composer.addPass(new OutputPass());

const glow = (geo, color, o = {}) => { const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color, transparent: true, ...o })); scene.add(m); return m; };
const halo = glow(new THREE.RingGeometry(0.4, 0.5, 32), 0x00f0ff, { opacity: 0.7 });
halo.rotation.x = -Math.PI / 2;
const shield = glow(new THREE.IcosahedronGeometry(1.15, 1), 0x00f0ff, { wireframe: true, opacity: 0.35 });
const magnet = glow(new THREE.TorusGeometry(0.8, 0.04, 6, 32), 0xff2bd6);

let player, state = 'loading', lane = 1, py = 0, vy = 0, slideT = 0, speed = 13, dist = 0, score = 0, coins = 0,
  power = {}, invul = 0, shake = 0, dropSlide = false, swipe = null;

function resize() {
  renderer.setSize(innerWidth, innerHeight, false);
  composer.setSize(innerWidth, innerHeight);
  camera.aspect = innerWidth / innerHeight;
  camera.fov = camera.aspect < 1 ? 74 : 60;   // wider view when upright, so all three lanes fit
  camera.updateProjectionMatrix();
}
function applyGfx() {
  const ultra = cfg.gfx === 'ultra', ratio = Math.min(devicePixelRatio, ultra ? 1.5 : 1);
  renderer.setPixelRatio(ratio); composer.setPixelRatio(ratio); world.setQuality(ultra); resize();
}
function show(id) {
  $$('.screen').forEach(s => s.classList.toggle('on', s.id === id));
  $('#hud').hidden = !(state === 'play' || state === 'pause');
  $('#power').hidden = state === 'pause';
}
function labels() {
  $$('.gfx').forEach(b => (b.textContent = 'Graphics: ' + (cfg.gfx === 'ultra' ? 'Ultra neon' : 'Light')));
  $$('[data-tog]').forEach(b => (b.textContent = { music: 'Music', sfx: 'Effects', vib: 'Vibration' }[b.dataset.tog] + (cfg[b.dataset.tog] ? ': on' : ': off')));
  $('#snd').textContent = 'Sound: ' + (cfg.music || cfg.sfx ? 'on' : 'off');
  $('#rec').textContent = 'Recommended for this phone: ' + (weak ? 'Light' : 'Ultra neon');
}
function goFull() {
  // No orientation lock: the phone can be held either way
  if (!document.fullscreenElement) document.documentElement.requestFullscreen?.({ navigationUI: 'hide' }).catch(() => {});
}
const run = () => player.play('run', { speed: 0.85 + speed / 80 });

function reset(to) {
  lane = 1; py = vy = slideT = dist = score = coins = invul = shake = 0; speed = 13; power = {}; dropSlide = false;
  state = to; world.reset(to === 'play');
  player.root.position.set(0, 0, 0); player.root.scale.y = 1;
  player.root.rotation.set(0, to === 'play' ? Math.PI : -0.35, 0);   // face away in game, toward you in the menu
}
let refreshShop;
const reward = () => coins + Math.floor(dist / 100);   // pickups plus 1 per 100 m
function preview(kind, item) {
  if (kind === 'map') world.setTheme(item); else { player.setSkin(item); }
  $('#c').animate([{ opacity: 0.15 }, { opacity: 1 }], 450);
}
function record() {   // runs once per finished or abandoned run
  earn(reward()); refreshShop();
  const s = Math.floor(score);
  if (s > 0) { scores = [...scores, s].sort((a, b) => b - a).slice(0, 5); save('nr.scores', scores); }
}
const act = {
  start() { if (state === 'pause') record(); reset('play'); show(null); run(); goFull(); audio.music(cfg.music); },
  pause() { if (state !== 'play') return; state = 'pause'; show('pause'); audio.music(false); },
  resume() { if (state !== 'pause') return; state = 'play'; show(null); goFull(); audio.music(cfg.music); },
  home() { if (state === 'pause') record(); reset('menu'); show('menu'); player.play('idle'); audio.music(cfg.music); },
  gfx() { cfg.gfx = cfg.gfx === 'ultra' ? 'light' : 'ultra'; applyGfx(); },
  sound() { cfg.music = cfg.sfx = !(cfg.music || cfg.sfx); audio.on = cfg.sfx; audio.music(cfg.music); }
};

const AIR = 0.75, HEIGHT = 1.7, GRAVITY = 8 * HEIGHT / AIR / AIR;
function steer(d) { const n = Math.max(0, Math.min(2, lane + d)); if (n !== lane) { lane = n; audio.sfx('swipe'); } }
function jump() {
  if (py > 0) return;
  slideT = 0; py = 0.001; vy = 4 * HEIGHT / AIR;
  player.play('jump', { fade: 0.08, time: 0.42, speed: 0.72 / AIR });   // 0.42s-1.14s is the airborne part
  audio.sfx('jump');
}
function slide() {
  if (py > 0) { vy = -14; dropSlide = true; return; }
  slideT = 0.85;
  player.play('slide', { fade: 0.1, speed: player.duration('slide') / 0.95 });
  audio.sfx('slide');
}

const pop = s => $(s).animate([{ transform: 'scale(1.35)', color: '#00f0ff' }, { transform: 'scale(1)' }], 220);
const set = (s, v) => { const el = $(s); if (el.innerHTML !== String(v)) el.innerHTML = v; };

function over() {
  state = 'over'; py = 0; player.root.position.y = 0;
  const s = Math.floor(score);
  record();
  audio.music(false); audio.sfx('over'); player.play('idle', { fade: 0.25 });
  $('#final').textContent = `Score ${s} · +${reward()} coins · Best ${scores[0]}`;
  setTimeout(() => { if (state === 'over') show('over'); }, 700);
}

function step(dt) {
  speed = Math.min(32, speed + dt * 0.3);
  const move = speed * dt, r = player.root.position;
  if (py > 0) {
    vy -= GRAVITY * dt; py += vy * dt;
    if (py <= 0) { py = vy = 0; if (dropSlide) { dropSlide = false; slide(); } else run(); }
  } else if (slideT > 0 && (slideT -= dt) <= 0) run();
  r.x += (LANES[lane] - r.x) * Math.min(1, dt * 14); r.y = py;
  player.root.rotation.z = (LANES[lane] - r.x) * 0.06;
  player.root.scale.y = slideT > 0 && !player.has('slide') ? 0.5 : 1;
  for (const k in power) if ((power[k] -= dt) <= 0) delete power[k];
  invul -= dt; dist += move;

  const ev = world.advance(move, dt, { x: r.x, y: py, h: slideT > 0 ? 0.8 : 1.75, magnet: power.magnet > 0, speed, dist });
  score += (move + ev.coins * 10) * (power.x2 > 0 ? 2 : 1);
  if (ev.coins) { coins += ev.coins; audio.sfx('coin'); pop('#coins'); }
  if (ev.power) { power[ev.power] = { shield: Infinity, magnet: 8, x2: 10 }[ev.power]; audio.sfx('power'); pop('#score'); }
  if (ev.hit && invul <= 0) {
    shake = 0.35; audio.sfx('hit'); if (cfg.vib) navigator.vibrate?.(90);
    $('#flash').animate([{ opacity: 1 }, { opacity: 0 }], 450);
    if (power.shield) { delete power.shield; invul = 1; world.clear(ev.hit); } else over();
  }
  if (cfg.gfx === 'ultra') world.spark({ x: r.x + Math.random() * 0.4 - 0.2, y: py + 0.12, z: 0.3 }, 0, 0.5, speed * 0.3, 0.25, 0.08);
  set('#score', Math.floor(score)); set('#coins', coins); set('#best', Math.max(scores[0] || 0, Math.floor(score)));
  set('#power', Object.entries(power).map(([k, v]) => `<span>${{ shield: 'Shield', magnet: 'Magnet', x2: '×2 score' }[k]}${v < 99 ? ' ' + Math.ceil(v) + 's' : ''}</span>`).join(''));
}

const clock = new THREE.Clock(), look = new THREE.Vector3(-1.25, 1, 0), want = new THREE.Vector3(), aim = new THREE.Vector3();
renderer.setAnimationLoop(() => {                       // the only game loop
  const dt = Math.min(clock.getDelta(), 0.05);
  if (player && state !== 'pause') {
    if (state === 'play') step(dt);
    player.mixer.update(dt); player.tick(); halo.material.color.copy(player.neon); world.update(dt, state === 'play' ? speed : 0);
    const p = player.root.position, playing = state === 'play' || state === 'over';
    halo.position.set(p.x, 0.02, 0); halo.scale.setScalar(1 - p.y * 0.3);
    shield.position.set(p.x, p.y + 0.95, 0); shield.visible = !!power.shield; shield.rotation.y += dt * 2;
    magnet.position.set(p.x, p.y + 1, 0); magnet.visible = power.magnet > 0; magnet.rotation.x += dt * 4;
    const tall = camera.aspect < 1;
    if (playing) {
      want.set(p.x * (tall ? 0.55 : 0.7), (tall ? 4.4 : 3.1) + p.y * 0.35, tall ? 6.6 : 4.8);
      aim.set(p.x * (tall ? 0.45 : 0.6), (tall ? 0.8 : 1.1) + p.y * 0.25, -5);
    } else if (tall) { want.set(0, 1.45, 3.7); aim.set(0, 0.75, 0); }
    else { want.set(-1.1, 1.4, 3.3); aim.set(-1.25, 1, 0); }
    const k = 1 - Math.exp(-dt * (playing ? 3 + cfg.sens : 4));
    camera.position.lerp(want, k); look.lerp(aim, k);
    camera.position.x += (Math.random() - 0.5) * shake; camera.position.y += (Math.random() - 0.5) * shake; shake *= Math.exp(-6 * dt);
    camera.lookAt(look);
  }
  cfg.gfx === 'ultra' ? composer.render() : renderer.render(scene, camera);
});

addEventListener('click', e => {
  const b = e.target.closest('button');
  if (!b || !player) return;
  const { act: a, go, tog } = b.dataset;
  audio.unlock(); audio.sfx(go ? 'menu' : 'tap');
  if (a) act[a]();
  if (tog) { cfg[tog] = !cfg[tog]; audio.on = cfg.sfx; if (tog === 'music') audio.music(cfg.music); }
  if (go) show(go);
  if (go === 'scores') $('#top').innerHTML = scores.map(s => `<li>${s}</li>`).join('') || 'No runs yet. Start a game to set one.';
  save('nr.cfg', cfg); labels();
});
addEventListener('pointerdown', e => {
  const b = e.target.closest('button');
  swipe = b ? null : [e.clientX, e.clientY];
  if (!b) return;
  const r = b.getBoundingClientRect(), i = document.createElement('i');
  i.className = 'ripple'; i.style.left = e.clientX - r.left + 'px'; i.style.top = e.clientY - r.top + 'px';
  b.append(i); setTimeout(() => i.remove(), 500);
});
addEventListener('pointermove', e => {
  if (!swipe || state !== 'play') return;
  const dx = e.clientX - swipe[0], dy = e.clientY - swipe[1];
  if (Math.max(Math.abs(dx), Math.abs(dy)) < 26) return;
  swipe = null;
  if (Math.abs(dx) > Math.abs(dy)) steer(Math.sign(dx)); else if (dy < 0) jump(); else slide();
});
addEventListener('pointerup', () => { swipe = null; audio.unlock(); });
addEventListener('keydown', e => {
  if (e.key === 'Escape' || e.key === 'p') return state === 'pause' ? act.resume() : act.pause();
  if (state === 'play') ({ ArrowLeft: () => steer(-1), ArrowRight: () => steer(1), ArrowUp: jump, ArrowDown: slide })[e.key]?.();
});
addEventListener('contextmenu', e => e.preventDefault());
addEventListener('resize', resize);
document.addEventListener('visibilitychange', () => { if (document.hidden) act.pause(); audio.hidden(document.hidden); });
// Turning the phone mid-run pauses, so you can get your grip and tap Resume
matchMedia('(orientation: portrait)').addEventListener('change', () => act.pause());
$('#sens').value = cfg.sens;
$('#sens').oninput = e => { cfg.sens = +e.target.value; save('nr.cfg', cfg); };
$('#retry').onclick = () => location.reload();

audio.on = cfg.sfx; applyGfx(); labels();
loadPlayer(f => ($('#prog').style.width = f * 100 + '%')).then(p => {
  player = p; scene.add(p.root); preview('runner', chosen('runner')); refreshShop = initShop(preview); reset('menu'); p.play('idle'); camera.position.set(-1.1, 1.4, 3.3); show('menu'); audio.music(cfg.music);
  if (p.failed.length) $('#warn').textContent = `${p.failed.join(', ')} did not load, so the run pose is used instead.`;
}).catch(e => {
  console.error(e);
  $('#msg').textContent = e.message + '. Check that the FBX files are next to index.html.'; $('#retry').hidden = false;
});
