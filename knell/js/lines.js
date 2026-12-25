// KNELL — 말. 원탁에서 실제로 입 밖에 나오는 줄들.
//
// 쓰는 법(docs/실험/KNELL-조사.md 3장에서 가져온 규칙):
//  · 한 줄은 한 호흡. 길어도 두 문장.
//  · 속마음을 설명하지 않는다. 원하는 것을 얻으려고만 말한다.
//  · 숫자와 이름과 밤을 그대로 말한다("둘째 밤", "한 번"). 뭉뚱그리지 않는다.
//  · 부인은 "아니다" 한마디거나 되받는 질문이다. 해명을 길게 하지 않는다.
//  · 인물은 같은 호칭과 같은 낱말을 고집한다(이졸데는 '기록', 카시안은 '셈', 카인은 '냄새').
//  · 멋있게 닫는 마지막 한마디를 쓰지 않는다. 접속사를 쓰지 않는다.
// 사실 줄(fact)은 장부에 실제로 있는 일만 말한다. 혈족도 없는 일을 지어내지는 않는다. 고르는 것이 거짓이다.
//
//   {t} 겨누는 사람  {a} 맞장구치는 상대  {n} 몇째 밤  {team} 조원(자기 제외)  {N} 조 인원
//   {t이} {t은} {t을} {t과} 처럼 쓰면 받침에 맞는 조사가 붙는다.

import { YOU } from './table.js';
import { KNIGHT, josa, ORD, NUMS, NUM } from './cast.js';

const V = {
  isolde: {
    propose: ['{team}. 저까지 {N}이에요.', '이번 조는 제가 적어요. {team}.'],
    proposeOut: ['저는 빠질게요. {team}.'],
    object: ['{t} 빼세요.', '{t이} 낀 조엔 손 못 들어요.'],
    accuse: ['{t}. 하나만 묻죠.', '{t}, 진술이 안 맞아요.'],
    counter: ['묻는 건 제 일이에요, {t}.', '그 질문, 그대로 돌려드리죠.'],
    agree: ['저도 같은 줄에 적어 놨어요. {t}.', '{a} 말이 맞아요. {t}.'],
    vouch: ['{t은} 건드리지 마세요. 제가 봤어요.'],
    held: ['{t은} {n}에 저랑 나갔어요. 조용했고요.'],
    deny: ['아니에요. 다음 질문.', '틀렸어요. 그렇게 적으세요.'],
    shrug: ['묻는 자리에만 앉아 봐서요. 계속해요.', '그게 다예요?'],
    deck: ['{n}은 종이 한 번이었어요. 밤의 패도 한 장 있고요.'],
    name: ['지금은 {t}.', '{t}. 조서는 아직 안 썼어요.'],
    none: ['이름 댈 만큼은 아니에요.'],
    press: ['단장님은요. 누구 보고 계세요?'],
    clean: ['조용하네요. 좋아요.'],
    blood: ['울었네요. 누가 냈을까요.'],
    fact: {
      bled: ['{n}에 나갔고, 그날 종이 울었어요.'],
      led: ['{n} 조. 누가 짰죠?'],
      yesBlood: ['{n} 조에 찬성했어요. 기록에 있어요.'],
      noClean: ['{n}엔 왜 반대했어요? 멀쩡했던 조인데.'],
      gut: ['근거요? 아직 없어요. 그래서 묻는 거예요.'],
    },
  },
  leonora: {
    propose: ['{team}. 괜찮으시죠?', '이번엔 {team}. 다녀오면 차 드릴게요.'],
    proposeOut: ['전 남아서 물 올릴게요. {team}.'],
    object: ['{t}… 이번엔 쉬시면 안 돼요?', '죄송해요. {t이} 있으면 전 반대예요.'],
    accuse: ['{t}, 서운하게 듣지 마세요.', '이런 말 하기 싫은데요. {t}.'],
    counter: ['어머. 그럼 {t은} 깨끗하세요?', '제 돈으로 드신 밥이 몇 끼죠, {t}.'],
    agree: ['저도 그 얘기 하려던 참이에요. {t}.', '{a} 혼자 본 게 아니네요.'],
    vouch: ['{t은} 제가 보증 서요.'],
    held: ['{t은} {n}에 저랑 다녀왔어요. 멀쩡했잖아요.'],
    deny: ['저 아니에요. 정말로요.', '아니에요. 차 식겠다.'],
    shrug: ['네, 의심하세요. 그러라고 모인 거잖아요.', '…차 더 드실 분?'],
    deck: ['{n}은 한 번 울었어요. 밤의 패였을 수도 있죠.'],
    name: ['굳이 꼽으라면 {t}.'],
    none: ['아직은 아무도요. 다 식구잖아요.'],
    press: ['단장님은 누구 보고 계세요?'],
    clean: ['다행이다. 물 올릴게요.'],
    blood: ['…찻잔 내려놓으세요, 다들.'],
    fact: {
      bled: ['{n}에 나가신 날 종이 울었잖아요.'],
      led: ['{n} 조, {t이} 고르셨죠.'],
      yesBlood: ['{n} 조에 손 드셨어요. 저 봤어요.'],
      noClean: ['{n}엔 반대하셨죠. 아무 일 없던 날인데.'],
      gut: ['그냥요. 찻잔 드는 손이 달라요.'],
    },
  },
  cassian: {
    propose: ['{team}. 깨어 있는 사람으로 골랐어요.', '{team}. 이유는 묻지 마요, 길어요.'],
    proposeOut: ['저 빼고 {team}. 눈 좀 붙여 볼게요.'],
    object: ['{t이} 있네요. 전 손 안 들어요.', '{t}만 바꿔요. 그럼 찬성해요.'],
    accuse: ['{t}. 밤새 세어 봤어요.', '셈이 {t}에서 걸려요.'],
    counter: ['저요? 그럼 {t} 얘기부터 하죠.', '삼 년을 깨 있었어요. {t은} 어젯밤 뭐 했어요?'],
    agree: ['저도 거기서 걸렸어요. {t}.', '{a} 셈이 맞아요.'],
    vouch: ['{t은} 빼요. 제 셈엔 안 걸려요.'],
    held: ['{t은} {n}에 같이 나갔어요. 조용했어요.'],
    deny: ['아니에요. …믿든가요.', '아닙니다. 눈 밑은 원래 이래요.'],
    shrug: ['그러시든가요.', '네, 네. 다음.'],
    deck: ['{n} 종은 한 번이었어요. 밤의 패도 세야죠.'],
    name: ['{t}. 지금 셈으로는요.'],
    none: ['아직 몰라요. 한 밤 더 봐요.'],
    press: ['단장님 셈은 어때요.'],
    clean: ['조용하네요. 오늘은 좀 자려나.'],
    blood: ['…또 못 자겠네.'],
    fact: {
      bled: ['{n}. {t이} 나간 날 울었어요.'],
      led: ['{n} 조를 {t이} 짰어요.'],
      yesBlood: ['{n} 조에 찬성한 사람. 그중 하나가 {t}.'],
      noClean: ['{n}엔 반대했죠. 아무 일 없었는데.'],
      gut: ['근거는 없어요. 못 자면 이런 게 보여요.'],
    },
  },
  vivienne: {
    propose: ['{team}. 제가 가면 끝나요.', '{team}. 이견 있으면 지금 말해요.'],
    proposeOut: ['전 안 가요. {team}. 이 정도는 알아서들 해요.'],
    object: ['{t}? 장난해요?', '{t} 넣고는 못 이겨요.'],
    accuse: ['{t}. 딱 걸렸어요.', '{t}, 눈 피하지 마요.'],
    counter: ['하. {t이} 저를요? 순서가 틀렸어요.', '저 볼 시간에 거울 봐요, {t}.'],
    agree: ['봐요. 저만 본 게 아니잖아요. {t}.', '{a}, 처음으로 맞는 말 하네요.'],
    vouch: ['{t은} 놔둬요. 저 실력으로 뭘 숨겨요.'],
    held: ['{t은} {n}에 저랑 나갔어요. 제 옆에서 뭘 해요.'],
    deny: ['아니에요. 끝.', '저요? 웃기지 마요.'],
    shrug: ['마음대로 생각해요. 틀리는 건 그쪽이니까.', '네. 다음 사람.'],
    deck: ['{n}은 한 번 울었어요. 밤의 패는 안 세요?'],
    name: ['{t}. 틀리면 제 검 가져가요.'],
    none: ['아직요. 급하면 지는 거예요.'],
    press: ['단장님. 누구예요? 말해요.'],
    clean: ['당연하죠.'],
    blood: ['…누구야.'],
    fact: {
      bled: ['{n}. 나갔다 왔죠, 종 울었죠.'],
      led: ['{n} 조 누가 짰는데요.'],
      yesBlood: ['{n}에 제일 먼저 손 들었잖아요.'],
      noClean: ['{n} 조는 멀쩡했어요. 근데 반대했죠.'],
      gut: ['근거? 제 눈이요. 한 번도 안 틀린 눈.'],
    },
  },
  charlotte: {
    propose: ['{team}! 나까지 {N}. 가자!', '{team}. 싫어도 가는 거야.'],
    proposeOut: ['난 이번엔 구경! {team}.'],
    object: ['{t}? 에이, 싫어.', '{t} 빼 줘. 그럼 손 들게.'],
    accuse: ['{t}! 너지!', '{t}, 솔직히 말해 봐.'],
    counter: ['나? 나 말고 {t} 봐!', '와, {t이} 나한테 그런다.'],
    agree: ['맞아 맞아! 나도 {t}!', '{a} 말 들으니까 그렇네!'],
    vouch: ['{t은} 아니야. 내가 알아.'],
    held: ['{t은} {n}에 나랑 나갔어. 아무 일 없었는데?'],
    deny: ['아니야! 진짜 아니야!', '나 아니라니까.'],
    shrug: ['헤헤. 틀리면 어쩌려고?', '응, 그렇게 생각해.'],
    deck: ['{n}은 한 번이잖아. 밤의 패일 수도 있잖아!'],
    name: ['음… {t}!'],
    none: ['몰라! 아직 재밌는 중이야.'],
    press: ['단장님은? 누구 찍었어?'],
    clean: ['오예, 조용하다!'],
    blood: ['어… 울었다.'],
    fact: {
      bled: ['{n}에 나갔잖아. 그날 울었잖아.'],
      led: ['{n} 조 {t이} 짰잖아.'],
      yesBlood: ['{n}에 손 번쩍 들었잖아. 나 봤어.'],
      noClean: ['{n}엔 왜 싫다 그랬어? 멀쩡했는데.'],
      gut: ['몰라. 그냥 느낌이 그래!'],
    },
  },
  brunhild: {
    propose: ['{team}. 이상.', '{team}. 복창은 필요 없다.'],
    proposeOut: ['나는 남는다. {team}.'],
    object: ['{t}. 빠져라.', '{t이} 낀 조는 내보내지 않는다.'],
    accuse: ['{t}. 일어서.', '{t}. 보고해라.'],
    counter: ['교관을 세우려면 근거를 가져와라, {t}.', '그 전에 {t}부터 답해라.'],
    agree: ['{a} 말에 동의한다. {t}.', '나도 {t을} 보고 있었다.'],
    vouch: ['{t은} 내가 가르쳤다. 건드리지 마라.'],
    held: ['{t은} {n}에 나와 나갔다. 이상 없었다.'],
    deny: ['아니다.', '아니다. 다음.'],
    shrug: ['의심해라. 그게 일이다.', '…'],
    deck: ['{n} 종은 한 번이다. 밤의 패를 빼고 세지 마라.'],
    name: ['{t}.'],
    none: ['아직 없다. 짐작으로 사람을 세우지 않는다.'],
    press: ['단장. 누구를 보고 있나.'],
    clean: ['이상 없음.'],
    blood: ['…점호 다시 한다.'],
    fact: {
      bled: ['{n}에 나갔다. 그날 종이 울었다.'],
      led: ['{n} 조는 {t이} 짰다.'],
      yesBlood: ['{n} 조에 찬성했다. 기록에 있다.'],
      noClean: ['{n} 조에 반대했다. 멀쩡했던 조다.'],
      gut: ['근거는 없다. 서 있는 자세가 다르다.'],
    },
  },
  freya: {
    propose: ['{team}. 불만 있어?', '{team}. 어차피 반대할 거잖아.'],
    proposeOut: ['난 빠져. 내가 가면 또 시끄러우니까. {team}.'],
    object: ['{t}? 걘 안 돼.', '{t} 넣을 거면 난 반대야.'],
    accuse: ['{t}. 너잖아.', '이번엔 내가 묻는다. {t}.'],
    counter: ['또 나야? 이번엔 {t} 차례야.', '이빨 보고 골랐지. {t도} 똑같네.'],
    agree: ['거 봐. 내가 {t} 얘기했지.', '{a}도 봤네. {t}.'],
    vouch: ['{t은} 냅둬. 걘 아니야.'],
    held: ['{t은} {n}에 나랑 나갔어. 등 안 찔렸어.'],
    deny: ['아니라고.', '아니야. 몇 번을 말해.'],
    shrug: ['그래, 또 나지. 익숙해.', '해 봐. 평생 들은 소리야.'],
    deck: ['{n}은 한 번 울었어. 밤의 패는 왜 안 따져?'],
    name: ['{t}.'],
    none: ['몰라. 난 맨날 찍히는 쪽이라.'],
    press: ['단장은? 너도 나야?'],
    clean: ['봐. 조용하잖아.'],
    blood: ['…또 내 얼굴 보네, 다들.'],
    fact: {
      bled: ['{n}. {t이} 나간 날 울었어.'],
      led: ['{n} 조 {t이} 짰어. 맞지?'],
      yesBlood: ['{n}에 손 들었지. 다 봤어.'],
      noClean: ['{n}엔 반대했잖아. 멀쩡했는데.'],
      gut: ['이빨 없는 쪽이 더 무서워.'],
    },
  },
  seraphina: {
    propose: ['{team}. 깃발은 제가 들어요.', '{team}. 기도하고 정했어요.'],
    proposeOut: ['저는 남아서 초를 볼게요. {team}.'],
    object: ['{t}. 오늘은 쉬세요.', '{t이} 가면 저는 손을 못 들어요.'],
    accuse: ['{t}. 저한테는 말해도 돼요.', '{t}. 고해할 게 있죠?'],
    counter: ['저를요. …{t}, 무서우세요?', '괜찮아요. 그럼 {t} 얘기를 해요.'],
    agree: ['저도 {t} 쪽을 보고 있었어요.', '{a} 말을 믿어요.'],
    vouch: ['{t은} 제가 알아요. 아니에요.'],
    held: ['{t은} {n}에 제 깃발 옆에 있었어요.'],
    deny: ['아니에요.', '아닙니다. 맹세해요.'],
    shrug: ['괜찮아요. 의심하세요.', '용서할게요. 미리.'],
    deck: ['{n} 종은 한 번이었어요. 밤의 패도 있잖아요.'],
    name: ['…{t}. 말하고 싶지 않았어요.'],
    none: ['아직은 누구도요.'],
    press: ['단장님. 마음에 둔 이름이 있죠?'],
    clean: ['고맙습니다.'],
    blood: ['…초 하나 더 켤게요.'],
    fact: {
      bled: ['{n}에 나가셨죠. 그날 종이 울었어요.'],
      led: ['{n} 조를 고른 분이에요.'],
      yesBlood: ['{n} 조에 손 드셨어요.'],
      noClean: ['{n}엔 반대하셨죠. 무사했던 밤인데.'],
      gut: ['촛불이 그쪽으로만 누워요.'],
    },
  },
  walter: {
    propose: ['……{team}.', '{team}. 제가 앞에 섭니다.'],
    proposeOut: ['……저는 문을 지킵니다. {team}.'],
    object: ['……{t은} 안 됩니다.', '{t}. 빼 주십시오.'],
    accuse: ['……{t}.', '{t}. 한 가지만.'],
    counter: ['……{t}. 제 뒤에 서 있던 분이 할 말입니까.', '{t}부터 말하십시오.'],
    agree: ['……저도 {t}입니다.', '{a} 말이 맞습니다.'],
    vouch: ['{t은} 아닙니다. 제 뒤에 있었습니다.'],
    held: ['{t은} {n}에 같이 나갔습니다. 무사했습니다.'],
    deny: ['……아닙니다.', '아닙니다.'],
    shrug: ['……', '……변명할 줄 모릅니다.'],
    deck: ['{n}. 한 번 울었습니다. 밤의 패일 수 있습니다.'],
    name: ['……{t}.'],
    none: ['……모르겠습니다.'],
    press: ['단장님. ……누굽니까.'],
    clean: ['……무사합니다.'],
    blood: ['……'],
    fact: {
      bled: ['{n}. 나갔고, 울었습니다.'],
      led: ['{n} 조. {t이} 짰습니다.'],
      yesBlood: ['{n}. 찬성했습니다.'],
      noClean: ['{n}. 반대했습니다. 멀쩡했는데.'],
      gut: ['……등이 시립니다.'],
    },
  },
  julian: {
    propose: ['{team}. 다들 좋아하는 얼굴들로요.', '{team}. 웃으면서 다녀오죠.'],
    proposeOut: ['전 이번엔 박수만 칠게요. {team}.'],
    object: ['{t}만 아니면 좋겠는데요.', '하하, {t}요? 전 반대.'],
    accuse: ['{t}. 웃지 말고 들어요.', '제가 웃고 있어도요, {t}.'],
    counter: ['저요? 하하. {t}, 입꼬리 떨려요.', '그 얘긴 {t} 먼저 하죠.'],
    agree: ['어, 저도요. {t}.', '{a}, 눈 좋네요.'],
    vouch: ['{t은} 아니에요. 제 얼굴 걸게요.'],
    held: ['{t은} {n}에 저랑 나갔어요. 웃으면서 왔잖아요.'],
    deny: ['아니에요. 하하.', '저 아니에요. 진짜로.'],
    shrug: ['곤란하네요. 웃는 것도 죄예요?', '네, 뭐. 그렇게 보일 수 있죠.'],
    deck: ['{n} 종은 한 번이었잖아요. 밤의 패는요?'],
    name: ['굳이요? {t}.'],
    none: ['아직은요. 다들 좋은 사람 같아서.'],
    press: ['단장님은요? 뭔가 아는 얼굴인데.'],
    clean: ['거 봐요. 웃을 일도 있네.'],
    blood: ['…하하. 웃을 때가 아니네요.'],
    fact: {
      bled: ['{n}에 나갔죠. 그날 울었고요.'],
      led: ['{n} 조, {t이} 짰잖아요.'],
      yesBlood: ['{n} 조에 손 들던 거, 봤어요.'],
      noClean: ['{n}엔 반대했죠. 멀쩡했는데요.'],
      gut: ['근거는 없어요. 웃는 사람은 웃는 사람을 알아봐요.'],
    },
  },
  cain: {
    propose: ['{team}. 냄새 안 나는 쪽으로 골랐어.', '{team}. 따라와.'],
    proposeOut: ['난 남아서 본다. {team}.'],
    object: ['{t}. 냄새나.', '{t} 넣으면 난 손 안 들어.'],
    accuse: ['{t}. 너한테서 나.', '찾았다. {t}.'],
    counter: ['사냥개를 무는 건 처음 보는군. {t}.', '{t}. 겁먹은 냄새가 나.'],
    agree: ['{a} 코도 쓸 만하군. {t}.', '나도 {t} 쪽이야.'],
    vouch: ['{t은} 아니야. 그쪽은 냄새가 없어.'],
    held: ['{t은} {n}에 나랑 나갔어. 조용했지.'],
    deny: ['아니야.', '틀렸어. 다시 맡아 봐.'],
    shrug: ['의심해. 나라도 그래.', '좋아. 계속해 봐.'],
    deck: ['{n}은 한 번 울었어. 밤의 패도 한 장 있지.'],
    name: ['{t}.'],
    none: ['아직 안 나. 기다려.'],
    press: ['단장. 넌 누구 냄새를 맡았어?'],
    clean: ['조용하군.'],
    blood: ['났군. 피 냄새.'],
    fact: {
      bled: ['{n}. {t이} 나간 날 울었지.'],
      led: ['{n} 조는 {t이} 짰어.'],
      yesBlood: ['{n}. 손 드는 게 빨랐어.'],
      noClean: ['{n}엔 반대했더군. 멀쩡했던 조에.'],
      gut: ['근거는 코야.'],
    },
  },
  // 당신. 단추에 적힌 그대로 말한다.
  [YOU]: {
    propose: ['이번 조는 {team}.'],
    proposeOut: ['나는 남네. {team}.'],
    proposeSolo: ['이번 조. 정했네.'],
    object: ['{t}. 자네가 걸리네.'],
    accuse: ['{t}. 자네가 걸리네.'],
    counter: ['그러는 자네는, {t}.'],
    agree: ['{t}. 나도 보고 있네.'],
    vouch: ['{t은} 내가 보증하지.'],
    held: ['{t은} 내가 보증하지.'],
    press: ['{t}. 자네는 누굴 보고 있나.'],
    deny: ['나는 아니네.'],
    shrug: ['……'],
    deck: ['밤의 패도 한 장 있네.'],
    name: ['{t}. 지금은 그렇네.'],
    none: ['아직은 말하지 않겠네.'],
    fact: {},
  },
};

// 종지기 아이(루치아)가 판을 읽어 준다. 규칙이 눈에 보이게.
export const LUCIA = {
  night: (n, size) => `${ORD[n]} 밤이에요. 야경은 ${NUMS[size]}.`,
  leader: (name, you) => (you ? '종줄은 단장님 손에 있어요.' : `종줄은 ${name} 차례예요.`),
  lastChance: '이번에도 엎어지면, 다음 조는 표 없이 나가요.',
  forced: '네 번 엎어졌어요. 이 조는 표 없이 나가요.',
  pass: (y, n) => `흰 돌 ${NUMS[y]}, 검은 돌 ${n ? NUMS[n] : '없음'}. 나가요.`,
  fail: (y, n) => `흰 돌 ${y ? NUMS[y] : '없음'}, 검은 돌 ${NUMS[n]}. 엎어졌어요.`,
  cards: (k) => `패는 ${NUM[k]} 장. 한 장은 밤의 패예요.`,
  toll0: '종이 안 울었어요.',
  toll1: '…한 번 울었어요.',
  toll2: '두 번이에요.',
  toll3: '세 번이나요.',
  late: (name) => `${name}, 손이 늦었어요.`,
};

const hasJong = (w) => {
  const c = w.charCodeAt(w.length - 1);
  return c >= 0xac00 && c <= 0xd7a3 && (c - 0xac00) % 28 !== 0;
};
const PAIR = { 이: '이/가', 은: '은/는', 을: '을/를', 과: '과/와' };

// 말하는 사람이 상대를 부르는 법
export function call(speaker, target) {
  if (speaker === YOU) return KNIGHT[target].name;
  const s = KNIGHT[speaker];
  if (target === YOU) return s.hon || s.id === 'charlotte' ? '단장님' : '단장';
  return s.hon ? KNIGHT[target].name + ' 경' : KNIGHT[target].name;
}

function fill(text, speaker, rec) {
  return text
    .replace(/\{team\}/g, () => (rec.team || []).filter((x) => x !== speaker).map((x) => call(speaker, x)).join(', '))
    .replace(/\{n\}/g, () => ORD[rec.reason && rec.reason.night != null ? rec.reason.night : rec.deckNight != null ? rec.deckNight : rec.night] + ' 밤')
    .replace(/\{N\}/g, () => NUMS[(rec.team || []).length])
    .replace(/\{(t|a)([^}]*)\}/g, (_, k, j) => {
      const id = k === 't' ? rec.target : rec.to;
      if (!id) return '';
      const w = call(speaker, id);
      if (!j) return w;
      if (PAIR[j]) return josa(w, PAIR[j]);
      return w + j;
    });
}

// 같은 판에서 같은 줄을 다시 쓰지 않는다(쓸 줄이 남아 있는 한).
function choose(list, used, rand) {
  const fresh = list.filter((x) => !used.has(x));
  const pool = fresh.length ? fresh : list;
  const s = pool[Math.floor(rand() * pool.length)];
  used.add(s);
  return s;
}

// rec: 공개 기록의 한 줄(propose / say). used: 이 판에서 이미 나온 줄. → 화면에 띄울 말
export function lineFor(rec, used, rand = Math.random) {
  const who = rec.t === 'propose' ? rec.leader : rec.who;
  const v = V[who];
  if (!v) return '';
  const get = (key) => fill(choose(v[key] || ['…'], used, rand), who, rec);
  if (rec.t === 'propose') {
    if (who === YOU && rec.team.length === 1) return get('proposeSolo');
    if (!rec.team.includes(who)) return get('proposeOut');
    return rec.team.length === 1 ? get('proposeOut') : get('propose');
  }
  const fact = () => {
    const k = rec.reason && rec.reason.k;
    if (!k || !v.fact[k]) return '';
    return ' ' + fill(choose(v.fact[k], used, rand), who, rec);
  };
  switch (rec.verb) {
    case 'object':
      return get('object') + (rec.after ? '' : fact());
    case 'accuse':
      return rec.counter ? get('counter') : get('accuse') + fact();
    case 'agree':
      return get('agree');
    case 'vouch':
      return rec.reason && rec.reason.k === 'held' ? get('held') : get('vouch');
    case 'reply':
      return get(rec.style === 'deck' ? 'deck' : rec.style === 'shrug' ? 'shrug' : 'deny');
    case 'name':
      return get('name') + (rec.reason && rec.reason.k !== 'gut' ? fact() : '');
    case 'none':
      return get('none');
    case 'press':
      return get('press');
    default:
      return '';
  }
}

// 패가 뒤집힌 뒤, 누군가의 짧은 한마디(판에는 영향이 없다)
export function reactionFor(who, blood, used, rand = Math.random) {
  const v = V[who];
  if (!v || !v.clean) return '';
  return choose(blood ? v.blood : v.clean, used, rand);
}

// 단추에 미리 보여 줄 당신의 말
export function youLine(verb, target, extra = {}) {
  const rec = { who: YOU, verb, target, night: 0, ...extra };
  const key = verb === 'reply' ? extra.style : verb;
  return fill(V[YOU][key][0], YOU, rec);
}

export const _V = V; // 검사용
export { hasJong };
