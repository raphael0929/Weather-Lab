import React from 'react';
import {AbsoluteFill,interpolate,useCurrentFrame,useVideoConfig} from 'remotion';

const SKY={
 clear:['#1c5fb8','#5aa9ee','#cfeaff'],
 night:['#0a1433','#1d3166','#48639f'],
 clouds:['#33475f','#66809c','#b9c9d8'],
 fog:['#4a5663','#828e9a','#c3cad0'],
 rain:['#15263d','#30506f','#6c8aa3'],
 thunder:['#12142b','#2f3157','#5c6288'],
 snow:['#122859','#487bc1','#cde6ff'],
};
const clamp={extrapolateLeft:'clamp',extrapolateRight:'clamp'};

function Cloud({x,y,size,speed,opacity=0.9}){
 const frame=useCurrentFrame();
 return <g transform={`translate(${x+frame*speed} ${y}) scale(${size})`} fill="white" opacity={opacity}>
  <circle cx="-62" cy="8" r="42"/><circle cx="-8" cy="-22" r="60"/><circle cx="58" cy="2" r="46"/><rect x="-104" y="2" width="208" height="50" rx="25"/>
 </g>;
}

function Sky({kind,isDay}){
 const frame=useCurrentFrame();
 const wet=kind==='rain'||kind==='thunder';
 return <svg viewBox="0 0 720 1280" style={{position:'absolute',inset:0}}>
  {!isDay&&kind==='clear'&&Array.from({length:60},(_,i)=><circle key={i} cx={(i*197)%720} cy={(i*131)%760} r={1+i%3} fill="white" opacity={0.5+0.4*Math.sin(frame/18+i)}/>)}
  {(kind==='clear'||kind==='clouds')&&(isDay
   ?<g><circle cx="360" cy="420" r={118+4*Math.sin(frame/20)} fill="#ffe9a3" opacity=".35"/><circle cx="360" cy="420" r="88" fill="#ffe08a"/></g>
   :<circle cx="360" cy="420" r="84" fill="#fff1bd"/>)}
  {kind!=='clear'&&kind!=='fog'&&<g><Cloud x={250} y={440} size={1.15} speed={0.14}/><Cloud x={455} y={390} size={0.85} speed={-0.1} opacity={0.75}/></g>}
  {kind==='fog'&&Array.from({length:6},(_,i)=><rect key={i} x={90+(i%2)*60+Math.sin(frame/40+i)*28} y={320+i*38} width={440-(i%3)*50} height="16" rx="8" fill="white" opacity=".6"/>)}
  {wet&&Array.from({length:80},(_,i)=><line key={i} x1={(i*173)%720} x2={(i*173)%720-7} y1={(i*251+frame*(20+i%6))%1330-50} y2={(i*251+frame*(20+i%6))%1330-16} stroke="white" strokeWidth="3" strokeLinecap="round" opacity=".4"/>)}
  {kind==='thunder'&&<path d="M372 490L318 590H362L336 680L424 562H376L404 490Z" transform="translate(93 122) scale(.75)" fill="#ffe08a"/>}
  {kind==='snow'&&Array.from({length:110},(_,i)=><circle key={i} cx={(i*173)%720+Math.sin(i+frame/36)*16} cy={(i*251+frame*(1+i%4))%1290-5} r={2+i%5} fill="white" opacity=".76"/>)}
 </svg>;
}

function Rise({from,style,children}){
 const frame=useCurrentFrame();
 const {fps}=useVideoConfig();
 const start=from*fps, end=start+0.5*fps;
 return <div style={{...style,opacity:interpolate(frame,[start,end],[0,1],clamp),translate:interpolate(frame,[start,end],['0px 30px','0px 0px'],clamp)}}>{children}</div>;
}

export function WeatherLive({weather}){
 const {kind,isDay}=weather;
 const colors=SKY[!isDay&&kind==='clear'?'night':kind]??SKY.clouds;
 const items=[['체감',`${weather.feelsLike}°`],['습도',`${weather.humidity}%`],['바람',`${weather.wind}m/s`]];
 return <AbsoluteFill style={{background:`linear-gradient(${colors[0]},${colors[1]} 61%,${colors[2]})`,color:'white',fontFamily:'Malgun Gothic, Apple SD Gothic Neo,sans-serif',textAlign:'center'}}>
  <Sky kind={kind} isDay={isDay}/>
  <Rise from={0} style={{position:'absolute',top:100,width:'100%',fontSize:30,letterSpacing:4}}>서울  /  신림동</Rise>
  <Rise from={0.2} style={{position:'absolute',top:158,width:'100%',fontSize:76,fontWeight:900,letterSpacing:-3}}>{weather.label}</Rise>
  <Rise from={0.6} style={{position:'absolute',top:600,width:'100%',fontSize:190,fontWeight:900,letterSpacing:-8,lineHeight:1.1,textShadow:'0 4px 24px rgba(10,25,60,.35)'}}>{weather.temp}°</Rise>
  <Rise from={1} style={{position:'absolute',top:850,left:60,right:60,display:'flex',padding:'26px 0',borderRadius:24,background:'rgba(12,28,62,.62)'}}>
   {items.map(([name,value])=><div key={name} style={{flex:1}}><div style={{fontSize:26,color:'#d2e6ff'}}>{name}</div><div style={{fontSize:42,fontWeight:700,marginTop:6}}>{value}</div></div>)}
  </Rise>
  <Rise from={1.5} style={{position:'absolute',top:1040,width:'100%',fontSize:34,fontWeight:700}}><span style={{display:'inline-block',background:'#112849',padding:'14px 26px',borderRadius:12}}>{weather.advice}</span></Rise>
  <div style={{position:'absolute',bottom:62,width:'100%',fontSize:22,color:'#0f2145',fontWeight:700}}><span style={{background:'rgba(255,255,255,.72)',padding:'6px 16px',borderRadius:8}}>{weather.sample?'예시 값 · 실제 날씨 아님':`${weather.observedAt} 기준 · OpenWeather`}</span></div>
 </AbsoluteFill>;
}