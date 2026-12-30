/* The 3D island. Everything here is drawn in code with three.js; the skill blocks use cannon-es for physics. */
import * as T from './three.min.js';
import * as C from './cannon-es.min.js';

const rnd=(s=>()=>(s=Math.imul(s^s>>>15,s|1),s^=s+Math.imul(s^s>>>7,s|61),((s^s>>>14)>>>0)/4294967296))(77);
const sm=(a,b,x)=>{x=Math.max(0,Math.min(1,(x-a)/(b-a)));return x*x*(3-2*x)},lerp=(a,b,k)=>a+(b-a)*k;
const V=(x,y,z)=>new T.Vector3(x,y,z),TAU=Math.PI*2;

/* ---------- small modelling kit ---------- */
const box=(x,y,z)=>new T.BoxGeometry(x,y,z),cyl=(a,b,h,n=8)=>new T.CylinderGeometry(a,b,h,n),ball=(r,d=1)=>new T.IcosahedronGeometry(r,d),cone=(r,h,n=7)=>new T.ConeGeometry(r,h,n);
/* Everything is grey except these: red accents and skin */
const KEEP=new Set(['#d9261c','#ff5a36','#b9794f','#8d5a3b','#c98d63','#e23d1c']);
const paint=new T.MeshLambertMaterial({vertexColors:true,flatShading:true});
function merge(parts){const P=[],N=[],K=[],o=new T.Object3D,c=new T.Color;
 for(const[g,col,p=[0,0,0],r=[0,0,0],s=1]of parts){o.position.set(...p);o.rotation.set(...r);Array.isArray(s)?o.scale.set(...s):o.scale.setScalar(s);o.updateMatrix();
  const q=(g.index?g.toNonIndexed():g.clone()).applyMatrix4(o.matrix);c.set(col);if(!KEEP.has(col)){const y=.2126*c.r+.7152*c.g+.0722*c.b;c.setRGB(lerp(y,c.r,.06),lerp(y,c.g,.06),lerp(y,c.b,.06))}P.push(...q.attributes.position.array);N.push(...q.attributes.normal.array);for(let i=0;i<q.attributes.position.count;i++)K.push(c.r,c.g,c.b)}
 const G=new T.BufferGeometry;for(const[n,a]of[['position',P],['normal',N],['color',K]])G.setAttribute(n,new T.Float32BufferAttribute(a,3));return G}
const mesh=(parts,parent,p)=>{const m=new T.Mesh(merge(parts),paint);m.castShadow=m.receiveShadow=true;if(p)m.position.set(...p);parent?.add(m);return m};
const flat=c=>new T.MeshBasicMaterial({color:c});
function label(w,h,draw){const c=document.createElement('canvas');c.width=w;c.height=h;const g=c.getContext('2d');draw(g,w,h);const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=4;t.redraw=()=>{draw(g,w,h);t.needsUpdate=true};return t}
const FONT='"Anybody",system-ui,sans-serif';

/* ---------- sky for each stop: white cloud at the start, black night at the end ---------- */
const DAY=[
 {top:'#a7aeb6',bot:'#f4f6f7',sun:'#ffffff',i:2.5,hemi:1.7,sea:'#9ba3ab',star:0,orb:230},
 {top:'#9ca4ad',bot:'#eef0f2',sun:'#ffffff',i:2.5,hemi:1.65,sea:'#8a929b',star:0,orb:118},
 {top:'#929aa4',bot:'#e8ebed',sun:'#ffffff',i:2.5,hemi:1.6,sea:'#7f8790',star:0,orb:104},
 {top:'#858d97',bot:'#dfe3e6',sun:'#ffffff',i:2.4,hemi:1.55,sea:'#737b84',star:0,orb:88},
 {top:'#6c747e',bot:'#d0d5da',sun:'#f7f9ff',i:2.2,hemi:1.5,sea:'#5e656e',star:0,orb:70},
 {top:'#525963',bot:'#b7bdc4',sun:'#eef2fa',i:2,hemi:1.4,sea:'#474d55',star:0.1,orb:60},
 {top:'#2a2e35',bot:'#80878f',sun:'#e2e8f2',i:1.8,hemi:1.3,sea:'#30343b',star:0.45,orb:78},
 {top:'#1a1d22',bot:'#5c626b',sun:'#dbe2ee',i:1.7,hemi:1.25,sea:'#23272d',star:0.7,orb:90},
 {top:'#08090b',bot:'#30343a',sun:'#ccd5e4',i:1.45,hemi:1.1,sea:'#14161a',star:1,orb:100}].map(d=>{for(const k of['top','bot','sun','sea'])d[k]=new T.Color(d[k]);return d});
/* camera: angle around the island, height angle, radius to fit, look-at point (outward distance, height) */
const VIEW=[{e:7,r:37,o:0,y:11},{e:15,r:7.5,o:23,y:3.4},{e:21,r:7.6,o:23.2,y:2.6},{e:11,r:7,o:23,y:4},{e:14,r:7.6,o:23,y:3.7},{e:11,r:7,o:23,y:3.8},{e:15,r:7.6,o:23,y:3.5},{e:15,r:7,o:23.5,y:3.7},{e:4,r:8.6,o:24,y:7}].map((v,i)=>({...v,a:i*45})),LAST=8;
const R0=22.5,TOP=1.4,rad=d=>d*Math.PI/180;

export function createWorld(canvas,{calm,photo,skills,onStatus}){
 const re=new T.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance'});re.shadowMap.enabled=true;re.shadowMap.type=T.PCFShadowMap;re.autoClear=false;
 const sc=new T.Scene,cam=new T.PerspectiveCamera(35,1,.5,900);sc.fog=new T.Fog('#fff',60,300);
 const hemi=new T.HemisphereLight('#ffffff','#6d7178',1.4),sun=new T.DirectionalLight('#fff',2.5);sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);sun.shadow.bias=-.0006;sun.shadow.normalBias=.06;sc.add(hemi,sun,sun.target);

 /* sky, stars */
 const skyU={top:{value:new T.Color},bot:{value:new T.Color}},sky=new T.Mesh(new T.SphereGeometry(500,24,16),new T.ShaderMaterial({side:T.BackSide,depthWrite:false,fog:false,uniforms:skyU,vertexShader:'varying vec3 d;void main(){d=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:'uniform vec3 top,bot;varying vec3 d;void main(){gl_FragColor=vec4(mix(bot,top,smoothstep(.0,.25,normalize(d).y)),1.);\n#include <colorspace_fragment>\n}'}));sc.add(sky);
 const sp=[];for(let i=0;i<700;i++){const a=rnd()*TAU,y=.03+rnd()*.8,q=Math.sqrt(1-y*y);sp.push(Math.cos(a)*q*430,y*430,Math.sin(a)*q*430)}
 const stars=new T.Points(new T.BufferGeometry().setAttribute('position',new T.Float32BufferAttribute(sp,3)),new T.PointsMaterial({color:'#fff3d0',size:2.4,sizeAttenuation:false,transparent:true,opacity:0,fog:false,depthWrite:false}));sc.add(stars);
 const orb=new T.Mesh(new T.CircleGeometry(17,40),new T.MeshBasicMaterial({color:'#fff4d6',fog:false}));sc.add(orb);

 const edge=t=>36.5+1.5*Math.sin(3*t+.6)+1.1*Math.sin(5*t+2);
 const shore=()=>{const p=[],q=(j,d)=>{const t=j/120*TAU,r=edge(t)+d;return[Math.sin(t)*r,0,Math.cos(t)*r]};for(let j=0;j<120;j++){const a=q(j,-2),b=q(j,-.7),c=q(j+1,-.7),d=q(j+1,-2);p.push(...a,...b,...c,...a,...c,...d)}return new T.BufferGeometry().setAttribute('position',new T.Float32BufferAttribute(p,3))};
 /* sea */
 const seaG=new T.PlaneGeometry(700,700,90,90).rotateX(-Math.PI/2),seaM=new T.MeshLambertMaterial({flatShading:true}),sea=new T.Mesh(seaG,seaM);sea.receiveShadow=true;sc.add(sea);
 {const p=seaG.attributes.position;for(let i=0;i<p.count;i++){p.setX(i,p.getX(i)*(.25+.75*Math.min(1,Math.abs(p.getX(i))/350)));p.setZ(i,p.getZ(i)*(.25+.75*Math.min(1,Math.abs(p.getZ(i))/350)))}}

 const seaBase=seaG.attributes.position.array.slice();
 const foam=new T.Mesh(shore(),new T.MeshBasicMaterial({color:'#ffffff',transparent:true,opacity:.6}));sc.add(foam);

 /* land */
 const high=(x,z)=>{const r=Math.hypot(x,z),t=Math.atan2(x,z),e=edge(t);let h=TOP-(1-sm(e+.4,e-4.2,r))*3;if(r<13)h+=11*Math.pow(1-r/13,1.25)*(1+.22*Math.sin(t*5+r)+.15*Math.sin(t*9));return h};
 {let g=new T.CircleGeometry(33,110,0,TAU);const pos=[];for(let j=0;j<52;j++)for(let i=0;i<130;i++){const q=(a,b)=>{const r=a/52*41,t=(b+(a%2)*.5)/130*TAU;return[Math.sin(t)*r,Math.cos(t)*r]};const A=q(j,i),B=q(j+1,i),D=q(j+1,i+1),E=q(j,i+1);for(const p of[A,B,D,A,D,E])pos.push(p[0],high(...p),p[1])}
  g=new T.BufferGeometry().setAttribute('position',new T.Float32BufferAttribute(pos,3));g.computeVertexNormals();const col=[],c=new T.Color;
  for(let i=0;i<pos.length;i+=9){const x=(pos[i]+pos[i+3]+pos[i+6])/3,z=(pos[i+2]+pos[i+5]+pos[i+8])/3,y=(pos[i+1]+pos[i+4]+pos[i+7])/3,r=Math.hypot(x,z),n=rnd();
   c.set(y<1.15?'#eceef0':r>28.3&&r<31.3?(n<.5?'#2b2e33':'#26292e'):y>6.8?(n<.5?'#3d4147':'#33373c'):y>TOP+.25?(n<.5?'#62676e':'#595e65'):(n<.33?'#a3a9b0':n<.66?'#9aa0a8':'#adb2b9'));for(let k=0;k<3;k++)col.push(c.r,c.g,c.b)}
  g.setAttribute('color',new T.Float32BufferAttribute(col,3));const land=new T.Mesh(g,paint);land.receiveShadow=land.castShadow=true;sc.add(land)}

 /* trees, palms, rocks, houses */
 const palm=[];for(let i=0;i<6;i++)palm.push([cyl(.13-.01*i,.16-.01*i,.8,6),i%2?'#3a4a72':'#324166',[.035*i*i,.38+i*.72,0],[0,0,-.09*i]]);
 for(let i=0;i<8;i++){const a=i/8*TAU;palm.push([box(1.7,.07,.5),i%2?'#143e78':'#19498a',[1.05+Math.cos(a)*.78,4.55,Math.sin(a)*.78],[0,-a,-.28]],[box(1.1,.06,.34),'#113569',[1.05+Math.cos(a)*1.95,4.05,Math.sin(a)*1.95],[0,-a,-.75]])}
 palm.push([ball(.2,0),'#7fb2ff',[1.25,4.3,.15]],[ball(.2,0),'#7fb2ff',[.9,4.28,-.15]]);
 const tree=[[cyl(.16,.22,1.2,6),'#2b3858',[0,.5,0]],[ball(1.05,0),'#13366c',[0,1.9,0]],[ball(.75,0),'#1a4581',[.55,2.5,.2]],[ball(.65,0),'#0f2b59',[-.6,2.3,-.2]]];
 const many=(parts,list)=>{const m=new T.InstancedMesh(merge(parts),paint,list.length),o=new T.Object3D;list.forEach((p,i)=>{o.position.set(p[0],p[1],p[2]);o.rotation.set(0,p[3]||0,0);o.scale.setScalar(p[4]||1);o.updateMatrix();m.setMatrixAt(i,o.matrix)});m.castShadow=m.receiveShadow=true;m.frustumCulled=false;sc.add(m);return m};
 const at=(deg,r,y)=>[Math.sin(rad(deg))*r,y??high(Math.sin(rad(deg))*r,Math.cos(rad(deg))*r),Math.cos(rad(deg))*r];
 const palms=[],trees=[],rocks=[];for(let j=0;j<8;j++)for(let i=0;i<4;i++){const mid=22.5+j*45;palms.push([...at(mid-9+i*5+rnd()*3,32+rnd()*1.2),rnd()*TAU,.85+rnd()*.5]);trees.push([...at(mid-4+rnd()*8,16.5+rnd()*9),rnd()*TAU,.8+rnd()*.6])}
 for(let i=0;i<58;i++)trees.push([...at(rnd()*360,8+rnd()*5.6),rnd()*TAU,.55+rnd()*.5]);for(let i=0;i<16;i++)rocks.push([...at(rnd()*360,33.6+rnd()*3),rnd()*TAU,.4+rnd()*.7]);
 many(palm,palms);many(tree,trees);many([[ball(1,0),'#33456f',[0,.1,0],[0,0,.4],[1.2,.8,1]]],rocks);
 const winM=new T.MeshBasicMaterial({color:'#ffd873'});
 const house=(g,x,z,ry,wall,roof,s=1)=>{const h=new T.Group;h.position.set(x,0,z);h.rotation.y=ry;h.scale.setScalar(s);g.add(h);const p=new T.CylinderGeometry(0,2.45,1.5,4,1).rotateY(Math.PI/4);mesh([[box(3,2.1,2.8),wall,[0,1.05,0]],[p,roof,[0,2.85,0]],[box(.75,1.35,.1),'#5a3a28',[.7,.68,1.42]],[box(3.2,.18,3),'#efe6d5',[0,.09,0]]],h);const w=new T.Mesh(box(.8,.7,.08),winM);w.position.set(-.65,1.25,1.42);h.add(w)};

 /* one group per stop; local +z faces the visitor */
 const place=i=>{const g=new T.Group,a=rad(VIEW[i].a);g.position.set(Math.sin(a)*R0,TOP,Math.cos(a)*R0);g.rotation.y=a;sc.add(g);return g};
 const hits=[],hit=(o,d)=>{o.traverse(x=>x.userData.h=d);hits.push(o);return o};

 /* ===== 1 SmartHerd: movable fence, cows, phone with the live map ===== */
 const farm=place(1),posts=[[-2.3,-2.9],[2.8,-3.8],[6.6,-1],[4.9,3.5],[-1.6,3.3]].map(p=>({x:p[0],z:p[1]}));
 house(farm,6.2,-6.4,-.5,'#d9482f','#f7efe0',1.1);
 posts.forEach(p=>{p.m=mesh([[cyl(.13,.17,1.5,8),'#fff7e8',[0,.75,0]],[ball(.32,1),'#ff5a36',[0,1.6,0]],[cyl(.42,.42,.08,10),'#ff5a36',[0,.05,0]]],farm);hit(p.m,{s:1,post:p})});
 const ribG=new T.BufferGeometry().setAttribute('position',new T.Float32BufferAttribute(new Float32Array(posts.length*18),3)),rib=new T.Mesh(ribG,new T.MeshBasicMaterial({color:'#ff5a36',transparent:true,opacity:.26,side:T.DoubleSide,depthWrite:false}));rib.frustumCulled=false;farm.add(rib);
 const DN=11,dash=new T.InstancedMesh(box(1,.1,.1),flat('#ff5a36'),posts.length*DN*2);dash.frustumCulled=false;farm.add(dash);const O=new T.Object3D;
 function fence(t){const a=ribG.attributes.position.array;let k=0,n=0;posts.forEach((p,i)=>{const q=posts[(i+1)%posts.length];p.m.position.set(p.x,0,p.z);for(const v of[[p,0],[q,0],[q,1.3],[p,0],[q,1.3],[p,1.3]]){a[k++]=v[0].x;a[k++]=v[1];a[k++]=v[0].z}
   const L=Math.hypot(q.x-p.x,q.z-p.z),an=Math.atan2(-(q.z-p.z),q.x-p.x);for(const y of[.12,1.3])for(let j=0;j<DN;j++){const u=((j+(t*.6%1))/DN)%1;O.position.set(lerp(p.x,q.x,u),y,lerp(p.z,q.z,u));O.rotation.set(0,an,0);O.scale.set(L/DN*.55,1,1);O.updateMatrix();dash.setMatrixAt(n++,O.matrix)}});ribG.attributes.position.needsUpdate=true;dash.instanceMatrix.needsUpdate=true}
 /* same test as isPointInPolygon in the ZoneLock app */
 const inside=(x,z)=>{let n=0;for(let i=0;i<posts.length;i++){const a=posts[i],b=posts[(i+1)%posts.length];if(((a.x<=x&&x<b.x)||(b.x<=x&&x<a.x))&&z<(b.z-a.z)*(x-a.x)/(b.x-a.x)+a.z)n++}return n%2==1};
 const spot=()=>{let x=0,z=0;posts.forEach(p=>{x+=p.x/posts.length;z+=p.z/posts.length});for(let i=0;i<12;i++){const p=posts[Math.floor(Math.random()*posts.length)],k=.45+Math.random()*.4,a=lerp(x,p.x,k),b=lerp(z,p.z,k)+Math.random()*.5;if(inside(a,b))return[a,b]}return[x,z]};
 const cows=[['#fffaf0','#3a2a22'],['#c9824e','#fff3df'],['#fffaf0','#8a4f2c'],['#4a352b','#fff3df']].map(([a,b],i)=>{const g=new T.Group,body=new T.Group;farm.add(g);g.add(body);
  mesh([[box(1.7,.95,.9),a,[0,1.15,0]],[box(.62,.5,.94),b,[-.3,1.3,0]],[box(.4,.4,.94),b,[.5,1.05,0]],[box(.5,.12,.7),b,[.1,1.6,0]],[box(.45,.55,.5),a,[.95,1.5,0],[0,0,.5]],[box(.75,.52,.56),a,[1.35,1.8,0]],[box(.3,.36,.6),'#f0a79b',[1.72,1.72,0]],[box(.12,.14,.58),'#20160f',[1.42,1.93,0]],[box(.16,.14,.9),b,[1.1,1.98,0]],[cone(.08,.3,5),'#f5e6c8',[1.12,2.2,.2]],[cone(.08,.3,5),'#f5e6c8',[1.12,2.2,-.2]],[box(.08,.8,.08),b,[-.92,1.15,0],[0,0,-.15]],[box(.16,.24,.72),'#ff5a36',[.95,1.42,0],[0,0,.5]],[box(.3,.3,.3),'#1b2433',[1.12,1.12,0]]],body);
  const legs=[[.6,.3],[.6,-.3],[-.6,.3],[-.6,-.3]].map(p=>{const l=new T.Group;l.position.set(p[0],.75,p[1]);mesh([[box(.24,.75,.24),a,[0,-.35,0]],[box(.26,.16,.26),'#2a1c14',[0,-.67,0]]],l);body.add(l);return l});
  const led=new T.Mesh(ball(.11,1),flat('#7dff9a'));led.position.set(1.29,1.12,0);body.add(led);const ring=new T.Mesh(new T.TorusGeometry(1,.05,6,36),new T.MeshBasicMaterial({color:'#ff3b1f',transparent:true}));ring.visible=false;g.add(ring);
  const [x,z]=[[-.6,-1.2],[4.2,1.6],[3.2,-2],[.6,2]][i];const c={g,body,legs,led,ring,x,z,a:rnd()*TAU,tx:x,tz:z,st:'Resting',w:1+i*1.3,y:0,out:0,n:i+1};hit(g,{s:1,cow:c});return c});
 const mapT=label(300,560,(g,w,h)=>{g.fillStyle='#bfe3a8';g.fillRect(0,0,w,h);g.fillStyle='#a4d38c';for(let i=0;i<9;i++)g.fillRect((i*83)%w,(i*131)%h,70,46);g.strokeStyle='#fff';g.lineWidth=14;g.beginPath();g.moveTo(-10,440);g.quadraticCurveTo(150,380,320,470);g.stroke();
  const X=x=>w/2+(x-1.5)*25,Y=z=>h*.47+z*25;g.beginPath();posts.forEach((p,i)=>i?g.lineTo(X(p.x),Y(p.z)):g.moveTo(X(p.x),Y(p.z)));g.closePath();g.fillStyle='#ff5a3633';g.fill();g.strokeStyle='#ff5a36';g.lineWidth=7;g.setLineDash([16,9]);g.stroke();g.setLineDash([]);
  const bad=cows.some(c=>c.out);cows.forEach(c=>{g.beginPath();g.arc(X(c.x),Y(c.z),13,0,7);g.fillStyle=c.out?'#e02810':'#1b2433';g.fill();g.lineWidth=5;g.strokeStyle='#fff';g.stroke()});
  g.fillStyle='#1b2433';g.fillRect(0,0,w,74);g.fillStyle='#fff';g.font='700 32px '+FONT;g.textAlign='center';g.fillText('ZoneLock',w/2,49);g.fillStyle=bad?'#e02810':'#1f7a45';g.fillRect(0,h-84,w,84);g.fillStyle='#fff';g.font='700 27px '+FONT;g.fillText(bad?'Cow outside!':'All inside',w/2,h-33)});
 const slab=(g,x,z,ry,w,h,tex)=>{const p=new T.Group;p.position.set(x,h/2+.12,z);p.rotation.set(-.08,ry,0);g.add(p);mesh([[box(w+.35,h+.35,.3),'#1b2433'],[box(w*.9,.3,1.3),'#1b2433',[0,-h/2-.1,-.2]]],p);const s=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map:tex}));s.position.z=.16;p.add(s);return p};
 slab(farm,-4.7,-1.6,.3,3.2,5.8,mapT);
 let status='';const say=s=>{if(s!=status){status=s;onStatus(s)}};
 let au=null,buzzOn=false,wantBuzz=false;function buzz(on){if(!buzzOn||!on){if(au)au.g.gain.value=0;return}if(!au){const A=new(window.AudioContext||window.webkitAudioContext),o=A.createOscillator(),g=A.createGain();o.type='square';o.frequency.value=880;g.gain.value=0;o.connect(g).connect(A.destination);o.start();au={A,g}}au.g.gain.value=(performance.now()%360<180)?.025:0}
 function farmTick(t,dt,on){fence(t);let out=null,drag=null;for(const c of cows){const held=grab?.cow==c,was=c.out;c.out=!inside(c.x,c.z)?c.out+dt:0;if(c.out)out=c;
   if(held){drag=c;c.y=lerp(c.y,1,.2);c.st='Panic'}else{c.y=lerp(c.y,0,.18);if(c.out&&!was)[c.tx,c.tz]=spot();c.w-=dt;const dx=c.tx-c.x,dz=c.tz-c.z,d=Math.hypot(dx,dz);
    if(c.out&&c.out<1.6)c.st='Panic';else if(d>.12){const v=(c.out?2.6:.75)*dt;c.x+=dx/d*Math.min(v,d);c.z+=dz/d*Math.min(v,d);const want=Math.atan2(-dz,dx);c.a+=Math.atan2(Math.sin(want-c.a),Math.cos(want-c.a))*.08;c.st='Walking'}
    else if(c.w<0){c.w=2+Math.random()*4;if(Math.random()<.55)[c.tx,c.tz]=spot();else c.st=Math.random()<.6?'Grazing':'Resting'}else if(c.st=='Walking'||c.st=='Panic')c.st='Resting'}
   if(!held)for(const b of cows)if(b!=c){const ex=c.x-b.x,ez=c.z-b.z,L=Math.hypot(ex,ez)||.1;if(L<2){c.x+=ex/L*(2-L)*.03;c.z+=ez/L*(2-L)*.03}}
   const go=c.st=='Walking'?1:c.st=='Panic'?1.7:0;c.g.position.set(c.x,c.y+(c.out&&!held?Math.abs(Math.sin(t*16))*.08:0),c.z);c.body.rotation.set(held?Math.sin(t*14)*.09:0,c.a,c.st=='Grazing'?-.2:0);c.legs.forEach((l,i)=>l.rotation.z=go?Math.sin(t*9*go+(i%3?0:Math.PI))*.5:0);
   c.led.material.color.set(c.out?(t*6%1<.5?'#ff2a10':'#5a0a00'):'#7dff9a');c.ring.visible=!!c.out;if(c.out){const k=t*1.6%1;c.ring.position.y=1.3;c.ring.rotation.x=Math.PI/2;c.ring.scale.setScalar(1+k*2);c.ring.material.opacity=1-k}}
  if(on){if((farmTick.n=(farmTick.n||0)+1)%6==0)mapT.redraw();if(out)wantBuzz=true;say(out?`Cow ${out.n} is outside. The collar is buzzing.`:drag?`Cow ${drag.n}: Panic`:grab?.post?'Moving the fence':'All four cows are inside the fence.')}}

 /* ===== shared: confetti, laptop ===== */
 const conf=[],confM=new T.InstancedMesh(box(.2,.2,.05),new T.MeshBasicMaterial(),90);confM.frustumCulled=false;sc.add(confM);for(let i=0;i<90;i++){conf.push({x:0,z:0,y:-9});confM.setColorAt(i,new T.Color(['#ff5a36','#ffc93c','#2fa7b5','#fff8ea','#6b4fd8'][i%5]))}
 const party=o=>{const p=o.getWorldPosition(V(0,0,0));conf.forEach(c=>Object.assign(c,{x:p.x,y:p.y+1,z:p.z,vx:(Math.random()-.5)*9,vy:5+Math.random()*7,vz:(Math.random()-.5)*9}))};
 function confTick(t,dt){conf.forEach((c,i)=>{if(c.y>-3){c.vy-=15*dt;c.x+=c.vx*dt;c.y+=c.vy*dt;c.z+=c.vz*dt}O.position.set(c.x,c.y,c.z);O.rotation.set(t*5+i,t*4+i*2,0);O.scale.setScalar(c.y>0?1:0);O.updateMatrix();confM.setMatrixAt(i,O.matrix)});confM.instanceMatrix.needsUpdate=true}
 const laptop=(par,tex,p,ry,s)=>{const g=new T.Group;g.position.set(...p);g.rotation.y=ry;g.scale.setScalar(s);par.add(g);const k=[[box(7.4,.36,4.4),'#d9dde6',[0,.1,1.4]],[box(2,.03,1.1),'#b9c0cd',[0,.3,2.75]]];for(let r=0;r<4;r++)for(let c=0;c<11;c++)k.push([box(.48,.09,.4),'#39415a',[-3+c*.6,.32,.2+r*.52]]);mesh(k,g);const lid=new T.Group;lid.position.set(0,.25,-.75);lid.rotation.x=-.2;g.add(lid);mesh([[box(7.4,4.35,.24),'#c6ccd8',[0,2.2,-.02]]],lid);const q=new T.Mesh(new T.PlaneGeometry(6.95,3.9),new T.MeshBasicMaterial({map:tex}));q.position.set(0,2.22,.12);lid.add(q);return g};

 /* ===== 2 AI traffic: the camera counts both roads and the busier one gets green ===== */
 const town=place(2),JX=1.2;mesh([[box(16.5,.06,3.1),'#4a5060',[.4,.05,0]],[box(3.1,.06,12.4),'#4a5060',[JX,.055,-.3]],...[...Array(9)].filter((_,i)=>i!=4).map((_,i)=>[box(.8,.03,.12),'#fff',[-6.8+(i<4?i:i+1)*1.75,.09,0]]),...[-5.4,-3.9,2.6,4.1].map(z=>[box(.12,.03,.8),'#fff',[JX,.09,z]]),...[0,1,2,3,4].map(i=>[box(.7,.03,.28),'#fff',[JX-2.15,.1,-1.15+i*.57]]),...[0,1,2,3,4].map(i=>[box(.28,.03,.7),'#fff',[JX-1.15+i*.57,.1,2.15]])],town);
 house(town,6.6,-4.6,-.3,'#ffc93c','#d9482f',1.1);house(town,-6.6,-4.8,.35,'#fff3dc','#2fa7b5',1);
 const lampOf=(x,z,ry)=>{const g=new T.Group;g.position.set(x,0,z);g.rotation.y=ry;town.add(g);mesh([[cyl(.1,.13,2.6,8),'#1b2433',[0,1.3,0]],[box(.75,1.95,.5),'#1b2433',[0,3.1,0]]],g);return[['#ff3320',3.72],['#ffc21a',3.1],['#2fe06a',2.48]].map(([c,y])=>{const m=new T.Mesh(ball(.25,1),flat(c));m.position.set(0,y,.22);g.add(m);m.userData.c=new T.Color(c);return m})};
 const sigA=lampOf(JX-2.2,-2.3,-.25),sigB=lampOf(JX+2.3,2.2,.1);
 const carP=(c,van)=>van?[[box(1.9,1.05,1),c,[0,.82,0]],[box(.5,.42,.92),'#bfe6f5',[.74,1.05,0]],[box(1.5,.1,.9),'#fff8ea',[-.1,1.38,0]]]:[[box(1.7,.48,.95),c,[0,.5,0]],[box(.95,.42,.85),'#bfe6f5',[-.08,.92,0]],[box(.85,.08,.87),c,[-.08,1.16,0]]];const wh=[[.55,.45],[.55,-.45],[-.55,.45],[-.55,-.45]].map(p=>[cyl(.23,.23,.16,10),'#15181f',[p[0],.25,p[1]],[Math.PI/2,0,0]]);
 const cars=['#ff5a36','#fff8ea','#2fa7b5','#ffc93c','#5b43c4','#fff8ea','#e23d1c','#3fae62','#fff8ea','#2d6fd0','#ffc93c','#ff8fab'].map((c,i)=>{const m=mesh([...carP(c,i%3==1),...wh],town);m.visible=false;return{m,r:-1,s:0,v:0}});
 const LEN=[16,12.2],STOP=[6.1,3.35];let green=0,next=-1,gt=0,spawnT=0;const wait=r=>cars.filter(c=>c.r==r&&c.s<STOP[r]+.2).length;
 function addCar(r){const c=cars.find(c=>c.r<0);if(!c||cars.some(o=>o.r==r&&o.s<1.9))return false;c.r=r;c.s=0;c.v=3;return true}let due=[3,2];const more=()=>{const r=green<0?next:1-green;due[r]+=4;say(`More traffic on road ${r?'B':'A'}.`)};
 for(const[r,g]of[[0,box(16.5,.5,3)],[1,box(3,.5,12.4)]]){const m=new T.Mesh(g,new T.MeshBasicMaterial({visible:false}));m.position.set(r?JX:.4,.2,r?-.3:0);town.add(m);hit(m,{s:2,tap:()=>{due[r]++}})}
 const seeT=label(520,330,(g,w,h)=>{g.fillStyle='#10202b';g.fillRect(0,0,w,h);g.fillStyle='#7fe0f5';g.font='700 38px '+FONT;g.textAlign='left';g.fillText('AI camera',30,56);[0,1].forEach(r=>{const y=92+r*78,n=Math.min(6,wait(r)),on=green==r;g.fillStyle=on?'#1f9a4a':'#2a3a4a';g.fillRect(26,y,w-52,64);g.fillStyle='#fff';g.font='700 38px '+FONT;g.fillText(`Road ${r?'B':'A'}`,46,y+46);for(let i=0;i<n;i++){g.fillStyle='#ffc93c';g.fillRect(222+i*38,y+20,28,24)}});g.fillStyle='#fff';g.font='700 38px '+FONT;g.fillText(green<0?'Changing...':`Green: Road ${green?'B':'A'}`,30,296)});
 {const b=new T.Group;b.position.set(-3.7,0,-3.4);b.rotation.y=.18;town.add(b);mesh([[box(.25,4,.25),'#8a5f3c',[-1.6,2,-.1]],[box(.25,4,.25),'#8a5f3c',[1.6,2,-.1]],[box(4.9,3.2,.25),'#1b2433',[0,3.9,0]]],b);const f=new T.Mesh(new T.PlaneGeometry(4.6,2.9),new T.MeshBasicMaterial({map:seeT}));f.position.set(0,3.9,.14);b.add(f);
  mesh([[cyl(.1,.14,5.6,8),'#1b2433',[0,2.8,0]],[box(1.5,.12,.12),'#1b2433',[-.6,5.5,0]],[box(.6,1.1,.14),'#1b2433',[-1.3,5.35,.1],[.5,-.3,0]]],town,[4.1,0,-2.5])}
 const cone3=new T.Mesh(new T.ConeGeometry(2.6,5,4,1,true).rotateY(Math.PI/4),new T.MeshBasicMaterial({color:'#7fe0f5',transparent:true,opacity:.13,side:T.DoubleSide,depthWrite:false}));cone3.position.set(2,2.7,-1.1);cone3.rotation.set(.35,0,-.38);town.add(cone3);
 function townTick(t,dt,on){gt+=dt;spawnT-=dt;if(spawnT<0){spawnT=.7+Math.random()*.8;due[Math.random()<.5?0:1]++}for(const r of[0,1])if(due[r]>0&&addCar(r))due[r]--;due=due.map(d=>Math.min(d,7));
  const w=[wait(0)+due[0],wait(1)+due[1]];if(green<0){if(gt>1.3){green=next;gt=0}}else{const o=1-green;if(w[o]>0&&gt>2.4&&(w[o]>w[green]||w[green]==0||gt>6.5)){next=o;green=-1;gt=0}}
  for(const c of cars){if(c.r<0)continue;let gap=99;for(const o of cars)if(o!=c&&o.r==c.r&&o.s>c.s)gap=Math.min(gap,o.s-c.s-2.15);if(c.s<STOP[c.r]&&green!=c.r)gap=Math.min(gap,STOP[c.r]-c.s);const want=gap<.08?0:Math.min(3.3,gap*2.2);c.v=lerp(c.v,want,.14);c.s+=Math.min(c.v*dt,Math.max(0,gap));if(c.s>LEN[c.r]){c.r=-1;c.m.visible=false;continue}
   c.m.visible=true;const k=Math.min(1,c.s*1.2+.05,(LEN[c.r]-c.s)*1.2+.05);c.m.scale.setScalar(k);if(c.r==0){c.m.position.set(-7.6+c.s,.08,-.76);c.m.rotation.y=0}else{c.m.position.set(JX-.76,.08,5.9-c.s);c.m.rotation.y=Math.PI/2}}
  [sigA,sigB].forEach((l,r)=>{const k=green==r?2:green<0&&next!=r?1:0;l.forEach((m,i)=>m.material.color.copy(m.userData.c).multiplyScalar(i==k?1:.13))});
  if(on&&(townTick.n=(townTick.n||0)+1)%8==0){seeT.redraw();say(green<0?'The camera is counting. Changing the light.':`Road ${green?'B':'A'} has the green light.`)}}

 /* ===== 3 Signora: the pen signs for each person ===== */
 const desk=place(3);let sg=0,ink=-1,stampK=0;const sig=(j,u)=>[92+u*250,404+j*96+Math.sin(u*(17+j*4))*20*(1-u*.45)+Math.cos(u*9+j*2)*9];
 const pageT=label(560,720,(g,w,h)=>{g.fillStyle='#fffdf7';g.fillRect(0,0,w,h);g.fillStyle='#4f46e5';g.fillRect(0,0,w,82);g.fillStyle='#fff';g.font='800 44px '+FONT;g.textAlign='left';g.textBaseline='alphabetic';g.fillText('Signora',36,57);g.fillStyle='#1b2433';g.font='700 34px '+FONT;g.fillText('Agreement',36,138);g.fillStyle='#d5d8e4';for(let i=0;i<7;i++)g.fillRect(36,166+i*25,i%3==2?320:480,11);
  for(let j=0;j<3;j++){const y=356+j*96;g.lineWidth=4;g.setLineDash(j<sg?[]:[12,8]);g.strokeStyle=j<sg?'#1f9a4a':'#4f46e5';g.strokeRect(36,y,w-72,82);g.setLineDash([]);g.fillStyle='#6b7280';g.font='600 22px '+FONT;g.fillText(`Signer ${j+1}`,396,y+50);const e=j<sg?1:j==sg&&ink>=0?ink:0;if(e>0){g.beginPath();for(let k=0;k<=60*e;k++){const p=sig(j,k/60);k?g.lineTo(...p):g.moveTo(...p)}g.strokeStyle='#1b2433';g.lineWidth=6;g.lineJoin='round';g.stroke()}}
  if(sg==3){g.save();g.translate(410,220);g.rotate(-.2);g.strokeStyle=g.fillStyle='#1f9a4a';g.lineWidth=8;g.strokeRect(-105,-42,210,84);g.font='800 50px '+FONT;g.textAlign='center';g.fillText('Signed',0,18);g.restore()}});
 const paper=new T.Group;paper.position.set(-.6,3.75,-1.4);paper.rotation.set(-.14,.06,0);desk.add(paper);mesh([[box(5.75,7.35,.22),'#1b2433',[0,0,-.14]],[box(1.7,.55,.4),'#ffc93c',[0,3.65,.05]],[box(5.7,.4,2),'#8a5f3c',[0,-3.75,.2]]],paper);{const f=new T.Mesh(new T.PlaneGeometry(5.4,6.94),new T.MeshBasicMaterial({map:pageT}));f.position.z=.01;paper.add(f)}
 const pen=mesh([[cyl(.2,.2,2.7,8),'#4f46e5',[0,2,0]],[cone(.2,.6,8),'#ffc93c',[0,.36,0],[Math.PI,0,0]],[cyl(.21,.21,.3,8),'#ffc93c',[0,3.4,0]],[box(.08,1.1,.12),'#ffc93c',[0,2.8,.24]]],paper);hit(paper,{s:3,tap:()=>sign()});
 const mails=[0,1,2].map(i=>{const g=new T.Group;mesh([[box(1.5,.95,.12),'#fff8ea'],[box(1.02,.09,.14),'#e23d1c',[-.35,.16,.02],[0,0,-.55]],[box(1.02,.09,.14),'#e23d1c',[.35,.16,.02],[0,0,.55]]],g);desk.add(g);return{g,k:0}});
 {const people=['#ff5a36','#2fa7b5','#ffc93c'];people.forEach((c,i)=>mesh([[cyl(.34,.46,1.15,8),c,[0,.6,0]],[ball(.36,1),['#8d5a3b','#b9794f','#c98d63'][i],[0,1.5,0]],[ball(.38,0),'#1b1512',[0,1.66,-.07]]],desk,[3.7+i*.55,0,-1.9+i*1.55]))}
 function sign(){if(ink>=0)return;if(sg==3){sg=0;pageT.redraw();say('A new document is ready to sign.');return}ink=0}
 function deskTick(t,dt,on){if(ink>=0){ink+=dt/1.35;if(ink>=1){ink=-1;mails[sg].k=1;sg++;if(sg==3)party(paper);say(sg==3?'All three signed. The document is locked.':`Signer ${sg} of 3 has signed.`)}pageT.redraw()}
  const j=Math.min(2,sg),q=ink>=0?sig(j,ink):[430,650],tx=q[0]/560*5.4-2.7,ty=3.47-q[1]/720*6.94,k=ink>=0?.5:.09;pen.position.x=lerp(pen.position.x,tx,k);pen.position.y=lerp(pen.position.y,ty,k);pen.position.z=lerp(pen.position.z,ink>=0?.12:.9+Math.sin(t*2)*.12,.14);pen.rotation.set(.75,0,-.55+(ink>=0?Math.sin(t*30)*.03:0));
  mails.forEach((m,i)=>{m.k*=.985;m.g.position.set(3.9+i*.5+Math.sin(t+i)*.1,3+i*1.05+Math.sin(t*1.6+i*2)*.16,-1.6+i*.9);m.g.rotation.set(0,-.25+m.k*12,Math.sin(t*1.3+i)*.08);m.g.scale.setScalar((i<sg?1:.45)*(1+m.k*.3))})}

 /* ===== 4 AI Workshop Hub: teams scan their QR and take a seat ===== */
 const hall=place(4);let teams=0,shown=0;const hubT=label(760,430,(g,w,h)=>{g.fillStyle='#070d1d';g.fillRect(0,0,w,h);g.strokeStyle='#0e2a45';g.lineWidth=2;for(let i=0;i<w;i+=38){g.beginPath();g.moveTo(i,0);g.lineTo(i,h);g.stroke()}for(let i=0;i<h;i+=38){g.beginPath();g.moveTo(0,i);g.lineTo(w,i);g.stroke()}g.textAlign='left';g.textBaseline='alphabetic';g.fillStyle='#22e5ff';g.font='800 58px '+FONT;g.fillText('AI Workshop',36,122);g.fillText('Hub',36,178);g.fillStyle='#d9f6ff';g.font='600 34px '+FONT;g.fillText('Teams checked in',36,244);g.fillStyle='#3cffa0';g.font='800 130px '+FONT;g.fillText(String(shown),36,376);
  const X=486,Y=140,z=15;g.fillStyle='#fff';g.fillRect(X-18,Y-18,z*15+36,z*15+36);g.fillStyle='#070d1d';for(let y=0;y<15;y++)for(let x=0;x<15;x++){const c=(x<5&&y<5)||(x>9&&y<5)||(x<5&&y>9);if(!c&&(x*7+y*11+x*y*3)%5<2)g.fillRect(X+x*z,Y+y*z,z,z)}for(const[a,b]of[[0,0],[10,0],[0,10]]){g.fillRect(X+a*z,Y+b*z,z*5,z*5);g.fillStyle='#fff';g.fillRect(X+(a+1)*z,Y+(b+1)*z,z*3,z*3);g.fillStyle='#070d1d';g.fillRect(X+(a+1.8)*z,Y+(b+1.8)*z,z*1.5,z*1.5)}});
 mesh([[box(9.4,.6,3.4),'#6b4fd8',[.8,.3,-3.6]],[box(9.6,.14,3.6),'#fff8ea',[.8,.62,-3.6]],[box(.3,6.4,.3),'#1b2433',[-3.3,3.2,-4.4]],[box(.3,6.4,.3),'#1b2433',[4.9,3.2,-4.4]],[box(7.9,4.6,.3),'#1b2433',[.8,4,-4.4]],[box(1.1,1.3,.7),'#ffc93c',[4.4,1.3,-2.8]]],hall);{const f=new T.Mesh(new T.PlaneGeometry(7.5,4.24),new T.MeshBasicMaterial({map:hubT}));f.position.set(.8,4,-4.23);hall.add(f)}
 for(let i=0;i<15;i++)mesh([[cone(.24,.5,3),['#ff5a36','#ffc93c','#2fa7b5','#fff8ea'][i%4],[-3.3+i*.585,6.25-Math.sin(i/14*Math.PI)*.75,-4.1],[Math.PI,0,0]]],hall);
 const gate=mesh([[box(.35,3.2,.6),'#22a7c4',[0,1.6,-.95]],[box(.35,3.2,.6),'#22a7c4',[0,1.6,.95]],[box(.5,.5,2.6),'#1b2433',[0,3.3,0]]],hall,[-3.3,0,.6]);const scan=new T.Mesh(box(.12,2.6,1.3),new T.MeshBasicMaterial({color:'#3cffa0',transparent:true,opacity:.25}));scan.position.set(-3.3,1.5,.6);hall.add(scan);
 const crew=[...Array(18)].map((_,i)=>{const tm=Math.floor(i/3),m=mesh([[cyl(.26,.38,.95,8),['#ff5a36','#ffc93c','#2fa7b5','#fff8ea','#3fae62','#ff8fab'][tm],[0,.5,0]],[ball(.3,1),['#8d5a3b','#b9794f','#c98d63'][i%3],[0,1.25,0]],[ball(.32,0),'#1b1512',[0,1.4,-.06]]],hall);m.visible=false;return{m,tm,j:i%3,k:-1,x:-.9+(tm%3)*2.35+(i%3)*.68,z:tm<3?-.7:1.5}});
 hit(gate,{s:4,tap:()=>team()});function team(){if(teams==6){teams=shown=0;crew.forEach(c=>{c.k=-1;c.m.visible=false});hubT.redraw();say('The hall is empty again.');return}const n=teams++;crew.forEach(c=>{if(c.tm==n)c.k=-.35*c.j})}
 function hallTick(t,dt,on){let live=false;crew.forEach(c=>{if(c.tm>=teams){return}if(c.k<1){const was=c.k;c.k=Math.min(1,c.k+dt*.55);if(c.k>0){c.m.visible=true;const k=c.k,x0=-6.6,g=.35;if(k<g){c.m.position.set(lerp(x0,-3.3,k/g),0,.6);live=true}else{const u=(k-g)/(1-g);c.m.position.set(lerp(-3.3,c.x,u),0,lerp(.6,c.z,u))}c.m.position.y=Math.abs(Math.sin(k*22))*.35;if(c.j==0&&was<g&&k>=g){shown++;hubT.redraw();if(on)say(`Team ${shown} has checked in.`);if(shown==6)party(gate)}}}else c.m.position.y=Math.max(0,Math.sin(t*3+c.x*2+c.z)-.8)*.7});scan.material.opacity=live?.7:.18+Math.sin(t*3)*.08}

 /* ===== 5 VoiceDuo: two AIs talk in turns; the visitor can interrupt ===== */
 const talk=place(5);const chat=[[0,'Vanakkam! Ready to talk?'],[1,'Always ready. Pick a topic!'],[0,'Tea or coffee?'],[1,'Tea. Then more tea.'],[0,'Can AI learn Tamil?'],[1,'Konjam konjam pesuren!']],ans=['Good question!','Let me think...','Yes, and here is why.'];let ci=0,ct=0,qa=0,ai=0,speak=0,mouth=0;
 const faceT=(c,who)=>label(420,240,(g,w,h)=>{g.fillStyle=c;g.fillRect(0,0,w,h);const a=speak==who?mouth:0,b=faceT.b?.08:1;g.fillStyle='#fff';for(const x of[.32,.68]){g.beginPath();g.ellipse(w*x,h*.4,30,36*b,0,0,7);g.fill()}g.fillStyle='#10131f';for(const x of[.32,.68]){g.beginPath();g.ellipse(w*x+(qa?0:who?-9:9),h*.42,15,19*b,0,0,7);g.fill()}g.fillStyle='#ffffff40';for(const x of[.2,.8]){g.beginPath();g.arc(w*x,h*.64,19,0,7);g.fill()}g.fillStyle='#10131f';g.beginPath();g.ellipse(w/2,h*.74,40,7+a*28,0,0,7);g.fill()});
 const fA=faceT('#e2542f',0),fB=label(300,520,(g,w,h)=>{g.fillStyle='#2f8fb5';g.fillRect(0,0,w,h);const a=speak==1?mouth:0,b=faceT.b?.08:1;g.fillStyle='#fff';for(const x of[.3,.7]){g.beginPath();g.ellipse(w*x,h*.38,32,40*b,0,0,7);g.fill()}g.fillStyle='#10131f';for(const x of[.3,.7]){g.beginPath();g.ellipse(w*x+(qa?0:-9),h*.39,16,21*b,0,0,7);g.fill()}g.beginPath();g.ellipse(w/2,h*.62,38,7+a*30,0,0,7);g.fill()});
 mesh([[box(6,1.1,3.6),'#8a5f3c',[-2.1,.55,-1]],[box(6.3,.2,3.9),'#fff8ea',[-2.1,1.15,-1]],[box(3,1.1,2.4),'#8a5f3c',[4.3,.55,-1.2]],[box(3.3,.2,2.7),'#fff8ea',[4.3,1.15,-1.2]]],talk);const lapG=laptop(talk,fA,[-2,1.25,-1.6],.22,.66),phG=new T.Group;phG.position.set(4.3,1.2,-1.3);talk.add(phG);slab(phG,0,0,-.35,2.15,3.7,fB);hit(lapG,{s:5,tap:()=>ask()});hit(phG,{s:5,tap:()=>ask()});
 let bub=['',''];const bubT=[0,1].map(k=>label(560,190,(g,w,h)=>{g.clearRect(0,0,w,h);g.fillStyle='#fff8ea';g.beginPath();g.roundRect(6,6,w-12,142,34);g.fill();g.beginPath();g.moveTo(w/2-26,140);g.lineTo(w/2+26,140);g.lineTo(w/2,186);g.fill();g.fillStyle='#1b2433';g.font='700 37px '+FONT;g.textAlign='center';g.textBaseline='middle';g.fillText(bub[k],w/2,80,w-50)}));
 const bubs=[[-2,5.35,-1.2],[3.9,6.3,-1.2]].map((p,k)=>{const m=new T.Mesh(new T.PlaneGeometry(4.6,1.56),new T.MeshBasicMaterial({map:bubT[k],transparent:true}));m.position.set(...p);m.scale.setScalar(.001);talk.add(m);return m});
 const guest=mesh([[cyl(.4,.54,1.35,8),'#ffc93c',[0,.7,0]],[ball(.43,1),'#b9794f',[0,1.75,0]],[ball(.46,0),'#1b1512',[0,1.93,.07]]],talk,[1.4,0,2.2]);const qm=label(150,150,(g,w,h)=>{g.clearRect(0,0,w,h);g.fillStyle='#ffc93c';g.beginPath();g.arc(75,75,70,0,7);g.fill();g.fillStyle='#1b2433';g.font='800 104px '+FONT;g.textAlign='center';g.textBaseline='middle';g.fillText('?',75,82)});const qM=new T.Mesh(new T.PlaneGeometry(1.2,1.2),new T.MeshBasicMaterial({map:qm,transparent:true}));qM.position.set(1.4,3.1,2.2);talk.add(qM);
 const line=(w,s)=>{speak=w;bub[w]=s;bubT[w].redraw()};function ask(){if(qa)return;qa=1;ct=0;speak=-1;say('You asked a question. They stop and listen.')}
 function talkTick(t,dt,on){ct+=dt;if(qa==1&&ct>1.3){qa=2;ct=0;line(ai%2,ans[ai%3]);ai++;say('One of them answers you.')}else if(qa==2&&ct>2.8){qa=0;ct=9;say('Back to their conversation.')}if(!qa&&ct>3){ct=0;const l=chat[ci++%chat.length];line(l[0],l[1])}
  mouth=ct<2.1&&speak>=0?Math.abs(Math.sin(t*13)*Math.sin(t*5.3)):0;faceT.b=t%3.7<.13;if(on&&(talkTick.n=(talkTick.n||0)+1)%4==0){fA.redraw();fB.redraw()}bubs.forEach((b,k)=>{const s=speak==k&&ct<2.7?1:.001;b.scale.setScalar(lerp(b.scale.x,s,.22))});lapG.rotation.z=speak==0?Math.sin(t*9)*.012:0;phG.rotation.z=speak==1?Math.sin(t*9)*.03:0;
  qM.scale.setScalar(lerp(qM.scale.x,qa==1?1:.001,.2));guest.position.y=qa==1?Math.abs(Math.sin(t*8))*.35:0}

 /* ===== 6 Elephant Alert Post ===== */
 const wild=place(6);house(wild,5.2,-3.6,-.35,'#ffc93c','#d9482f',1.05);house(wild,6.6,.4,-.7,'#fff3dc','#2fa7b5',.85);
 for(const[x,z,k]of[[-5.4,-4.2,1.5],[-3.4,-5,1.3],[-6.6,-1.6,1.4],[-1.6,-5.4,1.2],[-6.4,1.6,1]])mesh(tree,wild,[x,0,z]).scale.setScalar(k);
 let al=0,look=0,seenE=false;const tabT=label(300,220,(g,w,h)=>{const s=al>0?2:look>0?1:0;g.fillStyle=['#1f7a45','#ffc93c','#e02810'][s];g.fillRect(0,0,w,h);g.fillStyle=s==1?'#1b2433':'#fff';g.font='800 46px '+FONT;g.textAlign='center';g.textBaseline='middle';g.fillText(['All clear','Checking','Elephant!'][s],w/2,h/2,w-26)});
 const PX=1.1,PZ=-.2;const post=new T.Group;post.position.set(PX,0,PZ);wild.add(post);mesh([[cyl(.7,.85,.35,10),'#a5a19b',[0,.15,0]],[cyl(.17,.2,4.6,8),'#8a5f3c',[0,2.4,0]],[box(2.5,1.85,.24),'#1b2433',[0,3.7,.24]],[ball(.3,1),'#fff',[0,2.35,.2]],[box(.7,.5,.4),'#2f8f4e',[0,1.7,.2]]],post);{const f=new T.Mesh(new T.PlaneGeometry(2.25,1.6),new T.MeshBasicMaterial({map:tabT}));f.position.set(0,3.7,.37);post.add(f)}
 const leds=[...Array(12)].map((_,i)=>{const m=new T.Mesh(ball(.15,1),flat('#fff'));m.position.set(-1.32+i*.24,4.85,.24);post.add(m);return m}),siren=new T.PointLight('#ff2a10',0,16,1.4);siren.position.set(0,5.3,1);post.add(siren);
 const zone=new T.Mesh(new T.RingGeometry(3.25,3.42,48).rotateX(-Math.PI/2),new T.MeshBasicMaterial({color:'#ffc93c',transparent:true,opacity:.8}));zone.position.set(PX,.07,PZ);wild.add(zone);const waves=[0,1,2].map(()=>{const m=new T.Mesh(new T.TorusGeometry(1,.035,6,40),new T.MeshBasicMaterial({color:'#ff5a36',transparent:true}));m.position.set(0,4.9,.2);post.add(m);return m});
 const el={x:-4.6,z:.4,a:0,y:0,mode:'graze'},eg=new T.Group,eb=new T.Group;wild.add(eg);eg.add(eb);const G1='#8f97a6',G2='#7d8595';mesh([[ball(1.25,1),G1,[0,1.95,0],[0,0,0],[1.25,1,.92]],[ball(.82,1),G1,[1.6,2.5,0],[0,0,0],[1,1,.95]],[box(.14,1.25,1.05),G2,[1.25,2.5,.95],[0,.55,.1]],[box(.14,1.25,1.05),G2,[1.25,2.5,-.95],[0,-.55,.1]],[cone(.11,.85,6),'#fff8ea',[2.25,1.9,.36],[0,0,-2.1]],[cone(.11,.85,6),'#fff8ea',[2.25,1.9,-.36],[0,0,-2.1]],[ball(.09,1),'#15120f',[2.15,2.75,.5]],[ball(.09,1),'#15120f',[2.15,2.75,-.5]],[box(.08,.9,.08),G2,[-1.55,1.8,0],[0,0,-.3]]],eb);
 const trunk=[];{let par=eb,p=[2.2,2.35,0];for(let i=0;i<5;i++){const g=new T.Group;g.position.set(...p);mesh([[cyl(.27-i*.035,.24-i*.035,.46,7),i%2?G1:G2,[0,-.2,0]]],g);par.add(g);trunk.push(g);par=g;p=[0,-.38,0]}}
 const eleg=[[.8,.5],[.8,-.5],[-.8,.5],[-.8,-.5]].map(p=>{const l=new T.Group;l.position.set(p[0],1.2,p[1]);mesh([[cyl(.33,.36,1.2,8),G2,[0,-.6,0]],[cyl(.37,.37,.14,8),'#d9d3c7',[0,-1.13,0]]],l);eb.add(l);return l});hit(eg,{s:6,drag:el});
 function comeOn(){if(el.mode!='come'&&al<=0){el.mode='come';say('An elephant walks out of the trees.')}}
 function wildTick(t,dt,on){const held=grab?.drag==el,d=Math.hypot(el.x-PX,el.z-PZ);let go=0;el.y=lerp(el.y,held?.7:0,.15);if(!held){const tg=el.mode=='come'?[PX-1.5,PZ+1.9]:el.mode=='run'||d<3.4&&al>0?[-5.2,.6]:null;if(tg){const dx=tg[0]-el.x,dz=tg[1]-el.z,L=Math.hypot(dx,dz);if(L>.15){go=el.mode=='run'?1.8:1;const v=go*1.7*dt;el.x+=dx/L*Math.min(v,L);el.z+=dz/L*Math.min(v,L);const w=Math.atan2(-dz,dx);el.a+=Math.atan2(Math.sin(w-el.a),Math.cos(w-el.a))*.07}else if(el.mode=='run')el.mode='graze'}else if(d>6.5)el.mode='graze'}
  const was=al>0?2:look>0?1:0;if(d<3.4&&al<=0){look+=dt;if(look>.9){al=4;look=0}}else if(al<=0)look=0;if(al>0){al-=dt;if(!held&&al<3)el.mode='run';if(d<3.4)al=Math.max(al,.6)}const s=al>0?2:look>0?1:0;if(s!=was)tabT.redraw();if(on){if(s==2)wantBuzz=true;say(s==2?'Elephant! Red lights and siren on.':s==1?'Movement felt. The camera is checking.':el.mode=='come'?'An elephant walks out of the trees.':'All clear. The village is safe.')}
  eg.position.set(el.x,el.y,el.z);eb.rotation.y=el.a;eleg.forEach((l,i)=>l.rotation.z=go||held?Math.sin(t*(held?13:6*go)+(i%3?0:Math.PI))*.42:0);trunk.forEach((g,i)=>g.rotation.z=(s==2?.42:.13)+Math.sin(t*1.7-i*.6)*.12);
  leds.forEach((m,i)=>m.material.color.set(s==2?((Math.floor(t*7)+i)%2?'#ff1a08':'#3a0400'):s==1?'#ffc93c':i%3?'#14502c':'#7dff9a'));siren.intensity=s==2?(t*3.5%1<.5?150:20):0;zone.material.color.set(['#7dff9a','#ffc93c','#ff2a10'][s]);waves.forEach((m,i)=>{const k=(t*.9+i/3)%1;m.visible=s==2;m.scale.setScalar(.4+k*3);m.material.opacity=1-k})}

 /* ===== 7 Skills: blocks with real physics ===== */
 const shop=place(7);house(shop,-6,-4.6,.45,'#2fa7b5','#fff3dc',1.25);house(shop,5.9,-5,-.4,'#ffc93c','#d9482f',1.05);
 const W3=new C.World({gravity:new C.Vec3(0,-16,0)});W3.allowSleep=true;W3.defaultContactMaterial.restitution=.32;W3.defaultContactMaterial.friction=.45;
 {const f=new C.Body({mass:0,shape:new C.Plane});f.quaternion.setFromEuler(-Math.PI/2,0,0);W3.addBody(f);for(const[x,z,ry]of[[-5.2,0,Math.PI/2],[5.4,0,-Math.PI/2],[0,-3.4,0],[0,4.4,Math.PI]]){const b=new C.Body({mass:0,shape:new C.Plane});b.position.set(x,0,z);b.quaternion.setFromEuler(0,ry,0);W3.addBody(b)}}
 const PAL=[['#111317','#ffffff'],['#ffffff','#111317'],['#6b727b','#ffffff'],['#d3231a','#ffffff'],['#c9ced4','#111317'],['#2b2f36','#ffffff']];
 const blocks=skills.map((n,i)=>{const w=1.25+n.length*.2,h=1.15,d=1.15,[bg,fg]=PAL[i%6],long=new T.MeshLambertMaterial({map:label(Math.round(w*110),126,(g,W,H)=>{g.fillStyle=bg;g.fillRect(0,0,W,H);g.fillStyle=fg;g.font='800 52px '+FONT;g.textAlign='center';g.textBaseline='middle';g.fillText(n,W/2,H/2+4,W-22)}),emissive:'#ffffff',emissiveIntensity:.12}),end=new T.MeshLambertMaterial({color:bg});long.emissiveMap=long.map;
  const m=new T.Mesh(box(w,h,d),[end,end,long,long,long,long]);m.castShadow=m.receiveShadow=true;shop.add(m);const b=new C.Body({mass:1,shape:new C.Box(new C.Vec3(w/2,h/2,d/2)),sleepSpeedLimit:.25});W3.addBody(b);hit(m,{s:7,block:b});return{m,b,i}});
 const drop=()=>blocks.forEach(({b},i)=>{b.wakeUp();b.velocity.set(0,-2,0);b.angularVelocity.set(Math.random()*2-1,Math.random()-.5,Math.random()*2-1);b.position.set(-3+(i%3)*3+Math.random()*.4,7+i*1.25,-.8+(i%2)*1.5);b.quaternion.setFromEuler(0,(Math.random()-.5)*.5,0)});drop();
 const kick=b=>{const one=b;blocks.forEach(({b})=>{const d=one?b.position.distanceTo(one.position):0;if(d<2.6){b.wakeUp();b.velocity.set((Math.random()-.5)*5,one==b?10:6+Math.random()*4,(Math.random()-.5)*4);b.angularVelocity.set((Math.random()-.5)*9,(Math.random()-.5)*4,(Math.random()-.5)*9)}})};
 let seen4=false;function shopTick(dt,on,near){if(on&&!seen4){seen4=true;drop();if(calm())for(let i=0;i<400;i++)W3.step(1/60)}if(on)W3.step(1/60,Math.min(dt,.05),4);blocks.forEach(({m,b})=>{m.visible=seen4&&near;m.position.copy(b.position);m.quaternion.copy(b.quaternion)})}

 /* ===== 8 Contact: lighthouse ===== */
 const cape=place(8);const lh=new T.Group;lh.position.set(-1.6,0,-.5);cape.add(lh);{const p=[[cyl(2.3,2.7,.8,12),'#a5a19b',[0,.2,0]]];for(let i=0;i<5;i++)p.push([cyl(1.42-i*.13,1.55-i*.13,1.7,14),i%2?'#fff8ea':'#ff5a36',[0,1.4+i*1.7,0]]);p.push([cyl(1.35,1.2,.3,14),'#1b2433',[0,9.2,0]],[cone(1.15,1.2,12),'#ff5a36',[0,11.3,0]],[box(.8,1.3,.3),'#5a3a28',[0,1.15,1.5]]);mesh(p,lh)}
 const lamp=new T.Mesh(cyl(.75,.75,1.3,12),flat('#ffe9a0'));lamp.position.y=10;lh.add(lamp);
 const beamM=new T.ShaderMaterial({transparent:true,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending,uniforms:{o:{value:0}},vertexShader:'varying float v;void main(){v=uv.y;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:'uniform float o;varying float v;void main(){gl_FragColor=vec4(1.,.86,.5,o*v*v*.55);}'});
 const beam=new T.Group;beam.position.y=10;lh.add(beam);for(const s of[1,-1]){const m=new T.Mesh(new T.CylinderGeometry(.35,3.4,26,20,1,true).rotateZ(s*Math.PI/2).translate(s*13,0,0),beamM);beam.add(m)}
 house(cape,4.6,-4.4,-.35,'#fff3dc','#2fa7b5',1.15);
 mesh([[box(.18,1.5,.18),'#8a5f3c',[0,.75,0]],[box(1,.75,.7),'#ff5a36',[0,1.7,0]],[box(.08,.6,.08),'#ffc93c',[.55,2.1,0]]],cape,[3.1,0,2.4]);
 /* boats and gulls */
 const boats=[[22.5,47,'#ff5a36'],[202.5,50,'#ffc93c'],[337.5,46,'#fff8ea'],[112.5,48,'#2fa7b5']].map(([a,r,c])=>{const g=new T.Group;mesh([[box(3.4,.7,1.2),c,[0,.35,0]],[box(1,.6,1),c,[1.9,.55,0],[0,0,.5]],[cyl(.07,.07,3.6,5),'#8a5f3c',[0,2.2,0]],[new T.CylinderGeometry(.02,1.5,2.7,3,1),'#fff8ea',[0,2.5,0],[0,0,0],[1,1,.08]]],g);sc.add(g);return{g,a,r}});
 const gulls=[...Array(7)].map((_,i)=>{const g=new T.Group,w=[1,-1].map(s=>{const q=new T.Group;mesh([[box(1.1,.06,.36),'#fff',[s*.55,0,0]]],q);g.add(q);return q});sc.add(g);return{g,w,i}});

 /* ===== tuk-tuk: the scroll position drives it round the ring road ===== */
 const tuk=new T.Group,tb=new T.Group;tuk.add(tb);sc.add(tuk);
 mesh([[box(2.5,.5,1.5),'#d9261c',[-.1,.65,0]],[box(1.3,.75,1.5),'#d9261c',[-.75,1.15,0]],[box(.75,.6,1.1),'#d9261c',[1.25,.85,0],[0,0,-.25]],[box(2.35,.16,1.6),'#1b2433',[-.15,2.35,0]],[box(1.9,.12,1.4),'#d9261c',[-.15,2.46,0]],[box(.1,1.2,.1),'#1b2433',[.95,1.75,.68],[0,0,.22]],[box(.1,1.2,.1),'#1b2433',[.95,1.75,-.68],[0,0,.22]],[box(.1,1,.1),'#1b2433',[-1.28,1.85,.68]],[box(.1,1,.1),'#1b2433',[-1.28,1.85,-.68]],[box(.08,.12,1.3),'#ffc93c',[1.62,.95,0]],
  [box(.5,.62,.6),'#1d1d1b',[.15,1.42,0]],[box(.06,.5,.2),'#fff',[.41,1.45,0]],[ball(.27,1),'#b9794f',[.2,1.95,0]],[ball(.31,0),'#15120f',[.12,2.08,0]],[box(.05,.1,.42),'#15120f',[.46,1.98,0]]],tb);
 const lights=[.35,-.35].map(z=>{const m=new T.Mesh(ball(.17,1),flat('#fff2b8'));m.position.set(1.62,.8,z);tb.add(m);return m});
 const wheels=[[1.25,0],[-.85,.75],[-.85,-.75]].map(p=>{const g=new T.Group;g.position.set(p[0],.38,p[1]);mesh([[cyl(.38,.38,.24,12),'#1b2433',[0,0,0],[Math.PI/2,0,0]],[box(.44,.12,.27),'#e8e8e8']],g);tuk.add(g);return g});
 const head=new T.SpotLight('#ffe7a8',0,22,.5,.7,1.2);head.position.set(1.6,.9,0);head.target.position.set(9,0,0);tb.add(head,head.target);

 /* ===== portrait made of pixels, drawn over the scene ===== */
 const FN=innerWidth<1100?270:350,pos=[],rr=[];for(let y=0;y<FN;y++)for(let x=0;x<FN;x++){pos.push((x+.5)/FN,(y+.5)/FN,0);rr.push(Math.random(),Math.random(),Math.random(),Math.random())}
 const fu={A:{value:null},R:{value:V(0,0,1)},res:{value:new T.Vector2(1,1)},m:{value:new T.Vector2(-999,-999)},tilt:{value:new T.Vector2},k:{value:1.6},t:{value:0},dpr:{value:1},mk:{value:0},glow:{value:0},pa:{value:1}};
 const faceG=new T.BufferGeometry().setAttribute('position',new T.Float32BufferAttribute(pos,3)).setAttribute('r',new T.Float32BufferAttribute(rr,4));
 const face=new T.Points(faceG,new T.ShaderMaterial({uniforms:fu,transparent:true,depthTest:false,depthWrite:false,vertexShader:`attribute vec4 r;uniform sampler2D A;uniform vec3 R;uniform vec2 res,m,tilt;uniform float k,t,dpr,mk,glow;varying vec4 c;
 void main(){vec2 a=position.xy;vec4 q=texture2D(A,a);float g=dot(q.rgb,vec3(.3,.59,.11));vec3 P=vec3(a-.5,0.);float e=clamp(k*1.5-r.y*.5,0.,2.);P.z=(g-.35)*.05*min(e,1.);float an=r.z*6.283+t*.6;
 P+=vec3(cos(an+a.y*7.),sin(an*1.3+a.x*7.)-.5*e,sin(an+a.x*5.))*e*(.15+.7*r.w);float w=e*1.2;P.xz=mat2(cos(w),-sin(w),sin(w),cos(w))*P.xz;float y=tilt.x,x=tilt.y;P.xz=mat2(cos(y),-sin(y),sin(y),cos(y))*P.xz;P.yz=mat2(cos(x),-sin(x),sin(x),cos(x))*P.yz;
 float f=1.6/(1.6-min(P.z,1.2));vec2 s=R.xy+P.xy*f*R.z;vec2 v=s-m;float l=length(v)+.01;s+=v/l*mk*55.*pow(max(0.,1.-l/115.),1.5);gl_Position=vec4(s/res*vec2(2.,-2.)+vec2(-1.,1.),0.,1.);
 float vis=step(r.x*.9+.05,q.a)*(1.-smoothstep(.75,1.5,k));gl_PointSize=max(1.,R.z/${FN}.*dpr*f*1.6*(1.-.3*min(e,1.)));if(vis<.02)gl_Position=vec4(9.,9.,0.,1.);c=vec4(q.rgb*(1.+glow*.08),vis);}`,fragmentShader:'uniform float pa;varying vec4 c;void main(){gl_FragColor=vec4(c.rgb,c.a*pa);}'}));face.frustumCulled=false;
 const fsc=new T.Scene,fcam=new T.Camera;fsc.add(face);
 /* white glow behind the portrait, so dark hair and the suit stand out */
 const gu={c:{value:V(0,0,1)},res:fu.res,o:{value:0}},glowM=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({uniforms:gu,transparent:true,depthTest:false,depthWrite:false,vertexShader:'uniform vec3 c;uniform vec2 res;varying vec2 u;void main(){u=position.xy;vec2 s=c.xy+u*c.z;gl_Position=vec4(s/res*vec2(2.,-2.)+vec2(-1.,1.),0.,1.);}',fragmentShader:'uniform float o;varying vec2 u;void main(){float d=length(u);gl_FragColor=vec4(1.,1.,1.,o*pow(max(0.,1.-d),1.2)*.8);}',side:T.DoubleSide}));glowM.frustumCulled=false;glowM.renderOrder=-1;fsc.add(glowM);
 /* the real photo: takes over once the pixels have joined, so the finished picture is smooth and whole */
 const pu={A:fu.A,R:fu.R,res:fu.res,o:{value:0}},photoM=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({uniforms:pu,transparent:true,depthTest:false,depthWrite:false,side:T.DoubleSide,vertexShader:'uniform vec3 R;uniform vec2 res;varying vec2 u;void main(){u=position.xy*.5+.5;vec2 s=R.xy+position.xy*.5*R.z;gl_Position=vec4(s/res*vec2(2.,-2.)+vec2(-1.,1.),0.,1.);}',fragmentShader:'uniform sampler2D A;uniform float o;varying vec2 u;void main(){vec4 q=texture2D(A,u);gl_FragColor=vec4(q.rgb,q.a*o);}'}));photoM.frustumCulled=false;photoM.renderOrder=2;fsc.add(photoM);
 let faceReady=0;new T.TextureLoader().load(photo,x=>{x.flipY=false;x.colorSpace=T.NoColorSpace;x.generateMipmaps=false;x.minFilter=T.LinearFilter;fu.A.value=x;faceReady=performance.now()});

 /* ===== pointer ===== */
 const ray=new T.Raycaster,nd=new T.Vector2,plane=new T.Plane(V(0,1,0),-TOP),pt=V(0,0,0);let grab=null,W=1,H=1,act=0;
 const aim=(x,y)=>{nd.set(x/W*2-1,1-y/H*2);ray.setFromCamera(nd,cam)};
 const pick=(x,y)=>{aim(x,y);const h=ray.intersectObjects(hits.filter(o=>o.userData.h.s==act),true)[0];return h?.object.userData.h};
 function down(x,y){const h=pick(x,y);if(h){if(h.tap)h.tap();else if(h.block)kick(h.block);else grab=h;return h.tap||h.block?'tap':'drag'}return null}
 function move(x,y){fu.m.value.set(x,y);if(!grab)return;aim(x,y);if(!ray.ray.intersectPlane(plane,pt))return;(grab.drag?wild:farm).worldToLocal(pt);const o=grab.cow||grab.post||grab.drag;o.x=Math.max(-3.6,Math.min(8.2,pt.x));o.z=Math.max(-5,Math.min(5.6,pt.z))}
 const up=()=>{grab=null};
 const doIt=[null,()=>{const c=cows.reduce((a,b)=>a.x>b.x?a:b);c.x=2.2;c.z=4.9;c.y=2},()=>more(),()=>sign(),()=>team(),()=>ask(),()=>comeOn(),()=>kick()];

 /* ===== frame ===== */
 const col=(k,a,b,q,o)=>o.copy(a[k]).lerp(b[k],q),tmp=new T.Color;/* BUILD: milliseconds the portrait takes to come together. A bigger number is slower. */
 const BUILD=3000;let lastAct=0,last=0,tx=0,ty=0,mk=0,tukA=null;
 function size(w,h,small){W=w;H=h;re.setPixelRatio(Math.min(devicePixelRatio||1,small?1.6:1.75));re.setSize(w,h,false);fu.res.value.set(w,h);fu.dpr.value=re.getPixelRatio()}
 function draw(ms,f,L){const t=calm()?0:ms/1000,dt=Math.min(.06,(ms-last)/1000);last=ms;const i=Math.min(LAST-1,Math.floor(f)),x=f-i,q=sm(.1,.9,x),A=VIEW[i],B=VIEW[i+1];act=Math.round(f);
  const mid=Math.sin(q*Math.PI),a=rad(lerp(A.a,B.a,q)),e=rad(lerp(A.e,B.e,q)+mid*(i==0?9:7)),fit=lerp(A.r,B.r,q)+mid*(i==0?0:5),o=lerp(A.o,B.o,q),y=lerp(A.y,B.y,q);
  /* L: free screen area for the scene, as centre x, centre y, width, height (0 to 1) */
  const P=L(i),Q=L(i+1),l=P.map((v,j)=>lerp(v,Q[j],q)),tan=Math.tan(rad(17.5)),dist=fit/(tan*Math.min(l[3],l[2]*W/H));
  const tg=V(Math.sin(a)*o,y,Math.cos(a)*o),sway=calm()?0:Math.sin(t*.35)*.025+tx*.12;cam.position.set(tg.x+Math.sin(a+sway)*Math.cos(e)*dist,y+Math.sin(e)*dist,tg.z+Math.cos(a+sway)*Math.cos(e)*dist);cam.position.y=Math.max(2.4,cam.position.y);cam.aspect=W/H;cam.setViewOffset(W,H,(.5-l[0])*W,(.5-l[1])*H,W,H);cam.lookAt(tg);
  const D=DAY[i],E=DAY[i+1];col('top',D,E,q,skyU.top.value);col('bot',D,E,q,skyU.bot.value);sc.fog.color.copy(skyU.bot.value);sc.fog.near=dist+25;sc.fog.far=dist+260;col('sun',D,E,q,sun.color);sun.intensity=lerp(D.i,E.i,q);hemi.intensity=lerp(D.hemi,E.hemi,q);col('sea',D,E,q,seaM.color);const night=lerp(D.star,E.star,q);stars.material.opacity=night;
  sky.position.copy(cam.position);stars.position.copy(cam.position);const sa=a-.75,big=Math.max(12,fit*1.5);sun.position.set(tg.x+Math.sin(sa)*40,42,tg.z+Math.cos(sa)*40);sun.target.position.copy(tg);const s=sun.shadow.camera;s.left=s.bottom=-big;s.right=s.top=big;s.near=1;s.far=130;s.updateProjectionMatrix();
  orb.position.set(cam.position.x-Math.sin(a+.42)*400,cam.position.y+lerp(D.orb,E.orb,q),cam.position.z-Math.cos(a+.42)*400);orb.lookAt(cam.position);orb.material.color.set('#fff4d6').lerp(tmp.set('#dfe8ff'),night);
  const p=seaG.attributes.position.array;for(let j=0;j<p.length;j+=3)p[j+1]=Math.sin(seaBase[j]*.35+t*1.1)*.16+Math.cos(seaBase[j+2]*.3+t*.9)*.16-.25;seaG.attributes.position.needsUpdate=true;foam.scale.setScalar(1+Math.sin(t*.9)*.012);foam.position.y=.14;
  /* tuk-tuk leads the way and parks beside each stop */
  const ta=a+rad(lerp(i==0?-9:-11,-11,q)),da=tukA==null?0:ta-tukA;tukA=ta;tuk.position.set(Math.sin(ta)*29.8,TOP+.02,Math.cos(ta)*29.8);tuk.rotation.y=ta;wheels.forEach(w=>w.rotation.z-=da*60);tb.position.y=Math.abs(Math.sin(t*22))*Math.min(.09,Math.abs(da)*9)+Math.sin(t*30)*.008;tb.rotation.z=Math.max(-.12,Math.min(.12,da*6));head.intensity=night*60;
  wantBuzz=false;const tt=ms/1000,nr=n=>Math.abs(f-n)<1.1;if(nr(1))farmTick(t,dt,act==1);if(nr(2))townTick(tt,dt,act==2);if(nr(3))deskTick(t,dt,act==3);if(nr(4))hallTick(t,dt,act==4);if(nr(5))talkTick(tt,dt,act==5);if(nr(6))wildTick(t,dt,act==6);confTick(tt,dt);buzz(wantBuzz);if(act!=lastAct){lastAct=act;say(act==3?(sg==3?'All three signed. The document is locked.':`${sg} of 3 have signed.`):act==4?(shown?`${shown} teams are in the hall.`:'Waiting for the first team.'):act==5?'They are talking to each other.':'')}shopTick(dt,Math.abs(f-7)<.45,Math.abs(f-7)<.8);
  beam.rotation.y=t*.7;beamM.uniforms.o.value=sm(.2,1,night);winM.color.set('#30343a').lerp(tmp.set('#ffe2a0'),sm(.05,.4,night));
  boats.forEach((b,j)=>{const c=rad(b.a)+Math.sin(t*.08+j)*.07;b.g.position.set(Math.sin(c)*b.r,Math.sin(t+j)*.15,Math.cos(c)*b.r);b.g.rotation.set(Math.sin(t*.8+j)*.06,c,Math.sin(t*1.1+j)*.05)});
  gulls.forEach((g,j)=>{const c=t*.13+j*.9,r=16+j*3;g.g.position.set(Math.sin(c)*r,14+Math.sin(t*.7+j)*1.4+j*.5,Math.cos(c)*r);g.g.rotation.y=c+Math.PI/2;g.g.visible=night<.8;g.w[0].rotation.z=Math.sin(t*7+j)*.5;g.w[1].rotation.z=-Math.sin(t*7+j)*.5});
  re.clear();re.render(sc,cam);
  /* portrait: only on the first screen. It builds once, then stays whole. */
  const F=f<1?L.face(0):null;if(faceReady){const w=calm()?0:Math.max(0,1-(ms-faceReady)/BUILD),k=w<.02?0:1.6*w*w*(3-2*w);if(F){const seen=1-sm(.08,.5,f),whole=1-sm(.03,.2,k);
   gu.c.value.set(F[0],F[1]-F[2]*.04,F[2]*.72);gu.o.value=Math.max(0,1-k/1.3)*seen;fu.k.value=k;pu.o.value=whole*seen;fu.pa.value=(1-sm(.75,1,whole))*seen;face.visible=whole<1;if(k<1.5&&seen>0){fu.R.value.set(...F);fu.t.value=t;re.render(fsc,fcam)}}}
 }
 return{size,draw,down,move,up,hover:(x,y)=>!!pick(x,y),act:i=>doIt[i]?.(),sound:v=>{buzzOn=v;if(v)buzz(false)},refresh:()=>{for(const x of[seeT,pageT,hubT,tabT,mapT,...bubT])x.redraw();blocks.forEach(o=>o.m.material[2].map.redraw())}}
}
