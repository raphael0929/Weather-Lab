import React from 'react';
import {AbsoluteFill,Composition,Easing,Img,interpolate,spring,staticFile,useCurrentFrame,useVideoConfig} from 'remotion';
import {evolvePath,getLength,getPointAtLength} from '@remotion/paths';
import {zColor} from '@remotion/zod-types';
import {z} from 'zod';
import {NumberWheel} from './NumberWheel.tsx';
import route from './map-route.json';

// Studio 오른쪽 입력칸에 이 이름 그대로 표시된다.
export const schema=z.object({
 출발:z.string(),
 도착:z.string(),
 중간핀위치:z.number().min(0.05).max(0.95).step(0.01),
 중간핀제목:z.string(),
 중간핀설명:z.string(),
 거리:z.string(),
 시간:z.string(),
 지도출처:z.string(),
 경로색:zColor(),
 강조색:zColor(),
});
type Props=z.infer<typeof schema>;

// 좌표는 지도를 1920×1080으로 본 위치다. 원본 그림(3840×2160)의 절반 값과 같다.
const W=1920, H=1080, INK='#0E1A2B', RED='#E0423A', GREEN='#0E8F6E';
const FONT='"Noto Sans KR","Malgun Gothic","Apple SD Gothic Neo",sans-serif';
const clamp={extrapolateLeft:'clamp',extrapolateRight:'clamp'} as const;
const smooth={...clamp,easing:Easing.inOut(Easing.cubic)};
const D=(route as number[][]).map(([x,y],i)=>`${i?'L':'M'}${x} ${y}`).join(' ');
const LENGTH=getLength(D);
const pointAt=(p:number)=>getPointAtLength(D,Math.min(1,Math.max(0,p))*LENGTH)??{x:route[0][0],y:route[0][1]};
// 길모퉁이에서 카메라가 흔들리지 않게 앞뒤 위치를 평균 낸다.
const focusAt=(p:number)=>{
 const points=[-3,-2,-1,0,1,2,3].map((n)=>pointAt(p+n*0.018));
 return {x:points.reduce((a,b)=>a+b.x,0)/points.length,y:points.reduce((a,b)=>a+b.y,0)/points.length};
};
const START=pointAt(0), END=pointAt(1), ZOOM=1.9;

function useScene(){
 const frame=useCurrentFrame();
 const {fps}=useVideoConfig();
 const t=frame/fps;
 const draw=interpolate(t,[6,13],[0,1],{...clamp,easing:Easing.inOut(Easing.quad)});
 const zoomIn=interpolate(t,[3,5.8],[0,1],smooth);
 const zoomOut=interpolate(t,[13.2,14.8],[0,1],smooth);
 const follow=focusAt(draw);
 const middle={x:(START.x+END.x)/2,y:(START.y+END.y)/2+30};
 const k=zoomIn-zoomOut;
 const from=zoomOut>0?middle:{x:W/2,y:H/2};
 const focus={x:from.x+(follow.x-from.x)*k,y:from.y+(follow.y-from.y)*k};
 const wide=zoomOut>0?1:interpolate(t,[0,3],[1.08,1],{...clamp,easing:Easing.out(Easing.cubic)});
 const scale=wide+(ZOOM-wide)*k;
 const tx=Math.min(0,Math.max(W-W*scale,W/2-focus.x*scale));
 const ty=Math.min(0,Math.max(H-H*scale,H/2-focus.y*scale));
 return {t,draw,scale,tx,ty,toScreen:(p:{x:number;y:number})=>({x:p.x*scale+tx,y:p.y*scale+ty})};
}

function Pin({at,since,color,mark,title,sub}:{at:{x:number;y:number};since:number;color:string;mark:string;title:string;sub?:string}){
 const {fps}=useVideoConfig();
 if(since<0)return null;
 const drop=spring({frame:since*fps,fps,config:{damping:12}});
 const bubble=spring({frame:(since-0.3)*fps,fps,config:{damping:14}});
 return <div style={{position:'absolute',left:at.x,top:at.y}}>
  <svg viewBox="-50 -120 100 130" width="100" height="130" style={{position:'absolute',left:-50,top:-120,overflow:'visible',opacity:Math.min(1,drop*2),translate:`0px ${(1-drop)*-80}px`}}>
   <ellipse rx="20" ry="6" fill={INK} opacity=".3"/>
   <path d="M0 0C-26-34-42-48-42-72A42 42 0 0 1 42-72C42-48 26-34 0 0Z" fill={color} stroke="white" strokeWidth="6"/>
   <text textAnchor="middle" y="-59" fontFamily={FONT} fontSize="36" fontWeight="900" fill="white">{mark}</text>
  </svg>
  <div style={{position:'absolute',left:0,top:-142,translate:'-50% -100%'}}><div style={{position:'relative',background:'white',color:INK,borderRadius:20,padding:'14px 30px 20px',textAlign:'center',whiteSpace:'nowrap',boxShadow:'0 10px 30px rgba(14,26,43,.32)',opacity:Math.max(0,Math.min(1,bubble)),scale:0.7+0.3*bubble,transformOrigin:'50% 100%'}}>
   <div style={{fontSize:42,fontWeight:900,letterSpacing:-1}}>{title}</div>
   {sub?<div style={{fontSize:30,fontWeight:700,color:'#4A566A'}}>{sub}</div>:null}
   <div style={{position:'absolute',left:'50%',bottom:-17,marginLeft:-18,borderLeft:'18px solid transparent',borderRight:'18px solid transparent',borderTop:'18px solid white'}}/>
  </div></div>
 </div>;
}

export function MapStoryVideo(props:Props){
 const {fps}=useVideoConfig();
 const {t,draw,scale,tx,ty,toScreen}=useScene();
 const line=evolvePath(draw,D);
 const marker=toScreen(pointAt(draw));
 // 이동 점이 중간 핀에 닿는 순간을 거꾸로 계산한다.
 const m=props.중간핀위치;
 const midTime=6+7*(m<0.5?Math.sqrt(m/2):1-Math.sqrt((1-m)/2));
 const title=interpolate(t,[0,0.4,2.7,3.1],[0,1,1,0],clamp);
 const outro=spring({frame:(t-14.6)*fps,fps,config:{damping:200},durationInFrames:Math.round(0.6*fps)});
 return <AbsoluteFill style={{background:'#EDEAE4',fontFamily:FONT,color:INK}}>
  <div style={{position:'absolute',left:0,top:0,width:W,height:H,transformOrigin:'0 0',transform:`translate(${tx}px,${ty}px) scale(${scale})`}}>
   <Img src={staticFile('map.png')} style={{width:W,height:H,display:'block'}}/>
   <div style={{position:'absolute',inset:0,background:'rgba(14,26,43,.14)'}}/>
   {draw>0?<svg viewBox={`0 0 ${W} ${H}`} style={{position:'absolute',inset:0}} fill="none" strokeLinecap="round" strokeLinejoin="round">
    <path d={D} stroke="white" strokeWidth={22/scale} {...line}/><path d={D} stroke={props.경로색} strokeWidth={13/scale} {...line}/>
   </svg>:null}
  </div>
  <Pin at={toScreen(START)} since={t-3.2} color={RED} mark="출" title={`출발 · ${props.출발}`}/>
  <Pin at={toScreen(pointAt(m))} since={t-midTime} color={props.경로색} mark="중" title={props.중간핀제목} sub={props.중간핀설명}/>
  <Pin at={toScreen(END)} since={t-12.9} color={GREEN} mark="도" title={`도착 · ${props.도착}`}/>
  {t>=6&&t<13?<div style={{position:'absolute',left:marker.x-24,top:marker.y-24,width:48,height:48,boxSizing:'border-box',borderRadius:24,background:props.강조색,border:`8px solid ${INK}`,boxShadow:'0 4px 14px rgba(14,26,43,.45)'}}/>:null}
  <div style={{position:'absolute',left:96,top:80,opacity:title,background:INK,color:'white',borderRadius:24,padding:'20px 48px 30px',fontSize:80,fontWeight:900,letterSpacing:-3}}>{props.출발} <span style={{color:props.강조색}}>→</span> {props.도착}</div>
  {t>=14.6?<div style={{position:'absolute',left:96,bottom:84,display:'flex',opacity:outro,translate:`0px ${(1-outro)*60}px`}}><div style={{background:INK,color:'white',borderRadius:32,padding:'16px 64px 30px',fontSize:96,fontWeight:900,letterSpacing:-3,whiteSpace:'nowrap',boxShadow:'0 16px 50px rgba(14,26,43,.4)'}}>총 <span style={{color:props.강조색}}><NumberWheel text={props.거리} start={14.7*fps} seconds={1.2}/></span> · <NumberWheel text={props.시간} start={14.9*fps} seconds={1.4}/></div></div>:null}
  <div style={{position:'absolute',right:24,bottom:20,background:'rgba(255,255,255,.85)',borderRadius:6,padding:'4px 12px 6px',fontSize:20,fontWeight:500}}>{props.지도출처}</div>
 </AbsoluteFill>;
}

export function MapStory(){
 return <Composition
  id="MapStory"
  component={MapStoryVideo}
  schema={schema}
  durationInFrames={540}
  fps={30}
  width={1920}
  height={1080}
  defaultProps={{
   출발:'강남역',
   도착:'한강공원',
   중간핀위치:0.51,
   중간핀제목:'중간 지점',
   중간핀설명:'고속터미널 부근',
   거리:'4.2km',
   시간:'도보 52분',
   지도출처:'© OpenFreeMap © OpenMapTiles · Data © OpenStreetMap contributors',
   경로색:'#3D6BF5',
   강조색:'#FFD43B',
  }}
 />;
}