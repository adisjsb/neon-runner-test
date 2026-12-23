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
  model.traverse(o => {
    if (!o.isMesh) return;
    o.frustumCulled = false;
    o.material = new THREE.MeshStandardMaterial(/joint/i.test(o.name)
      ? { color: 0x061226, emissive: 0x00f0ff, emissiveIntensity: 0.9 }
      : { color: 0xc4ccff, metalness: 0.5, roughness: 0.32, emissive: 0x1d1658 });
  });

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
    root, mixer, failed,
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
