import React from 'react';
import {AbsoluteFill,Composition,Easing,interpolate,Sequence,spring,useCurrentFrame,useVideoConfig} from 'remotion';
import {zColor} from '@remotion/zod-types';
import {z} from 'zod';
import {NumberWheel} from './NumberWheel.tsx';

// Studio 오른쪽 입력칸에 이 이름 그대로 표시된다.
export const schema=z.object({
 제목:z.string(),
 단위:z.string(),
 막대:z.array(z.object({이름:z.string(),값:z.number().min(0)})).min(2),
 강조할이름:z.string(),
 출처:z.string(),
 기본색:zColor(),
 강조색:zColor(),
});
type Props=z.infer<typeof schema>;

const PAPER='#F6F1E7';
const INK='#0E1A2B';
const MUTED='#5A6475';
const FONT='"Noto Sans KR","Malgun Gothic","Apple SD Gothic Neo",sans-serif';
const clamp={extrapolateLeft:'clamp',extrapolateRight:'clamp'} as const;
const LEFT=230, RIGHT=1792, BASE=920, TOP=290;

function Title({제목,단위,출처,강조색}:Props){
 const frame=useCurrentFrame();
 const {durationInFrames}=useVideoConfig();
 const p=interpolate(frame,[0,14],[0,1],{...clamp,easing:Easing.out(Easing.cubic)});
 return <AbsoluteFill style={{alignItems:'center',justifyContent:'center',opacity:interpolate(frame,[durationInFrames-8,durationInFrames-1],[1,0],clamp)}}>
  <div style={{position:'relative',opacity:p,translate:`0px ${(1-p)*-40}px`,fontSize:132,fontWeight:900,letterSpacing:-5,padding:'0 12px'}}>
   <div style={{position:'absolute',left:0,right:0,bottom:16,height:38,background:강조색,transformOrigin:'left',scale:`${interpolate(frame,[8,28],[0,1],{...clamp,easing:Easing.out(Easing.cubic)})} 1`}}/>
   <span style={{position:'relative'}}>{제목}</span>
  </div>
  <div style={{opacity:p,fontSize:44,fontWeight:700,color:MUTED,marginTop:36}}>단위: {단위} · 출처: {출처}</div>
 </AbsoluteFill>;
}

function Chart({제목,단위,막대,강조할이름,출처,기본색,강조색}:Props){
 const frame=useCurrentFrame();
 const {fps}=useVideoConfig();
 const biggest=Math.max(...막대.map((b)=>b.값),1);
 const power=10**Math.floor(Math.log10(biggest));
 const step=[0.2,0.5,1,2].map((n)=>n*power).find((n)=>biggest/n<=5)??power*2;
 const axisMax=Math.ceil(biggest/step)*step;
 const y=(value:number)=>BASE-value/axisMax*(BASE-TOP);
 const slot=(RIGHT-LEFT)/막대.length;
 const x=(i:number)=>LEFT+slot*(i+0.5);
 const width=slot*0.58;
 const intro=interpolate(frame,[0,12],[0,1],clamp);
 const draw=interpolate(frame,[4.6*fps,7.2*fps],[0,1],{...clamp,easing:Easing.inOut(Easing.cubic)});
 const focus=interpolate(frame,[9.6*fps,10.2*fps],[0,1],clamp);
 const star=막대.findIndex((b)=>b.이름===강조할이름);
 const path=막대.map((b,i)=>`${i?'L':'M'}${x(i)} ${y(b.값)}`).join(' ');
 const call=spring({frame:frame-10*fps,fps,config:{damping:14}});
 return <AbsoluteFill style={{opacity:intro}}>
  <div style={{position:'absolute',left:128,top:84,fontSize:68,fontWeight:900,letterSpacing:-2}}>{제목}</div>
  <div style={{position:'absolute',right:128,top:112,fontSize:36,fontWeight:700,color:MUTED}}>단위: {단위}</div>
  <svg viewBox="0 0 1920 1080" style={{position:'absolute',inset:0,fontFamily:FONT}}>
   {Array.from({length:Math.round(axisMax/step)+1},(_,k)=>k*step).map((v)=><g key={v}>
    <line x1={LEFT} x2={RIGHT} y1={y(v)} y2={y(v)} stroke={INK} strokeWidth={v===0?4:2} opacity={v===0?0.8:0.12}/>
    <text x={LEFT-24} y={y(v)+11} textAnchor="end" fontSize="30" fontWeight="500" fill={MUTED}>{v.toLocaleString('ko-KR')}</text>
   </g>)}
   {막대.map((b,i)=>{
    const p=spring({frame:frame-0.4*fps-i*0.55*fps,fps,config:{damping:200},durationInFrames:Math.round(0.9*fps)});
    const h=(BASE-y(b.값))*p;
    const hot=i===star;
    return <g key={i} opacity={hot?1:1-0.62*focus}>
     <path d={`M${x(i)-width/2} ${BASE}V${BASE-h+Math.min(14,h)}q0 ${-Math.min(14,h)} ${Math.min(14,h)} ${-Math.min(14,h)}H${x(i)+width/2-Math.min(14,h)}q${Math.min(14,h)} 0 ${Math.min(14,h)} ${Math.min(14,h)}V${BASE}Z`} fill={hot?강조색:기본색}/>
     <text x={x(i)} y={BASE+52} textAnchor="middle" fontSize="38" fontWeight={hot?900:700} fill={INK}>{b.이름}</text>
    </g>;
   })}
   <g opacity={1-0.75*focus}>
    <path d={path} fill="none" stroke={INK} strokeWidth="8" strokeLinejoin="round" strokeLinecap="round" pathLength={1} strokeDasharray={1} strokeDashoffset={1-draw} opacity={draw>0?1:0}/>
    {막대.map((b,i)=>{const at=i/(막대.length-1);return <circle key={i} cx={x(i)} cy={y(b.값)} r={13*interpolate(draw,[at-0.04,at],[0,1],clamp)} fill={PAPER} stroke={INK} strokeWidth="7" opacity={draw>0&&draw>=at-0.04?1:0}/>;})}
   </g>
   {star>=0?<path d={`M930 318H${x(star)-width/2-20}`} stroke={INK} strokeWidth="6" strokeLinecap="round" pathLength={1} strokeDasharray={1} strokeDashoffset={1-interpolate(frame,[10.4*fps,11*fps],[0,1],clamp)} opacity={frame>10.4*fps?1:0} style={{translate:`0px ${y(막대[star].값)+36-318}px`}}/>:null}
  </svg>
  {막대.map((b,i)=>{
   const from=(0.4+i*0.55)*fps;
   const h=(BASE-y(b.값))*spring({frame:frame-from,fps,config:{damping:200},durationInFrames:Math.round(0.9*fps)});
   return <div key={i} style={{position:'absolute',left:x(i)-width/2,width,top:BASE-h+20,textAlign:'center',fontSize:60,fontWeight:900,color:i===star?INK:'white',opacity:interpolate(h,[90,130],[0,1],clamp)*(i===star?1:1-0.62*focus)}}><NumberWheel text={b.값.toLocaleString('ko-KR')} start={from} seconds={1.4}/></div>;
  })}
  {star>=0&&frame>=10*fps?<div style={{position:'absolute',left:270,top:230,width:660,height:330,boxSizing:'border-box',background:'white',border:`8px solid ${강조색}`,borderRadius:32,display:'flex',alignItems:'center',justifyContent:'center',gap:30,whiteSpace:'nowrap',opacity:Math.min(1,call),scale:0.8+0.2*call,boxShadow:'0 18px 50px rgba(14,26,43,.18)'}}>
   <span style={{fontSize:92,fontWeight:900}}>{막대[star].이름}</span><span style={{fontSize:190,fontWeight:900,letterSpacing:-8,lineHeight:1}}><NumberWheel text={막대[star].값.toLocaleString('ko-KR')} start={10.1*fps} seconds={1.3}/><span style={{fontSize:96,letterSpacing:0,marginLeft:10}}>{단위}</span></span>
  </div>:null}
  <div style={{position:'absolute',left:128,bottom:44,fontSize:30,fontWeight:700,color:MUTED}}>출처: {출처}</div>
 </AbsoluteFill>;
}

export function DataChartVideo(props:Props){
 const {fps}=useVideoConfig();
 return <AbsoluteFill style={{background:PAPER,color:INK,fontFamily:FONT}}>
  <Sequence name="1 제목" durationInFrames={2*fps}><Title {...props}/></Sequence>
  <Sequence name="2 막대·선·콜아웃" from={2*fps} durationInFrames={14*fps}><Chart {...props}/></Sequence>
 </AbsoluteFill>;
}

export function DataChart(){
 return <Composition
  id="DataChart"
  component={DataChartVideo}
  schema={schema}
  durationInFrames={480}
  fps={30}
  width={1920}
  height={1080}
  defaultProps={{
   제목:'월별 신규 구독자 수',
   단위:'명',
   막대:[{이름:'1월',값:32},{이름:'2월',값:48},{이름:'3월',값:41},{이름:'4월',값:76},{이름:'5월',값:92}],
   강조할이름:'5월',
   출처:'자체 집계',
   기본색:'#3D6BF5',
   강조색:'#FFD43B',
  }}
 />;
}