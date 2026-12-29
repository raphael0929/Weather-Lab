import React from 'react';
import {AbsoluteFill,Composition,staticFile,useCurrentFrame,useVideoConfig} from 'remotion';
import {zColor,zTextarea} from '@remotion/zod-types';
import {z} from 'zod';
import {Forecast} from './Forecast.jsx';
import {Rooftop} from './rooftop.element';

// Studio 오른쪽 입력칸에 이 이름 그대로 표시된다.
const schema=z.object({
 자막:z.array(z.object({
  내용:zTextarea(),
  시작초:z.number().min(0).max(8).step(0.01),
  끝초:z.number().min(0).max(8).step(0.01),
 })),
 글자크기:z.number().min(16).max(80).step(1),
 글자색:zColor(),
 배경색:zColor(),
 아래여백:z.number().min(0).max(1100).step(1),
});

// 제목이 '빙판길 주의'로 바뀌는 순간부터 글자 모양 안에 도시 옥상 효과를 채운다.
// 불빛은 1초(30프레임)에 시작하는 내레이션에 반응한다. 소리는 Forecast에서만 낸다.
const VOICE_START=30;
const TITLE='빙판길 주의';
const titleText={x:360,y:239,textAnchor:'middle' as const,fontSize:76,fontWeight:900,letterSpacing:-4,fontFamily:'Malgun Gothic, Apple SD Gothic Neo,sans-serif'};
function RooftopTitle(){
 const frame=useCurrentFrame();
 const {fps}=useVideoConfig();
 const start=Math.ceil(3.55*fps);
 return <AbsoluteFill>
  <svg viewBox="0 0 720 1280" style={{position:'absolute',inset:0}}>
   <defs><clipPath id="rooftop-title" clipPathUnits="userSpaceOnUse"><text {...titleText}>{TITLE}</text></clipPath></defs>
   {frame>=start?<text {...titleText} fill="white" stroke="white" strokeWidth="9" strokeLinejoin="round">{TITLE}</text>:null}
  </svg>
  <AbsoluteFill style={{clipPath:'url(#rooftop-title)'}}>
   <div style={{position:'absolute',left:150,top:146,width:420,height:124,overflow:'hidden',filter:'brightness(1.7)'}}>
    <Rooftop from={start} width={420} height={124} audioSrc={staticFile('voice.mp3')} audioOffsetInSeconds={(start-VOICE_START)/fps} playAudio={false} skyColor="#0b1a3f" buildingColor="#1d3a70" streetColor="#0d1a38" lightColor="#ffc65c" responsive={4}/>
   </div>
  </AbsoluteFill>
 </AbsoluteFill>;
}
function CaptionVideo(props:z.infer<typeof schema>){
 const {fps}=useVideoConfig();
 const seconds=useCurrentFrame()/fps;
 const now=props.자막.find((c)=>seconds>=c.시작초&&seconds<c.끝초&&c.내용.trim()!=='');
 return <AbsoluteFill>
  <Forecast/>
  <RooftopTitle/>
  {now?<div style={{position:'absolute',bottom:props.아래여백,width:'100%',textAlign:'center',fontFamily:'Malgun Gothic, Apple SD Gothic Neo,sans-serif',fontSize:props.글자크기,fontWeight:700,color:props.글자색}}>
   <span style={{display:'inline-block',maxWidth:660,boxSizing:'border-box',background:props.배경색,padding:'16px 23px',borderRadius:12,whiteSpace:'pre-line',wordBreak:'keep-all',overflowWrap:'anywhere'}}>{now.내용}</span>
  </div>:null}
 </AbsoluteFill>;
}

export function CaptionEdit(){
 return <Composition
  id="CaptionEdit"
  component={CaptionVideo}
  schema={schema}
  durationInFrames={240}
  fps={30}
  width={720}
  height={1280}
  defaultProps={{
   자막:[
    {내용:'신림동에 눈이 내려요.',시작초:1.22,끝초:3.1},
    {내용:'외출 전, 미끄러운 길을 조심하세요.',시작초:3.64,끝초:6.49},
   ],
   글자크기:34,
   글자색:'#ffffff',
   배경색:'#112849',
   아래여백:199,
  }}
 />;
}