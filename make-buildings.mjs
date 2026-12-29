// 국토교통부 GIS건물통합정보(SHP)에서 강남~한강공원 주변 건물의 실제 모양과 높이를 뽑는다.
// 실행: node make-buildings.mjs <압축을 푼 폴더>/<파일이름(확장자 없이)>
import {readFileSync,openSync,readSync,writeFileSync} from 'node:fs';
const src=process.argv[2];
const RAD=Math.PI/180, ORIGIN=[127.0116655,37.5020649], LAT=Math.cos(37.497898*RAD);
const BOX=[126.955,37.474,127.062,37.546];
// 중부원점 좌표(EPSG:5186)를 위도·경도로 바꾼다.
const a=6378137,f=1/298.257222101,e2=f*(2-f),ep=e2/(1-e2);
const M=(p)=>a*((1-e2/4-3*e2**2/64-5*e2**3/256)*p-(3*e2/8+3*e2**2/32+45*e2**3/1024)*Math.sin(2*p)+(15*e2**2/256+45*e2**3/1024)*Math.sin(4*p)-35*e2**3/3072*Math.sin(6*p));
const M0=M(38*RAD),e1=(1-Math.sqrt(1-e2))/(1+Math.sqrt(1-e2));
function toLL(E,N){
 const mu=(M0+N-600000)/(a*(1-e2/4-3*e2**2/64-5*e2**3/256));
 const p=mu+(3*e1/2-27*e1**3/32)*Math.sin(2*mu)+(21*e1**2/16-55*e1**4/32)*Math.sin(4*mu)+151*e1**3/96*Math.sin(6*mu)+1097*e1**4/512*Math.sin(8*mu);
 const s=Math.sin(p),c=Math.cos(p),t=Math.tan(p)**2,C=ep*c*c,n=a/Math.sqrt(1-e2*s*s),r=a*(1-e2)/(1-e2*s*s)**1.5,D=(E-200000)/n;
 return [127+(D-(1+2*t+C)*D**3/6+(5-2*C+28*t-3*C*C+8*ep+24*t*t)*D**5/120)/c/RAD,(p-n*Math.tan(p)/r*(D*D/2-(5+3*t+10*C-4*C*C-9*ep)*D**4/24+(61+90*t+298*C+45*t*t-252*ep-3*C*C)*D**6/720))/RAD];
}
const local=([lng,lat])=>[Math.round((lng-ORIGIN[0])*LAT*1113200),Math.round((ORIGIN[1]-lat)*1113200)];
const area=(r)=>{let s=0;for(let i=0;i<r.length;i+=2){const j=(i+2)%r.length;s+=r[i]*r[j+1]-r[j]*r[i+1];}return s/2;};
const flip=(r)=>{const o=[];for(let i=r.length-2;i>=0;i-=2)o.push(r[i],r[i+1]);return o;};

const shp=readFileSync(src+'.shp');
const dbf=openSync(src+'.dbf');
const head=Buffer.alloc(32);readSync(dbf,head,0,32,0);
const start=head.readUInt16LE(8),size=head.readUInt16LE(10);
const fields=Buffer.alloc(start);readSync(dbf,fields,0,start,0);
const at={};let o=1;for(let p=32;fields[p]!==13;p+=32){at[fields.subarray(p,p+11).toString('latin1').replace(/\0.*/,'')]=[o,fields[p+16]];o+=fields[p+16];}
const row=Buffer.alloc(size),dec=new TextDecoder('euc-kr');
const read=(k)=>dec.decode(row.subarray(at[k][0],at[k][0]+at[k][1])).trim();
const KIND={'01':0,'02':1,'03':2,'04':2,'07':2,'14':3,'15':3,'16':2,'10':4,'09':3,'05':4,'08':3};
const box=[[BOX[0],BOX[1]],[BOX[2],BOX[3]]].map(local);
const out=[],info=[],count={실제높이:0,층수로계산:0,높이모름:0,지하만:0,겹침:0};
const seen=new Set();
for(let p=100;p<shp.length;){
 const i=shp.readInt32BE(p)-1,len=shp.readInt32BE(p+4)*2,q=p+8;p=q+len;
 if(shp.readInt32LE(q)!==5)continue;
 const mx=(shp.readDoubleLE(q+4)+shp.readDoubleLE(q+20))/2,my=(shp.readDoubleLE(q+12)+shp.readDoubleLE(q+28))/2;
 const c=local(toLL(mx,my));
 if(c[0]<box[0][0]||c[0]>box[1][0]||c[1]>box[0][1]||c[1]<box[1][1])continue;
 const parts=shp.readInt32LE(q+36),points=shp.readInt32LE(q+40),P=q+44+parts*4;
 const polys=[];
 for(let k=0;k<parts;k++){
  const from=shp.readInt32LE(q+44+k*4),to=k+1<parts?shp.readInt32LE(q+48+k*4):points;
  let r=[];for(let v=from;v<to-1;v++){const [x,z]=local(toLL(shp.readDoubleLE(P+v*16),shp.readDoubleLE(P+v*16+8)));if(!r.length||Math.hypot(x-r.at(-2),z-r.at(-1))>2)r.push(x,z);}
  if(r.length<6)continue;
  // SHP의 바깥 선은 시계 방향이라 남쪽이 +인 여기서는 넓이가 +다.
  const s=area(r);if(s>0||!polys.length)polys.push([s>0?r:flip(r)]);else polys.at(-1).push(r);
 }
 if(!polys.length)continue;
 readSync(dbf,row,0,size,start+i*size);
 if(row[0]===42)continue;
 const h=Number(read('A16'))||0,up=Number(read('A26'))||0,down=Number(read('A27'))||0;
 if(!up&&down&&h<3){count.지하만++;continue;}
 let top;
 if(h>=2.2&&h<=320&&(!up||(h>=up*2&&h<=up*9+15))){top=h;count.실제높이++;}
 else if(up){top=up*3.2+1;count.층수로계산++;}
 else{top=4;count.높이모름++;}
 const code=read('A8');
 for(const rings of polys){
  if(area(rings[0])<800)continue;
  const key=[...rings[0].slice(0,4),rings[0].length,Math.round(top)].join();if(seen.has(key)){count.겹침++;continue;}seen.add(key);
  out.push([Math.round(top*10)/10,0,KIND[code.slice(0,2)]??5,...rings]);if(!h&&!up)out.at(-1).unknown=true;info.push([top,up,read('A24')+' '+read('A25'),read('A4').split(' ').pop(),read('A9')]);
 }
}
const free=JSON.parse(readFileSync('public/seoul-3d.json','utf8')).buildings;
// 대장에 없는 시설(한강의 떠 있는 섬 등)은 기존 무료 지도 건물로 채운다.
const inside=(r,x,z)=>{let k=false;for(let i=0,j=r.length-2;i<r.length;j=i,i+=2)if((r[i+1]>z)!==(r[j+1]>z)&&x<(r[j]-r[i])*(z-r[i+1])/(r[j+1]-r[i+1])+r[i])k=!k;return k;};
const mid=(r)=>{let x=0,z=0;for(let i=0;i<r.length;i+=2){x+=r[i];z+=r[i+1];}return [x*2/r.length,z*2/r.length];};
const cells=new Map(),CELL=1500;
out.forEach((b)=>{const r=b[3];const xs=r.filter((_,i)=>i%2===0),zs=r.filter((_,i)=>i%2);for(let x=Math.floor(Math.min(...xs)/CELL);x<=Math.floor(Math.max(...xs)/CELL);x++)for(let z=Math.floor(Math.min(...zs)/CELL);z<=Math.floor(Math.max(...zs)/CELL);z++){const k=x+','+z;if(!cells.has(k))cells.set(k,[]);cells.get(k).push(r);}});
// 대장에 높이도 층수도 없으면 무료 지도의 높이를 빌려 온다. (무료 지도의 5m는 모른다는 뜻)
const lookup=new Map();
for(const b of free){if(b[0]<=5)continue;const [x,z]=mid(b[2]);const k=Math.floor(x/CELL)+','+Math.floor(z/CELL);if(!lookup.has(k))lookup.set(k,[]);lookup.get(k).push(b);}
let borrowed=0;
for(const b of out){if(!b.unknown)continue;const [x,z]=mid(b[3]);const X=Math.floor(x/CELL),Z=Math.floor(z/CELL);search:for(let u=-1;u<=1;u++)for(let v=-1;v<=1;v++)for(const g of lookup.get(X+u+','+(Z+v))??[])if(inside(g[2],x,z)){b[0]=g[0];borrowed++;break search;}}
let extra=0;
for(const [h,base,...rings] of free){
 const r=rings[0];if(area(r)<30000)continue;
 const [x,z]=mid(r);const X=Math.floor(x/CELL),Z=Math.floor(z/CELL);let hit=false;
 for(let u=-1;u<=1&&!hit;u++)for(let v=-1;v<=1&&!hit;v++)for(const g of cells.get(X+u+','+(Z+v))??[])if(inside(g,x,z)||inside(r,...mid(g))){hit=true;break;}
 if(!hit){out.push([h,base,5,...rings]);extra++;}
}
writeFileSync('public/seoul-buildings.json',JSON.stringify(out));
console.log('건물',out.length,JSON.stringify(count),'무료 지도 높이 사용',borrowed,'무료 지도로 채움',extra);
const tops=info.map((v)=>v[0]).sort((x,y)=>x-y);console.log('높이 중간',tops[tops.length>>1],'최고',tops.at(-1));
const kinds={};out.forEach((b)=>kinds[b[2]]=(kinds[b[2]]??0)+1);console.log('용도',JSON.stringify(kinds));
if(process.argv[3])info.sort((x,y)=>y[0]-x[0]).slice(0,25).forEach((v)=>console.log(v.join(' | ')));
