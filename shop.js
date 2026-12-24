// Maps, runners, coin bank and shop. Progress is cached on this device until Supabase is connected.
const map = (id, name, price, sky, road, neon, dark, gate, tall, fall) => ({ id, name, price, sky, road, neon, dark, gate, tall, fall });
export const MAPS = [
  map('red', 'Red Neon', 0, '#1c0307', '#16060a', ['#ff2a2a', '#ff7a00', '#ff0055'], '#3a1018', 4, 1, -1.2),        // rising embers
  map('green', 'Green Neon', 100, '#03160d', '#06140d', ['#2bff88', '#b6ff00', '#00d9a3'], '#0f3322', 8, 0.8, 6),   // digital rain
  map('black', 'Black Neon', 250, '#000000', '#0b0b10', ['#dfe6ff', '#6d789a', '#9aa4c8'], '#121218', 3, 1.4, 0),
  map('pink', 'Pink Neon', 450, '#270a24', '#1e0a1e', ['#ff4fd8', '#ffa3ea', '#ff2b88'], '#4a1540', 32, 0.75, 0.8), // petals
  map('blue', 'Blue Neon', 700, '#020c2e', '#06102c', ['#00b7ff', '#3b6bff', '#7df9ff'], '#0f2466', 6, 1.15, 14),   // rain
  map('purple', 'Purple Neon', 1000, '#160534', '#120828', ['#b44bff', '#7a3bff', '#e07bff'], '#2c1460', 5, 1.25, -0.5),
  { ...map('rainbow', 'Neon Rainbow', 2000, '#090318', '#0d0a1a', ['#ff004c', '#00ff95', '#2f7bff'], '#241a48', 12, 1.3, -2.5), rainbow: true }
];
const runner = (id, name, price, suit, neon, parts) => ({ id, name, price, suit, neon, parts });
export const RUNNERS = [
  runner('red', 'Red Runner', 0, '#2b070c', '#ff2a2a', ['pads']),
  runner('green', 'Green Ghost', 150, '#062014', '#2bff88', ['pack']),
  runner('black', 'Black Blade', 300, '#07070a', '#cfd8ff', ['crest', 'pads']),
  runner('pink', 'Pink Pulse', 500, '#2a0a24', '#ff4fd8', ['halo']),
  runner('blue', 'Blue Volt', 800, '#071538', '#00b7ff', ['pack', 'crest']),
  runner('purple', 'Purple Phantom', 1200, '#170830', '#b44bff', ['fins', 'pads']),
  { ...runner('rainbow', 'Prism Legend', 2500, '#0c0c18', '#ff004c', ['fins', 'halo', 'crest', 'pads', 'pack']), rainbow: true }
];
const ALL = { map: MAPS, runner: RUNNERS }, KEY = 'nr.bank';
export const bank = { coins: 0, map: 'red', runner: 'red', owned: { map: ['red'], runner: ['red'] } };
try { Object.assign(bank, JSON.parse(localStorage.getItem(KEY)) || {}); } catch {}
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(bank)); } catch {} };
export const chosen = kind => ALL[kind].find(i => i.id === bank[kind]) || ALL[kind][0];
export function earn(n) { bank.coins += Math.max(0, Math.floor(n) || 0); save(); }
function buy(kind, id) {
  const item = ALL[kind].find(i => i.id === id);
  if (!item || bank.owned[kind].includes(id) || bank.coins < item.price) return false;
  bank.coins -= item.price; bank.owned[kind].push(id); bank[kind] = id; save(); return true;
}

export function initShop(preview) {
  const $ = s => document.querySelector(s);
  let kind = 'runner', pick = bank.runner;
  const item = () => ALL[kind].find(i => i.id === pick);
  function render(msg = '') {
    document.querySelectorAll('.coins').forEach(e => (e.textContent = '◉ ' + bank.coins));
    $('#cards').innerHTML = ALL[kind].map(i => {
      const [a, b] = kind === 'map' ? [i.neon[0], i.neon[1]] : [i.neon, i.suit];
      const status = bank[kind] === i.id ? 'Selected ✓' : bank.owned[kind].includes(i.id) ? 'Owned' : '🔒 ◉ ' + i.price;
      return `<button class="card${i.id === pick ? ' on' : ''}${i.rainbow ? ' rb' : ''}" data-card="${i.id}" style="--a:${a};--b:${b}">${i.name}<small>${status}</small></button>`;
    }).join('');
    $('#act').textContent = bank[kind] === pick ? 'Selected ✓' : bank.owned[kind].includes(pick) ? 'Select' : 'Unlock for ◉ ' + item().price;
    $('#note').textContent = msg;
  }
  addEventListener('click', e => {
    const b = e.target.closest('button');
    if (!b) return;
    const d = b.dataset;
    if (d.shop) { kind = d.shop; pick = bank[kind]; $('#shopTitle').textContent = kind === 'map' ? 'Maps' : 'Runners'; render(); }
    else if (d.card) { pick = d.card; preview(kind, item()); render(); }
    else if (b.id === 'act') {
      if (bank.owned[kind].includes(pick)) { bank[kind] = pick; save(); render(item().name + ' selected'); }
      else if (buy(kind, pick)) render('Unlocked: ' + item().name + '!');
      else render(`You need ◉ ${item().price - bank.coins} more`);
    } else if (b.id === 'shopBack') for (const k of ['map', 'runner']) preview(k, chosen(k));
  });
  render();
  return render;
}
