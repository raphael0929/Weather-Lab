import React from 'react';
import {AbsoluteFill,Composition,Easing,interpolate,staticFile,useCurrentFrame,useDelayRender,useVideoConfig} from 'remotion';
import {zColor} from '@remotion/zod-types';
import * as THREE from 'three';
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import {z} from 'zod';
import {DigitalClock} from './DigitalClock.tsx';
import {ARRIVE,CUM,FONT,FPS,LENGTH,NaviPanels,POINTS,TOTAL,pointAt} from './MapNavi3D.tsx';
import {NOISE,buildCity,buildingMaterial,lightAt,makeSky,paintGround,toXZ} from './MapThree3D.tsx';
import type {City} from './MapThree3D.tsx';

// 강남역에서 한강공원까지, 사람 눈높이로 걷는 화면. 4.2km를 다 걸을 수 없어 다섯 곳을 이어 보여준다.
// 하늘에서 보는 예전 화면은 MapThree3D.tsx(MapThree3DSky)이다.
const schema=z.object({
 출발:z.string(),
 도착:z.string(),
 총거리km:z.number().min(0.1).step(0.1),
 총시간분:z.number().min(1).step(1),
 걷는속도:z.number().min(0.5).max(4).step(0.1),
 눈높이:z.number().min(1).max(2.2).step(0.05),
 흔들림:z.number().min(0).max(2).step(0.1),
 구간이름:z.array(z.string()).length(5),
 시작시각:z.number().min(0).max(24).step(0.1),
 끝시각:z.number().min(0).max(24).step(0.1),
 현재시간:z.boolean(),
 구름양:z.number().min(0).max(1).step(0.05),
 경로색:zColor(),
 지도출처:z.string(),
});
type Props=z.infer<typeof schema>;
type XZ=[number,number];

const STARTS=[205,505,790,3230]; // 구간이 시작되는 곳(출발점에서 몇 미터). 마지막 구간은 도착점에서 끝난다.
const EACH=ARRIVE/5;
const RIVER=ARRIVE+.3; // 이때부터 공원 앞 강가에 서 있는다
const clamp={extrapolateLeft:'clamp',extrapolateRight:'clamp'} as const;
const tint=(i:number)=>{const v=Math.sin(i*127.1+11.7)*43758.5453;return v-Math.floor(v);};
const lerp=(a:number,b:number,k:number)=>a+(b-a)*k;

function walkAt(frame:number,speed:number){
 const t=frame/FPS,part=Math.min(4,Math.floor(t/EACH));
 if(t>=RIVER)return {part:5,d:LENGTH,stride:(t-RIVER)*.5,moving:.5};
 if(part===4){const left=Math.max(0,ARRIVE-t);const slow=left<1?left*left/2:left-.5;return {part,d:LENGTH-speed*slow,stride:speed*(ARRIVE-4*EACH-slow),moving:Math.min(1,left)};}
 const s=t-part*EACH;const go=part===0?(s<1?s*s/2:s-.5):s;
 return {part,d:STARTS[part]+speed*go,stride:speed*go,moving:part===0?Math.min(1,s):1};
}
const spotAt=(d:number):XZ=>{let x=0,zz=0;for(const k of [-1.6,-.8,0,.8,1.6]){const [a,b]=toXZ(pointAt(d+k));x+=a/5;zz+=b/5;}return [x,zz];};
const aimAt=(d:number)=>{const a=toXZ(pointAt(Math.min(LENGTH-9,d-1))),b=toXZ(pointAt(Math.min(LENGTH,d+8)));return Math.atan2(b[0]-a[0],-(b[1]-a[1]));};
const headingAt=(d:number)=>{let x=0,y=0;for(let k=-3;k<=3;k++){const a=aimAt(d+k*.9);x+=Math.cos(a);y+=Math.sin(a);}return Math.atan2(y,x);};

// ── 가까운 길바닥 ──────────────────────────────
type Near={roads:[number,number,number[]][];houses:number[][];green:number[][];water:number[][]};
const distTo=(p:XZ,r:number[])=>{let m=1e9;for(let i=0;i+3<r.length;i+=2){const ax=r[i]/10,az=r[i+1]/10,x=r[i+2]/10-ax,zz=r[i+3]/10-az;const k=Math.max(0,Math.min(1,((p[0]-ax)*x+(p[1]-az)*zz)/(x*x+zz*zz||1)));m=Math.min(m,Math.hypot(p[0]-ax-x*k,p[1]-az-zz*k));}return m;};
const inside=(p:XZ,r:number[])=>{let c=false;const n=r.length/2;for(let i=0,j=n-1;i<n;j=i++){const xi=r[2*i]/10,yi=r[2*i+1]/10,xj=r[2*j]/10,yj=r[2*j+1]/10;if((yi>p[1])!==(yj>p[1])&&p[0]<(xj-xi)*(p[1]-yi)/(yj-yi)+xi)c=!c;}return c;};
const touches=(r:number[],[x,zz]:XZ,m:number)=>{let a=1e9,b=1e9,c=-1e9,d=-1e9;for(let i=0;i<r.length;i+=2){a=Math.min(a,r[i]);c=Math.max(c,r[i]);b=Math.min(b,r[i+1]);d=Math.max(d,r[i+1]);}return a/10<x+m&&c/10>x-m&&b/10<zz+m&&d/10>zz-m;};
const nearBy=(city:City,at:XZ,m:number):Near=>({
 roads:city.roads.filter((r)=>touches(r[2],at,m)) as Near['roads'],
 houses:city.buildings.map((b)=>b[3] as number[]).filter((r)=>touches(r,at,m)),
 green:city.green.map((g)=>g[1] as number[]).filter((r)=>touches(r,at,m)),
 water:city.water.map((g)=>g[0]).filter((r)=>touches(r,at,m)),
});
const SIZE=130,PIXELS=3072;
function tile(size:number,base:string,paint:(g:CanvasRenderingContext2D)=>void){const c=document.createElement('canvas');c.width=c.height=size;const g=c.getContext('2d')!;g.fillStyle=base;g.fillRect(0,0,size,size);paint(g);return c;}
const speck=(g:CanvasRenderingContext2D,n:number,size:number,colors:string[],r:number)=>{for(let i=0;i<n;i++){g.fillStyle=colors[i%colors.length];g.fillRect(tint(i)*size,tint(i+4000)*size,r,r*(1+2*tint(i+900)*(r>1.5?1:0)));}};
function paintNear(near:Near,[cx,cz]:XZ){
 const c=document.createElement('canvas');c.width=c.height=PIXELS;const g=c.getContext('2d')!;const k=PIXELS/SIZE;
 const X=(x:number)=>(x-cx+SIZE/2)*k,Z=(zz:number)=>(zz-cz+SIZE/2)*k;
 const pave=g.createPattern(tile(72,'#BFB8AB',(q)=>{for(let a=0;a<6;a++)for(let b=0;b<3;b++){const v=Math.round(178+20*tint(a*7+b*3));q.fillStyle=`rgb(${v},${v-6},${v-18})`;q.fillRect((b*24+(a%2)*12)%72,a*12,23,11);if(b*24+(a%2)*12+23>72){q.fillRect(0,a*12,11,11);}}}),'repeat')!;
 const road=g.createPattern(tile(256,'#5D6067',(q)=>speck(q,5000,256,['#6A6D74','#53565D','#666970','#4F5259'],1.4)),'repeat')!;
 const lawn=g.createPattern(tile(256,'#7C9C5C',(q)=>speck(q,7000,256,['#8BAB66','#6B8C4E','#7FA05C','#97B373','#648449'],2)),'repeat')!;
 const path=g.createPattern(tile(256,'#C2B296',(q)=>speck(q,5000,256,['#CBBC9F','#B7A689','#C6B598'],1.6)),'repeat')!;
 const trace=(r:number[])=>{g.beginPath();for(let i=0;i<r.length;i+=2){if(i)g.lineTo(X(r[i]/10),Z(r[i+1]/10));else g.moveTo(X(r[i]/10),Z(r[i+1]/10));}};
 g.lineCap='round';g.lineJoin='round';
 g.fillStyle=pave;g.fillRect(0,0,PIXELS,PIXELS);
 for(const r of near.green){trace(r);g.closePath();g.fillStyle=lawn;g.fill();}
 for(const r of near.water){trace(r);g.closePath();g.fillStyle='#3E6F8A';g.fill();}
 const ground=near.roads.filter((r)=>!r[1]);
 const stroke=(rs:Near['roads'],extra:number,style:string|CanvasPattern)=>{for(const [w,,r] of rs){trace(r);g.lineWidth=(w+extra)*k;g.strokeStyle=style;g.stroke();}};
 g.beginPath();POINTS.forEach((p,i)=>{const [x,zz]=toXZ(p);if(i)g.lineTo(X(x),Z(zz));else g.moveTo(X(x),Z(zz));});g.strokeStyle=path;g.lineWidth=3.4*k;g.stroke();
 const narrow=ground.filter((r)=>r[0]<=5),wide=ground.filter((r)=>r[0]>5);
 stroke(wide.filter((r)=>r[0]>=10),8,pave);
 stroke(narrow,-.8,path);
 stroke(wide,.7,'#DAD7CF');stroke(wide,.25,'#8E8F90');stroke(wide,0,road);
 // 차선. 다른 길과 만나는 곳에는 그리지 않는다.
 for(const one of wide){const [w,,r]=one;if(w<10)continue;let along=0;
  for(let i=0;i+3<r.length;i+=2){const ax=r[i]/10,az=r[i+1]/10,dx=r[i+2]/10-ax,dz=r[i+3]/10-az,len=Math.hypot(dx,dz)||1,ux=dx/len,uz=dz/len;
   for(let q=0;q<len;q+=1){const mx=ax+ux*(q+.5),mz=az+uz*(q+.5);if(Math.abs(mx-cx)>SIZE/2+2||Math.abs(mz-cz)>SIZE/2+2)continue;
    if(wide.some((o)=>o!==one&&distTo([mx,mz],o[2])<o[0]/2+1))continue;
    const bar=(off:number,color:string)=>{g.strokeStyle=color;g.lineWidth=.14*k;g.lineCap='butt';g.beginPath();g.moveTo(X(ax+ux*q-uz*off),Z(az+uz*q+ux*off));g.lineTo(X(ax+ux*Math.min(len,q+1.02)-uz*off),Z(az+uz*Math.min(len,q+1.02)+ux*off));g.stroke();};
    bar(-.16,'#E2B93B');bar(.16,'#E2B93B');
    const lanes=Math.floor((w/2-.6)/3.1);for(let l=1;l<lanes;l++)if((along+q)%8<3){bar(l*3.1,'#E8E8E4');bar(-l*3.1,'#E8E8E4');}
   }along+=len;}}
 const map=new THREE.CanvasTexture(c);map.colorSpace=THREE.SRGBColorSpace;map.anisotropy=16;
 const m=new THREE.Mesh(new THREE.PlaneGeometry(SIZE,SIZE),new THREE.MeshStandardMaterial({map,roughness:.95,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2}));
 m.rotation.x=-Math.PI/2;m.position.set(cx,.05,cz);m.receiveShadow=true;return m;
}

// ── 나무·가로등·차·사람 ─────────────────────────
function treeParts(){
 const c=document.createElement('canvas');c.width=c.height=256;const g=c.getContext('2d')!;
 for(let i=0;i<150;i++){const a=tint(i)*6.283,r=104*Math.sqrt(tint(i+200));g.save();g.translate(128+Math.cos(a)*r,128+Math.sin(a)*r);g.rotate(tint(i+400)*6.283);g.fillStyle=['#5E8A3C','#6F9C48','#4E7833','#80AB56','#44692D'][i%5];g.beginPath();g.ellipse(0,0,15,7,0,0,6.3);g.fill();g.restore();}
 const map=new THREE.CanvasTexture(c);map.colorSpace=THREE.SRGBColorSpace;map.anisotropy=4;
 const quads:THREE.BufferGeometry[]=[];
 for(let i=0;i<110;i++){const u=tint(i+10)*2-1,a=tint(i+300)*6.283,r=.55+.45*Math.sqrt(tint(i+600)),s=Math.sqrt(1-u*u);const n=new THREE.Vector3(Math.cos(a)*s,u,Math.sin(a)*s);
  const q=new THREE.PlaneGeometry(1.25,1.25);q.rotateX(tint(i+70)*6.283);q.rotateY(tint(i+90)*6.283);q.translate(n.x*r*1.75,5+n.y*r*2,n.z*r*1.75);
  const nor=q.getAttribute('normal') as THREE.BufferAttribute;for(let v=0;v<4;v++)nor.setXYZ(v,n.x,n.y*.8+.35,n.z);quads.push(q);}
 const trunk=new THREE.CylinderGeometry(.09,.15,4.4,8);trunk.translate(0,2.2,0);
 return {leaves:mergeGeometries(quads),trunk,leafMat:new THREE.MeshStandardMaterial({map,alphaTest:.45,side:THREE.DoubleSide,roughness:.9}),trunkMat:new THREE.MeshStandardMaterial({color:'#6E5A48',roughness:1})};
}
function plant(at:XZ[],parts:ReturnType<typeof treeParts>){
 const group=new THREE.Group();const a=new THREE.InstancedMesh(parts.leaves,parts.leafMat,at.length),b=new THREE.InstancedMesh(parts.trunk,parts.trunkMat,at.length);
 const o=new THREE.Object3D(),color=new THREE.Color();
 at.forEach(([x,zz],i)=>{const s=.85+.5*tint(i+Math.round(x));o.position.set(x,0,zz);o.rotation.y=tint(i+5)*6.283;o.scale.set(s,s*(.95+.2*tint(i+8)),s);o.updateMatrix();a.setMatrixAt(i,o.matrix);b.setMatrixAt(i,o.matrix);a.setColorAt(i,color.setHSL(.24+.05*tint(i+2),.25,.72+.2*tint(i+31)));});
 for(const m of [a,b]){m.castShadow=m.receiveShadow=true;m.frustumCulled=false;group.add(m);}
 return group;
}
function lampGeometry(){const pole=new THREE.CylinderGeometry(.06,.1,8,8);pole.translate(0,4,0);const arm=new THREE.CylinderGeometry(.045,.045,2.2,6);arm.rotateZ(Math.PI/2);arm.translate(1,8,0);const head=new THREE.BoxGeometry(.8,.12,.3);head.translate(2,7.95,0);const base=new THREE.CylinderGeometry(.17,.2,.7,8);base.translate(0,.35,0);return mergeGeometries([pole,arm,head,base]);}

const profile=(pts:XZ[],width:number,bevel=0)=>{const s=new THREE.Shape(pts.map(([x,y])=>new THREE.Vector2(x,y)));const g=new THREE.ExtrudeGeometry(s,{depth:width-2*bevel,bevelEnabled:bevel>0,bevelSize:bevel,bevelThickness:bevel,bevelSegments:2});g.translate(0,0,-width/2+bevel);return g;};
function carParts(){
 const body=profile([[-2.15,.34],[-2.2,.85],[-1.5,.97],[-.9,1.4],[.7,1.42],[1.4,.98],[2.1,.8],[2.18,.36]],1.82,.06);
 const glass=mergeGeometries([profile([[-1.3,1.0],[-.86,1.36],[.64,1.38],[1.15,1.0]],1.85),profile([[-1.56,1.0],[-.98,1.42],[.76,1.44],[1.46,1.01]],1.5)]);
 const wheels=mergeGeometries([[-1.35,-.82],[-1.35,.82],[1.35,-.82],[1.35,.82]].map(([x,q])=>{const w=new THREE.CylinderGeometry(.34,.34,.24,18);w.rotateX(Math.PI/2);w.translate(x,.34,q);return w;}));
 const lights=(x:number)=>mergeGeometries([-.62,.62].map((q)=>{const b=new THREE.BoxGeometry(.08,.14,.36);b.translate(x,.74,q);return b;}));
 return [[body,new THREE.MeshStandardMaterial({roughness:.32,metalness:.25})],[glass,new THREE.MeshStandardMaterial({color:'#1D2730',roughness:.12,metalness:.5})],[wheels,new THREE.MeshStandardMaterial({color:'#1B1C1E',roughness:.8})],[lights(2.2),new THREE.MeshStandardMaterial({color:'#FFFFFF',emissive:'#FFF4D8',emissiveIntensity:.9})],[lights(-2.22),new THREE.MeshStandardMaterial({color:'#B3121A',emissive:'#D01820',emissiveIntensity:.6})]] as [THREE.BufferGeometry,THREE.MeshStandardMaterial][];
}
function makePerson(seed:number,ghost=false){
 const pick=(list:string[],k:number)=>list[Math.floor(tint(seed*13+k)*list.length)];
 const mat=(color:string)=>ghost?new THREE.MeshBasicMaterial({colorWrite:false,depthWrite:false}):new THREE.MeshStandardMaterial({color,roughness:.9});
 const top=mat(pick(['#2F4B6E','#8C3B3B','#E3DCCB','#55695A','#3B3B42','#B98B4E','#7C8FA6'],1)),legs=mat(pick(['#2B3040','#4A4A4E','#6B5B48','#3A4C66'],2)),skin=mat('#D9A988'),hair=mat(pick(['#1E1816','#2C211C','#3B2A20'],3)),shoe=mat(pick(['#F0EEEA','#26262A'],4));
 const root=new THREE.Group();const add=(p:THREE.Object3D,g:THREE.BufferGeometry,m:THREE.Material,x:number,y:number,q=0)=>{const o=new THREE.Mesh(g,m);o.position.set(x,y,q);o.castShadow=true;o.receiveShadow=!ghost;p.add(o);return o;};
 const torso=add(root,new THREE.CapsuleGeometry(.17,.36,6,14),top,0,1.18);torso.scale.set(1.12,1,.72);
 add(root,new THREE.CylinderGeometry(.05,.06,.12,10),skin,0,1.49);
 add(root,new THREE.SphereGeometry(.112,18,14),skin,0,1.62).scale.set(.92,1.14,1);
 add(root,new THREE.SphereGeometry(.122,18,14,0,6.3,0,1.75),hair,0,1.65,-.022).scale.set(.98,1.1,1.02);
 const cap=root.children[root.children.length-1];cap.rotation.x=-.5;
 for(const e of [-.04,.04]){add(root,new THREE.SphereGeometry(.0125,8,8),mat('#2A2220'),e,1.632,.105);add(root,new THREE.BoxGeometry(.034,.007,.01),hair,e,1.662,.103);}
 add(root,new THREE.SphereGeometry(.015,8,8),skin,0,1.602,.112);add(root,new THREE.BoxGeometry(.04,.008,.01),mat('#A9605A'),0,1.562,.1);
 const limb=(x:number,y:number,leg:boolean)=>{const hip=new THREE.Group();hip.position.set(x,y,0);root.add(hip);
  add(hip,new THREE.CapsuleGeometry(leg?.078:.05,leg?.3:.2,4,10),leg?legs:top,0,leg?-.2:-.14);
  const knee=new THREE.Group();knee.position.y=leg?-.42:-.29;hip.add(knee);add(knee,new THREE.CapsuleGeometry(leg?.062:.043,leg?.3:.2,4,10),leg?legs:top,0,leg?-.18:-.12);
  if(leg)add(knee,new THREE.BoxGeometry(.1,.08,.26),shoe,0,-.4,.05);else add(knee,new THREE.SphereGeometry(.045,8,8),skin,0,-.28);return {hip,knee};};
 const l=limb(-.095,.92,true),r=limb(.095,.92,true),al=limb(-.235,1.4,false),ar=limb(.235,1.4,false);
 const pose=(phase:number,much:number)=>{const s=Math.sin(phase)*much;l.hip.rotation.x=-s*.5;r.hip.rotation.x=s*.5;l.knee.rotation.x=Math.max(0,-Math.cos(phase))*-.0+Math.max(0,Math.cos(phase))*.75*much;r.knee.rotation.x=Math.max(0,-Math.cos(phase))*.75*much;al.hip.rotation.x=s*.42;ar.hip.rotation.x=-s*.42;al.knee.rotation.x=ar.knee.rotation.x=-.3;root.position.y=.05+.02*Math.abs(Math.cos(phase))*much;};
 return {root,pose};
}

function makeWater(city:City){
 const shapes=city.water.map((rings)=>{const ring=(r:number[])=>{const p:THREE.Vector2[]=[];for(let i=0;i<r.length;i+=2)p.push(new THREE.Vector2(r[i]/10,-r[i+1]/10));return p;};const s=new THREE.Shape(ring(rings[0]));rings.slice(1).forEach((h)=>s.holes.push(new THREE.Path(ring(h))));return s;});
 const g=new THREE.ShapeGeometry(shapes,1);g.rotateX(-Math.PI/2);
 const m=new THREE.Mesh(g,new THREE.ShaderMaterial({side:THREE.DoubleSide,toneMapped:false,polygonOffset:true,polygonOffsetFactor:-4,polygonOffsetUnits:-4,uniforms:{low:{value:new THREE.Color()},top:{value:new THREE.Color()},beam:{value:new THREE.Color()},sun:{value:new THREE.Vector3()},time:{value:0}},
  vertexShader:'varying vec3 at;void main(){vec4 w=modelMatrix*vec4(position,1.);at=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}',
  fragmentShader:`varying vec3 at;uniform vec3 low,top,beam,sun;uniform float time;${NOISE}
   void main(){vec3 v=normalize(at-cameraPosition);float far=length(at-cameraPosition);vec2 p=at.xz*.35;float e=.12;float t=time*.5;
    float a=n2(p+t)+.5*n2(p*2.7-t*1.4),b=n2(p+vec2(e,0.)+t)+.5*n2((p+vec2(e,0.))*2.7-t*1.4),c=n2(p+vec2(0.,e)+t)+.5*n2((p+vec2(0.,e))*2.7-t*1.4);
    vec3 n=normalize(vec3((a-b)*1.1,1.4+far*.012,(a-c)*1.1));vec3 r=reflect(v,n);float f=.08+.92*pow(1.-max(dot(-v,n),0.),4.);
    vec3 sky=mix(low,top,pow(max(r.y,0.),.5));vec3 col=mix(top*.32+vec3(.02,.06,.06),sky,clamp(f,0.,.9));
    col+=beam*pow(max(dot(r,normalize(sun+vec3(0.,.02,0.))),0.),180.)*1.4;col=mix(col,low,smoothstep(500.,3500.,far)*.7);gl_FragColor=vec4(col,1.);
    #include <colorspace_fragment>
   }`}));
 m.position.y=.07;m.frustumCulled=false;return m;
}
// 한강을 건너는 다리만 물 위로 띄운다.
function makeBridges(city:City){
 const parts:THREE.BufferGeometry[]=[];
 for(const [w,b,r] of city.roads){if(!b||w<18)continue;let since=30;
  for(let i=0;i+3<r.length;i+=2){const ax=r[i]/10,az=r[i+1]/10,dx=r[i+2]/10-ax,dz=r[i+3]/10-az,len=Math.hypot(dx,dz);if(len<.5)continue;
   const n=Math.max(1,Math.round(len/20));for(let q=0;q<n;q++){const x=ax+dx*(q+.5)/n,zz=az+dz*(q+.5)/n;if(!city.water.some((g)=>inside([x,zz],g[0])))continue;
    const turn=-Math.atan2(dz,dx);const put=(g:THREE.BufferGeometry,y:number)=>{g.rotateY(turn);g.translate(x,y,zz);parts.push(g);};
    put(new THREE.BoxGeometry(len/n+.3,1.6,w),13);put(new THREE.BoxGeometry(len/n+.3,2.6,w*.55),11.2);
    since+=len/n;if(since>=45){since=0;put(new THREE.BoxGeometry(2.6,11,w*.5),5);}}}}
 return parts.length?new THREE.Mesh(mergeGeometries(parts),new THREE.MeshStandardMaterial({color:'#C9C8C2',roughness:.9})):new THREE.Object3D();
}

// 1층은 유리 가게와 간판으로 바꾼다.
function streetMaterial(night:{value:number}){
 const m=buildingMaterial(night);const before=m.onBeforeCompile;const old='diffuseColor.rgb*=mix(.72,1.,smoothstep(0.,9.,vWall.y));';
 m.onBeforeCompile=(shader,renderer)=>{before.call(m,shader,renderer);
  if(!shader.fragmentShader.includes(old))throw new Error('건물 그림 규칙이 바뀌었어요');
  shader.fragmentShader=shader.fragmentShader.replace(old,`
   float grain=fract(sin(dot(floor(vWall.xy*vec2(14.,28.)),vec2(12.9,78.2)))*43758.5);
   diffuseColor.rgb*=1.-.07*grain*(1.-smoothstep(.2,.9,w.x*14.));
   if(vWall.y<4.3&&!flat_&&kind>.5){
    float shop=floor(vWall.x/5.6);float u=fract(vWall.x/5.6);float id=fract(sin(shop*91.7+mod(vWall.z,1000.)*3.1)*43758.5);
    vec3 sign=.5+.42*cos(6.283*(id+vec3(0.,.35,.62)));sign=mix(sign,vec3(.93,.92,.88),step(.55,fract(id*7.3)));
    if(vWall.y>3.25){diffuseColor.rgb=u<.03||u>.97?vec3(.25):sign*.8;glassAmount=0.;litAmount=.12;
     float word=step(.2,u)*step(u,.2+.5*fract(id*3.7)+.1)*step(3.55,vWall.y)*step(vWall.y,3.98)*step(.28,fract(vWall.x*2.1));diffuseColor.rgb=mix(diffuseColor.rgb,dot(sign,vec3(.33))>.6?vec3(.16):vec3(.95),word);}
    else if(vWall.y>.35&&u>.05&&u<.95){float bar=step(.965,fract(u*3.))+step(2.55,vWall.y)*step(vWall.y,2.63);vec3 room=mix(vec3(.2,.22,.24),vec3(.62,.5,.36),smoothstep(3.2,.6,vWall.y)*.5*fract(id*5.1));diffuseColor.rgb=mix(room,vec3(.34),clamp(bar,0.,1.));litAmount=.5*(1.-bar);}
    else diffuseColor.rgb*=.62;
   }else diffuseColor.rgb*=mix(.78,1.,smoothstep(0.,6.,vWall.y));`);};
 return m;
}

function makeWorld(city:City,width:number,height:number,canvas:HTMLCanvasElement){
 const renderer=new THREE.WebGLRenderer({canvas,antialias:true,preserveDrawingBuffer:true});
 renderer.setPixelRatio(1);renderer.setSize(width,height,false);renderer.toneMapping=THREE.ACESFilmicToneMapping;
 renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFShadowMap;
 const scene=new THREE.Scene();const fog=new THREE.Fog('#ffffff',90,2600);scene.fog=fog;
 const camera=new THREE.PerspectiveCamera(56,width/height,.15,24000);camera.rotation.order='YXZ';
 const night={value:0};
 const city3d=new THREE.Mesh(buildCity(city),streetMaterial(night));city3d.castShadow=city3d.receiveShadow=true;city3d.frustumCulled=false;
 const ground=new THREE.Mesh(new THREE.PlaneGeometry(9800,8400),new THREE.MeshStandardMaterial({map:paintGround(city),roughness:.95}));ground.rotation.x=-Math.PI/2;ground.receiveShadow=true;
 const far=new THREE.Mesh(new THREE.CircleGeometry(22000,48),new THREE.MeshStandardMaterial({color:'#B9BDB2',roughness:1}));far.rotation.x=-Math.PI/2;far.position.y=-6;
 const sun=new THREE.DirectionalLight('#fff',3);sun.castShadow=true;sun.shadow.mapSize.set(4096,4096);sun.shadow.bias=-.0004;sun.shadow.normalBias=.06;
 const box=sun.shadow.camera;box.left=box.bottom=-75;box.right=box.top=75;box.near=1;box.far=900;
 const air=new THREE.HemisphereLight('#fff','#8A8578',1);
 const sky=makeSky(),water=makeWater(city);
 scene.add(city3d,ground,far,sun,sun.target,air,sky,water,makeBridges(city));
 const tree=treeParts(),lamp=lampGeometry(),lampMat=new THREE.MeshStandardMaterial({color:'#5C646B',roughness:.5,metalness:.4}),cars=carParts();
 const o=new THREE.Object3D();

 // 도착점에서 가장 가까운 강가
 const last=spotAt(LENGTH);let river:XZ=last,best=1e9;
 for(const [r] of city.water){if(r.length<60)continue;for(let i=0,j=r.length-2;i<r.length;j=i,i+=2){const ax=r[j]/10,az=r[j+1]/10,x=r[i]/10-ax,zz=r[i+1]/10-az;const k=Math.max(0,Math.min(1,((last[0]-ax)*x+(last[1]-az)*zz)/(x*x+zz*zz||1)));const q=Math.hypot(last[0]-ax-x*k,last[1]-az-zz*k);if(q<best){best=q;river=[ax+x*k,az+zz*k];}}}
 const toRiver=Math.atan2(river[0]-last[0],-(river[1]-last[1]));
 const bank:XZ=[river[0]-Math.sin(toRiver)*6,river[1]+Math.cos(toRiver)*6];

 const parts=[...STARTS,LENGTH-12,LENGTH-12].map((d0,part)=>{
  const group=new THREE.Group();const from=spotAt(d0+4),h=headingAt(d0+6);const middle:XZ=part===5?bank:[from[0]+Math.sin(h)*42,from[1]-Math.cos(h)*42];
  const near=nearBy(city,middle,95);
  const walk:number[]=[];for(let d=d0-30;d<=Math.min(LENGTH,d0+130);d+=3){const [x,zz]=toXZ(pointAt(d));walk.push(x*10,zz*10);}
  // 자료의 찻길 폭이 실제보다 넓어 인도를 덮으면, 걷는 곳이 인도로 남게 폭을 줄인다.
  near.roads=near.roads.map(([w,b,r])=>{if(w<13)return [w,b,r];let gap=1e9;for(let d=d0;d<=Math.min(LENGTH,d0+60);d+=2){const [x,zz]=toXZ(pointAt(d));gap=Math.min(gap,distTo([x,zz],r));}return [gap>5&&gap<w/2+2.4?Math.max(6,2*(gap-2.4)):w,b,r];});
  group.add(paintNear(near,middle));
  const ground=near.roads.filter((r)=>!r[1]);
  const free=(p:XZ,path:number)=>distTo(p,walk)>path&&!near.houses.some((r)=>inside(p,r)||distTo(p,r)<1.4)&&!near.water.some((r)=>inside(p,r));
  const offRoad=(p:XZ,m:number)=>!ground.some((r)=>distTo(p,r[2])<r[0]/2+m);
  const trees:XZ[]=[],lamps:[number,number,number][]=[];
  for(const [w,,r] of ground){if(w<10)continue;let next=3;let along=0;
   for(let i=0;i+3<r.length;i+=2){const ax=r[i]/10,az=r[i+1]/10,dx=r[i+2]/10-ax,dz=r[i+3]/10-az,len=Math.hypot(dx,dz);
    for(;next<along+len;next+=8){const q=(next-along)/len;for(const side of [-1,1]){const off=side*(w/2+1);const p:XZ=[ax+dx*q-dz/len*off,az+dz*q+dx/len*off];
     if(Math.hypot(p[0]-middle[0],p[1]-middle[1])>90||!offRoad(p,.7)||!free(p,1.1)||trees.some((t)=>Math.hypot(t[0]-p[0],t[1]-p[1])<5))continue;
     if(Math.round(next/8)%4===2)lamps.push([p[0],p[1],Math.atan2(-dx/len*side*-1,-dz/len*side*-1)]);else trees.push(p);}}
    along+=len;}}
  for(let i=0;i<900&&trees.length<260;i++){const p:XZ=[middle[0]+(tint(i+part*1000)-.5)*170,middle[1]+(tint(i+part*1000+500)-.5)*170];
   if(near.green.some((r)=>inside(p,r))&&offRoad(p,1.2)&&free(p,part===4?3.4:2.6)&&!(part===5&&Math.hypot(p[0]-bank[0],p[1]-bank[1])<16)&&trees.every((t)=>Math.hypot(t[0]-p[0],t[1]-p[1])>(part>=4?11:6)))trees.push(p);}
  if(trees.length)group.add(plant(trees,tree));
  if(lamps.length){const m=new THREE.InstancedMesh(lamp,lampMat,lamps.length);lamps.forEach(([x,zz,a],i)=>{o.position.set(x,0,zz);o.rotation.set(0,a+Math.PI/2,0);o.scale.setScalar(1);o.updateMatrix();m.setMatrixAt(i,o.matrix);});m.castShadow=true;m.frustumCulled=false;group.add(m);}
  // 가장 가까운 큰길에 차가 다닌다.
  const big=ground.filter((r)=>r[0]>=13).map((r)=>({w:r[0],line:r[2],gap:distTo(from,r[2]),long:r[2].reduce((s,_,i)=>i%2||i+3>=r[2].length?s:s+Math.hypot(r[2][i+2]-r[2][i],r[2][i+3]-r[2][i+1])/10,0)})).filter((r)=>r.long>45).sort((a,b)=>a.gap-b.gap)[0];
  const count=big?16:0;const carMeshes=cars.map(([g,m])=>{const q=new THREE.InstancedMesh(g,m,Math.max(1,count));q.castShadow=true;q.receiveShadow=true;q.frustumCulled=false;q.visible=count>0;group.add(q);return q;});
  const paint=new THREE.Color();for(let i=0;i<count;i++)carMeshes[0].setColorAt(i,paint.set(['#F2F2F0','#2A2C30','#A9AEB4','#F2F2F0','#34506E','#8A1F24','#E9E6DE','#55595E'][Math.floor(tint(i+part*31)*8)]));
  const onLine=(r:number[],s:number)=>{let left=s;for(let i=0;i+3<r.length;i+=2){const dx=(r[i+2]-r[i])/10,dz=(r[i+3]-r[i+1])/10,len=Math.hypot(dx,dz);if(left<=len||i+5>=r.length)return {x:r[i]/10+dx*Math.min(1,left/len),z:r[i+1]/10+dz*Math.min(1,left/len),ux:dx/len,uz:dz/len};left-=len;}return {x:0,z:0,ux:1,uz:0};};
  const drive=(t:number)=>{if(!big)return;const lanes=Math.max(1,Math.floor((big.w/2-.6)/3.1));
   for(let i=0;i<count;i++){const way=i%2?1:-1,lane=Math.floor(i/2)%lanes;const go=((tint(i+part*50)*.4+Math.floor(i/2)/(count/2))*big.long+t*(6.5+lane*1.6))%big.long;const s=way>0?go:big.long-go;const p=onLine(big.line,s);const off=way*(1.6+lane*3.1);
    o.position.set(p.x-p.uz*off,.05,p.z+p.ux*off);o.rotation.set(0,-Math.atan2(p.uz*way,p.ux*way),0);const fade=Math.min(1,go/4,(big.long-go)/4);o.scale.setScalar(Math.max(.001,fade));o.updateMatrix();carMeshes.forEach((m)=>m.setMatrixAt(i,o.matrix));}
   carMeshes.forEach((m)=>{m.instanceMatrix.needsUpdate=true;});};
  // 함께 걷거나 마주 오는 사람들
  const crowd=new Array(part===5?0:part===2?4:7).fill(0).map((_,i)=>{const one=makePerson(part*20+i+1);group.add(one.root);return {...one,toward:i%2===0,start:9+i*6.5+3*tint(i+part*9),off:1.65+.7*tint(i+part*17),pace:1.15+.3*tint(i+40)};});
  const stroll=(t:number)=>crowd.forEach((c,i)=>{const d=d0+c.start+(c.toward?-1:1)*c.pace*t;const a=toXZ(pointAt(Math.min(LENGTH-1,d))),b=toXZ(pointAt(Math.min(LENGTH,d+1)));const l=Math.hypot(b[0]-a[0],b[1]-a[1])||1,ux=(b[0]-a[0])/l,uz=(b[1]-a[1])/l;
   const place=(side:number):XZ=>[a[0]-uz*c.off*side,a[1]+ux*c.off*side];const room=(p:XZ)=>Math.min(...ground.filter((r)=>r[0]>5).map((r)=>distTo(p,r[2])-r[0]/2),30);
   const side=room(place(1))>=room(place(-1))?1:-1;const p=place(side);const way=c.toward?-1:1;
   c.root.visible=d>d0-3&&d<LENGTH-1&&!near.houses.some((r)=>inside(p,r));c.root.position.set(p[0],0,p[1]);c.root.rotation.y=Math.atan2(ux*way,uz*way);c.pose(t*c.pace*4.4+i*1.7,1);});
  group.visible=false;scene.add(group);
  return {group,drive,stroll};
 });

 const me=makePerson(99,true);scene.add(me.root);
 // 바닥에 뜨는 길 안내 화살표
 const arrow=new THREE.Shape([[-.42,-.25],[0,.2],[.42,-.25],[.42,.05],[0,.5],[-.42,.05]].map(([x,y])=>new THREE.Vector2(x,y)));
 const arrowGeo=new THREE.ShapeGeometry(arrow);arrowGeo.rotateX(-Math.PI/2);
 const arrows=new Array(16).fill(0).map(()=>{const g=new THREE.Group();[1.28,1].forEach((s,i)=>{const m=new THREE.Mesh(arrowGeo,new THREE.MeshBasicMaterial({color:'#fff',transparent:true,depthWrite:false,toneMapped:false,fog:false,side:THREE.DoubleSide}));m.scale.setScalar(s);m.position.set(0,.1+i*.012,i?0:.035);m.renderOrder=5+i;g.add(m);});scene.add(g);return g;});
 const draw=(frame:number,p:Props)=>{
  const t=frame/FPS,w=walkAt(frame,p.걷는속도),atRiver=w.part===5,[x,zz]=atRiver?[bank[0]+Math.sin(toRiver)*w.stride,bank[1]-Math.cos(toRiver)*w.stride]:spotAt(w.d);const phase=w.stride/.74*Math.PI;const sway=p.흔들림*w.moving;
  const yaw=atRiver?toRiver+interpolate(t,[RIVER,30],[.1,.75],{...clamp,easing:Easing.inOut(Easing.quad)}):headingAt(w.d)+Math.sin(t*.9+w.part*2)*.07;
  const side=Math.sin(phase)*.022*sway;
  camera.position.set(x+Math.cos(yaw)*side,p.눈높이+.05+Math.abs(Math.sin(phase))*.045*sway,zz+Math.sin(yaw)*side);
  camera.rotation.set(-.02+Math.sin(phase*2)*.0035*sway,-yaw,Math.sin(phase)*.004*sway);camera.updateMatrixWorld();
  const l=lightAt(p.시작시각+(p.끝시각-p.시작시각)*frame/(TOTAL-1));
  sky.position.copy(camera.position);const u=(sky.material as THREE.ShaderMaterial).uniforms;u.top.value=l.top;u.low.value=l.low;u.glow.value=l.glow;u.sun.value=l.sun;u.time.value=t;u.cover.value=p.구름양;
  const v=(water.material as THREE.ShaderMaterial).uniforms;v.low.value=l.low;v.top.value=l.top;v.beam.value=l.beamColor;v.sun.value=l.sun;v.time.value=t;
  fog.color.copy(l.low);night.value=l.night;sun.color=l.beamColor;sun.intensity=.35+3.9*l.day;air.color=l.top.clone().lerp(new THREE.Color('#ffffff'),.55);air.intensity=1.3+1.5*l.day;renderer.toneMappingExposure=1;
  sun.target.position.set(x+Math.sin(yaw)*45,0,zz-Math.cos(yaw)*45);sun.position.copy(sun.target.position).addScaledVector(l.beam,450);
  parts.forEach((q,i)=>{q.group.visible=i===w.part;});const local=atRiver?t-RIVER:t-w.part*EACH;parts[w.part].drive(local);parts[w.part].stroll(local);
  me.root.position.set(x,0,zz);me.root.rotation.y=Math.PI-yaw;me.pose(phase,w.moving);
  arrows.forEach((g,i)=>{const d=Math.ceil((w.d+1.6)/2.6)*2.6+i*2.6;g.visible=!atRiver&&d<LENGTH-.5;if(!g.visible)return;const [ax,az]=spotAt(d);g.position.set(ax,0,az);g.rotation.y=-headingAt(d);
   const away=d-w.d;const pulse=.62+.38*Math.max(0,Math.sin(t*5-i*.55));g.children.forEach((c,k)=>{const m=(c as THREE.Mesh).material as THREE.MeshBasicMaterial;if(k)m.color.set(p.경로색);m.opacity=pulse*interpolate(away,[1.6,3,30,42],[0,1,.9,0],clamp);});});
  renderer.render(scene,camera);
  return w;
 };
 const dispose=()=>{scene.traverse((q)=>{const m=q as THREE.Mesh;m.geometry?.dispose?.();const a=m.material as THREE.MeshStandardMaterial|undefined;a?.map?.dispose?.();a?.dispose?.();});sun.dispose();renderer.dispose();};
 return {draw,dispose};
}

// 오른쪽 위 작은 지도: 지금 전체 길의 어디쯤인지 보여준다.
function MiniMap({d,name,color}:{d:number;name:string;color:string}){
 const beat=useCurrentFrame()%30/30;
 const all=POINTS.map(toXZ);const xs=all.map((p)=>p[0]),zs=all.map((p)=>p[1]);const x0=Math.min(...xs),z0=Math.min(...zs),k=250/Math.max(Math.max(...xs)-x0,Math.max(...zs)-z0);
 const at=(p:readonly [number,number])=>[(p[0]-x0)*k+(290-(Math.max(...xs)-x0)*k)/2,(p[1]-z0)*k+18] as const;const line=(ps:(readonly [number,number])[])=>ps.map((p)=>at(p).join(',')).join(' ');
 const here=toXZ(pointAt(d)),[hx,hy]=at(here),[sx,sy]=at(all[0]),[ex,ey]=at(all[all.length-1]);const h=(Math.max(...zs)-z0)*k+36;
 return <div style={{position:'absolute',right:56,top:56,width:290,background:'rgba(13,27,48,.9)',borderRadius:28,overflow:'hidden',boxShadow:'0 14px 40px rgba(14,26,43,.35)'}}>
  <svg width={290} height={h} viewBox={`0 0 290 ${h}`} style={{display:'block'}}><polyline points={line(all)} fill="none" stroke={color} strokeWidth="7" strokeLinejoin="round" strokeLinecap="round"/><polyline points={line([...all.filter((_,i)=>CUM[i]<d),here])} fill="none" stroke="#9AA8BE" strokeWidth="7" strokeLinejoin="round" strokeLinecap="round"/><circle cx={sx} cy={sy} r="7" fill="#0D1B30" stroke="white" strokeWidth="4"/><circle cx={ex} cy={ey} r="8" fill="#0E8F6E" stroke="white" strokeWidth="3"/><circle cx={hx} cy={hy} r={13+13*beat} fill="#FF2D2D" opacity={.55*(1-beat)}/><circle cx={hx} cy={hy} r="13" fill="#FF2D2D" stroke="white" strokeWidth="4"/></svg>
  <div style={{padding:'4px 14px 16px',textAlign:'center',fontSize:32,fontWeight:900,letterSpacing:-1,whiteSpace:'nowrap'}}><div style={{display:'flex',alignItems:'center',justifyContent:'center',gap:10,fontSize:24,fontWeight:700,letterSpacing:0,color:'#FFD9D9'}}><span style={{width:16,height:16,borderRadius:8,background:'#FF2D2D',border:'2px solid white'}}/>현재 위치</div>{name}</div>
 </div>;
}

function WalkScreen(props:Props&{clockStart?:number}){
 const frame=useCurrentFrame();
 const {width,height}=useVideoConfig();
 const canvas=React.useRef<HTMLCanvasElement>(null);
 const {delayRender,continueRender,cancelRender}=useDelayRender();
 const [hold]=React.useState(()=>delayRender('걷는 거리 만들기',{timeoutInMilliseconds:90000}));
 const [world,setWorld]=React.useState<ReturnType<typeof makeWorld>|null>(null);
 React.useEffect(()=>{
  let made:ReturnType<typeof makeWorld>|null=null,off=false;
  Promise.all(['seoul-3d.json','seoul-buildings.json'].map((name)=>fetch(staticFile(name)).then((r)=>r.json()))).then(([base,buildings])=>{if(off||!canvas.current)return;made=makeWorld({...base,buildings},width,height,canvas.current);setWorld(made);}).catch((e)=>cancelRender(e));
  return ()=>{off=true;made?.dispose();};
 // eslint-disable-next-line react-hooks/exhaustive-deps
 },[width,height]);
 React.useLayoutEffect(()=>{if(!world)return;try{world.draw(frame,props);continueRender(hold);}catch(e){cancelRender(e);}},[world,frame,props,continueRender,cancelRender,hold]);
 const w=walkAt(frame,props.걷는속도);
 const cut=Math.min(...[EACH,2*EACH,3*EACH,4*EACH,RIVER].map((s)=>Math.abs(frame-s*FPS)));
 return <AbsoluteFill style={{background:'#CFE4F5',fontFamily:FONT,color:'white'}}>
  <canvas ref={canvas} style={{position:'absolute',width,height}}/>
  <AbsoluteFill style={{background:'#F6EFE0',opacity:lerp(1,0,Math.min(1,cut/8))}}/>
  <MiniMap d={w.d} name={props.구간이름[Math.min(4,w.part)]} color={props.경로색}/>
  <NaviPanels props={props} d={w.d}/>
  {props.현재시간?<DigitalClock startedAt={props.clockStart}/>:null}
 </AbsoluteFill>;
}

export function MapWalk3D(){
 return <Composition
  id="MapThree3D"
  component={WalkScreen}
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
   걷는속도:2.2,
   눈높이:1.65,
   흔들림:1,
   구간이름:['강남역 근처','골목 모퉁이','나무 많은 길','한강 가는 큰길','한강공원'],
   시작시각:15,
   끝시각:17.4,
   구름양:0.45,
   경로색:'#2F6BFF',
   지도출처:'© OpenFreeMap © OpenMapTiles · Data © OpenStreetMap contributors · 건물: 국토교통부 GIS건물통합정보',
  }}
 />;
}
