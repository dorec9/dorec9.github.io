
import * as T from 'three';

import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
const canvas=document.querySelector('.delivery canvas');
const renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:true});
renderer.setPixelRatio(Math.min(1.25,devicePixelRatio));
const scene=new T.Scene(),camera=new T.OrthographicCamera(-6,6,4,-4,.1,100);
camera.position.set(0,9,14);camera.lookAt(0,.45,0);
function resize(){const w=canvas.clientWidth,h=canvas.clientHeight;renderer.setSize(w,h,false);const span=Math.max(5.6,4.45*w/h);camera.left=-span;camera.right=span;camera.top=span*h/w;camera.bottom=-camera.top;camera.updateProjectionMatrix()}
resize();addEventListener('resize',resize);
const keyLight=new T.DirectionalLight(0xffffff,1.5);keyLight.position.set(-3,6,5);scene.add(keyLight,new T.HemisphereLight(0xffffff,0xfff3d0,1.6));const ink=0x1d405b,teal=0x009985,cream=0xfffdf7;
const outline=new T.LineBasicMaterial({color:ink});
function solid(parent,geo,color,x=0,y=0,z=0,edges=true){
 const obj=new T.Mesh(geo,new T.MeshBasicMaterial({color,side:T.DoubleSide}));obj.position.set(x,y,z);parent.add(obj);
 if(edges)obj.add(new T.LineSegments(new T.EdgesGeometry(geo,25),outline));return obj
}
const ring=(r,y,thick,color)=>{const m=solid(scene,new T.TorusGeometry(r,thick,8,128),color,0,y,0,false);m.rotation.x=Math.PI/2;return m};
const engraving=document.createElement('canvas');
engraving.width=1024;engraving.height=420;
const etch=engraving.getContext('2d');
etch.textAlign='center';etch.textBaseline='middle';
etch.font='800 112px system-ui, sans-serif';
etch.fillStyle='#ffffff';etch.fillText('AUTO PUBLISH',512,223);
etch.fillStyle='#485865';etch.fillText('AUTO PUBLISH',512,209);
etch.fillStyle='#73828a';etch.fillText('AUTO PUBLISH',512,214);
const engravingMap=new T.CanvasTexture(engraving);
engravingMap.colorSpace=T.SRGBColorSpace;
engravingMap.anisotropy=renderer.capabilities.getMaxAnisotropy();
const floorMark=new T.Mesh(new T.PlaneGeometry(3.95,1.62),new T.MeshBasicMaterial({
 map:engravingMap,transparent:true,depthWrite:false
}));
floorMark.rotation.x=-Math.PI/2;
floorMark.position.set(0,-.9,-1.12);
scene.add(floorMark);
const radius=3.65;
for(const r of [2.76,4.54]){ring(r,-.18,.115,ink);ring(r,-.12,.08,cream);ring(r,.04,.035,ink)}
const belt=new T.RingGeometry(2.76,4.54,160);
solid(scene,belt,0xe3edee,0,0,0,false).rotation.x=-Math.PI/2;
const stripes=new T.Group();scene.add(stripes);
for(let i=0;i<100;i++){
 const a=i*Math.PI/50;
 const stripe=solid(stripes,new T.BoxGeometry(1.72,.012,.012),0x59758a,radius*Math.sin(a),.003,radius*Math.cos(a),false);
 stripe.rotation.y=a-Math.PI/2;
}
for(let i=0;i<8;i++){const a=i*Math.PI/4;for(const r of [2.82,4.48]){const x=r*Math.sin(a),z=r*Math.cos(a);solid(scene,new T.BoxGeometry(.14,.72,.14),cream,x,-.52,z);
 solid(scene,new T.BoxGeometry(.25,.15,.23),ink,x,-.21,z,false);solid(scene,new T.BoxGeometry(.37,.09,.32),ink,x,-.9,z,false)}}
const sensor=new T.Group();scene.add(sensor);sensor.position.set(-4.83,0,0);
solid(sensor,new T.BoxGeometry(.46,.18,.45),ink,0,-.15,0,false);
solid(sensor,new T.BoxGeometry(.17,.54,.17),cream,0,.17,0);
const signal=solid(sensor,new T.SphereGeometry(.15,24,16),teal,0,.51,0,false);
const beam=solid(sensor,new T.BoxGeometry(.25,.02,.04),teal,.22,.36,0,false);
const names=['주제 선정','자료 조사','글 작성','품질 검토','발행'];
const loader=new GLTFLoader(),files=['carton','bulb','research','pencil','stamp','airplane'];
const [carton,...props]=await Promise.all(files.map(n=>loader.loadAsync(new URL('../models/'+n+'.glb',import.meta.url).href)));
const boxes=[];
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
const state={active:-1,requested:-1,paused:reduced.matches,phase:.16,speed:0,progress:0};
let zoomed=false,zoom=0,previous=-1;
const description=canvas.getAttribute('aria-label');
function select(i,detail=false){
 state.requested=i;
 zoomed=detail&&i>=0;
}
function updateControls(){
 if(previous===state.active)return;
 previous=state.active;
 canvas.setAttribute('aria-label',previous<0?description:names[previous]+'. '+description);
}
reduced.addEventListener('change',()=>{state.paused=reduced.matches});
const ease=t=>{t=Math.max(0,Math.min(1,t));return t*t*(3-2*t)};
function pose(i,p){
 const outer=ease(p/.26),inner=ease((p-.26)/.28),rise=ease((p-.54)/.46);
 const flight=i===4?ease((p-.82)/.18):0;
 return {outer,inner,rise,flight,y:.035+rise*[1.1,1.18,1.13,1.24,1.46][i]+flight*.42};
}
function tick(state,dt){
 const {requested,paused}=state;
 const stopping=paused||requested>=0||state.active>=0;
 const rate=dt/(stopping?240:480);
 state.speed=Math.max(0,Math.min(1,state.speed+(stopping?-rate:rate)));
 state.phase=(state.phase+dt*state.speed/32000)%1;
 if(state.active<0&&requested>=0&&state.speed===0)state.active=requested;
 if(state.active>=0){
  const opening=state.active===requested;
  state.progress=Math.max(0,Math.min(1,state.progress+(opening?1:-1)*dt/(opening?1550:1150)));
  if(!opening&&state.progress===0)state.active=-1;
 }
}
function label(text){
 const c=document.createElement('canvas');c.width=512;c.height=160;
 const g=c.getContext('2d');g.fillStyle='#183852';g.font='bold 76px system-ui';g.textAlign='center';g.textBaseline='middle';g.fillText(text,256,80);
 const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
 return new T.Mesh(new T.PlaneGeometry(1.32,.413),new T.MeshBasicMaterial({map,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1}))
}
const shadowCanvas=document.createElement('canvas');shadowCanvas.width=shadowCanvas.height=128;
const shadowCtx=shadowCanvas.getContext('2d'),grad=shadowCtx.createRadialGradient(64,64,10,64,64,64);
grad.addColorStop(0,'#152f48a0');grad.addColorStop(1,'#152f4800');shadowCtx.fillStyle=grad;shadowCtx.fillRect(0,0,128,128);
const shadowMap=new T.CanvasTexture(shadowCanvas);
for(let i=0;i<5;i++){
 const root=new T.Group();scene.add(root);const box=carton.scene.clone();root.add(box);box.rotation.y=0;box.getObjectByName('Documents').visible=false;
 box.traverse(m=>{if(!m.isMesh)return;const size=m.geometry.boundingBox?.getSize(new T.Vector3());if(size&&size.z<.01&&size.y<.2){m.visible=false;return}
 m.material=new T.MeshLambertMaterial({color:0xfff2d3});if(m.geometry.attributes.position.count===24)m.add(new T.LineSegments(new T.EdgesGeometry(m.geometry),outline))});
 const mixer=new T.AnimationMixer(box),action=mixer.clipAction(carton.animations[0]);action.setLoop(T.LoopOnce,1);action.clampWhenFinished=true;action.play();
 const item=props[i].scene;root.add(item);
 item.scale.setScalar([.51,.54,.67,.57,.46][i]);
 if(i===2)item.rotation.z=-.32;
 if(i===4)item.rotation.x=.16;
 item.traverse(m=>{if(!m.isMesh)return;m.material.side=T.DoubleSide;
 if(m.material.metalness>.5){m.material.metalness=.48;m.material.roughness=.36;}
 if(i===4){m.material.color.multiplyScalar(.72);m.add(new T.LineSegments(new T.EdgesGeometry(m.geometry),outline))}});
 const bounds=new T.Box3().setFromObject(item);
 const offset=-bounds.min.y;
 const support=solid(root,new T.CylinderGeometry(.045,.045,1,16),ink,0,.5,0,false);
 const platform=solid(root,new T.CylinderGeometry([.115,.18,.075,.26,.09][i],[.115,.18,.075,.26,.09][i],.045,24),teal,0,0,0,false);
 const title=label(names[i]);box.add(title);title.position.set(0,.47,.522);
 const reverse=title.clone();reverse.position.z=-.522;reverse.rotation.y=Math.PI;box.add(reverse);
 for(const sign of [-1,1]){const side=title.clone();side.position.set(sign*.752,.47,0);side.rotation.y=sign*Math.PI/2;side.scale.setScalar(.72);box.add(side)}
 const shadow=new T.Mesh(new T.PlaneGeometry(2.1,1.7),new T.MeshBasicMaterial({map:shadowMap,transparent:true,depthWrite:false}));
 shadow.rotation.x=-Math.PI/2;shadow.position.y=-.009;root.add(shadow);
 boxes.push({root,item,mixer,title,box,offset,support,platform})
}
const wood=boxes[3].item.getObjectByName('Wood');const timber=document.createElement('canvas');timber.width=timber.height=512;const pen=timber.getContext('2d');pen.fillStyle='#9d532c';pen.fillRect(0,0,512,512);for(let j=0;j<320;j++){pen.strokeStyle=j%2?'#39140545':'#e8ad6d45';pen.lineWidth=1+Math.random()*2;pen.beginPath();for(let y=0;y<512;y+=4)pen.lineTo(j*1.6+Math.sin(y/70+j/22)*8+Math.cos(y/29+j/34)*3,y);pen.stroke()}wood.material.map=new T.CanvasTexture(timber);wood.material.map.colorSpace=T.SRGBColorSpace;wood.material.color.set(0xffffff);
const paper=boxes[1].item.getObjectByName('Paper'),print=boxes[1].item.getObjectByName('Print'),lens=boxes[1].item.getObjectByName('Lens');
const target=new T.WebGLRenderTarget(1,1);
const center=new T.Vector3();
lens.material=new T.ShaderMaterial({uniforms:{image:{value:target.texture},center:{value:new T.Vector2()},size:{value:new T.Vector2()}},vertexShader:'void main(){gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:'uniform sampler2D image;uniform vec2 center;uniform vec2 size;void main(){vec2 uv=gl_FragCoord.xy/size;vec2 p=center+(uv-center)*.58;gl_FragColor=texture2D(image,p)+vec4(.025,.04,.05,0.);\n#include <colorspace_fragment>\n}',side:T.DoubleSide});lens.castShadow=false;
const base=paper.geometry.attributes.position.array.slice();

const bulb=boxes[0].item,glass=bulb.getObjectByName('Glass');
glass.material.opacity=.55;glass.material.transmission=0;glass.material.opacity=.22;glass.material.color.set(0xffd078);
const light=new T.PointLight(0xffb03f,0,2.2);light.position.y=.9;bulb.add(light);
const glow=new T.Sprite(new T.SpriteMaterial({map:shadowMap,color:0xffbd3f,opacity:.5,transparent:true,depthWrite:false,blending:T.AdditiveBlending}));
glow.position.y=.92;glow.scale.setScalar(1.4);bulb.add(glow);
scene.environmentIntensity=.5;
const ray=new T.Raycaster(),pointer=new T.Vector2();
function hit(e){
 const rect=canvas.getBoundingClientRect();
 pointer.set((e.clientX-rect.left)/rect.width*2-1,1-(e.clientY-rect.top)/rect.height*2);
 ray.setFromCamera(pointer,camera);
 const hit=ray.intersectObjects(boxes.map(b=>b.root),true)[0];
 if(hit){let node=hit.object;while(node.parent!==scene)node=node.parent;return boxes.findIndex(b=>b.root===node)}
 let nearest=-1,limit=.95;
 for(const [i,b] of boxes.entries()){
  const point=b.root.position.clone();point.y+=.55;point.project(camera);
  const d=Math.hypot((point.x-pointer.x)*camera.right,(point.y-pointer.y)*camera.top);
  if(d<limit){nearest=i;limit=d}
 }
 return nearest;
}
let hoverOrigin=null;
canvas.onpointermove=e=>{
 if(e.pointerType!=='mouse')return;
 if(hoverOrigin){
  const distance=Math.hypot(e.clientX-hoverOrigin.x,e.clientY-hoverOrigin.y);
  if(distance<hoverOrigin.radius)return;
  if(zoom>.1&&hit(e)===state.requested)return;
  hoverOrigin=null;
  select(-1);
  return;
 }
 if(zoom>.1)return;
 const index=hit(e);
 if(index<0){select(-1);return}
 hoverOrigin={x:e.clientX,y:e.clientY,radius:Math.max(42,canvas.clientHeight*.15)};
 select(index,true);
};
canvas.onpointerleave=e=>{
 if(e.pointerType==='mouse'){hoverOrigin=null;select(-1)}
};
canvas.onclick=e=>{
 if(e.pointerType==='mouse')return;
 const i=hit(e);
 if(zoomed){select(-1);return}
 select(i,i>=0);
};
canvas.addEventListener('keydown',e=>{
 hoverOrigin=null;
 if(e.key==='Escape')select(-1);
 if(e.key==='ArrowLeft'||e.key==='ArrowRight'){
  e.preventDefault();
  const step=e.key==='ArrowRight'?1:-1;
  const current=state.requested<0?(step===1?-1:0):state.requested;
  select((current+step+names.length)%names.length);
 }
 if(e.key==='Enter'){
  e.preventDefault();
  select(state.requested<0?0:state.requested,!zoomed);
 }
 if(e.key===' '){
  e.preventDefault();
  state.paused=!state.paused;
  select(-1);
 }
});
canvas.addEventListener('blur',()=>{hoverOrigin=null;select(-1)});
function animatePaper(time){
 const wave=y=>.04*Math.sin(y*5+time*.003)*Math.max(0,y);
 const pos=paper.geometry.attributes.position;
 for(let i=0;i<pos.count;i++)pos.setZ(i,wave(base[i*3+1]+.68));
 pos.needsUpdate=true;paper.geometry.computeVertexNormals();
 print.children.forEach(line=>{line.position.z=.012+wave(line.position.y);line.rotation.x=Math.atan((wave(line.position.y+.01)-wave(line.position.y))/.01)});
}
const focus=new T.Vector3(),home=new T.Vector3(0,.45,0);

let last=0;
renderer.setAnimationLoop(time=>{
 if(document.hidden||time-last<30)return;
 const dt=Math.min(50,time-last);last=time;
 tick(state,reduced.matches?1800:dt);updateControls();
 const zoomTarget=zoomed&&state.active===state.requested&&state.active>=0?1:0;
 zoom=T.MathUtils.damp(zoom,zoomTarget,12,dt/1000);
 if(reduced.matches)zoom=zoomTarget;
 if(Math.abs(zoom-zoomTarget)<.001)zoom=zoomTarget;
 stripes.rotation.y=state.phase*Math.PI*2;
 let passing=false;
 boxes.forEach(({root,item,mixer,box,offset,support,platform},i)=>{
  const a=(state.phase-i/5)*2*Math.PI;
  root.position.set(radius*Math.sin(a),.022,radius*Math.cos(a));root.rotation.y=a;
  const p=state.active===i?state.progress:0;
  const {outer,inner,rise,flight,y}=pose(i,p);
  mixer.setTime((outer*.48+inner*.619));
  for(const side of ['F','B'])box.getObjectByName('End'+side).rotation.x=(side==='F'?1:-1)*inner*2.55;
  for(const side of ['L','R'])box.getObjectByName('Side'+side).rotation.z=(side==='L'?1:-1)*outer*2.39;
  item.position.y=y+offset;
  support.scale.y=y;support.position.y=y/2;
  platform.position.y=y-.015;
  support.position.x=platform.position.x=i===2?-.18*Math.cos(a):0;
  support.position.z=platform.position.z=i===2?-.18*Math.sin(a):0;
  support.visible=platform.visible=i!==4;
  item.rotation.y=-a;
  if(i===2){item.position.x=-.18*Math.cos(a);item.position.z=-.18*Math.sin(a)}
  if(i===4){
   item.rotation.y=-a-.74*flight;item.rotation.z=-.25*flight;
   item.position.x=flight*.87*Math.cos(a);item.position.z=flight*.87*Math.sin(a);
   item.position.y+=.12*Math.sin(flight*Math.PI);
  }
  if(i===0){light.intensity=rise*.38;glow.visible=rise>.2}
  if(i===1&&rise>0)animatePaper(reduced.matches?0:time);
  if(Math.abs(root.position.x+radius)<.5&&Math.abs(root.position.z)<.8)passing=true;
 });
 signal.material.color.set(passing?0xff7539:teal);beam.visible=passing;
 if(state.active>=0)focus.copy(boxes[state.active].root.position).add(new T.Vector3(0,1.05,0));
 const aim=home.clone().lerp(focus,zoom);
 camera.position.copy(aim).add(new T.Vector3(0,8.55,14));
 camera.lookAt(aim);
 const nearSpan=Math.max(2.2,1.9*canvas.clientWidth/canvas.clientHeight);
 camera.zoom=T.MathUtils.lerp(1,camera.right/nearSpan,zoom);
 camera.updateProjectionMatrix();
 if(state.active===1&&state.progress>.54){
  lens.visible=false;
  renderer.getDrawingBufferSize(lens.material.uniforms.size.value);
  target.setSize(...lens.material.uniforms.size.value.toArray());
  renderer.setRenderTarget(target);renderer.render(scene,camera);renderer.setRenderTarget(null);
  lens.visible=true;lens.getWorldPosition(center).project(camera);
  lens.material.uniforms.center.value.set(.5+.5*center.x,.5+.5*center.y);
 }
 renderer.render(scene,camera);
 canvas.parentElement.classList.add("is-ready");
});
