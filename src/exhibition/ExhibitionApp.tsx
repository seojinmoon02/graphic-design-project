import { useEffect, useRef, useState } from 'react';
import { ArrowDownToLine, ArrowUpRight, Box, Check, ChevronRight, Expand, Frame, Grid2X2, Layers, MousePointer2, RotateCcw, Ruler, Square, Table2, Upload } from 'lucide-react';
import { createExhibition, layout, ROOM } from './scene';
import type { Artwork, Desk, View } from './scene';
import { get, set } from 'idb-keyval';

const initial:Desk={width:1000,depth:750,height:800};
export default function ExhibitionApp(){
 const host=useRef<HTMLDivElement>(null),engine=useRef<ReturnType<typeof createExhibition>|null>(null);
 const [desk,setDesk]=useState<Desk>(initial),[view,setView]=useState<View>('perspective'),[dimensions,setDimensions]=useState(true),[guides,setGuides]=useState(true),[error,setError]=useState(''),[notice,setNotice]=useState('');
 const [full,setFull]=useState(false),[artwork,setArtwork]=useState<Artwork>({}),[uploadTarget,setUploadTarget]=useState('poster-1');
 useEffect(()=>{let active=true;void (async()=>{try{const saved=await get<Artwork>('exhibition-artwork-rev04');if(active&&saved)setArtwork(saved);}catch{/* Storage can be unavailable in an embedded or file preview. */}})();return()=>{active=false;};},[]);
 const upload=async(file:File|undefined)=>{
  if(!file)return;
  if(!['image/png','image/jpeg','image/webp'].includes(file.type)||file.size>10*1024*1024){setNotice('PNG·JPG·WEBP 이미지, 10MB 이하 파일을 선택해 주세요.');return;}
  try{
   const url=await new Promise<string>((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(String(reader.result));reader.onerror=()=>reject(reader.error);reader.readAsDataURL(file);});
   const image=await new Promise<HTMLImageElement>((resolve,reject)=>{const img=new Image();img.onload=()=>resolve(img);img.onerror=()=>reject(new Error('image'));img.src=url;});
   const ratio=uploadTarget.startsWith('poster')?420/594:1;
   const c=document.createElement('canvas');c.height=uploadTarget.startsWith('poster')?1680:512;c.width=Math.round(c.height*ratio);
   const ctx=c.getContext('2d')!;ctx.fillStyle='#fff';ctx.fillRect(0,0,c.width,c.height);
   const scale=Math.min(c.width/image.width,c.height/image.height);const w=image.width*scale,h=image.height*scale;
   ctx.drawImage(image,(c.width-w)/2,(c.height-h)/2,w,h);
   const next={...artwork,[uploadTarget]:c.toDataURL('image/png')};setArtwork(next);
   await set('exhibition-artwork-rev04',next);setNotice('이미지를 적용하고 이 브라우저에 저장했습니다.');
  }catch{setNotice('이미지를 적용하거나 브라우저에 저장하지 못했습니다.');}
 };
 const removeArtwork=async()=>{const next={...artwork};delete next[uploadTarget];setArtwork(next);try{await set('exhibition-artwork-rev04',next);}catch{/* Keep the current session usable without storage. */}};
 useEffect(()=>{
  if(!host.current)return;
  try{engine.current=createExhibition(host.current,desk,artwork);setError('');}catch(e){setError(e instanceof Error?e.message:String(e));return;}
  return()=>{engine.current?.dispose();engine.current=null;};
 },[desk,artwork]);
 useEffect(()=>{engine.current?.view(view);engine.current?.dimensions(dimensions);engine.current?.guides(guides);},[view,dimensions,guides,desk,artwork]);
 useEffect(()=>{const key=(e:KeyboardEvent)=>{if(e.key==='Escape')setFull(false);};window.addEventListener('keydown',key);return()=>window.removeEventListener('keydown',key);},[]);
 const grid=layout(desk);
 const save=()=>{if(!engine.current)return;const a=document.createElement('a');a.download=`exhibition-plan-${view}.png`;a.href=engine.current.image();a.click();setNotice('현재 시점의 계획도를 저장했습니다.');setTimeout(()=>setNotice(''),3000);};
 const change=(key:keyof Desk,value:string)=>{
  const n=Number(value);if(!Number.isFinite(n))return;
  const max=key==='width'?ROOM.width*1000:key==='depth'?1200:1100;
  setDesk(d=>({...d,[key]:Math.min(max,Math.max(10,n))}));
 };
 return <div className={`exhibition-app ${full?'exhibition-full':''}`}>
  <header className="exh-header"><a href="?" className="exh-brand"><Box size={25} strokeWidth={1.3}/><strong>SPACE<span> / </span>전시 계획</strong></a><div className="exh-breadcrumb">나의 전시<ChevronRight size={12}/><span>공간 계획 01</span></div><div className="exh-header-end"><span className="exh-draft"><i/> WORK IN PROGRESS</span><a href="?view=motion">모션 그래픽<ArrowUpRight size={13}/></a></div></header>
  <main className="exh-main">
   <section className="exh-intro"><div><p className="exh-eyebrow">EXHIBITION STUDY <span>— 001</span></p><h1>첫 번째 공간<span>.</span></h1><p className="exh-subtitle">작품과 가구 사이, 전시의 구조를 그려봅니다.</p><p className="exh-layout-version">REV.04 · A2 포스터 3장 · 아이콘 카드 9개</p></div><div className="exh-intro-right"><span>{ROOM.width.toFixed(2)} × {ROOM.depth.toFixed(2)} × {ROOM.height.toFixed(2)} m</span><p>전시 부스 · 배경 벽 1면 · 정면 개방</p></div></section>
   <div className="exh-workspace">
    <section className="exh-stage" aria-label="전시 공간 미리보기">
     <div className="exh-stage-top"><div><span className="exh-live"/>3D SPACE <span className="exh-scale">단위 mm · 실제 비율</span></div><button onClick={()=>setFull(!full)} aria-label={full?'집중 보기 닫기':'집중 보기'}><Expand size={16}/></button></div>
     <div className="exh-canvas" ref={host} data-room={`${ROOM.width*1000},${ROOM.depth*1000},${ROOM.height*1000}`} data-desk={`${desk.width},${desk.depth},${desk.height}`} data-frame-center={Math.round(grid.center*1000)} data-frame-count={grid.frames.length} data-card-count={grid.cards.length}/>
     {error&&<div className="exh-error">3D 화면을 열지 못했습니다.<p>{error}</p></div>}
     <div className="exh-view-tools"><div className="exh-view-switch" aria-label="카메라 시점">{([{id:'perspective',name:'입체도',icon:Box},{id:'front',name:'정면도',icon:Square},{id:'top',name:'평면도',icon:Grid2X2}] as const).map(v=><button key={v.id} aria-pressed={view===v.id} className={view===v.id?'active':''} onClick={()=>setView(v.id)}><v.icon size={13}/>{v.name}</button>)}</div><button className="exh-camera-reset" aria-label="시점 초기화" onClick={()=>{setView('perspective');engine.current?.view('perspective');}}><RotateCcw size={14}/></button></div>
     <div className="exh-stage-bottom"><span><MousePointer2 size={12}/>{view==='perspective'?'드래그하여 회전 · 휠로 확대':'드래그하여 이동 · 휠로 확대'}</span><div><button className={dimensions?'enabled':''} aria-pressed={dimensions} onClick={()=>setDimensions(!dimensions)}><Ruler size={13}/>치수</button><button className={guides?'enabled':''} aria-pressed={guides} onClick={()=>setGuides(!guides)}><Box size={13}/>공간 윤곽</button></div></div>
    </section>
    <aside className="exh-sidebar"><div className="exh-panel-title"><span>배치 구성</span><span>LAYOUT</span></div>
     <section className="exh-panel-section"><div className="exh-section-title"><Layers size={15}/><h2>공간</h2><span>01</span></div><div className="exh-room-values"><div><span>가로</span><strong>{(ROOM.width*1000).toLocaleString('en-US')}<small>mm</small></strong></div><div><span>깊이</span><strong>1,200<small>mm</small></strong></div><div><span>높이</span><strong>2,400<small>mm</small></strong></div></div><div className="exh-wall-note"><span/> 배경면 1개 · 나머지 면과 천장은 개방</div></section>
     <section className="exh-panel-section"><div className="exh-section-title"><Table2 size={15}/><h2>검은색 책상</h2><span>01</span></div><div className="exh-object-row"><span className="exh-swatch"/><span>블랙 · 배경면에 밀착</span><span className="exh-alignment">중앙 정렬</span></div><div className="exh-desk-fields">{([{key:'width',label:'가로'},{key:'depth',label:'깊이'},{key:'height',label:'높이'}] as const).map(field=><label key={field.key}><span>{field.label}</span><div><input aria-label={`책상 ${field.label}`} type="number" min="10" max={field.key==='width'?ROOM.width*1000:field.key==='depth'?1200:1100} step="10" value={desk[field.key]} onChange={e=>change(field.key,e.target.value)}/><span>mm</span></div></label>)}</div><p className="exh-small-note">상판 윗면 기준 높이 · 벽에서 이격 없음</p></section>
     <section className="exh-panel-section"><div className="exh-section-title"><Frame size={15}/><h2>A2 포스터</h2><span>03</span></div><div className="exh-frame-diagram exh-poster-diagram" aria-label="A2 포스터 세 장과 중앙 아이콘 카드">{grid.frames.map(f=><span key={f.number}><b>A2</b><i/>0{f.number}</span>)}</div><dl className="exh-specs"><div><dt>규격 · 방향</dt><dd>420 × 594 mm · 세로</dd></div><div><dt>배열</dt><dd>3열 × 1행 · 프레임 없음</dd></div><div><dt>공통 중심 높이</dt><dd>{Math.round(grid.center*1000).toLocaleString()} mm</dd></div><div><dt>포스터 사이</dt><dd>80 mm</dd></div><div><dt>벽 양끝부터 포스터까지</dt><dd>각 290 mm</dd></div></dl></section>
     <section className="exh-panel-section"><div className="exh-section-title"><Square size={15}/><h2>아이콘 카드</h2><span>09</span></div><div className="exh-card-strip" aria-label="왼쪽 벽 세 개, 포스터 중앙 세 개, 오른쪽 벽 세 개"><span>□□□</span><span>▣　▣　▣</span><span>□□□</span></div><dl className="exh-specs"><div><dt>가로 × 세로 × 두께</dt><dd>50 × 50 × 1 mm</dd></div><div><dt>포스터 정중앙에 겹쳐 부착</dt><dd>각 1개 · 총 3개</dd></div><div><dt>배경 벽 좌우에 부착</dt><dd>각 3개 · 총 6개</dd></div><div><dt>벽 카드 사이 간격</dt><dd>30 mm</dd></div><div><dt>벽 끝 여백 / 포스터와 간격</dt><dd>50 / 30 mm</dd></div></dl><p className="exh-small-note">카드 중심 높이는 포스터 중심과 같습니다.</p></section>
     <section className="exh-panel-section"><div className="exh-section-title"><Upload size={15}/><h2>이미지 적용</h2><span>{Object.keys(artwork).length}/12</span></div><p className="exh-upload-note">현재 그림은 배치 확인용 임시 표시입니다.<br/>각 포스터와 카드에 원본 이미지를 넣을 수 있습니다.</p><select aria-label="이미지 적용 대상" value={uploadTarget} onChange={e=>setUploadTarget(e.target.value)}><optgroup label="A2 포스터">{grid.frames.map(f=><option key={f.number} value={`poster-${f.number}`}>포스터 {f.number} · {['왼쪽','가운데','오른쪽'][f.number-1]}</option>)}</optgroup><optgroup label="50mm 아이콘 카드">{grid.cards.map(c=><option key={c.number} value={`card-${c.number}`}>카드 {c.number} · {c.target==='poster'?`포스터 ${c.poster} 중앙`:c.number<4?'왼쪽 벽':'오른쪽 벽'}</option>)}</optgroup></select><label className="exh-upload-button"><Upload size={13}/>선택한 위치에 이미지 넣기<input aria-label="포스터 또는 아이콘 이미지 파일" type="file" accept="image/png,image/jpeg,image/webp" onChange={e=>{void upload(e.target.files?.[0]);e.target.value='';}}/></label>{artwork[uploadTarget]&&<button className="exh-remove-art" onClick={()=>void removeArtwork()}>선택한 이미지 지우기</button>}<p className="exh-small-note">PNG · JPG · WEBP / 최대 10MB · 브라우저에 저장</p></section>
     <div className="exh-sidebar-actions"><button onClick={save}><ArrowDownToLine size={15}/>현재 계획도 저장<span>PNG</span></button><p>시점을 조절해 원하는 각도로 저장하세요.</p></div>
    </aside>
   </div>
   <div className="exh-plan-note"><span><Check size={13}/> INITIAL LAYOUT</span><p>A2 포스터 3장, 중앙 카드 3개와 벽 카드 6개. 같은 높이로 이어지는 배치입니다.</p><span>01 / 공간 구성</span></div>
  </main>
  <footer className="exh-footer"><span>SPACE STUDY <span>© 2026</span></span><span>계획의 시작은, 공간을 이해하는 일.</span><span>EXHIBITION PLANNING</span></footer>
  {notice&&<div className="exh-toast" role="status"><Check size={15}/>{notice}</div>}
 </div>;
}
