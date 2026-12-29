import React from 'react';
import {AbsoluteFill,Composition,Easing,interpolate,spring,useCurrentFrame,useVideoConfig} from 'remotion';
import {linearTiming,TransitionSeries} from '@remotion/transitions';
import {fade} from '@remotion/transitions/fade';
import {zColor} from '@remotion/zod-types';
import {z} from 'zod';
import {NumberWheel} from './NumberWheel.tsx';

// Studio 오른쪽 입력칸에 이 이름 그대로 표시된다. 판매가는 정가와 할인율로 계산한다.
export const schema=z.object({
 제품첫줄:z.string(),
 제품둘째줄:z.string(),
 포인트:z.array(z.string()).max(3),
 정가:z.number().min(0),
 할인율:z.number().min(0).max(100),
 버튼:z.string(),
 강조색:zColor(),
});
type Props=z.infer<typeof schema>;

const FADE=10; // 장면 전환 길이(프레임)
const INK='#0E1A2B';
const SOFT='#BFE3EA';
const FONT='"Noto Sans KR","Malgun Gothic","Apple SD Gothic Neo",sans-serif';
const clamp={extrapolateLeft:'clamp',extrapolateRight:'clamp'} as const;
const salePrice=(p:Props)=>Math.round(p.정가*(1-p.할인율/100)/10)*10;
const won=(n:number)=>Math.round(n).toLocaleString('ko-KR')+'원';

function Scene({children}:{children:React.ReactNode}){
 return <AbsoluteFill>{children}</AbsoluteFill>;
}

// bounce를 켜면 제목처럼 통통 튀며 나타난다.
function Rise({delay=0,x=0,y=44,bounce=false,style,children}:{delay?:number;bounce?:boolean;x?:number;y?:number;style?:React.CSSProperties;children:React.ReactNode}){
 const frame=useCurrentFrame();
 const {fps}=useVideoConfig();
 const p=spring({frame:frame-delay*fps,fps,config:{damping:bounce?11:200},durationInFrames:bounce?undefined:Math.round(0.6*fps)});
 return <div style={{...style,opacity:p,translate:`${(1-p)*x}px ${(1-p)*y}px`}}>{children}</div>;
}

function Jar({제품첫줄,제품둘째줄}:Props){
 const frame=useCurrentFrame();
 const {fps}=useVideoConfig();
 const p=spring({frame,fps,config:{damping:16}});
 return <svg viewBox="-400 -480 800 960" width="800" height="960" style={{position:'absolute',left:1070,top:60}}>
  <defs>
   <linearGradient id="jar-body" x1="0" x2="1"><stop offset="0" stopColor="#D9CDB8"/><stop offset=".22" stopColor="#FFFaf0"/><stop offset=".7" stopColor="#F6EBD8"/><stop offset="1" stopColor="#CDBfa6"/></linearGradient>
   <linearGradient id="jar-lid" x1="0" x2="1"><stop offset="0" stopColor="#4E9FB0"/><stop offset=".25" stopColor="#A5DEE8"/><stop offset=".7" stopColor="#6FBECD"/><stop offset="1" stopColor="#3D8696"/></linearGradient>
  </defs>
  <circle r={360*interpolate(p,[0,1],[0.6,1])} fill="#1C6478" opacity=".55"/>
  <circle r={280*interpolate(p,[0,1],[0.5,1])} fill="#2F8598" opacity=".45"/>
  {Array.from({length:9},(_,i)=>{const a=i*40+18;const r=325+(i%3)*28;const cx=Math.cos(a*Math.PI/180)*r;const cy=Math.sin(a*Math.PI/180)*r+Math.sin(frame/22+i)*12;const k=0.7+(i%3)*0.3;return <path key={i} transform={`translate(${cx} ${cy}) scale(${k*Math.min(1,p)})`} d="M0-30C16-8 22 2 22 13A22 22 0 0 1-22 13C-22 2-16-8 0-30Z" fill="#CFF3FA" opacity=".8"/>;})}
  <g transform={`translate(0 ${Math.sin(frame/28)*8}) scale(${0.9+0.1*p})`}>
   <ellipse cy="248" rx="250" ry="26" fill="#04141C" opacity=".4"/>
   <rect x="-235" y="-90" width="470" height="335" rx="62" fill="url(#jar-body)"/>
   <rect x="-248" y="-212" width="496" height="138" rx="30" fill="url(#jar-lid)"/>
   {Array.from({length:19},(_,i)=><rect key={i} x={-222+i*24} y="-190" width="5" height="94" rx="2.5" fill="#174B59" opacity=".16"/>)}
   <text textAnchor="middle" y="66" fontFamily={FONT} fontSize="54" fontWeight="700" fill="#2B5663">{제품첫줄}</text>
   <text textAnchor="middle" y="134" fontFamily={FONT} fontSize="62" fontWeight="900" fill="#17343E">{제품둘째줄}</text>
  </g>
 </svg>;
}

function Hero({제품첫줄,제품둘째줄,강조색}:Props){
 return <Scene>
  <Rise bounce y={70} style={{position:'absolute',left:128,top:330,fontSize:112,fontWeight:700,letterSpacing:-3,color:SOFT}}>{제품첫줄}</Rise>
  <Rise bounce y={70} delay={0.2} style={{position:'absolute',left:122,top:462,fontSize:196,fontWeight:900,letterSpacing:-9,lineHeight:1.2}}>{제품둘째줄}</Rise>
  <Rise delay={0.5} x={-120} y={0} style={{position:'absolute',left:128,top:732,width:220,height:14,borderRadius:7,background:강조색}}>{null}</Rise>
 </Scene>;
}

function Points({포인트,강조색}:Props){
 return <Scene><div style={{position:'absolute',left:128,top:0,bottom:0,width:1000,display:'flex',flexDirection:'column',justifyContent:'center',gap:56}}>
  {포인트.map((text,i)=><Rise key={i} delay={0.15+i*1.2} x={-70} y={0} style={{display:'flex',alignItems:'center',gap:40}}>
   <svg viewBox="0 0 100 100" width="112" height="112" style={{flexShrink:0}}><circle cx="50" cy="50" r="50" fill={강조색}/><path d="M28 52L44 68L73 35" fill="none" stroke={INK} strokeWidth="11" strokeLinecap="round" strokeLinejoin="round"/></svg>
   <span style={{fontSize:88,fontWeight:900,letterSpacing:-3,whiteSpace:'nowrap'}}>{text}</span>
  </Rise>)}
 </div></Scene>;
}

function Price(props:Props){
 const frame=useCurrentFrame();
 const {fps}=useVideoConfig();
 const {정가,할인율,강조색}=props;
 const strike=interpolate(frame,[0.7*fps,1*fps],[0,1],clamp);
 return <Scene>
  <Rise bounce y={70} delay={0.15} style={{position:'absolute',left:128,top:236}}><span style={{display:'inline-block',background:강조색,color:INK,borderRadius:24,padding:'4px 40px 16px',fontSize:104,fontWeight:900,letterSpacing:-3}}><NumberWheel text={String(할인율)} start={0.15*fps} seconds={1}/>% 할인</span></Rise>
  <Rise delay={0.3} style={{position:'absolute',left:132,top:452,fontSize:76,fontWeight:700,color:SOFT}}><span style={{position:'relative'}}>{won(정가)}<span style={{position:'absolute',left:-8,right:-8,top:'54%',height:8,borderRadius:4,background:'#FF7A66',transformOrigin:'left',scale:`${strike} 1`}}/></span></Rise>
  <Rise delay={1} style={{position:'absolute',left:118,top:556,fontSize:236,fontWeight:900,letterSpacing:-12,lineHeight:1.2,color:강조색,whiteSpace:'nowrap',fontVariantNumeric:'tabular-nums'}}><NumberWheel text={salePrice(props).toLocaleString('ko-KR')} start={1*fps} seconds={1.6}/><span style={{fontSize:128,letterSpacing:0,marginLeft:16}}>원</span></Rise>
 </Scene>;
}

function Order(props:Props){
 const frame=useCurrentFrame();
 const {제품첫줄,제품둘째줄,할인율,버튼,강조색}=props;
 return <AbsoluteFill>
  <Rise bounce y={70} delay={0.15} style={{position:'absolute',left:128,top:270,fontSize:92,fontWeight:900,letterSpacing:-4,whiteSpace:'nowrap'}}>{제품첫줄} {제품둘째줄}</Rise>
  <Rise delay={0.15} style={{position:'absolute',left:128,top:424,fontSize:72,fontWeight:700,color:SOFT,whiteSpace:'nowrap'}}>{할인율}% 할인 <span style={{color:'white',fontWeight:900,marginLeft:12}}>{won(salePrice(props))}</span></Rise>
  <Rise delay={0.35} style={{position:'absolute',left:128,top:630}}><div style={{background:강조색,color:INK,borderRadius:110,padding:'34px 76px 46px',fontSize:92,fontWeight:900,letterSpacing:-3,whiteSpace:'nowrap',transformOrigin:'center',scale:1+0.025*Math.sin(frame%30/30*Math.PI*2)}}>{버튼}<span style={{display:'inline-block',marginLeft:28,translate:`${6*Math.sin(frame%30/30*Math.PI*2)}px 0px`}}>→</span></div></Rise>
 </AbsoluteFill>;
}

export function ProductPromoVideo(props:Props){
 const {fps}=useVideoConfig();
 return <AbsoluteFill style={{background:'radial-gradient(circle at 76% 50%,#14506A 0%,#0A2636 62%)',color:'white',fontFamily:FONT}}>
  <Jar {...props}/>
  <TransitionSeries>
   <TransitionSeries.Sequence name="1 제품 소개" durationInFrames={3*fps+FADE}><Hero {...props}/></TransitionSeries.Sequence>
   <TransitionSeries.Transition presentation={fade({shouldFadeOutExitingScene:true})} timing={linearTiming({durationInFrames:FADE})}/>
   <TransitionSeries.Sequence name="2 핵심 포인트" durationInFrames={5*fps+FADE}><Points {...props}/></TransitionSeries.Sequence>
   <TransitionSeries.Transition presentation={fade({shouldFadeOutExitingScene:true})} timing={linearTiming({durationInFrames:FADE})}/>
   <TransitionSeries.Sequence name="3 할인 가격" durationInFrames={4*fps+FADE}><Price {...props}/></TransitionSeries.Sequence>
   <TransitionSeries.Transition presentation={fade({shouldFadeOutExitingScene:true})} timing={linearTiming({durationInFrames:FADE})}/>
   <TransitionSeries.Sequence name="4 주문 버튼" durationInFrames={3*fps}><Order {...props}/></TransitionSeries.Sequence>
  </TransitionSeries>
 </AbsoluteFill>;
}

export function ProductPromo(){
 return <Composition
  id="ProductPromoBasic"
  component={ProductPromoVideo}
  schema={schema}
  durationInFrames={450}
  fps={30}
  width={1920}
  height={1080}
  defaultProps={{
   제품첫줄:'데일리',
   제품둘째줄:'수분 크림',
   포인트:['24시간 보습','민감성 테스트 완료','식물 유래 성분'],
   정가:29000,
   할인율:30,
   버튼:'지금 주문하기',
   강조색:'#FFD43B',
  }}
 />;
}