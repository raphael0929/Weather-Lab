// 날씨별 배경 음악을 직접 계산해 만든다. 모두 20초이고 끝과 처음이 이어진다.
// 실행: node make-music.mjs 저장할폴더
import {writeFileSync} from 'node:fs';
import path from 'node:path';
const RATE=44100, SECONDS=20, N=RATE*SECONDS;
const hz=(midi)=>440*2**((midi-69)/12);
// chords: [밑음, 화음 구성음...], beats: 한 마디 박자 수. 모두 8마디다.
const C=[48,60,64,67],G=[43,59,62,67],Am=[45,60,64,69],F=[41,60,65,69],Dm=[50,62,65,69],Em=[40,59,64,67],E=[40,59,64,68];
const SONGS={
 clear:{beats:4,chords:[C,G,Am,F,C,G,F,C],drums:1,tone:'pluck',up:12},
 clouds:{beats:4,chords:[F,C,Dm,Am,F,C,G,C],drums:.6,tone:'soft',up:12},
 thunder:{beats:4,chords:[Am,F,Dm,E,Am,F,E,Am],drums:1,tone:'pluck',up:0},
 rain:{beats:3,chords:[Am,F,C,G,Am,F,G,C],drums:0,tone:'soft',up:12},
 snow:{beats:3,chords:[C,Em,F,G,Am,Em,F,C],drums:0,tone:'bell',up:24},
 night:{beats:3,chords:[C,Am,Dm,G,Em,Am,F,C],drums:0,tone:'soft',up:12},
 fog:{beats:3,chords:[F,Am,Dm,C,F,Am,G,C],drums:0,tone:'pad',up:12},
};
const TONES={ // [배음 크기들, 줄어드는 시간, 시작 시간]
 pluck:[[1,.45,.25,.1],.45,.004],soft:[[1,.3,.08],.9,.012],bell:[[1,0,.35,0,.18],1.1,.003],pad:[[1,.4,.15],2.2,.25],bass:[[1,.35,.1],.7,.01],
};
function make({beats,chords,drums,tone,up}){
 const buf=new Float64Array(N);
 const beat=SECONDS/8/beats;
 const note=(at,midi,gain,name)=>{
  const [parts,decay,attack]=TONES[name];const f=hz(midi);const from=Math.round(at*RATE);const len=Math.round(decay*5*RATE);
  for(let i=0;i<len;i++){const t=i/RATE;let v=0;for(let h=0;h<parts.length;h++)v+=parts[h]*Math.sin(2*Math.PI*f*(h+1)*t);buf[(from+i)%N]+=v*gain*Math.min(1,t/attack)*Math.exp(-t/decay)*Math.min(1,(len-i)/800);}
 };
 let seed=7;const noise=()=>{seed=(seed*16807)%2147483647;return seed/1073741823.5-1;};
 const melody=beats===4?[[0,2],[1,1],[1.5,0],[2,2],[3,1]]:[[0,2],[1,1],[2,0]];
 chords.forEach((chord,bar)=>{
  const start=bar*beats*beat;const [root,...tones]=chord;
  note(start,root,.26,'bass');if(beats===4)note(start+2*beat,root,.2,'bass');
  const steps=beats*2;for(let i=0;i<steps;i++)note(start+i*beat/2,tones[[0,1,2,1][i%4]],.085,tone==='pad'?'soft':tone);
  tones.forEach((m)=>note(start,m,.05,'pad'));
  melody.forEach(([b,k],i)=>note(start+b*beat,tones[(k+bar+(i>2?1:0))%3]+up,.13,tone));
  if(drums)for(let b=0;b<beats;b++){
   const at=Math.round((start+b*beat)*RATE);
   if(b%2===0)for(let i=0;i<RATE*.18;i++){const t=i/RATE;buf[(at+i)%N]+=.4*drums*Math.sin(2*Math.PI*(48*t+5*(1-Math.exp(-t*30))))*Math.exp(-t*20);}
   else for(let i=0;i<RATE*.12;i++)buf[(at+i)%N]+=.1*drums*noise()*Math.exp(-i/RATE*32);
   const hat=Math.round((start+(b+.5)*beat)*RATE);for(let i=0;i<RATE*.04;i++)buf[(hat+i)%N]+=.045*drums*noise()*Math.exp(-i/RATE*90);
  }
 });
 let peak=0;for(const v of buf)peak=Math.max(peak,Math.abs(v));
 const out=Buffer.alloc(44+N*2);out.write('RIFF',0);out.writeUInt32LE(36+N*2,4);out.write('WAVEfmt ',8);out.writeUInt32LE(16,16);out.writeUInt16LE(1,20);out.writeUInt16LE(1,22);out.writeUInt32LE(RATE,24);out.writeUInt32LE(RATE*2,28);out.writeUInt16LE(2,32);out.writeUInt16LE(16,34);out.write('data',36);out.writeUInt32LE(N*2,40);
 for(let i=0;i<N;i++)out.writeInt16LE(Math.round(buf[i]/peak*.8*32767),44+i*2);
 return out;
}
for(const [name,song] of Object.entries(SONGS))writeFileSync(path.join(process.argv[2],name+'.wav'),make(song));
