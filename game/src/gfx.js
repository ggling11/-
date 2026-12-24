// 그래픽 기반: 목판화 툰 재질, 화면 픽셀 기준 외곽선, 납작 그림자, 도형 합치기, 후처리.
import * as THREE from 'three';
THREE.ColorManagement.enabled = false;

export const PAL = {
  ink: '#0d0b14', night: '#171629', earth: '#51403f', paper: '#efe4cb', red: '#e4432b', gold: '#ffc23d',
  shade: '#7a4dff', blue: '#2f63b8', yellow: '#e9a92c', wood: '#a8633a',
};
export const col = h => new THREE.Color(h);

// 공용 유니폼. 모든 재질이 같은 객체를 나눠 쓴다
export const U = {
  uMoon: { value: new THREE.Vector3(-0.42, 0.78, 0.46).normalize() },
  uTorch: { value: Array.from({ length: 6 }, () => new THREE.Vector4(0, -99, 0, 0)) },
  uTime: { value: 0 }, uMem: { value: 0 }, uDim: { value: 0 }, uFogC: { value: col('#141328') },
  uFog: { value: new THREE.Vector2(26, 64) }, uCenter: { value: new THREE.Vector3() }, uNoise: { value: null },
  uRes: { value: new THREE.Vector2(1280, 720) }, uLine: { value: 2.2 }, uDawn: { value: 0 },
};
{ // 종이 결: 이어지는 잡음 한 장
  const n = 256, d = new Uint8Array(n * n * 4); let s = 7; const R = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const layer = (c) => { const g = Array.from({ length: c * c }, R); return (x, y) => { const u = x / n * c, v = y / n * c, i = u | 0, j = v | 0, f = u - i, h = v - j, q = (a, b) => g[((b + c) % c) * c + (a + c) % c], k = t => t * t * (3 - 2 * t); return (q(i, j) * (1 - k(f)) + q(i + 1, j) * k(f)) * (1 - k(h)) + (q(i, j + 1) * (1 - k(f)) + q(i + 1, j + 1) * k(f)) * k(h); }; };
  const a = layer(8), b = layer(24), c = layer(80), e = layer(16);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const k = (y * n + x) * 4; d[k] = 255 * (a(x, y) * .5 + b(x, y) * .3 + c(x, y) * .2); d[k + 1] = 255 * c(x, y); d[k + 2] = 255 * (e(x, y) * .6 + b(x, y) * .4); d[k + 3] = 255; }
  const t = new THREE.DataTexture(d, n, n); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true;
  U.uNoise.value = t;
}

export const LIGHT = /* glsl */`
uniform vec3 uMoon; uniform vec4 uTorch[6]; uniform float uTime, uMem, uDim, uDawn; uniform vec3 uFogC, uCenter; uniform vec2 uFog; uniform sampler2D uNoise;
float hatch(vec3 o, float freq){ float s = (o.y*1.0 + o.x*.42 + o.z*.27)*freq; float w = fwidth(s); float h = abs(fract(s)-.5)*2.; return mix(h, .5, smoothstep(.35, .8, w)); }
vec3 woodLight(vec3 base, vec3 N, vec3 W, float h, float self){
  float l = dot(N, uMoon)*.5+.5;
  float k = smoothstep(.0, .05, l - .50 + (h-.5)*.24);
  float k2 = smoothstep(.0, .05, l - .24 + (h-.5)*.20);
  vec3 moon = mix(vec3(.30,.29,.52), vec3(.60,.60,.82), k2); moon = mix(moon, vec3(1.0,.985,.95), k);
  moon = mix(moon, moon*vec3(1.05,.92,.80)+vec3(.10,.05,.0), uDawn);
  vec3 c = base*moon;
  float warm = 0.;
  for(int i=0;i<6;i++){ vec3 d = uTorch[i].xyz - W; float q = dot(d,d); float nd = dot(N, d/sqrt(q+.001))*.5+.5; warm += uTorch[i].w*smoothstep(.45,.6, nd+(h-.5)*.3)/(1.+q*.035); }
  c += base*vec3(1.,.46,.16)*min(warm,1.2)*.58;
  c = mix(c, base*1.02, self);
  return c;
}
vec3 finish(vec3 c, vec3 W){
  float g = dot(c, vec3(.3,.55,.15));
  c = mix(c, mix(vec3(g), vec3(.74,.80,1.)*g, .8), uMem*.34);          // 기억 구간: 색이 조금 바랜다
  c *= 1. - uDim;
  float f = smoothstep(uFog.x, uFog.y, distance(W.xz, uCenter.xz)); return mix(c, uFogC, f);
}`;

const INST = /* glsl */`
#ifdef USE_INSTANCING
attribute vec4 iTint; attribute vec4 iFx;
#endif
uniform vec4 uTint, uFx;`;

const mats = new Map();
// kind: 'body' | 'line' | 'shadow'
export function paperMat(kind, { inst = false, map = null, double = false, key = '', lineW = 1, extra = null } = {}) {
  const id = kind + inst + (map ? map.uuid : '') + double + key + lineW; if (mats.has(id)) return mats.get(id);
  const u = { ...U, uTint: { value: new THREE.Vector4(1, 1, 1, 0) }, uFx: { value: new THREE.Vector4(0, 0, 0, 0) }, uMap: { value: map }, uLineW: { value: lineW }, uCrack: { value: 0 }, ...(extra || {}) };
  const common = `${INST}
    attribute vec3 color; attribute float aKind; attribute vec3 aOut;
    varying vec3 vC, vN, vW, vO; varying vec4 vFx; varying float vK, vE; varying vec2 vUv;
    uniform vec2 uRes; uniform float uLine, uLineW; uniform vec3 uMoon; uniform float uTime;`;
  const world = `
    vec4 tint = uTint, fx = uFx; mat4 M = modelMatrix;
    #ifdef USE_INSTANCING
      M = modelMatrix * instanceMatrix; tint = iTint; fx = iFx;
    #endif
    vec4 W = M * vec4(position,1.); vFx = fx; vK = aKind; vE = tint.w; vO = position; vUv = uv;
    vC = aKind>.5&&aKind<1.5 ? tint.rgb : color; vW = W.xyz;`;
  let vs, fs;
  if (kind === 'body') {
    vs = `${common} void main(){ ${world} vN = normalize(mat3(M)*normal); gl_Position = projectionMatrix*viewMatrix*W; }`;
    fs = `${LIGHT} varying vec3 vC, vN, vW, vO; varying vec4 vFx; varying float vK, vE; varying vec2 vUv; uniform sampler2D uMap; uniform float uCrack;
    void main(){
      vec3 base = vC; vec3 N = normalize(vN); if(!gl_FrontFacing) N = -N;
      float fib = texture2D(uNoise, vO.xy*.55+vO.z*.31).r; float gold = 0.;
      #ifdef HASMAP
        vec4 m = texture2D(uMap, vUv); base = m.rgb;
      #endif
      base *= .90 + .2*fib;
      if(vE>.01 && !(vK>.5&&vK<1.5)){ float g = dot(base, vec3(.35,.5,.15)); base = mix(base, vec3(.96,.94,.90)*(.60+.44*smoothstep(.0,.75,g)), vE); }
      float h = hatch(vO, 7.5);
      vec3 c = woodLight(base, N, vW, h, vK>1.5 ? 1. : vE*.30);
      c += vec3(1.,.62,.16)*vFx.x*(.35+.65*pow(1.-abs(dot(N, normalize(cameraPosition-vW))),1.5));   // 금빛
      c = mix(c, vec3(1.,.95,.82), vFx.w);                                                            // 번쩍
      float n = texture2D(uNoise, vO.xy*.9+vO.zx*.37).r;                                              // 타 들어감
      if(vFx.y>.001){ float e = n*1.05 - vFx.y*1.2+.08; if(e<0.) discard; c = mix(vec3(1.,.45,.08), c, smoothstep(.0,.07,e)); c = mix(vec3(1.,.9,.5), c, smoothstep(.0,.02,e)); }
      gl_FragColor = vec4(finish(c, vW), 1.);
    }`;
  } else if (kind === 'line') {
    vs = `${common} void main(){ ${world} vN = normalize(mat3(M)*aOut); vec4 p = projectionMatrix*viewMatrix*W; vec4 q = projectionMatrix*viewMatrix*vec4(W.xyz+vN*.05,1.);
      vec2 d = q.xy/q.w - p.xy/p.w; d.x *= uRes.x/uRes.y; float L = length(d); d = L>1e-5 ? d/L : vec2(0.);
      float wob = .72+.56*fract(sin(dot(floor(position*9.),vec3(12.9,78.2,37.7)))*43758.5);     // 목판처럼 고르지 않은 선
      float px = uLine*uLineW*wob*(uRes.y/720.); d.x *= uRes.y/uRes.x; p.xy += d*px*2./uRes.y*p.w; p.z += .0006*p.w; gl_Position = p; }`;
    fs = `uniform sampler2D uNoise; uniform vec2 uFog; uniform vec3 uFogC, uCenter; varying vec3 vO, vW; varying vec4 vFx; varying float vE;
    void main(){ float n = texture2D(uNoise, vO.xy*.9+vO.zx*.37).r; if(vFx.y>.001 && n*1.05 - vFx.y*1.2+.08<0.) discard;
      vec3 c = mix(vec3(.05,.043,.08), vec3(.30,.20,.24), vE*.5); c = mix(c, vec3(.55,.26,.02), clamp(vFx.x,0.,1.)*.8);
      gl_FragColor = vec4(mix(c, uFogC, smoothstep(uFog.x,uFog.y,distance(vW.xz,uCenter.xz))),1.); }`;
  } else {
    vs = `${common} void main(){ ${world} float y = max(W.y,0.); W.xz -= uMoon.xz/uMoon.y*y; W.y = .018; vW = W.xyz; gl_Position = projectionMatrix*viewMatrix*W; }`;
    fs = `varying vec3 vW; varying vec4 vFx; void main(){ if(vFx.y>.5) discard; float s=(vW.x*.55+vW.z)*3.1; float w=fwidth(s); float h=abs(fract(s)-.5)*2.; float cut=smoothstep(.86-w,.86+w,h)*smoothstep(.7,.3,w); gl_FragColor = vec4(.085,.07,.13,1.-cut); }`;
  }
  const mat = new THREE.ShaderMaterial({ uniforms: u, vertexShader: vs, fragmentShader: fs, defines: map ? { HASMAP: 1 } : {}, side: kind === 'line' ? THREE.BackSide : double || kind === 'shadow' ? THREE.DoubleSide : THREE.FrontSide });
  if (kind === 'shadow') { mat.alphaToCoverage = true; mat.polygonOffset = true; mat.polygonOffsetFactor = -2; mat.polygonOffsetUnits = -2; }
  mats.set(id, mat); return mat;
}

// ── 도형 합치기 ── parts: [geometry, 색, 행렬, kind]
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler();
export const TR = (x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(sx, sy, sz));
export function merge(parts) {
  const P = [], N = [], C = [], K = [], UV = [];
  for (const [g0, c, m, kind = 0, paint] of parts) {
    const g = g0.index ? g0.toNonIndexed() : g0.clone(); if (m) g.applyMatrix4(m);
    const p = g.attributes.position, n = g.attributes.normal, uv = g.attributes.uv, cc = col(c), t = new THREE.Vector3();
    const flip = m && m.determinant() < 0;
    for (let i = 0; i < p.count; i++) {
      const j = flip ? i - i % 3 + [0, 2, 1][i % 3] : i;
      P.push(p.getX(j), p.getY(j), p.getZ(j)); N.push(n.getX(j), n.getY(j), n.getZ(j)); UV.push(uv ? uv.getX(j) : 0, uv ? uv.getY(j) : 0);
      let q = cc; if (paint) { t.fromBufferAttribute(g0.index ? g0.toNonIndexed().attributes.position : g0.attributes.position, j - j % 3); q = col(paint(t)); }
      C.push(q.r, q.g, q.b); K.push(kind);
    }
  }
  return finishGeo(P, N, C, K, UV);
}
export function finishGeo(P, N, C, K, UV) {
  const g = new THREE.BufferGeometry(), f = (a, n) => new THREE.Float32BufferAttribute(a, n);
  g.setAttribute('position', f(P, 3)); g.setAttribute('normal', f(N, 3)); g.setAttribute('color', f(C, 3)); g.setAttribute('aKind', f(K, 1)); g.setAttribute('uv', f(UV, 2));
  // 외곽선용: 같은 자리 꼭짓점의 법선을 평균 낸다 (모서리가 갈라지지 않게)
  const map = new Map(), key = i => `${Math.round(P[i * 3] * 500)},${Math.round(P[i * 3 + 1] * 500)},${Math.round(P[i * 3 + 2] * 500)}`, O = new Float32Array(P.length);
  const n = P.length / 3; for (let i = 0; i < n; i++) { const k = key(i), v = map.get(k) || [0, 0, 0]; v[0] += N[i * 3]; v[1] += N[i * 3 + 1]; v[2] += N[i * 3 + 2]; map.set(k, v); }
  for (let i = 0; i < n; i++) { const v = map.get(key(i)), L = Math.hypot(...v) || 1; O[i * 3] = v[0] / L; O[i * 3 + 1] = v[1] / L; O[i * 3 + 2] = v[2] / L; }
  g.setAttribute('aOut', new THREE.BufferAttribute(O, 3)); g.computeBoundingSphere(); return g;
}
// 단면은 아래→위 순서여야 면이 바깥을 본다. 거꾸로 적힌 단면은 여기서 뒤집는다
export const lathe = (pts, seg = 20) => { const q = pts[0][1] > pts[pts.length - 1][1] ? [...pts].reverse() : pts; return new THREE.LatheGeometry(q.map(p => new THREE.Vector2(p[0], p[1])), seg); };
export function smooth(g) { // 같은 자리 꼭짓점의 법선을 평균 낸다 (회전체 이음매 제거)
  const p = g.attributes.position, n = g.attributes.normal, m = new Map(), key = i => `${p.getX(i).toFixed(3)},${p.getY(i).toFixed(3)},${p.getZ(i).toFixed(3)}`;
  for (let i = 0; i < p.count; i++) { const k = key(i), v = m.get(k) || new THREE.Vector3(); v.x += n.getX(i); v.y += n.getY(i); v.z += n.getZ(i); m.set(k, v); }
  for (let i = 0; i < p.count; i++) { const v = m.get(key(i)).clone().normalize(); n.setXYZ(i, v.x, v.y, v.z); } return g;
}

// 탈이 보이는 자리는 1, 춤꾼이 보이는 자리는 2로 적어 둔다 → 탈에 가린 '지금의 나'를 그 자리에만 다시 그린다
export const seenAs = (m, ref) => { m.stencilWrite = true; m.stencilRef = ref; m.stencilFunc = THREE.AlwaysStencilFunc; m.stencilZPass = THREE.ReplaceStencilOp; };
export function seeThrough(t, inst) {
  const V = `${INST} attribute vec3 color, aOut; attribute float aKind; varying vec3 vC, vN; uniform vec2 uRes; uniform float uLine; void main(){ mat4 M=modelMatrix*instanceMatrix; vec4 p=projectionMatrix*viewMatrix*M*vec4(position,1.); if(iTint.w>.01||iFx.y>.01){ gl_Position=vec4(2.,2.,2.,1.); return; } vC=aKind>.5&&aKind<1.5?iTint.rgb:color; vN=normalize(mat3(M)*normal);`;
  const mk = (tail, fs, o) => Object.assign(new THREE.ShaderMaterial({ uniforms: U, vertexShader: V + tail + ' }', fragmentShader: fs }), { stencilWrite: true, stencilRef: 1, stencilFunc: THREE.EqualStencilFunc }, o);
  const edge = 'vec4 q=projectionMatrix*viewMatrix*(M*vec4(position,1.)+vec4(normalize(mat3(M)*aOut)*.05,0.)); vec2 d=q.xy/q.w-p.xy/p.w; d.x*=uRes.x/uRes.y; float L=length(d); d=L>1e-5?d/L:vec2(0.); d*=uLine*1.5*(uRes.y/720.); d.x*=uRes.y/uRes.x; p.xy+=d*2./uRes.y*p.w;';
  const far = mk(edge + ' p.z=p.w*.99999; gl_Position=p;', 'void main(){ gl_FragColor=vec4(0.); }', { colorWrite: false, depthFunc: THREE.AlwaysDepth, side: THREE.DoubleSide });
  const rim = mk(edge + ' p.z+=.0006*p.w; gl_Position=p;', 'void main(){ gl_FragColor=vec4(1.,.97,.88,1.); }', { side: THREE.BackSide });
  const body = mk(' gl_Position=p;', 'uniform vec3 uMoon; varying vec3 vC,vN; void main(){ gl_FragColor=vec4(vC*mix(.80,1.04,step(.05,dot(normalize(vN),normalize(uMoon)))),1.); }', {});
  return [far, rim, body].map((m, k) => { const q = new THREE.InstancedMesh(t.body.geometry, m, inst); q.instanceMatrix = t.body.instanceMatrix; q.frustumCulled = false; q.renderOrder = .5 + k * .1; return q; });
}

// 몸·선·그림자 세 겹을 한 번에
export function triple(geo, { inst = 0, map = null, double = false, key = '', shadow = true, lineW = 1, extra } = {}) {
  const grp = new THREE.Group(), out = { group: grp, meshes: [] };
  const opt = { inst: !!inst, map, double, key, lineW, extra };
  if (inst) {
    geo.setAttribute('iTint', new THREE.InstancedBufferAttribute(new Float32Array(inst * 4), 4).setUsage(THREE.DynamicDrawUsage));
    geo.setAttribute('iFx', new THREE.InstancedBufferAttribute(new Float32Array(inst * 4), 4).setUsage(THREE.DynamicDrawUsage));
  }
  let shared = null;
  for (const k of shadow ? ['body', 'line', 'shadow'] : ['body', 'line']) {
    const mat = paperMat(k, opt); let m;
    if (inst) { m = new THREE.InstancedMesh(geo, mat, inst); if (shared) m.instanceMatrix = shared; else { shared = m.instanceMatrix; shared.setUsage(THREE.DynamicDrawUsage); } }
    else m = new THREE.Mesh(geo, mat);
    m.frustumCulled = false; m.renderOrder = k === 'shadow' ? -1 : 0; grp.add(m); out.meshes.push(m); out[k] = m;
  }
  out.mats = out.meshes.map(m => m.material); return out;
}

// ── 후처리 ──
export class Post {
  constructor(renderer) {
    this.r = renderer; this.scale = 1;
    const rt = (o = {}) => new THREE.WebGLRenderTarget(8, 8, { minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false, ...o });
    this.scene = rt({ samples: 4, depthBuffer: true, stencilBuffer: true }); this.a = rt(); this.b = rt();
    this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); this.sc = new THREE.Scene(); this.sc.add(this.quad);
    const vs = 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }';
    this.mBright = new THREE.ShaderMaterial({ vertexShader: vs, depthTest: false, uniforms: { t: { value: null }, px: { value: new THREE.Vector2() } }, fragmentShader: `uniform sampler2D t; uniform vec2 px; varying vec2 vUv; void main(){ vec3 c=vec3(0.); for(int i=-1;i<=1;i+=2)for(int j=-1;j<=1;j+=2) c+=texture2D(t,vUv+px*vec2(i,j)).rgb; c*=.25; float w=smoothstep(.86,1.,max(c.r,max(c.g,c.b)))*smoothstep(.30,.62,max(c.r,max(c.g,c.b))-min(c.r,min(c.g,c.b))); gl_FragColor=vec4(c*w,1.); }` });
    this.mBlur = new THREE.ShaderMaterial({ vertexShader: vs, depthTest: false, uniforms: { t: { value: null }, d: { value: new THREE.Vector2() } }, fragmentShader: `uniform sampler2D t; uniform vec2 d; varying vec2 vUv; void main(){ vec3 c=texture2D(t,vUv).rgb*.227; c+=(texture2D(t,vUv+d*1.38).rgb+texture2D(t,vUv-d*1.38).rgb)*.316; c+=(texture2D(t,vUv+d*3.23).rgb+texture2D(t,vUv-d*3.23).rgb)*.0703; gl_FragColor=vec4(c,1.); }` });
    this.u = { t: { value: null }, b: { value: null }, uNoise: U.uNoise, uRes: U.uRes, uInv: { value: 0 }, uRew: { value: 0 }, uTime: U.uTime, uVig: { value: 1 }, uFade: { value: 0 }, uFadeC: { value: col('#0b0a14') }, uShock: { value: new THREE.Vector4(.5, .5, 0, 0) }, uSat: { value: 1 } };
    this.mOut = new THREE.ShaderMaterial({ vertexShader: vs, depthTest: false, uniforms: this.u, fragmentShader: `
      uniform sampler2D t,b,uNoise; uniform vec2 uRes; uniform float uInv,uRew,uTime,uVig,uFade,uSat; uniform vec3 uFadeC; uniform vec4 uShock; varying vec2 vUv;
      void main(){ vec2 uv=vUv; vec2 q=uv-.5; float asp=uRes.x/uRes.y;
        if(uShock.w>0.){ vec2 d=(uv-uShock.xy)*vec2(asp,1.); float r=length(d); float k=exp(-pow((r-uShock.z)*9.,2.))*uShock.w; uv-=d/max(r,.001)*k*.03; }
        if(uRew>0.){ float band=texture2D(uNoise, vec2(.13, uv.y*.9+uTime*1.7)).g; uv.x += (band-.5)*.05*uRew; uv = .5+(uv-.5)*(1.-.04*uRew); }
        vec3 c=texture2D(t,uv).rgb;
        if(uRew>0.){ c.r=mix(c.r,texture2D(t,uv+vec2(.006*uRew,0.)).r,.8); c.b=mix(c.b,texture2D(t,uv-vec2(.006*uRew,0.)).b,.8); }
        c+=texture2D(b,uv).rgb*.75; float mx=max(c.r,max(c.g,c.b)); if(mx>1.) c=mix(c/mx, vec3(1.), min(.55,(mx-1.)*.6));      // 넘친 금빛이 레몬색으로 꺾이지 않게
        float g=dot(c,vec3(.3,.55,.15)); c=mix(vec3(g),c,uSat);
        vec2 pu=vUv*uRes/uRes.y*3.1; float fib=texture2D(uNoise,pu).r*.6+texture2D(uNoise,pu*2.3).g*.4; c*=.93+.14*fib;       // 고정된 종이 결 (움직이지 않는다)
        if(uInv>0.){ float gold=smoothstep(.10,.30,c.r-c.b)*smoothstep(.45,.7,c.r); float lum=smoothstep(.34,.40,g+(fib-.5)*.12); vec3 iv=mix(vec3(.05,.04,.08),vec3(.95,.90,.79),lum); iv=mix(iv,vec3(1.,.72,.16),gold); c=mix(c,iv,uInv); }
        if(uRew>0.){ float g2=dot(c,vec3(.3,.55,.15)); c=mix(c, mix(vec3(.10,.08,.16),vec3(.93,.88,.78),smoothstep(.02,.75,g2)), uRew*.75); }
        float v=dot(q*vec2(1.,1.15),q*vec2(1.,1.15)); c*=1.-uVig*smoothstep(.16,.62,v)*.72;
        float fr=smoothstep(0.,1.,uFade*1.35-fib*.35); c=mix(c,uFadeC,fr);
        gl_FragColor=vec4(c,1.); }` });
  }
  size(w, h) { const s = this.scale; w = Math.max(2, w * s | 0); h = Math.max(2, h * s | 0); this.scene.setSize(w, h); this.a.setSize(w >> 2, h >> 2); this.b.setSize(w >> 2, h >> 2); this.w = w; this.h = h; U.uRes.value.set(w, h); }
  pass(mat, target) { this.quad.material = mat; this.r.setRenderTarget(target); this.r.render(this.sc, this.cam); }
  render(scene, camera) {
    this.r.setRenderTarget(this.scene); this.r.clear(); this.r.render(scene, camera);
    this.mBright.uniforms.t.value = this.scene.texture; this.mBright.uniforms.px.value.set(1 / this.w, 1 / this.h); this.pass(this.mBright, this.a);
    for (const k of [1, 2]) {
      this.mBlur.uniforms.t.value = this.a.texture; this.mBlur.uniforms.d.value.set(k * 4 / this.w, 0); this.pass(this.mBlur, this.b);
      this.mBlur.uniforms.t.value = this.b.texture; this.mBlur.uniforms.d.value.set(0, k * 4 / this.h); this.pass(this.mBlur, this.a);
    }
    this.u.t.value = this.scene.texture; this.u.b.value = this.a.texture; this.pass(this.mOut, null);
  }
}

// ── 띠(상모 끈, 한삼, 종이 술): 베를레 사슬을 한 메시로 ──
export class Ribbons {
  constructor(max = 90, P = 16) {
    this.max = max; this.P = P; this.list = [];
    const n = max * P * 2, g = this.geo = new THREE.BufferGeometry(), dyn = (s) => { const a = new THREE.BufferAttribute(new Float32Array(n * s), s); a.setUsage(THREE.DynamicDrawUsage); return a; };
    this.pos = dyn(3); this.colr = dyn(4); this.side = dyn(3); g.setAttribute('position', this.pos); g.setAttribute('aCol', this.colr); g.setAttribute('aSide', this.side);
    const idx = []; for (let r = 0; r < max; r++) for (let i = 0; i < P - 1; i++) { const a = (r * P + i) * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } g.setIndex(idx);
    const vs = sh => `attribute vec4 aCol; attribute vec3 aSide; varying vec4 vC; varying vec3 vS, vW; uniform vec3 uMoon; void main(){ vC=aCol; vS=aSide; vec3 W=position; ${sh ? 'float y=max(W.y,0.); W.xz-=uMoon.xz/uMoon.y*y; W.y=.02;' : ''} vW=W; gl_Position=projectionMatrix*viewMatrix*vec4(W,1.); }`;
    const m = new THREE.ShaderMaterial({ uniforms: U, side: THREE.DoubleSide, vertexShader: vs(false), fragmentShader: `${LIGHT} varying vec4 vC; varying vec3 vS, vW;
      void main(){ vec3 N=normalize(cross(dFdx(vW),dFdy(vW))); if(dot(N,cameraPosition-vW)<0.) N=-N; float h=hatch(vec3(vS.x,vS.y*1.5,0.),2.);
        vec3 c=woodLight(vC.rgb,normalize(N+vec3(0.,.8,0.)),vW,h,vC.a); float e=abs(vS.x); float w=fwidth(vS.x); float edge=smoothstep(1.-w*1.6,1.-w*.6,e); if(vS.z>.5) edge*=0.; c=mix(c,vec3(.06,.05,.09),edge*(1.-step(1.01,vC.a)));
        gl_FragColor=vec4(finish(c,vW),1.); }` });
    const s = new THREE.ShaderMaterial({ uniforms: U, side: THREE.DoubleSide, vertexShader: vs(true), fragmentShader: 'void main(){ gl_FragColor=vec4(.085,.07,.13,1.); }' }); s.polygonOffset = true; s.polygonOffsetFactor = -2; s.polygonOffsetUnits = -2;
    this.group = new THREE.Group(); const a = new THREE.Mesh(g, m), b = new THREE.Mesh(g, s); a.frustumCulled = b.frustumCulled = false; b.renderOrder = -1; this.group.add(b, a);
  }
  add(o) { const r = { n: this.P, len: 3, w: .1, w2: null, color: [1, 1, 1], self: 0, grav: 5, drag: .9, on: true, x: 0, y: 1, z: 0, thin: 0, ...o }; r.p = Array.from({ length: r.n }, (_, i) => ({ x: r.x, y: r.y - i * r.len / r.n * .3, z: r.z, ox: r.x, oy: r.y, oz: r.z })); this.list.push(r); return r; }
  remove(r) { const i = this.list.indexOf(r); if (i >= 0) this.list.splice(i, 1); }
  reset(r) { r.p.forEach((q, i) => { q.x = q.ox = r.x; q.z = q.oz = r.z; q.y = q.oy = r.y - i * r.len / r.n * .5; }); }
  step(dt, wind = 0) {
    dt = Math.min(dt, 1 / 30); if (dt <= 0) return; const t = U.uTime.value;
    for (const r of this.list) {
      if (!r.on) continue; const seg = r.len / (r.n - 1), p = r.p; if (Math.hypot(p[0].x - r.x, p[0].z - r.z) > 5) { this.reset(r); }
      p[0].x = r.x; p[0].y = r.y; p[0].z = r.z; const k = Math.pow(r.drag, dt * 60);
      for (let i = 1; i < r.n; i++) { const q = p[i], vx = (q.x - q.ox) * k, vy = (q.y - q.oy) * k, vz = (q.z - q.oz) * k; q.ox = q.x; q.oy = q.y; q.oz = q.z; const s = Math.sin(t * 2.1 + i * .7 + r.x) * wind; q.x += vx + s * dt * dt; q.y += vy - r.grav * dt * dt; q.z += vz + s * .6 * dt * dt; if (r.push) r.push(q, i, dt); }
      for (let it = 0; it < 4; it++) for (let i = 1; i < r.n; i++) { const a = p[i - 1], b = p[i]; let dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z; const d = Math.hypot(dx, dy, dz) || 1e-4, f = (d - seg) / d; if (i === 1) { b.x -= dx * f; b.y -= dy * f; b.z -= dz * f; } else { dx *= f * .5; dy *= f * .5; dz *= f * .5; a.x += dx; a.y += dy; a.z += dz; b.x -= dx; b.y -= dy; b.z -= dz; } const fl = .05 + i * .014; if (b.y < fl) { b.y = fl;       /* 마디마다 바닥 높이를 달리해 접힌 천이 겹쳐 번쩍이지 않게 */ b.ox += (b.x - b.ox) * .4; b.oz += (b.z - b.oz) * .4; } }
    }
  }
  write(cam) {
    const P = this.pos.array, C = this.colr.array, S = this.side.array; let v = 0; const cx = cam.position.x, cy = cam.position.y, cz = cam.position.z, N = this.P;
    let k = 0;
    for (const r of this.list) {
      if (!r.on || k >= this.max) continue; k++;
      for (let i = 0; i < N; i++) {
        const j = Math.min(i, r.n - 1), q = r.p[j], a = r.p[Math.max(0, j - 1)], b = r.p[Math.min(r.n - 1, j + 1)]; const tx = b.x - a.x, ty = b.y - a.y, tz = b.z - a.z, wx = cx - q.x, wy = cy - q.y, wz = cz - q.z;
        let sx = ty * wz - tz * wy, sy = tz * wx - tx * wz, sz = tx * wy - ty * wx; const L = Math.hypot(sx, sy, sz) || 1, u = j / (r.n - 1), w = (r.w + ((r.w2 ?? r.w) - r.w) * u) * .5 * (r.vis ?? 1); sx *= w / L; sy *= w / L; sz *= w / L;
        for (const s of [-1, 1]) { P[v * 3] = q.x + sx * s; P[v * 3 + 1] = q.y + sy * s; P[v * 3 + 2] = q.z + sz * s; C[v * 4] = r.color[0]; C[v * 4 + 1] = r.color[1]; C[v * 4 + 2] = r.color[2]; C[v * 4 + 3] = r.self; S[v * 3] = s; S[v * 3 + 1] = u * r.len; S[v * 3 + 2] = r.thin; v++; }
      }
    }
    this.geo.setDrawRange(0, k * (N - 1) * 6); this.pos.needsUpdate = this.colr.needsUpdate = this.side.needsUpdate = true;
  }
}
