import React from 'react';
import {AbsoluteFill,Composition,Easing,interpolate,Sequence,spring,useCurrentFrame,useVideoConfig} from 'remotion';
import {linearTiming,TransitionSeries} from '@remotion/transitions';
import {fade} from '@remotion/transitions/fade';
import {zColor} from '@remotion/zod-types';
import {z} from 'zod';
import {NumberWheel} from './NumberWheel.tsx';

// Studio 오른쪽 입력칸에 이 이름 그대로 표시된다.
export const schema=z.object({
 꼭지:z.string(),
 헤드라인:z.string(),
 강조:z.string(),
 서브:z.string(),
 카드:z.array(z.object({이름:z.string(),부호:z.string(),값:z.number(),단위:z.string(),설명:z.string()})),
 요점:z.array(z.string()),
 출처:z.array(z.string()),
 포인트색:zColor(),
});
type Props=z.infer<typeof schema>;

const FADE=10; // 장면 전환 길이(프레임)
const NAVY='#0B1526';
const PANEL='#213A66';
const SOFT='#B8C8E6';
const FONT='"Noto Sans KR","Malgun Gothic","Apple SD Gothic Neo",sans-serif';
const clamp={extrapolateLeft:'clamp',extrapolateRight:'clamp'} as const;

function Scene({children}:{children:React.ReactNode}){
 const frame=useCurrentFrame();
 const {durationInFrames}=useVideoConfig();
 return <AbsoluteFill style={{opacity:interpolate(frame,[durationInFrames-FADE,durationInFrames-1],[1,0],clamp)}}>{children}</AbsoluteFill>;
}

// bounce를 켜면 제목처럼 통통 튀며 나타난다.
function Rise({delay=0,x=0,y=48,bounce=false,style,children}:{delay?:number;bounce?:boolean;x?:number;y?:number;style?:React.CSSProperties;children:React.ReactNode}){
 const frame=useCurrentFrame();
 const {fps}=useVideoConfig();
 const p=spring({frame:frame-delay*fps,fps,config:{damping:bounce?11:200},durationInFrames:bounce?undefined:Math.round(0.7*fps)});
 return <div style={{...style,opacity:p,translate:`${(1-p)*x}px ${(1-p)*y}px`}}>{children}</div>;
}

function Bar({delay=0,color,style}:{delay?:number;color:string;style:React.CSSProperties}){
 const frame=useCurrentFrame();
 const {fps}=useVideoConfig();
 return <div style={{position:'absolute',background:color,transformOrigin:'left',...style,scale:`${interpolate(frame,[delay*fps,(delay+0.6)*fps],[0,1],{...clamp,easing:Easing.out(Easing.cubic)})} 1`}}/>;
}

function Backdrop(){
 return <AbsoluteFill style={{background:`radial-gradient(circle at 78% 30%,#1A3158 0%,${NAVY} 62%)`}}>
  <svg viewBox="0 0 1920 1080" style={{position:'absolute',inset:0}}>
   {Array.from({length:15},(_,i)=><line key={'v'+i} x1={(i+1)*120} x2={(i+1)*120} y1="0" y2="1080" stroke="white" opacity=".035"/>)}
   {Array.from({length:8},(_,i)=><line key={'h'+i} y1={(i+1)*120} y2={(i+1)*120} x1="0" x2="1920" stroke="white" opacity=".035"/>)}
  </svg>
 </AbsoluteFill>;
}

function Chip({color}:{color:string}){
 const frame=useCurrentFrame();
 const {fps}=useVideoConfig();
 const draw=interpolate(frame,[0.3*fps,1.5*fps],[1,0],{...clamp,easing:Easing.out(Easing.cubic)});
 const pins=[-105,-35,35,105];
 return <svg viewBox="-260 -260 520 520" width="520" height="520" style={{position:'absolute',right:110,top:230}}>
  {[0,90,180,270].map((r)=><g key={r} transform={`rotate(${r})`}>{pins.map((p,i)=><g key={p}>
   <path d={`M${p} -150V-${205+(i%2)*32}`} stroke={SOFT} strokeWidth="8" strokeLinecap="round" fill="none" pathLength={1} strokeDasharray={1} strokeDashoffset={draw} opacity={draw>0.98?0:0.55}/>
   <circle cx={p} cy={-(205+(i%2)*32)} r="10" fill={color} opacity={(1-draw)*(0.55+0.45*Math.sin(frame/9+i+r))}/>
  </g>)}</g>)}
  <rect x="-150" y="-150" width="300" height="300" rx="28" fill={PANEL} stroke={SOFT} strokeWidth="6"/>
  <rect x="-96" y="-96" width="192" height="192" rx="16" fill={color}/>
  <text x="0" y="33" textAnchor="middle" fontFamily={FONT} fontSize="94" fontWeight="900" fill="white">AI</text>
 </svg>;
}

function Opening({꼭지,포인트색}:Props){
 return <AbsoluteFill>
  <Bar color={포인트색} style={{left:0,top:392,width:128,height:296}}/>
  <Rise bounce delay={0.15} x={-90} y={0} style={{position:'absolute',left:192,top:372,fontSize:176,fontWeight:900,letterSpacing:-6,lineHeight:1.2}}>뉴스 브리핑</Rise>
  <Rise delay={0.45} x={-60} y={0} style={{position:'absolute',left:200,top:608,fontSize:56,fontWeight:700,color:SOFT}}>{꼭지}</Rise>
 </AbsoluteFill>;
}

function Headline({헤드라인,강조,서브,포인트색}:Props){
 const at=강조?헤드라인.indexOf(강조):-1;
 const before=at<0?헤드라인:헤드라인.slice(0,at).trim();
 const after=at<0?'':헤드라인.slice(at+강조.length).trim();
 return <AbsoluteFill>
  <Chip color={포인트색}/>
  <div style={{position:'absolute',left:128,top:236,width:1130,fontSize:136,fontWeight:900,letterSpacing:-5,lineHeight:1.25,wordBreak:'keep-all'}}>
   <Rise bounce delay={0.15}>{before}</Rise>
   {at>=0?<Rise bounce delay={0.4} style={{marginTop:18}}><span style={{display:'inline-block',background:포인트색,padding:'0 34px 8px',borderRadius:10}}>{강조}</span>{after?' '+after:''}</Rise>:null}
  </div>
  <Rise delay={1} style={{position:'absolute',left:128,top:676,width:1130,fontSize:52,fontWeight:700,color:'#E4ECFA',wordBreak:'keep-all',lineHeight:1.4}}>{서브}</Rise>
 </AbsoluteFill>;
}

function SceneTitle({color,children}:{color:string;children:React.ReactNode}){
 return <>
  <Bar color={color} style={{left:128,top:122,width:72,height:12}}/>
  <Rise bounce delay={0.15} style={{position:'absolute',left:128,top:146,fontSize:72,fontWeight:900,letterSpacing:-2}}>{children}</Rise>
 </>;
}

function CountUp({value,delay}:{value:number;delay:number}){
 const {fps}=useVideoConfig();
 const digits=(String(value).split('.')[1]??'').length;
 return <NumberWheel text={value.toLocaleString('ko-KR',{minimumFractionDigits:digits,maximumFractionDigits:digits})} start={delay*fps} seconds={1.4}/>;
}

function Cards({카드,포인트색}:Props){
 return <AbsoluteFill>
  <SceneTitle color={포인트색}>핵심 수치</SceneTitle>
  <div style={{position:'absolute',left:128,right:128,top:310,height:500,display:'flex',gap:40}}>
   {카드.map((c,i)=><Rise key={i} delay={0.2+i*0.3} y={70} style={{flex:1,background:PANEL,borderRadius:20,borderTop:`12px solid ${포인트색}`,padding:'48px 44px',boxSizing:'border-box',display:'flex',flexDirection:'column',justifyContent:'space-between'}}>
    <div style={{fontSize:42,fontWeight:700,color:SOFT}}>{c.이름}</div>
    <div style={{whiteSpace:'nowrap',fontWeight:900,fontVariantNumeric:'tabular-nums'}}><span style={{fontSize:172,letterSpacing:-6,lineHeight:1}}>{c.부호}<CountUp value={c.값} delay={0.4+i*0.3}/></span><span style={{fontSize:58,marginLeft:16}}>{c.단위}</span></div>
    <div style={{fontSize:36,fontWeight:700,color:'#E4ECFA'}}>{c.설명}</div>
   </Rise>)}
  </div>
 </AbsoluteFill>;
}

function Points({요점,포인트색}:Props){
 const frame=useCurrentFrame();
 const {fps}=useVideoConfig();
 return <AbsoluteFill>
  <SceneTitle color={포인트색}>한눈에 정리</SceneTitle>
  <div style={{position:'absolute',left:128,right:128,top:310,height:500,display:'flex',flexDirection:'column',gap:28}}>
   {요점.map((text,i)=>{
    const next=(0.2+(i+1)*1.3)*fps;
    const dim=i<요점.length-1?interpolate(frame,[next,next+10,4.6*fps,4.6*fps+12],[1,0.5,0.5,1],clamp):1;
    return <Rise key={i} delay={0.2+i*1.3} x={-80} y={0} style={{flex:1}}>
     <div style={{height:'100%',boxSizing:'border-box',display:'flex',alignItems:'center',gap:44,background:PANEL,borderRadius:16,padding:'0 48px',opacity:dim}}>
      <div style={{fontSize:60,fontWeight:900,color:'white',background:포인트색,borderRadius:12,width:92,height:92,display:'flex',alignItems:'center',justifyContent:'center'}}>{i+1}</div>
      <div style={{fontSize:62,fontWeight:700,letterSpacing:-1,wordBreak:'keep-all'}}>{text}</div>
     </div>
    </Rise>;
   })}
  </div>
 </AbsoluteFill>;
}

function LowerThird({꼭지,출처,포인트색}:Props){
 return <Scene>
  <Rise y={60} style={{position:'absolute',left:128,right:128,bottom:72,height:88,background:'rgba(14,27,46,.94)',borderLeft:`8px solid ${포인트색}`,boxSizing:'border-box',display:'flex',alignItems:'center',justifyContent:'space-between',padding:'0 36px',fontWeight:700}}>
   <div style={{fontSize:34}}><span style={{fontWeight:900}}>뉴스 브리핑</span><span style={{color:SOFT,marginLeft:28}}>{꼭지}</span></div>
   <div style={{fontSize:28,color:SOFT}}>출처 · {출처.join(' · ')}</div>
  </Rise>
 </Scene>;
}

function SourceEnd({헤드라인,출처,포인트색}:Props){
 const frame=useCurrentFrame();
 const {durationInFrames}=useVideoConfig();
 return <AbsoluteFill style={{opacity:interpolate(frame,[durationInFrames-12,durationInFrames-1],[1,0],clamp)}}>
  <Rise style={{position:'absolute',left:128,right:128,top:300,textAlign:'center',fontSize:64,fontWeight:700,color:SOFT,wordBreak:'keep-all'}}>{헤드라인}</Rise>
  <Bar delay={0.2} color={포인트색} style={{left:900,top:430,width:120,height:12}}/>
  <Rise bounce delay={0.35} style={{position:'absolute',left:128,right:128,top:490,textAlign:'center',fontWeight:900}}>
   <div style={{fontSize:44,fontWeight:700,color:SOFT}}>출처</div>
   <div style={{fontSize:92,letterSpacing:-2,marginTop:12,wordBreak:'keep-all'}}>{출처.join(' · ')}</div>
  </Rise>
 </AbsoluteFill>;
}

export function NewsBriefVideo(props:Props){
 const {fps}=useVideoConfig();
 return <AbsoluteFill style={{background:NAVY,color:'white',fontFamily:FONT}}>
  <Backdrop/>
  <TransitionSeries>
   <TransitionSeries.Sequence name="1 오프닝" durationInFrames={2.5*fps+FADE}><Opening {...props}/></TransitionSeries.Sequence>
   <TransitionSeries.Transition presentation={fade({shouldFadeOutExitingScene:true})} timing={linearTiming({durationInFrames:FADE})}/>
   <TransitionSeries.Sequence name="2 헤드라인" durationInFrames={5.5*fps+FADE}><Headline {...props}/></TransitionSeries.Sequence>
   <TransitionSeries.Transition presentation={fade({shouldFadeOutExitingScene:true})} timing={linearTiming({durationInFrames:FADE})}/>
   <TransitionSeries.Sequence name="3 핵심 수치" durationInFrames={6*fps+FADE}><Cards {...props}/></TransitionSeries.Sequence>
   <TransitionSeries.Transition presentation={fade({shouldFadeOutExitingScene:true})} timing={linearTiming({durationInFrames:FADE})}/>
   <TransitionSeries.Sequence name="4 정리" durationInFrames={6*fps+FADE}><Points {...props}/></TransitionSeries.Sequence>
   <TransitionSeries.Transition presentation={fade({shouldFadeOutExitingScene:true})} timing={linearTiming({durationInFrames:FADE})}/>
   <TransitionSeries.Sequence name="5 출처" durationInFrames={4*fps}><SourceEnd {...props}/></TransitionSeries.Sequence>
  </TransitionSeries>
  <Sequence name="하단 자막 바" from={2.5*fps} durationInFrames={17.5*fps+FADE}><LowerThird {...props}/></Sequence>
 </AbsoluteFill>;
}

export function NewsBrief(){
 return <Composition
  id="NewsBrief"
  component={NewsBriefVideo}
  schema={schema}
  durationInFrames={720}
  fps={30}
  width={1920}
  height={1080}
  defaultProps={{
   꼭지:'12월 1~20일 수출 동향',
   헤드라인:'AI 반도체 수출 역대 최대',
   강조:'역대 최대',
   서브:'12월 1~20일 87억 달러 · 전년 대비 +21%',
   카드:[
    {이름:'수출액',부호:'',값:87,단위:'억 달러',설명:'12월 1~20일'},
    {이름:'증가율',부호:'+',값:21,단위:'%',설명:'전년 대비'},
    {이름:'역대 순위',부호:'',값:1,단위:'위',설명:'역대 최대 실적'},
   ],
   요점:['12월 1~20일 수출액 87억 달러','전년 대비 21% 증가','AI 반도체 수출 역대 최대'],
   출처:['산업통상자원부','관세청'],
   포인트색:'#E0423A',
  }}
 />;
}