// 밤마당: 다진 흙바닥, 횃불, 금줄, 종이로 오린 구경꾼, 달과 산.
import * as THREE from 'three';
import { merge, lathe, TR, triple, LIGHT, PAL, U, col } from './gfx.js';
import { rng } from './sim.js';

export const TORCH_R = 13.4;
export class World {
  constructor(scene) {
    this.scene = scene; const g = this.group = new THREE.Group(); scene.add(g); this.jump = 0; this.dawn = 0;
    // ── 땅 ──
    this.gm = new THREE.ShaderMaterial({ uniforms: { ...U, uPulse: { value: 0 }, uTone: { value: col('#5c4750') }, uEdge: { value: 0 } }, vertexShader: 'varying vec3 vW; void main(){ vW=(modelMatrix*vec4(position,1.)).xyz; gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.); }',
      fragmentShader: `${LIGHT} varying vec3 vW; uniform vec3 uTone; uniform float uPulse, uEdge;
      float ln(float s, float th){ float w=fwidth(s); return smoothstep(th-w, th+w, abs(fract(s)-.5)*2.); }
      void main(){ vec2 p=vW.xz; float r=length(p), a=atan(p.y,p.x); float n=texture2D(uNoise,p*.045).r, n2=texture2D(uNoise,p*.19).r, n3=texture2D(uNoise,p*.011).b;
        vec3 yard=mix(uTone*.74, uTone*1.05, smoothstep(.35,.62,n)); yard=mix(yard, uTone*1.2, smoothstep(.60,.64,n2)*.35);
        // 끌로 판 동심원과 잔칼질
        float rr=r+ (n-.5)*.9; float fade=smoothstep(.9,.3,fwidth(rr*1.6)); float g1=ln(rr*1.6,.86)*step(.44,n2)*fade; yard=mix(yard, uTone*.50, g1*.8);
        float ring=1.-smoothstep(.05,.09,abs(r-4.2-(n2-.5)*.12)); ring+=1.-smoothstep(.05,.09,abs(r-8.2-(n2-.5)*.14)); yard=mix(yard, uTone*1.55, ring*.30);
        vec3 grass=mix(vec3(.115,.120,.205),vec3(.155,.165,.255),smoothstep(.4,.6,n3)); float hs=(p.y*1.0+sin(p.x*.8+n*5.)*.5)*1.15; float tuft=ln(hs,.80)*step(.52,texture2D(uNoise,p*.11+.3).r)*smoothstep(.9,.3,fwidth(hs)); grass=mix(grass, vec3(.23,.25,.36), tuft*.55);
        float eN=(texture2D(uNoise,vec2(a*.9,r*.05)).r-.5)*.9; float in_=1.-smoothstep(12.0,12.1,r+eN); vec3 base=mix(grass,yard,in_); float rim=(1.-smoothstep(.10,.16,abs(r+eN-12.12))); base=mix(base, vec3(.06,.05,.09), rim*.9);
        float h=.5+(n2-.5)*1.6; vec3 N=vec3(0.,1.,0.); vec3 c=mix(base*vec3(1.,.985,.95), woodLight(base,N,vW,h,0.), .72);
        c+=vec3(1.,.70,.22)*uPulse*(1.-smoothstep(0.,.10,abs(r-uPulse*0.-12.)/12.))*.0;
        gl_FragColor=vec4(finish(c,vW),1.); }` });
    const ground = new THREE.Mesh(new THREE.CircleGeometry(95, 80), this.gm); ground.rotation.x = -Math.PI / 2; ground.renderOrder = -5; g.add(ground);
    // ── 하늘 ──
    this.sm = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: { ...U, uMoonP: { value: new THREE.Vector3(-.30, .30, -.92).normalize() } }, vertexShader: 'varying vec3 vD; void main(){ vD=position; vec4 p=projectionMatrix*viewMatrix*vec4(position+cameraPosition,1.); gl_Position=p.xyww; }',
      fragmentShader: `uniform sampler2D uNoise; uniform vec3 uMoonP; uniform float uDawn, uDim, uTime; varying vec3 vD;
      void main(){ vec3 d=normalize(vD); float y=d.y; vec3 c=mix(vec3(.135,.125,.250),vec3(.050,.048,.120),smoothstep(-.02,.5,y)); vec3 dw=mix(vec3(.98,.62,.40),vec3(.42,.45,.66),smoothstep(.0,.45,y)); c=mix(c,dw,uDawn);
        vec2 q=vec2(atan(d.x,-d.z)*2.2,y*5.); float n=texture2D(uNoise,q*vec2(.12,.35)+vec2(uTime*.0015,0.)).r; float s=(y*30.+n*7.); float w=fwidth(s); float l=smoothstep(.72-w,.72+w,abs(fract(s)-.5)*2.); float cl=smoothstep(.50,.62,n)*smoothstep(.62,.12,y); c=mix(c,c*1.5+vec3(.03,.03,.05),l*cl*.65);
        float m=acos(clamp(dot(d,uMoonP),-1.,1.)); float mw=fwidth(m); float disc=1.-smoothstep(.150-mw,.150+mw,m); vec3 mc=vec3(.97,.92,.80)*(.90+.14*texture2D(uNoise,d.xy*2.6).r); mc=mix(mc, mc*.86, smoothstep(.52,.56,texture2D(uNoise,d.xy*1.5+.2).r)); c=mix(c,mix(mc,c,uDawn*.85),disc);
        for(int i=0;i<4;i++){ float R=.185+float(i)*.045; float k=1.-smoothstep(.0035,.0035+mw,abs(m-R-(n-.5)*.018)); c=mix(c,vec3(.55,.52,.60),k*(.42-float(i)*.10)*(1.-uDawn)); }
        gl_FragColor=vec4(c*(1.-uDim*.8),1.); }` });
    const sky = new THREE.Mesh(new THREE.SphereGeometry(80, 32, 20), this.sm); sky.renderOrder = -10; sky.frustumCulled = false; g.add(sky);
    this.cards(g); this.torches(g); this.crowd(g);
  }
  // 산·솔숲·초가: 오려 붙인 종이 겹
  cards(g) {
    const R = rng(11), layer = (r, h, c, f, y0 = 0) => { const s = new THREE.Shape(), n = 160, a0 = -2.2, a1 = 2.2; const P = [], I = []; for (let i = 0; i <= n; i++) { const u = i / n, a = a0 + (a1 - a0) * u, x = Math.sin(a) * r, z = -Math.cos(a) * r; P.push(x, -1, z, x, y0 + f(u) * h, z); if (i < n) { const k = i * 2; I.push(k, k + 2, k + 1, k + 1, k + 2, k + 3); } } const ge = new THREE.BufferGeometry(); ge.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); ge.setIndex(I); const m = new THREE.Mesh(ge, new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { ...U, uC: { value: col(c) } }, vertexShader: 'varying vec3 vP; void main(){ vP=position; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }', fragmentShader: `uniform vec3 uC; uniform float uDawn,uDim; uniform sampler2D uNoise; varying vec3 vP; void main(){ float s=vP.y*1.3+vP.x*.35; float n=texture2D(uNoise,vP.xy*.03).r; float w=fwidth(s); float l=smoothstep(.80-w,.80+w,abs(fract(s)-.5)*2.)*step(.5,n)*smoothstep(.8,.3,w); vec3 c=mix(uC,uC*1.35+.02,l); c=mix(c,c*.6+vec3(.42,.27,.24),uDawn*.8); gl_FragColor=vec4(c*(1.-uDim*.8),1.); }` })); m.renderOrder = -8; g.add(m); };
    const rough = (seed, oct) => { const r = rng(seed), k = Array.from({ length: oct }, () => [2 + r() * 9, r() * 6.28, r()]); return u => .45 + k.reduce((a, [f, p, w]) => a + Math.sin(u * f * 3 + p) * w * .12, 0); };
    layer(70, 21, '#191832', rough(3, 6)); layer(58, 14, '#14132a', rough(8, 7)); layer(46, 8, '#100f22', rough(5, 9));
    // 소나무와 초가
    const pine = (c1, c2) => { const p = [[new THREE.CylinderGeometry(.16, .30, 3.4, 7), c2, TR(0, 1.7, 0, 0, 0, .06)]]; for (let i = 0; i < 4; i++) p.push([S(1, 12, 7), c1, TR(Math.sin(i * 2.4) * .9 * (1 - i * .15), 2.7 + i * .85, Math.cos(i * 2.4) * .5, 0, i, 0, 1.7 - i * .28, .46, 1.25 - i * .2)]); return merge(p); };
    const pg = pine('#1d3140', '#1d1722'), inst = (geo, list) => { const t = triple(geo, { inst: list.length, key: 'prop', shadow: false }), m = new THREE.Matrix4(); list.forEach((q, i) => { t.body.setMatrixAt(i, TR(q[0], 0, q[1], 0, q[2], 0, q[3])); }); g.add(t.group); return t; };
    const pl = []; for (let i = 0; i < 26; i++) { const a = -2.25 + i / 25 * 4.5 + (R() - .5) * .12, r = 21 + R() * 9; pl.push([Math.sin(a) * r, -Math.cos(a) * r, R() * 6, 1.05 + R() * .75]); } inst(pg, pl);
    const hut = merge([[new THREE.CylinderGeometry(1.7, 1.8, 1.7, 12), '#3a2c30', TR(0, .85, 0, 0, 0, 0, 1.25, 1, 1)], [lathe([[0, 3.35], [.9, 3.15], [2.3, 2.1], [2.75, 1.55], [2.6, 1.42], [0, 1.4]], 20), '#4d4048', TR(0, 0, 0, 0, 0, 0, 1.2, 1, 1)], [new THREE.BoxGeometry(.75, 1.0, .1), '#ffb84a', TR(.0, .72, 1.78), 2], [new THREE.BoxGeometry(.08, 1.0, .12), '#1a1420', TR(0, .72, 1.80)], [new THREE.BoxGeometry(.75, .07, .12), '#1a1420', TR(0, .80, 1.80)]]);
    inst(hut, [[-16.5, -15.5, .75, 1.05], [17.5, -14, -.85, 1.1], [3.5, -23, -.12, 1.15], [-9, -24, .3, .95]]);
    // 돌과 장승
    const js = merge([[new THREE.CylinderGeometry(.36, .44, 3.3, 10), '#5d3a28', TR(0, 1.65, 0)], [new THREE.CylinderGeometry(.62, .42, .5, 10), '#33202a', TR(0, 3.35, 0)], [S(.14), '#efe2c6', TR(-.16, 2.75, .34)], [S(.14), '#efe2c6', TR(.16, 2.75, .34)], [S(.06), '#120e18', TR(-.16, 2.75, .46)], [S(.06), '#120e18', TR(.16, 2.75, .46)], [new THREE.ConeGeometry(.13, .4, 6), '#8a5636', TR(0, 2.5, .42, -.3)], [new THREE.BoxGeometry(.44, .16, .1), '#efe2c6', TR(0, 2.14, .38)]]);
    inst(js, [[-14.6, -4.6, .9, 1.0], [14.6, -4.6, -.9, 1.0]]);
  }
  torches(g) {
    this.tp = []; const post = merge([[new THREE.CylinderGeometry(.09, .13, 3.3, 7), '#4b3022', TR(0, 1.65, 0)], [new THREE.CylinderGeometry(.42, .20, .5, 9), '#2a1c20', TR(0, 3.4, 0)], [new THREE.TorusGeometry(.40, .05, 6, 14), '#8a5a34', TR(0, 3.6, 0, Math.PI / 2)], ...[0, 1, 2].map(i => [new THREE.CylinderGeometry(.05, .07, 1.5, 5), '#4b3022', TR(Math.sin(i * 2.09) * .4, .6, Math.cos(i * 2.09) * .4, Math.cos(i * 2.09) * -.5, 0, Math.sin(i * 2.09) * .5)])]);
    const A = [-2.42, -1.55, -.62, .62, 1.55, 2.42], t = triple(post, { inst: 6, key: 'prop' }); g.add(t.group); const pts = A.map(a => new THREE.Vector3(Math.sin(a) * TORCH_R, 0, -Math.cos(a) * TORCH_R)); pts.forEach((p, i) => { t.body.setMatrixAt(i, TR(p.x, 0, p.z)); this.tp.push(p); });
    this.fm = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { ...U, uOn: { value: 1 } }, vertexShader: `attribute float aS; varying vec2 vUv; varying float vS; void main(){ vUv=uv; vS=aS; vec4 c=viewMatrix*vec4(instanceMatrix[3].xyz,1.); float k=length(instanceMatrix[0].xyz); c.xy+=position.xy*k; gl_Position=projectionMatrix*c; }`,
      fragmentShader: `uniform sampler2D uNoise; uniform float uTime,uOn; varying vec2 vUv; varying float vS; void main(){ vec2 p=vec2(vUv.x-.5,vUv.y); float n=texture2D(uNoise,vec2(p.x*.55+vS,p.y*.38-uTime*.42+vS)).r; float x=abs(p.x+(n-.5)*.42*p.y); float sh=.30*sqrt(max(0.,p.y*1.15))*(1.-p.y)*2.2; float d=x-sh*(.55+n*.62)*uOn; float w=fwidth(d)*1.2; float a=1.-smoothstep(0.,w,d); vec3 c=mix(vec3(.90,.24,.10),vec3(1.,.52,.12),1.-smoothstep(-.075,-.055,d)); c=mix(c,vec3(1.,.90,.55),1.-smoothstep(-.15,-.13,d)); if(a<.02) discard; gl_FragColor=vec4(c,a); }` });
    const fg = new THREE.PlaneGeometry(1.7, 2.6); fg.translate(0, 1.05, 0); fg.setAttribute('aS', new THREE.InstancedBufferAttribute(new Float32Array(A.map((_, i) => i * .37)), 1)); this.flames = new THREE.InstancedMesh(fg, this.fm, 7); fg.setAttribute('aS', new THREE.InstancedBufferAttribute(new Float32Array([0, 1, 2, 3, 4, 5, 6].map(i => i * .37)), 1)); this.flames.frustumCulled = false; this.flames.renderOrder = 6; pts.forEach((p, i) => this.flames.setMatrixAt(i, TR(p.x, 3.62, p.z))); this.flames.setMatrixAt(6, TR(0, -50, 0)); g.add(this.flames);
    // 금줄: 횃불 사이를 잇는 새끼줄과 흰 종이
    const parts = [], paper = new THREE.PlaneGeometry(.24, .62); paper.translate(0, -.32, 0); for (let k = 0; k < 5; k++) { const a = pts[k], b = pts[k + 1], n = 14; let prev = null; for (let i = 0; i <= n; i++) { const u = i / n, p = a.clone().lerp(b, u); const L = Math.hypot(p.x, p.z), q = 1 + (TORCH_R / L - 1) * .0; p.x *= q; p.z *= q; p.y = 3.15 - Math.sin(u * Math.PI) * .95; if (prev) { const m = prev.clone().add(p).multiplyScalar(.5), d = p.clone().sub(prev), o = new THREE.Object3D(); o.position.copy(m); o.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize()); o.updateMatrix(); parts.push([new THREE.CylinderGeometry(.045, .045, d.length() * 1.05, 5), '#a58a58', o.matrix]); } if (i % 2 === 1) parts.push([paper, '#f2ead6', TR(p.x, p.y, p.z, (i % 3 - 1) * .14, Math.atan2(-a.x - b.x, -a.z - b.z) + (i % 5 - 2) * .1, (i % 3 - 1) * .1)]); prev = p; } }
    const rope = triple(merge(parts), { key: 'prop', double: true, shadow: false }); g.add(rope.group);
  }
  crowd(g) {
    // 오려 낸 사람 그림 8종을 한 장에
    const c = document.createElement('canvas'); c.width = 1024; c.height = 256; const x = c.getContext('2d'); const R = rng(4);
    for (let i = 0; i < 8; i++) { x.save(); x.translate(i * 128 + 64, 256); const h = [150, 172, 118, 160, 178, 128, 164, 150][i], w = [40, 44, 34, 46, 42, 38, 48, 40][i];
      const body = () => { x.beginPath(); x.moveTo(-w, 0); x.bezierCurveTo(-w, -h * .4, -w * .7, -h * .56, -w * .34, -h * .62); x.lineTo(w * .34, -h * .62); x.bezierCurveTo(w * .7, -h * .56, w, -h * .4, w, 0); x.closePath(); x.fill(); x.beginPath(); x.ellipse(0, -h * .76, 21, 24, 0, 0, 7); x.fill(); if (i % 4 === 1 || i === 6) { x.beginPath(); x.ellipse(0, -h * .86, 46, 8, 0, 0, 7); x.fill(); x.fillRect(-15, -h * 1.05, 30, h * .2); } if (i % 4 === 0) { x.beginPath(); x.arc(0, -h * .92, 13, 0, 7); x.fill(); } if (i === 3) { x.beginPath(); x.moveTo(-34, -h * .66); x.lineTo(0, -h * 1.02); x.lineTo(34, -h * .66); x.fill(); } if (i === 4 || i === 7) { x.lineWidth = 15; x.lineCap = 'round'; x.strokeStyle = x.fillStyle; x.beginPath(); x.moveTo(-w * .5, -h * .5); x.lineTo(-w * 1.15, -h * .98); x.moveTo(w * .5, -h * .5); x.lineTo(w * 1.1, -h * 1.0); x.stroke(); } };
      x.save(); x.fillStyle = 'rgb(255,0,0)'; body(); x.restore(); x.fillStyle = 'rgb(255,255,0)'; for (const s of [-1, 1]) { x.beginPath(); x.ellipse(s * 7.5, -h * .765, 3.4, 4.6, 0, 0, 7); x.fill(); } x.restore(); }
    const t = new THREE.CanvasTexture(c); t.anisotropy = 4; const N = 88, geo = new THREE.PlaneGeometry(1.5, 3); geo.translate(0, 1.5, 0); const dat = new Float32Array(N * 4);
    this.cm = new THREE.ShaderMaterial({ alphaToCoverage: true, uniforms: { ...U, t: { value: t }, uJump: { value: 0 }, uBeat: { value: 0 }, uEyes: { value: 0 } }, vertexShader: `attribute vec4 aD; uniform float uJump,uBeat; varying vec2 vUv; varying vec4 vD; varying vec3 vW; void main(){ vUv=vec2((uv.x+aD.x)/8.,uv.y); vD=aD; vec4 W=instanceMatrix*vec4(position,1.); float b=abs(sin(uBeat*3.14159+aD.y*1.2)); W.y+=b*.10+uJump*abs(sin(uJump*7.+aD.y*3.))*1.1; W.x+=sin(uBeat*1.5708+aD.y)*.10*position.y*.3; vW=W.xyz; gl_Position=projectionMatrix*viewMatrix*W; }`,
      fragmentShader: `${LIGHT} uniform sampler2D t; uniform float uEyes; varying vec2 vUv; varying vec4 vD; varying vec3 vW; void main(){ vec4 m=texture2D(t,vUv); float fw=max(fwidth(m.a),.02), al=clamp((m.a-.5)/fw+.5,0.,1.); if(al<.02) discard; float ra=texture2D(t,vUv+vec2(.0045,.012)).a, e=1.-smoothstep(.5-fw*.6,.62+fw*.6,ra); vec3 c=mix(vec3(.105,.095,.185),vec3(.150,.135,.245),vD.z); float warm=0.; for(int i=0;i<6;i++){ vec3 d=uTorch[i].xyz-vW; warm+=uTorch[i].w/(1.+dot(d,d)*.10); } c+=vec3(.75,.32,.12)*min(warm,1.)*(.12+e*.85); c+=vec3(.30,.30,.46)*e*.45; float ey=smoothstep(.4,.8,m.g); c=mix(c,mix(vec3(.86,.80,.66),vec3(1.,.80,.34),uEyes),ey); c=mix(c,c+vec3(.35,.22,.15),uDawn*.6); gl_FragColor=vec4(finish(c,vW),al); }` });
    this.cr = new THREE.InstancedMesh(geo, this.cm, N); const RR = rng(23); for (let i = 0; i < N; i++) { const row = i % 2, a = -2.15 + (i / N) * 4.3 + (RR() - .5) * .03, r = 14.6 + row * 1.35 + RR() * .4, k = .92 + RR() * .28; this.cr.setMatrixAt(i, TR(Math.sin(a) * r, 0, -Math.cos(a) * r, 0, -a * .55, 0, k)); dat.set([Math.floor(RR() * 8), RR() * 6.28, RR(), 0], i * 4); } geo.setAttribute('aD', new THREE.InstancedBufferAttribute(dat, 4)); this.cr.frustumCulled = false; g.add(this.cr);
  }
  cheer(k) { this.jump = Math.max(this.jump, k); }
  update(dt, beatT) {
    const t = U.uTime.value; this.jump = Math.max(0, this.jump - dt * 1.15); this.cm.uniforms.uJump.value = this.jump; this.cm.uniforms.uBeat.value = beatT; this.cm.uniforms.uEyes.value = Math.min(1, this.jump * 1.6);
    this.tp.forEach((p, i) => U.uTorch.value[i].set(p.x * .97, 3.9, p.z * .97, (this.torchK ?? 1) * (.92 + .05 * Math.sin(t * 5.1 + i * 2) + .03 * Math.sin(t * 9.7 + i))));
    U.uDawn.value += ((this.dawn || 0) - U.uDawn.value) * (1 - Math.exp(-dt * .9)); this.fm.uniforms.uOn.value = this.torchK ?? 1;
  }
  // 불지기 할미: 숄을 두르고 웅크린 뒷모습 큰 덩어리
  granny(on) {
    if (!this.gr) {
      const g = merge([[lathe([[0, 0], [1.02, 0], [1.08, .12], [.92, .62], [.66, 1.15], [.40, 1.42], [0, 1.46]], 22), '#5a3d52'], [lathe([[.0, .55], [.98, .52], [1.0, .60], [.74, 1.12], [.45, 1.46], [0, 1.5]], 22), '#8a6a52', TR(0, .05, .02)], [S(.42, 18, 12), '#e6bd97', TR(0, 1.66, .26, 0, 0, 0, 1, .92, .95)], [S(.46, 18, 12), '#e9e4da', TR(0, 1.74, .12, 0, 0, 0, 1, .92, .95)], [S(.19, 10, 8), '#e9e4da', TR(0, 1.86, -.36)], [new THREE.CylinderGeometry(.025, .025, .62, 6), '#e4432b', TR(0, 1.88, -.36, 0, 0, 1.4)],
        [new THREE.BoxGeometry(.15, .03, .03), '#2a1a20', TR(-.15, 1.64, .655, 0, 0, .18)], [new THREE.BoxGeometry(.15, .03, .03), '#2a1a20', TR(.15, 1.64, .655, 0, 0, -.18)], [new THREE.BoxGeometry(.12, .025, .03), '#8e3a30', TR(0, 1.46, .64)], [S(.07), '#d98a6a', TR(0, 1.56, .68)], [S(.13), '#e6bd97', TR(.42, .92, .78)], [S(.13), '#e6bd97', TR(-.42, .92, .78)], [new THREE.CylinderGeometry(.035, .045, 2.3, 6), '#6a452c', TR(.52, .95, 1.0, .5, 0, .1)]]);
      const t = triple(g, { key: 'prop' }); this.gr = t.group; this.group.add(this.gr);
    }
    this.gr.visible = !!on; if (on) { this.gr.position.set(on.x, 0, on.z); this.gr.rotation.y = on.yaw; }
  }
  // 마당 가운데 모닥불 (불가 장면)
  bonfire(on) { this.flames.setMatrixAt(6, on ? TR(0, .22, 0, 0, 0, 0, 1.35) : TR(0, -50, 0)); this.flames.instanceMatrix.needsUpdate = true;
    if (!this.logs) { const p = []; for (let i = 0; i < 7; i++) { const a = i / 7 * 6.283; p.push([new THREE.CylinderGeometry(.13, .16, 1.7, 7), i % 2 ? '#4b3022' : '#5d3a28', TR(Math.sin(a) * .38, .38, Math.cos(a) * .38, Math.cos(a) * -.95, 0, Math.sin(a) * .95)]); } for (let i = 0; i < 12; i++) { const a = i / 12 * 6.283; p.push([S(.24), '#4a4250', TR(Math.sin(a) * 1.15, .08, Math.cos(a) * 1.15, 0, i, 0, 1, .6, .8)]); } this.logs = triple(merge(p), { key: 'prop' }).group; this.group.add(this.logs); } this.logs.visible = !!on; }
}
const S = (r, a = 10, b = 7) => new THREE.SphereGeometry(r, a, b);
