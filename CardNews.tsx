import React from 'react';
import {AbsoluteFill,Composition,Easing,interpolate,spring,useCurrentFrame,useVideoConfig} from 'remotion';
import {linearTiming,TransitionSeries} from '@remotion/transitions';
import {fade} from '@remotion/transitions/fade';
import {zColor} from '@remotion/zod-types';
import {z} from 'zod';

// Studio 오른쪽 입력칸에 이 이름 그대로 표시된다.
export const schema=z.object({
 표지제목첫줄:z.string(),
 표지제목둘째줄:z.string(),
 표지부제:z.string(),
 본문:z.array(z.object({제목:z.string(),불릿1:z.string(),불릿2:z.string(),그림:z.enum(['장소','타이머','달력','메모'])})).min(1),
 마무리문구:z.string(),
 마무리버튼:z.string(),
 기본색:zColor(),
 강조색:zColor(),
});
type Props=z.infer<typeof schema>;

const CARD=90; // 장당 3초
const FADE=10; // 전환 10프레임(약 0.33초)
const PAPER='#F6F1E7';
const INK='#0E1A2B';
const FONT='"Noto Sans KR","Malgun Gothic","Apple SD Gothic Neo",sans-serif';
const clamp={extrapolateLeft:'clamp',extrapolateRight:'clamp'} as const;
const ease=(frame:number,from:number,to:number)=>interpolate(frame,[from,to],[0,1],{...clamp,easing:Easing.out(Easing.cubic)});

// 겹치는 동안 앞 장 글자와 섞이지 않도록 글자는 전환 중반부터 나타난다.
// bounce를 켜면 제목처럼 통통 튀며 나타난다.
function Rise({delay=0,bounce=false,style,children}:{delay?:number;bounce?:boolean;style?:React.CSSProperties;children:React.ReactNode}){
 const frame=useCurrentFrame();
 const {fps}=useVideoConfig();
 const p=spring({frame:frame-delay,fps,config:{damping:bounce?11:200},durationInFrames:bounce?undefined:16});
 return <div style={{...style,opacity:p,translate:`0px ${(1-p)*(bounce?56:28)}px`}}>{children}</div>;
}

function Frame({index,total,dark,color,accent,children}:{index:number;total:number;dark?:boolean;color:string;accent:string;children:React.ReactNode}){
 const frame=useCurrentFrame();
 return <AbsoluteFill style={{background:dark?color:PAPER,color:dark?'white':INK,fontFamily:FONT,wordBreak:'keep-all'}}>
  <div style={{position:'absolute',left:72,right:72,top:60,display:'flex',gap:12}}>
   {Array.from({length:total},(_,i)=><div key={i} style={{flex:1,height:12,borderRadius:6,overflow:'hidden',background:dark?'rgba(255,255,255,.28)':'rgba(14,26,43,.14)'}}>
    <div style={{height:'100%',borderRadius:6,background:dark?accent:color,width:`${i<index?100:i===index?interpolate(frame,[0,CARD-FADE],[0,100],clamp):0}%`}}/>
   </div>)}
  </div>
  {children}
  <div style={{position:'absolute',right:72,bottom:56,fontSize:32,fontWeight:700,fontVariantNumeric:'tabular-nums',opacity:0.75}}>{String(index+1).padStart(2,'0')} / {String(total).padStart(2,'0')}</div>
 </AbsoluteFill>;
}

function Dial({x,y,r,progress,track,color,children}:{x:number;y:number;r:number;progress:number;track:string;color:string;children?:React.ReactNode}){
 return <g transform={`translate(${x} ${y})`}>
  <circle r={r} fill="none" stroke={track} strokeWidth={r*0.18}/>
  <circle r={r} fill="none" stroke={color} strokeWidth={r*0.18} strokeLinecap="round" pathLength={1} strokeDasharray={1} strokeDashoffset={1-progress} opacity={progress>0?1:0} transform="rotate(-90)"/>
  {children}
 </g>;
}

function Art({kind,color,accent}:{kind:Props['본문'][number]['그림'];color:string;accent:string}){
 const frame=useCurrentFrame();
 const p=ease(frame,24,52);
 return <svg viewBox="0 0 936 330" width="936" height="330" style={{position:'absolute',left:72,top:610}}>
  <rect width="936" height="330" rx="32" fill={color} opacity=".12"/>
  {kind==='장소'?<g>
   <rect x="218" y="238" width="500" height="18" rx="9" fill={INK}/><rect x="262" y="256" width="16" height="74" fill={INK}/><rect x="658" y="256" width="16" height="74" fill={INK}/>
   <g opacity={p}><rect x="300" y="206" width="190" height="32" rx="6" fill={color}/><rect x="316" y="174" width="160" height="32" rx="6" fill={accent}/></g>
   <g transform={`translate(590 ${interpolate(p,[0,1],[60,232])})`} opacity={p}><path d="M0 0C-52-62-66-84-66-116A66 66 0 0 1 66-116C66-84 52-62 0 0Z" fill={color}/><circle cy="-116" r="26" fill="white"/></g>
  </g>:null}
  {kind==='타이머'?<Dial x={468} y={165} r={112} progress={interpolate(frame,[22,78],[0,1],clamp)} track="rgba(14,26,43,.14)" color={color}><text textAnchor="middle" y="24" fontFamily={FONT} fontSize="70" fontWeight="900" fill={INK}>20분</text></Dial>:null}
  {kind==='달력'?<g>{Array.from({length:30},(_,i)=>{const x=108+(i%10)*80;const y=85+Math.floor(i/10)*80;const on=ease(frame,22+i*1.5,28+i*1.5);return <g key={i} transform={`translate(${x} ${y})`}><rect x="-30" y="-30" width="60" height="60" rx="12" fill="white"/><g transform={`scale(${on})`}><rect x="-30" y="-30" width="60" height="60" rx="12" fill={i===29?accent:color}/><path d="M-14 1L-4 12L15-11" fill="none" stroke={i===29?INK:'white'} strokeWidth="8" strokeLinecap="round" strokeLinejoin="round"/></g></g>;})}</g>:null}
  {kind==='메모'?<g>
   <rect x="248" y="40" width="440" height="250" rx="20" fill="white"/><rect x="248" y="40" width="440" height="46" rx="20" fill={color}/>
   {[0,1].map((i)=><line key={i} x1="292" x2="644" y1={212+i*42} y2={212+i*42} stroke={INK} strokeWidth="6" strokeLinecap="round" opacity=".12"/>)}
   <line x1="292" x2={292+352*ease(frame,26,62)} y1="146" y2="146" stroke={accent} strokeWidth="26" strokeLinecap="round"/>
   <g transform={`translate(${292+352*ease(frame,26,62)} 140) rotate(40)`}><rect x="-13" y="-128" width="26" height="100" fill={INK}/><path d="M-13-28H13L0 0Z" fill={INK}/></g>
  </g>:null}
 </svg>;
}

function Cover({표지제목첫줄,표지제목둘째줄,표지부제,기본색,강조색,total}:Props&{total:number}){
 const frame=useCurrentFrame();
 const {fps}=useVideoConfig();
 const p=spring({frame,fps,config:{damping:11}});
 return <Frame index={0} total={total} dark color={기본색} accent={강조색}>
  <div style={{position:'absolute',left:72,top:176,fontSize:150,fontWeight:900,letterSpacing:-7,lineHeight:1.2,translate:`0px ${(1-p)*56}px`}}><div>{표지제목첫줄}</div><div style={{color:강조색}}>{표지제목둘째줄}</div></div>
  <div style={{position:'absolute',left:76,top:566,fontSize:46,fontWeight:700}}>{표지부제}</div>
  <svg viewBox="0 0 1080 1080" style={{position:'absolute',inset:0}}><Dial x={760} y={776} r={170} progress={interpolate(frame,[6,72],[0,1/3],{...clamp,easing:Easing.inOut(Easing.cubic)})} track="rgba(255,255,255,.22)" color={강조색}>
   {Array.from({length:12},(_,i)=><line key={i} y1="-128" y2="-108" stroke="white" strokeWidth="7" strokeLinecap="round" transform={`rotate(${i*30})`} opacity=".7"/>)}
   <line y1="14" y2="-92" stroke="white" strokeWidth="14" strokeLinecap="round" transform={`rotate(${interpolate(frame,[6,72],[0,120],{...clamp,easing:Easing.inOut(Easing.cubic)})})`}/><circle r="15" fill="white"/>
  </Dial></svg>
 </Frame>;
}

function Body({item,index,total,color,accent}:{item:Props['본문'][number];index:number;total:number;color:string;accent:string}){
 return <Frame index={index} total={total} color={color} accent={accent}>
  <Rise delay={9} style={{position:'absolute',left:72,top:132}}><span style={{display:'inline-block',background:color,color:'white',borderRadius:40,padding:'8px 30px 12px',fontSize:36,fontWeight:700}}>방법 {index}</span></Rise>
  <Rise bounce delay={8} style={{position:'absolute',left:70,right:72,top:216,fontSize:92,fontWeight:900,letterSpacing:-4,lineHeight:1.25,whiteSpace:'nowrap'}}>{item.제목}</Rise>
  {[item.불릿1,item.불릿2].map((text,i)=><Rise key={i} delay={18+i*8} style={{position:'absolute',left:72,top:388+i*92,display:'flex',alignItems:'center',gap:26,fontSize:50,fontWeight:700,whiteSpace:'nowrap'}}>
   <svg viewBox="0 0 60 60" width="60" height="60"><circle cx="30" cy="30" r="30" fill={accent}/><path d="M17 31L27 41L44 21" fill="none" stroke={INK} strokeWidth="7" strokeLinecap="round" strokeLinejoin="round"/></svg>{text}
  </Rise>)}
  <Art kind={item.그림} color={color} accent={accent}/>
 </Frame>;
}

function Ending({마무리문구,마무리버튼,기본색,강조색,total}:Props&{total:number}){
 const frame=useCurrentFrame();
 const pulse=1+0.03*Math.sin(Math.max(0,frame-30)/30*Math.PI*2);
 return <Frame index={total-1} total={total} dark color={기본색} accent={강조색}>
  <Rise bounce delay={8} style={{position:'absolute',left:72,right:72,top:300,textAlign:'center',fontSize:76,fontWeight:900,letterSpacing:-3}}>{마무리문구}</Rise>
  <Rise delay={16} style={{position:'absolute',left:72,right:72,top:480,textAlign:'center'}}><span style={{display:'inline-block',background:강조색,color:INK,borderRadius:140,padding:'38px 90px 54px',fontSize:124,fontWeight:900,letterSpacing:-4,lineHeight:1.2,whiteSpace:'nowrap',scale:pulse}}>{마무리버튼}</span></Rise>
 </Frame>;
}

export function CardNewsVideo(props:Props){
 const total=props.본문.length+2;
 const cards=[
  <Cover key="cover" {...props} total={total}/>,
  ...props.본문.map((item,i)=><Body key={i} item={item} index={i+1} total={total} color={props.기본색} accent={props.강조색}/>),
  <Ending key="end" {...props} total={total}/>,
 ];
 return <AbsoluteFill style={{background:props.기본색}}><TransitionSeries>
  {cards.flatMap((card,i)=>[
   ...(i?[<TransitionSeries.Transition key={'t'+i} presentation={fade()} timing={linearTiming({durationInFrames:FADE})}/>]:[]),
   <TransitionSeries.Sequence key={'c'+i} name={`${i+1}장`} durationInFrames={CARD}>{card}</TransitionSeries.Sequence>,
  ])}
 </TransitionSeries></AbsoluteFill>;
}

export function CardNews(){
 return <Composition
  id="CardNews"
  component={CardNewsVideo}
  schema={schema}
  calculateMetadata={({props})=>({durationInFrames:(props.본문.length+2)*CARD-(props.본문.length+1)*FADE})}
  durationInFrames={490}
  fps={30}
  width={1080}
  height={1080}
  defaultProps={{
   표지제목첫줄:'하루 20분',
   표지제목둘째줄:'공부법',
   표지부제:'오늘부터 할 수 있는 4가지',
   본문:[
    {제목:'장소를 먼저 정해요',불릿1:'늘 같은 자리에 앉기',불릿2:'책상 위에는 책만 두기',그림:'장소'},
    {제목:'20분만 집중해요',불릿1:'타이머 20분 맞추기',불릿2:'휴대폰은 멀리 두기',그림:'타이머'},
    {제목:'매일 이어 가요',불릿1:'20분씩 30일이면 10시간',불릿2:'끝나면 달력에 체크하기',그림:'달력'},
    {제목:'한 줄로 정리해요',불릿1:'오늘 배운 것 한 줄 쓰기',불릿2:'다음 날 다시 읽어 보기',그림:'메모'},
   ],
   마무리문구:'오늘 20분, 시작해요',
   마무리버튼:'저장 · 공유',
   기본색:'#2F5BE0',
   강조색:'#FFD43B',
  }}
 />;
}