// KNELL — 한 사람의 브라우저에만 남는 설정과 이어 하기. 없어도 게임은 돈다.
const KEY = 'knell.v1';
const base = () => ({ settings: { sound: true, assist: false }, hints: { tutorial: 0, howl: 0, twin: 0 }, run: null, meta: { runs: 0, endings: {} } });
let data = base();
try {
  const raw = localStorage.getItem(KEY);
  if (raw) {
    const d = JSON.parse(raw);
    data = { ...base(), ...d, settings: { ...base().settings, ...(d.settings || {}) }, hints: { ...base().hints, ...(d.hints || {}) }, meta: { ...base().meta, ...(d.meta || {}) } };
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
