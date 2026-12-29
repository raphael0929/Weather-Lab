import React from 'react';
import {AbsoluteFill} from 'remotion';
import {MapFlyover} from './map-flyover.element';

// 좌표는 [경도, 위도] 순서다.
export function MapVideo(){
 return <AbsoluteFill>
  <MapFlyover origin={[126.978,37.5665]} originLabel="서울" destination={[129.0756,35.1796]} destinationLabel="부산" routeColor="#ffc65c" lineWidth={12}/>
 </AbsoluteFill>;
}