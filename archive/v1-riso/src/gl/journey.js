import * as THREE from 'three';
import { PAL, damp, lerp } from './stage.js';

// The valley the camera flies along (same formula in GLSL below).
const pathX = (z) => Math.sin(z * 0.035) * 8 + Math.sin(z * 0.011 + 1.0) * 12;

const NOISE = /* glsl */ `
vec3 mod289(vec3 x){return x-floor(x*(1./289.))*289.;}
vec2 mod289(vec2 x){return x-floor(x*(1./289.))*289.;}
vec3 permute(vec3 x){return mod289(((x*34.)+1.)*x);}
float snoise(vec2 v){
  const vec4 C=vec4(.211324865405187,.366025403784439,-.577350269189626,.024390243902439);
  vec2 i=floor(v+dot(v,C.yy));vec2 x0=v-i+dot(i,C.xx);
  vec2 i1=(x0.x>x0.y)?vec2(1.,0.):vec2(0.,1.);
  vec4 x12=x0.xyxy+C.xxzz;x12.xy-=i1;i=mod289(i);
  vec3 p=permute(permute(i.y+vec3(0.,i1.y,1.))+i.x+vec3(0.,i1.x,1.));
  vec3 m=max(.5-vec3(dot(x0,x0),dot(x12.xy,x12.xy),dot(x12.zw,x12.zw)),0.);m=m*m;m=m*m;
  vec3 x=2.*fract(p*C.www)-1.;vec3 h=abs(x)-.5;vec3 ox=floor(x+.5);vec3 a0=x-ox;
  m*=1.79284291400159-.85373472095314*(a0*a0+h*h);
  vec3 g;g.x=a0.x*x0.x+h.x*x0.y;g.yz=a0.yz*x12.xz+h.yz*x12.yw;return 130.*dot(m,g);}
float pathX(float z){return sin(z*.035)*8.+sin(z*.011+1.)*12.;}
float terrain(vec2 p){
  float h=0.;float a=1.;vec2 q=p*.028;
  for(int i=0;i<4;i++){h+=snoise(q)*a;q*=2.03;a*=.5;}
  h=h*8.+4.;
  float d=abs(p.x-pathX(p.y));
  return h*smoothstep(2.,14.,d);
}`;

export class Journey {
  constructor(stops, pinEls) {
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(52, 1, 0.1, 220);
    this.pins = pinEls;
    this.len = 40 + stops.length * 40;
    this.fill = null;

    const paper = new THREE.Color(PAL.paper);
    this.scene.fog = new THREE.Fog(paper, 40, 120);

    const geo = new THREE.PlaneGeometry(160, this.len + 140, 220, 520);
    geo.rotateX(-Math.PI / 2);
    geo.translate(0, 0, -(this.len + 140) / 2 + 40);
    this.mat = new THREE.ShaderMaterial({
      uniforms: {
        uPaper: { value: paper }, uBlue: { value: new THREE.Color(PAL.blue) }, uPink: { value: new THREE.Color(PAL.pink) },
        uTime: { value: 0 }, uFogNear: { value: 40 }, uFogFar: { value: 120 },
      },
      vertexShader: NOISE + /* glsl */ `
        varying float vH; varying vec2 vP; varying float vDist;
        void main(){
          vec3 p=position; p.y=terrain(p.xz); vH=p.y; vP=p.xz;
          vec4 mv=modelViewMatrix*vec4(p,1.); vDist=-mv.z;
          gl_Position=projectionMatrix*mv;
        }`,
      fragmentShader: /* glsl */ `
        uniform vec3 uPaper,uBlue,uPink; uniform float uTime,uFogNear,uFogFar;
        varying float vH; varying vec2 vP; varying float vDist;
        float pathX(float z){return sin(z*.035)*8.+sin(z*.011+1.)*12.;}
        float iso(float v, float w){ float l=abs(fract(v-.5)-.5)/max(fwidth(v),1e-4); return 1.-min(l/w,1.); }
        void main(){
          float c=vH*1.4+.37;
          float minor=iso(c,1.0);
          float major=iso(c/5.,1.6);
          vec3 col=uPaper;
          col=mix(col,uBlue,minor*.55);
          col=mix(col,uBlue,major);
          // pink dashed trail along the valley floor
          float d=abs(vP.x-pathX(vP.y));
          float trail=(1.-smoothstep(.12,.32,d))*step(.45,fract(vP.y*.35));
          col=mix(col,uPink,trail);
          // soft shading on high ground
          col=mix(col,uBlue,smoothstep(6.,18.,vH)*.12);
          float fog=smoothstep(uFogNear,uFogFar,vDist);
          gl_FragColor=vec4(mix(col,uPaper,fog),1.);
        }`,
    });
    this.scene.add(new THREE.Mesh(geo, this.mat));

    // Pins: stick + pink head + ground ring, one per stop
    this.scene.add(new THREE.HemisphereLight(0xffffff, new THREE.Color(PAL.blue), 2.4));
    const stick = new THREE.MeshBasicMaterial({ color: PAL.blue });
    const head = new THREE.MeshStandardMaterial({ color: PAL.pink, roughness: 0.4 });
    this.stops = stops.map((s, i) => {
      const z = -40 - i * 40;
      const x = pathX(z) + (i % 2 ? 3.2 : -3.2);
      const g = new THREE.Group();
      g.position.set(x, 0, z);
      const st = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 4.2, 8), stick); st.position.y = 2.1;
      const hd = new THREE.Mesh(new THREE.IcosahedronGeometry(0.42, 1), head); hd.position.y = 4.3;
      const ring = new THREE.Mesh(new THREE.RingGeometry(0.6, 0.8, 40), new THREE.MeshBasicMaterial({ color: PAL.blue, side: THREE.DoubleSide }));
      ring.rotation.x = -Math.PI / 2; ring.position.y = 0.02;
      g.add(st, hd, ring);
      this.scene.add(g);
      return { g, hd, ring, top: new THREE.Vector3(x, 4.9, z) };
    });

    this.z = 0;
    this.v = new THREE.Vector3();
  }

  resize(w, h) {
    this.camera.aspect = w / h;
    this.camera.fov = w / h < 0.9 ? 68 : 52;
    this.camera.updateProjectionMatrix();
    this.w = w; this.h = h;
  }

  update({ t, dt, progress, pointer, rect }) {
    this.mat.uniforms.uTime.value = t;
    const endZ = -this.len + 8;
    this.z = damp(this.z, lerp(8, endZ, progress), 5, dt);
    const z = this.z;
    const px = pointer.inside ? pointer.x : 0, py = pointer.inside ? pointer.y : 0;
    this.camera.position.set(pathX(z) + px * 1.5, 5.5 + py * 0.8 + Math.sin(t * 0.6) * 0.15, z);
    const ahead = z - 22;
    this.camera.lookAt(pathX(ahead), 1.2, ahead);
    this.camera.updateMatrixWorld();
    if (this.fill) this.fill.style.transform = `scaleX(${progress})`;

    // Position DOM cards above each pin
    this.stops.forEach((s, i) => {
      s.hd.rotation.y = t * 0.8 + i;
      s.ring.scale.setScalar(1 + ((t * 0.6 + i * 0.3) % 1) * 1.2);
      const el = this.pins[i];
      if (!el) return;
      const dz = z - s.g.position.z;
      this.v.copy(s.top).project(this.camera);
      const behind = this.v.z > 1 || dz < 3;
      const vis = behind ? 0 : Math.min(1, (dz - 3) / 6) * (1 - Math.min(1, Math.max(0, (dz - 50) / 20)));
      const x = (this.v.x * 0.5 + 0.5) * rect.width;
      const y = (-this.v.y * 0.5 + 0.5) * rect.height;
      const sc = Math.max(0.55, Math.min(1.1, 22 / dz));
      el.style.opacity = vis.toFixed(3);
      el.style.transform = `translate(${x}px, ${y}px) translate(-1px, calc(-100% - 40px)) scale(${sc.toFixed(3)})`;
    });
  }
}
