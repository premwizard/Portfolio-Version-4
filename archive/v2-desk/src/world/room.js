import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import * as T from './textures.js';

const DESK_Y = 0.75;
const WALL_Z = -0.55;
export const LAYOUT = {
  DESK_Y, WALL_Z,
  window: { x: 0.42, y: 1.52, w: 0.9, h: 0.95 },
  board: { x: -0.7, y: 1.5, w: 1.1, h: 0.62 },
  notes: { x: 1.3, y: 1.42 },
  notebook: new THREE.Vector3(-0.3, DESK_Y, 0.14),
  laptop: new THREE.Vector3(0.26, DESK_Y, -0.08),
  envelope: new THREE.Vector3(-0.02, DESK_Y, 0.3),
  lamp: new THREE.Vector3(-0.62, DESK_Y, -0.3),
};

const std = (o) => new THREE.MeshStandardMaterial(o);
function shadow(m, cast = true, receive = true) { m.castShadow = cast; m.receiveShadow = receive; return m; }

// A cylinder stretched between two points (lamp arms, pins).
function rod(a, b, r, mat) {
  const d = new THREE.Vector3().subVectors(b, a);
  const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, d.length(), 12), mat);
  m.position.copy(a).addScaledVector(d, 0.5);
  m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
  return shadow(m);
}

export class Room {
  constructor(renderer, content) {
    this.content = content;
    const scene = (this.scene = new THREE.Scene());
    scene.background = new THREE.Color('#05070d');
    scene.fog = new THREE.Fog('#05070d', 3.2, 7);

    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environmentIntensity = 0.06;

    this.clickables = [];
    this.buildRoom();
    this.buildLights();
    this.buildDesk();
    this.buildLamp();
    this.buildLaptop();
    this.buildNotebook();
    this.buildMug();
    this.buildBooks();
    this.buildBoard();
    this.buildNotes();
    this.buildEnvelope();
    this.setLamp(0);
  }

  // ── Room shell with a real window opening ──
  buildRoom() {
    const { scene } = this;
    const W = LAYOUT.window;
    const wallMat = std({ map: T.plasterTexture(), roughness: 0.95 });
    const wall = (w, h, x, y) => { const m = shadow(new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.12), wallMat), false, true); m.position.set(x, y, WALL_Z - 0.06); scene.add(m); };
    const L = -3, R = 3, top = 3, wl = W.x - W.w / 2, wr = W.x + W.w / 2, wb = W.y - W.h / 2, wt = W.y + W.h / 2;
    wall(wl - L, top, (L + wl) / 2, top / 2);
    wall(R - wr, top, (wr + R) / 2, top / 2);
    wall(W.w, wb, W.x, wb / 2);
    wall(W.w, top - wt, W.x, (wt + top) / 2);

    const side = shadow(new THREE.Mesh(new THREE.PlaneGeometry(4, 3), wallMat), false, true);
    side.rotation.y = Math.PI / 2; side.position.set(-1.7, 1.5, 1.4); scene.add(side);

    const floor = shadow(new THREE.Mesh(new THREE.PlaneGeometry(8, 8), std({ map: T.floorTexture(), roughness: 0.7 })), false, true);
    floor.rotation.x = -Math.PI / 2; scene.add(floor);

    // Skirting board
    const skirt = shadow(new THREE.Mesh(new THREE.BoxGeometry(6, 0.1, 0.02), std({ color: '#3d434d', roughness: 0.7 })));
    skirt.position.set(0, 0.05, WALL_Z + 0.01); scene.add(skirt);

    // Window frame, mullions and sill (painted timber)
    const frameMat = std({ color: '#d8d2c4', roughness: 0.55 });
    const fb = (w, h, d, x, y, z) => { const m = shadow(new THREE.Mesh(new THREE.BoxGeometry(w, h, d), frameMat)); m.position.set(x, y, z); scene.add(m); };
    const t = 0.045, z = WALL_Z - 0.05;
    fb(W.w, t, 0.1, W.x, wt - t / 2, z); fb(W.w, t, 0.1, W.x, wb + t / 2, z);
    fb(t, W.h, 0.1, wl + t / 2, W.y, z); fb(t, W.h, 0.1, wr - t / 2, W.y, z);
    fb(0.03, W.h, 0.06, W.x, W.y, z); fb(W.w, 0.03, 0.06, W.x, W.y + 0.12, z);
    fb(W.w + 0.12, 0.03, 0.16, W.x, wb - 0.015, WALL_Z + 0.02);

    // The city, far behind the glass
    const city = new THREE.Mesh(new THREE.PlaneGeometry(9, 4.5), new THREE.MeshBasicMaterial({ map: T.cityTexture(), fog: false }));
    city.position.set(W.x, 1.4, -4.2); scene.add(city);

    // Rain running down the glass
    this.glass = new THREE.Mesh(new THREE.PlaneGeometry(W.w, W.h), new THREE.ShaderMaterial({
      transparent: true, depthWrite: false,
      uniforms: { uTime: { value: 0 }, uAspect: { value: W.w / W.h } },
      vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: /* glsl */ `
        varying vec2 vUv; uniform float uTime, uAspect;
        float h21(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
        // one layer of drops sliding down, each leaving a faint trail
        float layer(vec2 uv, float t){
          vec2 a=vec2(3.,1.); vec2 g=uv*a*vec2(uAspect,1.)*3.; g.y+=t*.25;
          vec2 id=floor(g); vec2 st=fract(g)-.5;
          float n=h21(id); t+=n*6.283;
          float y=-sin(t+sin(t+sin(t)*.5))*.43;
          vec2 p=vec2((n-.5)*.7, y);
          vec2 d=(st-p)/a;
          float drop=smoothstep(.03,.018,length(d));
          float trail=smoothstep(.012,.0,abs(st.x-p.x))*smoothstep(-.05,.05,st.y-p.y)*smoothstep(.5,y,st.y)*.35;
          return drop+trail;
        }
        void main(){
          float t=uTime*.6;
          vec2 uv=vUv;
          float s=layer(uv,t)+layer(uv*1.7+3.1,t*1.1)*.7;
          // static beads
          vec2 g=uv*vec2(uAspect,1.)*40.; vec2 id=floor(g); float n=h21(id);
          s+=smoothstep(.16,.07,length(fract(g)-.5))*step(.9,n)*.5;
          gl_FragColor=vec4(vec3(.62,.68,.8), clamp(s*.2,0.,.3) + .04);
        }`,
    }));
    this.glass.position.set(W.x, W.y, WALL_Z - 0.06);
    scene.add(this.glass);
  }

  buildLights() {
    const { scene } = this;
    scene.add(new THREE.HemisphereLight('#4a5a80', '#120c08', 0.22));

    // Cold city light falling through the window
    const moon = (this.moon = new THREE.DirectionalLight('#8fa6d8', 0.9));
    moon.position.set(LAYOUT.window.x + 0.6, 3.2, -3.4);
    moon.target.position.set(0, DESK_Y, 0.2);
    moon.castShadow = true;
    moon.shadow.mapSize.set(2048, 2048);
    Object.assign(moon.shadow.camera, { left: -2, right: 2, top: 2, bottom: -2, near: 0.5, far: 8 });
    moon.shadow.bias = -0.0004; moon.shadow.radius = 3;
    scene.add(moon, moon.target);

    // The desk lamp: warm tungsten
    const spot = (this.spot = new THREE.SpotLight('#ffc78a', 0, 0, 0.78, 0.75, 2));
    spot.castShadow = true;
    spot.shadow.mapSize.set(2048, 2048);
    spot.shadow.bias = -0.00025; spot.shadow.radius = 4;
    spot.shadow.camera.near = 0.05;
    scene.add(spot, spot.target);
    this.bounce = new THREE.PointLight('#ff9e5a', 0, 2.2, 2);
    scene.add(this.bounce);

    // Faint glow from the laptop screen onto the keyboard and face of the desk
    this.screenLight = new THREE.PointLight('#a9b8ff', 0.0, 0.8, 2);
    scene.add(this.screenLight);
  }

  buildDesk() {
    const { scene } = this;
    const { map, rough } = T.woodTextures();
    const top = shadow(new THREE.Mesh(new RoundedBoxGeometry(1.7, 0.04, 0.82, 3, 0.008), std({ map, roughnessMap: rough, roughness: 0.75, metalness: 0 })));
    top.position.set(0, DESK_Y - 0.02, -0.12); scene.add(top);
    const legMat = std({ color: '#1a1a1c', roughness: 0.5, metalness: 0.7 });
    [[-0.8, 0.22], [0.8, 0.22], [-0.8, -0.48], [0.8, -0.48]].forEach(([x, z]) => {
      const l = shadow(new THREE.Mesh(new THREE.BoxGeometry(0.04, DESK_Y - 0.04, 0.04), legMat));
      l.position.set(x, (DESK_Y - 0.04) / 2, z); scene.add(l);
    });
  }

  buildLamp() {
    const { scene } = this;
    const p = LAYOUT.lamp;
    const metal = std({ color: '#1d1e21', roughness: 0.35, metalness: 0.8 });
    const base = shadow(new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.085, 0.025, 40), metal));
    base.position.set(p.x, DESK_Y + 0.0125, p.z); scene.add(base);
    const a = new THREE.Vector3(p.x, DESK_Y + 0.03, p.z);
    const elbow = new THREE.Vector3(p.x + 0.07, DESK_Y + 0.42, p.z - 0.04);
    const head = new THREE.Vector3(p.x + 0.36, DESK_Y + 0.5, p.z + 0.2);
    scene.add(rod(a, elbow, 0.007, metal), rod(a.clone().add(new THREE.Vector3(0.02, 0, 0)), elbow.clone().add(new THREE.Vector3(0.02, -0.02, 0)), 0.004, metal));
    scene.add(rod(elbow, head, 0.007, metal), rod(elbow.clone().add(new THREE.Vector3(0, 0.025, 0)), head.clone().add(new THREE.Vector3(0, 0.025, 0)), 0.004, metal));
    const joint = new THREE.Mesh(new THREE.SphereGeometry(0.014, 16, 12), metal); joint.position.copy(elbow); scene.add(joint);

    // Shade: a lathed metal cone, pointing at the middle of the desk
    const prof = [[0.015, 0.07], [0.03, 0.065], [0.035, 0.04], [0.085, -0.03], [0.088, -0.035]].map(([x, y]) => new THREE.Vector2(x, y));
    const shade = new THREE.Group();
    const outer = shadow(new THREE.Mesh(new THREE.LatheGeometry(prof, 48), std({ color: '#2a3a33', roughness: 0.4, metalness: 0.6, side: THREE.DoubleSide })));
    const inner = new THREE.Mesh(new THREE.LatheGeometry(prof.map((v) => new THREE.Vector2(v.x * 0.97, v.y - 0.001)), 48), std({ color: '#f3eee3', roughness: 0.6, side: THREE.BackSide, emissive: '#ffcf9a', emissiveIntensity: 0 }));
    this.shadeInner = inner.material;
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.026, 24, 16), new THREE.MeshStandardMaterial({ color: '#fff', emissive: '#ffd9a8', emissiveIntensity: 0 }));
    bulb.position.y = 0.0;
    this.bulb = bulb.material;
    shade.add(outer, inner, bulb);
    shade.position.copy(head);
    const aim = new THREE.Vector3(-0.08, DESK_Y, 0.12);
    shade.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), aim.clone().sub(head).normalize());
    scene.add(shade);
    this.lampObj = shade;
    this.clickables.push({ obj: shade, name: 'lamp' });

    const bulbWorld = head.clone().add(aim.clone().sub(head).normalize().multiplyScalar(0.045));
    this.spot.position.copy(bulbWorld);
    this.spot.target.position.copy(aim);
    this.bounce.position.copy(bulbWorld).add(new THREE.Vector3(0.05, -0.15, 0.1));
  }

  buildLaptop() {
    const { scene } = this;
    const g = new THREE.Group();
    g.position.copy(LAYOUT.laptop);
    g.rotation.y = -0.18;
    const alu = std({ color: '#a9acb2', roughness: 0.32, metalness: 1 });
    const base = shadow(new THREE.Mesh(new RoundedBoxGeometry(0.31, 0.014, 0.215, 3, 0.006), alu));
    base.position.y = 0.007; g.add(base);
    // keys
    const keyGeo = new RoundedBoxGeometry(0.017, 0.003, 0.016, 1, 0.002);
    const keys = new THREE.InstancedMesh(keyGeo, std({ color: '#111214', roughness: 0.55 }), 13 * 5);
    const m = new THREE.Matrix4(); let k = 0;
    for (let r = 0; r < 5; r++) for (let c = 0; c < 13; c++) { m.makeTranslation(-0.115 + c * 0.0192, 0.0145, -0.085 + r * 0.019); keys.setMatrixAt(k++, m); }
    g.add(keys);
    const pad = new THREE.Mesh(new THREE.PlaneGeometry(0.11, 0.065), std({ color: '#8f9299', roughness: 0.55, metalness: 0.6 }));
    pad.rotation.x = -Math.PI / 2; pad.position.set(0, 0.0142, 0.06); g.add(pad);

    const lid = new THREE.Group();
    lid.position.set(0, 0.014, -0.106);
    lid.rotation.x = -0.32;
    const shell = shadow(new THREE.Mesh(new RoundedBoxGeometry(0.31, 0.205, 0.006, 3, 0.003), alu));
    shell.position.set(0, 0.1025, -0.003); lid.add(shell);
    const bezel = new THREE.Mesh(new THREE.PlaneGeometry(0.302, 0.198), std({ color: '#08090b', roughness: 0.2 }));
    bezel.position.set(0, 0.1025, 0.0002); lid.add(bezel);

    this.screenMat = new THREE.ShaderMaterial({
      uniforms: { uA: { value: null }, uB: { value: null }, uMix: { value: 1 }, uOn: { value: 0 }, uTime: { value: 0 } },
      vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: /* glsl */ `
        varying vec2 vUv; uniform sampler2D uA,uB; uniform float uMix,uOn,uTime;
        void main(){
          float edge=smoothstep(uMix-.04,uMix+.04,1.-vUv.y);
          vec3 a=texture2D(uA,vUv).rgb, b=texture2D(uB,vUv).rgb;
          vec3 c=mix(b,a,edge);
          c+=vec3(.6,.7,1.)*.08*(1.-smoothstep(0.,.05,abs((1.-vUv.y)-uMix)))*step(uMix,.999);
          float scan=.97+.03*sin(vUv.y*800.);
          gl_FragColor=vec4(c*scan*uOn*1.5,1.);
          #include <colorspace_fragment>
        }`,
    });
    const screen = new THREE.Mesh(new THREE.PlaneGeometry(0.284, 0.178), this.screenMat);
    screen.position.set(0, 0.107, 0.0006); lid.add(screen);
    g.add(lid);
    scene.add(g);
    this.laptop = g;
    this.screenLight.position.copy(LAYOUT.laptop).add(new THREE.Vector3(0, 0.12, 0.08));

    this.screens = this.content.projects.map((p, i) => T.screenTexture(p, i, this.content.projects.length));
    this.content.projects.forEach((p, i) => {
      if (!p.image) return;
      const img = new Image();
      img.onload = () => { this.screens[i] = T.screenTexture(p, i, this.content.projects.length, img); if (this.screenIdx === i) this.screenMat.uniforms.uA.value = this.screens[i]; };
      img.src = p.image;
    });
    this.screenIdx = 0;
    this.screenMat.uniforms.uA.value = this.screens[0];
    this.screenMat.uniforms.uB.value = this.screens[0];
  }

  showProject(i) {
    if (i === this.screenIdx) return;
    const u = this.screenMat.uniforms;
    u.uB.value = this.screens[this.screenIdx];
    u.uA.value = this.screens[i];
    u.uMix.value = 0;
    this.screenIdx = i;
  }

  // ── Notebook with a page that physically turns ──
  buildNotebook() {
    const { scene } = this;
    const { steps, heading } = this.content.process;
    const g = new THREE.Group();
    g.position.copy(LAYOUT.notebook);
    g.rotation.y = 0.12;
    const PW = 0.2, PH = 0.27;
    const cover = shadow(new THREE.Mesh(new RoundedBoxGeometry(PW * 2 + 0.02, 0.006, PH + 0.016, 2, 0.002), std({ color: '#2c3b34', roughness: 0.8 })));
    cover.position.y = 0.003; g.add(cover);
    const block = (side) => { const b = shadow(new THREE.Mesh(new THREE.BoxGeometry(PW - 0.004, 0.008, PH - 0.004), std({ color: '#e9e2d2', roughness: 0.9 }))); b.position.set(side * (PW / 2 + 0.001), 0.01, 0); g.add(b); };
    block(-1); block(1);

    // textures: left page i = intro or step i-1, right page i = step i
    this.pageTex = steps.map((s, i) => T.notebookPage({ ...s, num: i + 1 }));
    this.introTex = T.notebookPage({ intro: heading });
    const pageMat = () => std({ roughness: 0.92 });
    this.leftPage = new THREE.Mesh(new THREE.PlaneGeometry(PW - 0.008, PH - 0.01), pageMat());
    this.leftPage.rotation.set(-Math.PI / 2, 0, 0); this.leftPage.position.set(-PW / 2, 0.0145, 0);
    this.rightPage = new THREE.Mesh(new THREE.PlaneGeometry(PW - 0.008, PH - 0.01), pageMat());
    this.rightPage.rotation.set(-Math.PI / 2, 0, 0); this.rightPage.position.set(PW / 2, 0.0145, 0);
    this.leftPage.receiveShadow = this.rightPage.receiveShadow = true;
    g.add(this.leftPage, this.rightPage);

    // The turning sheet: vertices rebuilt every frame to bend around the spine.
    const seg = 28;
    const geo = new THREE.PlaneGeometry(PW - 0.008, PH - 0.01, seg, 1);
    geo.rotateX(-Math.PI / 2);
    geo.translate((PW - 0.008) / 2, 0, 0);
    this.sheetBase = geo.attributes.position.array.slice();
    this.sheetGeo = geo;
    this.sheetW = PW - 0.008;
    this.sheetFront = shadow(new THREE.Mesh(geo, std({ roughness: 0.92, side: THREE.FrontSide })));
    this.sheetBack = shadow(new THREE.Mesh(geo, std({ roughness: 0.92, side: THREE.BackSide })));
    const sheet = new THREE.Group(); sheet.position.y = 0.0155; sheet.add(this.sheetFront, this.sheetBack);
    g.add(sheet);
    this.sheet = sheet;

    // A pen resting beside it
    const pen = new THREE.Group();
    const body = shadow(new THREE.Mesh(new THREE.CylinderGeometry(0.0055, 0.0055, 0.14, 20), std({ color: '#121316', roughness: 0.25, metalness: 0.3 })));
    const tip = shadow(new THREE.Mesh(new THREE.ConeGeometry(0.0055, 0.018, 20), std({ color: '#c8a861', roughness: 0.3, metalness: 1 })));
    tip.position.y = -0.079; tip.rotation.x = Math.PI;
    const clip = shadow(new THREE.Mesh(new THREE.BoxGeometry(0.002, 0.05, 0.003), std({ color: '#c8a861', roughness: 0.3, metalness: 1 })));
    clip.position.set(0, 0.04, 0.006);
    pen.add(body, tip, clip);
    pen.rotation.set(Math.PI / 2, 0, 0.5 + Math.PI / 2);
    pen.position.set(PW + 0.05, 0.006, 0.02);
    g.add(pen);
    scene.add(g);
    this.notebook = g;

    this.page = 0; this.pageTarget = 0; this.flip = null;
    this.setPages(0);
  }

  texLeft(i) { return i === 0 ? this.introTex : this.pageTex[i - 1]; }
  texRight(i) { return this.pageTex[i]; }
  setMap(mesh, tex, mirror = false) {
    let t = tex;
    if (mirror) {
      this.mirrors ??= new Map();
      if (!this.mirrors.has(tex)) { const m = tex.clone(); m.wrapS = THREE.RepeatWrapping; m.repeat.x = -1; m.needsUpdate = true; this.mirrors.set(tex, m); }
      t = this.mirrors.get(tex);
    }
    mesh.material.map = t; mesh.material.needsUpdate = true;
  }
  setPages(i) {
    this.setMap(this.leftPage, this.texLeft(i));
    this.setMap(this.rightPage, this.texRight(i));
    this.sheet.visible = false;
  }
  turnTo(i) { this.pageTarget = Math.max(0, Math.min(this.pageTex.length - 1, i)); }

  bendSheet(theta, dir) {
    const pos = this.sheetGeo.attributes.position;
    const base = this.sheetBase;
    const lag = Math.sin(theta) * 0.55 * dir; // the free edge trails behind the spine
    for (let v = 0; v < pos.count; v++) {
      const r = base[v * 3];
      const u = r / this.sheetW;
      const ang = theta - lag * u * u;
      pos.setXYZ(v, Math.cos(ang) * r, Math.sin(ang) * r + Math.sin(theta) * 0.003, base[v * 3 + 2]);
    }
    pos.needsUpdate = true;
    this.sheetGeo.computeVertexNormals();
  }

  updateNotebook(dt, onFlip) {
    if (!this.flip && this.pageTarget !== this.page) {
      const dir = Math.sign(this.pageTarget - this.page);
      const from = this.page, to = this.page + dir;
      this.flip = { t: 0, dir, from, to };
      this.sheet.visible = true;
      if (dir > 0) {
        this.setMap(this.leftPage, this.texLeft(from));
        this.setMap(this.rightPage, this.texRight(to));
        this.setMap(this.sheetFront, this.texRight(from));
        this.setMap(this.sheetBack, this.texLeft(to), true);
      } else {
        this.setMap(this.leftPage, this.texLeft(to));
        this.setMap(this.rightPage, this.texRight(from));
        this.setMap(this.sheetFront, this.texRight(to));
        this.setMap(this.sheetBack, this.texLeft(from), true);
      }
      onFlip?.();
    }
    if (this.flip) {
      const f = this.flip;
      f.t = Math.min(1, f.t + dt / 0.85);
      const e = f.t < 0.5 ? 2 * f.t * f.t : 1 - Math.pow(-2 * f.t + 2, 2) / 2;
      this.bendSheet(f.dir > 0 ? e * Math.PI : (1 - e) * Math.PI, f.dir);
      if (f.t >= 1) { this.page = f.to; this.setPages(this.page); this.flip = null; }
    }
  }

  buildMug() {
    const { scene } = this;
    const pts = [[0, 0], [0.036, 0], [0.04, 0.004], [0.041, 0.09], [0.0385, 0.092], [0.036, 0.09], [0.036, 0.01], [0, 0.01]].map(([x, y]) => new THREE.Vector2(x, y));
    const glaze = std({ color: '#2b3f63', roughness: 0.18, metalness: 0 });
    const mug = new THREE.Group();
    mug.add(shadow(new THREE.Mesh(new THREE.LatheGeometry(pts, 48), glaze)));
    const handle = shadow(new THREE.Mesh(new THREE.TorusGeometry(0.024, 0.0065, 12, 32, Math.PI * 1.2), glaze));
    handle.rotation.z = -Math.PI * 0.6; handle.position.set(0.043, 0.048, 0); mug.add(handle);
    const coffee = new THREE.Mesh(new THREE.CircleGeometry(0.036, 32), std({ color: '#1c0f08', roughness: 0.08 }));
    coffee.rotation.x = -Math.PI / 2; coffee.position.y = 0.078; mug.add(coffee);
    mug.position.set(0.66, DESK_Y, 0.12);
    mug.rotation.y = 2.4;
    scene.add(mug);

    // Steam: a few soft, noise-driven ribbons
    this.steamMat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      uniforms: { uTime: { value: 0 }, uLamp: { value: 0 } },
      vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: /* glsl */ `
        varying vec2 vUv; uniform float uTime,uLamp;
        float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
        float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y);}
        void main(){
          vec2 uv=vUv; float t=uTime*.25;
          uv.x+=(n(vec2(uv.y*3.-t*2.,t))-.5)*.5*uv.y;
          float d=n(vec2(uv.x*4.,uv.y*3.-t*3.))*n(vec2(uv.x*7.+3.,uv.y*5.-t*4.));
          float mask=smoothstep(.5,.15,abs(uv.x-.5))*smoothstep(0.,.15,uv.y)*smoothstep(1.,.35,uv.y);
          gl_FragColor=vec4(vec3(1.,.93,.85), d*mask*(.16+.3*uLamp));
        }`,
    });
    this.steam = new THREE.Mesh(new THREE.PlaneGeometry(0.09, 0.22), this.steamMat);
    this.steam.position.set(0.66, DESK_Y + 0.2, 0.12);
    scene.add(this.steam);
  }

  buildBooks() {
    const cols = ['#6d2a2a', '#23344f', '#4a5236', '#d7cdb7'];
    let y = DESK_Y;
    [[0.25, 0.034], [0.23, 0.028], [0.21, 0.04], [0.2, 0.022]].forEach(([w, h], i) => {
      const b = shadow(new THREE.Mesh(new RoundedBoxGeometry(w, h, 0.16, 2, 0.003), std({ color: cols[i], roughness: 0.75 })));
      b.position.set(0.66, y + h / 2, -0.34); b.rotation.y = (i % 2 ? 0.06 : -0.05) + 0.1;
      y += h; this.scene.add(b);
    });
  }

  // ── Corkboard with index cards and a red thread through time ──
  buildBoard() {
    const { scene } = this;
    const B = LAYOUT.board;
    const frame = shadow(new THREE.Mesh(new THREE.BoxGeometry(B.w + 0.05, B.h + 0.05, 0.025), std({ color: '#6b4b31', roughness: 0.6 })));
    frame.position.set(B.x, B.y, WALL_Z + 0.0125); scene.add(frame);
    const cork = shadow(new THREE.Mesh(new THREE.PlaneGeometry(B.w, B.h), std({ map: T.corkTexture(), roughness: 1 })), false, true);
    cork.position.set(B.x, B.y, WALL_Z + 0.026); scene.add(cork);

    const stops = this.content.journey.stops;
    const pinMat = std({ color: '#b3262b', roughness: 0.3 });
    const pinPts = [];
    this.cards = stops.map((s, i) => {
      const n = stops.length;
      const x = B.x - B.w / 2 + (B.w / n) * (i + 0.5);
      const y = B.y + (i % 2 ? -0.1 : 0.08);
      const card = shadow(new THREE.Mesh(new THREE.PlaneGeometry(0.2, 0.125), std({ map: T.indexCard(s, i), roughness: 0.9 })));
      card.position.set(x, y, WALL_Z + 0.03 + i * 0.0005);
      card.rotation.z = (i % 2 ? 1 : -1) * (0.03 + (i * 0.013) % 0.04);
      scene.add(card);
      const pinPos = new THREE.Vector3(x, y + 0.045, WALL_Z + 0.04);
      const head = shadow(new THREE.Mesh(new THREE.SphereGeometry(0.008, 16, 12), pinMat));
      head.position.copy(pinPos); scene.add(head);
      pinPts.push(pinPos.clone().add(new THREE.Vector3(0, 0, -0.004)));
      return { card, pos: new THREE.Vector3(x, y, WALL_Z) };
    });
    // thread with a little sag between pins
    const curvePts = [];
    for (let i = 0; i < pinPts.length; i++) {
      curvePts.push(pinPts[i]);
      if (i < pinPts.length - 1) curvePts.push(pinPts[i].clone().lerp(pinPts[i + 1], 0.5).add(new THREE.Vector3(0, -0.035, 0.002)));
    }
    if (curvePts.length > 1) {
      const thread = shadow(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(curvePts), 120, 0.0012, 6), std({ color: '#a51d24', roughness: 0.7 })));
      scene.add(thread);
    }
  }

  buildNotes() {
    const { scene } = this;
    const N = LAYOUT.notes;
    this.content.tools.groups.forEach((gr, i) => {
      const geo = new THREE.PlaneGeometry(0.15, 0.15, 6, 6);
      const p = geo.attributes.position;
      for (let v = 0; v < p.count; v++) { const y = p.getY(v); if (y < 0) p.setZ(v, Math.pow(-y / 0.075, 2) * 0.012); }
      geo.computeVertexNormals();
      const note = shadow(new THREE.Mesh(geo, std({ map: T.stickyNote(gr, i), roughness: 0.85 })));
      const col = i % 2, row = Math.floor(i / 2);
      note.position.set(N.x - 0.09 + col * 0.19 + (row % 2) * 0.05, N.y + 0.08 - row * 0.19, WALL_Z + 0.003 + i * 0.0004);
      note.rotation.z = [-0.06, 0.05, 0.03, -0.04][i % 4];
      scene.add(note);
    });
  }

  buildEnvelope() {
    const { scene } = this;
    const env = new THREE.Group();
    const body = shadow(new THREE.Mesh(new RoundedBoxGeometry(0.22, 0.004, 0.11, 2, 0.0015), std({ color: '#cdac80', roughness: 0.9 })));
    const face = new THREE.Mesh(new THREE.PlaneGeometry(0.218, 0.108), std({ map: T.envelopeTexture(this.content.me.email), roughness: 0.9 }));
    face.rotation.x = -Math.PI / 2; face.position.y = 0.0021;
    face.receiveShadow = true;
    // wax seal
    const seal = shadow(new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.015, 0.004, 24), std({ color: '#8d1b1f', roughness: 0.35 })));
    seal.position.set(-0.075, 0.004, 0.03);
    env.add(body, face, seal);
    env.position.copy(LAYOUT.envelope).add(new THREE.Vector3(0, 0.002, 0));
    env.rotation.y = 0.09;
    scene.add(env);
    this.envelope = env;
    this.clickables.push({ obj: env, name: 'envelope' });
  }

  setLamp(v) {
    this.lamp = v;
    this.spot.intensity = v * 24;
    this.bounce.intensity = v * 1.1;
    this.bulb.emissiveIntensity = v * 14;
    this.shadeInner.emissiveIntensity = v * 0.8;
    this.screenMat.uniforms.uOn.value = Math.min(1, 0.15 + v);
    this.screenLight.intensity = 0.002 + v * 0.004;
  }

  update(t, dt) {
    this.glass.material.uniforms.uTime.value = t;
    this.steamMat.uniforms.uTime.value = t;
    this.steamMat.uniforms.uLamp.value = this.lamp;
    const u = this.screenMat.uniforms;
    if (u.uMix.value < 1) u.uMix.value = Math.min(1, u.uMix.value + dt / 0.7);
    // tiny flicker in the tungsten
    if (this.lamp > 0.99) this.spot.intensity = 24 * (0.985 + Math.sin(t * 37) * 0.006 + Math.sin(t * 11.3) * 0.009);
  }
}
