// 전투 난이도 가늠: 솜씨가 다른 봇으로 밤마다 승률·시간·피해를 잰다.
import { createBattle, createBot } from '../js/battle.js';
import { KNIGHTS, BEASTS, bossBeast } from '../js/data.js';
const SKILLS = {
  clumsy: { parry: 0.85, jitter: 190, perfect: 0.05, restraint: 0.6 },
  novice: { parry: 0.92, jitter: 140, perfect: 0.15, restraint: 0.8 },
  decent: { parry: 0.82, jitter: 80, perfect: 0.35, restraint: 0.9 },
  sharp: { parry: 0.95, jitter: 45, perfect: 0.75, restraint: 0.98 },
};
const N = +process.argv[2] || 200;
function run(beast, skill, ease, seed, tremor = 0) {
  const ks = KNIGHTS.slice().sort(() => 0).map(k => k);
  // 무작위 세 명
  let r = seed * 9301 + 49297;
  const rnd = () => ((r = (r * 233280 + 12345) % 2147483647) / 2147483647);
  const squad = ks.map(k => [rnd(), k]).sort((a, b) => a[0] - b[0]).slice(0, 3).map(([, k]) => ({ ...k, maxHp: k.hp }));
  const b = createBattle({ squad, beast, ease, tremor, seed });
  const bot = createBot(b, skill, seed + 5);
  let guard = 0;
  while (b.phase !== 'won' && b.phase !== 'lost' && guard++ < 60 * 400) { bot(); b.update(1000 / 60); }
  const res = b.result();
  const lost = squad.reduce((s, k) => s + k.hp, 0) - Object.values(res.hp).reduce((s, v) => s + v, 0);
  return { won: res.won, time: res.time / 1000, lost, ko: res.ko.length, st: res.stats, stuck: guard >= 60 * 400 };
}
const beasts = [...BEASTS, bossBeast(KNIGHTS[0], 4, 0)];
for (const [sn, skill] of Object.entries(SKILLS)) {
  console.log('\n== ' + sn);
  for (const beast of beasts) for (const ease of [0, 1]) {
    let w = 0, t = 0, l = 0, ko = 0, hap = 0, pf = 0, stuck = 0, hes = 0;
    for (let i = 0; i < N; i++) { const r = run(beast, skill, ease, 100 + i); w += r.won; t += r.time; l += r.lost; ko += r.ko; hap += r.st.hap; pf += r.st.perfect; stuck += r.stuck; hes += r.st.hesitate; }
    console.log(`${beast.name.padEnd(10)} ease${ease}  win ${(100 * w / N).toFixed(0).padStart(3)}%  ${(t / N).toFixed(0).padStart(3)}s  hp-${(l / N).toFixed(1)}  ko ${(ko / N).toFixed(2)}  합 ${(hap / N).toFixed(1)} 완벽 ${(pf / N).toFixed(1)} 머뭇 ${(hes/N).toFixed(1)}${stuck ? ' STUCK ' + stuck : ''}`);
  }
}
