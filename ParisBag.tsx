import React from 'react';
import {AbsoluteFill,Composition,Easing,interpolate,random,spring,staticFile,useCurrentFrame,useDelayRender,useVideoConfig} from 'remotion';
import {zColor} from '@remotion/zod-types';
import * as THREE from 'three';
import {RoomEnvironment} from 'three/examples/jsm/environments/RoomEnvironment.js';
import {RoundedBoxGeometry} from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import {z} from 'zod';

// 카유보트의 그림 속 거리를 지나 가방으로 다가가는 연습용 광고. 가방은 직접 만든 모형이고 실제 제품이 아니다.
const schema=z.object({
 브랜드:z.string(),
 제품이름:z.string(),
 첫글:z.string(),
 둘째글:z.string(),
 가방글:z.array(z.string()).length(3),
 마무리글:z.string(),
 안내글:z.string(),
 가방색:zColor(),
 장식색:zColor(),
 비:z.number().min(0).max(1).step(0.1),
});
type Props=z.infer<typeof schema>;
type P=[number,number];
const FPS=30,TOTAL=720;
const SERIF='Georgia,"Times New Roman","Noto Serif KR","Batang",serif',FONT='"Noto Sans KR","Malgun Gothic","Apple SD Gothic Neo",sans-serif';
const clamp={extrapolateLeft:'clamp',extrapolateRight:'clamp'} as const;
const soft={...clamp,easing:Easing.inOut(Easing.cubic)};

// 그림 좌표: 가로 0~1000, 세로 0~757. 가까운 것일수록 앞으로 내밀어 입체로 만든다.
const TALL=757.4,DEEP=.45;
const COUPLE:P[][]=[
 [[466,268],[500,225],[540,195],[600,177],[668,170],[672,155],[678,155],[680,170],[735,185],[790,225],[830,270],[859,316],[845,312],[800,290],[760,276],[695,290],[660,285],[625,262],[580,258],[555,262],[530,281],[518,265],[490,262]],
 [[562,312],[580,310],[580,255],[634,257],[634,300],[645,308],[635,320],[627,345],[640,365],[670,385],[700,415],[725,455],[722,490],[705,502],[670,492],[672,530],[681,550],[672,600],[673,690],[655,757],[560,757],[545,690],[545,672],[500,698],[510,610],[500,560],[502,500],[510,440],[530,400],[575,370],[570,330]],
 [[738,350],[743,300],[770,284],[800,293],[811,320],[800,375],[820,395],[830,450],[846,500],[858,548],[850,592],[870,640],[909,725],[895,757],[720,757],[712,650],[702,550],[712,500],[720,440],[702,415],[730,385]],
 [[664,268],[671,268],[660,425],[653,425]],
];
const RIGHT:P[][]=[
 [[730,200],[770,165],[830,140],[900,131],[1000,136],[1000,235],[960,276],[930,268],[863,274],[845,240],[800,220],[747,223]],
 [[952,300],[965,300],[965,238],[1000,236],[1000,757],[925,757],[922,520],[900,521],[865,506],[859,470],[880,430],[920,395],[965,355],[970,330]],
 [[971,222],[979,222],[920,385],[912,385]],
];
const WALKER:P[][]=[
 [[383,330],[415,327],[419,345],[421,388],[406,440],[414,490],[429,543],[405,551],[385,500],[366,541],[338,530],[360,485],[356,430],[352,400],[358,365]],
 [[361,312],[400,298],[440,295],[480,320],[492,352],[440,331]],
 [[8,530],[30,480],[18,400],[18,362],[2,340],[40,311],[85,311],[130,350],[131,366],[78,360],[82,395],[70,480],[87,525],[69,551],[40,546],[35,520]],
];
const LAMP:P[][]=[[[494,60],[504,60],[506,340],[513,400],[511,560],[484,568],[484,430],[491,340]],[[474,6],[526,6],[518,60],[482,60]],[[500,79],[556,76],[556,85],[500,86]]];
const depthOfGround=(v:number)=>v<=335?0:.88*Math.pow((v-335)/(TALL-335),.7);

function depthMap(){
 const k=1.6,c=document.createElement('canvas');c.width=1000*k;c.height=Math.round(TALL*k);const g=c.getContext('2d',{willReadFrequently:true})!;
 const tone=(d:number,walk=0,step=0)=>`rgb(${Math.round(d*255)},${Math.round(walk*255)},${Math.round(step*255)})`;
 const fill=(list:P[][],style:string|CanvasGradient,wide=2)=>{g.fillStyle=style;g.strokeStyle=style;g.lineWidth=wide*k;g.lineJoin='round';for(const q of list){g.beginPath();q.forEach(([x,y],i)=>i?g.lineTo(x*k,y*k):g.moveTo(x*k,y*k));g.closePath();g.fill();g.stroke();}};
 for(let y=0;y<c.height;y++){g.fillStyle=tone(depthOfGround(y/k));g.fillRect(0,y,c.width,1);}
 const left=g.createLinearGradient(0,0,100*k,0);left.addColorStop(0,tone(.3));left.addColorStop(1,tone(.08));fill([[[0,0],[78,0],[92,60],[90,215],[100,230],[84,275],[84,325],[0,330]]],left);
 const wall=g.createLinearGradient(700*k,0,1000*k,0);wall.addColorStop(0,tone(.06));wall.addColorStop(.45,tone(.28));wall.addColorStop(1,tone(.72));fill([[[700,110],[730,0],[1000,0],[1000,720],[850,600],[832,465],[832,360],[700,345]]],wall);
 fill(WALKER,tone(.5,0,1));fill(LAMP,tone(.55));fill(COUPLE,tone(.86,1));fill(RIGHT,tone(.97));
 const b=document.createElement('canvas');b.width=c.width;b.height=c.height;const h=b.getContext('2d')!;h.filter='blur(2.2px)';h.drawImage(c,0,0);
 const map=new THREE.CanvasTexture(b);map.colorSpace=THREE.NoColorSpace;map.generateMipmaps=false;map.minFilter=THREE.LinearFilter;return map;
}

// 카메라 길: 왼쪽 거리 → 걸어오는 두 사람 → 손에 든 가방 → 전체 풍경
const T=[0,5.6,7,9.2,11.2,16.6,19,24];
const path=(values:number[],t:number)=>{let i=0;while(i<T.length-2&&t>T[i+1])i++;return interpolate(t,[T[i],T[i+1]],[values[i],values[i+1]],i===0?{...clamp,easing:Easing.inOut(Easing.sin)}:soft);};
function cameraAt(frame:number){const t=frame/FPS;const u=path([268,600,655,800,800,790,545,530],t),v=path([345,400,430,532,532,545,390,385],t),d=path([3.7,4.9,4.9,3.2,3.2,3.3,6.4,6.2],t);return new THREE.Vector3((u-500)/100,(TALL/2-v)/100,d);}
// 여인의 왼팔(보는 쪽에서 오른쪽). 팔꿈치를 굽혀 앞으로 내민 팔에 손잡이가 걸린다.
const ELBOW=new THREE.Vector3(3.41,(TALL/2-497)/100,DEEP*.86-.03),WRIST=ELBOW.clone().add(new THREE.Vector3(-.36,-.02,.6));
const HANG=ELBOW.clone().lerp(WRIST,.5).add(new THREE.Vector3(0,.118,0)); // 손잡이가 얹히는 곳
const step=(t:number)=>new THREE.Vector3(.007*Math.sin(t*2.8),.011*Math.sin(t*5.6),0); // 걷는 흔들림
function makeArm(art:THREE.Texture){
 const paint=(from:[number,number],size:[number,number],shade:number)=>new THREE.ShaderMaterial({toneMapped:false,uniforms:{art:{value:art},from:{value:new THREE.Vector2(from[0]/1000,1-from[1]/TALL)},size:{value:new THREE.Vector2(size[0]/1000,-size[1]/TALL)},shade:{value:shade}},
  vertexShader:'varying vec2 at;varying vec3 n;void main(){at=uv;n=normalize(mat3(modelMatrix)*normal);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader:`uniform sampler2D art;uniform vec2 from,size;uniform float shade;varying vec2 at;varying vec3 n;void main(){vec3 c=texture2D(art,from+size*vec2(abs(at.x*2.-1.),at.y)).rgb;vec3 m=normalize(n);float l=max(dot(m,normalize(vec3(-.45,.75,.5))),0.);float rim=smoothstep(.0,.5,m.z);
   gl_FragColor=vec4(c*shade*(.42+1.0*l)*mix(.6,1.,rim),1.);
   #include <colorspace_fragment>
  }`});
 const sleeve=paint([735,430],[60,90],1.05),glove=paint([735,520],[50,40],.95),lace=paint([590,405],[14,30],.62);
 const arm=new THREE.Group();const put=(g:THREE.BufferGeometry,m:THREE.Material)=>{const o=new THREE.Mesh(g,m);arm.add(o);return o;};
 const way=WRIST.clone().sub(ELBOW),long=way.length(),turn=new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0),way.clone().normalize());
 const inner=new THREE.Group();inner.position.copy(ELBOW);inner.quaternion.copy(turn);arm.add(inner);
 const on=(g:THREE.BufferGeometry,m:THREE.Material,x=0,y=0,zz=0)=>{const o=new THREE.Mesh(g,m);o.position.set(x,y,zz);inner.add(o);return o;};
 const outline=[[0,-.12],[.08,-.1],[.13,-.04],[.142,.04],[.132,.16],[.124,.24],[.118,.3],[.112,.36],[.104,.44],[.098,.52],[.104,long-.03],[.1,long],[0,long]].map(([r,y])=>new THREE.Vector2(r,y));
 on(new THREE.LatheGeometry(outline,48),sleeve);
 on(new THREE.TorusGeometry(.09,.0085,12,40).rotateX(Math.PI/2),lace,0,long+.008,0);
 // 장갑 낀 손: 가볍게 쥔 모양
 const right=new THREE.Vector3(1,0,0);const palm=on(new THREE.SphereGeometry(.082,28,20),glove,0,long+.085,0);palm.scale.set(.95,1.15,.78);
 for(let i=0;i<4;i++){const f=on(new THREE.CapsuleGeometry(.021,.06,6,12),glove,-.055+i*.036,long+.155-Math.abs(i-1.3)*.008,-.03);f.rotateOnAxis(right,-1.05);const g=on(new THREE.CapsuleGeometry(.02,.045,6,12),glove,-.055+i*.036,long+.135-Math.abs(i-1.3)*.008,-.078);g.rotateOnAxis(right,-2.5);}
 const thumb=on(new THREE.CapsuleGeometry(.022,.07,6,12),glove,-.078,long+.09,-.03);thumb.rotation.set(-.7,0,.5);
 // 팔꿈치 아래로 늘어진 소매가 원래 그림의 내린 팔을 덮는다
 const drape=put(new THREE.SphereGeometry(.15,32,24),sleeve);drape.position.copy(ELBOW).add(new THREE.Vector3(.0,-.07,-.03));drape.scale.set(1.02,1.25,.7);
 return arm;
}

function leather(){const c=document.createElement('canvas');c.width=c.height=512;const g=c.getContext('2d')!;g.fillStyle='#808080';g.fillRect(0,0,512,512);for(let i=0;i<9000;i++){const x=random(`x${i}`)*512,y=random(`y${i}`)*512,r=2+4*random(`r${i}`),l=random(`l${i}`);g.fillStyle=l>.5?'rgba(190,190,190,.35)':'rgba(60,60,60,.35)';g.beginPath();g.arc(x,y,r,0,7);g.fill();}const m=new THREE.CanvasTexture(c);m.wrapS=m.wrapT=THREE.RepeatWrapping;m.repeat.set(3,3);return m;}
function makeBag(){
 const grain=leather();
 const skin=new THREE.MeshPhysicalMaterial({roughness:.46,bumpMap:grain,bumpScale:.9,clearcoat:.25,clearcoatRoughness:.45});
 const deep=skin.clone(),gold=new THREE.MeshStandardMaterial({metalness:1,roughness:.2}),thread=new THREE.MeshStandardMaterial({color:'#F6E6CC',roughness:.8});
 const bag=new THREE.Group();const add=(g:THREE.BufferGeometry,m:THREE.Material)=>{const o=new THREE.Mesh(g,m);bag.add(o);return o;};
 const W=.52,H=.36,D=.18; // 반너비, 반높이, 반두께
 const wide=(y:number)=>1-.2*(y+H)/(2*H),front=(y:number)=>D*(1-.5*(y+H)/(2*H));
 const body=new RoundedBoxGeometry(2*W,2*H,2*D,8,.055);const q=body.getAttribute('position');
 for(let i=0;i<q.count;i++){const y=q.getY(i),x=q.getX(i),belly=1+.05*Math.cos(x/W*1.4)*Math.cos(y/H*1.3);q.setXYZ(i,x*wide(y),y,q.getZ(i)*front(y)/D*belly);}body.computeVertexNormals();add(body,skin);
 const face=(g:THREE.BufferGeometry,lift:number,sign=1)=>{const p=g.getAttribute('position');for(let i=0;i<p.count;i++){const y=p.getY(i),x=p.getX(i);const swell=1+.05*Math.cos(x/W*1.4)*Math.cos(Math.max(-H,Math.min(H,y))/H*1.3);p.setZ(i,sign*(p.getZ(i)+front(y)*swell+lift));}g.computeVertexNormals();return g;};
 // 덮개
 const flap=new THREE.Shape();const top=W*.8-.012;flap.moveTo(-top,H-.004);flap.lineTo(-top-.02,.13);flap.quadraticCurveTo(-top-.02,.06,-top+.07,.045);flap.lineTo(-.17,-.005);flap.quadraticCurveTo(0,-.05,.17,-.005);flap.lineTo(top-.07,.045);flap.quadraticCurveTo(top+.02,.06,top+.02,.13);flap.lineTo(top,H-.004);flap.closePath();
 add(face(new THREE.ExtrudeGeometry(flap,{depth:.012,bevelEnabled:true,bevelSize:.006,bevelThickness:.006,bevelSegments:3,curveSegments:24}),.006),skin);
 const lid=new RoundedBoxGeometry(2*top+.02,.03,front(H)*2+.04,4,.012);lid.translate(0,H+.004,0);add(lid,skin);
 // 바느질 땀
 const line=flap.getSpacedPoints(150),stitch=new THREE.InstancedMesh(new THREE.CapsuleGeometry(.0026,.011,3,6),thread,line.length);const o=new THREE.Object3D();
 line.forEach((p,i)=>{const n=line[(i+1)%line.length],a=Math.atan2(n.y-p.y,n.x-p.x);const x=p.x*.955,y=p.y>H-.03?H-.03:p.y+.016+(.004*Math.abs(p.x));const swell=1+.05*Math.cos(x/W*1.4)*Math.cos(y/H*1.3);o.position.set(x,y,front(y)*swell+.026);o.rotation.set(0,0,a+Math.PI/2);o.updateMatrix();stitch.setMatrixAt(i,o.matrix);});bag.add(stitch);
 // 가운데 가죽 고리와 둥근 금색 잠금 장식
 const tab=new THREE.Shape();tab.moveTo(-.06,.16);tab.lineTo(.06,.16);tab.lineTo(.05,-.1);tab.quadraticCurveTo(0,-.16,-.05,-.1);tab.closePath();add(face(new THREE.ExtrudeGeometry(tab,{depth:.012,bevelEnabled:true,bevelSize:.005,bevelThickness:.005,bevelSegments:3}),.028),deep);
 const at=(g:THREE.BufferGeometry,x:number,y:number,lift:number,m:THREE.Material=gold)=>{const k=add(g,m);k.position.set(x,y,front(y)*1.05+lift);k.rotation.x=-.17;return k;};
 at(new THREE.TorusGeometry(.05,.011,16,48),0,-.03,.062);const knob=new THREE.CylinderGeometry(.021,.021,.026,32);knob.rotateX(Math.PI/2);at(knob,0,-.03,.06);at(new THREE.CapsuleGeometry(.008,.075,6,12).rotateZ(Math.PI/2),0,.115,.056);
 // 손잡이: 앞뒤 하나씩
 for(const sign of [1,-1]){
  const zed=(front(H)-.01)*sign;const curve=new THREE.CatmullRomCurve3([[-.23,.4,1],[-.225,.52,1],[-.17,.68,.75],[0,.775,.55],[.17,.68,.75],[.225,.52,1],[.23,.4,1]].map(([x,y,k])=>new THREE.Vector3(x,y,zed*k)));
  add(new THREE.TubeGeometry(curve,80,.02,14),deep);
  for(const x of [-.23,.23]){const ring=add(new THREE.TorusGeometry(.03,.007,12,32),gold);ring.position.set(x,.39,zed);const strap=new RoundedBoxGeometry(.055,.15,.014,3,.006);strap.translate(x,.3,0);add(face(strap,.024,sign),deep);const stud=add(new THREE.SphereGeometry(.011,16,12),gold);stud.position.set(x,.25,sign*(front(.25)+.036));}
 }
 for(const x of [-.4,.4])for(const y of [-.12,.12]){const foot=add(new THREE.SphereGeometry(.02,16,12),gold);foot.position.set(x,-H-.004,y);}
 bag.children.forEach((c)=>{c.castShadow=c.receiveShadow=true;});
 return {bag,skin,deep,gold};
}

function makeStage(image:THREE.Texture,width:number,height:number,back:HTMLCanvasElement,frontCanvas:HTMLCanvasElement){
 const setup=(canvas:HTMLCanvasElement,alpha:boolean)=>{const r=new THREE.WebGLRenderer({canvas,antialias:true,alpha,preserveDrawingBuffer:true});r.setPixelRatio(1);r.setSize(width,height,false);return r;};
 const far=setup(back,false),near=setup(frontCanvas,true);near.toneMapping=THREE.ACESFilmicToneMapping;near.shadowMap.enabled=true;near.shadowMap.type=THREE.PCFShadowMap;
 const camera=new THREE.PerspectiveCamera(40,width/height,.1,60);
 image.colorSpace=THREE.SRGBColorSpace;image.anisotropy=8;
 const uniforms={art:{value:image},deep:{value:depthMap()},time:{value:0},wet:{value:0}};
 const painting=new THREE.Mesh(new THREE.PlaneGeometry(10,TALL/100,900,680),new THREE.ShaderMaterial({uniforms,toneMapped:false,
  vertexShader:`uniform sampler2D deep;uniform float time;varying vec2 at;varying vec3 info;void main(){at=uv;info=texture2D(deep,uv).rgb;vec3 p=position;p.z+=info.r*${DEEP.toFixed(2)};
   p.y+=info.g*.011*sin(time*5.6)+info.b*.007*sin(time*6.4+position.x*3.);p.x+=info.g*.007*sin(time*2.8)+info.b*.004*sin(time*3.2);gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}`,
  fragmentShader:`uniform sampler2D art;uniform float time,wet;varying vec2 at;varying vec3 info;
   float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
   void main(){vec2 q=at;float ground=smoothstep(.54,.48,at.y)*(1.-smoothstep(.2,.7,max(info.g,info.b)));
    q.x+=ground*wet*.0011*sin(at.y*260.+time*5.)*sin(at.x*90.+time*2.);vec3 c=texture2D(art,q).rgb;
    vec2 cell=floor(at*vec2(170.,230.));float spark=step(.985,h(cell+floor(time*7.)));c+=ground*wet*spark*.09*smoothstep(.5,0.,length(fract(at*vec2(170.,230.))-.5));
    gl_FragColor=vec4(c,1.);
    #include <colorspace_fragment>
   }`}));
 const world=new THREE.Scene();const arm=makeArm(image);world.add(painting,arm);
 const show=new THREE.Scene();const pm=new THREE.PMREMGenerator(near);const env=pm.fromScene(new RoomEnvironment(),.03).texture;show.environment=env;
 const key=new THREE.DirectionalLight('#FFF1DC',2.4);key.castShadow=true;key.shadow.mapSize.set(2048,2048);key.shadow.radius=4;key.shadow.bias=-.0005;key.shadow.normalBias=.006;const box=key.shadow.camera;box.left=box.bottom=-1.4;box.right=box.top=1.4;box.near=.1;box.far=12;
 const made=makeBag();const holder=new THREE.Group();holder.add(made.bag);show.add(holder,key,key.target);
 // 팔에 가려지는 손잡이 부분을 지우는 투명한 팔
 const veil=arm.clone();const clear=new THREE.MeshBasicMaterial({colorWrite:false});veil.traverse((o)=>{const m=o as THREE.Mesh;if(m.isMesh){m.material=clear;m.renderOrder=-1;}});show.add(veil);
 const draw=(frame:number,p:Props)=>{
  const t=frame/FPS;const eye=cameraAt(frame);camera.position.copy(eye);camera.rotation.set(0,0,0);camera.updateMatrixWorld();
  const sway=step(t);arm.position.copy(sway);veil.position.copy(sway);veil.position.z-=1.6*interpolate(t,[9.5,9.95],[0,1],clamp);
  uniforms.time.value=t;uniforms.wet.value=p.비;far.render(world,camera);
  made.skin.color.set(p.가방색);made.deep.color.set(p.가방색).multiplyScalar(.8);made.gold.color.set(p.장식색);
  // 손에 든 자리 → 화면 가운데 → 마지막 화면 오른쪽
  const out=interpolate(t,[9.4,11.2],[0,1],soft),end=interpolate(t,[16.6,19],[0,1],soft);
  const swing=Math.sin(t*2.8)*.05*(1-out);
  const closer=1+.22*interpolate(t,[12.7,13.9,14.7,15.8],[0,1,1,0],soft);
  const small=.92,drop=.772*small;
  const hero=new THREE.Vector3(eye.x-.42,eye.y-.17,eye.z-2.3),last=new THREE.Vector3(eye.x+.5,eye.y-.15,eye.z-2.3);
  const spot=new THREE.Vector3(HANG.x+sway.x+Math.sin(swing)*drop,HANG.y+sway.y-Math.cos(swing)*drop,HANG.z).lerp(hero,out).lerp(last,end);
  holder.position.copy(spot);holder.scale.setScalar((small+(.98-small)*out)*(1-.04*end)*closer);
  const spin=interpolate(t,[9.4,11.2,12.8,14.4,16.4,19.2],[0,.1,1.05,.42,-.3,Math.PI*2],{...clamp,easing:Easing.inOut(Easing.sin)});
  holder.rotation.set(.05*out,-.5*(1-out)+spin-.3*out+.02*Math.sin(t),swing);
  if(out>0)holder.position.y+=.012*Math.sin(t*1.8)*out;
  key.position.copy(spot).add(new THREE.Vector3(-2.2,3.2,3.6));key.target.position.copy(spot);
  show.environmentIntensity=.42+.06*out;key.intensity=1.1+.5*out;near.toneMappingExposure=.88;
  holder.visible=true;near.render(show,camera);
  const q=spot.clone().add(new THREE.Vector3(0,-.42*holder.scale.x,0)).project(camera);return {x:(q.x+1)/2*width,y:(1-q.y)/2*height};
 };
 const dispose=()=>{for(const s of [world,show])s.traverse((o)=>{const m=o as THREE.Mesh;m.geometry?.dispose?.();(m.material as THREE.Material|undefined)?.dispose?.();});image.dispose();uniforms.deep.value.dispose();env.dispose();pm.dispose();far.dispose();near.dispose();};
 return {draw,dispose};
}

function Rain({amount}:{amount:number}){
 const frame=useCurrentFrame();
 return <svg viewBox="0 0 1920 1080" width="1920" height="1080" style={{position:'absolute',inset:0}}>{new Array(Math.round(190*amount)).fill(0).map((_,i)=>{
  const near=random(`n${i}`),speed=26+34*near,long=26+70*near;const y=(random(`y${i}`)*1300+frame*speed)%1300-110,x=random(`x${i}`)*2060-40-y*.07;
  return <line key={i} x1={x} y1={y} x2={x-long*.07} y2={y+long} stroke="#F2F6F8" strokeWidth={.8+1.5*near} strokeLinecap="round" opacity={.13+.24*near}/>;})}</svg>;
}
// 글자가 한 글자씩 스며들 듯 나타난다.
function Words({text,from,to,style}:{text:string;from:number;to:number;style:React.CSSProperties}){
 const frame=useCurrentFrame();const {fps}=useVideoConfig();
 if(frame<from*fps||frame>to*fps)return null;
 const leave=interpolate(frame,[(to-.5)*fps,to*fps],[1,0],clamp);
 return <div style={{position:'absolute',whiteSpace:'pre',opacity:leave,...style}}>{[...text].map((c,i)=>{const p=spring({frame:frame-from*fps-i*1.6,fps,config:{damping:200},durationInFrames:24});return <span key={i} style={{display:'inline-block',opacity:p,translate:`0px ${(1-p)*26}px`,filter:p<1?`blur(${(1-p)*8}px)`:undefined}}>{c}</span>;})}</div>;
}

function ParisScreen(props:Props){
 const frame=useCurrentFrame();
 const {width,height,fps}=useVideoConfig();
 const back=React.useRef<HTMLCanvasElement>(null),front=React.useRef<HTMLCanvasElement>(null);
 const {delayRender,continueRender,cancelRender}=useDelayRender();
 const [hold]=React.useState(()=>delayRender('그림과 가방 준비하기',{timeoutInMilliseconds:90000}));
 const [stage,setStage]=React.useState<ReturnType<typeof makeStage>|null>(null);
 React.useEffect(()=>{
  let made:ReturnType<typeof makeStage>|null=null,off=false;
  new THREE.TextureLoader().loadAsync(staticFile('paris-rainy-day.jpg')).then((image)=>{if(off||!back.current||!front.current)return;made=makeStage(image,width,height,back.current,front.current);setStage(made);}).catch((e)=>cancelRender(e));
  return ()=>{off=true;made?.dispose();};
 // eslint-disable-next-line react-hooks/exhaustive-deps
 },[width,height]);
 React.useLayoutEffect(()=>{if(!stage)return;try{stage.draw(frame,props);continueRender(hold);}catch(e){cancelRender(e);}},[stage,frame,props,continueRender,cancelRender,hold]);
 const t=frame/fps;
 const hero=interpolate(t,[9.4,11],[0,1],soft),end=interpolate(t,[16.8,19],[0,1],soft);
 const blur=hero*(16-10*end),dim=hero*(.5-.08*end);
 const mark=spring({frame:frame-19*fps,fps,config:{damping:200},durationInFrames:36});
 const shadow='0 3px 26px rgba(20,16,12,.6)';
 return <AbsoluteFill style={{background:'#2A2622',fontFamily:FONT,color:'#FFF8EC',overflow:'hidden'}}>
  <canvas ref={back} style={{position:'absolute',width,height,filter:blur>.1?`blur(${blur}px)`:undefined,scale:String(1+hero*.05)}}/>
  <AbsoluteFill style={{background:'#1E1712',opacity:dim}}/>
  <AbsoluteFill style={{background:'radial-gradient(ellipse at 40% 48%,rgba(255,214,160,.42),rgba(255,214,160,0) 48%)',opacity:hero*(1-end)}}/>
  <AbsoluteFill style={{background:'linear-gradient(90deg,rgba(24,17,12,.72),rgba(24,17,12,0) 62%)',opacity:end}}/>
  <canvas ref={front} style={{position:'absolute',width,height,filter:'drop-shadow(0 14px 16px rgba(20,12,6,.45))'}}/>
  <div style={{opacity:1-.65*hero}}><Rain amount={props.비}/></div>
  <AbsoluteFill style={{background:'radial-gradient(ellipse at center,rgba(0,0,0,0) 58%,rgba(20,14,10,.42))'}}/>
  <Words text={props.첫글} from={.6} to={5} style={{left:120,bottom:150,fontSize:84,fontWeight:700,letterSpacing:-2,textShadow:shadow}}/>
  <Words text={props.둘째글} from={6.6} to={9.5} style={{left:110,bottom:150,fontSize:70,fontWeight:700,letterSpacing:-2,textShadow:shadow}}/>
  {props.가방글.map((w,i)=><Words key={i} text={w} from={11.1+i*1.85} to={12.95+i*1.85} style={{left:1130,top:470,fontSize:88,fontWeight:700,letterSpacing:-3,textShadow:shadow}}/>)}
  {t>=19?<div style={{position:'absolute',left:130,top:300,textShadow:shadow,opacity:mark,translate:`0px ${(1-mark)*24}px`}}>
   <div style={{fontFamily:SERIF,fontSize:138,letterSpacing:14,lineHeight:1.1,whiteSpace:'nowrap'}}>{props.브랜드}</div>
   <div style={{width:`${mark*180}px`,height:4,background:props.장식색,margin:'26px 0 28px'}}/>
   <div style={{fontSize:62,fontWeight:700,letterSpacing:-1,whiteSpace:'nowrap'}}>{props.제품이름}</div>
   <div style={{fontSize:44,fontWeight:500,marginTop:16,color:'#F1DFC4',whiteSpace:'nowrap'}}>{props.마무리글}</div>
  </div>:null}
  <div style={{position:'absolute',left:0,right:0,bottom:26,textAlign:'center',fontSize:25,fontWeight:500,color:'rgba(255,248,236,.92)',textShadow:'0 1px 8px rgba(0,0,0,.9)',whiteSpace:'nowrap'}}>{props.안내글}</div>
  <AbsoluteFill style={{background:'#17120E',opacity:interpolate(frame,[0,18,TOTAL-20,TOTAL-1],[1,0,0,1],clamp)}}/>
 </AbsoluteFill>;
}

export function ParisBag(){
 return <Composition
  id="ParisBag"
  component={ParisScreen}
  schema={schema}
  durationInFrames={720}
  fps={30}
  width={1920}
  height={1080}
  defaultProps={{
   브랜드:'HERMÈS',
   제품이름:'에르메스 핸드백',
   첫글:'비 오는 파리의 오후',
   둘째글:'그 거리에 켜진 색 하나',
   가방글:['부드러운 곡선','은은한 금빛 장식','비에 더 선명한 주황'],
   마무리글:'빗속에서도, 우아하게',
   안내글:'연습용 영상 · 에르메스 공식 광고 아님 · 가방은 직접 만든 모형 · 그림: 귀스타브 카유보트 「비 오는 날, 파리 거리」(1877)',
   가방색:'#D4601F',
   장식색:'#E3B65C',
   비:0.7,
  }}
 />;
}
