import React from 'react';
import {AbsoluteFill,Composition,Img,interpolate,spring,staticFile,useCurrentFrame,useVideoConfig} from 'remotion';
import {z} from 'zod';
import {NumberWheel} from './NumberWheel.tsx';
import {WeatherSong} from './WeatherSong.tsx';
import {Character,SAMPLES,degree,type Look,type Weather} from './WeatherVideoTall.tsx';
import saved from './weather-video.json';

// 강의 자료 모양의 가로 날씨 화면. 예전 세로 영상은 WeatherVideoTall이다.
const schema=z.object({
 제목:z.string(),
 날씨보기:z.enum(['받아온 날씨','맑음','맑은 밤','구름','비','천둥번개','눈','안개']),
 앵커표시:z.string(),
 노래와가사:z.boolean(),
});
type Props=z.infer<typeof schema>;

const FONT='"Noto Sans KR","Malgun Gothic","Apple SD Gothic Neo",sans-serif';
const WEEK=10; // 7일 예보로 바뀌는 시각(초)
const LEFT=62;
const clamp={extrapolateLeft:'clamp',extrapolateRight:'clamp'} as const;

function useRise(from:number){
 const frame=useCurrentFrame();
 const {fps}=useVideoConfig();
 const p=spring({frame:frame-from*fps,fps,config:{damping:200},durationInFrames:16});
 return {opacity:p,translate:`${(1-p)*36}px 0px`};
}
function Line({level,from,children}:{level:number;from:number;children:React.ReactNode}){
 return <div style={{display:'flex',alignItems:'center',height:96,marginLeft:level*74,fontSize:74,letterSpacing:-2,whiteSpace:'nowrap',...useRise(from)}}><span style={{width:62}}>-</span>{children}</div>;
}
function Now({weather}:{weather:Weather}){
 const {fps}=useVideoConfig();
 return <>
  <Line level={0} from={-1}>{weather.sample?'예시':weather.place} 지금 날씨</Line>
  <Line level={1} from={.8}>{weather.label}, 기온&nbsp;<b><NumberWheel text={`${weather.temp}°`} start={Math.round(.9*fps)} seconds={1.4}/></b></Line>
  <Line level={1} from={2.4}>체감 온도&nbsp;<b>{weather.feelsLike}°</b></Line>
  <Line level={1} from={4}>습도 {weather.humidity}%, 바람 {weather.wind}m/s</Line>
  <Line level={0} from={5.6}>오늘의 한마디</Line>
  <Line level={1} from={6.4}>{weather.advice}</Line>
 </>;
}
function WeekRow({day,first,from,peak}:{day:Weather['week'][number];first:boolean;from:number;peak:string}){
 const frame=useCurrentFrame();
 const {fps}=useVideoConfig();
 const mark=peak?interpolate(frame,[14*fps,14.5*fps],[0,1],clamp):0;
 return <div style={{position:'relative',display:'flex',alignItems:'center',height:74,marginLeft:74,width:1255,fontSize:50,letterSpacing:-1,whiteSpace:'nowrap',...useRise(from)}}>
  <div style={{position:'absolute',left:-14,top:4,bottom:4,width:`${mark*100}%`,background:'#FFD95A',borderRadius:12}}/>
  <div style={{position:'relative',display:'flex',alignItems:'center',width:'100%'}}>
   <span style={{width:44}}>-</span><span style={{width:104,fontWeight:700}}>{first?'오늘':day.day}</span><span style={{width:130,fontSize:38,color:'#555'}}>{day.date}</span>
   <svg viewBox="-200 -200 400 400" width="62" height="62" style={{overflow:'visible',marginRight:22,filter:'drop-shadow(0 1px 2px rgba(40,50,80,.55))'}}><Character look={day.kind as Look}/></svg>
   <span style={{width:262}}>{day.label}</span><span style={{width:210,fontSize:38,color:'#555'}}>비·눈 {day.rain}%</span>
   <span style={{width:110,textAlign:'right'}}>{day.min}°</span><span style={{width:34,textAlign:'center'}}>/</span><b style={{width:80,textAlign:'right'}}>{day.max}°</b>
   {peak?<span style={{marginLeft:22,fontSize:30,fontWeight:700,opacity:mark}}>{peak}</span>:null}
  </div>
 </div>;
}
function Week({weather}:{weather:Weather}){
 const hot=Math.max(...weather.week.map((d)=>d.max))>=25;
 const peak=[...weather.week].sort((a,b)=>hot?b.max-a.max:a.min-b.min)[0];
 return <>
  <Line level={0} from={WEEK-.1}>앞으로 일주일 날씨</Line>
  {weather.week.map((day,i)=><WeekRow key={day.date} day={day} first={i===0} from={WEEK+.3+i*.25} peak={day===peak?(hot?'최고 더위':'최저 추위'):''}/>)}
 </>;
}

function WeatherSlide({제목,날씨보기,앵커표시,노래와가사}:Props){
 const frame=useCurrentFrame();
 const {fps}=useVideoConfig();
 const weather=SAMPLES[날씨보기]??(saved as Weather);
 const look=weather.kind==='clear'&&!weather.isDay?'night':weather.kind;
 const week=weather.week.length>0&&frame>=WEEK*fps;
 const leave=weather.week.length?interpolate(frame,[(WEEK-.3)*fps,WEEK*fps],[1,0],clamp):1;
 const source=weather.sample?'예시 값 · 실제 날씨 아님':week?'7일 예보 · Open-Meteo':`${weather.observedAt} 기준 · OpenWeather${weather.located?'':' · 위치 확인 안 됨'}`;
 return <AbsoluteFill style={{background:'#FCFCF7',fontFamily:FONT,color:'black'}}>
  <div style={{position:'absolute',left:0,top:0,width:1920,height:4,background:'#1FB5A3'}}/>
  <div style={{position:'absolute',left:0,top:4,width:4,bottom:0,background:'#1FB5A3'}}/>
  <div style={{position:'absolute',left:4,top:4,width:29,bottom:0,background:'#E8A600'}}/>
  <div style={{position:'absolute',left:LEFT+6,top:46,fontSize:56,fontWeight:700,color:'#8D5B00',letterSpacing:-1,whiteSpace:'nowrap'}}>{제목}</div>
  <div style={{position:'absolute',left:LEFT+8,top:134,fontSize:26,color:'#666'}}>{source}</div>
  <div style={{position:'absolute',left:LEFT,top:week?186:212}}>{week?<Week weather={weather}/>:<div style={{opacity:leave}}><Now weather={weather}/></div>}</div>
  <div style={{position:'absolute',left:1422,top:110,width:376,height:663,overflow:'hidden'}}>
   <Img src={staticFile('anchor.png')} style={{width:'100%',height:'100%',objectFit:'cover',objectPosition:'52% 50%',display:'block'}}/>
   {앵커표시?<div style={{position:'absolute',left:10,bottom:10,background:'rgba(14,26,43,.8)',color:'white',borderRadius:6,padding:'2px 10px 5px',fontSize:22,fontWeight:700}}>{앵커표시}</div>:null}
  </div>
  <Img src={staticFile('waveplay-logo.png')} style={{position:'absolute',right:10,bottom:34,width:732}}/>
  {노래와가사?<WeatherSong look={look} bright place={{left:LEFT+8,right:770,top:838,textAlign:'left',color:'#8D5B00',textShadow:'none'}} titlePlace={{left:LEFT+8,right:770,top:1030,textAlign:'left',color:'#666',fontSize:24}}/>:null}
 </AbsoluteFill>;
}

export function WeatherVideo(){
 return <Composition
  id="WeatherVideo"
  component={WeatherSlide}
  schema={schema}
  durationInFrames={600}
  fps={30}
  width={1920}
  height={1080}
  defaultProps={{
   제목:'MBC AI저널리즘 과정',
   날씨보기:'받아온 날씨',
   앵커표시:'AI 합성 앵커',
   노래와가사:true,
  }}
 />;
}
