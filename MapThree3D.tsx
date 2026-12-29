import React from 'react';
import {AbsoluteFill,Composition,Easing,interpolate,staticFile,useCurrentFrame,useDelayRender,useVideoConfig} from 'remotion';
import {zColor} from '@remotion/zod-types';
import * as THREE from 'three';
import {z} from 'zod';
import {DigitalClock} from './DigitalClock.tsx';
import {ARRIVE,CUM,FONT,FPS,GO,HEADINGS,LENGTH,NaviPanels,POINTS,TOTAL,directionOf,pointAt,travelAt,turnBetween} from './MapNavi3D.tsx';

// three.js로 직접 그린 3D 도시. 길·물·공원은 fetch-map3d.mjs, 건물은 make-buildings.mjs로 만든다.
const schema=z.object({
 출발:z.string(),
 도착:z.string(),
 총거리km:z.number().min(0.1).step(0.1),
 총시간분:z.number().min(1).step(1),
 시작시각:z.number().min(0).max(24).step(0.1),
 끝시각:z.number().min(0).max(24).step(0.1),
 현재시간:z.boolean(),
 구름양:z.number().min(0).max(1).step(0.05),
 경로색:zColor(),
 화살표색:zColor(),
 지도출처:z.string(),
});
type Props=z.infer<typeof schema>;
type Ring=number[];
export type City={origin:[number,number];buildings:[number,number,number,...Ring[]][];water:Ring[][];green:[number,...Ring[]][];roads:[number,number,Ring][]};

const RAD=Math.PI/180;
const clamp={extrapolateLeft:'clamp',extrapolateRight:'clamp'} as const;
const LAT=Math.cos(POINTS[0][1]*RAD);
const ORIGIN=[127.0116655,37.5020649];
// 원점에서 동쪽 x, 남쪽 z (미터)
export const toXZ=([lng,lat]:readonly number[])=>[(lng-ORIGIN[0])*LAT*111320,(ORIGIN[1]-lat)*111320] as const;
const HALF=[4900,4200]; // 바닥 그림의 절반 크기(미터)

export function paintGround(city:City){
 const canvas=document.createElement('canvas');
 const k=8192/(HALF[0]*2);
 canvas.width=8192;canvas.height=Math.round(HALF[1]*2*k);
 const g=canvas.getContext('2d')!;
 const path=(r:Ring,close:boolean)=>{for(let i=0;i<r.length;i+=2){const x=(r[i]/10+HALF[0])*k,y=(r[i+1]/10+HALF[1])*k;if(i)g.lineTo(x,y);else g.moveTo(x,y);}if(close)g.closePath();};
 const fill=(rings:Ring[],color:string)=>{g.fillStyle=color;g.beginPath();rings.forEach((r)=>path(r,true));g.fill('evenodd');};
 g.fillStyle='#C9C6BD';g.fillRect(0,0,canvas.width,canvas.height);
 for(const [wood,...rings] of city.green)for(const r of rings)fill([r],wood?'#6F9460':'#93B27A');
 for(const rings of city.water)fill(rings,'#3E7FA8');
 g.lineCap='round';g.lineJoin='round';
 const roads=[...city.roads].sort((a,b)=>a[1]-b[1]||a[0]-b[0]);
 const stroke=(bridge:number,extra:number,color:(w:number)=>string)=>{for(const [w,b,line] of roads){if(b!==bridge)continue;g.strokeStyle=color(w);g.lineWidth=(w+extra)*k;g.beginPath();path(line,false);g.stroke();}};
 for(const b of [0,1]){stroke(b,b?7:4,()=>b?'#EDEBE4':'#DEDBD2');stroke(b,0,(w)=>w>=18?'#6B6F78':w>=10?'#7C8088':'#9A9CA0');}
 // 큰길 가운데 노란 선
 for(const [w,,line] of roads)if(w>=18){g.strokeStyle='#E8C65A';g.lineWidth=.9*k;g.beginPath();path(line,false);g.stroke();}
 const texture=new THREE.CanvasTexture(canvas);
 texture.colorSpace=THREE.SRGBColorSpace;texture.anisotropy=16;
 return texture;
}

const tint=(i:number)=>{const v=Math.sin(i*127.1)*43758.5453;return v-Math.floor(v);};
export function buildCity(city:City){
 const pos:number[]=[],nor:number[]=[],col:number[]=[],wall:number[]=[],index:number[]=[];
 const color=new THREE.Color();
 const low=['#E9DCC9','#D9C4AC','#CFA98C','#E4E0D8','#C9BBA8'],high=['#E8EBEF','#C7D3DF','#DAD7CF','#AEC1D3'],brick=['#B9785A','#C98F6E','#D8C3A8','#A9654C','#E2D6C4'],flats=['#EFECE4','#E6E2D8','#DDE0E2','#EBE3D3'],school=['#E9D9B8','#DDB892','#E8E2D2'];
 city.buildings.forEach(([top,base,kind,...rings],i)=>{
  // 용도: 0 단독주택, 1 아파트·빌라, 2 상가·사무실·호텔, 3 관공서·병원, 4 학교, 5 그 밖
  const list=kind===0?brick:kind===1?(top>28?flats:low):kind===4?school:top>22?high:low;
  const seed=i%997+kind*1000;
  color.set(list[Math.floor(tint(i)*list.length)]).multiplyScalar(.86+.2*tint(i+9));
  const rgb=[color.r,color.g,color.b].map((v)=>Math.min(255,Math.round(v*255)));
  const y1=top,y0=base;
  rings.forEach((r)=>{let along=0;for(let a=0;a<r.length;a+=2){
   const b=(a+2)%r.length;const x0=r[a]/10,z0=r[a+1]/10,x1=r[b]/10,z1=r[b+1]/10;
   const dx=x1-x0,dz=z1-z0,len=Math.hypot(dx,dz);if(len<.2)continue;
   const v=pos.length/3;pos.push(x0,y0,z0,x1,y0,z1,x1,y1,z1,x0,y1,z0);
   for(let q=0;q<4;q++){nor.push(dz/len*127,0,-dx/len*127);col.push(...rgb);}
   wall.push(along,y0,seed,along+len,y0,seed,along+len,y1,seed,along,y1,seed);
   index.push(v,v+3,v+1,v+1,v+3,v+2);along+=len;
  }});
  const rs=rings.map((r)=>{const out:THREE.Vector2[]=[];for(let a=0;a<r.length;a+=2)out.push(new THREE.Vector2(r[a]/10,r[a+1]/10));return out;});
  const flat=rs.flat();const v=pos.length/3;
  // 낮은 건물 옥상은 서울에서 흔한 초록 방수색을 섞는다.
  const roof=top<24&&tint(i+21)<.42?new THREE.Color(['#5F9A78','#6FA588','#4F8A6E'][i%3]):color.clone().lerp(new THREE.Color('#A7A8A6'),.5);
  const roofRgb=[roof.r,roof.g,roof.b].map((v)=>Math.min(255,Math.round(v*255)));
  for(const p of flat){pos.push(p.x,y1,p.y);nor.push(0,127,0);col.push(...roofRgb);wall.push(0,-1,0);}
  for(const [a,b,c] of THREE.ShapeUtils.triangulateShape(rs[0],rs.slice(1))){
   const A=flat[a],B=flat[b],C=flat[c];if(!A||!B||!C)continue;
   const turn=(B.x-A.x)*(C.y-A.y)-(B.y-A.y)*(C.x-A.x);
   if(turn>0)index.push(v+a,v+c,v+b);else index.push(v+a,v+b,v+c);
  }
 });
 const g=new THREE.BufferGeometry();
 g.setAttribute('position',new THREE.BufferAttribute(new Float32Array(pos),3));
 g.setAttribute('normal',new THREE.BufferAttribute(new Int8Array(nor),3,true));
 g.setAttribute('color',new THREE.BufferAttribute(new Uint8Array(col),3,true));
 g.setAttribute('wall',new THREE.BufferAttribute(new Float32Array(wall),3));
 g.setIndex(new THREE.BufferAttribute(new Uint32Array(index),1));
 return g;
}

// 벽에 창문을 그리고 어두워지면 불을 켠다.
export function buildingMaterial(night:{value:number}){
 const m=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.82,metalness:.02});
 m.onBeforeCompile=(shader)=>{
  shader.uniforms.night=night;
  shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nattribute vec3 wall;varying vec3 vWall;').replace('#include <begin_vertex>','#include <begin_vertex>\nvWall=wall;');
  shader.fragmentShader=shader.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 vWall;uniform float night;float glassAmount=0.;float litAmount=0.;')
   .replace('#include <color_fragment>',`#include <color_fragment>
    if(vWall.y>=0.){
     vec2 cell=vec2(vWall.x/3.4,vWall.y/3.5);vec2 f=fract(cell);vec2 w=fwidth(cell);
     float sharp=1.-smoothstep(.25,.8,max(w.x,w.y));
     float kind=floor(vWall.z/1000.+.0005);bool office=abs(kind-2.)<.5,flat_=abs(kind-1.)<.5;
     vec4 q=office?vec4(.07,.93,.14,.92):flat_?vec4(.1,.9,.34,.86):vec4(.24,.76,.3,.8);
     float pane=step(q.x,f.x)*step(f.x,q.y)*step(q.z,f.y)*step(f.y,q.w);
     glassAmount=mix((q.y-q.x)*(q.w-q.z),pane,sharp)*(office?1.25:1.);
     float r=fract(sin(dot(floor(cell)+mod(vWall.z,1000.),vec2(12.9898,78.233)))*43758.5453);
     litAmount=mix(.32*.4,pane*step(.6,r),sharp);
     diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.13,.2,.29),glassAmount*.6);
     diffuseColor.rgb*=mix(.72,1.,smoothstep(0.,9.,vWall.y));
    }`)
   .replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\ntotalEmissiveRadiance+=vec3(1.,.68,.34)*litAmount*night*1.5;');
 };
 return m;
}

export const NOISE=`float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float n2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float v=0.,a=.5;for(int i=0;i<6;i++){v+=a*n2(p);p=mat2(1.6,1.2,-1.2,1.6)*p;a*=.5;}return v;}`;
export function makeSky(){
 return new THREE.Mesh(new THREE.SphereGeometry(20000,48,32),new THREE.ShaderMaterial({side:THREE.BackSide,depthWrite:false,fog:false,toneMapped:false,
  uniforms:{top:{value:new THREE.Color()},low:{value:new THREE.Color()},glow:{value:new THREE.Color()},sun:{value:new THREE.Vector3()},time:{value:0},cover:{value:.4}},
  vertexShader:'varying vec3 dir;void main(){dir=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader:`varying vec3 dir;uniform vec3 top,low,glow,sun;uniform float time,cover;${NOISE}
   void main(){vec3 d=normalize(dir);float y=max(d.y,0.);vec3 c=mix(low,top,pow(y,.5));
    float s=max(dot(d,sun),0.);c+=glow*(pow(s,6.)*.35+pow(s,60.)*.5);
    if(d.y>.005){vec2 p=d.xz/(d.y+.12)*1.5+vec2(time*.012,time*.005);float n=fbm(p);float k=smoothstep(.72-cover*.45,.95-cover*.3,n);
     float shade=fbm(p+sun.xz*.12)-n;vec3 cloud=mix(mix(top,low,.6)*.9,vec3(1.)*max(low.g,.18)+glow*.45,clamp(.65-shade*2.5,0.,1.));
     c=mix(c,cloud,k*smoothstep(.005,.1,d.y)*.9);}
    c+=vec3(1.,.93,.78)*smoothstep(.9994,.9997,s)*1.2;
    gl_FragColor=vec4(c,1.);
    #include <colorspace_fragment>
   }`}));
}

// 하늘에서 내려올 때 지나가는 뭉게구름
function makePuffs(){
 const c=document.createElement('canvas');c.width=c.height=256;const g=c.getContext('2d')!;
 for(let i=0;i<46;i++){const a=tint(i+3)*6.283,r=74*Math.sqrt(tint(i+71)),R=26+26*tint(i+31);const x=128+Math.cos(a)*r,y=128+Math.sin(a)*r*.55;const q=g.createRadialGradient(x,y,0,x,y,R);q.addColorStop(0,'rgba(255,255,255,.3)');q.addColorStop(1,'rgba(255,255,255,0)');g.fillStyle=q;g.fillRect(0,0,256,256);}
 const map=new THREE.CanvasTexture(c);map.colorSpace=THREE.SRGBColorSpace;
 const group=new THREE.Group();
 for(let i=0;i<70;i++){const s=new THREE.Sprite(new THREE.SpriteMaterial({map,transparent:true,depthWrite:false,fog:false,toneMapped:false}));
  const a=tint(i+500)*6.283,r=1500+2900*tint(i+900);s.userData={x:Math.cos(a)*r,z:Math.sin(a)*r,y:900+420*tint(i+40),size:700+800*tint(i+77)};s.scale.set(s.userData.size,s.userData.size*.6,1);group.add(s);}
 return group;
}

function makeRoute(){
 const pts=POINTS.map(toXZ);const pos:number[]=[],side:number[]=[],along:number[]=[],index:number[]=[];
 const dir=(i:number)=>{const [a,b]=[pts[i],pts[i+1]];const l=Math.hypot(b[0]-a[0],b[1]-a[1])||1;return [(b[0]-a[0])/l,(b[1]-a[1])/l];};
 pts.slice(0,-1).forEach((p,i)=>{const q=pts[i+1],[dx,dz]=dir(i),v=pos.length/3;
  for(const [e,c] of [[p,CUM[i]],[q,CUM[i+1]]] as const)for(const k of [-1,1]){pos.push(e[0],0,e[1]);side.push(-dz*k,dx*k,k);along.push(c);}
  index.push(v,v+1,v+2,v+1,v+3,v+2);});
 // 꺾이는 곳은 동그라미로 채워 둥글게 잇는다.
 pts.forEach((p,i)=>{const v=pos.length/3;pos.push(p[0],0,p[1]);side.push(0,0,0);along.push(CUM[i]);for(let k=0;k<=16;k++){const a=k/16*6.2832;pos.push(p[0],0,p[1]);side.push(Math.cos(a),Math.sin(a),1);along.push(CUM[i]);if(k)index.push(v,v+k,v+k+1);}});
 const g=new THREE.BufferGeometry();
 g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('side',new THREE.Float32BufferAttribute(side,3));g.setAttribute('along',new THREE.Float32BufferAttribute(along,1));g.setIndex(index);
 const shared={progress:{value:0},size:{value:8},color:{value:new THREE.Color()}};
 // 흰 테두리를 먼저, 색을 나중에 그린다. 건물 뒤에 가려진 길도 옅게 비친다.
 const layer=(edge:boolean,seen:boolean,order:number)=>{const m=new THREE.Mesh(g,new THREE.ShaderMaterial({transparent:true,side:THREE.DoubleSide,depthWrite:false,depthTest:seen,uniforms:{...shared,edge:{value:edge?1:0},alpha:{value:seen?1:.38}},
  stencilWrite:!seen,stencilRef:edge?1:2,stencilFunc:THREE.NotEqualStencilFunc,stencilZPass:THREE.ReplaceStencilOp,
  vertexShader:'attribute vec3 side;attribute float along;varying float vAlong;uniform float size,edge;void main(){vAlong=along;vec3 p=position+vec3(side.x,0.,side.y)*size*(edge>.5?1.45:1.);p.y=edge>.5?1.2:1.6;gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}',
  fragmentShader:'varying float vAlong;uniform vec3 color;uniform float progress,edge,alpha;void main(){gl_FragColor=vec4(edge>.5?vec3(1.):vAlong<progress?vec3(.33,.38,.47):color,alpha);\n#include <colorspace_fragment>\n}'}));m.renderOrder=order;m.frustumCulled=false;return m;};
 const group=new THREE.Group();group.add(layer(true,false,1),layer(false,false,2),layer(true,true,3),layer(false,true,4));
 return {group,shared};
}

function cameraAt(frame:number){
 const t=frame/FPS,d=travelAt(frame);
 const ease={...clamp,easing:Easing.inOut(Easing.cubic)};
 const near=interpolate(t,[.6,GO],[0,1],ease)-interpolate(t,[ARRIVE,ARRIVE+2.6],[0,1],ease);
 const [hx,hz]=toXZ(pointAt(d));
 const a=toXZ(POINTS[0]),b=toXZ(POINTS[POINTS.length-1]);
 const heading=HEADINGS[Math.min(TOTAL-1,frame)];
 const wide=heading+turnBetween(heading,-30);
 const bearing=heading+(wide-heading)*(1-near);
 const fx=Math.sin(bearing*RAD),fz=-Math.cos(bearing*RAD);
 const dist=Math.exp(Math.log(4300)+(Math.log(610)-Math.log(4300))*near);
 const pitch=(44-21*near)*RAD, look=(41.5-27.5*near)*RAD; // 가까이에서는 하늘이 보이게 시선을 든다
 const tx=(a[0]+b[0])/2*(1-near)+hx*near,tz=(a[1]+b[1])/2*(1-near)+hz*near;
 return {d,near,bearing,dist,view:new THREE.Vector3(fx*Math.cos(look),-Math.sin(look),fz*Math.cos(look)),target:new THREE.Vector3(tx,0,tz),eye:new THREE.Vector3(tx-fx*dist*Math.cos(pitch),dist*Math.sin(pitch),tz-fz*dist*Math.cos(pitch)),here:new THREE.Vector3(hx,2,hz)};
}

const mix=(stops:[number,string][],h:number)=>{let i=1;while(i<stops.length-1&&stops[i][0]<h)i++;const [a,b]=[stops[i-1],stops[i]];return new THREE.Color(a[1]).lerp(new THREE.Color(b[1]),Math.min(1,Math.max(0,(h-a[0])/(b[0]-a[0]))));};
// 해 높이(도)에 따라 하늘과 빛의 색이 바뀐다.
export function lightAt(hour:number){
 const high=52*Math.sin((hour-6)/12*Math.PI);
 const around=(90+(hour-6)*15)*RAD; // 북쪽에서 시계 방향
 const el=Math.max(9,high)*RAD, real=high*RAD;
 const at=(e:number)=>new THREE.Vector3(Math.sin(around)*Math.cos(e),Math.sin(e),-Math.cos(around)*Math.cos(e));
 return {sun:at(real),beam:at(el),
  day:interpolate(high,[-4,10],[0,1],clamp),night:interpolate(high,[-3,9],[1,0],clamp),
  top:mix([[-12,'#0A1230'],[-3,'#24356E'],[6,'#4577BE'],[22,'#3C83D6']],high),
  low:mix([[-12,'#1B2550'],[-3,'#D98A6A'],[6,'#FBC98F'],[16,'#F7D9B0'],[32,'#CFE4F5']],high),
  glow:mix([[-10,'#000000'],[-2,'#FF7A3C'],[8,'#FFB366'],[25,'#6F6552']],high),
  beamColor:mix([[-4,'#8EA2E0'],[3,'#FF9A55'],[14,'#FFD3A0'],[28,'#FFF3E0']],high)};
}

function makeWorld(city:City,width:number,height:number,canvas:HTMLCanvasElement){
 const renderer=new THREE.WebGLRenderer({canvas,antialias:true,stencil:true,preserveDrawingBuffer:true,logarithmicDepthBuffer:false});
 renderer.setPixelRatio(1);renderer.setSize(width,height,false);
 renderer.toneMapping=THREE.ACESFilmicToneMapping;
 renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFShadowMap;
 const scene=new THREE.Scene();const fog=new THREE.Fog('#ffffff',1000,8000);scene.fog=fog;
 const camera=new THREE.PerspectiveCamera(42,width/height,20,24000);
 const night={value:0};
 const city3d=new THREE.Mesh(buildCity(city),buildingMaterial(night));city3d.castShadow=true;city3d.receiveShadow=true;city3d.frustumCulled=false;
 const ground=new THREE.Mesh(new THREE.PlaneGeometry(HALF[0]*2,HALF[1]*2),new THREE.MeshStandardMaterial({map:paintGround(city),roughness:.95}));ground.rotation.x=-Math.PI/2;ground.receiveShadow=true;
 const far=new THREE.Mesh(new THREE.CircleGeometry(22000,48),new THREE.MeshStandardMaterial({color:'#B9BDB2',roughness:1}));far.rotation.x=-Math.PI/2;far.position.y=-6;
 const sun=new THREE.DirectionalLight('#fff',3);sun.castShadow=true;sun.shadow.mapSize.set(4096,4096);sun.shadow.bias=-.0006;sun.shadow.normalBias=1.2;
 const air=new THREE.HemisphereLight('#fff','#8A8578',1);
 const sky=makeSky(),puffs=makePuffs(),route=makeRoute();
 scene.add(city3d,ground,far,sun,sun.target,air,sky,puffs,route.group);
 const draw=(frame:number,p:Props)=>{
  const cam=cameraAt(frame);const hour=p.시작시각+(p.끝시각-p.시작시각)*frame/(TOTAL-1);const l=lightAt(hour);
  camera.position.copy(cam.eye);camera.lookAt(cam.eye.clone().add(cam.view));camera.updateMatrixWorld();
  sky.position.copy(cam.eye);const u=(sky.material as THREE.ShaderMaterial).uniforms;
  u.top.value=l.top;u.low.value=l.low;u.glow.value=l.glow;u.sun.value=l.sun;u.time.value=frame/FPS;u.cover.value=p.구름양;
  fog.color.copy(l.low);fog.near=cam.dist*1.3+300;fog.far=cam.dist*1.7+4600;
  night.value=l.night;
  sun.color=l.beamColor;sun.intensity=.35+4.1*l.day;air.color=l.top.clone().lerp(new THREE.Color('#ffffff'),.45);air.intensity=1.1+1.1*l.day;
  renderer.toneMappingExposure=.92;
  const half=Math.min(3400,cam.dist*1.25+250);const s=sun.shadow.camera;
  s.left=s.bottom=-half;s.right=s.top=half;s.near=10;s.far=half*5+3000;s.updateProjectionMatrix();
  const mid=cam.target.clone();if(cam.near>0){mid.x+=Math.sin(cam.bearing*RAD)*250*cam.near;mid.z-=Math.cos(cam.bearing*RAD)*250*cam.near;}
  sun.target.position.copy(mid);sun.position.copy(mid).addScaledVector(l.beam,half*2.5+1200);
  puffs.children.forEach((c)=>{const q=c.userData;c.position.set(q.x+frame*1.1,q.y,q.z);const m=(c as THREE.Sprite).material;m.color.copy(l.low).lerp(new THREE.Color('#ffffff'),.55*l.day);m.opacity=.85*p.구름양/.45*Math.min(1,Math.max(0,c.position.distanceTo(cam.eye)-500)/900);m.opacity=Math.min(.9,m.opacity)*(1-cam.near)*(frame>TOTAL/2?.55:1);c.visible=m.opacity>.01;});
  route.shared.progress.value=cam.d;route.shared.size.value=cam.dist*.0068+2.6;route.shared.color.value.set(p.경로색);
  renderer.render(scene,camera);
  const spot=(v:THREE.Vector3)=>{const q=v.clone().project(camera);return {x:(q.x+1)/2*width,y:(1-q.y)/2*height};};
  const ends=[POINTS[0],POINTS[POINTS.length-1]].map((q)=>{const [x,zz]=toXZ(q);return spot(new THREE.Vector3(x,2,zz));});
  return {cam,me:spot(cam.here),start:ends[0],end:ends[1]};
 };
 const dispose=()=>{scene.traverse((o)=>{const m=o as THREE.Mesh;m.geometry?.dispose?.();const mat=m.material as THREE.MeshStandardMaterial|undefined;mat?.map?.dispose?.();mat?.dispose?.();});sun.dispose();renderer.dispose();};
 return {draw,dispose};
}

function Tag({at,text,color}:{at:{x:number;y:number};text:string;color:string}){
 return <div style={{position:'absolute',left:at.x,top:at.y,translate:'-50% -100%',display:'flex',flexDirection:'column',alignItems:'center'}}><div style={{background:color,color:'white',borderRadius:18,padding:'8px 26px 13px',fontSize:38,fontWeight:900,whiteSpace:'nowrap',border:'4px solid white',boxShadow:'0 8px 24px rgba(14,26,43,.35)'}}>{text}</div><div style={{width:6,height:44,background:'white'}}/><div style={{width:22,height:22,borderRadius:11,background:color,border:'4px solid white',marginBottom:-15}}/></div>;
}

function CityScreen(props:Props&{clockStart?:number}){
 const frame=useCurrentFrame();
 const {width,height}=useVideoConfig();
 const canvas=React.useRef<HTMLCanvasElement>(null);
 const {delayRender,continueRender,cancelRender}=useDelayRender();
 const [hold]=React.useState(()=>delayRender('3D 도시 만들기',{timeoutInMilliseconds:90000}));
 const [world,setWorld]=React.useState<ReturnType<typeof makeWorld>|null>(null);
 const [spots,setSpots]=React.useState<ReturnType<ReturnType<typeof makeWorld>['draw']>|null>(null);
 React.useEffect(()=>{
  let made:ReturnType<typeof makeWorld>|null=null,off=false;
  Promise.all(['seoul-3d.json','seoul-buildings.json'].map((name)=>fetch(staticFile(name)).then((r)=>r.json()))).then(([base,buildings])=>{const city:City={...base,buildings};if(off||!canvas.current)return;made=makeWorld(city,width,height,canvas.current);setWorld(made);}).catch((e)=>cancelRender(e));
  return ()=>{off=true;made?.dispose();};
 // eslint-disable-next-line react-hooks/exhaustive-deps
 },[width,height]);
 React.useLayoutEffect(()=>{if(!world)return;setSpots(world.draw(frame,props));continueRender(hold);},[world,frame,props,continueRender,hold]);
 const cam=spots?.cam;
 const lean=cam?turnBetween(cam.bearing,directionOf(pointAt(cam.d-12),pointAt(Math.min(LENGTH,cam.d+12)))):0;
 return <AbsoluteFill style={{background:'#CFE4F5',fontFamily:FONT,color:'white'}}>
  <canvas ref={canvas} style={{position:'absolute',width,height}}/>
  {spots&&cam?<>
   {cam.near<.5||cam.d<60?<Tag at={spots.start} text={props.출발} color="#E0423A"/>:null}
   {cam.near<.5||LENGTH-cam.d<420?<Tag at={spots.end} text={props.도착} color="#0E8F6E"/>:null}
   <div style={{position:'absolute',left:spots.me.x-90,top:spots.me.y-90,width:180,height:180,perspective:500,opacity:interpolate(cam.near,[.7,.92],[0,1],clamp)}}>
    <div style={{width:180,height:180,transform:`rotateX(58deg) rotateZ(${lean}deg)`}}>
     <svg viewBox="-100 -100 200 200" width="180" height="180" style={{overflow:'visible'}}><circle r={74+16*(frame%45)/45} fill={props.화살표색} opacity={.38*(1-(frame%45)/45)}/><circle r="70" fill="white" opacity=".92"/><path d="M0 -58L44 46L0 24L-44 46Z" fill={props.화살표색}/><path d="M0 -58L44 46L0 24Z" fill="#0E1A2B" opacity=".18"/></svg>
    </div>
   </div>
  </>:null}
  <NaviPanels props={props} d={travelAt(frame)}/>
  {props.현재시간?<DigitalClock startedAt={props.clockStart}/>:null}
 </AbsoluteFill>;
}

export function MapThree3D(){
 return <Composition
  id="MapThree3DSky"
  component={CityScreen}
  schema={schema}
  calculateMetadata={({props})=>({props:{...props,clockStart:Date.now()}})}
  durationInFrames={900}
  fps={30}
  width={1920}
  height={1080}
  defaultProps={{
   현재시간:true,
   출발:'강남역',
   도착:'한강공원',
   총거리km:4.2,
   총시간분:52,
   시작시각:15,
   끝시각:17.4,
   구름양:0.45,
   경로색:'#2F6BFF',
   화살표색:'#FF5A36',
   지도출처:'© OpenFreeMap © OpenMapTiles · Data © OpenStreetMap contributors · 건물: 국토교통부 GIS건물통합정보',
  }}
 />;
}
