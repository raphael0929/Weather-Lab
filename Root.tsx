import {linearTiming,TransitionSeries} from '@remotion/transitions';
import {fade} from '@remotion/transitions/fade';
import React from 'react';
import {z} from 'zod';
import {AnchorWindow,NewsReelAnchor,NewsBriefAnchor,ReelsCaptionAnchor,DataChartAnchor,ProductPromoAnchor,CardNewsAnchor,MapStoryAnchor} from './AnchorVideos.tsx';
import {CaptionEdit} from './CaptionEdit.tsx';
import {Forecast} from './Forecast.jsx';
import {MapNavi3D} from './MapNavi3D.tsx';
import {MapThree3D} from './MapThree3D.tsx';
import {MapWalk3D} from './MapWalk3D.tsx';
import {ParisBag} from './ParisBag.tsx';
import {MapStory} from './MapStory.tsx';
import {MapVideo} from './MapVideo.jsx';
import {NewsBrief} from './NewsBrief.tsx';
import {NewsReel} from './NewsReel.tsx';
import {ReelsCaption} from './ReelsCaption.tsx';
import {CardNews} from './CardNews.tsx';
import {DataChart} from './DataChart.tsx';
import {BrightenPromo} from './BrightenPromo.tsx';
import {ProductPromo} from './ProductPromo.tsx';
import {WeatherLive} from './WeatherLive.jsx';
import {WeatherVideo} from './WeatherVideo.tsx';
import {WeatherVideoTall} from './WeatherVideoTall.tsx';
import weather from './weather.json';
import {AbsoluteFill,Composition,Img,interpolate,spring,staticFile,useCurrentFrame,useVideoConfig,Sequence} from 'remotion';
// bounce는 WeatherFinal에서만 켠다. 제목이 spring으로 통통 튀며 나타난다.
function WeatherEnd({bounce=false}:{bounce?:boolean}){
 const frame=useCurrentFrame();
 const {fps,durationInFrames}=useVideoConfig();
 const pop=spring({frame:frame-5,fps,config:{damping:11}});
 return <AbsoluteFill style={{background:'linear-gradient(to bottom,#112957,#357bd4)',fontFamily:'Malgun Gothic, Apple SD Gothic Neo,sans-serif'}}>
 <Img src={staticFile('snow.svg')} style={{position:'absolute',left:200,top:480,width:320,height:320,scale:interpolate(frame,[0,durationInFrames-1],[1,1.1],{extrapolateLeft:'clamp',extrapolateRight:'clamp'})}}/>
 <div style={{position:'absolute',top:860,width:'100%',textAlign:'center',color:'white',fontSize:54,fontWeight:700,opacity:bounce?pop:interpolate(frame,[0,0.5*fps],[0,1],{extrapolateLeft:'clamp',extrapolateRight:'clamp'}),scale:bounce?0.7+0.3*pop:1,translate:bounce?`0px ${(1-pop)*30}px`:interpolate(frame,[0,0.5*fps],['0px 30px','0px 0px'],{extrapolateLeft:'clamp',extrapolateRight:'clamp'})}}>내일도 만나요!</div>
 </AbsoluteFill>
}
function WeatherFinal(){
 return <AbsoluteFill>
 <TransitionSeries>
 <TransitionSeries.Sequence durationInFrames={250} name="Answer"><Forecast answer/></TransitionSeries.Sequence>
 <TransitionSeries.Transition presentation={fade()} timing={linearTiming({durationInFrames:10})}/>
 <TransitionSeries.Sequence durationInFrames={90} name="WeatherEnd"><WeatherEnd bounce/></TransitionSeries.Sequence>
 </TransitionSeries>
 </AbsoluteFill>
}
function WeatherFinalAnchor(){
 return <AbsoluteFill><WeatherFinal/><AnchorWindow label="AI 합성 앵커" labelSize={18} style={{left:40,top:312,width:190,height:190}}/></AbsoluteFill>
}
// Studio의 Default Props에서 answer를 켜고 끌 수 있게 한다.
const forecastSchema=z.object({
 answer:z.boolean(),
});
export const Root=()=><>
 <Composition
  id="Practice"
  component={Forecast}
  schema={forecastSchema}
  durationInFrames={240}
  fps={30}
  width={720}
  height={1280}
  defaultProps={{
   answer:false,
  }}
 />
 <Composition
  id="Answer"
  component={Forecast}
  schema={forecastSchema}
  durationInFrames={240}
  fps={30}
  width={720}
  height={1280}
  defaultProps={{
   answer:true,
  }}
 />
 <Composition id="WeatherEnd" component={WeatherEnd} durationInFrames={90} fps={30} width={720} height={1280}/>
 <Composition id="WeatherFinal" component={WeatherFinal} durationInFrames={330} fps={30} width={720} height={1280}/>
 <Composition id="WeatherLive" component={WeatherLive} defaultProps={{weather}} durationInFrames={240} fps={30} width={720} height={1280}/>
 <CaptionEdit/>
 <Composition id="MapFlyover" component={MapVideo} durationInFrames={240} fps={30} width={720} height={1280}/>
 <NewsBrief/>
 <NewsReel/>
 <ReelsCaption/>
 <DataChart/>
 <BrightenPromo/>
 <ProductPromo/>
 <CardNews/>
 <MapStory/>
 <NewsReelAnchor/>
 <NewsBriefAnchor/>
 <ReelsCaptionAnchor/>
 <DataChartAnchor/>
 <ProductPromoAnchor/>
 <CardNewsAnchor/>
 <MapStoryAnchor/>
 <Composition id="WeatherFinalAnchor" component={WeatherFinalAnchor} durationInFrames={330} fps={30} width={720} height={1280}/>
 <WeatherVideo/>
 <WeatherVideoTall/>
 <MapNavi3D/>
 <ParisBag/>
 <MapWalk3D/>
 <MapThree3D/>
</>;
