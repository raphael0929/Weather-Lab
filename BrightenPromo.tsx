import React from 'react';
import {AbsoluteFill,Composition,Easing,Img,interpolate,random,Sequence,spring,staticFile,useCurrentFrame,useVideoConfig} from 'remotion';
import {Audio} from '@remotion/media';
import {makeCallout} from '@remotion/shapes';
import {linearTiming,TransitionSeries} from '@remotion/transitions';
import {fade} from '@remotion/transitions/fade';
import {zColor} from '@remotion/zod-types';
import {z} from 'zod';
import {NumberWheel} from './NumberWheel.tsx';

// brighten 크림 광고. 제품 사진은 public/brighten.PNG, 예전 광고는 ProductPromoBasic이다.
const Bar=z.object({이름:z.string(),값:z.number().min(0).max(100)});
const schema=z.object({
 브랜드:z.string(),
 제품이름:z.string(),
 한마디:z.string(),
 포인트:z.array(z.object({아이콘:z.enum(['물방울','반짝임','해와 달','잎','방패','크림']),글:z.string()})).max(3),
 모델사진:z.array(z.string()).max(3),
 폴라로이드제목:z.string(),
 폴라로이드:z.array(z.object({사진:z.string(),글:z.string()})).max(3),
 보습력:z.array(Bar).min(2).max(4),
 톤업:z.array(Bar).min(2).max(5),
 차트안내:z.string(),
 정가:z.number().min(0),
 할인율:z.number().min(0).max(100),
 버튼:z.string(),
 강조색:zColor(),
 자막보이기:z.boolean(),
 자막:z.array(z.object({시작초:z.number().min(0).max(37.7).step(.1),끝초:z.number().min(0).max(37.7).step(.1),글:z.string(),음성:z.string()})),
 목소리크기:z.number().min(0).max(1).step(.05),
 읽기:z.enum(['요약','자막']),
 요약:z.array(z.object({시작초:z.number().min(0).max(37.7).step(.1),글:z.string(),음성:z.string()})),
});
type Props=z.infer<typeof schema>;
type IconName=Props['포인트'][number]['아이콘'];

const FADE=10;
const INK='#3B2A1A', SOFT='#7A6550', CREAM='#F6EDDF', CARD='#FFFBF3';
const WATER='#0E7FAE', TONE='#A8741F';
const FONT='"Noto Sans KR","Malgun Gothic","Apple SD Gothic Neo",sans-serif';
const SERIF='Georgia,"Times New Roman",serif';
const LEFT=116;
const clamp={extrapolateLeft:'clamp',extrapolateRight:'clamp'} as const;
const salePrice=(p:Props)=>Math.round(p.정가*(1-p.할인율/100)/10)*10;
const won=(n:number)=>Math.round(n).toLocaleString('ko-KR')+'원';

function Rise({delay=0,x=0,y=44,bounce=false,style,children}:{delay?:number;x?:number;y?:number;bounce?:boolean;style?:React.CSSProperties;children:React.ReactNode}){
 const frame=useCurrentFrame();
 const {fps}=useVideoConfig();
 const p=spring({frame:frame-delay*fps,fps,config:{damping:bounce?11:200},durationInFrames:bounce?undefined:Math.round(.6*fps)});
 return <div style={{...style,opacity:Math.min(1,p),translate:`${(1-p)*x}px ${(1-p)*y}px`}}>{children}</div>;
}

// 직접 그린 화장품 아이콘. 100×100 칸 안의 금색 선 그림이다.
const star=(x:number,y:number,r:number)=>`M${x} ${y-r}Q${x+r*.14} ${y-r*.14} ${x+r} ${y}Q${x+r*.14} ${y+r*.14} ${x} ${y+r}Q${x-r*.14} ${y+r*.14} ${x-r} ${y}Q${x-r*.14} ${y-r*.14} ${x} ${y-r}Z`;
const ICONS:Record<IconName,React.ReactNode>={
 '물방울':<><path d="M50 14C66 36 76 48 76 62A26 26 0 0 1 24 62C24 48 34 36 50 14Z"/><path d="M36 63A14 14 0 0 0 48 76"/></>,
 '반짝임':<><path d={star(44,54,30)}/><path d={star(76,26,14)}/><circle cx="76" cy="76" r="4"/></>,
 '해와 달':<><circle cx="38" cy="40" r="14"/><path d="M38 12V18M38 62V66M10 40H16M18 20L22 24M58 20L54 24M18 60L22 56"/><path d="M80 66A20 20 0 1 1 60 46A16 16 0 0 0 80 66Z"/></>,
 '잎':<><path d="M22 78C16 40 40 18 82 18C84 60 62 84 28 74"/><path d="M18 88C28 66 44 50 62 38"/></>,
 '방패':<><path d="M50 12L80 24V48C80 68 67 82 50 90C33 82 20 68 20 48V24Z"/><path d="M36 50L47 61L66 40"/></>,
 '크림':<><rect x="18" y="50" width="64" height="34" rx="9"/><path d="M24 50C24 38 38 40 44 34C50 28 44 20 52 14C54 26 66 28 68 38C74 38 76 44 76 50"/></>,
};
function Icon({name,size,color,delay=0}:{name:IconName;size:number;color:string;delay?:number}){
 const frame=useCurrentFrame();
 const {fps}=useVideoConfig();
 const p=spring({frame:frame-delay*fps,fps,config:{damping:12}});
 return <div style={{width:size,height:size,flexShrink:0,boxSizing:'border-box',borderRadius:'50%',background:CARD,border:`3px solid ${color}`,display:'flex',alignItems:'center',justifyContent:'center',boxShadow:'0 10px 26px rgba(120,84,30,.18)',scale:.6+.4*p}}>
  <svg viewBox="0 0 100 100" width={size*.62} height={size*.62} fill="none" stroke={color} strokeWidth="5" strokeLinecap="round" strokeLinejoin="round">{ICONS[name]}</svg>
 </div>;
}

function Photo(){
 const frame=useCurrentFrame();
 const {durationInFrames}=useVideoConfig();
 const zoom=interpolate(frame,[0,durationInFrames],[1.02,1.1]);
 const edge='linear-gradient(90deg,transparent 0,black 24%)';
 return <div style={{position:'absolute',right:0,top:0,width:740,height:1080,overflow:'hidden',maskImage:edge,WebkitMaskImage:edge}}>
  <Img src={staticFile('brighten.PNG')} style={{width:'100%',height:'100%',objectFit:'cover',objectPosition:'50% 45%',scale:zoom,transformOrigin:'50% 55%'}}/>
  <svg viewBox="0 0 740 1080" width="740" height="1080" style={{position:'absolute',inset:0}}>{[[190,190,26],[590,250,18],[610,620,24],[170,700,16],[560,930,20]].map(([x,y,r],i)=>{const k=Math.max(0,Math.sin(frame/19+i*1.9));return <path key={i} d={star(x,y,r*(.5+.5*k))} fill="white" opacity={k}/>;})}</svg>
 </div>;
}

// Remotion Elements의 Speed Lines를 고친 것. 병을 비운 타원 바깥에서만 선이 뻗는다.
function SpeedLines({color}:{color:string}){
 const frame=useCurrentFrame();
 const {durationInFrames}=useVideoConfig();
 const seed=Math.floor(frame/3);
 const cx=373,cy=540,far=1500;
 const edge='linear-gradient(90deg,transparent 0,black 24%)';
 const show=interpolate(frame,[0,6,durationInFrames-8,durationInFrames-1],[0,.8,.8,0],clamp);
 return <svg viewBox="0 0 740 1080" width="740" height="1080" style={{position:'absolute',right:0,top:0,opacity:show,maskImage:edge,WebkitMaskImage:edge}}>
  {new Array(56).fill(true).map((_,i)=>{
   const angle=i/56*Math.PI*2+random(`angle-${i}-${seed}`)*.08;
   const spread=.005+random(`spread-${i}-${seed}`)*.012;
   const inner=1+random(`inner-${i}-${seed}`)*.35;
   const at=(a:number)=>`${cx+Math.cos(a)*far} ${cy+Math.sin(a)*far}`;
   return <path key={i} d={`M${cx+Math.cos(angle)*245*inner} ${cy+Math.sin(angle)*525*inner}L${at(angle-spread)}L${at(angle+spread)}Z`} fill={i%2?'#FFFFFF':color}/>;
  })}
 </svg>;
}

// Remotion Elements의 Wiggling Callout을 고친 것. 1.5초마다 다시 흔들린다.
function DiscountCallout({rate,color}:{rate:number;color:string}){
 const frame=useCurrentFrame();
 const {fps}=useVideoConfig();
 const bubble=makeCallout({width:600,height:190,pointerLength:46,pointerBaseWidth:84,pointerPosition:.3,pointerDirection:'down',cornerRadius:44});
 const turn=interpolate(Math.max(0,frame-.6*fps)%(1.5*fps),[0,7,14,20,26],[0,8,-6,3,0],{...clamp,easing:Easing.inOut(Easing.quad)});
 return <div style={{position:'relative',width:600,height:236,rotate:`${turn}deg`,transformOrigin:'30% 100%'}}>
  <svg viewBox={`0 0 ${bubble.width} ${bubble.height}`} width={bubble.width} height={bubble.height} style={{position:'absolute',left:0,top:0,overflow:'visible',filter:'drop-shadow(0 12px 18px rgba(120,84,30,.28))'}}><path d={bubble.path} fill={color}/></svg>
  <div style={{position:'relative',height:190,display:'flex',alignItems:'center',justifyContent:'center',color:'white',fontSize:122,fontWeight:900,letterSpacing:-5,lineHeight:1,paddingBottom:8,boxSizing:'border-box',whiteSpace:'nowrap'}}><span><NumberWheel text={String(rate)} start={.15*fps} seconds={1}/>% 할인</span></div>
 </div>;
}

// Remotion Elements의 Polaroid Pictures를 고친 것. 사진 3장이 차례로 날아와 놓이고 끝에 흩어진다.
const CARDS=[
 {left:166,top:290,delay:8,end:30,turn:[-20,-7,-18],from:[-620,260],to:[-760,-120],tape:-5},
 {left:720,top:238,delay:20,end:28,turn:[16,4,15],from:[340,-820],to:[280,-900],tape:4},
 {left:1274,top:290,delay:32,end:26,turn:[15,-4,10],from:[680,380],to:[820,240],tape:-2},
];
function Polaroids({폴라로이드제목,폴라로이드,자막보이기}:Props){
 const frame=useCurrentFrame();
 const {fps,durationInFrames}=useVideoConfig();
 return <AbsoluteFill style={{background:`linear-gradient(115deg,#FBF6EC,${CREAM} 55%,#E3D2B8)`}}>
  <Rise style={{position:'absolute',left:0,right:0,top:66,textAlign:'center',fontSize:76,fontWeight:900,letterSpacing:-3}}>{폴라로이드제목}</Rise>
  <AbsoluteFill style={{scale:자막보이기?.88:1,transformOrigin:'50% 160px'}}>{폴라로이드.map((p,i)=>{
   const c=CARDS[i];
   const come=spring({frame:frame-c.delay,fps,config:{damping:200},durationInFrames:26});
   const go=interpolate(frame,[durationInFrames-c.end,durationInFrames-1],[0,1],{...clamp,easing:Easing.in(Easing.cubic)});
   const x=c.from[0]*(1-come)+c.to[0]*go, yy=c.from[1]*(1-come)+c.to[1]*go;
   const turn=c.turn[0]+(c.turn[1]-c.turn[0])*come+(c.turn[2]-c.turn[1])*go;
   return <div key={i} style={{position:'absolute',left:c.left,top:c.top,width:480,height:690,boxSizing:'border-box',padding:'22px 22px 16px',background:'#FFFDFA',boxShadow:'0 28px 58px rgba(60,40,15,.24),0 5px 14px rgba(60,40,15,.12)',opacity:interpolate(frame,[c.delay,c.delay+8],[0,1],clamp),translate:`${x}px ${yy}px`,rotate:`${turn}deg`,zIndex:i+1}}>
    <div style={{position:'absolute',left:165,top:-24,width:150,height:48,background:'#D9C58F',opacity:.75,rotate:`${c.tape}deg`,zIndex:2}}/>
    <div style={{height:546,overflow:'hidden',background:'#D8CBB8'}}><Img src={staticFile(p.사진)} style={{width:'100%',height:'100%',objectFit:'cover',objectPosition:'50% 40%'}}/></div>
    <div style={{height:98,display:'flex',alignItems:'center',justifyContent:'center',fontSize:46,fontWeight:700,letterSpacing:-1,whiteSpace:'nowrap'}}>{p.글}</div>
   </div>;
  })}</AbsoluteFill>
 </AbsoluteFill>;
}

function Hero({브랜드,제품이름,한마디,포인트,강조색}:Props){
 return <AbsoluteFill><SpeedLines color={강조색}/>
  <Rise bounce y={60} style={{position:'absolute',left:LEFT-6,top:214,fontFamily:SERIF,fontSize:210,letterSpacing:2,lineHeight:1.15}}>{브랜드}</Rise>
  <Rise delay={.3} x={-100} y={0} style={{position:'absolute',left:LEFT,top:488,width:200,height:8,borderRadius:4,background:강조색}}>{null}</Rise>
  <Rise delay={.35} style={{position:'absolute',left:LEFT,top:524,fontSize:82,fontWeight:900,letterSpacing:-3,whiteSpace:'nowrap'}}>{제품이름}</Rise>
  <Rise delay={.55} style={{position:'absolute',left:LEFT,top:658,fontSize:46,fontWeight:500,color:SOFT,whiteSpace:'nowrap'}}>{한마디}</Rise>
  <div style={{position:'absolute',left:LEFT,top:778,display:'flex',gap:28}}>{포인트.map((p,i)=><Icon key={i} name={p.아이콘} size={112} color={강조색} delay={.8+i*.2}/>)}</div>
 </AbsoluteFill>;
}

// 특징 하나에 모델 한 명씩, 3.2초마다 바뀐다. 사진은 public 폴더의 파일 이름으로 고른다.
const TURN=3.2;
function Models({모델사진}:Props){
 const frame=useCurrentFrame();
 const {fps}=useVideoConfig();
 const edge='linear-gradient(90deg,transparent 0,black 22%)';
 return <div style={{position:'absolute',right:0,top:0,width:820,height:1080,overflow:'hidden',maskImage:edge,WebkitMaskImage:edge}}>
  {모델사진.map((file,i)=>{
   const from=i*TURN*fps;
   const show=i?interpolate(frame,[from-6,from+8],[0,1],clamp):1;
   const zoom=interpolate(frame,[from-6,from+TURN*fps+20],[1.01,1.06],clamp);
   return <Img key={i} src={staticFile(file)} style={{position:'absolute',inset:0,width:'100%',height:'100%',objectFit:'cover',objectPosition:'50% 30%',opacity:show,scale:zoom}}/>;
  })}
 </div>;
}
function Points(props:Props){
 const frame=useCurrentFrame();
 const {fps}=useVideoConfig();
 const {포인트,강조색}=props;
 return <AbsoluteFill><Models {...props}/><div style={{position:'absolute',left:LEFT,top:0,bottom:0,display:'flex',flexDirection:'column',justifyContent:'center',gap:52}}>
  {포인트.map((p,i)=>{
   const start=i*TURN;
   const past=i<포인트.length-1?interpolate(frame,[(start+TURN)*fps-4,(start+TURN)*fps+8],[1,.4],clamp):1;
   return <div key={i} style={{opacity:past}}><Rise delay={start+.1} x={-70} y={0} style={{display:'flex',alignItems:'center',gap:44}}><Icon name={p.아이콘} size={180} color={강조색} delay={start+.15}/><span style={{fontSize:80,fontWeight:900,letterSpacing:-3,whiteSpace:'nowrap'}}>{p.글}</span></Rise></div>;
  })}
 </div></AbsoluteFill>;
}
// 0점부터 시작하는 100점 기준 차트
const W=490,H=330,PX=30;
const y=(v:number)=>H-v/100*(H-30);
function Card({icon,color,title,delay,children}:{icon:IconName;color:string;title:string;delay:number;children:React.ReactNode}){
 return <Rise delay={delay} style={{width:534,height:590,boxSizing:'border-box',background:CARD,borderRadius:32,padding:'28px 22px 0',boxShadow:'0 18px 44px rgba(120,84,30,.16)'}}>
  <div style={{display:'flex',alignItems:'center',gap:20,marginLeft:8}}><Icon name={icon} size={84} color={color} delay={delay}/><span style={{fontSize:50,fontWeight:900,letterSpacing:-2}}>{title}</span><span style={{fontSize:24,color:SOFT,marginTop:16}}>100점 기준</span></div>
  <svg viewBox={`0 -20 ${W} ${H+100}`} width={W} height={H+100} style={{marginTop:22,overflow:'visible'}} fontFamily={FONT}>
   {[50,100].map((v)=><line key={v} x1="0" x2={W} y1={y(v)} y2={y(v)} stroke="#E9DEC9" strokeWidth="2"/>)}
   <line x1="0" x2={W} y1={H} y2={H} stroke="#B9A88E" strokeWidth="2"/>
   {children}
  </svg>
 </Rise>;
}
const label=(x:number,text:string)=><text x={x} y={H+44} textAnchor="middle" fontSize="27" fontWeight="500" fill={SOFT}>{text}</text>;
function MoistureBars({data}:{data:Props['보습력']}){
 const frame=useCurrentFrame();
 const {fps}=useVideoConfig();
 const step=W/data.length;
 return <>{data.map((d,i)=>{
  const p=interpolate(frame,[(.6+i*.35)*fps,(1.4+i*.35)*fps],[0,1],{...clamp,easing:Easing.out(Easing.cubic)});
  const x=step*(i+.5),w=78,top=y(d.값*p),r=Math.min(6,H-top);
  return <g key={i}><path d={`M${x-w/2} ${H}V${top+r}Q${x-w/2} ${top} ${x-w/2+r} ${top}H${x+w/2-r}Q${x+w/2} ${top} ${x+w/2} ${top+r}V${H}Z`} fill={WATER} opacity={i===0?.45:1}/><text x={x} y={top-14} textAnchor="middle" fontSize="42" fontWeight="900" fill={INK} stroke={CARD} strokeWidth="10" paintOrder="stroke" opacity={p>0?1:0}>{Math.round(d.값*p)}</text>{label(x,d.이름)}</g>;
 })}</>;
}
function ToneLine({data}:{data:Props['톤업']}){
 const frame=useCurrentFrame();
 const {fps}=useVideoConfig();
 const p=interpolate(frame,[1.1*fps,2.7*fps],[0,1],{...clamp,easing:Easing.inOut(Easing.cubic)});
 const at=data.map((d,i)=>[PX+18+(W-2*PX-36)*i/(data.length-1),y(d.값)] as const);
 const path=at.map(([a,b],i)=>`${i?'L':'M'}${a} ${b}`).join('');
 return <>
  <path d={path} pathLength={1} fill="none" stroke={TONE} strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" strokeDasharray={1} strokeDashoffset={1-p} opacity={p>0?1:0}/>
  {at.map(([a,b],i)=>{const on=interpolate(p,[Math.max(0,i/(data.length-1)-.06),i/(data.length-1)+.001],[0,1],clamp);const end=i===0||i===data.length-1;return <g key={i}><g opacity={p>0?on:0}><circle cx={a} cy={b} r="10" fill={TONE} stroke={CARD} strokeWidth="4"/>{end?<text x={a} y={b-26} textAnchor="middle" fontSize="42" fontWeight="900" fill={INK} stroke={CARD} strokeWidth="10" paintOrder="stroke">{data[i].값}</text>:null}</g>{label(a,data[i].이름)}</g>;})}
 </>;
}
function Charts({보습력,톤업,차트안내}:Props){
 return <AbsoluteFill>
  <Rise bounce y={60} style={{position:'absolute',left:LEFT-26,top:112,fontSize:76,fontWeight:900,letterSpacing:-3}}>보습력과 톤업 정도</Rise>
  <div style={{position:'absolute',left:LEFT-26,top:252,display:'flex',gap:28}}>
   <Card icon="물방울" color={WATER} title="보습력" delay={.2}><MoistureBars data={보습력}/></Card>
   <Card icon="반짝임" color={TONE} title="톤업" delay={.45}><ToneLine data={톤업}/></Card>
  </div>
  {차트안내?<Rise delay={.5} style={{position:'absolute',left:LEFT-26,top:872}}><span style={{display:'inline-block',background:INK,color:'white',borderRadius:14,padding:'8px 24px 13px',fontSize:32,fontWeight:700}}>{차트안내}</span></Rise>:null}
 </AbsoluteFill>;
}

function Price(props:Props){
 const frame=useCurrentFrame();
 const {fps}=useVideoConfig();
 const {정가,할인율,강조색}=props;
 const strike=interpolate(frame,[.7*fps,1*fps],[0,1],clamp);
 return <AbsoluteFill><SpeedLines color={강조색}/>
  <Rise bounce y={60} delay={.15} style={{position:'absolute',left:LEFT,top:196}}><DiscountCallout rate={할인율} color={강조색}/></Rise>
  <Rise delay={.3} style={{position:'absolute',left:LEFT+4,top:458,fontSize:72,fontWeight:700,color:SOFT}}><span style={{position:'relative'}}>{won(정가)}<span style={{position:'absolute',left:-8,right:-8,top:'54%',height:7,borderRadius:4,background:'#C4563F',transformOrigin:'left',scale:`${strike} 1`}}/></span></Rise>
  <Rise delay={.9} style={{position:'absolute',left:LEFT-8,top:556,fontSize:220,fontWeight:900,letterSpacing:-11,lineHeight:1.2,whiteSpace:'nowrap',fontVariantNumeric:'tabular-nums'}}><NumberWheel text={salePrice(props).toLocaleString('ko-KR')} start={.9*fps} seconds={1.4}/><span style={{fontSize:118,letterSpacing:0,marginLeft:16}}>원</span></Rise>
 </AbsoluteFill>;
}

function Order(props:Props){
 const frame=useCurrentFrame();
 const {브랜드,제품이름,할인율,버튼,강조색}=props;
 const beat=Math.sin(frame%30/30*Math.PI*2);
 return <AbsoluteFill><SpeedLines color={강조색}/>
  <Rise bounce y={60} delay={.15} style={{position:'absolute',left:LEFT-4,top:210,fontFamily:SERIF,fontSize:150,lineHeight:1.15}}>{브랜드}</Rise>
  <Rise delay={.2} style={{position:'absolute',left:LEFT,top:404,fontSize:64,fontWeight:900,letterSpacing:-2,whiteSpace:'nowrap'}}>{제품이름}</Rise>
  <Rise delay={.3} style={{position:'absolute',left:LEFT,top:510,fontSize:60,fontWeight:700,color:SOFT,whiteSpace:'nowrap'}}>{할인율}% 할인 <span style={{color:INK,fontWeight:900,marginLeft:12}}>{won(salePrice(props))}</span></Rise>
  <Rise delay={.4} style={{position:'absolute',left:LEFT,top:674}}><div style={{background:INK,color:'white',borderRadius:110,padding:'32px 72px 44px',fontSize:80,fontWeight:900,letterSpacing:-3,whiteSpace:'nowrap',border:`5px solid ${강조색}`,scale:1+.02*beat}}>{버튼}<span style={{display:'inline-block',marginLeft:26,color:'#F3D9A0',translate:`${6*beat}px 0px`}}>→</span></div></Rise>
 </AbsoluteFill>;
}

// 화면 아래 자막. {할인율} {정가} {판매가}는 위의 가격 값으로 바뀐다.
function Captions(props:Props){
 const frame=useCurrentFrame();
 const {fps}=useVideoConfig();
 const t=frame/fps;
 const now=props.자막.find((c)=>t>=c.시작초&&t<c.끝초);
 if(!props.자막보이기||!now?.글) return null;
 const text=now.글.replaceAll('{할인율}',String(props.할인율)).replaceAll('{정가}',won(props.정가)).replaceAll('{판매가}',won(salePrice(props)));
 const show=Math.min(1,(t-now.시작초)/.2,(now.끝초-t)/.15);
 return <div style={{position:'absolute',left:0,right:0,bottom:44,display:'flex',justifyContent:'center',opacity:show}}><span style={{background:'rgba(43,29,16,.86)',color:'white',borderRadius:20,padding:'10px 38px 16px',fontSize:48,fontWeight:700,letterSpacing:-1,lineHeight:1.3,maxWidth:1700,textAlign:'center',wordBreak:'keep-all'}}>{text}</span></div>;
}

// 읽기가 '요약'이면 장면 요약을, '자막'이면 자막 문장을 읽는다. public 폴더의 음성을 하나씩 튼다. 시작초를 옮기면 목소리도 함께 움직인다.
function Voices({자막,요약,읽기,목소리크기}:Props){
 const {fps}=useVideoConfig();
 return <>{(읽기==='요약'?요약:자막).map((c,i)=>c.음성?<Sequence key={`${읽기}${i}`} name={`${읽기} 음성 ${i+1}`} from={Math.round(c.시작초*fps)} layout="none"><Audio src={staticFile(c.음성)} volume={목소리크기}/></Sequence>:null)}</>;
}

function BrightenVideo(props:Props){
 const {fps}=useVideoConfig();
 const change=<TransitionSeries.Transition presentation={fade({shouldFadeOutExitingScene:true})} timing={linearTiming({durationInFrames:FADE})}/>;
 return <AbsoluteFill style={{background:`linear-gradient(115deg,#FBF6EC,${CREAM} 55%,#E9DBC6)`,color:INK,fontFamily:FONT}}>
  <Photo/>
  <TransitionSeries>
   <TransitionSeries.Sequence name="1 제품 소개" durationInFrames={Math.round(3.5*fps)+FADE}><Hero {...props}/></TransitionSeries.Sequence>
   {change}
   <TransitionSeries.Sequence name="2 특징과 모델 3명" durationInFrames={Math.round(9.6*fps)+FADE}><Points {...props}/></TransitionSeries.Sequence>
   {change}
   <TransitionSeries.Sequence name="3 보습력·톤업 차트" durationInFrames={7*fps+FADE}><Charts {...props}/></TransitionSeries.Sequence>
   {change}
   <TransitionSeries.Sequence name="4 폴라로이드 사진" durationInFrames={Math.round(6.7*fps)+FADE}><Polaroids {...props}/></TransitionSeries.Sequence>
   {change}
   <TransitionSeries.Sequence name="5 할인 가격" durationInFrames={Math.round(6.2*fps)+FADE}><Price {...props}/></TransitionSeries.Sequence>
   {change}
   <TransitionSeries.Sequence name="6 주문 버튼" durationInFrames={Math.round(4.7*fps)}><Order {...props}/></TransitionSeries.Sequence>
  </TransitionSeries>
  <Captions {...props}/>
  <Voices {...props}/>
 </AbsoluteFill>;
}

export function BrightenPromo(){
 return <Composition
  id="ProductPromo2"
  component={BrightenVideo}
  schema={schema}
  durationInFrames={1131}
  fps={30}
  width={1920}
  height={1080}
  defaultProps={{
   브랜드:'brighten',
   제품이름:'브라이트닝 수분 크림',
   한마디:'촉촉하게, 환하게',
   포인트:[{아이콘:'물방울',글:'촉촉한 수분 케어'},{아이콘:'반짝임',글:'화사한 톤업'},{아이콘:'해와 달',글:'아침저녁 데일리 크림'}],
   모델사진:['brighten_person1_woman_20s.png','brighten_person2_woman_40s50s.png','brighten_person3_man_30s.png'],
   폴라로이드제목:'매일의 순간, brighten',
   폴라로이드:[{사진:'brighten_person1_woman_20s.png',글:'촉촉하게'},{사진:'brighten_person2_woman_40s50s.png',글:'환하게'},{사진:'brighten_person3_man_30s.png',글:'매일매일'}],
   보습력:[{이름:'사용 전',값:40},{이름:'바른 직후',값:85},{이름:'24시간 뒤',값:70}],
   톤업:[{이름:'사용 전',값:50},{이름:'1주',값:56},{이름:'2주',값:63},{이름:'4주',값:72}],
   차트안내:'예시 수치 · 실제 시험 결과 아님',
   정가:29000,
   할인율:30,
   버튼:'지금 주문하기',
   강조색:'#A8741F',
   자막보이기:true,
   목소리크기:1,
   읽기:'요약',
   요약:[
    {시작초:0.4,글:'브라이튼, 브라이트닝 수분 크림.',음성:'injoon-summary/01.mp3'},
    {시작초:3.8,글:'수분은 촉촉하게,',음성:'injoon-summary/02.mp3'},
    {시작초:7,글:'피부 톤은 화사하게,',음성:'injoon-summary/03.mp3'},
    {시작초:10.2,글:'아침저녁, 매일 쓰는 크림이에요.',음성:'injoon-summary/04.mp3'},
    {시작초:13.6,글:'보습력과 톤업 변화를, 예시 그래프로 보여드려요.',음성:'injoon-summary/05.mp3'},
    {시작초:21,글:'세 사람의 일상 속에, 브라이튼이 함께해요.',음성:'injoon-summary/06.mp3'},
    {시작초:27.2,글:'삼십 퍼센트 할인해서, 이만 삼백 원입니다.',음성:'injoon-summary/07.mp3'},
    {시작초:33.5,글:'지금 바로 주문하세요.',음성:'injoon-summary/08.mp3'},
   ],
   자막:[
    {시작초:0.4,끝초:3.3,글:'촉촉하고 환한 하루, brighten',음성:'heami/01.mp3'},
    {시작초:3.7,끝초:5.7,글:'건조한 날에도 촉촉하게',음성:'heami/02.mp3'},
    {시작초:6.9,끝초:9.1,글:'칙칙해 보이는 날엔 화사하게',음성:'heami/03.mp3'},
    {시작초:10.1,끝초:13,글:'아침에도 저녁에도, 매일 가볍게',음성:'heami/04.mp3'},
    {시작초:13.4,끝초:16.8,글:'보습력과 톤업, 한눈에 살펴보세요',음성:'heami/05.mp3'},
    {시작초:17.1,끝초:19.8,글:'화면의 숫자는 이해를 돕는 예시예요',음성:'heami/06.mp3'},
    {시작초:20.5,끝초:23.3,글:'나이와 상관없이, 매일 함께',음성:'heami/07.mp3'},
    {시작초:23.5,끝초:26.3,글:'바르는 순간, 기분까지 환하게',음성:'heami/08.mp3'},
    {시작초:27.1,끝초:29.8,글:'지금 {할인율}% 할인된 가격으로',음성:'heami/09.mp3'},
    {시작초:30.1,끝초:32.7,글:'{정가} 크림을 {판매가}에',음성:'heami/10.mp3'},
    {시작초:33.4,끝초:37.2,글:'오늘부터 촉촉하고 환하게, 지금 만나보세요',음성:'heami/11.mp3'},
   ],
  }}
 />;
}
