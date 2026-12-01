import { useEffect, useRef, useState } from 'react';
import { ArrowDownToLine, ArrowUpRight, Pause, Play, RotateCcw, Shuffle, Maximize2, X, Circle, Check, LoaderCircle } from 'lucide-react';
import { createInk } from './ink';

const presets = [{name:'잔상',en:'AFTERIMAGE',description:'흐르고, 흩어지고, 다시 하나로.',label:'01',mode:0},{name:'침잠',en:'IMMERSION',description:'고요하게 번지는 먹의 깊이.',label:'02',mode:1},{name:'궤적',en:'ORBIT',description:'가느다란 흔적이 그리는 순환.',label:'03',mode:2}];
function download(blob:Blob,name:string){const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),2000);}

export default function MotionApp(){
 const canvas=useRef<HTMLCanvasElement>(null), renderer=useRef<ReturnType<typeof createInk>|null>(null);
 const [playing,setPlaying]=useState(true),[phase,setPhase]=useState(0),[duration,setDuration]=useState(12),[density,setDensity]=useState(1),[flow,setFlow]=useState(1),[preset,setPreset]=useState(0),[seed,setSeed]=useState(3.2),[focus,setFocus]=useState(false),[recording,setRecording]=useState(false),[message,setMessage]=useState(''),[error,setError]=useState('');
 const current=useRef({playing,phase,duration,density,flow,preset,seed,recording});
 current.current={playing,phase,duration,density,flow,preset,seed,recording};
 const phaseRef=useRef(0),recorder=useRef<MediaRecorder|null>(null),recordStart=useRef<number|null>(null);
 const notify=(s:string)=>{setMessage(s);setTimeout(()=>setMessage(''),3500);};
 useEffect(()=>{
  let frame=0,last=0,ui=0;
  try{renderer.current=createInk(canvas.current!);}catch(e){setError(String(e));return;}
  const tick=(now:number)=>{
   const s=current.current;
   if(s.recording && recordStart.current===null){recordStart.current=now;phaseRef.current=0;}
   if(s.recording){phaseRef.current=Math.min((now-recordStart.current!)/(s.duration*1000),1);}
   else if(s.playing && last)phaseRef.current=(phaseRef.current+Math.min(now-last,80)/(s.duration*1000))%1;
   renderer.current?.draw(phaseRef.current,s.density,s.flow,s.preset,s.seed);
   if(now-ui>60){setPhase(phaseRef.current);ui=now;}
   if(s.recording && phaseRef.current>=1){recorder.current?.stop();recordStart.current=null;setRecording(false);phaseRef.current=0;}
   last=now;frame=requestAnimationFrame(tick);
  };
  frame=requestAnimationFrame(tick);
  return()=>{cancelAnimationFrame(frame);renderer.current?.dispose();recorder.current?.stop();};
 },[]);
 useEffect(()=>{const key=(e:KeyboardEvent)=>{if(e.key==='Escape')setFocus(false);if(e.code==='Space' && !(e.target instanceof HTMLInputElement)){e.preventDefault();if(!current.current.recording)setPlaying(p=>!p);}};window.addEventListener('keydown',key);return()=>window.removeEventListener('keydown',key);},[]);
 const seek=(v:number)=>{phaseRef.current=v;setPhase(v);};
 const png=()=>canvas.current?.toBlob(b=>{if(b){download(b,'afterimage-frame.png');notify('현재 프레임을 저장했습니다.');}});
 const video=()=>{
  if(!canvas.current || !window.MediaRecorder){notify('이 브라우저는 영상 저장을 지원하지 않습니다.');return;}
  try{
   const mime=['video/webm;codecs=vp9','video/webm;codecs=vp8','video/webm'].find(t=>MediaRecorder.isTypeSupported(t));
   if(!mime){notify('WebM 녹화를 지원하는 Chrome에서 시도해 주세요.');return;}
   const stream=canvas.current.captureStream(30),chunks:BlobPart[]=[];
   const rec=new MediaRecorder(stream,{mimeType:mime,videoBitsPerSecond:10000000});
   rec.ondataavailable=e=>{if(e.data.size)chunks.push(e.data);};
   rec.onstop=()=>{download(new Blob(chunks,{type:mime}),'afterimage-loop.webm');stream.getTracks().forEach(t=>t.stop());notify('한 주기의 루프 영상을 저장했습니다.');};
   recorder.current=rec;recordStart.current=null;seek(0);renderer.current?.draw(0,density,flow,preset,seed);rec.start();setRecording(true);setPlaying(true);
  }catch{notify('영상 저장을 시작하지 못했습니다. Chrome에서 다시 시도해 주세요.');}
 };
 const reset=()=>{setDensity(1);setFlow(1);setDuration(12);setSeed(3.2);setPreset(0);seek(0);};
 const selected=presets[preset];
 return <div className={`motion-app ${focus?'focus-mode':''}`}>
  <header className="masthead"><a className="wordmark" href="#"><span className="brand-symbol">◌</span> AFTERIMAGE<span className="brand-korean">잔상</span></a><span className="masthead-center">A STUDY IN PERPETUAL MOTION</span><span className="edition">GENERATIVE SERIES <span>— 001</span><ArrowUpRight size={15}/></span></header>
  <main>
   <section className="intro"><div><div className="eyebrow"><span/> DIGITAL INK EXPERIMENT</div><h1>순간은 흐르고,<br/><span>잔상은 남는다.</span></h1></div><p>먹의 번짐과 입자의 움직임으로 그리는 무한한 순환.<br/>당신만의 리듬으로, 끝없이 이어지는 장면을 만들어 보세요.</p></section>
   <div className="workbench">
    <section className="art-panel" aria-label="루프 모션 그래픽">
     <div className="art-meta"><span>FIG. {selected.label} <i>/</i> {selected.en}</span><span className="live-dot">{recording?'RECORDING':playing?'LIVE RENDER':'PAUSED'}</span></div>
     <div className="canvas-wrap"><canvas ref={canvas} width={900} height={900} aria-label="먹 입자가 흐르는 원형 모션 그래픽"/>{error&&<p className="render-error">{error}</p>}</div>
     <div className="art-caption"><span>{selected.description}</span><button onClick={()=>setFocus(!focus)} aria-label={focus?'집중 보기 닫기':'집중 보기'}>{focus?<X size={16}/>:<Maximize2 size={16}/>}</button></div>
     <div className="playback"><button className="play-button" disabled={recording} onClick={()=>setPlaying(!playing)} aria-label={playing?'일시 정지':'재생'}>{playing?<Pause size={15} fill="currentColor"/>:<Play size={15} fill="currentColor"/>}</button><span className="timecode">{(phase*duration).toFixed(1).padStart(4,'0')}<em> / {duration.toFixed(1)}s</em></span><input aria-label="타임라인" type="range" min="0" max="1" step="0.001" value={phase} disabled={recording} onChange={e=>{setPlaying(false);seek(+e.target.value);}} style={{'--progress':`${phase*100}%`} as React.CSSProperties}/><span className="loop-label">∞ LOOP</span></div>
    </section>
    <aside className="settings"><div className="settings-title"><span>장면 설정</span><span>SCENE SETTINGS</span></div>
     <fieldset disabled={recording}><legend>01 <span>움직임의 형태</span></legend><div className="presets">{presets.map((p,i)=><button key={p.name} onClick={()=>setPreset(i)} className={preset===i?'selected':''}><span className={`ink-thumb thumb-${i}`}/><span>{p.name}</span><small>{p.en}</small>{preset===i&&<span className="preset-check"><Check size={10}/></span>}</button>)}</div>
     <div className="setting-heading">02 <span>리듬과 질감</span></div>
     <label className="slider-label" htmlFor="duration">루프 길이 <output>{duration}<small> SEC</small></output></label><input id="duration" type="range" min="6" max="24" step="1" value={duration} onChange={e=>{setDuration(+e.target.value);seek(0);}}/><div className="range-hints"><span>빠르게</span><span>느리게</span></div>
     <label className="slider-label" htmlFor="density">먹의 농도 <output>{Math.round(density*100)}<small> %</small></output></label><input id="density" type="range" min="0.4" max="1.8" step="0.01" value={density} onChange={e=>setDensity(+e.target.value)}/><div className="range-hints"><span>옅게</span><span>짙게</span></div>
     <label className="slider-label" htmlFor="flow">흐름의 강도 <output>{Math.round(flow*100)}<small> %</small></output></label><input id="flow" type="range" min="0.2" max="2" step="0.01" value={flow} onChange={e=>setFlow(+e.target.value)}/><div className="range-hints"><span>고요하게</span><span>역동적으로</span></div>
     <button className="shuffle" onClick={()=>setSeed(Math.random()*100)}><Shuffle size={14}/> 새로운 우연 만들기<ArrowUpRight size={13}/></button>
     <div className="setting-heading export-heading">03 <span>장면 소장하기</span><span className="resolution-tag">900 × 900</span></div>
     <button className="export-video" onClick={video}>{recording?<LoaderCircle size={15} className="spinner"/>:<ArrowDownToLine size={15}/>} {recording?`루프 기록 중 · ${Math.round(phase*100)}%`:'루프 영상 저장'}<span>WEBM</span></button><button className="export-png" onClick={png}>현재 프레임 저장<span>PNG <ArrowDownToLine size={12}/></span></button>
     </fieldset><p className="export-note"><Circle size={11}/> 시작과 끝이 자연스럽게 이어지는 심리스 루프</p><button className="reset" disabled={recording} onClick={reset}><RotateCcw size={12}/> 처음의 상태로</button>
    </aside>
   </div>
   <div className="below-art"><span><span className="small-dot"/> REAL-TIME GENERATIVE ART</span><p>우연의 형태, 반복의 아름다움.</p><span>NO BEGINNING. NO END.</span></div>
  </main>
  <footer><span>AFTERIMAGE © {new Date().getFullYear()}</span><span>Made of ink, time, and a little coincidence.</span><span>DESIGNED TO KEEP FLOWING <span>↗</span></span></footer>
  {message&&<div className="toast" role="status"><Check size={15}/>{message}</div>}
 </div>;
}
