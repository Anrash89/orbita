'use strict';
const $=id=>document.getElementById(id);
const icons={
heart:'<path d="M5.5 4a1.5 1.5 0 0 1 1.5-1.5h10A1.5 1.5 0 0 1 18.5 4v17L12 16.7 5.5 21Z"/>',
help:'<circle cx="12" cy="12" r="9.3"/><path d="M9.3 9a2.8 2.8 0 1 1 4.2 2.4c-1 .65-1.5.9-1.5 2.2M12 17h.01"/>',
reduce:'<path d="M3 9h6V3m12 6h-6V3M3 15h6v6m12-6h-6v6"/>',
search:'<circle cx="10.6" cy="10.6" r="7.5"/><path d="m16 16 5 5"/>',
filter:'<path d="M3 7h3m5 0h10M3 17h10m5 0h3"/><circle cx="8.5" cy="7" r="2.5"/><circle cx="15.5" cy="17" r="2.5"/>',
close:'<path d="m6 6 12 12M6 18 18 6"/>',
dice:'<path d="m12 2.1 9.1 5v9.8L12 22l-9.1-5.1V7.1Zm0 10 9.1-5M12 12 3 7m9 5v10"/><path d="M12 6.9h.01M7.4 14h.01m8.6-.6h.01m2.1 1.6h.01" stroke-width="2.3"/>',
globe:'<circle cx="12" cy="12" r="9.5"/><ellipse cx="12" cy="12" rx="4.3" ry="9.5"/><path d="M2.5 12h19"/>',
grid:'<path d="M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z"/>',
plus:'<path d="M5 12h14M12 5v14"/>',minus:'<path d="M5 12h14"/>',
copy:'<rect x="8" y="8" width="13" height="13" rx="3"/><path d="M15 5V4a2 2 0 0 0-2-2H5a3 3 0 0 0-3 3v8a2 2 0 0 0 2 2h1"/>',
expand:'<path d="M4 10V4h6m4 0h6v6m0 4v6h-6m-4 0H4v-6"/>',
prev:'<path d="m14 6-6 6 6 6"/>',next:'<path d="m10 6 6 6-6 6"/>',check:'<path d="m4 13 5 5L20 6"/>'
};
const svg=n=>'<svg aria-hidden="true" viewBox="0 0 24 24">'+icons[n]+'</svg>';
document.querySelectorAll('[data-i]').forEach(n=>n.insertAdjacentHTML('afterbegin',svg(n.dataset.i)));
const cats=['Фото','Реклама','Инфографика','Разное'], gids=[1511796556,521172056,812651838,1537689368];
const num=n=>n.toLocaleString('ru-RU'), mod=(n,m)=>(n%m+m)%m, clamp=(n,a,b)=>Math.max(a,Math.min(n,b));
const norm=s=>s.toLowerCase().replaceAll('ё','е').replace(/[^a-zа-я0-9]+/gi,' ').trim();
const art=n=>ORBITA_COVERS[n];
let data=[],matches=[],deck=[],favOnly=false,cat=-1,topic='',draft=-1,view='sphere',favorite=new Set(),current,modalList=[],gridCount=0;
try{favorite=new Set(JSON.parse(localStorage.getItem('orbita-favorites')||'[]'))}catch{}
const canvas=$('sphere'),ctx=canvas.getContext('2d',{alpha:true}),detail=$('detail');
let width,height,cy,r,aspect,cols,step,angle,depth,scale=1,gridScale=1,ratio,points=[],hover,center,raf=0,vx=0,vy=0,lastTime=0;
let touches=new Map(),gesture=null,pinch;
const mobile=()=>window.innerWidth<=710;
function toggle(id,on){$(id).classList.toggle('active',on);$(id).setAttribute('aria-pressed',String(on))}
function heart(btn,item){
 const f=favorite.has(item.id);btn.classList.toggle('saved',f);btn.setAttribute('aria-pressed',String(f));btn.title=f?'Убрать из избранного':'В избранное';btn.setAttribute('aria-label',btn.title);
}
function star(item){
 if(favorite.has(item.id))favorite.delete(item.id);else favorite.add(item.id);
 try{localStorage.setItem('orbita-favorites',JSON.stringify([...favorite]))}catch{}
 if(favOnly)refresh(false);else{counts();const btn=$('fav-'+item.id);if(btn)heart(btn,item);schedule()}
 if(detail.open)heart($('like'),item)
}
function counts(){
 $('mobileCount').textContent=$('total').textContent=num(favOnly?data.length:matches.length);
 $('fcount').hidden=!favorite.size;
 $('fcount').textContent=num(favOnly?matches.length:favorite.size)
}
function search(c,t){
 const words=norm($('query').value).split(' ').filter(Boolean);
 return data.filter(o=>(!favOnly||favorite.has(o.id))&&(c<0||o.c===c)&&(!t||o.g===t)&&words.every(w=>o.search.includes(w)))
}
function filtered(){return cat!==-1||topic||$('query').value.trim()}
function refresh(reset=true){
 matches=search(cat,topic);
 if(reset){$('tip').hidden=true;view=(filtered()||favOnly)?'grid':'sphere';angle=depth=vx=vy=0;scale=gridScale=1}
 toggle('all',!favOnly);toggle('faves',favOnly);counts();
 $('clear').hidden=!$('query').value;$('searchBox').querySelector('kbd').hidden=!!$('query').value;
 $('filter').querySelector('b').hidden=cat<0&&!topic;
 const empty=!matches.length;
 $('nothing').hidden=!empty;$('random').disabled=empty;
 if(empty){
 const fav=favOnly&&!favorite.size;
 $('nothing').querySelector('h2').textContent=fav?'Здесь будет избранное':'Ничего не найдено';
 $('nothing').querySelector('p').textContent=fav?'Нажми на закладку в карточке, чтобы сохранить промт.':'Попробуй другой запрос или сбрось фильтры.'
 }
 if(matches.length<2)view='grid';
 $('view3').disabled=matches.length<2;
 updateView()
}
function updateView(){
 const flat=view==='grid',empty=!matches.length;
 toggle('view2',flat);toggle('view3',!flat);
 document.body.classList.toggle('flat',flat);
 $('results').hidden=!flat||empty;canvas.hidden=flat||empty;
 $('zoom').querySelectorAll('button').forEach(b=>b.disabled=empty);
 unhover();vx=vy=0;
 if(flat){
 $('summary').textContent=(topic||cats[cat]||(favOnly?'Избранное':$('query').value.trim()?'Результаты поиска':'Все промты'))+' · '+num(matches.length);
 $('remove').hidden=!filtered();
 $('grid').replaceChildren();gridCount=0;$('results').scrollTop=0;addCards()
 }else{$('grid').replaceChildren();gridCount=0;buildDeck();schedule()}
 zoom(flat?gridScale:scale);
}
function addCards(){
 const end=Math.min(matches.length,gridCount+48),frag=document.createDocumentFragment();
 for(;gridCount<end;gridCount++){
 const o=matches[gridCount],card=document.createElement('article');
 card.className='tile';card.innerHTML='<button class="item"><img alt="" loading="lazy"><strong></strong><small></small></button><button class="circle">'+svg('heart')+'</button>';
 const preview=card.querySelector('img');preview.dataset.art=o.a;preview.src=art(o.a);preview.addEventListener('load',sharpenGrid);card.querySelector('strong').textContent=o.t;
 card.querySelector('small').textContent=o.g===o.t?o.u:o.g+' · '+o.u;
 card.firstChild.onclick=()=>openItem(o);
 const fav=card.lastChild;fav.id='fav-'+o.id;heart(fav,o);fav.onclick=()=>star(o);
 frag.append(card)
 }
 $('grid').append(frag);sharpenGrid();
 if(gridCount<matches.length&&$('results').scrollHeight<=$('results').clientHeight+200)requestAnimationFrame(()=>{if(view==='grid'&&gridCount<matches.length&&!$('results').hidden)addCards()})
}
$('results').onscroll=()=>{const el=$('results');if(el.scrollHeight-el.scrollTop-el.clientHeight<700&&gridCount<matches.length)addCards();sharpenGrid()};
function resetAll(){mobileSearch(false);cat=-1;topic='';$('query').value='';favOnly=false;refresh()}
$('query').oninput=()=>refresh();
$('clear').onclick=e=>{e.preventDefault();$('query').value='';refresh();$('query').focus()};
$('brand').onclick=$('backAll').onclick=resetAll;
$('all').onclick=()=>{favOnly=false;refresh()};
$('faves').onclick=()=>{favOnly=!favOnly;refresh()};
$('remove').onclick=()=>{cat=-1;topic='';$('query').value='';refresh()};
$('view2').onclick=()=>{if(view!=='grid'){view='grid';updateView()}};
$('view3').onclick=()=>{if(view!=='sphere'){view='sphere';angle=depth=0;updateView()}};
$('help').onclick=()=>$('keys').showModal();
$('filter').onclick=()=>{draft=cat;drawFilters(topic);$('filters').showModal()};
function drawFilters(t){
 $('categories').replaceChildren();
 ['Все категории',...cats].forEach((name,k)=>{
 const c=k-1,b=document.createElement('button');b.textContent=name;const n=document.createElement('span');n.textContent=num(search(c,'').length);b.append(n);
 b.classList.toggle('active',draft===c);b.setAttribute('aria-pressed',String(draft===c));b.onclick=()=>{draft=c;drawFilters('')};$('categories').append(b)
 });
 const groups=new Set(data.filter(o=>draft===-1||o.c===draft).map(o=>o.g));
 $('topic').replaceChildren(new Option('Все разделы',''),...[...groups].map(g=>new Option(g,g)));
 $('topic').value=t;filterCount()
}
function filterCount(){const n=search(draft,$('topic').value).length;$('apply').textContent='Показать · '+num(n)}
$('topic').onchange=filterCount;
$('apply').onclick=()=>{cat=draft;topic=$('topic').value;$('filters').close();refresh()};
$('reset').onclick=()=>{draft=-1;drawFilters('')};
document.querySelectorAll('[data-close]').forEach(b=>b.onclick=()=>b.closest('dialog').close());
document.querySelectorAll('dialog').forEach(d=>d.addEventListener('click',e=>{if(e.target===d){const b=d.getBoundingClientRect();if(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom)d.close()}}));
function shuffled(items){
 let n=377;const a=items.slice();
 for(let i=a.length-1;i>0;i--){n=n*16807%2147483647;let j=n%(i+1);[a[i],a[j]]=[a[j],a[i]]}
 return a
}
// Decode artwork on demand and cap the sphere's in-memory cache.
const previews=new Map();
function getThumb(id){
 let image=previews.get(id);
 if(image)previews.delete(id);
 else{
  image=new Image();
  image.decoding='async';
  image.onload=schedule;
  image.src=art(id)
 }
 previews.set(id,image);
 if(previews.size>280)previews.delete(previews.keys().next().value);
 return image
}
function buildDeck(){
 deck=shuffled(matches);
 if(matches.length!==data.length)return;
 const intro=[[667, 36, 1310, 273, 889, 1315, 56, 94, 1027], [412, 259, 47, 254, 384, 218, 1307, 25, 250], [1244, 1219, 251, 80, 706, 146, 879, 67, 1185], [256, 1305, 64, 1328, 73, 1302, 1014, 622, 228], [877, 88, 1323, 1304, 42, 145, 71, 1314, 786], [237, 93, 669, 104, 1306, 15, 1303, 258, 808], [690, 190, 1317, 12, 1311, 887, 252, 137, 1322], [9, 246, 1331, 232, 1225, 1330, 725, 87, 195], [982, 401, 1324, 92, 0, 1313, 376, 257, 360], [1049, 470, 837, 1308, 1187, 216, 923, 126, 1319], [891, 375, 247, 69, 383, 1183, 1309, 159, 253], [497, 1321, 590, 1046, 260, 444, 13, 875, 1325], [788, 751, 445, 1327, 1226, 127, 804, 78, 1276], [141, 555, 743, 248, 142, 850, 1162, 219, 999], [379, 41, 180, 266, 1316, 291, 649, 16, 1326]];
 const used=new Set();
 intro.forEach((row,y)=>row.forEach((a,x)=>{
 let slot=mod((y-4)*cols+x-4,deck.length),from=deck.findIndex((o,i)=>o.a===a&&!used.has(i));
 if(from<0)return;
 [deck[from],deck[slot]]=[deck[slot],deck[from]];used.add(slot)
 }))
}
function resize(){
 width=innerWidth;height=innerHeight;ratio=Math.min(devicePixelRatio||1,2);
 canvas.width=Math.round(width*ratio);canvas.height=Math.round(height*ratio);
 const prev=cols;cols=mobile()?15:21;step=mobile()?.247:.178;
 const top=mobile()&&document.body.classList.contains('searching')?$('searchBox').getBoundingClientRect().bottom:document.querySelector('header').getBoundingClientRect().bottom;
 const bottom=document.querySelector('footer').getBoundingClientRect().top;
 cy=(top+bottom)/2;aspect=mobile()?1.02:1.08;
 r=Math.min((bottom-top)*.503,width*(mobile()?.49:.45)/aspect);
 if(prev!==cols&&matches.length)buildDeck();
 $('hint').style.top=(cy+r+(bottom-cy-r)/2-18)+'px';
 $('hint').hidden=cy+r+76>bottom||!mobile()||scale>1.05;
 if(view==='grid')zoom(gridScale);
 schedule()
}
function zoom(value){
 const flat=view==='grid',min=flat?.7:.6,max=flat?2:3;
 value=clamp(value,min,max);
 if(flat){gridScale=value;sharpenGrid();$('grid').style.setProperty('--card',Math.min((mobile()?Math.max(116,(width-66)/2):230)*value,width-32)+'px')}
 else{scale=value;if(value>1.05)$('hint').hidden=true;unhover();schedule()}
 document.body.classList.toggle('magnified',!flat&&value>1.04);
 $("percent").textContent=Math.round(value*100)+'%';
 const position=100+100*(value-1)/(value>=1?max-1:1-min);
 $('range').value=Math.round(position);
 $('range').setAttribute('aria-valuetext',$('percent').textContent);
 $('range').disabled=!matches.length;
 $('ticks').style.setProperty('--pos',position/2+'%');
 $('less').disabled=!matches.length||value<=min;$('more').disabled=!matches.length||value>=max
}
$('less').onclick=()=>zoom((view==='grid'?gridScale:scale)-.2);
$('more').onclick=()=>zoom((view==='grid'?gridScale:scale)+.2);
$('percent').onclick=()=>zoom(1);
function schedule(){if(!raf)raf=requestAnimationFrame(draw)}
function draw(time){
 raf=0;if(canvas.hidden||!deck.length)return;
 const dt=clamp((time-lastTime)/16.67,.1,2.1);lastTime=time;
 if(!touches.size&&(Math.abs(vx)+Math.abs(vy)>.0005)){
 angle+=vx*dt;depth+=vy*dt;const friction=Math.pow(.922,dt);vx*=friction;vy*=friction;schedule()
 }
 ctx.setTransform(ratio,0,0,ratio,0,0);ctx.clearRect(0,0,width,height);
 const small=deck.length<12;
 const n=small?7:Math.min(cols,Math.max(8,Math.floor(Math.sqrt(deck.length*2.7))));
 const da=2*Math.PI/n,dy=small?.49:Math.PI*1.19/n,R=r*scale;
 const tilt=small?0:.19,cs=Math.cos(tilt),sn=Math.sin(tilt);
 const d=5.8,dist=Math.sqrt(d*d-1),offset=Math.floor(-depth/dy);
 let out=[];let near=Infinity;center=null;
 for(let row=offset-10;row<=offset+10;row++){
 const lat=row*dy+depth-tilt;
 if(Math.abs(lat)>1.53)continue;
 const sl=Math.sin(lat),cl=Math.cos(lat);
 for(let col=0;col<n;col++){
 const lon=angle+(col+(mod(row,2)?.27:0))*da,co=Math.cos(lon),si=Math.sin(lon);
 const x=si*cl,y=sl*cs+co*cl*sn,z=co*cl*cs-sl*sn;
 if(z<.195)continue;
 const k=dist/(d-z),X=width/2+R*aspect*k*x,Y=cy+R*k*y;
 const w=(small?.78:da*.895)*cl,h=dy*.857;
 // Project both tangent vectors at each card center through the perspective camera.
 const ax=(co-x*si*cs/(d-z))*k*R*aspect*w,ay=(-si*sn-y*si*cs/(d-z))*k*R*w;
 const dz=-co*sl*cs-cl*sn;
 const bx=(-si*sl+x*dz/(d-z))*k*R*aspect*h,by=(cl*cs-co*sl*sn+y*dz/(d-z))*k*R*h;
 if(X<-(Math.abs(ax)+Math.abs(bx))||X>width+Math.abs(ax)+Math.abs(bx)||Y< -Math.abs(by)-Math.abs(ay)||Y>height+Math.abs(by)+Math.abs(ay))continue;
 const obj=deck[mod(row*(small?3:n)+(col>n/2?col-n:col),deck.length)];
 const dist2=x*x+y*y;
 if(dist2<near){center=obj;near=dist2}
 out.push({X,Y,ax,ay,bx,by,z,obj,uid:row+'_'+col})
 }}
 out.sort((a,b)=>a.z-b.z);
 if(deck.length<385){
 const seen=new Set();
 out=out.reverse().filter(p=>{if(seen.has(p.obj.id))return false;seen.add(p.obj.id);return true}).reverse()
 }
 points=out;
 for(const p of out){
 const {X,Y,ax,ay,bx,by,z,obj}=p,over=p.uid===hover?.uid;
 const f=over?1.09:1;
 ctx.save();ctx.translate(X,Y);ctx.transform(ax*f/180,ay*f/180,bx*f/105,by*f/105,0,0);
 ctx.globalAlpha=over?1:clamp((z-.17)*1.48,0,1)*(.58+.48*z);
 const standard=getThumb(obj.a);const close=scale>=1.55&&z>.78&&!detail.open&&!touches.size&&Math.abs(vx)+Math.abs(vy)<.003&&standard.naturalWidth&&Math.hypot(ax,ay)*ratio>standard.naturalWidth*1.15;const im=close?(tileHD(obj.a)||standard):standard;
 ctx.beginPath();ctx.roundRect(-90,-52.5,180,105,11);ctx.clip();
 if(im?.naturalWidth){
  const k=Math.min(im.naturalWidth/180,im.naturalHeight/105);
  ctx.drawImage(im,(im.naturalWidth-180*k)/2,(im.naturalHeight-105*k)/2,180*k,105*k,-90,-52.5,180,105)
 }
 else{ctx.fillStyle='#25272f';ctx.fillRect(-90,-52.5,180,105)}
 if(over||favorite.has(obj.id)){ctx.strokeStyle='#fff';ctx.lineWidth=over?6:4;ctx.stroke()}
 ctx.restore()
 }
}
function hit(x,y){
 for(let i=points.length-1;i>=0;i--){
 const p=points[i],dx=x-p.X,dy=y-p.Y,det=p.ax*p.by-p.bx*p.ay;
 if(Math.abs((dx*p.by-dy*p.bx)/det)<.5&&Math.abs((dy*p.ax-dx*p.ay)/det)<.5)return p
 }
}
function unhover(){hover=null;$('tip').hidden=true;canvas.style.cursor='';schedule()}
canvas.onwheel=e=>{e.preventDefault();zoom(scale*Math.exp(-clamp(e.deltaY*(e.deltaMode?15:1),-150,150)*.0018))};
const distance=map=>{const [a,b]=[...map.values()];return Math.hypot(a.x-b.x,a.y-b.y)};
canvas.onpointerdown=e=>{
 if(e.button!==0)return;
 $('hint').hidden=true;canvas.setPointerCapture(e.pointerId);unhover();canvas.style.cursor='grabbing';vx=vy=0;
 touches.set(e.pointerId,{x:e.clientX,y:e.clientY});
 if(touches.size===1)gesture={x:e.clientX,y:e.clientY,t:e.timeStamp,moved:false};
 else{gesture.moved=true;pinch=scale/Math.max(1,distance(touches))}
};
canvas.onpointermove=e=>{
 const x=e.clientX,y=e.clientY;
 if(!touches.has(e.pointerId)){
 if(touches.size||e.pointerType!=='mouse'||Math.abs(vx)+Math.abs(vy)>.0005)return;
 const p=hit(x,y);
 if(!p){if(hover)unhover();return}
 hover=p;canvas.style.cursor='pointer';const tip=$('tip');tip.textContent=p.obj.t;tip.hidden=false;
 tip.style.left=clamp(x-tip.offsetWidth/2,8,width-tip.offsetWidth-8)+'px';tip.style.top=Math.max(8,y-tip.offsetHeight-18)+'px';schedule();return
 }
 const old=touches.get(e.pointerId);touches.set(e.pointerId,{x,y});
 if(touches.size>1){zoom(distance(touches)*pinch);return}
 if(!gesture.moved&&Math.hypot(x-gesture.x,y-gesture.y)<5)return;
 gesture.moved=true;const dx=(x-old.x)/r/scale,dy=(y-old.y)/r/scale;
 const dt=clamp((e.timeStamp-gesture.t)/16.67,.5,4);
 angle+=dx;depth+=dy;vx=clamp(dx/dt,-.08,.08);vy=clamp(dy/dt,-.08,.08);gesture.t=e.timeStamp;schedule()
};
function endTouch(e){
 if(!touches.delete(e.pointerId))return;
 if(!touches.size){
 if(!gesture.moved&&e.type==='pointerup'){let h=hit(e.clientX,e.clientY);if(h)openItem(h.obj)}
 if(e.timeStamp-gesture.t>80||e.type==='pointercancel')vx=vy=0;
 gesture=null;unhover()
 }}
canvas.onpointerup=canvas.onpointercancel=canvas.onlostpointercapture=endTouch;
canvas.onpointerleave=()=>{if(!touches.size)unhover()};
/* Each selection downloads just its image from a packed collection. */
let hdRequest, hdURL;
const hdCache = new Map(), hdTiles=new Map(), hdPending=new Set();
const hdVersion = 'orbita-20261219-hi1';
function clearCoverRequest() {
 if(hdRequest){hdRequest.abort();hdRequest=null}
 if(hdURL){URL.revokeObjectURL(hdURL);hdURL=null}
}
function hdBlob(id,signal) {
 if(hdCache.has(id)){
  const cached=hdCache.get(id);
  hdCache.delete(id);hdCache.set(id,cached);
  return Promise.resolve(cached);
 }
 const entry=typeof ORBITA_HD==='undefined'?null:ORBITA_HD[id];
 if(!entry||location.protocol==='file:')return Promise.reject();
 const [part,start,n]=entry;
 return fetch('media/hd-'+String(part).padStart(3,'0')+'.bin?v='+hdVersion,{
  headers:{Range:'bytes='+start+'-'+(start+n-1)},signal
 }).then(async response=>{
  if(!response.ok)throw new Error('Image fetch failed');
  const bytes=await response.arrayBuffer();
  const data=response.status===206?bytes:bytes.slice(start,start+n);
  if(data.byteLength!==n || new DataView(data).getUint32(0)!==0x52494646)throw new Error('Invalid image');
  const img=new Blob([data],{type:'image/webp'});
  hdCache.set(id,img);
  if(hdCache.size>30)hdCache.delete(hdCache.keys().next().value);
  return img;
 });
}
function displayCover(o) {
 clearCoverRequest();
 const cover=$('cover');
 cover.alt='Пример · '+o.t;
 cover.src=art(o.a);
 const ctl=new AbortController();
 hdRequest=ctl;
 hdBlob(o.a,ctl.signal).then(blob=>{
  if(hdRequest!==ctl||!detail.open||current!==o)return;
  hdURL=URL.createObjectURL(blob);
  cover.src=hdURL;
 }).catch(()=>{/* Original cover remains available if HD cannot load. */});
}
function tileHD(id) {
 const found=hdTiles.get(id);
 if(found)return found.complete&&found.naturalWidth?found:null;
 if(hdPending.size>=4||hdPending.has(id)||typeof ORBITA_HD==='undefined'||!ORBITA_HD[id]||location.protocol==='file:')return null;
 hdPending.add(id);
 const im=new Image();
 const repaint=()=>{hdPending.delete(id);schedule();sharpenGrid()};
 hdBlob(id).then(blob=>{
  const url=URL.createObjectURL(blob);
  im.decoding='async';
  im.onload=()=>{URL.revokeObjectURL(url);hdTiles.set(id,im);if(hdTiles.size>20)hdTiles.delete(hdTiles.keys().next().value);repaint()};
  im.onerror=()=>{URL.revokeObjectURL(url);hdTiles.set(id,im);hdPending.delete(id)};
  im.src=url;
 }).catch(()=>{hdTiles.set(id,im);hdPending.delete(id)});
 return null;
}
let gridRestore;
function sharpenGrid(){
 clearTimeout(gridRestore);
 if(view!=='grid'||gridScale<1.17||detail.open||location.protocol==='file:')return;
 gridRestore=setTimeout(()=>{
  const rect=$('results').getBoundingClientRect();
  const pixelScale=Math.min(devicePixelRatio||1,2);
  for(const image of $('grid').querySelectorAll('img[data-art]')){
   if(image.dataset.hd||!image.naturalWidth)continue;
   const box=image.getBoundingClientRect();
   if(box.bottom<=rect.top||box.top>=rect.bottom||box.width*pixelScale<image.naturalWidth*1.15)continue;
   const id=Number(image.dataset.art);
   if(image.dataset.hdLoading)continue;
   if(hdPending.size>=4)break;
   // Load only visible items, at most four requests at a time.
   if(hdPending.has(id))continue;
   hdPending.add(id);
   image.dataset.hdLoading='1';
   hdBlob(id).then(blob=>{
    if(!image.isConnected)return;
    const url=URL.createObjectURL(blob);
    image.addEventListener('load',()=>URL.revokeObjectURL(url),{once:true});
    image.addEventListener('error',()=>{URL.revokeObjectURL(url);image.src=art(id)},{once:true});
    image.dataset.hd='1';image.src=url;
   }).catch(()=>{image.dataset.hd='fallback'}).finally(()=>{
    hdPending.delete(id);delete image.dataset.hdLoading;sharpenGrid();
   });
  }
 },140);
}

let feedback;
function openItem(o,keep=false){
 if(!o)return;
 unhover();vx=vy=0;
 if(!keep)modalList=(view==='grid'?matches:deck).slice();
 current=o;
 displayCover(o);$('kind').textContent=cats[o.c]+' / '+o.g;
 $('title').textContent=o.t;$('use').textContent=o.u;
 $('promptText').textContent=o.p;
 $('copy').innerHTML=svg('copy')+'Скопировать промт';clearTimeout(feedback);
 $('index').textContent=num(modalList.indexOf(o)+1)+' / '+num(modalList.length);
 $('prev').disabled=$('next').disabled=modalList.length<2;
 $('source').href='https://docs.google.com/spreadsheets/d/18zJTeFwfx1_klVIvPVjE7y3fkofJYJ8iO4chYcbj6_U/edit#gid='+gids[o.c]+'&range=A'+o.row+':C'+o.row;
 $('source').textContent='Открыть в таблице · строка '+o.row;
 heart($('like'),o);
 if(!detail.open)detail.showModal();
 $('detailBody').scrollTop=$('info').scrollTop=0;setPhotoZoom(1)
}
function navigate(dir){openItem(modalList[mod(modalList.indexOf(current)+dir,modalList.length)],true)}
$('prev').onclick=()=>navigate(-1);$('next').onclick=()=>navigate(1);
$('like').onclick=()=>star(current);
$('random').onclick=()=>{if(matches.length)openItem(matches[Math.floor(Math.random()*matches.length)])};
$('copy').onclick=async()=>{
 const item=current,button=$('copy'),text=item.p;
 let done=false;
 try{await navigator.clipboard.writeText(text);done=true}catch{
  const fallback=document.createElement('textarea');
  fallback.readOnly=true;
  fallback.tabIndex=-1;
  fallback.style.cssText='position:fixed;inset:0 auto auto 0;width:1px;height:1px;opacity:0;pointer-events:none';
  fallback.value=text;
  detail.append(fallback);
  try{fallback.select();done=document.execCommand('copy')}catch{}
  fallback.remove();
  if(item===current&&detail.open)button.focus({preventScroll:true});
 }
 if(item!==current||!detail.open)return;
 button.innerHTML=done?svg('check')+'Скопировано':'Не удалось скопировать';
 clearTimeout(feedback);feedback=setTimeout(()=>button.innerHTML=svg('copy')+'Скопировать промт',1800)
};
let imgScale=1,ix=0,iy=0;
function setPhotoZoom(s,x=0,y=0){
 imgScale=clamp(s,1,4);
 const maxX=$('visual').clientWidth*(imgScale-1)/2,maxY=$('visual').clientHeight*(imgScale-1)/2;
 ix=clamp(x,-maxX,maxX);iy=clamp(y,-maxY,maxY);
 $('cover').style.transform='translate('+ix+'px,'+iy+'px) scale('+imgScale+')'
}
function enlarge(on){
 detail.classList.toggle('large',on);$('expand').innerHTML=svg(on?'close':'expand');
 $('expand').setAttribute('aria-label',on?'Вернуться к тексту':'Увеличить изображение');setPhotoZoom(1)
}
$('expand').onclick=()=>enlarge(!detail.classList.contains('large'));
detail.onclose=()=>{clearCoverRequest();enlarge(false)};
detail.oncancel=e=>{if(detail.classList.contains('large')){e.preventDefault();enlarge(false)}};
const finger=new Map();let start,photoPinch;
$('visual').onpointerdown=e=>{
 if(e.target.closest('button,.pager'))return;
 $('visual').setPointerCapture(e.pointerId);finger.set(e.pointerId,{x:e.clientX,y:e.clientY});
 if(finger.size===1)start={x:e.clientX,y:e.clientY,scaled:false};
 if(finger.size===2){start.scaled=true;if(!detail.classList.contains('large'))enlarge(true);photoPinch=imgScale/Math.max(1,distance(finger))}
};
$('visual').onpointermove=e=>{
 const p=finger.get(e.pointerId);if(!p)return;
 finger.set(e.pointerId,{x:e.clientX,y:e.clientY});
 if(finger.size===2)setPhotoZoom(photoPinch*distance(finger),ix,iy);
 else if(imgScale>1)setPhotoZoom(imgScale,ix+e.clientX-p.x,iy+e.clientY-p.y)
};
$('visual').onpointerup=$('visual').onpointercancel=e=>{
 if(!finger.delete(e.pointerId)||finger.size||start.scaled||e.type==='pointercancel')return;
 const dx=e.clientX-start.x,dy=e.clientY-start.y;
 if(Math.abs(dx)>40&&Math.abs(dx)>Math.abs(dy)&&imgScale===1)navigate(dx<0?1:-1);
 else if(Math.hypot(dx,dy)<6)enlarge(!detail.classList.contains('large'))
};
$('visual').onwheel=e=>{if(detail.classList.contains('large')){e.preventDefault();setPhotoZoom(imgScale*Math.exp(-e.deltaY*.002),ix,iy)}};
window.onkeydown=e=>{
 if(e.target.matches('input,textarea,select')){if(e.key==='Escape'&&e.target===$('query')){$('query').blur();$('query').value='';mobileSearch(false);refresh()}return}
 if(e.ctrlKey||e.altKey||e.metaKey)return;
 if(detail.open){if(e.key==='ArrowRight')navigate(1);if(e.key==='ArrowLeft')navigate(-1);return}
 if(document.querySelector('dialog[open]'))return;
 if(e.key==='/'){e.preventDefault();mobileSearch(true);$('query').focus()}
 if(e.code==='KeyR')$('random').click();
 if(e.key==='?')$('help').click();
 if(canvas.hidden)return;
 if(e.key.startsWith('Arrow')){e.preventDefault();unhover();vx=vy=0;
 const columns=deck.length<12?7:Math.min(cols,Math.max(8,Math.floor(Math.sqrt(deck.length*2.7))));
 const inc=deck.length<12?.49:Math.PI*1.19/columns;
 if(e.key==='ArrowRight')angle-=Math.PI*2/columns;
 if(e.key==='ArrowLeft')angle+=Math.PI*2/columns;
 if(e.key==='ArrowDown')depth-=inc;
 if(e.key==='ArrowUp')depth+=inc;schedule()}
 if(e.key==='Enter'&&center&&!e.target.closest('button'))openItem(center);
 if(e.key==='+'||e.key==='=')zoom(scale+.2);
 if(e.key==='-')zoom(scale-.2);
 if(e.key==='0')zoom(1)
};
async function init(){
 const rows=ORBITA_PROMPTS;
 data=rows.map(([c,row,g,t,u,p,a])=>({id:c+'-'+row,c,row,g,t,u,p,a,search:norm([cats[c],g,t,u,p].join(' '))}));
 const valid=new Set(data.map(o=>o.id));favorite=new Set([...favorite].filter(id=>valid.has(id)));
 window.addEventListener('resize',resize);resize();refresh();resize();
 $('loading').hidden=true;schedule();

}
init().catch(err=>{console.error(err);$('loading').textContent='Не удалось загрузить библиотеку. Обнови страницу.'});
$("hint").onclick=$("help").onclick;
function mobileSearch(on){
 document.body.classList.toggle('searching',on);
 $('searchToggle').setAttribute('aria-expanded',String(on));
 $('searchToggle').innerHTML=svg(on?'close':'search');
 $('searchToggle').setAttribute('aria-label',on?'Закрыть поиск':'Найти промт');
 if(on)$('query').focus();
 if(width)resize()
}
$('searchToggle').onclick=()=>mobileSearch(!document.body.classList.contains('searching'));
$('range').oninput=e=>{
 const x=(+e.target.value-100)/100;
 zoom(1+x*(view==='grid'?(x<0?.3:1):(x<0?.4:2)))
};
$('range').ondblclick=()=>zoom(1);
for(let i=0;i<41;i++)$('ticks').append(document.createElement('span'));
const fullButton=$('fullscreen');
function showFullState(active){
 fullButton.innerHTML=svg(active?'reduce':'expand');
 fullButton.title=active?'Выйти из полноэкранного режима':'На весь экран';
 fullButton.setAttribute('aria-label',fullButton.title);
 fullButton.setAttribute('aria-pressed',String(active))
}
function toggleFocus(){
 const active=document.body.classList.toggle('focusmode');
 showFullState(active);resize()
}
fullButton.onclick=async()=>{
 if(document.body.classList.contains('focusmode'))return toggleFocus();
 try{
 if(document.fullscreenElement)await document.exitFullscreen();
 else if(document.fullscreenEnabled)await document.documentElement.requestFullscreen();
 else toggleFocus()
 }catch{toggleFocus()}
};
document.addEventListener('fullscreenchange',()=>showFullState(!!document.fullscreenElement));
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!document.querySelector('dialog[open]')&&document.body.classList.contains('focusmode'))toggleFocus()});
