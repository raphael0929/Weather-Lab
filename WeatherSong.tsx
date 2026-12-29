import React from 'react';
import {Audio} from '@remotion/media';
import {Easing,interpolate,staticFile,useCurrentFrame,useVideoConfig} from 'remotion';

// 직접 지은 노래와 가사. 가사는 8줄이고 한 줄에 2.5초씩, 음악의 한 마디와 맞는다.
const SONGS:Record<string,{title:string;lines:string[]}>={
 clear:{title:'햇살 주머니',lines:['창문 너머 햇살이 톡톡','오늘은 네가 먼저 생각나','골목마다 노란 빛이 번지고','발걸음이 저절로 가벼워','랄라 바람도 박자를 맞추고','랄라 그림자도 춤을 춰','이 빛을 주머니에 담아서','너에게 달려가는 길']},
 night:{title:'달빛 이불',lines:['지붕 위에 달이 앉은 밤','고양이 하품은 별이 되고','불 켜진 창문을 세어 보며','가만히 네 이름을 불러','잘 자, 조그만 꿈들아','잘 자, 오늘의 걱정아','달빛 이불 한 장 덮고','아침까지 천천히 걷자']},
 clouds:{title:'구름 버스',lines:['느릿느릿 구름 버스가 와','어디로 갈지는 묻지 않을래','회색 하늘도 가만히 보면','솜사탕처럼 부드러운걸','둥실둥실 마음을 띄우고','두근두근 창가에 앉아','다음 정류장 이름은 아마','너의 웃음일 거야']},
 rain:{title:'우산 하나',lines:['톡톡 빗방울이 문을 두드려','우산 하나를 활짝 펼치면','동그란 우리만의 작은 방','젖은 신발도 괜찮아','빗소리에 발을 맞추고','물웅덩이에 하늘을 담아','이 비가 그치지 않아도','조금 더 걷고 싶어']},
 thunder:{title:'번쩍번쩍 밤',lines:['번쩍, 하늘이 사진을 찍고','쿵쿵, 구름이 북을 쳐','커튼 뒤에 숨은 고양이야','내 무릎으로 올라오렴','큰 소리는 금방 지나가','따뜻한 불을 켜 두자','폭풍이 떠난 자리에는','맑은 아침이 올 거야']},
 snow:{title:'하얀 발자국',lines:['소리 없이 눈이 내려와','온 동네가 하얀 종이가 돼','첫 줄은 내 발자국으로','둘째 줄은 네 발자국으로','빨간 목도리를 나눠 두르고','호호 입김으로 그린 하트','녹지 않는 눈사람처럼','오래오래 웃고 있자']},
 fog:{title:'안개 산책',lines:['안개가 길을 살짝 숨겨도','네 목소리는 가까이 있어','한 걸음 앞만 보이면 돼','서두를 필요는 없으니까','하얀 숨 사이로 천천히','손끝으로 길을 찾아가','흐릿한 아침이 걷히면','네가 서 있을 것 같아']},
};
const LINE=2.5, HEIGHT=64;

export function WeatherSong({look,bright,place,titlePlace}:{look:string;bright:boolean;place?:React.CSSProperties;titlePlace?:React.CSSProperties}){
 const frame=useCurrentFrame();
 const {fps}=useVideoConfig();
 const song=SONGS[look]??SONGS.clouds;
 const t=frame/fps/LINE;
 const now=Math.floor(t);
 // 한 줄이 끝날 때마다 부드럽게 위로 올라간다.
 const move=interpolate(t-now,[.78,1],[0,1],{extrapolateLeft:'clamp',easing:Easing.inOut(Easing.cubic)});
 const n=song.lines.length;
 return <>
  <Audio src={staticFile(`music/${look}.mp3`)} volume={0.7}/>
  <div style={{position:'absolute',left:72,right:72,top:1612,height:HEIGHT*3,overflow:'hidden',maskImage:'linear-gradient(transparent,black 26%,black 74%,transparent)',color:bright?'#40204F':'white',textShadow:bright?'0 0 14px rgba(255,255,255,.7)':'0 3px 14px rgba(0,0,0,.55)',textAlign:'center',...place}}>
   {[-1,0,1,2].map((d)=>{
    const near=Math.max(0,1-Math.abs(d-move));
    return <div key={now+d} style={{position:'absolute',left:0,right:0,top:(d+1-move)*HEIGHT,height:HEIGHT,lineHeight:`${HEIGHT}px`,fontSize:44,fontWeight:800,whiteSpace:'nowrap',opacity:.5+.5*near,scale:.86+.14*near,transformOrigin:place?'0 50%':'50% 50%'}}>{song.lines[(now+d+n)%n]}</div>;
   })}
  </div>
  <div style={{position:'absolute',left:0,right:0,top:1806,textAlign:'center',fontSize:26,fontWeight:700,color:bright?'#40204F':'white',...titlePlace}}>♪ {song.title}</div>
 </>;
}
