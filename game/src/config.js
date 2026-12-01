// Lantern Harvest — game data: guardians, charms and waves.
// All names, stories and numbers are original to this game.

// The 9 Guardians: pick one on the title screen (keys 1-9 or click).
// Each guardian has a perk that changes how the harvest plays.
export const GUARDIANS = [
  { name: 'Mira the Ferryman', perk: 'swift',   perkText: '+25% boat speed',   story: 'Ferried lanterns across the black river for forty years.', color: '#ffd166' },
  { name: 'Bimo the Net-Mender', perk: 'wide',  perkText: 'Wider catch net',    story: 'Mends torn nets by lamplight; never lost a single firefly.', color: '#7bd389' },
  { name: 'Sari the Chime-Smith', perk: 'rapid', perkText: 'Bolts fire faster', story: 'Forges wind-chimes that sing moths to sleep.', color: '#f4845f' },
  { name: 'Agus the Tide-Reader', perk: 'magnet', perkText: 'Shards drift to you', story: 'Reads the river tide like other men read letters.', color: '#6ec6ff' },
  { name: 'Dewi the Moth-Charmer', perk: 'calm', perkText: 'Moths fly slower',  story: 'Once talked a whole swarm out of a burning barn.', color: '#c792ea' },
  { name: 'Raka the Storm-Boy', perk: 'bomb',   perkText: 'Starts with a bomb', story: 'Caught lightning in a jar when he was nine. It still hums.', color: '#ff6b6b' },
  { name: 'Ningsih the Star-Counter', perk: 'rich', perkText: '+50% shard score', story: 'Counts every star each night; she is never wrong by more than one.', color: '#ffe66d' },
  { name: 'Joko the Lantern-Painter', perk: 'shield', perkText: 'Starts with a shield', story: 'Paints a new lantern face every dusk; each one wards off dark.', color: '#8affc1' },
  { name: 'Lestari the River-Witch', perk: 'triple', perkText: 'Triple bolts',     story: 'Trades river weeds for moonlight; the moths fear her laugh.', color: '#ff9ff3' },
];

// The 24 Charms: dropped by moths, each with its own effect and timer.
export const CHARMS = [
  { id: 'double',   name: 'Twin Wick',     desc: 'Double bolts for 12s',        effect: 'double',  secs: 12 },
  { id: 'triple',   name: 'Tri-Lantern',   desc: 'Triple bolts for 10s',        effect: 'triple',  secs: 10 },
  { id: 'rapid',    name: 'Humming Wick',  desc: 'Fire twice as fast, 10s',    effect: 'rapid',   secs: 10 },
  { id: 'shield',   name: 'Paper Shield',  desc: 'Blocks one hit',              effect: 'shield',  secs: 0 },
  { id: 'magnet',   name: 'River Magnet',  desc: 'Pulls shards to you, 15s',    effect: 'magnet',  secs: 15 },
  { id: 'slow',     name: 'Sleepy Chime',  desc: 'Moths drift slowly, 12s',     effect: 'slow',    secs: 12 },
  { id: 'bomb',     name: 'Thunder Jar',   desc: 'Clears the whole sky',        effect: 'bomb',    secs: 0 },
  { id: 'life',     name: 'Spare Lantern', desc: '+1 life, up to 5',            effect: 'life',    secs: 0 },
  { id: 'score2',   name: 'Golden Wick',   desc: 'Double score for 15s',        effect: 'score2',  secs: 15 },
  { id: 'pierce',   name: 'Needle Light',  desc: 'Bolts pierce moths, 12s',     effect: 'pierce',  secs: 12 },
  { id: 'wide',     name: 'Broad Net',     desc: 'Wider catch net, 15s',        effect: 'wide',    secs: 15 },
  { id: 'swift',    name: 'Wind Sail',     desc: '+40% speed for 12s',          effect: 'swift',   secs: 12 },
  { id: 'freeze',   name: 'Frost Bell',    desc: 'Freezes moths for 4s',        effect: 'freeze',  secs: 4 },
  { id: 'shardrain',name: 'Star Shower',   desc: 'A rain of 8 star shards',     effect: 'shardrain', secs: 0 },
  { id: 'combo',    name: 'Echo Drum',     desc: 'Combo never decays, 15s',     effect: 'combo',   secs: 15 },
  { id: 'heal',     name: 'Warm Tea',      desc: 'Repairs one snuffed lantern', effect: 'life',    secs: 0 },
  { id: 'spark',    name: 'Spark Burst',   desc: 'Bolts explode on hit, 10s',   effect: 'spark',   secs: 10 },
  { id: 'ghost',    name: 'Mist Veil',     desc: 'Untouchable for 6s',          effect: 'ghost',   secs: 6 },
  { id: 'greed',    name: 'Coin Moth',     desc: 'Moths drop +50% score',       effect: 'greed',   secs: 15 },
  { id: 'orbit',    name: 'Firefly Ring',  desc: 'Two orbiting fireflies shoot',effect: 'orbit',   secs: 15 },
  { id: 'bigbolt',  name: 'Harbour Cannon',desc: 'Huge bolts, 3x damage, 10s', effect: 'bigbolt', secs: 10 },
  { id: 'chain',    name: 'Chain Light',   desc: 'Kills chain to nearby moths', effect: 'chain',   secs: 12 },
  { id: 'time',     name: 'Moon Dial',     desc: 'Wave timer +20s, +500 pts',   effect: 'time',    secs: 0 },
  { id: 'lucky',    name: 'Lucky Kite',    desc: 'Next 3 drops are charms',     effect: 'lucky',   secs: 0 },
];

// The 18 Waves: each wave sets how many moths must be cleared and how fast they come.
export const WAVES = Array.from({ length: 18 }, (_, i) => {
  const n = i + 1;
  return {
    wave: n,
    quota: 8 + n * 3,                 // moths to clear to finish the wave
    spawnEvery: Math.max(0.45, 1.5 - n * 0.06), // seconds between spawns
    speed: 55 + n * 9,                // base fall speed px/s
    armoredFrom: n >= 4,              // armored moths appear
    swiftFrom: n >= 3,                // swift moths appear
    splitterFrom: n >= 6,             // splitter moths appear
    name: ['First Dusk','River Mist','Moth Moon','Lantern Rain','Black Current','Swarm Tide','Ember Night','Silent Bells','Storm Lanterns','Widow\'s Veil','Star Fall','The Long Dark','Firefly King','Glass Moths','Thunder River','Last Ferry','Dawn Watch','The Great Harvest'][i],
  };
});

export const CONFIG = {
  width: 960,
  height: 600,
  playerY: 540,
  startLives: 3,
  maxLives: 5,
  boltSpeed: 620,
  baseFireEvery: 0.22,
  mothScore: 100,
  shardScore: 50,
  waveBonus: 250,
};
