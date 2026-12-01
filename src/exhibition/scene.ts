import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';

export type Desk = { width: number; depth: number; height: number };
export type View = 'perspective' | 'front' | 'top';
export type Artwork = Record<string,string>;
export const ROOM = { width: 2.0, depth: 1.2, height: 2.4 };
export const FRAME_SPECS = Array.from({length:3},()=>({size:'A2',width:.420,height:.594}));
export const ICON_CARD = {width:.050,height:.050,depth:.001};
const WALL_FRONT=-ROOM.depth/2, POSTER_DEPTH=.0003;
export function layout(desk: Desk) {
 const gap = .080;
 const center = (desk.height / 1000 + ROOM.height) / 2;
 const frames=FRAME_SPECS.map((spec,i)=>({...spec,x:(i-1)*(.420+gap),y:center,z:WALL_FRONT+POSTER_DEPTH/2,depth:POSTER_DEPTH,number:i+1}));
 const wallPositions=[-.925,-.845,-.765,.765,.845,.925];
 const cards=[
  ...wallPositions.slice(0,3).map((x,i)=>({...ICON_CARD,x,y:center,z:WALL_FRONT+ICON_CARD.depth/2,number:i+1,target:'wall' as const,poster:null})),
  ...frames.map((f,i)=>({...ICON_CARD,x:f.x,y:f.y,z:WALL_FRONT+POSTER_DEPTH+ICON_CARD.depth/2,number:i+4,target:'poster' as const,poster:f.number})),
  ...wallPositions.slice(3).map((x,i)=>({...ICON_CARD,x,y:center,z:WALL_FRONT+ICON_CARD.depth/2,number:i+7,target:'wall' as const,poster:null})),
 ];
 return {gap,center,posterMargin:(ROOM.width-(3*.420+2*gap))/2,frames,cards};
}

export function createExhibition(host: HTMLDivElement, desk: Desk,artwork:Artwork={}) {
 const halfWidth=ROOM.width/2;
 const scene = new THREE.Scene(); scene.background = new THREE.Color('#f1f1eb');
 const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
 renderer.setPixelRatio(Math.min(devicePixelRatio, 2));renderer.shadowMap.enabled = true;
 renderer.shadowMap.type = THREE.PCFSoftShadowMap;renderer.outputColorSpace = THREE.SRGBColorSpace;
 renderer.setClearColor('#f1f1eb');host.appendChild(renderer.domElement);
 renderer.domElement.setAttribute('aria-label', '전시 공간 3D 모델');
 renderer.domElement.setAttribute('data-frames', String(FRAME_SPECS.length));
 renderer.domElement.setAttribute('data-cards','9');
 const camera = new THREE.OrthographicCamera(-2,2,2,-2,.01,100);
 const controls = new OrbitControls(camera, renderer.domElement);
 controls.enableDamping = true; controls.dampingFactor=.09;
 controls.minZoom=.55;controls.maxZoom=4;controls.maxPolarAngle=Math.PI*.49;
 controls.target.set(0,1.1,0);
 scene.add(new THREE.HemisphereLight('#ffffff','#aeb6a1',2.8));
 const light = new THREE.DirectionalLight('#fff8e9',3.1);light.position.set(-3,6,5);
 light.castShadow=true;light.shadow.mapSize.set(2048,2048);light.shadow.normalBias=.015;
 light.shadow.camera.left=-4;light.shadow.camera.right=4;light.shadow.camera.top=5;light.shadow.camera.bottom=-3;scene.add(light);
 const fill = new THREE.DirectionalLight('#ffffff',1.2);fill.position.set(4,3,-2);scene.add(fill);
 const dimensions = new THREE.Group();scene.add(dimensions);
 const guides = new THREE.Group();scene.add(guides);
 const resources: THREE.Texture[]=[];
 function box(name:string,size:[number,number,number],position:[number,number,number],color:string,roughness=.8) {
  const mesh=new THREE.Mesh(new THREE.BoxGeometry(...size),new THREE.MeshStandardMaterial({color,roughness}));
  mesh.name=name;mesh.position.set(...position);mesh.castShadow=true;mesh.receiveShadow=true;scene.add(mesh);return mesh;
 }
 function line(parent:THREE.Group,points:number[][],color='#939c8b',dashed=false){
  const geo=new THREE.BufferGeometry().setFromPoints(points.map(p=>new THREE.Vector3(...p as [number,number,number])));
  const mat=dashed?new THREE.LineDashedMaterial({color,dashSize:.035,gapSize:.025}):new THREE.LineBasicMaterial({color});
  const mesh=new THREE.Line(geo,mat);if(dashed)mesh.computeLineDistances();parent.add(mesh);
 }
 function label(text:string,pos:[number,number,number],parent:THREE.Group|THREE.Scene=dimensions,width=.5,color='#606b54') {
  const c=document.createElement('canvas');c.width=768;c.height=128;
  const ctx=c.getContext('2d')!;ctx.clearRect(0,0,768,128);
  ctx.fillStyle=color;ctx.font='500 54px Arial, sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(text,384,64);
  const tex=new THREE.CanvasTexture(c);tex.colorSpace=THREE.SRGBColorSpace;resources.push(tex);
  const sprite=new THREE.Sprite(new THREE.SpriteMaterial({map:tex,depthTest:false,transparent:true}));
  sprite.position.set(...pos);sprite.scale.set(width,width/6,1);sprite.renderOrder=10;parent.add(sprite);
 }
 box('floor',[ROOM.width,.035,ROOM.depth],[0,-.0175,0],'#ddded5');
 box('background-wall',[ROOM.width,ROOM.height,.05],[0,ROOM.height/2,-.625],'#faf9f4');
 const floorOutline=new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(ROOM.width,.035,ROOM.depth)),new THREE.LineBasicMaterial({color:'#b9beae'}));floorOutline.position.y=-.0175;scene.add(floorOutline);
 // Open edges describe the volume without adding any extra walls or ceiling.
 line(guides,[[-halfWidth,0,.6],[-halfWidth,2.4,.6],[-halfWidth,2.4,-.6]],'#b2baa7',true);
 line(guides,[[halfWidth,0,.6],[halfWidth,2.4,.6],[halfWidth,2.4,-.6]],'#b2baa7',true);
 line(guides,[[-halfWidth,2.4,.6],[halfWidth,2.4,.6]],'#b2baa7',true);
 const w=desk.width/1000,d=desk.depth/1000,h=desk.height/1000;
 const top=Math.min(.035,h*.16),leg=Math.min(.035,w*.08,d*.08);
 const deskTop=box('desk-top',[w,top,d],[0,h-top/2,-.6+d/2],'#161a18',.5);
 deskTop.userData={width:desk.width,depth:desk.depth,height:desk.height};
 for(const x of [-1,1])for(const z of [-1,1])box('desk-leg',[leg,h-top,leg],[x*(w/2-leg), (h-top)/2,-.6+d/2+z*(d/2-leg)],'#202420',.6);
 const grid=layout(desk);
 let disposed=false;
 const textureLoader=new THREE.TextureLoader();
 const applyArtwork=(id:string,material:THREE.MeshBasicMaterial)=>{
  if(!artwork[id])return;
  textureLoader.load(artwork[id],texture=>{
   if(disposed){texture.dispose();return;}
   texture.colorSpace=THREE.SRGBColorSpace;resources.push(texture);material.map=texture;material.needsUpdate=true;
  });
 };
 for(const f of grid.frames){
  const outer=box(`poster-${f.number}`,[f.width,f.height,f.depth],[f.x,f.y,f.z],'#fffef9');
  outer.userData={width:420,height:594,depth:.3,size:f.size};
  const c=document.createElement('canvas');c.width=420;c.height=594;
  const ctx=c.getContext('2d')!;ctx.fillStyle=['#e0e5dc','#e8dfcf','#dddeda'][f.number-1];ctx.fillRect(0,0,420,594);
  ctx.strokeStyle='#b9bda9';ctx.lineWidth=1;ctx.strokeRect(12,12,396,570);
  ctx.fillStyle='#89947e';ctx.textAlign='center';ctx.font='16px Arial';ctx.fillText(`POSTER 0${f.number}`,210,78);
  ctx.font='42px Georgia';ctx.fillText('A2',210,142);ctx.font='11px Arial';ctx.fillText('420 × 594 mm',210,172);
  ctx.fillStyle='#9aa28e';ctx.font='12px sans-serif';ctx.fillText('이미지 미지정',210,541);
  const tex=new THREE.CanvasTexture(c);tex.colorSpace=THREE.SRGBColorSpace;resources.push(tex);
  const material=new THREE.MeshBasicMaterial({map:tex});
  const paper=new THREE.Mesh(new THREE.PlaneGeometry(f.width,f.height),material);
  paper.position.set(f.x,f.y,f.z+f.depth/2+.000005);scene.add(paper);applyArtwork(`poster-${f.number}`,material);
 }
 for(const card of grid.cards){
  const backing=box(`icon-card-${card.number}`,[card.width,card.height,card.depth],[card.x,card.y,card.z],'#ffffff');
  backing.userData={width:50,height:50,depth:1,target:card.target,poster:card.poster};
  const c=document.createElement('canvas');c.width=128;c.height=128;const ctx=c.getContext('2d')!;
  ctx.fillStyle='#fff';ctx.fillRect(0,0,128,128);ctx.fillStyle='#50594a';
  // Neutral, distinct pixel glyphs stand in for the user's original icon files.
  for(let y=0;y<11;y++)for(let x=0;x<11;x++){
   const draw=card.number%3===1?(x===y||x===10-y||x===5):card.number%3===2?(y===3||x===3||x===7||y===7):((Math.abs(x-5)+Math.abs(y-5))%4===0);
   if(draw)ctx.fillRect(9+x*10,9+y*10,8,8);
  }
  const tex=new THREE.CanvasTexture(c);tex.colorSpace=THREE.SRGBColorSpace;tex.magFilter=THREE.NearestFilter;resources.push(tex);
  const material=new THREE.MeshBasicMaterial({map:tex});
  const face=new THREE.Mesh(new THREE.PlaneGeometry(card.width,card.height),material);
  face.position.set(card.x,card.y,card.z+card.depth/2+.000005);scene.add(face);applyArtwork(`card-${card.number}`,material);
 }
 label('배경면',[0,2.285,-.56],scene,.36,'#8c9580');
 const dim=(a:number[],b:number[],text:string,p:[number,number,number],axis:'x'|'y'|'z')=>{
  line(dimensions,[a,b]);
  for(const point of [a,b]){
   const before=[...point],after=[...point];const index=axis==='y'?0:1;before[index]-=.035;after[index]+=.035;line(dimensions,[before,after]);
  }
  label(text,p);
 };
 dim([-halfWidth,.015,.84],[halfWidth,.015,.84],`${(ROOM.width*1000).toLocaleString('en-US')} mm`,[0,.015,1.0],'x');
 dim([-halfWidth-.23,.015,-.6],[-halfWidth-.23,.015,.6],'1,200 mm',[-halfWidth-.4,.015,0],'z');
 dim([halfWidth+.21,0,-.6],[halfWidth+.21,2.4,-.6],'2,400 mm',[halfWidth+.37,1.2,-.6],'y');
 line(dimensions,[[-halfWidth,0,.6],[-halfWidth,0,.90]],'#bbc3b1');line(dimensions,[[halfWidth,0,.6],[halfWidth,0,.90]],'#bbc3b1');
 let currentView:View='perspective';
 function view(v:View){
  currentView=v;controls.enableRotate=v==='perspective';camera.up.set(0,1,0);
  if(v==='front'){controls.target.set(0,1.2,-.3);camera.position.set(0,1.2,6);}
  else if(v==='top'){controls.target.set(0,0,0);camera.position.set(0,7,.0001);}
  else{controls.target.set(0,1.1,0);camera.position.set(3.7,2.9,5.5);}
  camera.zoom=1;camera.lookAt(controls.target);resize();controls.update();
 }
 function resize(){
  const {width,height}=host.getBoundingClientRect();if(!width||!height)return;
  renderer.setSize(width,height);const aspect=width/height;
  const half=Math.max(currentView==='top'?1.22:1.67,(halfWidth+.65)/aspect);
  camera.left=-half*aspect;camera.right=half*aspect;camera.top=half;camera.bottom=-half;camera.updateProjectionMatrix();
 }
 const observer=new ResizeObserver(resize);observer.observe(host);view('perspective');
 let frame=0;function animate(){controls.update();renderer.render(scene,camera);frame=requestAnimationFrame(animate);}animate();
 return { view, dimensions(visible:boolean){dimensions.visible=visible;}, guides(visible:boolean){guides.visible=visible;},
  image(){renderer.render(scene,camera);return renderer.domElement.toDataURL('image/png');},
  dispose(){disposed=true;cancelAnimationFrame(frame);observer.disconnect();controls.dispose();scene.traverse(obj=>{
   if(obj instanceof THREE.Mesh || obj instanceof THREE.Line || obj instanceof THREE.Sprite){
    if('geometry' in obj)obj.geometry.dispose();
    const mats=Array.isArray(obj.material)?obj.material:[obj.material];mats.forEach(m=>m.dispose());
   }
  });resources.forEach(t=>t.dispose());renderer.dispose();renderer.domElement.remove();}
 };
}
