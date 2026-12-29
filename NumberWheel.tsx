import React from 'react';
import {Easing,interpolate,useCurrentFrame,useVideoConfig} from 'remotion';

// 숫자판이 굴러가다 멈추는 효과. 글자 속 숫자만 돌고 쉼표·단위는 그대로 둔다.
// start: 돌기 시작하는 프레임, seconds: 마지막 자리가 멈출 때까지 걸리는 시간(초)
const STEP=36*Math.PI/180; // 바퀴 한 개에 0~9가 있어 숫자 사이가 36도
const RADIUS=1.6; // 글자 크기의 배수

function Wheel({digit,turns,progress}:{digit:number;turns:number;progress:number}){
 const target=turns*10+digit;
 const at=target*progress;
 const near=Math.round(at);
 const moving=Math.min(1,(target-at)*2); // 멈추면 위아래 숫자를 감춘다.
 return <span style={{position:'relative',display:'inline-block',height:'1.3em',lineHeight:1.3,verticalAlign:'bottom',padding:'0 .08em',margin:'0 -.08em',overflow:'hidden',maskImage:'linear-gradient(transparent 0%,black 16%,black 88%,transparent 100%)'}}>
  <span style={{visibility:'hidden'}}>0</span>
  {[-2,-1,0,1,2].map((d)=>near+d).filter((k)=>k>=0&&k<=target).map((k)=>{
   const angle=(k-at)*STEP;
   return <span key={k} style={{position:'absolute',left:0,right:0,top:0,textAlign:'center',opacity:k===target&&progress===1?1:Math.cos(angle)*(k===near?1:moving),translate:`0px ${Math.sin(angle)*RADIUS}em`,scale:`1 ${Math.cos(angle)}`}}>{k%10}</span>;
  })}
 </span>;
}

export function NumberWheel({text,start=0,seconds=1.2}:{text:string;start?:number;seconds?:number}){
 const frame=useCurrentFrame();
 const {fps}=useVideoConfig();
 const chars=[...text];
 const count=chars.filter((c)=>/\d/.test(c)).length;
 let order=0;
 return <span style={{display:'inline-block',whiteSpace:'pre',lineHeight:1.3,fontVariantNumeric:'tabular-nums'}}>{chars.map((c,i)=>{
  if(!/\d/.test(c))return <span key={i}>{c}</span>;
  order+=1;
  // 왼쪽 자리부터 차례로 멈춘다.
  const end=start+seconds*fps*(count===1?1:0.65+0.35*(order-1)/(count-1));
  const progress=interpolate(frame,[start,end],[0,1],{extrapolateLeft:'clamp',extrapolateRight:'clamp',easing:Easing.out(Easing.cubic)});
  return <Wheel key={i} digit={Number(c)} turns={Math.min(3,order)} progress={progress}/>;
 })}</span>;
}
