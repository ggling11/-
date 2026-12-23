/* 초상 렌더러 — 그림 한 장을 숨 쉬고, 보고, 깜빡이고, 베이게 한다.
   모든 변형은 프래그먼트에서 거꾸로 되짚는 방식(화면 점 → 그림 점)이라 메시가 필요 없다. */
const GLR = (() => {
  let gl, cv, prog, U = {}, buf, tex = {}, dpr = 1, W = 1, H = 1, isGL2 = false;
  const VS = `attribute vec2 a; uniform vec4 uRect; uniform vec2 uView; varying vec2 vP;
  void main(){ vP = uRect.xy + a*uRect.zw; vec2 c = vP/uView*2.-1.; gl_Position = vec4(c.x,-c.y,0.,1.); }`;
  const FS = `
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
varying vec2 vP;
uniform sampler2D tC,tB,tI,tD;
uniform vec2 uSize,uAnchor,uFocus,uNeck,uFace,uHeadOff,uCam,uGaze,uMouth,uShift;
uniform vec4 uE0,uE1,uIr; uniform vec4 uAng; uniform vec2 uBlink;
uniform vec4 uRect;
uniform float uScale,uRoll,uHead,uBreath,uTime,uTalk,uDark,uInk,uGlow,uAb,uSat,uBri,uFlash,uAlpha,uFade,uBg,uTop,uBot,uCh,uHd,uBs;
uniform vec3 uEye,uTint,uFlashC; uniform vec4 uCut; uniform float uCutK,uCutGap;
vec2 rot(vec2 p,float a){float c=cos(a),s=sin(a);return vec2(c*p.x-s*p.y,s*p.x+c*p.y);}
float h1(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
vec2 eye(vec2 q,vec4 e,vec2 cs,float bl,vec2 ir){
  vec2 d=q-e.xy; vec2 l=vec2(cs.x*d.x+cs.y*d.y,-cs.y*d.x+cs.x*d.y)/e.zw;
  if(abs(l.x)>1.7||l.y<-2.6||l.y>1.4) return q;
  // 눈동자
  float f=1.-smoothstep(.15,1.05,length(l*vec2(.92,.86)));
  l-=uGaze*vec2(.34,.42)*f;
  // 눈꺼풀: 속눈썹 선(-1)을 아래(L)로 끌어내린다
  float bx=l.x/1.42; float b=bl*clamp(1.-bx*bx,0.,1.);
  if(b>.001){ float L=mix(-1.,.86,b); const float T0=-2.6;
    if(l.y<L) l.y=T0+(l.y-T0)*(-1.-T0)/(L-T0); else if(l.y<1.) l.y=-1.+(l.y-L)*2./(1.-L); }
  l*=e.zw; return e.xy+vec2(cs.x*l.x-cs.y*l.y,cs.y*l.x+cs.x*l.y);
}
float iris(vec2 q,vec4 e,vec2 cs,vec2 ir){ vec2 g=uGaze*e.zw*vec2(.34,.42); g=vec2(cs.x*g.x-cs.y*g.y,cs.y*g.x+cs.x*g.y); vec2 d=(q-ir-g)/e.zw.x; return dot(d,d); }
void main(){
  vec2 q=rot((vP-uAnchor)/uScale,-uRoll)+uFocus+uShift;
  float cutLine=0.; 
  if(uCutK>0.){ vec2 n=uCut.zw; float s=dot(q-uCut.xy,n); vec2 t=vec2(-n.y,n.x);
    cutLine=smoothstep(uCutGap+1.6,uCutGap,abs(s));
    q+= s>0. ? -t*uCutK : t*uCutK; q-=n*sign(s)*uCutGap*.5; }
  vec2 q0=q;
  // 숨
  float up=1.-clamp(q.y/uSize.y,0.,1.);
  q.y+=uBreath*(2.+3.*up);
  // 고개
  vec2 fd=(q-uFace)/vec2(1.,1.12); float r=length(fd);
  float w=1.-smoothstep(150.,340.,r);
  q=mix(q,uNeck+rot(q-uNeck,-uHead)-uHeadOff,w);
  // 시차
  float dp=texture2D(tD,q/uSize).r;
  q-=uCam*(dp-.42);
  // 머리카락
  float hair=smoothstep(95.,170.,r)*(1.-smoothstep(330.,430.,r))*smoothstep(uFace.y-60.,uFace.y+140.,q.y);
  q.x+=hair*(sin(uTime*1.1+q.y*.017)*2.6+sin(uTime*2.3+q.y*.031+q.x*.01)*1.1);
  // 말할 때 턱
  vec2 m=(q-uMouth)/vec2(46.,34.); float mw=exp(-dot(m,m)); q.y-=uTalk*mw*2.6*smoothstep(-.35,.5,m.y);
  vec2 qe=q;
  vec2 c0=vec2(cos(uAng.x),sin(uAng.x)), c1=vec2(cos(uAng.y),sin(uAng.y));
  q=eye(q,uE0,c0,uBlink.x,uIr.xy); q=eye(q,uE1,c1,uBlink.y,uIr.zw);
  vec2 uv=q/uSize; 
  float inb=step(0.,uv.x)*step(uv.x,1.)*step(0.,uv.y)*step(uv.y,1.);
  vec4 c=texture2D(tC,uv);
  if(uAb>.01){ vec2 o=vec2(uAb,uAb*.3)/uSize; c.r=texture2D(tC,uv+o).r; c.b=texture2D(tC,uv-o).b; }
  c*=inb*uCh;
  vec2 bq=(q0-uFocus)*.94+uFocus+uCam*.5; vec2 buv=clamp(bq/uSize,.002,.998);
  vec3 bg=texture2D(tB,buv).rgb*uBg;
  vec3 col=c.rgb+bg*(1.-c.a);
  float g=dot(col,vec3(.299,.587,.114));
  col=mix(vec3(g),col,uSat)*uBri*uTint;
  // 화면에 드러나는 그림 가장자리를 어둠에 묻는다
  float ed=smoothstep(0.,uFade,q0.x)*smoothstep(0.,uFade,uSize.x-q0.x);
  float hd=smoothstep(0.,1.,clamp(q0.y/max(uHd,1.),0.,1.)); hd=uHd>0.?hd:1.; ed*=hd;
  col*=mix(.03,1.,ed);
  // 눈빛
  float i0=iris(qe,uE0,c0,uIr.xy), i1=iris(qe,uE1,c1,uIr.zw);
  float o0=(1.-uBlink.x)*uCh, o1=(1.-uBlink.y)*uCh;
  float gl0=exp(-i0*5.)*o0+exp(-i1*5.)*o1, gl1=exp(-i0*.9)*o0+exp(-i1*.9)*o1;
  col+=uEye*(gl0*.20+gl1*.075)*uGlow*(1.-uDark);
  if(uDark>.001){
    float bt=floor(uTime*7.); vec2 jit=(vec2(h1(floor(q/26.)+bt),h1(floor(q/26.)+bt+7.))-.5)*1.7;
    float L=texture2D(tI,(q+jit)/uSize).r*inb*uCh;
    float br=.72+.28*h1(floor(q/9.)+bt);
    vec3 dk=vec3(.012,.008,.012)+vec3(.93,.90,.84)*L*uInk*br*mix(.25,1.,ed)*hd;
    dk+=c.rgb*c.a*.035*uInk;
    // 눈만은 색이 남는다
    float em=max(exp(-i0*2.6)*o0,exp(-i1*2.6)*o1);
    dk=mix(dk,c.rgb*1.25,clamp(em*1.2,0.,1.)*uGlow*.85);
    dk+=uEye*(gl0*.36+gl1*.30)*uGlow*(.85+.15*sin(uTime*3.));
    col=mix(col,dk,uDark);
  }
  // 위아래 어둠 (글자가 앉는 자리)
  float vy=(vP.y-uRect.y)/uRect.w;
  col*=1.-uTop*(1.-smoothstep(0.,.20,vy)); col*=1.-uBot*smoothstep(uBs,uBs+.42,vy);
  if(uCutK>0.) col=mix(col,vec3(1.,.96,.9),cutLine*step(.01,uCutGap)*.0)*(1.-cutLine*.98);
  col=mix(col,uFlashC,uFlash);
  gl_FragColor=vec4(col*uAlpha,uAlpha);
}`;
  function sh(t, s) { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(o)); return o; }
  function init(canvas) {
    cv = canvas; const opt = { alpha: false, antialias: false, premultipliedAlpha: true, powerPreference: 'high-performance' };
    gl = cv.getContext('webgl2', opt); isGL2 = !!gl; if (!gl) gl = cv.getContext('webgl', opt);
    if (!gl) return false;
    setup(); cv.addEventListener('webglcontextlost', e => e.preventDefault());
    cv.addEventListener('webglcontextrestored', () => { setup(); for (const k in tex) upload(k); });
    return true;
  }
  function setup() {
    prog = gl.createProgram(); gl.attachShader(prog, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog));
    gl.useProgram(prog); U = {}; const n = gl.getProgramParameter(prog, gl.ACTIVE_UNIFORMS);
    for (let i = 0; i < n; i++) { const a = gl.getActiveUniform(prog, i); U[a.name] = gl.getUniformLocation(prog, a.name); }
    buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW);
    const a = gl.getAttribLocation(prog, 'a'); gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
    ['tC', 'tB', 'tI', 'tD'].forEach((n, i) => gl.uniform1i(U[n], i));
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
  }
  const loadImg = src => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error('그림을 열지 못했다')); i.src = src; });
  async function load(id) {
    if (tex[id]) return; const A = ART[id];
    const [c, b, i, d] = await Promise.all([A.char, A.bg, A.ink, A.depth].map(loadImg));
    tex[id] = { img: [c, b, i, d], t: null }; upload(id);
  }
  function upload(id) {
    const T = tex[id]; T.t = T.img.map((im, k) => {
      const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, im);
      const mip = isGL2 && (k === 0 || k === 2); if (mip) gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mip ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      return t;
    });
  }
  function resize(w, h, maxDpr) { W = w; H = h; dpr = Math.min(devicePixelRatio || 1, maxDpr || 2); cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); gl.viewport(0, 0, cv.width, cv.height); }
  function begin(r = 0.012, g = 0.008, b = 0.012) { gl.clearColor(r, g, b, 1); gl.clear(gl.COLOR_BUFFER_BIT); gl.uniform2f(U.uView, W, H); }
  const D = { gaze: [0, 0], blink: [0, 0], head: 0, headOff: [0, 0], cam: [0, 0], shift: [0, 0], breath: 0, talk: 0, dark: 0, ink: 1, glow: 1, ab: 0, sat: 1, bri: 1, flash: 0, flashC: [1, 1, 1], alpha: 1, fade: 90, bg: .8, tint: [1, 1, 1], roll: 0, top: 0, bot: 0, cut: null, time: 0, char: 1, headFade: 0, botAt: .5 };
  function draw(id, o) {
    const T = tex[id]; if (!T) return; const A = ART[id], e = A.eyes, s = Object.assign({}, D, o);
    for (let i = 0; i < 4; i++) { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, T.t[i]); }
    const f1 = (n, v) => gl.uniform1f(U[n], v), f2 = (n, v) => gl.uniform2f(U[n], v[0], v[1]), f3 = (n, v) => gl.uniform3f(U[n], v[0], v[1], v[2]), f4 = (n, a, b, c, d) => gl.uniform4f(U[n], a, b, c, d);
    f4('uRect', ...s.rect); f2('uSize', [A.w, A.h]); f2('uAnchor', s.anchor); f2('uFocus', s.focus); f1('uScale', s.scale); f1('uRoll', s.roll);
    f4('uE0', ...e[0].slice(0, 4)); f4('uE1', ...e[1].slice(0, 4)); f4('uIr', e[0][5], e[0][6], e[1][5], e[1][6]);
    f4('uAng', e[0][4] * Math.PI / 180, e[1][4] * Math.PI / 180, 0, 0);
    f2('uFace', [(e[0][0] + e[1][0]) / 2, (e[0][1] + e[1][1]) / 2 + 30]); f2('uNeck', A.neck); f2('uMouth', A.mouth);
    f2('uGaze', s.gaze); f2('uBlink', Array.isArray(s.blink) ? s.blink : [s.blink, s.blink]); f1('uHead', s.head); f2('uHeadOff', s.headOff); f2('uCam', s.cam); f2('uShift', s.shift);
    f1('uBreath', s.breath); f1('uTalk', s.talk); f1('uTime', s.time); f1('uDark', s.dark); f1('uInk', s.ink); f1('uGlow', s.glow); f1('uAb', s.ab); f1('uCh', s.char); f1('uHd', s.headFade); f1('uBs', s.botAt);
    f1('uSat', s.sat); f1('uBri', s.bri); f1('uFlash', s.flash); f3('uFlashC', s.flashC); f1('uAlpha', s.alpha); f1('uFade', s.fade); f1('uBg', s.bg); f3('uTint', s.tint); f1('uTop', s.top); f1('uBot', s.bot);
    const ec = KNIGHTS[id].eye; f3('uEye', ec.map(v => v / 255));
    if (s.cut) { f4('uCut', s.cut.x, s.cut.y, s.cut.nx, s.cut.ny); f1('uCutK', s.cut.k); f1('uCutGap', s.cut.gap); } else { f4('uCut', 0, 0, 1, 0); f1('uCutK', 0); f1('uCutGap', 0); }
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }
  /* 두 눈을 수평으로 눕힌 '눈 띠' */
  function slit(id, rect, o = {}) {
    const e = ART[id].eyes, a = e[0], b = e[1], ang = Math.atan2(b[1] - a[1], b[0] - a[0]), dist = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const span = o.span || .32, scale = Math.min(rect[2] * span / dist, rect[3] / (o.tall || 46));
    draw(id, Object.assign({ rect, anchor: [rect[0] + rect[2] / 2, rect[1] + rect[3] * (o.at || .52)], focus: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], scale, roll: -ang, fade: 60, bg: .6 }, o));
  }
  return { init, load, resize, begin, draw, slit, faceOf: id => { const e = ART[id].eyes; return [(e[0][0] + e[1][0]) / 2, (e[0][1] + e[1][1]) / 2 + 30]; }, get dpr() { return dpr; }, ok: () => !!gl };
})();
