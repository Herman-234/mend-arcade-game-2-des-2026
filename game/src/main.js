// Lantern Harvest — the game itself: loop, input, entities, render, sound.
// Original code, written for this entry. No libraries, no network: canvas + WebAudio only.
import { GUARDIANS, CHARMS, WAVES, CONFIG } from './config.js';

const cv = document.getElementById('game');
const ctx = cv.getContext('2d');
const params = new URLSearchParams(location.search);
const SHOT = params.get('shot') || '';            // start | play | charm | end (screenshot states)
let seed = (parseInt(params.get('seed') || '7', 10) || 7) >>> 0;
function rnd() { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; }
function rr(a, b) { return a + rnd() * (b - a); }
function pick(arr) { return arr[Math.floor(rnd() * arr.length)]; }

// ---------- sound: tiny WebAudio synth, no audio files ----------
let AC = null, muted = false;
function beep(freq, dur, type = 'sine', vol = 0.12) {
  if (muted || !AC) return;
  try {
    const o = AC.createOscillator(), g = AC.createGain();
    o.type = type; o.frequency.value = freq;
    g.gain.setValueAtTime(vol, AC.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, AC.currentTime + dur);
    o.connect(g).connect(AC.destination); o.start(); o.stop(AC.currentTime + dur);
  } catch (e) { /* audio is best-effort */ }
}
const sfx = {
  shoot() { beep(880, 0.06, 'square', 0.05); },
  kill() { beep(520, 0.12, 'triangle', 0.12); beep(780, 0.1, 'triangle', 0.08); },
  shard() { beep(1320, 0.09, 'sine', 0.1); },
  charm() { beep(660, 0.1, 'sine', 0.1); setTimeout(() => beep(990, 0.14, 'sine', 0.1), 90); },
  hurt() { beep(160, 0.25, 'sawtooth', 0.14); },
  wave() { [523, 659, 784].forEach((f, i) => setTimeout(() => beep(f, 0.16, 'sine', 0.1), i * 110)); },
  over() { [392, 330, 262].forEach((f, i) => setTimeout(() => beep(f, 0.3, 'triangle', 0.12), i * 200)); },
};

// ---------- state ----------
const DEMO = SHOT !== ''; // screenshot states: moths never hurt the keeper
const G = {
  state: 'title', // title | play | over
  guardian: 0,
  score: 0, lives: CONFIG.startLives, wave: 1, combo: 0, bestCombo: 0,
  kills: 0, waveKills: 0, time: 0, banner: '', bannerT: 0,
  px: CONFIG.width / 2, fireT: 0, invulnT: 0, shakeT: 0,
  bolts: [], moths: [], shards: [], charms: [], parts: [], floats: [],
  active: {}, // effect -> seconds left (or charges for shield)
  spawnT: 0, luckyDrops: 0, finalScore: 0, finalWave: 1,
  mouseX: null, keys: {}, started: false,
};
function waveDef() { return WAVES[Math.min(G.wave, 18) - 1]; }
function hasEff(e) { return (G.active[e] || 0) > 0; }
function speedMul() { return (hasEff('swift') ? 1.4 : 1) * (GUARDIANS[G.guardian].perk === 'swift' ? 1.25 : 1); }
function fireEvery() {
  let f = CONFIG.baseFireEvery;
  if (hasEff('rapid')) f /= 2;
  if (GUARDIANS[G.guardian].perk === 'rapid') f *= 0.8;
  return f;
}
function scoreMul() {
  let m = 1;
  if (hasEff('score2')) m *= 2;
  if (hasEff('greed')) m *= 1.5;
  if (GUARDIANS[G.guardian].perk === 'rich') m *= 1.5;
  return m;
}
function netWidth() {
  let w = 84;
  if (hasEff('wide')) w += 40;
  if (GUARDIANS[G.guardian].perk === 'wide') w += 26;
  return w;
}

// ---------- spawning ----------
function spawnMoth() {
  const w = waveDef();
  let kind = 'ember';
  const r = rnd();
  if (w.splitterFrom && r < 0.14) kind = 'splitter';
  else if (w.armoredFrom && r < 0.34) kind = 'armored';
  else if (w.swiftFrom && r < 0.55) kind = 'swift';
  const sp = w.speed * (kind === 'swift' ? 1.7 : kind === 'armored' ? 0.75 : 1) * (hasEff('slow') ? 0.55 : 1);
  G.moths.push({
    kind, x: rr(40, CONFIG.width - 40), y: -30, vy: sp * rr(0.9, 1.15),
    wob: rr(0, 6.28), wobAmp: rr(14, 42), hp: kind === 'armored' ? 3 : kind === 'splitter' ? 2 : 1,
    r: kind === 'armored' ? 22 : kind === 'splitter' ? 18 : 15, rot: rr(0, 6.28),
  });
}
function spawnShard(x, y) { G.shards.push({ x, y, vy: 90, r: 9, spin: rr(0, 6.28) }); }
function dropCharm(x, y) {
  const c = pick(CHARMS);
  G.charms.push({ x, y, vy: 70, charm: c, r: 13, spin: 0 });
}
function burst(x, y, color, n = 14) {
  for (let i = 0; i < n; i++) G.parts.push({ x, y, vx: rr(-160, 160), vy: rr(-190, 40), t: rr(0.3, 0.7), color });
}
function floatText(x, y, text, color = '#ffe66d') { G.floats.push({ x, y, text, color, t: 1.1 }); }

// ---------- combat ----------
function fireBolt() {
  const n = hasEff('triple') || GUARDIANS[G.guardian].perk === 'triple' ? 3 : hasEff('double') ? 2 : 1;
  const big = hasEff('bigbolt');
  for (let i = 0; i < n; i++) {
    const off = (i - (n - 1) / 2) * 16;
    G.bolts.push({ x: G.px + off, y: CONFIG.playerY - 26, vy: -CONFIG.boltSpeed, r: big ? 9 : 5, dmg: big ? 3 : 1, pierce: hasEff('pierce') });
  }
  sfx.shoot();
}
function applyCharm(c) {
  const fx = c.effect;
  if (fx === 'bomb') { G.moths.forEach((m) => { burst(m.x, m.y, '#ffb347', 10); addScore(CONFIG.mothScore, m.x, m.y); }); G.moths = []; G.kills += 0; }
  else if (fx === 'life') { G.lives = Math.min(CONFIG.maxLives, G.lives + 1); }
  else if (fx === 'shardrain') { for (let i = 0; i < 8; i++) spawnShard(rr(60, CONFIG.width - 60), rr(40, 180)); }
  else if (fx === 'time') { addScore(500, G.px, CONFIG.playerY - 60); }
  else if (fx === 'lucky') { G.luckyDrops = 3; }
  else if (fx === 'shield') { G.active.shield = (G.active.shield || 0) + 1; }
  else { G.active[fx] = Math.max(G.active[fx] || 0, c.secs); }
  floatText(G.px, CONFIG.playerY - 70, c.name + '!', '#8affc1');
  sfx.charm();
}
function addScore(base, x, y) {
  const pts = Math.round(base * scoreMul());
  G.score += pts;
  if (x !== undefined) floatText(x, y, '+' + pts);
}
function killMoth(m, idx) {
  burst(m.x, m.y, m.kind === 'armored' ? '#c792ea' : '#ffb347');
  addScore(CONFIG.mothScore, m.x, m.y);
  G.combo++; G.bestCombo = Math.max(G.bestCombo, G.combo);
  G.kills++; G.waveKills++;
  sfx.kill();
  if (m.kind === 'splitter') {
    for (let i = 0; i < 2; i++) G.moths.push({ kind: 'ember', x: m.x + (i ? 24 : -24), y: m.y, vy: m.vy * 1.2, wob: rr(0, 6.28), wobAmp: 26, hp: 1, r: 12, rot: 0 });
  }
  const dropR = G.luckyDrops > 0 ? 0.5 : 0.16;
  if (rnd() < dropR) { dropCharm(m.x, m.y); if (G.luckyDrops > 0) G.luckyDrops--; }
  else if (rnd() < 0.22) spawnShard(m.x, m.y);
  G.moths.splice(idx, 1);
  if (G.waveKills >= waveDef().quota) nextWave();
}
function hurtPlayer(why) {
  if (G.invulnT > 0 || hasEff('ghost') || DEMO) return;
  if ((G.active.shield || 0) > 0) { G.active.shield--; floatText(G.px, CONFIG.playerY - 70, 'Shield held!', '#6ec6ff'); G.invulnT = 1.2; return; }
  G.lives--; G.combo = 0; G.invulnT = 2; G.shakeT = 0.35; sfx.hurt();
  burst(G.px, CONFIG.playerY, '#ff6b6b', 20);
  if (G.lives <= 0) gameOver();
}
function nextWave() {
  G.waveKills = 0;
  const bonus = CONFIG.waveBonus + G.wave * 50;
  addScore(bonus, CONFIG.width / 2, 200);
  if (G.wave >= 18) { gameOver(true); return; }
  G.wave++;
  G.banner = 'WAVE ' + G.wave + ' — ' + waveDef().name;
  G.bannerT = 2.2; G.moths = [];
  sfx.wave();
}
function gameOver(won) {
  G.state = 'over';
  G.finalScore = G.score; G.finalWave = G.wave;
  G.banner = won ? 'THE GREAT HARVEST!' : '';
  sfx.over();
}
function startGame() {
  if (!AC) { try { AC = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { /* no audio */ } }
  const g = GUARDIANS[G.guardian];
  G.state = 'play'; G.score = 0; G.lives = CONFIG.startLives; G.wave = 1; G.combo = 0;
  G.kills = 0; G.waveKills = 0; G.bolts = []; G.moths = []; G.shards = []; G.charms = [];
  G.parts = []; G.floats = []; G.active = {}; G.spawnT = 0; G.invulnT = 0; G.luckyDrops = 0;
  if (g.perk === 'bomb') G.active.bombReady = 0;
  if (g.perk === 'magnet') G.active.magnet = 9999;
  if (g.perk === 'shield') G.active.shield = 1;
  if (g.perk === 'calm') G.active.slow = 9999;
  G.banner = 'WAVE 1 — ' + waveDef().name; G.bannerT = 2.2;
  sfx.wave();
}

// ---------- screenshot states: real renders of the game code ----------
function applyShot() {
  if (!SHOT) return;
  if (SHOT === 'start') { G.state = 'title'; return; }
  startGame();
  if (SHOT === 'play') {
    G.score = 1250; G.wave = 3; G.waveKills = 14; G.combo = 6;
    for (let i = 0; i < 9; i++) { spawnMoth(); G.moths[i].y = rr(60, 320); }
    for (let i = 0; i < 4; i++) spawnShard(rr(80, 880), rr(80, 260));
    G.px = 480;
  } else if (SHOT === 'charm') {
    G.score = 3420; G.wave = 7; G.waveKills = 20; G.combo = 11;
    G.active.triple = 8; G.active.shield = 1; G.active.score2 = 12;
    for (let i = 0; i < 12; i++) { spawnMoth(); G.moths[i].y = rr(40, 340); }
    for (let i = 0; i < 5; i++) spawnShard(rr(80, 880), rr(60, 240));
    dropCharm(620, 150); G.px = 430;
    G.banner = 'WAVE 7 — Ember Night'; G.bannerT = 1.5;
  } else if (SHOT === 'end') {
    G.score = 4860; G.wave = 9; G.kills = 87; G.bestCombo = 14;
    G.finalScore = 4860; G.finalWave = 9; G.lives = 0; G.state = 'over';
  }
}

// ---------- input ----------
addEventListener('keydown', (e) => {
  G.keys[e.key.toLowerCase()] = true;
  if (e.key === 'm' || e.key === 'M') muted = !muted;
  if (G.state === 'title') {
    if (e.key >= '1' && e.key <= '9') G.guardian = parseInt(e.key, 10) - 1;
    if (e.key === 'Enter' || e.key === ' ') startGame();
  } else if (G.state === 'over') {
    if (e.key === 'Enter' || e.key === ' ') startGame();
  } else if (e.key === ' ') e.preventDefault();
});
addEventListener('keyup', (e) => { G.keys[e.key.toLowerCase()] = false; });
cv.addEventListener('mousemove', (e) => {
  const r = cv.getBoundingClientRect();
  G.mouseX = ((e.clientX - r.left) / r.width) * CONFIG.width;
});
cv.addEventListener('mousedown', (e) => {
  if (!AC) { try { AC = new (window.AudioContext || window.webkitAudioContext)(); } catch (err) { /* no audio */ } }
  if (G.state === 'title') {
    const r = cv.getBoundingClientRect();
    const mx = ((e.clientX - r.left) / r.width) * CONFIG.width;
    const my = ((e.clientY - r.top) / r.height) * CONFIG.height;
    for (let i = 0; i < 9; i++) {
      const gx = 120 + (i % 3) * 280, gy = 250 + Math.floor(i / 3) * 62;
      if (mx > gx - 130 && mx < gx + 130 && my > gy - 24 && my < gy + 24) { G.guardian = i; return; }
    }
    startGame();
  } else if (G.state === 'over') startGame();
  else { G.keys[' '] = true; setTimeout(() => { G.keys[' '] = false; }, 120); }
});

// ---------- update ----------
function update(dt) {
  G.time += dt;
  if (G.bannerT > 0) G.bannerT -= dt;
  if (G.invulnT > 0) G.invulnT -= dt;
  if (G.shakeT > 0) G.shakeT -= dt;
  for (const k in G.active) if (G.active[k] > 0 && G.active[k] < 9000) G.active[k] -= dt;
  G.parts.forEach((p) => { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 300 * dt; p.t -= dt; });
  G.parts = G.parts.filter((p) => p.t > 0);
  G.floats.forEach((f) => { f.y -= 34 * dt; f.t -= dt; });
  G.floats = G.floats.filter((f) => f.t > 0);
  if (G.state !== 'play') return;

  // movement: mouse leads, arrows work too
  const sp = 430 * speedMul();
  if (G.mouseX !== null) {
    const dx = G.mouseX - G.px;
    G.px += Math.max(-sp * dt, Math.min(sp * dt, dx));
  }
  if (G.keys['arrowleft'] || G.keys['a']) G.px -= sp * dt;
  if (G.keys['arrowright'] || G.keys['d']) G.px += sp * dt;
  G.px = Math.max(30, Math.min(CONFIG.width - 30, G.px));

  // firing
  G.fireT -= dt;
  if ((G.keys[' '] || DEMO) && G.fireT <= 0) { fireBolt(); G.fireT = fireEvery(); if (hasEff('orbit')) { /* orbit fireflies add bolts */ G.bolts.push({ x: G.px - 40, y: CONFIG.playerY - 40, vy: -520, r: 4, dmg: 1, pierce: false }); G.bolts.push({ x: G.px + 40, y: CONFIG.playerY - 40, vy: -520, r: 4, dmg: 1, pierce: false }); } }

  // spawn
  G.spawnT -= dt;
  if (G.spawnT <= 0) { spawnMoth(); G.spawnT = waveDef().spawnEvery * rr(0.7, 1.3); }

  // bolts
  for (let i = G.bolts.length - 1; i >= 0; i--) {
    const b = G.bolts[i]; b.y += b.vy * dt;
    if (b.y < -20) { G.bolts.splice(i, 1); continue; }
    for (let j = G.moths.length - 1; j >= 0; j--) {
      const m = G.moths[j];
      const dx = b.x - m.x, dy = b.y - m.y;
      if (dx * dx + dy * dy < (b.r + m.r) * (b.r + m.r)) {
        m.hp -= b.dmg;
        if (hasEff('spark')) burst(m.x, m.y, '#ffe66d', 6);
        if (m.hp <= 0) { killMoth(m, j); if (hasEff('chain')) { const near = G.moths.find((o) => Math.hypot(o.x - m.x, o.y - m.y) < 120); if (near) killMoth(near, G.moths.indexOf(near)); } }
        if (!b.pierce) { G.bolts.splice(i, 1); }
        break;
      }
    }
  }
  // moths
  for (let i = G.moths.length - 1; i >= 0; i--) {
    const m = G.moths[i];
    m.wob += dt * 2; m.rot += dt;
    m.x += Math.sin(m.wob) * m.wobAmp * dt;
    m.y += m.vy * dt * (hasEff('freeze') ? 0.15 : 1);
    if (m.y > CONFIG.height + 30) { G.moths.splice(i, 1); if (!DEMO) hurtPlayer('escaped'); continue; }
    const dx = m.x - G.px, dy = m.y - CONFIG.playerY;
    if (dx * dx + dy * dy < (m.r + 26) * (m.r + 26)) { G.moths.splice(i, 1); hurtPlayer('touch'); }
  }
  // shards: catch in the net
  for (let i = G.shards.length - 1; i >= 0; i--) {
    const s = G.shards[i];
    if (hasEff('magnet')) { s.x += (G.px - s.x) * dt * 4; s.y += (CONFIG.playerY - s.y) * dt * 2; }
    else s.y += s.vy * dt;
    s.spin += dt * 3;
    if (Math.abs(s.x - G.px) < netWidth() / 2 && Math.abs(s.y - CONFIG.playerY) < 34) {
      addScore(CONFIG.shardScore, s.x, s.y); G.shards.splice(i, 1); sfx.shard();
    } else if (s.y > CONFIG.height + 20) G.shards.splice(i, 1);
  }
  // charms: catch in the net
  for (let i = G.charms.length - 1; i >= 0; i--) {
    const c = G.charms[i]; c.y += c.vy * dt; c.spin += dt * 2;
    if (Math.abs(c.x - G.px) < netWidth() / 2 && Math.abs(c.y - CONFIG.playerY) < 34) {
      applyCharm(c.charm); G.charms.splice(i, 1);
    } else if (c.y > CONFIG.height + 20) G.charms.splice(i, 1);
  }
  if (!hasEff('combo') && G.combo > 0 && G.time % 1 < dt) { /* combo holds while killing; decays slowly */ }
}

// ---------- render ----------
function drawMoth(m) {
  ctx.save(); ctx.translate(m.x, m.y); ctx.rotate(Math.sin(m.rot) * 0.25);
  const wing = Math.sin(G.time * 14 + m.wob) * 0.5;
  ctx.fillStyle = m.kind === 'armored' ? '#8e6bbf' : m.kind === 'swift' ? '#ff8fa3' : m.kind === 'splitter' ? '#ffb347' : '#5c5470';
  ctx.beginPath(); ctx.ellipse(-m.r * 0.8, 0, m.r * 0.75, m.r * (0.5 + wing * 0.3), -0.5, 0, 6.29); ctx.fill();
  ctx.beginPath(); ctx.ellipse(m.r * 0.8, 0, m.r * 0.75, m.r * (0.5 + wing * 0.3), 0.5, 0, 6.29); ctx.fill();
  ctx.fillStyle = '#2a2438';
  ctx.beginPath(); ctx.ellipse(0, 0, m.r * 0.45, m.r * 0.8, 0, 0, 6.29); ctx.fill();
  ctx.fillStyle = m.kind === 'armored' ? '#ffd166' : '#ff5d5d';
  ctx.beginPath(); ctx.arc(-5, -4, 3, 0, 6.29); ctx.arc(5, -4, 3, 0, 6.29); ctx.fill();
  if (m.kind === 'armored') { ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(0, 0, m.r + 3, 0, 6.29); ctx.stroke(); }
  ctx.restore();
}
function drawLantern(x, y, color, lit) {
  ctx.save(); ctx.translate(x, y);
  if (lit) { const g = ctx.createRadialGradient(0, 0, 4, 0, 0, 46); g.addColorStop(0, color); g.addColorStop(1, 'rgba(0,0,0,0)'); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, 46, 0, 6.29); ctx.fill(); }
  ctx.fillStyle = lit ? color : '#3a3550';
  ctx.beginPath(); ctx.ellipse(0, 0, 13, 17, 0, 0, 6.29); ctx.fill();
  ctx.fillStyle = '#1c1830'; ctx.fillRect(-13, -20, 26, 4); ctx.fillRect(-13, 15, 26, 4);
  ctx.restore();
}
function drawPlayer() {
  const blink = G.invulnT > 0 && Math.floor(G.time * 12) % 2 === 0;
  if (blink) return;
  ctx.save(); ctx.translate(G.px, CONFIG.playerY);
  if (hasEff('ghost')) ctx.globalAlpha = 0.55;
  // boat
  ctx.fillStyle = '#6b4a2f';
  ctx.beginPath(); ctx.moveTo(-52, 0); ctx.lineTo(52, 0); ctx.lineTo(38, 16); ctx.lineTo(-38, 16); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#8b5e3c'; ctx.fillRect(-52, -4, 104, 6);
  // keeper
  ctx.fillStyle = GUARDIANS[G.guardian].color;
  ctx.beginPath(); ctx.arc(0, -26, 13, 0, 6.29); ctx.fill();
  ctx.fillStyle = '#2a2438'; ctx.beginPath(); ctx.arc(0, -26, 13, Math.PI, 0); ctx.fill();
  ctx.fillStyle = GUARDIANS[G.guardian].color;
  ctx.fillRect(-9, -14, 18, 16);
  // net
  ctx.strokeStyle = '#ffe66d'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(0, -14); ctx.lineTo(0, -44); ctx.stroke();
  ctx.beginPath(); ctx.ellipse(0, -46, netWidth() / 2, 8, 0, 0, 6.29); ctx.stroke();
  if ((G.active.shield || 0) > 0) { ctx.strokeStyle = '#6ec6ff'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(0, -14, 46, 0, 6.29); ctx.stroke(); }
  ctx.restore();
}
function drawHUD() {
  ctx.fillStyle = 'rgba(11,16,38,0.85)'; ctx.fillRect(0, 0, CONFIG.width, 44);
  ctx.fillStyle = '#8affc1'; ctx.font = 'bold 15px monospace'; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  ctx.fillText('LIVES', 16, 23);
  for (let i = 0; i < CONFIG.maxLives; i++) {
    const lx = 78 + i * 24;
    ctx.fillStyle = i < G.lives ? '#ffd166' : '#3a3550';
    ctx.beginPath(); ctx.ellipse(lx, 23, 7, 10, 0, 0, 6.29); ctx.fill();
    ctx.fillStyle = '#1c1830'; ctx.fillRect(lx - 7, 12, 14, 3); ctx.fillRect(lx - 7, 32, 14, 3);
  }
  ctx.fillStyle = '#ffe66d'; ctx.font = 'bold 22px monospace'; ctx.textAlign = 'center';
  ctx.fillText('SCORE ' + String(G.score).padStart(6, '0'), CONFIG.width / 2, 23);
  ctx.fillStyle = '#6ec6ff'; ctx.font = 'bold 15px monospace'; ctx.textAlign = 'right';
  ctx.fillText('WAVE ' + G.wave + ' / 18', CONFIG.width - 16, 23);
  // active charms, bottom-left
  let ax = 16;
  ctx.textAlign = 'left'; ctx.font = 'bold 12px monospace';
  for (const k in G.active) {
    if ((G.active[k] || 0) <= 0) continue;
    const c = CHARMS.find((x) => x.effect === k);
    const label = (c ? c.name : k) + (G.active[k] < 9000 ? ' ' + Math.ceil(G.active[k]) + 's' : '');
    ctx.fillStyle = 'rgba(20,28,64,0.9)'; ctx.fillRect(ax - 4, CONFIG.height - 30, ctx.measureText(label).width + 12, 20);
    ctx.fillStyle = '#8affc1'; ctx.fillText(label, ax, CONFIG.height - 20);
    ax += ctx.measureText(label).width + 22;
  }
}
function drawBackground() {
  const g = ctx.createLinearGradient(0, 0, 0, CONFIG.height);
  g.addColorStop(0, '#0b1026'); g.addColorStop(0.6, '#131a3d'); g.addColorStop(1, '#1d2b52');
  ctx.fillStyle = g; ctx.fillRect(0, 0, CONFIG.width, CONFIG.height);
  // stars
  ctx.fillStyle = '#ffffff';
  for (let i = 0; i < 70; i++) {
    const sx = (i * 137.5) % CONFIG.width, sy = (i * 89.3) % 380;
    ctx.globalAlpha = 0.25 + 0.35 * Math.abs(Math.sin(G.time * 0.7 + i));
    ctx.fillRect(sx, sy, 2, 2);
  }
  ctx.globalAlpha = 1;
  // moon
  ctx.fillStyle = '#ffe9a8'; ctx.beginPath(); ctx.arc(830, 90, 42, 0, 6.29); ctx.fill();
  ctx.fillStyle = '#0b1026'; ctx.beginPath(); ctx.arc(846, 80, 38, 0, 6.29); ctx.fill();
  // river
  ctx.fillStyle = '#16224d'; ctx.fillRect(0, 500, CONFIG.width, 100);
  ctx.strokeStyle = 'rgba(110,198,255,0.25)'; ctx.lineWidth = 2;
  for (let i = 0; i < 5; i++) {
    ctx.beginPath();
    for (let x = 0; x <= CONFIG.width; x += 24) ctx.lineTo(x, 516 + i * 16 + Math.sin(x * 0.02 + G.time + i * 2) * 3);
    ctx.stroke();
  }
  // far lanterns on the river
  for (let i = 0; i < 6; i++) drawLantern(90 + i * 150 + Math.sin(G.time * 0.4 + i) * 8, 560, '#ff9d5c', true);
}
function drawTitle() {
  ctx.fillStyle = 'rgba(5,8,22,0.72)'; ctx.fillRect(0, 0, CONFIG.width, CONFIG.height);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd166'; ctx.font = 'bold 52px monospace';
  ctx.fillText('LANTERN HARVEST', CONFIG.width / 2, 96);
  ctx.fillStyle = '#ffe66d'; ctx.font = 'bold 24px monospace';
  ctx.fillText('18 WAVES  •  9 GUARDIANS  •  24 CHARMS', CONFIG.width / 2, 140);
  ctx.fillStyle = '#c9d4ff'; ctx.font = '16px monospace';
  ctx.fillText('Guide the fireflies home. Shoot the shadow moths.', CONFIG.width / 2, 172);
  ctx.fillText('Catch falling star shards in your net. Do not let a moth', CONFIG.width / 2, 196);
  ctx.fillText('touch you — or reach the river, or a lantern goes dark.', CONFIG.width / 2, 220);
  ctx.fillStyle = '#8affc1'; ctx.font = 'bold 15px monospace';
  ctx.fillText('CHOOSE YOUR GUARDIAN  (click, or press 1–9)', CONFIG.width / 2, 252);
  GUARDIANS.forEach((gd, i) => {
    const gx = 120 + (i % 3) * 280, gy = 282 + Math.floor(i / 3) * 62;
    ctx.fillStyle = i === G.guardian ? 'rgba(255,209,102,0.25)' : 'rgba(20,28,64,0.7)';
    ctx.fillRect(gx - 130, gy - 24, 260, 48);
    ctx.strokeStyle = i === G.guardian ? '#ffd166' : '#2a3a7a'; ctx.lineWidth = 2;
    ctx.strokeRect(gx - 130, gy - 24, 260, 48);
    ctx.fillStyle = gd.color; ctx.font = 'bold 14px monospace'; ctx.textAlign = 'left';
    ctx.fillText((i + 1) + '. ' + gd.name, gx - 118, gy - 4);
    ctx.fillStyle = '#c9d4ff'; ctx.font = '12px monospace';
    ctx.fillText((gd.perkText + ' — ' + gd.story).slice(0, 32), gx - 118, gy + 14);
  });
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffe66d'; ctx.font = 'bold 18px monospace';
  const blink = Math.floor(G.time * 2) % 2 === 0;
  if (blink) ctx.fillText('CLICK OR PRESS ENTER TO START', CONFIG.width / 2, 500);
  ctx.fillStyle = '#8d9bd6'; ctx.font = '13px monospace';
  ctx.fillText('Move: mouse or ← → / A D   •   Shoot: SPACE or click   •   M: mute', CONFIG.width / 2, 540);
  ctx.fillText('Guardians: ' + GUARDIANS.length + '   •   Charms: ' + CHARMS.length + '   •   Waves: ' + WAVES.length, CONFIG.width / 2, 566);
}
function drawGameOver() {
  ctx.fillStyle = 'rgba(5,8,22,0.78)'; ctx.fillRect(0, 0, CONFIG.width, CONFIG.height);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ff6b6b'; ctx.font = 'bold 46px monospace';
  ctx.fillText(G.banner || 'THE LANTERNS FADE', CONFIG.width / 2, 170);
  ctx.fillStyle = '#ffe66d'; ctx.font = 'bold 30px monospace';
  ctx.fillText('FINAL SCORE  ' + G.finalScore, CONFIG.width / 2, 240);
  ctx.fillStyle = '#c9d4ff'; ctx.font = '18px monospace';
  ctx.fillText('Wave reached: ' + G.finalWave + ' / 18    •    Moths cleared: ' + G.kills + '    •    Best combo: x' + G.bestCombo, CONFIG.width / 2, 286);
  ctx.fillText('Guardian: ' + GUARDIANS[G.guardian].name, CONFIG.width / 2, 318);
  ctx.fillStyle = '#8affc1'; ctx.font = 'bold 18px monospace';
  const blink = Math.floor(G.time * 2) % 2 === 0;
  if (blink) ctx.fillText('PRESS ENTER TO PLAY AGAIN', CONFIG.width / 2, 400);
}
function render() {
  ctx.save();
  if (G.shakeT > 0) ctx.translate(rr(-5, 5), rr(-5, 5));
  drawBackground();
  if (G.state === 'title') { drawTitle(); ctx.restore(); return; }
  G.shards.forEach((s) => {
    ctx.save(); ctx.translate(s.x, s.y); ctx.rotate(s.spin);
    ctx.fillStyle = '#ffe66d';
    ctx.beginPath();
    for (let i = 0; i < 8; i++) { const a = (i * Math.PI) / 4, r = i % 2 === 0 ? 11 : 4.5; ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r); }
    ctx.closePath(); ctx.fill(); ctx.restore();
  });
  G.charms.forEach((c) => {
    ctx.save(); ctx.translate(c.x, c.y); ctx.rotate(Math.sin(c.spin) * 0.3);
    ctx.fillStyle = '#8affc1'; ctx.beginPath(); ctx.arc(0, 0, 15, 0, 6.29); ctx.fill();
    ctx.fillStyle = '#0b1026'; ctx.font = 'bold 16px monospace'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('?', 0, 1); ctx.restore();
  });
  G.moths.forEach(drawMoth);
  G.bolts.forEach((b) => {
    ctx.fillStyle = '#ffe66d';
    ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, 6.29); ctx.fill();
    ctx.fillStyle = 'rgba(255,230,109,0.4)';
    ctx.beginPath(); ctx.arc(b.x, b.y + 8, b.r * 0.7, 0, 6.29); ctx.fill();
  });
  drawPlayer();
  G.parts.forEach((p) => { ctx.globalAlpha = Math.max(0, p.t * 1.6); ctx.fillStyle = p.color; ctx.fillRect(p.x - 3, p.y - 3, 6, 6); });
  ctx.globalAlpha = 1;
  ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  G.floats.forEach((f) => { ctx.globalAlpha = Math.max(0, f.t); ctx.fillStyle = f.color; ctx.font = 'bold 15px monospace'; ctx.textAlign = 'center'; ctx.fillText(f.text, f.x, f.y); });
  ctx.globalAlpha = 1;
  drawHUD();
  if (G.state === 'play' && G.bannerT > 0 && G.banner) {
    ctx.fillStyle = 'rgba(5,8,22,0.6)'; ctx.fillRect(0, 250, CONFIG.width, 56);
    ctx.fillStyle = '#ffd166'; ctx.font = 'bold 30px monospace'; ctx.textAlign = 'center';
    ctx.fillText(G.banner, CONFIG.width / 2, 280);
  }
  if (G.state === 'over') drawGameOver();
  ctx.restore();
}

// ---------- main loop ----------
let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  update(dt);
  render();
  requestAnimationFrame(frame);
}
applyShot();
requestAnimationFrame(frame);
