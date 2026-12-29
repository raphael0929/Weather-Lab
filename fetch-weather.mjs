// 신림동의 현재 날씨를 받아 weather.json에 저장한다. 실행: npm run weather
import {readFileSync,writeFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';

const KEY_FILE=new URL('./weather-key.env',import.meta.url);
const OUT_FILE=new URL('./weather.json',import.meta.url);

// OpenWeather 날씨 번호를 화면 종류와 문구로 바꾼다.
export function describe(id){
 if(id>=200&&id<300)return ['thunder','천둥번개','번개가 치니 실내에 머무르세요'];
 if(id>=300&&id<400)return ['rain','이슬비','작은 우산을 챙기세요'];
 if(id===511)return ['rain','어는 비','길이 얼 수 있으니 조심하세요'];
 if(id>=500&&id<600)return ['rain','비','우산을 꼭 챙기세요'];
 if(id>=611&&id<=616)return ['snow','진눈깨비','미끄러운 길을 조심하세요'];
 if(id>=600&&id<700)return ['snow','눈','미끄러운 길을 조심하세요'];
 if(id===731||id===751||id===761||id===762)return ['fog','먼지','마스크를 챙기세요'];
 if(id===771||id===781)return ['clouds','강한 바람','바깥 활동을 조심하세요'];
 if(id>=700&&id<800)return ['fog','안개','앞이 흐리니 천천히 이동하세요'];
 if(id===800)return ['clear','맑음','산책하기 좋은 하늘이에요'];
 if(id===801||id===802)return ['clouds','구름 조금','가볍게 외출해 보세요'];
 if(id===803||id===804)return ['clouds','흐림','하늘이 흐린 날이에요'];
 throw new Error('처음 보는 날씨 번호입니다: '+id);
}

export function toWeather(data){
 const [kind,label,mild]=describe(data.weather[0].id);
 const round=(n)=>Math.round(n)+0; // -0을 0으로
 const temp=round(data.main.temp);
 const dry=kind==='clear'||kind==='clouds';
 const advice=dry&&temp<=0?'추우니 따뜻하게 입으세요':dry&&temp>=30?'더우니 물을 자주 드세요':mild;
 const observedAt=new Intl.DateTimeFormat('ko-KR',{timeZone:'Asia/Seoul',month:'long',day:'numeric',hour:'numeric',minute:'2-digit'}).format(new Date(data.dt*1000));
 return {sample:false,kind,label,advice,isDay:data.dt>=data.sys.sunrise&&data.dt<data.sys.sunset,temp,feelsLike:round(data.main.feels_like),humidity:data.main.humidity,wind:Math.round(data.wind.speed*10)/10,observedAt};
}

async function main(){
 let key='';
 try{key=(readFileSync(KEY_FILE,'utf8').match(/^\s*OPENWEATHER_API_KEY\s*=\s*["']?([^"'\s]*)/m)?.[1]??'');}catch{}
 if(!key)throw new Error('weather-key.env 파일의 등호(=) 뒤에 키를 붙여 넣고 저장해 주세요.');
 const url=new URL('https://api.openweathermap.org/data/2.5/weather');
 url.search=new URLSearchParams({lat:'37.4842',lon:'126.9297',units:'metric',appid:key});
 let res;
 try{res=await fetch(url,{signal:AbortSignal.timeout(15000)});}catch{throw new Error('날씨 서버에 연결하지 못했습니다. 인터넷 연결을 확인해 주세요.');}
 if(res.status===401)throw new Error('키가 맞지 않거나 아직 켜지지 않았습니다. 새 키라면 조금 뒤 다시 해 주세요.');
 if(res.status===429)throw new Error('사용 횟수를 넘었습니다. 잠시 뒤 다시 해 주세요.');
 if(!res.ok)throw new Error('날씨를 받지 못했습니다. 오류 번호: '+res.status);
 const weather=toWeather(await res.json());
 writeFileSync(OUT_FILE,JSON.stringify(weather,null,1)+'\n');
 console.log(`저장했습니다: ${weather.observedAt}, ${weather.label}, ${weather.temp}도`);
}

if(process.argv[1]===fileURLToPath(import.meta.url))main().catch((e)=>{console.error(e.message);process.exitCode=1;});