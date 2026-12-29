import React from 'react';
import {getRemotionEnvironment,useCurrentFrame,useVideoConfig} from 'remotion';

// 하늘색 바탕의 디지털 시계 (한국 시간).
// 미리보기에서는 지금 시각이 계속 흐르고, 파일로 뽑으면 뽑기 시작한 시각부터 흐른다.
const ON=['abcdef','bc','abged','abgcd','fgbc','afgcd','afgedc','abc','abcdefg','abcdfg'];
const BAR:Record<string,string>={
 a:'M9 3H41L34 11H16Z',g:'M11 45L16 41H34L39 45L34 49H16Z',d:'M9 87H41L34 79H16Z',
 f:'M6 6L14 14V37L9 42L6 39Z',b:'M44 6L36 14V37L41 42L44 39Z',e:'M6 84L14 76V53L9 48L6 51Z',c:'M44 84L36 76V53L41 48L44 51Z',
};
const INK='#0B2A4A';

export function DigitalClock({startedAt}:{startedAt?:number}){
 const frame=useCurrentFrame();
 const {fps}=useVideoConfig();
 const live=!getRemotionEnvironment().isRendering;
 const [now,setNow]=React.useState(()=>Date.now());
 React.useEffect(()=>{if(!live)return;const id=setInterval(()=>setNow(Date.now()),200);return ()=>clearInterval(id);},[live]);
 const seoul=new Date((live?now:(startedAt??now)+frame/fps*1000)+9*3600000);
 const hour=seoul.getUTCHours();
 const text=[hour%12||12,seoul.getUTCMinutes(),seoul.getUTCSeconds()].map((n)=>String(n).padStart(2,'0')).join(':');
 return <div style={{position:'absolute',left:0,right:0,top:56,display:'flex',justifyContent:'center'}}>
  <div style={{display:'flex',alignItems:'center',gap:22,background:'#87CEEB',border:'4px solid white',borderRadius:26,padding:'18px 32px',boxShadow:'0 14px 40px rgba(14,26,43,.35)',color:INK}}>
   <span style={{fontSize:38,fontWeight:900,whiteSpace:'nowrap'}}>{hour<12?'오전':'오후'}</span>
   <svg width="386" height="80" viewBox="0 0 434 90">{(()=>{let x=0;return [...text].map((c,i)=>{const at=x;x+=c===':'?32:62;return <g key={i} transform={`translate(${at} 0)`} fill={INK}>{c===':'?<><rect x="6" y="24" width="11" height="11" rx="2"/><rect x="6" y="56" width="11" height="11" rx="2"/></>:Object.entries(BAR).map(([name,d])=><path key={name} d={d} opacity={ON[Number(c)].includes(name)?1:.09}/>)}</g>;});})()}</svg>
  </div>
 </div>;
}
