import React from 'react';
import {AbsoluteFill,Composition,Img,staticFile} from 'remotion';
import {z} from 'zod';
import {NewsReelVideo,schema as NewsReelSchema} from './NewsReel.tsx';
import {NewsBriefVideo,schema as NewsBriefSchema} from './NewsBrief.tsx';
import {ReelsCaptionVideo,schema as ReelsCaptionSchema} from './ReelsCaption.tsx';
import {DataChartVideo,schema as DataChartSchema} from './DataChart.tsx';
import {ProductPromoVideo,schema as ProductPromoSchema} from './ProductPromo.tsx';
import {CardNewsVideo,schema as CardNewsSchema} from './CardNews.tsx';
import {MapStoryVideo,schema as MapStorySchema} from './MapStory.tsx';

// 기존 영상은 그대로 불러오고, 그 위나 옆에 앵커 창만 더한다.
const FONT='"Noto Sans KR","Malgun Gothic","Apple SD Gothic Neo",sans-serif';
const extra={앵커표시:z.string()};

export function AnchorWindow({label,style,labelSize=22}:{label:string;style:React.CSSProperties;labelSize?:number}){
 return <div style={{position:'absolute',boxSizing:'border-box',overflow:'hidden',borderRadius:28,border:'5px solid white',background:'#17305C',boxShadow:'0 14px 40px rgba(8,16,34,.4)',fontFamily:FONT,...style}}>
  <Img src={staticFile('anchor.png')} style={{width:'100%',height:'100%',objectFit:'cover',display:'block'}}/>
  {label?<div style={{position:'absolute',left:10,bottom:10,background:'rgba(14,26,43,.82)',color:'white',borderRadius:8,padding:'3px 10px 5px',fontSize:labelSize,fontWeight:700,whiteSpace:'nowrap'}}>{label}</div>:null}
 </div>;
}

// 가로 영상: 왼쪽에 앵커, 오른쪽에 원래 영상을 줄여서 놓는다.
const SCALE=0.66;
function Studio({title,label,note,children}:{title:string;label:string;note?:string;children:React.ReactNode}){
 return <AbsoluteFill style={{background:'linear-gradient(135deg,#0B1526,#1B3566)',fontFamily:FONT,color:'white'}}>
  <div style={{position:'absolute',left:40,top:92,display:'flex',alignItems:'center',gap:24,fontSize:58,fontWeight:900,letterSpacing:-2,whiteSpace:'nowrap'}}><div style={{width:12,height:58,background:'#E0423A'}}/>{title}</div>
  <AnchorWindow label={label} labelSize={24} style={{left:40,top:210,width:540,height:1080*SCALE}}/>
  <div style={{position:'absolute',left:612,top:210,width:1920*SCALE,height:1080*SCALE,borderRadius:28,overflow:'hidden',boxShadow:'0 14px 40px rgba(8,16,34,.4)'}}>
   <div style={{position:'absolute',left:0,top:0,width:1920,height:1080,transformOrigin:'0 0',scale:SCALE}}>{children}</div>
  </div>
  {note?<div style={{position:'absolute',right:41,top:944,fontSize:22,color:'#D5E0F5'}}>{note}</div>:null}
 </AbsoluteFill>;
}

// 세로 영상: 앵커 사진을 위쪽 가운데에 고정한다. 크기와 자리는 바뀌지 않는다.
function TallAnchor({label}:{label:string}){
 return <AnchorWindow label={label} labelSize={20} style={{left:390,top:264,width:300,height:300}}/>;
}
const NewsReelAnchorSchema=NewsReelSchema.extend(extra);
function NewsReelAnchorVideo(p:z.infer<typeof NewsReelAnchorSchema>){
 return <AbsoluteFill><NewsReelVideo {...p}/><TallAnchor label={p.앵커표시}/></AbsoluteFill>;
}

const NewsBriefAnchorSchema=NewsBriefSchema.extend(extra);
function NewsBriefAnchorVideo(p:z.infer<typeof NewsBriefAnchorSchema>){
 return <Studio title={p.꼭지} label={p.앵커표시}><NewsBriefVideo {...p}/></Studio>;
}

const ReelsCaptionAnchorSchema=ReelsCaptionSchema.extend(extra);
function ReelsCaptionAnchorVideo(p:z.infer<typeof ReelsCaptionAnchorSchema>){
 return <AbsoluteFill><ReelsCaptionVideo {...p}/><TallAnchor label={p.앵커표시}/></AbsoluteFill>;
}

const DataChartAnchorSchema=DataChartSchema.extend(extra);
function DataChartAnchorVideo(p:z.infer<typeof DataChartAnchorSchema>){
 return <Studio title={p.제목} label={p.앵커표시}><DataChartVideo {...p}/></Studio>;
}

const ProductPromoAnchorSchema=ProductPromoSchema.extend(extra);
function ProductPromoAnchorVideo(p:z.infer<typeof ProductPromoAnchorSchema>){
 return <Studio title={`${p.제품첫줄} ${p.제품둘째줄}`} label={p.앵커표시}><ProductPromoVideo {...p}/></Studio>;
}

const CardNewsAnchorSchema=CardNewsSchema.extend(extra);
function CardNewsAnchorVideo(p:z.infer<typeof CardNewsAnchorSchema>){
 return <AbsoluteFill><CardNewsVideo {...p}/><AnchorWindow label={p.앵커표시} labelSize={18} style={{left:808,top:96,width:200,height:200}}/></AbsoluteFill>;
}

const MapStoryAnchorSchema=MapStorySchema.extend(extra);
function MapStoryAnchorVideo(p:z.infer<typeof MapStoryAnchorSchema>){
 return <Studio title={`${p.출발} → ${p.도착}`} label={p.앵커표시} note={p.지도출처}><MapStoryVideo {...p}/></Studio>;
}

export function NewsReelAnchor(){
 return <Composition
  id="NewsReelAnchor"
  component={NewsReelAnchorVideo}
  schema={NewsReelAnchorSchema}
  durationInFrames={450}
  fps={30}
  width={1080}
  height={1920}
  defaultProps={{
   머리말:'오늘의 수출 뉴스',
   후킹첫줄:'AI 반도체 수출',
   후킹강조:'역대 최대',
   후킹배경글자:'AI',
   후킹알약:'12월 1~20일 기준',
   자막:[
    {윗줄:'12월 1~20일',아랫줄:'수출액 87억 달러',배경글자:'87억'},
    {윗줄:'전년 대비',아랫줄:'21% 늘었습니다',배경글자:'+21%'},
    {윗줄:'AI 반도체 수출',아랫줄:'역대 최대입니다',배경글자:'최대'},
   ],
   정리작은글:'87억 달러, 전년 대비',
   정리큰글:'+21%',
   버튼:'저장 · 팔로우',
   출처:'산업통상자원부 · 관세청',
   강조색:'#FFD43B',
   앵커표시:'AI 합성 앵커',
  }}
 />;
}

export function NewsBriefAnchor(){
 return <Composition
  id="NewsBriefAnchor"
  component={NewsBriefAnchorVideo}
  schema={NewsBriefAnchorSchema}
  durationInFrames={720}
  fps={30}
  width={1920}
  height={1080}
  defaultProps={{
   꼭지:'12월 1~20일 수출 동향',
   헤드라인:'AI 반도체 수출 역대 최대',
   강조:'역대 최대',
   서브:'12월 1~20일 87억 달러 · 전년 대비 +21%',
   카드:[
    {이름:'수출액',부호:'',값:87,단위:'억 달러',설명:'12월 1~20일'},
    {이름:'증가율',부호:'+',값:21,단위:'%',설명:'전년 대비'},
    {이름:'역대 순위',부호:'',값:1,단위:'위',설명:'역대 최대 실적'},
   ],
   요점:['12월 1~20일 수출액 87억 달러','전년 대비 21% 증가','AI 반도체 수출 역대 최대'],
   출처:['산업통상자원부','관세청'],
   포인트색:'#E0423A',
   앵커표시:'AI 합성 앵커',
  }}
 />;
}

export function ReelsCaptionAnchor(){
 return <Composition
  id="ReelsCaptionAnchor"
  component={ReelsCaptionAnchorVideo}
  schema={ReelsCaptionAnchorSchema}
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
   앵커표시:'AI 합성 앵커',
  }}
 />;
}

export function DataChartAnchor(){
 return <Composition
  id="DataChartAnchor"
  component={DataChartAnchorVideo}
  schema={DataChartAnchorSchema}
  durationInFrames={480}
  fps={30}
  width={1920}
  height={1080}
  defaultProps={{
   제목:'월별 신규 구독자 수',
   단위:'명',
   막대:[{이름:'1월',값:32},{이름:'2월',값:48},{이름:'3월',값:41},{이름:'4월',값:76},{이름:'5월',값:92}],
   강조할이름:'5월',
   출처:'자체 집계',
   기본색:'#3D6BF5',
   강조색:'#FFD43B',
   앵커표시:'AI 합성 앵커',
  }}
 />;
}

export function ProductPromoAnchor(){
 return <Composition
  id="ProductPromoAnchor"
  component={ProductPromoAnchorVideo}
  schema={ProductPromoAnchorSchema}
  durationInFrames={450}
  fps={30}
  width={1920}
  height={1080}
  defaultProps={{
   제품첫줄:'데일리',
   제품둘째줄:'수분 크림',
   포인트:['24시간 보습','민감성 테스트 완료','식물 유래 성분'],
   정가:29000,
   할인율:30,
   버튼:'지금 주문하기',
   강조색:'#FFD43B',
   앵커표시:'AI 합성 앵커',
  }}
 />;
}

export function CardNewsAnchor(){
 return <Composition
  id="CardNewsAnchor"
  component={CardNewsAnchorVideo}
  schema={CardNewsAnchorSchema}
  calculateMetadata={({props})=>({durationInFrames:(props.본문.length+2)*80+10})}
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
   앵커표시:'AI 합성 앵커',
  }}
 />;
}

export function MapStoryAnchor(){
 return <Composition
  id="MapStoryAnchor"
  component={MapStoryAnchorVideo}
  schema={MapStoryAnchorSchema}
  durationInFrames={540}
  fps={30}
  width={1920}
  height={1080}
  defaultProps={{
   출발:'강남역',
   도착:'한강공원',
   중간핀위치:0.51,
   중간핀제목:'중간 지점',
   중간핀설명:'고속터미널 부근',
   거리:'4.2km',
   시간:'도보 52분',
   지도출처:'© OpenFreeMap © OpenMapTiles · Data © OpenStreetMap contributors',
   경로색:'#3D6BF5',
   강조색:'#FFD43B',
   앵커표시:'AI 합성 앵커',
  }}
 />;
}
