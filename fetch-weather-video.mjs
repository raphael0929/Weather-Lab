// 현재 위치의 날씨를 받아 weather-video.json에 저장한다. 실행: npm run weather-video
// 키는 이 파일에서만 읽고 영상이나 저장 파일에는 넣지 않는다.
import {execFile} from 'node:child_process';
import {readFileSync,writeFileSync} from 'node:fs';
import {toWeather} from './fetch-weather.mjs';

const CITY_HALL={lat:37.5663,lon:126.9779};
const API='https://api.openweathermap.org';

function readKey(){
 let text='';
 try{text=readFileSync(new URL('./.env',import.meta.url),'utf8');}catch{}
 const key=text.match(/^\s*OPENWEATHER_API_KEY\s*=\s*["']?([^"'\s#]*)/m)?.[1]??'';
 if(!key)throw new Error('.env 파일의 OPENWEATHER_API_KEY= 뒤에 키를 붙여 넣고 저장해 주세요.');
 return key;
}

// 윈도우 위치 기능에 물어본다. 확인이 안 되거나 오차가 30km를 넘으면 null을 돌려준다.
export function findLocation(){
 const script=`Add-Type -AssemblyName System.Device
$w=New-Object System.Device.Location.GeoCoordinateWatcher
$w.Start()
for($i=0;$i -lt 60 -and $w.Position.Location.IsUnknown -and $w.Permission -ne 'Denied';$i++){Start-Sleep -Milliseconds 200}
$p=$w.Position.Location
if(-not $p.IsUnknown){[string]::Format([Globalization.CultureInfo]::InvariantCulture,'{0},{1},{2}',$p.Latitude,$p.Longitude,$p.HorizontalAccuracy)}
$w.Stop()`;
 return new Promise((resolve)=>{
  execFile('powershell.exe',['-NoProfile','-NonInteractive','-EncodedCommand',Buffer.from(script,'utf16le').toString('base64')],{timeout:20000,windowsHide:true},(error,out)=>{
   const [lat,lon,accuracy]=String(out??'').trim().split(',').map(Number);
   const ok=!error&&Number.isFinite(lat)&&Number.isFinite(lon)&&!(accuracy>30000);
   resolve(ok?{lat:Math.round(lat*1000)/1000,lon:Math.round(lon*1000)/1000}:null);
  });
 });
}

async function ask(path,params,key){
 const url=new URL(path,API);
 url.search=new URLSearchParams({...params,appid:key});
 let res;
 try{res=await fetch(url,{signal:AbortSignal.timeout(15000)});}catch{throw new Error('날씨 서버에 연결하지 못했습니다. 인터넷 연결을 확인해 주세요.');}
 if(res.status===401)throw new Error('키가 맞지 않거나 아직 켜지지 않았습니다. 새 키라면 조금 뒤 다시 해 주세요.');
 if(res.status===429)throw new Error('사용 횟수를 넘었습니다. 잠시 뒤 다시 해 주세요.');
 if(!res.ok)throw new Error('날씨를 받지 못했습니다. 오류 번호: '+res.status);
 return res.json();
}

async function placeName(spot,key){
 try{
  const [found]=await ask('/geo/1.0/reverse',{...spot,limit:'1'},key);
  return found?.local_names?.ko??found?.name??'현재 위치';
 }catch{return '현재 위치';}
}

// 7일 예보는 Open-Meteo(무료, 키 없음)에서 받는다. 위치는 약 1km 단위로만 보낸다.
function describeDay(code){
 if(code===0)return ['clear','맑음'];
 if(code===1)return ['clear','대체로 맑음'];
 if(code===2)return ['clouds','구름 조금'];
 if(code===3)return ['clouds','흐림'];
 if(code===45||code===48)return ['fog','안개'];
 if([56,57,66,67].includes(code))return ['rain','어는 비'];
 if(code>=51&&code<=55)return ['rain','이슬비'];
 if(code>=61&&code<=65)return ['rain','비'];
 if(code>=80&&code<=82)return ['rain','소나기'];
 if((code>=71&&code<=77)||code===85||code===86)return ['snow','눈'];
 if(code>=95)return ['thunder','천둥번개'];
 throw new Error('처음 보는 예보 번호입니다: '+code);
}

async function weekly(spot){
 const url=new URL('https://api.open-meteo.com/v1/forecast');
 url.search=new URLSearchParams({latitude:spot.lat.toFixed(2),longitude:spot.lon.toFixed(2),daily:'weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max',timezone:'Asia/Seoul',forecast_days:'7'});
 try{
  const res=await fetch(url,{signal:AbortSignal.timeout(15000)});
  if(!res.ok)throw new Error('오류 번호 '+res.status);
  const {daily}=await res.json();
  return daily.time.map((date,i)=>{
   const [kind,label]=describeDay(daily.weather_code[i]);
   const [,month,day]=date.split('-').map(Number);
   return {day:'일월화수목금토'[new Date(date+'T00:00:00Z').getUTCDay()],date:`${month}/${day}`,kind,label,min:Math.round(daily.temperature_2m_min[i])+0,max:Math.round(daily.temperature_2m_max[i])+0,rain:daily.precipitation_probability_max[i]??0};
  });
 }catch(e){console.error('7일 예보를 받지 못해 오늘 날씨만 저장합니다. '+e.message);return [];}
}

async function main(){
 const key=readKey();
 const here=await findLocation();
 const spot=here??CITY_HALL;
 const [data,place,week]=await Promise.all([ask('/data/2.5/weather',{...spot,units:'metric'},key),here?placeName(spot,key):'서울시청',weekly(spot)]);
 const weather={...toWeather(data),place,located:Boolean(here),week};
 writeFileSync(new URL('./weather-video.json',import.meta.url),JSON.stringify(weather,null,1)+'\n');
 console.log(`저장했습니다: ${here?'현재 위치':'위치 확인이 안 되어 서울시청'}, ${weather.label}, ${weather.temp}도, ${week.length}일 예보`);
}

if(process.argv[1]?.endsWith('fetch-weather-video.mjs'))main().catch((e)=>{console.error(e.message);process.exitCode=1;});
