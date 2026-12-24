import * as THREE from 'three';
import { FBXLoader } from 'three/addons/loaders/FBXLoader.js';

// GitHub Pages is case-sensitive: "slide.fbx" really is lowercase.
const FILES = { run: 'Robot.fbx', idle: 'Idle.fbx', jump: 'Jump.fbx', slide: 'slide.fbx' };
const TOTAL_BYTES = 3473152;

// The game moves the robot, so remove travel baked into the clips
// (slide.fbx carries the hips 6.7 m forward, Jump.fbx lifts them).
function inPlace(source, name) {
  const clip = source.clone();
  for (const t of clip.tracks) {
    if (!t.name.endsWith('Hips.position')) continue;
    const v = t.values, [x, y, z] = v;
    for (let i = 0; i < v.length; i += 3) {
      v[i] = x; v[i + 2] = z;
      if (name === 'jump') v[i + 1] = Math.min(v[i + 1], y);
    }
  }
  return clip;
}

export async function loadPlayer(onProgress) {
  const loader = new FBXLoader(), done = {}, names = Object.keys(FILES);
  const results = await Promise.allSettled(names.map(n => loader.loadAsync('./' + FILES[n], e => {
    done[n] = e.loaded;
    onProgress(Math.min(1, Object.values(done).reduce((a, b) => a + b, 0) / TOTAL_BYTES));
  })));
  if (results[0].status === 'rejected') throw new Error('Robot.fbx failed: ' + (results[0].reason?.message || results[0].reason));

  const model = results[0].value;
  model.scale.setScalar(0.0105);
  // Cyber suit: dark armour with glowing seams, plus gear bolted to the skeleton so it follows every animation
  const neon = new THREE.Color(0xff2a2a);
  const suit = new THREE.MeshStandardMaterial({ metalness: 0.2, roughness: 0.4 });
  suit.onBeforeCompile = s => {
    s.uniforms.uNeon = { value: neon };
    s.vertexShader = 'varying vec3 vP;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvP = position;');
    s.fragmentShader = 'uniform vec3 uNeon;\nvarying vec3 vP;\n' + s.fragmentShader.replace('#include <emissivemap_fragment>',
      `#include <emissivemap_fragment>
      float seam = step(0.91, fract(vP.y / 24.0)) + step(abs(abs(vP.x) - 8.0), 0.8) + step(0.88, fract(abs(vP.x) / 22.0)) * step(24.0, abs(vP.x));
      totalEmissiveRadiance += uNeon * min(seam, 1.0);`);
  };
  const joint = new THREE.MeshStandardMaterial({ color: 0x08080e, metalness: 0.8, roughness: 0.3 });
  joint.emissive = neon; joint.emissiveIntensity = 0.35;
  model.traverse(o => {
    if (!o.isMesh) return;
    o.frustumCulled = false;
    o.material = /joint/i.test(o.name) ? joint : suit;
  });
  const armour = new THREE.MeshStandardMaterial({ color: 0x10121e, metalness: 0.8, roughness: 0.25 });
  const light = new THREE.MeshBasicMaterial(); light.color = neon;
  const gear = {}, B = (w, h, d) => new THREE.BoxGeometry(w, h, d), T = r => new THREE.TorusGeometry(r, 1.1, 6, 24);
  const part = (key, bone, geo, mat, x, y, z, rx = 0, rz = 0) => {
    const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.set(rx, 0, rz);
    model.getObjectByName('mixamorig' + bone)?.add(m); (gear[key] ||= []).push(m);
  };
  part('base', 'Head', new THREE.SphereGeometry(11, 20, 12, 0, Math.PI * 2, 0, Math.PI * 0.55), armour, 0, 10, 0);
  part('base', 'Head', B(16, 3.4, 4), light, 0, 8, 10);                          // visor
  part('base', 'Spine2', B(8, 8, 3), light, 0, 8, 12, 0, Math.PI / 4);           // chest core
  for (const side of ['Left', 'Right']) {
    const s = side === 'Left' ? 1 : -1;
    part('base', side + 'Leg', T(7.5), light, 0, 32, 0, Math.PI / 2);            // boot rings
    part('pads', side + 'Arm', B(13, 14, 13), armour, 0, 5, 0);
    part('pads', side + 'Arm', T(8), light, 0, 12, 0, Math.PI / 2);
    part('fins', 'Spine2', B(2, 34, 7), light, 11 * s, 12, -17, 0, -0.6 * s);
    part('pack', 'Spine2', B(2.5, 18, 2), light, 5 * s, 0, -18);
  }
  part('pack', 'Spine2', B(19, 23, 8), armour, 0, 0, -13);
  part('crest', 'Head', B(2.4, 7, 19), light, 0, 21, -1);
  part('halo', 'Head', T(13), light, 0, 27, 0, Math.PI / 2);

  const root = new THREE.Group(); root.add(model);
  const mixer = new THREE.AnimationMixer(model), actions = {}, failed = [];
  names.forEach((name, i) => {
    // Robot.fbx also holds an empty "Take 001" clip: take the one with most tracks.
    const best = (results[i].value?.animations || []).reduce((a, b) => (b.tracks.length > (a?.tracks.length || 0) ? b : a), null);
    if (!best) { failed.push(FILES[name]); return; }
    const a = actions[name] = mixer.clipAction(inPlace(best, name));
    if (name === 'jump' || name === 'slide') { a.setLoop(THREE.LoopOnce, 1); a.clampWhenFinished = true; }
  });

  let current;
  return {
    root, mixer, failed, neon,
    setSkin(def) {
      this.rainbow = def.rainbow; neon.set(def.neon); suit.color.set(def.suit).lerp(neon, 0.35); suit.emissive.copy(suit.color).multiplyScalar(0.5);
      for (const key in gear) gear[key].forEach(m => (m.visible = key === 'base' || def.parts.includes(key)));
    },
    tick() { if (this.rainbow) neon.setHSL((performance.now() / 4000) % 1, 1, 0.55); },
    has: n => !!actions[n],
    duration: n => actions[n]?.getClip().duration || 1,
    current: () => Object.keys(actions).find(n => actions[n] === current),
    play(name, { fade = 0.15, time = 0, speed = 1 } = {}) {
      const a = actions[name] || actions.run;
      if (!a) return;
      if (a === current && a.loop === THREE.LoopRepeat) { a.timeScale = speed; return; }
      a.reset().play(); a.time = time; a.timeScale = speed;
      if (current && current !== a) { current.fadeOut(fade); a.fadeIn(fade); }
      current = a;
    }
  };
}
