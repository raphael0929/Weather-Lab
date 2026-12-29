import React from 'react';
import {AbsoluteFill,Composition,interpolate,Sequence,spring,useCurrentFrame,useVideoConfig} from 'remotion';
import {zColor} from '@remotion/zod-types';
import {z} from 'zod';
import {Caption,DarkBack,Ghost,Progress} from './NewsReel.tsx';

// Studio 오른쪽 입력칸에 이 이름 그대로 표시된다.
export const schema=z.object({
 후킹첫줄:z.string(),
 후킹강조:z.string(),
 후킹나머지:z.string(),
 본문윗줄:z.string(),
 본문아랫줄:z.string(),
 버튼:z.string(),
 강조색:zColor(),
});
type Props=z.infer<typeof schema>;

const INK='#0E1A2B';
const FONT='"Noto Sans KR","Malgun Gothic","Apple SD Gothic Neo",sans-serif';
const SHADOW='0 4px 16px rgba(0,0,0,.65)';
const clamp={extrapolateLeft:'clamp',extrapolateRight:'clamp'} as const;
const center:React.CSSProperties={position:'absolute',left:72,right:72,textAlign:'center',wordBreak:'keep-all'};

// 0프레임부터 완성된 화면이다.
function Hook({후킹첫줄,후킹강조,후킹나머지,강조색}:Props){
 const frame=useCurrentFrame();
 return <AbsoluteFill style={{background:'linear-gradient(#2A3263 0%,#2B2162 48%,#7A35DC 100%)'}}>
  <Ghost text={후킹강조} top={1060} size={440}/>
  <div style={{...center,top:640,fontSize:132,fontWeight:900,lineHeight:1.35,letterSpacing:-5,textShadow:SHADOW}}>
   <div>{후킹첫줄}</div>
   <div style={{marginTop:10}}><span style={{display:'inline-block',background:강조색,color:INK,borderRadius:26,padding:'0 26px 10px',marginRight:14,textShadow:'none',scale:interpolate(frame,[12,20,32],[1,1.1,1],clamp)}}>{후킹강조}</span>{후킹나머지}</div>
  </div>
 </AbsoluteFill>;
}

function BigWord({text,color}:{text:string;color:string}){
 const frame=useCurrentFrame();
 const {fps}=useVideoConfig();
 const pop=spring({frame,fps,config:{damping:12}});
 return <div style={{...center,top:820}}><span style={{display:'inline-block',background:color,color:INK,borderRadius:30,padding:'10px 48px 26px',fontSize:150,fontWeight:900,letterSpacing:-6,whiteSpace:'nowrap',scale:interpolate(pop,[0,1],[0.8,1])}}>{text}</span></div>;
}

function Button({버튼,강조색}:Props){
 const frame=useCurrentFrame();
 const {fps}=useVideoConfig();
 const p=spring({frame,fps,config:{damping:14}});
 return <div style={{...center,top:860,scale:interpolate(p,[0,1],[0.7,1])}}><span style={{display:'inline-block',background:강조색,color:INK,borderRadius:120,padding:'34px 84px 46px',fontSize:96,fontWeight:900,letterSpacing:-3,whiteSpace:'nowrap',scale:interpolate(frame%30,[0,8,20],[1,1.07,1],clamp)}}>{버튼}</span></div>;
}

// 마지막 6프레임 동안 첫 화면을 겹쳐 반복 재생이 이어지게 한다.
function LoopBack(props:Props){
 const frame=useCurrentFrame();
 const {durationInFrames}=useVideoConfig();
 return <AbsoluteFill style={{opacity:interpolate(frame,[0,durationInFrames-1],[0,1],clamp)}}><Hook {...props}/></AbsoluteFill>;
}

export function ReelsCaptionVideo(props:Props){
 const {fps}=useVideoConfig();
 const {본문윗줄,본문아랫줄,강조색}=props;
 const words=`${본문윗줄} ${본문아랫줄}`.split(/\s+/).filter(Boolean);
 const last=words[words.length-1]??'';
 const step=(i:number)=>Math.round(i*3*fps/words.length);
 return <AbsoluteFill style={{background:'#171436',color:'white',fontFamily:FONT}}>
  <DarkBack/>
  <Sequence name="1 후킹" durationInFrames={3*fps}><Hook {...props}/></Sequence>
  <Sequence name="2 본문 자막" from={3*fps} durationInFrames={4*fps}><Caption 윗줄={본문윗줄} 아랫줄={본문아랫줄} 배경글자="핵심" 강조색={강조색}/></Sequence>
  {words.map((word,i)=><Sequence key={i} name={`3 큰 단어 ${i+1}`} from={7*fps+step(i)} durationInFrames={step(i+1)-step(i)}><BigWord text={word} color={강조색}/></Sequence>)}
  <Sequence name="4 본문 다시" from={10*fps} durationInFrames={3*fps}><Caption 윗줄={본문윗줄} 아랫줄={본문아랫줄} 배경글자={last.slice(0,2)} 강조색={강조색}/></Sequence>
  <Sequence name="5 버튼" from={13*fps} durationInFrames={2*fps}><Button {...props}/></Sequence>
  <Sequence name="처음으로 연결" from={15*fps-6} durationInFrames={6}><LoopBack {...props}/></Sequence>
  <Progress color={강조색}/>
 </AbsoluteFill>;
}

export function ReelsCaption(){
 return <Composition
  id="ReelsCaption"
  component={ReelsCaptionVideo}
  schema={schema}
  durationInFrames={450}
  fps={30}
  width={1080}
  height={1920}
  defaultProps={{
   후킹첫줄:'왜 이 영상,',
   후킹강조:'3초',
   후킹나머지:'면 끝?',
   본문윗줄:'오늘의 핵심은',
   본문아랫줄:'자막입니다',
   버튼:'저장 · 팔로우',
   강조색:'#FFD43B',
  }}
 />;
}