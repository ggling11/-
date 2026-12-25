// 시험용 봇: 한 바퀴 앞을 내다보는 탐욕 탐색. 난이도와 규칙 검증에 쓴다.
const NH = require('../js/engine.js'); require('../js/content.js');
const makeBot = require('./botcore.js');
const E = NH.E, C = NH.C;
const { best, actions, evalState, opt } = makeBot(NH);
function playBattle(s, policy) {
  E.advance(s);
  let guard = 0;
  while (s.phase === 'await' && guard++ < 400) {
    const a = policy ? policy(s) : best(s, 0).a;
    if (!E.act(s, a)) throw new Error('illegal ' + JSON.stringify(a));
    E.advance(s);
    if (s.rot > 30) break;
  }
  return s;
}
module.exports = { NH, E, C, best, playBattle, actions, evalState, opt };
