// All sounds are synthesised here, so there are no audio files or licences to manage.
let ac, timer, step = 0;

function tone(freq, dur, type = 'sine', vol = 0.15, to = freq, delay = 0) {
  const t = ac.currentTime + delay, o = ac.createOscillator(), g = ac.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, t); o.frequency.exponentialRampToValueAtTime(to, t + dur);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  o.connect(g).connect(ac.destination); o.start(t); o.stop(t + dur);
}
const FX = {
  tap: () => tone(700, 0.07, 'square', 0.07, 1100),
  menu: () => tone(420, 0.2, 'sine', 0.12, 900),
  swipe: () => tone(300, 0.09, 'triangle', 0.1, 620),
  coin: () => { tone(1200, 0.07, 'square', 0.05); tone(1800, 0.12, 'square', 0.05, 1800, 0.06); },
  power: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.15, 'triangle', 0.14, f, i * 0.06)),
  jump: () => tone(240, 0.25, 'sawtooth', 0.08, 800),
  slide: () => tone(520, 0.3, 'sawtooth', 0.08, 90),
  hit: () => { tone(180, 0.4, 'sawtooth', 0.25, 40); tone(90, 0.5, 'square', 0.18, 30); },
  over: () => [392, 311, 262, 196].forEach((f, i) => tone(f, 0.3, 'triangle', 0.16, f, 0.25 + i * 0.18))
};

export const audio = {
  on: true,
  unlock() { ac ||= new (window.AudioContext || window.webkitAudioContext)(); if (ac.state === 'suspended') ac.resume(); },
  sfx(name) { if (ac && this.on) FX[name](); },
  hidden(h) { if (ac) h ? ac.suspend() : ac.resume(); },
  music(play) {
    clearInterval(timer);
    if (!play) return;
    timer = setInterval(() => {
      if (!ac || ac.state !== 'running') return;
      const root = [55, 55, 65.4, 49][(step >> 3) % 4];
      if (step % 2 === 0) tone(root * 2, 0.17, 'sawtooth', 0.05);
      tone(root * [4, 6, 8, 12, 8, 6][step % 6], 0.1, 'square', 0.02);
      if (step % 4 === 0) tone(140, 0.12, 'sine', 0.2, 45);
      step++;
    }, 135);
  }
};
