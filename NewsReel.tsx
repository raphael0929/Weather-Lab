import React from 'react';
import {AbsoluteFill,Composition,Easing,interpolate,Sequence,spring,useCurrentFrame,useVideoConfig} from 'remotion';
import {zColor} from '@remotion/zod-types';
import {z} from 'zod';
import {NumberWheel} from './NumberWheel.tsx';

// Studio 오른쪽 입력칸에 이 이름 그대로 표시된다.
export const schema=z.object({
 머리말:z.string(),
 후킹첫줄:z.string(),
 후킹강조:z.string(),
 후킹배경글자:z.string(),
 후킹알약:z.string(),
 자막:z.array(z.object({윗줄:z.string(),아랫줄:z.string(),배경글자:z.string()})).min(1),
 정리작은글:z.string(),
 정리큰글:z.string(),
 버튼:z.string(),
 출처:z.string(),
 강조색:zColor(),
});
type Props=z.infer<typeof schema>;

const INK='#0E1A2B';
const FONT='"Noto Sans KR","Malgun Gothic","Apple SD Gothic Neo",sans-serif';
const SHADOW='0 4px 16px rgba(0,0,0,.65)';
const clamp={extrapolateLeft:'clamp',extrapolateRight:'clamp'} as const;
// 위 220px, 아래 320px은 앱 버튼에 가려지므로 글자를 두지 않는다.
const HOOK=3, CAPTIONS=9, PAYOFF=1.5, CTA=1.5;

const center:React.CSSProperties={position:'absolute',left:72,right:72,textAlign:'center',wordBreak:'keep-all'};

export function Ghost({text,top,size}:{text:string;top:number;size:number}){
 return <div style={{position:'absolute',left:0,right:0,top,textAlign:'center',fontSize:size,fontWeight:900,lineHeight:1,letterSpacing:-10,color:'white',opacity:0.09,whiteSpace:'nowrap'}}>{text}</div>;
}

// 0프레임부터 완성된 화면. 마지막에 다시 겹쳐서 반복 재생이 이어지게 한다.
function Hook({머리말,후킹첫줄,후킹강조,후킹배경글자,후킹알약,강조색}:Props){
 const frame=useCurrentFrame();
 return <AbsoluteFill style={{background:'linear-gradient(#2A3263 0%,#2B2162 48%,#7A35DC 100%)'}}>
  <Ghost text={후킹배경글자} top={960} size={440}/>
  <div style={{...center,top:560,fontSize:48,fontWeight:700,letterSpacing:4,color:'#C9C4F5'}}>{머리말}</div>
  <div style={{...center,top:680,fontSize:116,fontWeight:900,lineHeight:1.3,letterSpacing:-4,textShadow:SHADOW}}>{후킹첫줄}</div>
  <div style={{...center,top:856}}>
   <span style={{display:'inline-block',background:강조색,color:INK,fontSize:136,fontWeight:900,letterSpacing:-5,lineHeight:1.2,padding:'4px 40px 14px',borderRadius:26,scale:interpolate(frame,[12,20,32],[1,1.08,1],{...clamp,easing:Easing.inOut(Easing.quad)})}}>{후킹강조}</span>
  </div>
  <div style={{...center,top:1440}}><span style={{display:'inline-block',background:'rgba(14,16,42,.82)',borderRadius:50,padding:'16px 40px 20px',fontSize:46,fontWeight:700}}>{후킹알약}</span></div>
 </AbsoluteFill>;
}

export function DarkBack(){
 return <AbsoluteFill style={{background:'linear-gradient(#1A1C46 0%,#171436 50%,#33246F 100%)'}}/>;
}

export function Caption({윗줄,아랫줄,배경글자,강조색}:{윗줄:string;아랫줄:string;배경글자:string;강조색:string}){
 const frame=useCurrentFrame();
 const {fps,durationInFrames}=useVideoConfig();
 const lines=[윗줄,아랫줄].map((line)=>line.split(/\s+/).filter(Boolean));
 const words=lines.flat();
 // 글자 수에 비례해 단어마다 강조 시간을 나눈다. 한 번에 한 단어만 켜진다.
 const weights=words.map((word)=>word.length+2);
 const total=weights.reduce((a,b)=>a+b,0);
 const starts=weights.map((_,i)=>weights.slice(0,i).reduce((a,b)=>a+b,0)/total*durationInFrames);
 let index=-1;
 return <AbsoluteFill>
  <AbsoluteFill style={{opacity:interpolate(frame,[0,8],[0,1],clamp),translate:`0px ${interpolate(frame,[0,14],[40,0],{...clamp,easing:Easing.out(Easing.cubic)})}px`}}><Ghost text={배경글자} top={600} size={330}/></AbsoluteFill>
  <div style={{position:'absolute',left:72,right:72,top:1090,display:'flex',flexDirection:'column',gap:22}}>
   {lines.map((line,row)=><div key={row} style={{display:'flex',justifyContent:'center',gap:12,whiteSpace:'nowrap'}}>
    {line.map((word)=>{
     index++;
     const start=starts[index];
     const end=starts[index+1]??durationInFrames;
     const on=frame>=start&&frame<end;
     const pop=spring({frame:frame-start,fps,config:{damping:12}});
     return <span key={index} style={{fontSize:76,fontWeight:900,lineHeight:1.25,letterSpacing:-2,borderRadius:16,padding:'2px 16px 8px',color:on?INK:'white',background:on?강조색:'transparent',scale:on?interpolate(pop,[0,1],[0.94,1.08],{extrapolateRight:'clamp'}):1,textShadow:on?'none':SHADOW}}>{word}</span>;
    })}
   </div>)}
  </div>
 </AbsoluteFill>;
}

function Payoff({정리작은글,정리큰글,강조색}:Props){
 const frame=useCurrentFrame();
 const {fps}=useVideoConfig();
 const p=spring({frame,fps,config:{damping:200},durationInFrames:Math.round(0.4*fps)});
 return <AbsoluteFill style={{opacity:p,translate:`0px ${(1-p)*70}px`}}>
  <div style={{...center,top:730,fontSize:60,fontWeight:700,color:'#C9C4F5'}}>{정리작은글}</div>
  <div style={{...center,top:830,fontSize:176,fontWeight:900,letterSpacing:-7,lineHeight:1.25,color:강조색,textShadow:SHADOW,whiteSpace:'nowrap'}}><NumberWheel text={정리큰글} start={3} seconds={0.9}/></div>
 </AbsoluteFill>;
}

function Closing({후킹첫줄,후킹강조,버튼,출처,강조색}:Props){
 const frame=useCurrentFrame();
 return <AbsoluteFill>
  <div style={{...center,top:700,fontSize:84,fontWeight:900,lineHeight:1.35,letterSpacing:-3,textShadow:SHADOW}}>{후킹첫줄}<br/>{후킹강조}</div>
  <div style={{...center,top:1040}}><span style={{display:'inline-block',background:강조색,color:INK,borderRadius:80,padding:'22px 64px 30px',fontSize:68,fontWeight:900,scale:interpolate(frame%30,[0,8,20],[1,1.07,1],clamp)}}>{버튼}</span></div>
  <div style={{...center,top:1300,fontSize:42,fontWeight:700}}>출처 · {출처}</div>
 </AbsoluteFill>;
}

export function Progress({color}:{color:string}){
 const frame=useCurrentFrame();
 const {durationInFrames}=useVideoConfig();
 return <div style={{position:'absolute',left:72,right:72,top:232,height:12,borderRadius:6,background:'rgba(255,255,255,.22)',overflow:'hidden'}}>
  <div style={{height:'100%',width:`${interpolate(frame,[0,durationInFrames-1],[0,100],clamp)}%`,background:color,borderRadius:6}}/>
 </div>;
}

// 9프레임 동안은 강조 상자가 움직이기 전이라 첫 화면과 똑같다.
function LoopBack(props:Props){
 const frame=useCurrentFrame();
 const {durationInFrames}=useVideoConfig();
 return <AbsoluteFill style={{opacity:interpolate(frame,[0,durationInFrames-1],[0,1],clamp)}}><Hook {...props}/></AbsoluteFill>;
}

export function NewsReelVideo(props:Props){
 const {fps}=useVideoConfig();
 const each=CAPTIONS*fps/props.자막.length;
 return <AbsoluteFill style={{background:'#171436',color:'white',fontFamily:FONT}}>
  <DarkBack/>
  <Sequence name="1 후킹" durationInFrames={HOOK*fps}><Hook {...props}/></Sequence>
  {props.자막.map((c,i)=>{
   const from=Math.round(i*each);
   return <Sequence key={i} name={`2 자막 ${i+1}`} from={HOOK*fps+from} durationInFrames={Math.round((i+1)*each)-from}><Caption {...c} 강조색={props.강조색}/></Sequence>;
  })}
  <Sequence name="출처 표시" from={HOOK*fps} durationInFrames={(CAPTIONS+PAYOFF)*fps}><div style={{...center,top:1480,fontSize:36,fontWeight:700,color:'#F3DD9A'}}>출처 · {props.출처}</div></Sequence>
  <Sequence name="3 한 줄 정리" from={(HOOK+CAPTIONS)*fps} durationInFrames={PAYOFF*fps}><Payoff {...props}/></Sequence>
  <Sequence name="4 마무리" from={(HOOK+CAPTIONS+PAYOFF)*fps} durationInFrames={CTA*fps}><Closing {...props}/></Sequence>
  <Sequence name="처음으로 연결" from={15*fps-9} durationInFrames={9}><LoopBack {...props}/></Sequence>
  <Progress color={props.강조색}/>
 </AbsoluteFill>;
}

export function NewsReel(){
 return <Composition
  id="NewsReel"
  component={NewsReelVideo}
  schema={schema}
  durationInFrames={450}
  fps={30}
  width={1080}
  height={1920}
  defaultProps={{
   머리말:'오늘의 수출 뉴스',
   후킹첫줄:'AI 반도체 수출',
   후킹강조:'역대 최대',
   후킹배경글자:'AI',
   후킹알약:'12월 1~20일 기준',
   자막:[
    {윗줄:'12월 1~20일',아랫줄:'수출액 87억 달러',배경글자:'87억'},
    {윗줄:'전년 대비',아랫줄:'21% 늘었습니다',배경글자:'+21%'},
    {윗줄:'AI 반도체 수출',아랫줄:'역대 최대입니다',배경글자:'최대'},
   ],
   정리작은글:'87억 달러, 전년 대비',
   정리큰글:'+21%',
   버튼:'저장 · 팔로우',
   출처:'산업통상자원부 · 관세청',
   강조색:'#FFD43B',
  }}
 />;
}