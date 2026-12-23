
'use strict';
const el=id=>document.getElementById(id),canvas=el('map'),ctx=canvas.getContext('2d');
const surface=document.createElement('canvas'),fmtNum=n=>formats.number.format(n);
const timeLabel=t=>fieldTime(t).slice(11,19), shortDate=t=>formats.mapDate.format(t).replaceAll(' de ',' ').replaceAll('.','').toUpperCase();
let data,rows=[],cursor=0,moving=[],now=0,lo=0,hi=0,playing=false,prevFrame=0,lastDraw=0;
let bikesVisible=false;
let layout,routeCache=new Map(),hovered=[],stationPixels=[],demo=true,loadToken=0,available=null,source='';
let countCells=[];
const camera={zoom:1,dx:0,dy:0};
const streetMap=createStreetMap(ManhattanStreets);
let usedPlaces=null;
const tripSummary=createTripSummary(()=>{if(el('showRankedStations').checked)prepareMap();});
const emptyCsvNotice=el('notice').textContent;
let noticeMessage=emptyCsvNotice, readingFile=false, windowMessage='';
function renderNotice(){
  const text=typeof noticeMessage==='function'?noticeMessage():uiText(noticeMessage);
  el('notice').textContent=text;
  const button=el('noticeButton');button.title=text;
  button.textContent=uiText(readingFile?'Resumo do CSV · Lendo…':'Resumo do CSV');
}
function say(message=emptyCsvNotice,error=false,reading=false){
  noticeMessage=message;readingFile=reading;renderNotice();
  if(error && !el('noticeSheet').open)el('noticeSheet').showModal();
}
function showWindowMessage(message){
  windowMessage=message;
  el('windowMessage').textContent=uiText(message);
}
function setPlaying(value){
  if(value)bikesVisible=true;
  playing=value;prevFrame=0;el('playIcon').classList.toggle('pause',value);
  const label=uiText(value?'Pausar':'Reproduzir');el('play').setAttribute('aria-label',label);el('play').title=label;
}
function resetActive(){cursor=0;moving=[];}
function clearMapState(){
  setPlaying(false);
  now=lo;
  resetActive();
  bikesVisible=false;
  el('showUsedStations').checked=false;
  el('showRankedStations').checked=false;
}
function activeAt(t) {
  if(t===lo && el('completeTrips').checked){resetActive();return;}
  moving=moving.filter(id=>data.chunks[id>>>14].b[id%16384]>t);
  while(cursor<rows.length){
    const id=rows[cursor], c=data.chunks[id>>>14],j=id%16384;
    if(c.a[j]>t)break;
    if(c.b[j]>t)moving.push(id);
    cursor++;
  }
}
const startField=windowField('windowStart',()=>available && {min:available.start,max:available.end-1000},editStart);
const endField=windowField('windowEnd',()=>{
  if(!available)return null;
  const start=startField.instant();
  return {min:Number.isFinite(start)?Math.max(available.start,start+1000):available.start,max:available.end-1000};
},editEnd);
function showAvailablePeriod(){
  const period=available=data.availablePeriod(el('includeMixed').checked,el('completeTrips').checked);
  startField.enable(Boolean(period));
  endField.enable(Boolean(period));
  const hint=el('periodValue');
  hint.classList.toggle('periodDates',Boolean(period));
  if(!period){
    hint.textContent=uiText('Nenhuma viagem disponível em NYC com o filtro atual.');
    return null;
  }
  const day=t=>formats.date.format(t);
  const startDate=day(period.start),endDate=day(period.end);
  const endLabel=startDate===endDate?timeLabel(period.end):endDate+' '+timeLabel(period.end);
  hint.textContent=startDate+' '+timeLabel(period.start)+' – '+endLabel;
  return period;
}
function showRangeLabels(){
  if(hi<=lo){el('rangeA').textContent=el('rangeB').textContent='—';return;}
  const sameDay=fieldTime(lo).slice(0,10)===fieldTime(hi).slice(0,10);
  const endLabel=t=>(sameDay?'':formats.monthDay.format(t)+' · ')+timeLabel(t);
  el('rangeA').textContent=endLabel(lo);el('rangeB').textContent=endLabel(hi);
}
function validWindow(a,b){
  return Boolean(available && a>=available.start && b>a && b<available.end);
}
function formState(){
  const button=el('applyWindow'),a=startField.instant(),b=endField.instant();
  startField.markInvalid(Boolean(available && Number.isFinite(a) && (a<available.start || a>=available.end)));
  endField.markInvalid(Boolean(available && Number.isFinite(b) && (b<available.start || b>=available.end || b<a)));
  endField.enable(Boolean(available));
  const valid=validWindow(a,b);
  button.disabled=!valid;
  setApplyState(valid && a===lo && b===hi);
}
function enablePlayback(enabled){
  for(const id of ['play','reset','timeline'])el(id).disabled=!enabled;
}
function pendingWindow(start,at=start){
  lo=hi=start;
  now=at;
  resetActive();rows=[];usedPlaces=null;bikesVisible=false;
  setPlaying(false);enablePlayback(false);
  updateCounts('interval',categoryCounts(data,rows));
  tripSummary.refresh();
  showWindowMessage('');
  showRangeLabels();
  el('totalTime').textContent=' / —';
  if(el('showRankedStations').checked || el('showUsedStations').checked)prepareMap();
  else drawFrame();
  formState();
}
function resetWindowForm(){
  const value=available?.start??NaN;
  startField.set(value);endField.set(value);
  pendingWindow(available?.start??0);
}
function setWindow(a,b,at=a) {
  if(!validWindow(a,b))throw Error(uiText('Janela fora do período disponível.'));
  enablePlayback(true);
  lo=a;hi=b;rows=data.interval(a,b,el('includeMixed').checked,el('completeTrips').checked);resetActive();now=Math.min(b,Math.max(a,at));
  showRangeLabels();
  updateCounts('interval',categoryCounts(data,rows));
  usedPlaces=null;
  tripSummary.refresh();
  showWindowMessage(rows.length?'':'Nenhuma viagem atende aos filtros nesta janela.');
  el('totalTime').textContent=' / '+timeLabel(hi);
  setPlaying(false);
  if(el('showUsedStations').checked || el('showRankedStations').checked)prepareMap();
  else drawFrame();
  scheduleFit();
}
function setApplyState(applied){
  const button=el('applyWindow');
  button.classList.toggle('applied',applied);
  button.textContent=uiText(applied?'Janela aplicada':'Aplicar janela');
}
function syncWindowForm(){
  startField.set(lo);endField.set(hi);
  formState();
}
function showSourceName(){
  el('sourceName').textContent=el('sourceName').title=demo?uiText('Dados sintéticos'):source;
}
function install(set,title,isDemo){
  tripSummary.reset();
  lo=hi=0;
  clearMapState();
  rows=[];data=set;source=title;demo=isDemo;routeCache.clear();
  showSourceName();
  el('catalogMode').options[1].disabled=demo;el('catalogMode').value=demo?'reference':'import';el('stationSearch').value='';updateCatalog();
  renderLegend(set.incomplete>0);
  renderCountTable(set.incomplete>0);
  showAvailablePeriod();
  prepareMap();
  if(demo){
    const a=clockValue('2024-06-12 08:00');
    setWindow(a,a+3600000);syncWindowForm();
  }else resetWindowForm();
}
function prepareMap(){
  if(!data)return;
  const box=canvas.getBoundingClientRect(),w=Math.max(10,box.width),h=Math.max(10,box.height);
  const dpr=Math.min(2,window.devicePixelRatio||1);
  for(const c of [canvas,surface]){c.width=Math.round(w*dpr);c.height=Math.round(h*dpr);}
  const brush=surface.getContext('2d');brush.setTransform(dpr,0,0,dpr,0,0);ctx.setTransform(dpr,0,0,dpr,0,0);
  const {west,east,south,north}=islandBounds;
  const longitudeFactor=Math.cos(40.785*Math.PI/180);
  const top=25,bottom=w<500?53:48,side=Math.min(48,w*.09);
  const fit=Math.min((w-2*side)/((east-west)*longitudeFactor),(h-top-bottom)/(north-south));
  const latitudeScale=fit*camera.zoom,longitudeScale=latitudeScale*longitudeFactor;
  const panLimit=(extent,span)=>Math.max(0,(extent+span*.55)/2);
  const clamp=(v,m)=>camera.zoom===1?0:Math.max(-m,Math.min(m,v));
  camera.dx=clamp(camera.dx,panLimit((east-west)*longitudeScale,w));
  camera.dy=clamp(camera.dy,panLimit((north-south)*latitudeScale,h));
  const cx=w/2+camera.dx,cy=(h+top-bottom)/2+camera.dy;
  const centerLon=(west+east)/2,centerLat=(north+south)/2;
  const project=(lon,lat)=>[cx+(lon-centerLon)*longitudeScale,cy-(lat-centerLat)*latitudeScale];
  const bounds=[centerLon-cx/longitudeScale,centerLat-(h-cy)/latitudeScale,
    centerLon+(w-cx)/longitudeScale,centerLat+cy/latitudeScale];
  layout={w,h,project};
  drawStreetBase(brush,w,h,project,bounds,latitudeScale);
  drawStationHighlights(brush);
  routeCache.clear();
  drawFrame();
}
function position(path,d){
  const pts=path.pixels;if(pts.length===1)return [pts[0][0],pts[0][1],0];
  let lo=1,hi=pts.length-1;
  while(lo<hi){const mid=(lo+hi)>>>1;if(pts[mid][2]<d)lo=mid+1;else hi=mid;}
  const a=pts[lo-1],b=pts[lo],f=Math.min(1,Math.max(0,(d-a[2])/(b[2]-a[2])));
  return [a[0]+(b[0]-a[0])*f,a[1]+(b[1]-a[1])*f,lo];
}
function glowSprite(color){
  const s=document.createElement('canvas');s.width=s.height=32;const b=s.getContext('2d');
  const grad=b.createRadialGradient(16,16,0,16,16,16);
  grad.addColorStop(0,'#ffffff');grad.addColorStop(.14,color);grad.addColorStop(.38,color);
  grad.addColorStop(.65,color+'65');grad.addColorStop(1,color+'00');
  b.fillStyle=grad;b.fillRect(0,0,32,32);return s;
}
const sprites=rideGroups.map(g=>glowSprite(g.color));
const stationGlow=glowSprite('#e4ffef');

function drawStationHighlights(brush){
  const pins=el('rankPins');
  pins.replaceChildren();
  el('mapTip').hidden=true;
  if(hi<=lo)return;
  const pixel=id=>stationPixels[data.stationMap.get(id)];
  if(el('showUsedStations').checked){
    usedPlaces??=usedStationPlaces(data,rows,lo,hi);
    for(const id of usedPlaces){
      const [x,y]=pixel(id);
      brush.drawImage(stationGlow,x-6,y-6,12,12);
    }
  }
  if(!el('showRankedStations').checked)return;
  const {w,h}=layout, centers=[];
  const offsets=[[15,-15],[-15,-15],[15,15],[-15,15],[0,-29],[29,0],[0,29],[-29,0]];
  brush.save();
  brush.lineWidth=1.5;brush.strokeStyle='#fff2a6';brush.fillStyle='#fff2a6';
  tripSummary.stationRanking().forEach((station,index)=>{
    const [x,y]=pixel(station.placeId);
    if(x<0 || y<0 || x>w || y>h)return;
    const candidates=offsets.map(([dx,dy])=>[
      Math.max(12,Math.min(w-12,x+dx)),Math.max(12,Math.min(h-12,y+dy))
    ]);
    const center=candidates.find(([u,v])=>centers.every(([a,b])=>Math.hypot(a-u,b-v)>=25))||candidates[0];
    centers.push(center);
    brush.beginPath();brush.moveTo(x,y);brush.lineTo(...center);brush.stroke();
    brush.beginPath();brush.arc(x,y,2.5,0,Math.PI*2);brush.fill();
    const pin=document.createElement('button'),rank=index+1;
    const label=uiText('{rank}º · {station}',{rank,station:station.name});
    pin.type='button';pin.className='rankPin';pin.textContent=rank;
    pin.setAttribute('aria-label',label);
    pin.style.left=center[0]+'px';pin.style.top=center[1]+'px';
    pin.onpointerenter=pin.onfocus=pin.onclick=()=>showMapTip(label,...center);
    pin.onpointerleave=pin.onblur=()=>{el('mapTip').hidden=true;};
    pins.append(pin);
  });
  brush.restore();
}

const stationOptions=el('stationOptions'),layerButton=el('stationLayers');
function setStationMenu(open){
  stationOptions.hidden=!open;
  layerButton.setAttribute('aria-expanded',String(open));
}
layerButton.onclick=()=>setStationMenu(stationOptions.hidden);
document.addEventListener('pointerdown',e=>{
  if(!stationOptions.hidden && !e.target.closest('.mapLegend'))setStationMenu(false);
});
layerButton.parentElement.addEventListener('keydown',e=>{
  if(e.key==='Escape' && !stationOptions.hidden){
    e.stopPropagation();setStationMenu(false);layerButton.focus();
  }
});
el('showUsedStations').onchange=el('showRankedStations').onchange=prepareMap;
function renderLegend(hasIncomplete){
  const legend=el('categoryLegend');legend.replaceChildren();
  for(const group of visibleRideGroups(hasIncomplete)){
    const entry=document.createElement('span'),dot=document.createElement('i');
    dot.style.background=group.color;entry.append(dot,uiText(group.label));legend.append(entry);
  }
}
function renderCountTable(hasIncomplete){
  const body=el('tripGroups');body.replaceChildren();
  const groups=visibleRideGroups(hasIncomplete);
  countCells=groups.map(g=>{
    const tr=document.createElement('tr'),name=document.createElement('th'),dot=document.createElement('i');
    name.scope='row';dot.style.background=g.color;name.append(dot,uiText(g.label));
    const interval=document.createElement('td'),active=document.createElement('td');
    tr.append(name,interval,active);body.append(tr);
    return {interval,active};
  });
}
function updateCounts(column,counts){
  function write(cell,value){
    const formatted=fmtNum(value);if(cell.textContent!==formatted)cell.textContent=formatted;
  }
  countCells.forEach((cells,i)=>write(cells[column],counts[i]));
  write(el(column==='active'?'activeCount':'totalCount'),counts.reduce((a,b)=>a+b,0));
}
function drawFrame(){
  if(!layout || !data)return;
  if(bikesVisible)activeAt(now);
  const {w,h}=layout;ctx.drawImage(surface,0,0,w,h);
  hovered=[];ctx.lineCap='round';const size=w<520?12:15;
  const counts=new Array(rideGroups.length).fill(0);
  let missing=0;
  for(const id of moving) {
    const c=data.chunks[id>>>14],j=id%16384;
    counts[c.group[j]]++;
    const path=streetRidePath(c,j);
    if(!path){missing++;continue;}
    const d=path.length*(now-c.a[j])/(c.b[j]-c.a[j]), p=position(path,d),tail=position(path,Math.max(0,d-.8));
    ctx.beginPath();ctx.moveTo(tail[0],tail[1]);for(let k=tail[2];k<p[2];k++)ctx.lineTo(path.pixels[k][0],path.pixels[k][1]);ctx.lineTo(p[0],p[1]);ctx.strokeStyle=rideGroups[c.group[j]].color+'b3';ctx.lineWidth=1.5;ctx.stroke();
    ctx.drawImage(sprites[c.group[j]],p[0]-size/2,p[1]-size/2,size,size);hovered.push([p[0],p[1],id]);
  }
  const notice=el('missingRoutes');
  notice.hidden=missing===0;
  if(missing)notice.textContent=uiText('Em movimento sem rota no mapa: {n}',{n:missing});
  const f=hi>lo?(now-lo)/(hi-lo):0,tm=available?timeLabel(now):'—';
  el('timeline').value=Math.round(f*10000);el('timeline').style.setProperty('--done',(f*100)+'%');el('timeline').setAttribute('aria-valuetext',available?shortDate(now)+' '+tm:'—');
  el('clockText').textContent=el('currentTime').textContent=tm;el('mapDate').textContent=available?shortDate(now):'—';updateCounts('active',counts);
}
function frame(t){
  if(playing && !document.hidden && t-lastDraw>=32){
    if(prevFrame)now=Math.min(hi,now+Math.min(t-prevFrame,120)*parseInt(el('speed').value,10));
    prevFrame=t;lastDraw=t;drawFrame();if(now>=hi)setPlaying(false);
  }
  requestAnimationFrame(frame);
}
el('play').onclick=()=>{if(!playing && now>=hi){now=lo;resetActive();drawFrame();}setPlaying(!playing);};
el('reset').onclick=()=>{
  clearMapState();
  prepareMap();
};
el('timeline').oninput=()=>{const t=lo+(hi-lo)*Number(el('timeline').value)/10000;if(t<now)resetActive();now=t;prevFrame=0;bikesVisible=true;drawFrame();};
el('includeMixed').onchange=el('completeTrips').onchange=()=>{
  showAvailablePeriod();
  if(validWindow(lo,hi)){
    const resume=playing;setWindow(lo,hi,now);formState();
    if(resume && rows.length && now<hi)setPlaying(true);
  }else if(hi===lo && available && startField.instant()>=available.start &&
      startField.instant()<available.end){
    pendingWindow(startField.instant());
  }else resetWindowForm();
};
el('speed').onchange=()=>{prevFrame=0;};
document.addEventListener('visibilitychange',()=>{prevFrame=0;});
function editStart(){
  const start=startField.instant();
  if(Number.isFinite(start))endField.set(start);
  if(available && start>=available.start && start<available.end){
    if(hi>lo || now!==start){pendingWindow(start);return;}
  }
  editEnd();
}
function editEnd(){
  if(hi>lo)pendingWindow(lo,now);
  else formState();
}
el('windowForm').onsubmit=event=>{
  event.preventDefault();
  const a=startField.instant(),b=endField.instant();
  if(validWindow(a,b)){setWindow(a,b);formState();}
};
function expanded(on){
  el('stage').classList.toggle('enlarged',on);document.body.classList.toggle('expanded',on);
  const label=uiText(on?'Fechar visualização ampliada':'Ampliar a visualização');el('expandBtn').setAttribute('aria-pressed',String(on));el('expandBtn').setAttribute('aria-label',label);el('expandBtn').title=label;
}
el('expandBtn').onclick=()=>expanded(!el('stage').classList.contains('enlarged'));
window.addEventListener('keydown',e=>{if(e.key==='Escape')expanded(false);});
const zoomLevels=[1,1.6,2.5,4,6,9,14];
let drag=null,paintQueued=false;
function paintView(){
  if(paintQueued)return;
  paintQueued=true;requestAnimationFrame(()=>{paintQueued=false;prepareMap();});
}
function zoomTo(level,anchor){
  const z=zoomLevels[Math.max(0,Math.min(level,zoomLevels.length-1))];
  if(!layout)return;
  const k=z/camera.zoom;
  const a=anchor||[layout.w/2,(layout.h+25-(layout.w<500?53:48))/2];
  const cx=layout.w/2,cy=(layout.h+25-(layout.w<500?53:48))/2;
  camera.dx=(1-k)*(a[0]-cx)+camera.dx*k;camera.dy=(1-k)*(a[1]-cy)+camera.dy*k;
  camera.zoom=z;if(z===1){camera.dx=0;camera.dy=0;}
  el('zoomOut').disabled=z===1;el('zoomIn').disabled=z===zoomLevels.at(-1);
  el('fitMap').textContent=fmtNum(z)+'×';
  canvas.classList.toggle('pannable',z>1);el('mapTip').hidden=true;prepareMap();
}
const bumpZoom=(step,anchor)=>zoomTo(zoomLevels.indexOf(camera.zoom)+step,anchor);
el('zoomIn').onclick=()=>bumpZoom(1);el('zoomOut').onclick=()=>bumpZoom(-1);el('fitMap').onclick=()=>zoomTo(0);
canvas.ondblclick=e=>{
  const r=canvas.getBoundingClientRect();
  bumpZoom(camera.zoom===zoomLevels.at(-1)?-1:1,[e.clientX-r.left,e.clientY-r.top]);
};
canvas.onpointerdown=e=>{
  if(camera.zoom===1 || !e.isPrimary || e.button!==0)return;
  drag={id:e.pointerId,x:e.clientX,y:e.clientY};canvas.setPointerCapture(e.pointerId);
  canvas.classList.add('dragging');el('mapTip').hidden=true;
};
function releaseDrag(){drag=null;canvas.classList.remove('dragging');}
canvas.onlostpointercapture=releaseDrag;
canvas.onpointerup=canvas.onpointercancel=e=>{if(canvas.hasPointerCapture(e.pointerId))canvas.releasePointerCapture(e.pointerId);releaseDrag();};
canvas.onkeydown=e=>{
  const keys={ArrowUp:[0,48],ArrowDown:[0,-48],ArrowLeft:[48,0],ArrowRight:[-48,0]};
  if(e.key==='+' || e.key==='=')bumpZoom(1);
  else if(e.key==='-')bumpZoom(-1);
  else if(e.key==='0')zoomTo(0);
  else if(keys[e.key] && camera.zoom>1){const [dx,dy]=keys[e.key];camera.dx+=dx;camera.dy+=dy;paintView();}
  else return;
  e.preventDefault();
};
canvas.onpointermove=e=>{
  if(drag && e.pointerId===drag.id){
    camera.dx+=e.clientX-drag.x;camera.dy+=e.clientY-drag.y;drag.x=e.clientX;drag.y=e.clientY;paintView();return;
  }
  const r=canvas.getBoundingClientRect(),x=e.clientX-r.left,y=e.clientY-r.top;let label='';
  const hit=hovered.find(p=>Math.hypot(p[0]-x,p[1]-y)<7);
  if(hit){
    const id=hit[2],c=data.chunks[id>>>14],j=id%16384,dir=c.direction[j];
    const from=dir===INBOUND?data.passages[c.from[j]].external:data.stations[c.from[j]].name;
    const to=dir===OUTBOUND?data.passages[c.to[j]].external:data.stations[c.to[j]].name;
    const start=tripStart(c,j),end=tripEnd(c,j);
    label=uiText(rideGroups[c.group[j]].label)+' · '+(demo?uiText(from):from)+' → '+(demo?uiText(to):to)+' · '+timeLabel(start)+'–'+timeLabel(end);
    if(dir===INBOUND)label+=' · '+uiText('Entrada estimada às {time}',{time:timeLabel(c.a[j])});
    if(dir===OUTBOUND)label+=' · '+uiText('Saída estimada às {time}',{time:timeLabel(c.b[j])});
  }
  else {const i=stationPixels.findIndex(p=>Math.hypot(p[0]-x,p[1]-y)<6);if(i>=0)label=data.stations[i].name;}
  showMapTip(label,x,y);
};
function showMapTip(label,x,y){
  const tip=el('mapTip');tip.hidden=!label;
  if(label){
    tip.textContent=label;
    tip.style.left=Math.max(4,Math.min(layout.w-tip.offsetWidth-4,x+10))+'px';
    tip.style.top=Math.max(0,y-tip.offsetHeight-6)+'px';
  }
}
canvas.onpointerleave=()=>el('mapTip').hidden=true;
async function importFiles(files){
  if(!files.length)return;const token=++loadToken,set=new DataSet();setPlaying(false);
  try{
    for(const file of files) {
      const parser=makeImporter(set),reader=file.stream().pipeThrough(new TextDecoderStream()).getReader();
      let blocks=0;say(()=>uiText('Lendo {file}…',{file:file.name}),false,true);
      try{while(true){const {done,value}=await reader.read();if(done)break;if(token!==loadToken){await reader.cancel();return;}parser.push(value);if(++blocks%12===0){say(()=>uiText('Lendo {file} · {count} viagens',{file:file.name,count:fmtNum(set.count)}),false,true);await new Promise(r=>setTimeout(r,0));}}parser.end();}finally{reader.releaseLock();}
    }
    if(token!==loadToken)return;
    if(!Number.isFinite(set.observedMin))throw Error('Nenhuma viagem com horários válidos foi encontrada. Confira o CSV.');
    install(set,files.map(f=>f.name).join(', '),false);
    say(()=>importSummary(set));
  }catch(err){if(token===loadToken)say(err.message,true);}
}
function importSummary(set){
  const lines=[uiText('Viagens na base: {internal} internas, {inbound} entradas e {outbound} saídas.',{
    internal:fmtNum(set.count-set.inbound-set.outbound),inbound:fmtNum(set.inbound),outbound:fmtNum(set.outbound)
  })];
  for(const [count,key] of [
    [set.outside,'Com as duas estações fora da cidade: {count}.'],
    [set.unverified,'Sem estação ou coordenadas verificáveis: {count}.'],
    [set.skipped,'Com horários inválidos: {count}.'],
    [set.incomplete,'Exibidas em cinza por categoria incompleta: {count}.']
  ]){
    if(count)lines.push(uiText(key,{count:fmtNum(count)}));
  }
  return lines.join(' ');
}
function catalogRows(){
  if(el('catalogMode').value==='reference')return islandReference.stations;
  return Array.from(data.eligible.values(),([key,name,lat,lon])=>[key,'',name||key,lat,lon])
    .sort((a,b)=>a[2].localeCompare(b[2]));
}
let stationPages=[],stationPage=0;
function showStationPage(index){
  stationPage=Math.max(0,Math.min(index,stationPages.length-1));
  const range=stationPages[stationPage]||[];
  el('stationRows').replaceChildren(...range);
  el('prevStations').disabled=!stationPage;
  el('nextStations').disabled=stationPage+1>=stationPages.length;
  el('catalogStatus').textContent=stationPages.length?uiText('Página {page} de {total}',{page:stationPage+1,total:stationPages.length}):uiText('Nenhuma estação encontrada.');
}
function updateCatalog(keepPage=false){
  const entries=catalogRows();el('catalogCount').textContent='('+fmtNum(entries.length)+')';
  if(!el('catalog').open)return;
  const query=el('stationSearch').value.trim().toLowerCase(),frag=document.createDocumentFragment();
  const found=entries.filter(([id,uuid,name])=>[id,uuid,name].some(s=>s.toLowerCase().includes(query)));
  for(const [key,,name,lat,lon] of found){
    const tr=document.createElement('tr');
    for(const val of [key,name,lat.toFixed(5),lon.toFixed(5)]){
      const td=document.createElement('td');td.textContent=val;tr.append(td);
    }
    frag.append(tr);
  }
  const body=el('stationRows'),table=body.closest('table');
  body.replaceChildren(frag);
  const height=table.parentElement.clientHeight-table.tHead.getBoundingClientRect().height-2;
  stationPages=[];let used=0,page=[];
  for(const row of body.rows){
    const rowHeight=row.getBoundingClientRect().height;
    if(page.length && used+rowHeight>height){stationPages.push(page);page=[];used=0;}
    page.push(row);used+=rowHeight;
  }
  if(page.length)stationPages.push(page);
  showStationPage(keepPage===true?stationPage:0);
}
function downloadStations(){
  const reference=el('catalogMode').value==='reference';
  const headings=['station_code','station_id_gbfs','station_name','latitude','longitude',...(reference?['snapshot_utc']:[])];
  const lines=[headings,...catalogRows().map(row=>reference?[...row,islandReference.timestamp]:row)];
  const escape=value=>'"'+String(value).replaceAll('"','""')+'"';
  const csv=lines.map(r=>r.map(escape).join(',')).join('\r\n');
  const url=URL.createObjectURL(new Blob(['\uFEFF',csv],{type:'text/csv;charset=utf-8'}));
  const link=document.createElement('a');link.href=url;link.download=uiText(reference?'estacoes-nyc-2026-12-23.csv':'estacoes-nyc-da-base.csv');link.click();setTimeout(()=>URL.revokeObjectURL(url),3000);
}
el('catalogMode').onchange=()=>updateCatalog();
el('prevStations').onclick=()=>showStationPage(stationPage-1);
el('nextStations').onclick=()=>showStationPage(stationPage+1);
el('openCatalog').onclick=()=>{el('catalog').showModal();updateCatalog();};
new ResizeObserver(()=>{if(el('catalog').open)updateCatalog(true);}).observe(document.querySelector('.tableScroll'));
const helpPages=[...document.querySelectorAll('.helpPage')];let helpPage=0;
function showHelp(index){
  helpPage=index;helpPages.forEach((p,i)=>p.hidden=i!==index);
  el('helpStatus').textContent=uiText('{page} de {total}',{page:index+1,total:helpPages.length});
  el('prevHelp').disabled=index===0;el('nextHelp').disabled=index===helpPages.length-1;
}
el('openHelp').onclick=()=>{showHelp(0);el('help').showModal();};
el('prevHelp').onclick=()=>showHelp(helpPage-1);
el('nextHelp').onclick=()=>showHelp(helpPage+1);
el('noticeButton').onclick=tripSummary.open;
for(const btn of document.querySelectorAll('.closeSheet'))btn.onclick=()=>btn.closest('dialog').close();

// Prefer showing both panels. When space runs out, move their original controls into a dialog.
const workspace=document.querySelector('.workspace');
const stacked=matchMedia('(max-width:740px) and (orientation:portrait),(max-width:540px)');
let pendingFit=false,openedPanel=null;
function fitWorkspace(){
  if(el('compactPanel').open || !workspace.clientHeight)return;
  const time=el('timeSlot'),trips=el('tripsSlot');
  time.hidden=trips.hidden=false;workspace.classList.remove('noSidebar');
  const aside=trips.parentElement;
  const gap=parseFloat(getComputedStyle(aside).rowGap)||0;
  const visualControls=document.querySelector('.transport').offsetHeight+el('categoryLegend').offsetHeight;
  const budget=workspace.clientHeight-(stacked.matches?visualControls+175+6:0);
  time.hidden=time.offsetHeight+trips.offsetHeight+gap>budget;
  trips.hidden=trips.offsetHeight>budget;
  workspace.classList.toggle('noSidebar',time.hidden && trips.hidden);
  el('openTime').hidden=!time.hidden;el('openTrips').hidden=!trips.hidden;
}
function scheduleFit(){
  if(pendingFit)return;
  pendingFit=true;requestAnimationFrame(()=>{pendingFit=false;fitWorkspace();});
}
function openPanel(name){
  openedPanel=name;el('compactBody').append(el(name+'Panel'));
  el('compactPanel').setAttribute('aria-label',el(name+'Panel').querySelector('h2').textContent);
  el('compactPanel').showModal();
}
el('openTime').onclick=()=>openPanel('time');el('openTrips').onclick=()=>openPanel('trips');
el('compactPanel').onclose=()=>{
  if(openedPanel)el(openedPanel+'Slot').append(el(openedPanel+'Panel'));
  openedPanel=null;fitWorkspace();
};
const fitObserver=new ResizeObserver(scheduleFit);
for(const item of [workspace,document.querySelector('header'),document.querySelector('.panelNav'),
    document.querySelector('.transport'),el('categoryLegend'),el('windowMessage')])fitObserver.observe(item);
window.addEventListener('resize',scheduleFit);
el('stationSearch').oninput=updateCatalog;el('downloadStations').onclick=downloadStations;
el('import').onclick=()=>el('files').click();el('files').onchange=()=>{const f=[...el('files').files];el('files').value='';importFiles(f);};
el('demoBtn').onclick=()=>{el('help').close();++loadToken;install(demoData(),'Dados sintéticos',true);say();};
function changeLanguage(lang){
  if(lang===language)return;
  const dates=[startField.getDay(),endField.getDay()];
  localizeInterface(lang);
  if(Number.isFinite(dates[0]))startField.setDay(dates[0]);
  if(Number.isFinite(dates[1]))endField.setDay(dates[1]);
  try{
    const url=new URL(location.href);url.searchParams.set('lang',lang);
    history.replaceState(history.state,'',url);
  }catch{} // Sandboxed embedded views can still switch language.
  showSourceName();renderNotice();showWindowMessage(windowMessage);
  formState();
  setPlaying(playing);expanded(el('stage').classList.contains('enlarged'));
  showAvailablePeriod();showRangeLabels();
  renderLegend(data.incomplete>0);renderCountTable(data.incomplete>0);
  updateCounts('interval',categoryCounts(data,rows));
  el('fitMap').textContent=fmtNum(camera.zoom)+'×';
  tripSummary.refresh();updateCatalog(true);showHelp(helpPage);
  if(openedPanel)el('compactPanel').setAttribute('aria-label',el(openedPanel+'Panel').querySelector('h2').textContent);
  prepareMap();scheduleFit();
}
for(const button of document.querySelectorAll('[data-language]')){
  button.onclick=()=>changeLanguage(button.dataset.language);
}
localizeInterface(initialLang);
renderNotice();
new ResizeObserver(()=>prepareMap()).observe(el('stage'));
install(demoData(),'Dados sintéticos',true);requestAnimationFrame(frame);
function useWindow(args){
  if(!args.inicio && !args.fim)return;
  const a=clockValue(args.inicio),b=clockValue(args.fim);
  setWindow(a,b);syncWindowForm();
}
const query=new URLSearchParams(location.search);
if(query.has('inicio') || query.has('fim')){
  try { useWindow({inicio:query.get('inicio'),fim:query.get('fim')}); }
  catch(err){say(err.message,true);}
}
// The selected CSV belongs to this view. Only the host-selected file URI may be read.
if(window.parent!==window){
  let callId=0,hostOrigin,initialized=false,lastFile='',lastWindow='';
  const pending=new Map();
  const send=msg=>window.parent.postMessage({jsonrpc:'2.0',...msg},hostOrigin||'*');
  function rpc(method,params){
    const id=++callId;
    return new Promise((resolve,reject)=>{
      const timer=setTimeout(()=>{pending.delete(id);reject(Error('O ChatGPT não respondeu ao pedido.'));},15000);
      pending.set(id,{resolve,reject,timer});send({id,method,params});
    });
  }
  async function receive(args){
    if(!args)return;
    const sig=args.inicio+' '+args.fim;
    const file=args.file;
    if(file?.resourceUri && file.resourceUri!==lastFile){
      lastFile=file.resourceUri;lastWindow='';
      try{
        const result=await rpc('resources/read',{uri:file.resourceUri,_meta:{'openai/resource':{representation:'text'}}});
        const item=result.contents?.[0];let content;
        if(typeof item?.text==='string')content=item.text;
        else if(typeof item?.blob==='string')content=Uint8Array.from(atob(item.blob),c=>c.charCodeAt(0));
        else throw Error();
        await importFiles([new File([content],file.name||'viagens.csv',{type:'text/csv'})]);
      }catch{say('Abra o arquivo pelo botão Importar CSV para carregar as viagens.',true);}
    }
    if(args.inicio && args.fim && lastWindow!==sig){useWindow(args);lastWindow=sig;}
  }
  window.addEventListener('message',e=>{
    if(e.source!==window.parent || (hostOrigin && e.origin!==hostOrigin))return;
    const msg=e.data;if(msg?.jsonrpc!=='2.0')return;
    const record=pending.get(msg.id);
    if(record){if(e.origin!=='null')hostOrigin=e.origin;clearTimeout(record.timer);pending.delete(msg.id);if(msg.error)record.reject(Error(msg.error.message));else record.resolve(msg.result);return;}
    if(msg.method==='ui/notifications/tool-input' || msg.method==='ui/notifications/tool-result'){
      const payload=msg.params?.arguments||msg.params?.structuredContent;
      receive(payload).catch(err=>say(err.message,true));
    }
  });
  rpc('ui/initialize',{appInfo:{name:'Citi Bike em NYC',version:'1.10.4'},appCapabilities:{},protocolVersion:'2026-01-26'}).then(()=>{
    initialized=true;send({method:'ui/notifications/initialized',params:{}});
    const resize=()=>{if(initialized)send({method:'ui/notifications/size-changed',params:{height:Math.ceil(document.body.getBoundingClientRect().height)}});};
    new ResizeObserver(resize).observe(document.body);resize();
  }).catch(()=>{});
}
if(navigator.modelContext?.registerTool){
  navigator.modelContext.registerTool({name:'aplicar_janela',description:'Aplica uma janela de tempo à base já aberta no simulador Citi Bike.',
    inputSchema:{type:'object',properties:{inicio:{type:'string'},fim:{type:'string'}},required:['inicio','fim']},
    async execute(args){try{useWindow(args);return JSON.stringify({viagens:rows.length,inicio:fieldTime(lo),fim:fieldTime(hi),base:source});}catch(err){return err.message;}}});
}

