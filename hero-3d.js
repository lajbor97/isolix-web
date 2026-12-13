// 3D úvod webu: diorama technické místnosti (izolace roste, Ausmass se sčítá).
// Kreslí se jen když je úvod vidět a karta prohlížeče je aktivní.
import * as THREE from './vendor/three/three.module.min.js';
import { RoomEnvironment } from './vendor/three/RoomEnvironment.js';

const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const $ = s => document.querySelector(s);
const c01 = x => Math.min(1, Math.max(0, x));
const ease = x => 1 - Math.pow(1 - c01(x), 3);
const easeIO = x => { x = c01(x); return x < .5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2; };
const back = x => { x = c01(x); const c = 1.70158; return 1 + (c + 1) * Math.pow(x - 1, 3) + c * Math.pow(x - 1, 2); };
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const Z1 = V(0, 0, 1);

function mk(host, shadows) {
  host.innerHTML = '';
  const r = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  r.setPixelRatio(Math.min(devicePixelRatio, 2));
  r.toneMapping = THREE.ACESFilmicToneMapping;
  r.outputColorSpace = THREE.SRGBColorSpace;
  if (shadows) { r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap; }
  host.appendChild(r.domElement);
  const scene = new THREE.Scene();
  scene.environment = new THREE.PMREMGenerator(r).fromScene(new RoomEnvironment(), .04).texture;
  return { r, scene };
}
function fit(host, r, cb) {
  const f = () => { const w = host.clientWidth, h = host.clientHeight; if (!w || !h) return; r.setSize(w, h, false); cb(w / h); };
  new ResizeObserver(f).observe(host); f();
}
const pv = new THREE.Vector3();
function place(el, world, cam, host, dy = 0) {
  pv.copy(world).project(cam);
  el.style.transform = `translate(${((pv.x * .5 + .5) * host.clientWidth).toFixed(1)}px,${((-pv.y * .5 + .5) * host.clientHeight + dy).toFixed(1)}px) translate(-50%,-50%)`;
}
function dragRot(host, st, lim) {
  let d = null;
  host.addEventListener('pointerdown', e => { d = { x: e.clientX, y: e.clientY, ry: st.ry, rx: st.rx }; host.setPointerCapture(e.pointerId); st.drag = true; });
  host.addEventListener('pointermove', e => { if (!d) return; st.ry = d.ry + (e.clientX - d.x) * .008; if (lim) st.ry = Math.max(lim[0], Math.min(lim[1], st.ry)); st.rx = Math.max(-.4, Math.min(.9, d.rx + (e.clientY - d.y) * .005)); });
  const end = () => { d = null; st.drag = false; }; host.addEventListener('pointerup', end); host.addEventListener('pointercancel', end);
}
// lomená trasa se zaoblenými koleny (přesný čtvrtkruh přes kubickou křivku)
function roundedPath(pts, rad) {
  const path = new THREE.CurvePath(), K = .5523;
  let prev = pts[0].clone();
  for (let i = 1; i < pts.length - 1; i++) {
    const p = pts[i], r = Array.isArray(rad) ? rad[i - 1] : rad;
    const dIn = p.clone().sub(pts[i - 1]).normalize(), dOut = pts[i + 1].clone().sub(p).normalize();
    const s = p.clone().addScaledVector(dIn, -r), e = p.clone().addScaledVector(dOut, r);
    path.add(new THREE.LineCurve3(prev, s));
    path.add(new THREE.CubicBezierCurve3(s, s.clone().addScaledVector(dIn, r * K), e.clone().addScaledVector(dOut, -r * K), e));
    prev = e;
  }
  path.add(new THREE.LineCurve3(prev, pts[pts.length - 1].clone()));
  return path;
}
// izolace, která „roste“ podél trasy: trubka s omezeným vykreslením + čelo (řez) na konci
function grow(path, rIn, rOut, mat, capMat, tub = 240, rad = 32) {
  const geo = new THREE.TubeGeometry(path, tub, rOut, rad, false);
  const mesh = new THREE.Mesh(geo, mat); mesh.castShadow = true; mesh.receiveShadow = true;
  const cap = new THREE.Mesh(new THREE.RingGeometry(rIn, rOut, 40), capMat);
  const cap0 = cap.clone();
  const g = new THREE.Group(); g.add(mesh, cap, cap0);
  const front = V(0, 0, 0), tan = V(0, 0, 1);
  path.getPointAt(0, cap0.position); cap0.quaternion.setFromUnitVectors(Z1, path.getTangentAt(0).negate());
  return {
    group: g, front, p: -1,
    set(p) {
      p = c01(p); if (p === this.p) return; this.p = p;
      const n = Math.round(p * tub), q = n / tub;
      geo.setDrawRange(0, n * rad * 6); g.visible = n > 0;
      path.getPointAt(q, front); path.getTangentAt(q, tan);
      cap.position.copy(front); cap.quaternion.setFromUnitVectors(Z1, tan);
    },
  };
}
function ring(ro, ri) {
  const sh = new THREE.Shape(); sh.absarc(0, 0, ro, 0, Math.PI * 2, false);
  const h = new THREE.Path(); h.absarc(0, 0, ri, 0, Math.PI * 2, true); sh.holes.push(h); return sh;
}
const M = {
  steel: () => new THREE.MeshStandardMaterial({ color: 0x8d9197, metalness: .9, roughness: .32 }),
  copper: () => new THREE.MeshStandardMaterial({ color: 0xc27a3e, metalness: 1, roughness: .28 }),
  pir: () => new THREE.MeshStandardMaterial({ color: 0xf5b700, metalness: 0, roughness: .78, side: THREE.DoubleSide }),
  pvc: () => new THREE.MeshPhysicalMaterial({ color: 0xe4e3de, metalness: 0, roughness: .38, clearcoat: .6, clearcoatRoughness: .3 }),
  alu: () => new THREE.MeshStandardMaterial({ color: 0xd3d6da, metalness: 1, roughness: .34 }),
  rubber: () => new THREE.MeshStandardMaterial({ color: 0x34342f, metalness: 0, roughness: .8 }),
};

function diorama(o) {
  const host = $(o.host), dk = !!o.dark, { r, scene } = mk(host, true);
  r.toneMappingExposure = dk ? 1.08 : .98; scene.environmentIntensity = dk ? .2 : .5;
  const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, .1, 100);
  cam.position.set(10, 8.2, 10); cam.lookAt(0, 1.55, 0);
  const sun = new THREE.DirectionalLight(dk ? 0xffe6bd : 0xfff6e6, dk ? 3.6 : 2.9); sun.position.set(7.5, 12, 6); sun.castShadow = true;
  Object.assign(sun.shadow.camera, { left: -9, right: 9, top: 9, bottom: -9, near: 1, far: 40 });
  sun.shadow.mapSize.set(2048, 2048); sun.shadow.radius = 6; sun.shadow.bias = -.0002; sun.shadow.normalBias = .04;
  const glow = new THREE.PointLight(0xf5b700, 0, 5.5, 2);
  const root = new THREE.Group(); scene.add(sun, glow, root);

  const mat = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: .92, ...o });
  const clay = mat(dk ? 0x4b4941 : 0xefece3), floorM = mat(dk ? 0x2f2e28 : 0xd6d2c6), part = mat(dk ? 0x7d7b70 : 0xc9c5ba, { roughness: .6, metalness: .25 }), ink = mat(dk ? 0xe6e3d9 : 0x24231d, { roughness: .5 });
  const tank = dk ? mat(0xa3a197, { roughness: .42, metalness: .65 }) : clay;
  const pir = M.pir(), bareM = dk ? M.copper() : mat(0xaeaa9f, { roughness: .45, metalness: .5 });
  const add = (geo, m, x, y, z) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; root.add(o); return o; };
  const box = (w, h, d, x, y, z, m = clay) => add(new THREE.BoxGeometry(w, h, d), m, x, y, z);
  const cyl = (rr, h, x, y, z, m = clay, seg = 40) => add(new THREE.CylinderGeometry(rr, rr, h, seg), m, x, y, z);
  // místnost
  box(9, .3, 7, 0, -.15, 0, floorM); box(9, 3.4, .3, 0, 1.7, -3.35); box(.3, 3.4, 6.7, -4.35, 1.7, .15);
  box(.05, 2.1, 1.05, -4.18, 1.05, 1.6, floorM); add(new THREE.SphereGeometry(.06, 16, 12), ink, -4.12, 1.05, 1.22);
  const drop = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), new THREE.ShadowMaterial({ opacity: .14 })); drop.rotation.x = -Math.PI / 2; drop.position.y = -.31; drop.receiveShadow = true; root.add(drop);
  // zásobník (Speicher)
  const bx = -2.9, bz = -1.9;
  cyl(.8, 1.9, bx, 1.45, bz, tank, 56);
  [[2.4, 1], [.5, -1]].forEach(([y]) => { const d = add(new THREE.SphereGeometry(.8, 48, 24), tank, bx, y, bz); d.scale.y = .4; });
  [0, 2.1, 4.2].forEach(a => cyl(.05, .5, bx + Math.cos(a) * .55, .25, bz + Math.sin(a) * .55, part, 12));
  [.95, 1.95].forEach(y => { const b = add(new THREE.TorusGeometry(.805, .02, 8, 64), part, bx, y, bz); b.rotation.x = Math.PI / 2; });
  const gauge = cyl(.13, .05, bx + .57, 1.6, bz + .57, ink, 24); gauge.rotation.set(Math.PI / 2, 0, -Math.PI / 4);
  // expanzní nádoba, krabice, role materiálu
  cyl(.3, .7, -3.6, .6, .3); { const d = add(new THREE.SphereGeometry(.3, 24, 12), clay, -3.6, .95, .3); d.scale.y = .5; } cyl(.3, .12, -3.6, .2, .3, part);
  box(.75, .55, .6, -2.2, .275, 2.4).rotation.y = .3;
  [[0, .2, 0], [.42, .2, 0], [.21, .56, 0]].forEach(([dx, dy]) => { const tb = add(new THREE.CylinderGeometry(.2, .2, 1.5, 28, 1, true), pir, -.4 + dx, dy, 2.7); tb.rotation.x = Math.PI / 2; tb.rotation.z = .0; });
  // rozdělovač (Verteiler)
  const WZ = -2.95;
  [1.35, .85].forEach(y => { const b = cyl(.13, 3.3, 1.95, y, WZ, part, 24); b.rotation.z = Math.PI / 2; [.3, 3.6].forEach(x => add(new THREE.SphereGeometry(.13, 16, 12), part, x, y, WZ)); });
  // trasy potrubí
  const fx = [1.3, 1.8, 2.3], fz = [2.3, 1.8, 1.3], fr = [1.3, .8, .3], rx = [.8, 1.5, 2.2, 2.9];
  const defs = [
    { pts: [V(bx, 2.7, bz), V(bx, 3.05, bz), V(bx, 3.05, WZ), V(-.5, 3.05, WZ), V(-.5, 1.35, WZ), V(.3, 1.35, WZ)], rad: .22, t0: 0, d: 2.6, m: 6.40 },
    { pts: [V(bx + .78, .85, bz), V(-.9, .85, bz), V(-.9, .85, WZ), V(.3, .85, WZ)], rad: .22, t0: .8, d: 1.8, m: 3.10 },
    ...rx.map((x, i) => ({ pts: [V(x, 1.35, WZ), V(x, 4.1, WZ)], rad: .2, t0: 2.5 + i * .45, d: 1.4, m: 2.75 })),
    ...fx.map((x, i) => ({ pts: [V(x, .85, WZ), V(x, .28, WZ), V(x, .28, fz[i]), V(4.5, .28, fz[i])], rad: [.2, fr[i]], t0: 4.6 + i * .6, d: 2.4, m: [12.40, 11.20, 9.95][i] })),
  ];
  const pvcM = new THREE.MeshPhysicalMaterial({ color: 0xa3a8ae, roughness: .42, clearcoat: .5, clearcoatRoughness: .35, side: THREE.DoubleSide });
  const LAG = o.pvc ? 1.5 : 0, UPY = V(0, 1, 0);
  const aluM = new THREE.MeshStandardMaterial({ color: 0xdfe2e6, metalness: 1, roughness: .28, side: THREE.DoubleSide });
  const segs = defs.map(d => {
    const path = roundedPath(d.pts, d.rad), len = path.getLength();
    const bare = new THREE.Mesh(new THREE.TubeGeometry(path, Math.ceil(len * 22), .06, 14), bareM); bare.castShadow = true; root.add(bare);
    const ins = grow(path, .06, .15, pir, pir, Math.ceil(len * 30), 24); root.add(ins.group);
    const jac = o.pvc ? grow(path, .15, .172, pvcM, pvcM, Math.ceil(len * 30), 24) : null; if (jac) root.add(jac.group);
    // stříbrné manžety na obou koncích (naskočí, až tam dojede plášť)
    const cuffs = !o.pvc ? [] : [0, 1].map(u => {
      const c = new THREE.Group(), sl = new THREE.Mesh(new THREE.CylinderGeometry(.2, .2, .22, 36, 1, true), aluM), face = new THREE.Mesh(new THREE.RingGeometry(.058, .2, 36), aluM);
      sl.position.y = -.11; face.rotation.x = -Math.PI / 2; sl.castShadow = true; c.add(sl, face);
      const tg = path.getTangentAt(u).multiplyScalar(u ? 1 : -1); path.getPointAt(u, c.position).addScaledVector(tg, .015); c.quaternion.setFromUnitVectors(UPY, tg);
      c.visible = false; root.add(c); return { c, k: 0, end: u };
    });
    return { ...d, ins, jac, cuffs };
  });
  // kohouty na stoupačkách + čerpadlo
  rx.forEach(x => { cyl(.09, .26, x, 2.05, WZ, part, 16); const wh = add(new THREE.TorusGeometry(.14, .028, 8, 28), ink, x, 2.05, WZ + .24); cyl(.02, .2, x, 2.05, WZ + .14, ink, 8).rotation.x = Math.PI / 2; wh.rotation.x = 0; });
  cyl(.2, .3, -.5, 2.25, WZ + .02, ink, 28).rotation.x = Math.PI / 2;
  // telefon s appkou (vždy čelem ke kameře)
  const rr = (w, h, c) => { const s = new THREE.Shape(), x = -w / 2, y = -h / 2; s.moveTo(x + c, y); s.lineTo(x + w - c, y); s.quadraticCurveTo(x + w, y, x + w, y + c); s.lineTo(x + w, y + h - c); s.quadraticCurveTo(x + w, y + h, x + w - c, y + h); s.lineTo(x + c, y + h); s.quadraticCurveTo(x, y + h, x, y + h - c); s.lineTo(x, y + c); s.quadraticCurveTo(x, y, x + c, y); return s; };
  const PW = 1.22, PH = 2.58, phone = new THREE.Group();
  const body = new THREE.Mesh(new THREE.ExtrudeGeometry(rr(PW, PH, .2), { depth: .08, bevelEnabled: true, bevelSize: .02, bevelThickness: .02, bevelSegments: 3, curveSegments: 16 }), new THREE.MeshStandardMaterial({ color: 0x1b1b18, roughness: .35, metalness: .6 }));
  body.position.z = -.1; body.castShadow = true;
  const sw = PW - .1, sh = PH - .1, scrG = new THREE.ShapeGeometry(rr(sw, sh, .15), 12), uv = scrG.attributes.uv, pos = scrG.attributes.position;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, pos.getX(i) / sw + .5, pos.getY(i) / sh + .5);
  const tex = new THREE.TextureLoader().load('img/handy-ausmass-2026-12.png'); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
  const scr = new THREE.Mesh(scrG, new THREE.MeshBasicMaterial({ map: tex, toneMapped: false })); scr.position.z = .012;
  phone.add(body, scr); phone.scale.setScalar(1.22); scene.add(phone);
  const lb = [
    { el: $(o.lb[0]), p: V(-1.7, 3.05, WZ), dy: -26, k: 0 },
    { el: $(o.lb[1]), p: V(1.85, 2.05, WZ + .3), dy: -30, k: 5 },
    { el: $(o.lb[2]), p: V(2.9, .28, 1.75), dy: -28, k: 8 },
  ];
  const total = $(o.total), nrows = o.rows ? $(o.rows) : null, fin = o.done ? $(o.done) : null;
  const grp = o.groups ? [...document.querySelectorAll(o.groups)].map((el, i) => ({ el, b: el.querySelector('b'), ix: [[0], [1], [2, 3, 4, 5], [6, 7, 8]][i] })) : [];
  let narrow = false;
  fit(host, r, a => { narrow = a < 1; const S = Math.max(4.9, 6.1 / a); cam.left = -S * a; cam.right = S * a; cam.top = S; cam.bottom = -S; cam.updateProjectionMatrix(); });
  const st = { ry: 0, rx: 0, drag: false }; dragRot(host, st, [-.7, .7]);
  const GROWN = 8.4 + LAG, HOLD = 4.2, OUT = .9, T = GROWN + HOLD + OUT + .6, w = V(0, 0, 0), qy = new THREE.Quaternion(), UP = V(0, 1, 0);
  return t => {
    const tt = reduce ? GROWN + 1 : t % T, out = tt > GROWN + HOLD;
    let sum = 0, done = 0;
    let lead = null;
    segs.forEach(s => { const q = out ? 1 - ease((tt - GROWN - HOLD) / OUT) : easeIO((tt - s.t0) / s.d); s.ins.set(q); s.q = q; if (s.jac) { const qj = out ? q : easeIO((tt - s.t0 - LAG) / s.d); s.jac.set(qj); s.cuffs.forEach(cf => { const on = !out && (cf.end ? qj >= 1 : qj > .03); cf.k = reduce ? +on : cf.k + ((on ? 1 : 0) - cf.k) * .16; cf.c.visible = cf.k > .02; cf.c.scale.setScalar(Math.max(.001, on ? back(cf.k) : cf.k)); }); } sum += s.m * q; if (q >= 1) done++; if (!out && q > 0 && q < 1) lead = s; });
    total.textContent = sum.toFixed(2) + ' m'; if (nrows) nrows.textContent = done;
    if (fin) fin.classList.toggle('on', !out && tt > GROWN + .5);
    grp.forEach(g => { const m = g.ix.reduce((a, i) => a + segs[i].m * segs[i].q, 0); g.b.textContent = m.toFixed(2) + ' m'; g.el.classList.toggle('on', m > .05 && !out); });
    if (dk) { glow.intensity += ((lead ? 9 : 0) - glow.intensity) * .1; if (lead) glow.position.copy(lead.ins.front).applyMatrix4(root.matrixWorld).add(V(.3, .5, .5)); }
    root.rotation.y = st.ry + ((!st.drag && !reduce) ? Math.sin(t * .3) * .07 : 0);
    phone.position.set(narrow ? -.2 : -1.3, (narrow ? .2 : .75) + (reduce ? 0 : Math.sin(t * 1.1) * .07), narrow ? 4.4 : 3.75);
    phone.quaternion.copy(cam.quaternion).multiply(qy.setFromAxisAngle(UP, .32 + (reduce ? 0 : Math.sin(t * .6) * .06)));
    r.render(scene, cam);
    lb.forEach(l => { place(l.el, w.copy(l.p).applyMatrix4(root.matrixWorld), cam, host, l.dy); l.el.classList.toggle('on', !out && segs[l.k].ins.p >= 1); });
  };
}


const host = document.getElementById('dioG');
if (host) {
  let draw = null, t0 = performance.now(), vis = true, raf = 0;
  try { draw = diorama({ host: '#dioG', dark: true, lb: ['#g1', '#g2', '#g3'], total: '#g-total', groups: '.vis-g .d-r', pvc: true, done: '#g-done' }); }
  catch (e) { console.error('3D', e); document.documentElement.classList.add('no3d'); }
  const frame = now => { raf = 0; if (!draw || !vis || document.hidden) return; draw((now - t0) / 1000); if (!reduce) raf = requestAnimationFrame(frame); };
  const kick = () => { if (!raf) raf = requestAnimationFrame(frame); };
  new IntersectionObserver(es => { vis = es[0].isIntersecting; if (vis) kick(); }).observe(host);
  document.addEventListener('visibilitychange', kick);
  if (reduce) { new ResizeObserver(kick).observe(host); [600, 2000].forEach(ms => setTimeout(kick, ms)); } // obrázek telefonu se načítá později
  kick();
}
