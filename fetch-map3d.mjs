// 강남~한강공원 주변의 건물, 길, 물, 공원 자료를 받아 public/seoul-3d.json에 저장한다.
// 자료: OpenFreeMap / OpenMapTiles / OpenStreetMap. 실행: node fetch-map3d.mjs
import {writeFileSync} from 'node:fs';
import {VectorTile} from '@mapbox/vector-tile';
import * as pbf from 'pbf';
const Pbf=pbf.PbfReader??pbf.default??pbf.Pbf;
const Z=14, BOX=[126.955,37.474,127.062,37.546], ORIGIN=[127.0116655,37.5020649];
const RAD=Math.PI/180, n=2**Z;
const tx=(l)=>(l+180)/360*n, ty=(l)=>(1-Math.log(Math.tan(Math.PI/4+l*RAD/2))/Math.PI)/2*n;
const lat=(y)=>(2*Math.atan(Math.exp(Math.PI*(1-2*y/n)))-Math.PI/2)/RAD;
const LAT=Math.cos(37.497898*RAD);
// 원점 기준 동쪽(x), 남쪽(z) 미터. 0.1m 단위 정수로 저장한다.
const local=(x,y)=>[Math.round((x/n*360-180-ORIGIN[0])*LAT*1113200),Math.round((ORIGIN[1]-lat(y))*1113200)];
const {tiles:[url]}=await (await fetch('https://tiles.openfreemap.org/planet')).json();
const jobs=[];
for(let x=Math.floor(tx(BOX[0]));x<=Math.floor(tx(BOX[2]));x++)for(let y=Math.floor(ty(BOX[3]));y<=Math.floor(ty(BOX[1]));y++)jobs.push([x,y]);
const out={origin:ORIGIN,buildings:[],water:[],green:[],roads:[]};
const area=(r)=>{let a=0;for(let i=0;i<r.length;i+=2){const j=(i+2)%r.length;a+=r[i]*r[j+1]-r[j]*r[i+1];}return a/2;};
async function one([x,y]){
 const res=await fetch(url.replace('{z}',Z).replace('{x}',x).replace('{y}',y));
 if(!res.ok)throw new Error(`지도 자료를 받지 못했어요 (${res.status})`);
 const tile=new VectorTile(new Pbf(new Uint8Array(await res.arrayBuffer())));
 const each=(name,fn)=>{const l=tile.layers[name];if(l)for(let i=0;i<l.length;i++){const f=l.feature(i);fn(f.properties,f.loadGeometry().map((r)=>r.flatMap((p)=>local(x+p.x/l.extent,y+p.y/l.extent))),f);}};
 const polygons=(rings)=>{const all=[];for(const r of rings){r.length-=r[0]===r.at(-2)&&r[1]===r.at(-1)?2:0;if(r.length<6)continue;const a=area(r);if(a>0||!all.length)all.push([r]);else all.at(-1).push(r);}return all;};
 each('building',(p,g)=>{if(p.hide_3d)return;for(const poly of polygons(g))if(Math.abs(area(poly[0]))>4500)out.buildings.push([Math.round(p.render_height??5),Math.round(p.render_min_height??0),...poly]);});
 each('water',(p,g)=>{out.water.push(...polygons(g));});
 each('landcover',(p,g)=>{if(['grass','wood'].includes(p.class))out.green.push([p.class==='wood'?1:0,...polygons(g).flat()]);});
 each('park',(p,g,f)=>{if(f.type===3)out.green.push([0,...polygons(g).flat()]);});
 const WIDE={motorway:26,trunk:26,primary:24,secondary:18,tertiary:13,minor:7,service:4,motorway_construction:0};
 each('transportation',(p,g,f)=>{const w=(WIDE[p.class]??0)*(p.ramp?.4:1);if(f.type===2&&w&&p.brunnel!=='tunnel')for(const l of g)out.roads.push([Math.round(w),p.brunnel==='bridge'?1:0,l]);});
}
for(let i=0;i<jobs.length;i+=6)await Promise.all(jobs.slice(i,i+6).map(one));
writeFileSync('public/seoul-3d.json',JSON.stringify(out));
console.log('칸',jobs.length,'건물',out.buildings.length,'길',out.roads.length,'물',out.water.length,'녹지',out.green.length);
const h=out.buildings.map(b=>b[0]).sort((a,b)=>a-b);console.log('높이 중간',h[h.length>>1],'최고',h.at(-1));
