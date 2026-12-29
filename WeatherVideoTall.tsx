import React from 'react';
import {
 AbsoluteFill,
 Composition,
 Img,
 interpolate,
 spring,
 staticFile,
 useCurrentFrame,
 useVideoConfig,
} from 'remotion';
import {z} from 'zod';
import {Progress} from './NewsReel.tsx';
import {NumberWheel} from './NumberWheel.tsx';
import {WeatherSong} from './WeatherSong.tsx';
import saved from './weather-video.json';

// '받아온 날씨'가 기본이다. 다른 값을 고르면 캐릭터와 하늘을 예시로 미리 볼 수 있다.
const schema=z.object({
 날씨보기:z.enum(['받아온 날씨','맑음','맑은 밤','구름','비','천둥번개','눈','안개']),
 캐릭터:z.enum(['고양이','cat.png 그림','날씨 캐릭터']),
 배경:z.enum(['노을 지도','노을','날씨에 맞게']),
 노래와가사:z.boolean(),
});
type Props=z.infer<typeof schema>;
export type Look='clear'|'night'|'clouds'|'rain'|'thunder'|'snow'|'fog';
type Day={day:string;date:string;kind:string;label:string;min:number;max:number;rain:number};
export type Weather=Omit<typeof saved,'week'>&{week:Day[]};
const WEEK=10; // 7일 예보가 나오는 시각(초)

const FONT='"Noto Sans KR","Malgun Gothic","Apple SD Gothic Neo",sans-serif';
const INK='#2B3553';
const clamp={extrapolateLeft:'clamp',extrapolateRight:'clamp'} as const;
const SKY:Record<Look,[string,string,string]>={
 clear:['#1F78D1','#5DB2F0','#BFE6FF'],
 night:['#0B1238','#253A7C','#6C74B8'],
 clouds:['#4A6E98','#7C9FC2','#BCD0E2'],
 rain:['#22405F','#42688C','#7F9FB8'],
 thunder:['#1B1B40','#3B3C70','#6F6D9E'],
 snow:['#3A68A8','#76A3D6','#CFE3F6'],
 fog:['#5F7484','#8CA0AD','#C2CED6'],
};
const SUNSET=['#6A4A9C','#EE7B62','#FFCF94'];
const base={sample:true,isDay:true,feelsLike:0,humidity:50,wind:2,observedAt:'',place:'서울시청',located:true,week:[['월','clear','맑음'],['화','clouds','흐림'],['수','rain','비'],['목','thunder','천둥번개'],['금','snow','눈'],['토','fog','안개'],['일','clear','대체로 맑음']].map(([day,kind,label],i)=>({day,date:`1/${i+4}`,kind,label,min:i-4,max:i+3,rain:i*10}))};
export const SAMPLES:Record<string,Weather>={
 '맑음':{...base,kind:'clear',label:'맑음',advice:'산책하기 좋은 하늘이에요',temp:21,feelsLike:20},
 '맑은 밤':{...base,kind:'clear',isDay:false,label:'맑음',advice:'산책하기 좋은 하늘이에요',temp:14,feelsLike:13},
 '구름':{...base,kind:'clouds',label:'구름 조금',advice:'가볍게 외출해 보세요',temp:17,feelsLike:16},
 '비':{...base,kind:'rain',label:'비',advice:'우산을 꼭 챙기세요',temp:15,feelsLike:14,humidity:88},
 '천둥번개':{...base,kind:'thunder',label:'천둥번개',advice:'번개가 치니 실내에 머무르세요',temp:18,feelsLike:18,humidity:92},
 '눈':{...base,kind:'snow',label:'눈',advice:'미끄러운 길을 조심하세요',temp:-3,feelsLike:-8,humidity:80},
 '안개':{...base,kind:'fog',label:'안개',advice:'앞이 흐리니 천천히 이동하세요',temp:9,feelsLike:8,humidity:95},
};

const CLOUD='M-104 52a48 48 0 0 1-6-95a66 66 0 0 1 116-34a58 58 0 0 1 98 48a42 42 0 0 1-4 81Z';

// 어제 만든 지도 영상(MapStory)의 지도. 노을빛을 얹고 좌우로 천천히 움직인다.
function MapBack(){
 const frame=useCurrentFrame();
 const {durationInFrames}=useVideoConfig();
 const x=-1130+190*Math.cos(frame/durationInFrames*Math.PI*2);
 return <AbsoluteFill style={{overflow:'hidden'}}>
  <Img src={staticFile('map.png')} style={{position:'absolute',left:0,top:0,width:3414,height:1920,maxWidth:'none',translate:`${x}px 0px`}}/>
  <AbsoluteFill style={{background:`linear-gradient(${SUNSET.join(',')})`,opacity:.5}}/>
 </AbsoluteFill>;
}
// 모든 움직임은 영상 길이의 정수 배로 돌아서 처음과 끝이 이어진다.
function Sky({look,isDay,sunset,map}:{look:Look;isDay:boolean;sunset:boolean;map:boolean}){
 const frame=useCurrentFrame();
 const {durationInFrames}=useVideoConfig();
 const turn=frame/durationInFrames*Math.PI*2;
 const drops=look==='rain'||look==='thunder';
 const flash=look==='thunder'?interpolate(frame%150,[60,63,67,70,80],[0,.5,.1,.4,0],clamp):0;
 return <AbsoluteFill style={{background:`linear-gradient(${(sunset?SUNSET:SKY[look]).join(',')})`}}>
  {map?<MapBack/>:null}
  {!sunset&&!isDay&&look!=='night'?<AbsoluteFill style={{background:'rgba(8,14,46,.42)'}}/>:null}
  <svg viewBox="0 0 1080 1920" style={{position:'absolute',inset:0}}>
   {look==='clear'?<g fill="#FFF3B8"><circle cx="900" cy="230" r={330+14*Math.sin(turn*3)} opacity=".16"/><circle cx="900" cy="230" r={210+10*Math.sin(turn*3)} opacity=".22"/></g>:null}
   {look==='night'?Array.from({length:80},(_,i)=><circle key={i} cx={(i*397)%1080} cy={(i*263)%1500} r={2+i%4} fill="white" opacity={.55+.4*Math.sin(turn*(2+i%4)+i)}/>):null}
   {(map?[]:[[190,330,1.5,.5],[880,620,1.9,.38],[240,1010,1.7,.3],[830,1690,2.3,.42],[150,1770,1.7,.32]]).map(([x,y,size,opacity],i)=><path key={i} d={CLOUD} fill="white" opacity={opacity*(look==='night'?.35:drops?.55:1)} transform={`translate(${x+46*Math.sin(turn+i*1.7)} ${y}) scale(${size})`}/>)}
   {look==='fog'?Array.from({length:9},(_,i)=><rect key={i} x={-120+(i%3)*110+70*Math.sin(turn+i)} y={230+i*190} width={900-(i%3)*120} height="46" rx="23" fill="white" opacity=".3"/>):null}
   {drops?Array.from({length:90},(_,i)=>{const y=((i*431)%2000+frame*2000*(3+i%3)/durationInFrames)%2000-60;const x=(i*283)%1100;return <line key={i} x1={x} y1={y} x2={x-9} y2={y+52} stroke="white" strokeWidth="5" strokeLinecap="round" opacity=".38"/>;}):null}
   {look==='snow'?Array.from({length:110},(_,i)=><circle key={i} cx={(i*283)%1080+26*Math.sin(turn*2+i)} cy={((i*431)%1980+frame*1980*(1+i%2)/durationInFrames)%1980-30} r={5+i%8} fill="white" opacity=".8"/>):null}
  </svg>
  <AbsoluteFill style={{background:'white',opacity:flash}}/>
 </AbsoluteFill>;
}

function Face({y=0,sleepy=false,color=INK}:{y?:number;sleepy?:boolean;color?:string}){
 const frame=useCurrentFrame();
 const blink=interpolate(frame%75,[60,63,66],[1,.1,1],clamp);
 return <g transform={`translate(0 ${y})`}>
  {[-34,34].map((x)=>sleepy?<path key={x} d={`M${x-13} -4q13 14 26 0`} fill="none" stroke={color} strokeWidth="7" strokeLinecap="round"/>:<g key={x} transform={`translate(${x} 0) scale(1 ${blink})`}><ellipse rx="11" ry="14" fill={color}/><circle cx="4" cy="-5" r="4.5" fill="white"/></g>)}
  {[-60,60].map((x)=><ellipse key={x} cx={x} cy="22" rx="15" ry="9" fill="#FF8FA3" opacity=".7"/>)}
  <path d="M-15 18q15 20 30 0" fill="none" stroke={color} strokeWidth="7" strokeLinecap="round"/>
 </g>;
}

export function Character({look}:{look:Look}){
 const frame=useCurrentFrame();
 const {durationInFrames}=useVideoConfig();
 const turn=frame/durationInFrames*Math.PI*2;
 const wave=Math.sin(turn*10);
 if(look==='clear')return <g>
  <g transform={`rotate(${frame/durationInFrames*180})`}>{Array.from({length:12},(_,i)=><rect key={i} x="-13" y={-160-5*wave} width="26" height="46" rx="13" fill="#FFB52E" transform={`rotate(${i*30})`}/>)}</g>
  <circle r="104" fill="#FFD94F"/><circle cx="-34" cy="-46" r="26" fill="white" opacity=".35"/><Face/>
 </g>;
 if(look==='night')return <g>
  <circle r="110" fill="#FFEFB0"/><circle cx="66" cy="58" r="16" fill="#F2D987"/><circle cx="-70" cy="52" r="11" fill="#F2D987"/>
  <path d="M-98 -50Q-40 -190 96 -132Q60 -96 98 -50Q0 -92 -98 -50Z" fill="#7C6BE0"/><path d="M-102 -44Q0 -92 102 -44" fill="none" stroke="white" strokeWidth="24" strokeLinecap="round"/><circle cx="104" cy={-128+5*wave} r="20" fill="white"/>
  <Face y={12} sleepy/>
 </g>;
 if(look==='rain')return <g>
  <path d="M0 -70C44 -14 84 26 84 74A84 84 0 0 1 -84 74C-84 26 -44 -14 0 -70Z" fill="#6CC4FF"/><ellipse cx="-40" cy="46" rx="13" ry="24" fill="white" opacity=".45" transform="rotate(20 -40 46)"/><Face y={74}/>
  <g transform={`rotate(${5*wave} 92 80)`}><path d="M92 100V-92" stroke="#7A4B2A" strokeWidth="10" strokeLinecap="round"/><path d="M-60 -78A152 122 0 0 1 244 -78Q219 -104 193 -78Q168 -104 143 -78Q117 -104 92 -78Q67 -104 41 -78Q16 -104 -9 -78Q-35 -104 -60 -78Z" fill="#FF7A6B" transform="translate(-46 0)"/></g>
  <circle cx="86" cy="92" r="17" fill="#6CC4FF"/>
 </g>;
 if(look==='snow')return <g>
  <circle cy="92" r="90" fill="white"/><circle cy="-34" r="74" fill="white"/><path d="M-90 92A90 90 0 0 0 90 92A96 62 0 0 1 -90 92Z" fill="#D5E6F7"/>
  <path d={`M-84 70L-138 34M84 70L138 ${22+10*wave}`} stroke="#7A4B2A" strokeWidth="10" strokeLinecap="round"/>
  <rect x="-62" y="20" width="124" height="28" rx="14" fill="#F0564A"/><rect x="26" y="30" width="28" height="62" rx="12" fill="#D9453B"/>
  <path d="M-46 -98H46V-150Q0 -164 -46 -150Z" fill="#33406B"/><rect x="-68" y="-108" width="136" height="18" rx="9" fill="#33406B"/>
  <circle cy="92" r="7" fill={INK}/><circle cy="122" r="7" fill={INK}/><Face y={-42}/><path d="M-4 -34L34 -26L-4 -20Z" fill="#FF9A3C"/>
 </g>;
 if(look==='fog')return <g>
  <path d={`M-92 100V-20A92 92 0 0 1 92 -20V100Q69 ${124+8*wave} 46 100Q23 ${76-8*wave} 0 100Q-23 ${124+8*wave} -46 100Q-69 ${76-8*wave} -92 100Z`} fill="white" opacity=".94"/><Face y={-8}/>
 </g>;
 const storm=look==='thunder';
 return <g>
  {storm?<path d="M14 40L-34 118H0L-18 178L52 92H16L40 40Z" fill="#FFD43B" stroke="#F0A51E" strokeWidth="5" strokeLinejoin="round" transform={`translate(0 ${4*wave})`}/>:null}
  <path d={CLOUD} fill={storm?'#A9A6D6':'white'} transform="scale(1.4)"/><path d="M-138 58q-10 -26 14 -34q100 34 258 6q16 12 4 28Z" fill={storm?'#8D89C2':'#DCE8F5'} transform="translate(0 6)"/><Face y={-14}/>
 </g>;
}

// 귀엽게 웃는 고양이. 비나 천둥이면 우산을 쓰고, 눈이 오면 목도리를 두른다.
function Cat({look}:{look:Look}){
 const frame=useCurrentFrame();
 const {durationInFrames}=useVideoConfig();
 const wave=Math.sin(frame/durationInFrames*Math.PI*2*5);
 const blink=interpolate(frame%100,[84,88,92],[1,.1,1],clamp);
 const fur='#FFB45E', dark='#EE8F34', cream='#FFF3DF';
 const umbrella=look==='rain'||look==='thunder';
 return <g strokeLinecap="round" strokeLinejoin="round">
  <path d={`M64 132C128 142 150 96 ${134+12*wave} ${46-6*wave}`} fill="none" stroke={fur} strokeWidth="30"/>
  <path d={`M${137+11*wave} ${64-6*wave}L${134+12*wave} ${46-6*wave}`} fill="none" stroke={dark} strokeWidth="30"/>
  {umbrella?<g transform={`rotate(${3*wave} 96 100)`}><path d="M96 112V-150" stroke="#7A4B2A" strokeWidth="11"/><path d="M-120 -138A150 124 0 0 1 180 -138Q155 -166 130 -138Q105 -166 80 -138Q55 -166 30 -138Q5 -166 -20 -138Q-45 -166 -70 -138Q-95 -166 -120 -138Z" fill="#4E8DF5"/><path d="M30 -262V-276" stroke="#7A4B2A" strokeWidth="11"/></g>:null}
  <ellipse cy="106" rx="80" ry="70" fill={fur}/><ellipse cy="118" rx="48" ry="50" fill={cream}/>
  <ellipse cx="-38" cy="168" rx="28" ry="17" fill={cream}/><ellipse cx="38" cy="168" rx="28" ry="17" fill={cream}/>
  <path d="M-104 -44L-98 -134Q-94 -144 -84 -136L-22 -94Z" fill={fur}/><path d="M104 -44L98 -134Q94 -144 84 -136L22 -94Z" fill={fur}/>
  <path d="M-86 -70L-84 -112L-50 -88Z" fill="#FF9DA6"/><path d="M86 -70L84 -112L50 -88Z" fill="#FF9DA6"/>
  <ellipse cy="-18" rx="116" ry="94" fill={fur}/>
  <path d="M0 -106V-78M-28 -101L-24 -80M28 -101L24 -80" stroke={dark} strokeWidth="12"/>
  <path d="M-112 -20H-92M-108 4H-90M112 -20H92M108 4H90" stroke={dark} strokeWidth="9"/>
  <ellipse cy="20" rx="50" ry="36" fill={cream}/>
  {[-48,48].map((x)=>look==='night'?<path key={x} d={`M${x-16} -20q16 17 32 0`} fill="none" stroke={INK} strokeWidth="8"/>:<g key={x} transform={`translate(${x} -18) scale(1 ${blink})`}><ellipse rx="15" ry="19" fill={INK}/><circle cx="5" cy="-7" r="6" fill="white"/><circle cx="-5" cy="7" r="3" fill="white"/></g>)}
  <ellipse cx="-76" cy="14" rx="17" ry="11" fill="#FF8FA3" opacity=".65"/><ellipse cx="76" cy="14" rx="17" ry="11" fill="#FF8FA3" opacity=".65"/>
  <path d="M-15 20Q0 52 15 20Z" fill="#F2647A"/><path d="M-9 2H9L0 12Z" fill="#F2647A" stroke="#F2647A" strokeWidth="5"/>
  <path d="M0 13Q-4 30 -26 20M0 13Q4 30 26 20" fill="none" stroke={INK} strokeWidth="6"/>
  {look==='snow'?<g><path d="M-74 68Q0 104 74 68" fill="none" stroke="#E5484D" strokeWidth="28"/><path d="M42 86L50 132" stroke="#C93A40" strokeWidth="26"/></g>:null}
  {umbrella?<circle cx="94" cy="96" r="22" fill={fur}/>:<ellipse cx="-78" cy={92+4*wave} rx="19" ry="26" fill={fur} transform="rotate(24 -78 92)"/>}
 </g>;
}

// public 폴더의 cat.png. 파일이 없으면 그려 둔 고양이를 대신 보여 준다.
function CatPicture({look}:{look:Look}){
 const [missing,setMissing]=React.useState(false);
 return missing?<svg viewBox="-200 -200 400 400" width="100%" height="100%" style={{overflow:'visible'}}><Cat look={look}/></svg>:<Img src={staticFile('cat.png')} onError={()=>setMissing(true)} style={{width:'100%',height:'100%',objectFit:'contain'}}/>;
}

// 캐릭터가 크고 느린 타원을 그리며 둥둥 떠다닌다. 아래로 내려오면 유리 카드 뒤로 비쳐 보인다.
function Wanderer({look,kind}:{look:Look;kind:Props['캐릭터']}){
 const frame=useCurrentFrame();
 const {durationInFrames}=useVideoConfig();
 const turn=frame/durationInFrames*Math.PI*2;
 const wet=look==='rain'||look==='thunder';
 const size=480;
 const x=540+250*Math.sin(turn);
 const y=(wet?835:790)-(wet?12:55)*Math.cos(turn*2)+10*Math.sin(turn*5);
 return <div style={{position:'absolute',left:x-size/2,top:y-size/2,width:size,height:size,rotate:`${5*Math.cos(turn)}deg`,filter:'drop-shadow(0 20px 24px rgba(60,24,60,.28))'}}>
  {kind==='cat.png 그림'?<CatPicture look={look}/>:<svg viewBox="-200 -200 400 400" width={size} height={size} style={{overflow:'visible'}}>{kind==='고양이'?<Cat look={look}/>:<Character look={look}/>}</svg>}
 </div>;
}
const glass:React.CSSProperties={background:'linear-gradient(145deg,rgba(255,255,255,.30),rgba(255,255,255,.10)),rgba(24,48,98,.30)',border:'2px solid rgba(255,255,255,.55)',backdropFilter:'blur(22px) saturate(1.3)',boxShadow:'0 30px 70px rgba(16,32,72,.30), inset 0 2px 0 rgba(255,255,255,.55)'};

export const degree=(n:number)=>n<0?`영하 ${-n}도`:`${n}도`;

// 위쪽 문구. 0~3초는 질문, 그다음은 단어를 하나씩 노란 상자로 강조하는 자막이다.
function Headline({weather}:{weather:Weather}){
 const frame=useCurrentFrame();
 const {fps}=useVideoConfig();
 const t=frame/fps;
 const hot=Math.max(...weather.week.map((d)=>d.max))>=25;
 const peak=[...weather.week].sort((a,b)=>hot?b.max-a.max:a.min-b.min)[0];
 const pages=[
  {from:3,to:6.5,lines:[`지금 ${weather.label}`,`기온은 ${degree(weather.temp)}예요`]},
  {from:6.5,to:WEEK,lines:['몸으로 느끼는 온도는',`${degree(weather.feelsLike)}예요`]},
  ...(peak?[{from:WEEK,to:13.5,lines:['앞으로 일주일','날씨를 볼게요']},{from:13.5,to:17,lines:[hot?'가장 더운 날은':'가장 추운 날은',`${peak===weather.week[0]?'오늘':peak.day+'요일'} ${degree(hot?peak.max:peak.min)}예요`]}]:[]),
 ];
 const box:React.CSSProperties={position:'absolute',left:72,right:72,top:280,height:220,display:'flex',flexDirection:'column',alignItems:'center',justifyContent:'center',fontWeight:900,color:'white',textAlign:'center',wordBreak:'keep-all',textShadow:'0 4px 16px rgba(0,0,0,.6)',whiteSpace:'nowrap'};
 const mark:React.CSSProperties={background:'#FFD43B',color:'#0E1A2B',textShadow:'none',borderRadius:18};
 if(t<3)return <div style={{...box,fontSize:100,lineHeight:1.3,letterSpacing:-4}}><div>{weather.sample||weather.located?'지금 우리 동네':'지금 서울시청'}</div><div><span style={{...mark,display:'inline-block',lineHeight:1.2,padding:'0 24px 8px',scale:interpolate(frame,[14,22,34],[1,1.1,1],clamp)}}>날씨</span>는?</div></div>;
 const page=pages.find((p)=>t>=p.from&&t<p.to);
 if(!page){
  const p=spring({frame:frame-(peak?17:WEEK)*fps,fps,config:{damping:13}});
  return <div style={{...box,fontSize:72,letterSpacing:-3}}><span style={{...mark,padding:'12px 36px 22px',scale:.8+.2*p}}>{weather.advice}</span></div>;
 }
 const lines=page.lines.map((line)=>line.split(' '));
 const total=lines.flat().length;
 const current=Math.min(total-1,Math.floor((t-page.from)/((page.to-page.from-.6)/total)));
 let index=-1;
 return <div style={{...box,fontSize:76,lineHeight:1.35,letterSpacing:-2}}>{lines.map((words,i)=><div key={i}>{words.map((word)=>{index+=1;return <span key={index} style={{display:'inline-block',padding:'0 14px 6px',...(index===current?mark:null)}}>{word}</span>;})}</div>)}</div>;
}
const brightGlass:React.CSSProperties={background:'linear-gradient(145deg,rgba(255,255,255,.66),rgba(255,255,255,.44))',border:'2px solid rgba(255,255,255,.8)',color:'#40204F',textShadow:'none'};

// 7일 예보 표. 한 줄씩 차례로 나타난다.
function WeekList({weather,from}:{weather:Weather;from:number}){
 const frame=useCurrentFrame();
 const {fps}=useVideoConfig();
 return <>
  <div style={{display:'flex',justifyContent:'space-between',alignItems:'baseline',fontSize:42,fontWeight:900,marginBottom:8}}><span>7일 날씨</span><span style={{fontSize:26,fontWeight:500}}>비·눈 확률 · 최저 / 최고</span></div>
  {weather.week.map((d,i)=>{
   const p=spring({frame:frame-(from+i*.18)*fps,fps,config:{damping:200},durationInFrames:14});
   return <div key={d.date} style={{display:'flex',alignItems:'center',height:66,opacity:p,translate:`${(1-p)*40}px 0px`,borderTop:'2px solid rgba(255,255,255,.45)',fontSize:36,fontWeight:700,whiteSpace:'nowrap'}}>
    <span style={{width:84,fontWeight:900}}>{i===0?'오늘':d.day}</span><span style={{width:98,fontSize:28,fontWeight:500}}>{d.date}</span>
    <svg viewBox="-200 -200 400 400" width="60" height="60" style={{overflow:'visible',marginRight:18}}><Character look={d.kind as Look}/></svg>
    <span style={{flex:1}}>{d.label}</span><span style={{width:104,textAlign:'right',fontSize:32}}>{d.rain}%</span>
    <span style={{width:96,textAlign:'right',fontWeight:500}}>{d.min}°</span><span style={{width:96,textAlign:'right',fontWeight:900}}>{d.max}°</span>
   </div>;
  })}
  <div style={{position:'absolute',left:0,right:0,bottom:24,fontSize:26,fontWeight:500,textAlign:'center'}}>{weather.sample?'예시 값 · 실제 날씨 아님':'7일 예보 · Open-Meteo'}</div>
 </>;
}

function GlassCard({weather,bright}:{weather:Weather;bright:boolean}){
 const frame=useCurrentFrame();
 const {fps}=useVideoConfig();
 const flip=weather.week.length?interpolate(frame,[(WEEK-.2)*fps,(WEEK+.2)*fps],[0,1],clamp):0;
 const open=frame>=3*fps; // 질문이 끝나는 3초에 숫자를 공개한다.
 const show=(value:string)=>open?value:'?';
 const stats=[['체감',`${weather.feelsLike}°`],['습도',`${weather.humidity}%`],['바람',`${weather.wind}m/s`]];
 const place=weather.sample?'예시 화면':weather.place;
 return <div style={{...glass,position:'absolute',left:80,right:80,top:950,boxSizing:'border-box',borderRadius:64,height:642,color:'white',textShadow:'0 2px 14px rgba(16,32,72,.45)',...(bright?brightGlass:null)}}>
  <div style={{position:'absolute',inset:0,padding:'36px 56px 0',opacity:1-flip}}>
  <div style={{display:'flex',alignItems:'center',gap:16,fontSize:46,fontWeight:700}}>
   <svg width="38" height="48" viewBox="0 0 38 48"><path d="M19 47C8 32 1 26 1 17a18 18 0 0 1 36 0c0 9-7 15-18 30Z" fill={bright?'#D9534A':'white'}/><circle cx="19" cy="18" r="7" fill={bright?'white':'#3E6FB5'}/></svg>{place}
  </div>
  <div style={{display:'flex',alignItems:'center',justifyContent:'space-between',marginTop:6}}>
   <div style={{fontSize:176,fontWeight:900,letterSpacing:-7,whiteSpace:'nowrap'}}>{open?<NumberWheel text={`${weather.temp}°`} start={3*fps} seconds={1.4}/>:<span style={{display:'inline-block',lineHeight:1.3}}>?°</span>}</div>
   <div style={{fontSize:68,fontWeight:900,letterSpacing:-2,textAlign:'right',whiteSpace:'nowrap'}}>{show(weather.label)}</div>
  </div>
  <div style={{display:'flex',gap:20,marginTop:14}}>{stats.map(([name,value])=><div key={name} style={{flex:1,textAlign:'center',padding:'16px 0 22px',borderRadius:32,background:bright?'rgba(255,255,255,.4)':'rgba(255,255,255,.17)',border:'2px solid rgba(255,255,255,.28)'}}><div style={{fontSize:34,fontWeight:500}}>{name}</div><div style={{fontSize:54,fontWeight:900,letterSpacing:-1}}>{show(value)}</div></div>)}</div>
  <div style={{marginTop:16,fontSize:28,fontWeight:500,textAlign:'center',opacity:.95}}>{weather.sample?'예시 값 · 실제 날씨 아님':`${weather.observedAt} 기준 · OpenWeather${weather.located?'':' · 위치 확인 안 됨'}`}</div>
  </div>
  {flip>0?<div style={{position:'absolute',inset:0,padding:'26px 48px 0',opacity:flip}}><WeekList weather={weather} from={WEEK}/></div>:null}
 </div>;
}

function WeatherVideoScene({날씨보기,캐릭터,배경,노래와가사}:Props){
 const map=배경==='노을 지도';
 const sunset=map||배경==='노을';
 const weather=SAMPLES[날씨보기]??(saved as Weather);
 const look=(weather.kind==='clear'&&!weather.isDay?'night':weather.kind) as Look;
 return <>
  <AbsoluteFill style={{fontFamily:FONT}}>
   <Sky look={look} isDay={weather.isDay} sunset={sunset} map={map}/>
   <Wanderer look={look} kind={캐릭터}/>
   <GlassCard weather={weather} bright={sunset}/>
   <Headline weather={weather}/>
   <Progress color="#FFD43B"/>
  {노래와가사?<WeatherSong look={look} bright={sunset}/>:null}
   {map?<div style={{position:'absolute',left:0,right:0,bottom:20,textAlign:'center'}}><span style={{background:'rgba(255,255,255,.8)',color:INK,borderRadius:8,padding:'5px 14px 7px',fontSize:23,fontWeight:500}}>© OpenFreeMap © OpenMapTiles · Data © OpenStreetMap contributors</span></div>:null}
  </AbsoluteFill>
 </>;
}

export function WeatherVideoTall(){
 return <Composition
  id="WeatherVideoTall"
  component={WeatherVideoScene}
  schema={schema}
  durationInFrames={600}
  fps={30}
  width={1080}
  height={1920}
  defaultProps={{
   노래와가사:true,
   날씨보기:'받아온 날씨',
   캐릭터:'고양이',
   배경:'노을',
  }}
 />;
}
