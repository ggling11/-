// KNELL — 한 사람의 브라우저에만 남는 설정, 이어 하기, 인물 수첩. 없어도 게임은 돈다.
const KEY = 'knell.v2';
const base = () => ({ settings: { sound: true }, run: null, meta: { games: 0, won: 0, asVamp: 0, endings: {}, book: {}, seenIntro: false } });
let data = base();
try {
  const raw = localStorage.getItem(KEY);
  if (raw) {
    const d = JSON.parse(raw);
    data = { ...base(), ...d, settings: { ...base().settings, ...(d.settings || {}) }, meta: { ...base().meta, ...(d.meta || {}) } };
  }
} catch (e) {
  data = base();
}
export const store = {
  get data() {
    return data;
  },
  save() {
    try {
      localStorage.setItem(KEY, JSON.stringify(data));
    } catch (e) {
      /* 저장소가 막혀 있으면 그냥 넘어간다 */
    }
  },
};
