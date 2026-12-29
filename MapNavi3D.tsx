import * as maplibregl from 'maplibre-gl';
import type {ExpressionSpecification,GeoJSONSource,Map as MapLibre} from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import React from 'react';
import {AbsoluteFill,Composition,Easing,getRemotionEnvironment,interpolate,spring,staticFile,useCurrentFrame,useDelayRender,useVideoConfig} from 'remotion';
import {zColor} from '@remotion/zod-types';
import {z} from 'zod';
import route from './map-route-geo.json';

// Studio 오른쪽 입력칸에 이 이름 그대로 표시된다.
const schema=z.object({
 출발:z.string(),
 도착:z.string(),
 총거리km:z.number().min(0.1).step(0.1),
 총시간분:z.number().min(1).step(1),
 경로색:zColor(),
 화살표색:zColor(),
 지도출처:z.string(),
});
type Props=z.infer<typeof schema>;
type LL=[number,number];

export const FONT='"Noto Sans KR","Malgun Gothic","Apple SD Gothic Neo",sans-serif';
const INK='#0E1A2B', PANEL='rgba(13,27,48,.94)';
const clamp={extrapolateLeft:'clamp',extrapolateRight:'clamp'} as const;
export const FPS=30, TOTAL=900, GO=3.5, ARRIVE=26; // 출발·도착 시각(초)
const RAD=Math.PI/180;

// 경로는 [경도, 위도] 목록이다. 거리는 미터로 잰다.
export const POINTS=route as LL[];
const LAT=Math.cos(POINTS[0][1]*RAD);
const gap=(a:LL,b:LL)=>Math.hypot((b[0]-a[0])*LAT,b[1]-a[1])*111320;
export const CUM=POINTS.reduce<number[]>((all,p,i)=>[...all,i?all[i-1]+gap(POINTS[i-1],p):0],[]);
export const LENGTH=CUM[CUM.length-1];
export function pointAt(meters:number):LL{
 const d=Math.min(LENGTH,Math.max(0,meters));
 let i=1;while(i<CUM.length-1&&CUM[i]<d)i++;
 const k=(d-CUM[i-1])/(CUM[i]-CUM[i-1]||1);
 return [POINTS[i-1][0]+(POINTS[i][0]-POINTS[i-1][0])*k,POINTS[i-1][1]+(POINTS[i][1]-POINTS[i-1][1])*k];
}
export const directionOf=(a:LL,b:LL)=>Math.atan2((b[0]-a[0])*LAT,b[1]-a[1])/RAD;
export const turnBetween=(a:number,b:number)=>((b-a+540)%360+360)%360-180;

// 경로가 30m 사이에 45도 넘게 꺾이는 곳을 길 안내 지점으로 삼는다.
const TURNS=(()=>{
 const found:{at:number;angle:number}[]=[];
 for(let d=30;d<LENGTH-30;d+=5){
  const angle=turnBetween(directionOf(pointAt(d-30),pointAt(d)),directionOf(pointAt(d),pointAt(d+30)));
  if(Math.abs(angle)<45)continue;
  const last=found[found.length-1];
  if(last&&d-last.at<60){if(Math.abs(angle)>Math.abs(last.angle)){last.at=d;last.angle=angle;}}
  else found.push({at:d,angle});
 }
 return found;
})();

export const travelAt=(frame:number)=>LENGTH*interpolate(frame/FPS,[GO,ARRIVE],[0,1],{...clamp,easing:(x)=>{const e=.07;return x<e?x*x/(2*e*(1-e)):x>1-e?1-(1-x)*(1-x)/(2*e*(1-e)):(x-e/2)/(1-e);}});
// 카메라 방향은 앞뒤 약 1초를 평균 내어 모퉁이에서도 부드럽게 돈다.
export const HEADINGS=(()=>{
 const raw:number[]=[];
 for(let f=0;f<TOTAL;f++){
  const d=Math.min(LENGTH-60,travelAt(f));
  const now=directionOf(pointAt(d-15),pointAt(d+60));
  raw.push(f?raw[f-1]+turnBetween(raw[f-1],now):now);
 }
 return raw.map((_,f)=>{let sum=0,all=0;for(let k=-36;k<=36;k++){const w=Math.exp(-k*k/420);sum+=w*raw[Math.min(TOTAL-1,Math.max(0,f+k))];all+=w;}return sum/all;});
})();

function cameraAt(frame:number){
 const t=frame/FPS;
 const d=travelAt(frame);
 const ease={...clamp,easing:Easing.inOut(Easing.cubic)};
 const down=interpolate(t,[.6,GO],[0,1],ease), up=interpolate(t,[ARRIVE,ARRIVE+2.4],[0,1],ease);
 const near=down-up;
 const here=pointAt(d);
 const middle:LL=[(POINTS[0][0]+POINTS[POINTS.length-1][0])/2,(POINTS[0][1]+POINTS[POINTS.length-1][1])/2];
 const heading=HEADINGS[Math.min(TOTAL-1,frame)];
 const side=up>0?HEADINGS[TOTAL-1]:HEADINGS[0];
 const wide=side+turnBetween(side,-30); // 전체를 볼 때의 방향
 const from=1-near;
 return {d,here,near,
  center:[here[0]+(middle[0]-here[0])*from,here[1]+(middle[1]-here[1])*from] as LL,
  zoom:14.2+2.55*near,pitch:48+15*near,bearing:heading+(wide-heading)*from,
  padding:{top:380*near,bottom:0,left:0,right:0}};
}
const line=(coordinates:LL[])=>({type:'Feature' as const,properties:{},geometry:{type:'LineString' as const,coordinates}});
function passed(d:number){
 const here=pointAt(d);
 const before=POINTS.filter((_,i)=>CUM[i]<d);
 return line([POINTS[0],...before.slice(1),here]);
}

function TurnIcon({angle,size}:{angle:number|null;size:number}){
 const flip=angle!==null&&angle<0?-1:1;
 return <svg width={size} height={size} viewBox="0 0 100 100" fill="none" stroke="white" strokeWidth="13" strokeLinecap="round" strokeLinejoin="round">
  {angle===null?<path d="M50 88V16M26 40L50 14L74 40"/>:<g transform={flip<0?'translate(100 0) scale(-1 1)':undefined}><path d="M28 88V54Q28 38 44 38H82M62 16L84 38L62 60"/></g>}
 </svg>;
}

// 위쪽 길 안내, 아래쪽 남은 거리, 도착 안내. MapThree3D도 함께 쓴다.
export function NaviPanels({props,d}:{props:Pick<Props,'출발'|'도착'|'총거리km'|'총시간분'|'지도출처'>;d:number}){
 const frame=useCurrentFrame();
 const {fps}=useVideoConfig();
 const t=frame/fps;
 const ratio=d/LENGTH;
 const next=TURNS.find((turn)=>turn.at>d+4);
 const toNext=(next?next.at:LENGTH)-d;
 const soon=next&&toNext<=300;
 const meters=Math.max(10,Math.round(toNext*props.총거리km*1000/LENGTH/10)*10);
 const leftKm=props.총거리km*(1-ratio);
 const panel=interpolate(t,[GO-.7,GO,ARRIVE,ARRIVE+.4],[0,1,1,0],clamp);
 const title=interpolate(t,[0,.3,2.2,2.7],[0,1,1,0],clamp);
 const done=spring({frame:frame-(ARRIVE+1)*fps,fps,config:{damping:16}});
 return <>
  <div style={{position:'absolute',left:64,bottom:64,opacity:title,background:PANEL,borderRadius:28,padding:'22px 52px 32px',fontSize:76,fontWeight:900,letterSpacing:-3}}>{props.출발} <span style={{color:'#FFD43B'}}>→</span> {props.도착}</div>
  {panel>0?<>
   <div style={{position:'absolute',left:64,top:56,opacity:panel,translate:`0px ${(1-panel)*-40}px`,display:'flex',alignItems:'center',gap:34,background:soon?'#0B7A5C':PANEL,borderRadius:32,padding:'24px 54px 28px 36px',boxShadow:'0 14px 40px rgba(14,26,43,.35)'}}>
    <TurnIcon angle={soon&&next?next.angle:null} size={118}/>
    <div><div style={{fontSize:84,fontWeight:900,lineHeight:1.1,letterSpacing:-3,fontVariantNumeric:'tabular-nums',whiteSpace:'nowrap'}}>{meters>=1000?`${(meters/1000).toFixed(1)}km`:`${meters}m`}</div><div style={{fontSize:42,fontWeight:700,whiteSpace:'nowrap'}}>{next?(soon?`${next.angle<0?'왼쪽':'오른쪽'}으로 도세요`:'계속 직진하세요'):'앞이 목적지예요'}</div></div>
   </div>
   <div style={{position:'absolute',left:64,right:64,bottom:48,opacity:panel,translate:`0px ${(1-panel)*40}px`,display:'flex',alignItems:'center',gap:48,background:PANEL,borderRadius:32,padding:'20px 48px 26px',boxShadow:'0 14px 40px rgba(14,26,43,.35)',whiteSpace:'nowrap'}}>
    <div><div style={{fontSize:28,fontWeight:500,color:'#B8C8E6'}}>남은 시간</div><div style={{fontSize:54,fontWeight:900,fontVariantNumeric:'tabular-nums',width:190}}>{Math.ceil(props.총시간분*(1-ratio))}분</div></div>
    <div><div style={{fontSize:28,fontWeight:500,color:'#B8C8E6'}}>남은 거리</div><div style={{fontSize:54,fontWeight:900,fontVariantNumeric:'tabular-nums',width:210}}>{leftKm.toFixed(1)}km</div></div>
    <div style={{flex:1,position:'relative',height:14,borderRadius:7,background:'rgba(255,255,255,.22)'}}><div style={{width:`${ratio*100}%`,height:14,borderRadius:7,background:'#FFD43B'}}/><div style={{position:'absolute',left:`${ratio*100}%`,top:-9,marginLeft:-16,width:32,height:32,boxSizing:'border-box',borderRadius:16,background:'white',border:'7px solid #FFD43B'}}/></div>
    <div style={{textAlign:'right'}}><div style={{fontSize:28,fontWeight:500,color:'#B8C8E6'}}>도보 목적지</div><div style={{fontSize:46,fontWeight:900}}>{props.도착}</div></div>
   </div>
  </>:null}
  {t>=ARRIVE+1?<div style={{position:'absolute',left:64,bottom:64,transformOrigin:'0 100%',opacity:Math.min(1,done),scale:.85+.15*done}}><div style={{background:PANEL,borderRadius:40,padding:'24px 72px 38px',textAlign:'center',whiteSpace:'nowrap',boxShadow:'0 18px 50px rgba(14,26,43,.4)'}}><div style={{fontSize:46,fontWeight:700}}>목적지에 도착했어요</div><div style={{fontSize:92,fontWeight:900,letterSpacing:-3,lineHeight:1.25}}>총 <span style={{color:'#FFD43B'}}>{props.총거리km}km</span> · 도보 {props.총시간분}분</div></div></div>:null}
  <div style={{position:'absolute',right:16,bottom:8,background:'rgba(255,255,255,.85)',color:INK,borderRadius:6,padding:'2px 10px 4px',fontSize:20,fontWeight:500}}>{props.지도출처}</div>
 </>;
}

function NaviScreen(props:Props){
 const frame=useCurrentFrame();
 const {width,height,fps}=useVideoConfig();
 const box=React.useRef<HTMLDivElement>(null);
 const {delayRender,continueRender,cancelRender}=useDelayRender();
 const [map,setMap]=React.useState<MapLibre|null>(null);
 const [first]=React.useState(()=>delayRender('3D 지도 불러오기',{timeoutInMilliseconds:90000}));
 const {경로색}=props;

 React.useEffect(()=>{
  if(!box.current)return;
  maplibregl.setWorkerUrl(new URL(staticFile('maplibre/maplibre-gl-worker.mjs'),window.location.href).href);
  const start=cameraAt(0);
  const made=new maplibregl.Map({container:box.current,style:'https://tiles.openfreemap.org/styles/liberty',center:start.center,zoom:start.zoom,pitch:start.pitch,bearing:start.bearing,maxPitch:80,interactive:false,attributionControl:false,fadeDuration:0,canvasContextAttributes:{preserveDrawingBuffer:true,antialias:true}});
  made.on('load',()=>{
   try{
    const korean=['coalesce',['get','name:ko'],['get','name:nonlatin'],['get','name']] as ExpressionSpecification;
    for(const layer of made.getStyle().layers){
     if(layer.type!=='symbol')continue;
     const text=made.getLayoutProperty(layer.id,'text-field');
     if(text&&JSON.stringify(text).includes('name')){made.setLayoutProperty(layer.id,'text-field',korean);made.setPaintProperty(layer.id,'text-halo-color','#ffffff');}
     if(['poi_r20','poi_r7','poi_r1'].includes(layer.id))made.setLayoutProperty(layer.id,'visibility','none');
    }
    // 버스 정류장 글자는 숨기고 지하철역만 크게 보여준다.
    if(made.getLayer('poi_transit')){made.setFilter('poi_transit',['match',['get','class'],['railway'],true,false]);made.setLayoutProperty('poi_transit','text-size',24);made.setLayoutProperty('poi_transit','icon-size',1.5);}
    if(made.getLayer('building-3d')){
     made.setPaintProperty('building-3d','fill-extrusion-color',['interpolate',['linear'],['coalesce',['get','render_height'],0],0,'#EEF1F6',40,'#D3DCEB',120,'#A9BAD6'] as ExpressionSpecification);
     made.setPaintProperty('building-3d','fill-extrusion-opacity',.86);
    }
    made.setSky({'sky-color':'#4F9BE8','horizon-color':'#DCEEFF','fog-color':'#E6F0FA','sky-horizon-blend':.7,'horizon-fog-blend':.6,'fog-ground-blend':.75});
    const round={'line-cap':'round','line-join':'round'} as const;
    made.addSource('whole',{type:'geojson',data:line(POINTS)});
    made.addSource('done',{type:'geojson',data:passed(1)});
    made.addLayer({id:'whole-edge',type:'line',source:'whole',layout:round,paint:{'line-color':'#ffffff','line-width':['interpolate',['linear'],['zoom'],14,12,17,34]}});
    made.addLayer({id:'whole',type:'line',source:'whole',layout:round,paint:{'line-color':경로색,'line-width':['interpolate',['linear'],['zoom'],14,7,17,23]}});
    made.addLayer({id:'done',type:'line',source:'done',layout:round,paint:{'line-color':'#9AA8BE','line-width':['interpolate',['linear'],['zoom'],14,7,17,23]}});
    made.once('idle',()=>{setMap(made);continueRender(first);});
    made.triggerRepaint();
   }catch(e){cancelRender(e);}
  });
  return ()=>made.remove();
 // eslint-disable-next-line react-hooks/exhaustive-deps
 },[경로색]);

 const cam=cameraAt(frame);
 React.useLayoutEffect(()=>{
  if(!map)return;
  const move=()=>{map.jumpTo({center:cam.center,zoom:cam.zoom,pitch:cam.pitch,bearing:cam.bearing,padding:cam.padding});(map.getSource('done') as GeoJSONSource).setData(passed(Math.max(1,cam.d)));};
  if(!getRemotionEnvironment().isRendering){move();return;}
  // 파일로 뽑을 때는 건물과 글자가 다 그려진 뒤에 다음 장면으로 넘어간다.
  const wait=delayRender('3D 지도 장면 '+frame,{timeoutInMilliseconds:60000});
  move();
  map.once('idle',()=>continueRender(wait));
  map.triggerRepaint();
 // eslint-disable-next-line react-hooks/exhaustive-deps
 },[map,frame]);

 // 화면 위 표시 위치는 같은 카메라로 계산한다.
 const spots=React.useMemo(()=>{
  if(!map)return null;
  map.jumpTo({center:cam.center,zoom:cam.zoom,pitch:cam.pitch,bearing:cam.bearing,padding:cam.padding});
  return {me:map.project(cam.here),start:map.project(POINTS[0]),end:map.project(POINTS[POINTS.length-1])};
 // eslint-disable-next-line react-hooks/exhaustive-deps
 },[map,frame]);

 const lean=turnBetween(cam.bearing,directionOf(pointAt(cam.d-12),pointAt(Math.min(LENGTH,cam.d+12))));
 const tag=(at:{x:number;y:number},text:string,color:string)=><div style={{position:'absolute',left:at.x,top:at.y,translate:'-50% -100%',display:'flex',flexDirection:'column',alignItems:'center'}}><div style={{background:color,color:'white',borderRadius:18,padding:'8px 26px 13px',fontSize:38,fontWeight:900,whiteSpace:'nowrap',border:'4px solid white',boxShadow:'0 8px 24px rgba(14,26,43,.35)'}}>{text}</div><div style={{width:6,height:44,background:'white'}}/><div style={{width:22,height:22,borderRadius:11,background:color,border:'4px solid white',marginBottom:-15}}/></div>;
 return <AbsoluteFill style={{background:'#DCEEFF',fontFamily:FONT,color:'white'}}>
  <div ref={box} style={{position:'absolute',width,height}}/>
  {spots?<>
   {cam.near<.5||cam.d<60?tag(spots.start,props.출발,'#E0423A'):null}
   {cam.near<.5||LENGTH-cam.d<420?tag(spots.end,props.도착,'#0E8F6E'):null}
   <div style={{position:'absolute',left:spots.me.x-90,top:spots.me.y-90,width:180,height:180,perspective:500,opacity:interpolate(cam.near,[.55,.85],[0,1],clamp)}}>
    <div style={{width:180,height:180,transform:`rotateX(${cam.pitch-8}deg) rotateZ(${lean}deg)`}}>
     <svg viewBox="-100 -100 200 200" width="180" height="180" style={{overflow:'visible'}}><circle r={74+16*(frame%45)/45} fill={props.화살표색} opacity={.38*(1-(frame%45)/45)}/><circle r="70" fill="white" opacity=".92"/><path d="M0 -58L44 46L0 24L-44 46Z" fill={props.화살표색}/><path d="M0 -58L44 46L0 24Z" fill="#0E1A2B" opacity=".18"/></svg>
    </div>
   </div>
  </>:null}
  <NaviPanels props={props} d={cam.d}/>
 </AbsoluteFill>;
}

export function MapNavi3D(){
 return <Composition
  id="MapNavi3D"
  component={NaviScreen}
  schema={schema}
  durationInFrames={900}
  fps={30}
  width={1920}
  height={1080}
  defaultProps={{
   출발:'강남역',
   도착:'한강공원',
   총거리km:4.2,
   총시간분:52,
   경로색:'#2F6BFF',
   화살표색:'#FF5A36',
   지도출처:'© OpenFreeMap © OpenMapTiles · Data © OpenStreetMap contributors',
  }}
 />;
}
