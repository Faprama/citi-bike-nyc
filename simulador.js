
;
// Calendar values are coordinates on the CSV's local clock, independent of the browser's time zone.
const pad = value => String(value).padStart(2, '0');
function clockValue(value) {
  const text = String(value || '').trim();
  let m = /^(\d{4})-(\d\d?)-(\d\d?)[ T](\d\d?):(\d\d)(?::(\d\d)(?:\.(\d+))?)?$/.exec(text);
  if (!m) {
    const us = /^(\d\d?)\/(\d\d?)\/(\d{4}) (\d\d?):(\d\d)(?::(\d\d)(?:\.(\d+))?)?$/.exec(text);
    if (us) m = [text,us[3],us[1],us[2],us[4],us[5],us[6],us[7]];
  }
  if (!m) return NaN;
  const [y,mo,d,h,min,s] = [m[1],m[2],m[3],m[4],m[5],m[6]||0].map(Number);
  const t = Date.UTC(y,mo-1,d,h,min,s,Number((m[7]||'').slice(0,3).padEnd(3,'0')));
  return mo>=1 && mo<=12 && d>=1 && new Date(t).getUTCDate()===d && h<24 && min<60 && s<60 ? t : NaN;
}
function fieldTime(t) { return new Date(t).toISOString().slice(0,19); }
function hash(text) {
  let h = 2166136261;
  for (const c of String(text)) h = Math.imul(h ^ c.charCodeAt(0),16777619);
  return h >>> 0;
}
const INTERNAL=0,INBOUND=1,OUTBOUND=2;
function categoryCounts(data,ids){
  const counts=new Array(rideGroups.length).fill(0);
  for(const id of ids)counts[data.chunks[id>>>14].group[id%16384]]++;
  return counts;
}
// Index shore edges by latitude. Mixed trips use the first shore crossing from the island station.
function indexCrossings(rings){
  const bands=new Map(),band=y=>Math.floor(y*200);
  for(const ring of rings)for(let i=1;i<ring.length;i++){
    const [x,y]=ring[i-1],[xx,yy]=ring[i];
    const edge={x,y,dx:xx-x,dy:yy-y,west:Math.min(x,xx),east:Math.max(x,xx)};
    for(let j=band(Math.min(y,yy));j<=band(Math.max(y,yy));j++){
      if(!bands.has(j))bands.set(j,[]);
      bands.get(j).push(edge);
    }
  }
  const keys=[...bands.keys()],first=Math.min(...keys),last=Math.max(...keys);
  return function crossing(lat,lon,outerLat,outerLon){
    const dx=outerLon-lon,dy=outerLat-lat,west=Math.min(lon,outerLon),east=Math.max(lon,outerLon);
    const low=Math.max(first,band(Math.min(lat,outerLat))),high=Math.min(last,band(Math.max(lat,outerLat)));
    let fraction=Infinity;
    for(let j=low;j<=high;j++)for(const e of bands.get(j)||[]){
      if(e.east<west || e.west>east)continue;
      const det=dx*e.dy-dy*e.dx;
      if(det===0)continue;
      const x=e.x-lon,y=e.y-lat,t=(x*e.dy-y*e.dx)/det,u=(x*dy-y*dx)/det;
      if(t>=-1e-10 && t<=1+1e-10 && u>=-1e-10 && u<=1+1e-10)fraction=Math.min(fraction,Math.max(0,Math.min(1,t)));
    }
    return Number.isFinite(fraction)?{lat:lat+fraction*dy,lon:lon+fraction*dx,fraction}:null;
  };
}
const shoreCrossing=indexCrossings(islandReference.rings);
class DataSet {
  constructor() {
    this.stationLocations=new StationLocations();
    this.stations=[]; this.stationMap=new Map(); this.chunks=[]; this.count=0; this.skipped=0;
    this.min=Infinity; this.max=-Infinity;this.internalMin=Infinity;this.internalMax=-Infinity;
    this.tripMin=Infinity;this.tripMax=-Infinity;
    this.outside=0; this.unverified=0; this.incomplete=0; this.observedMin=Infinity;this.observedMax=-Infinity;
    this.eligible=new Map();this.passages=[];this.passageMap=new Map();this.inbound=0;this.outbound=0;
  }
  station(key,name,lat,lon,placeId=this.stationLocations.locate([key,name,lat,lon])) {
    let id = this.stationMap.get(placeId);
    if (id===undefined) {
      id=this.stations.length; this.stationMap.set(placeId,id);
      this.stations.push({key,name:name||key,lat,lon});
    } else {
      const s=this.stations[id];
      if (!Number.isFinite(s.lat) && Number.isFinite(lat)) { s.lat=lat; s.lon=lon; }
      if (name && s.name===key) s.name=name;
    }
    return id;
  }
  internal(a,b,from,to,types){
    const distance=stationDisplacement(from[2],from[3],to[2],to[3]);
    const origin=this.stationLocations.locate(from),destination=this.stationLocations.locate(to);
    this.add(a,b,this.station(...from,origin),this.station(...to,destination),types,distance,origin,destination);
    if(from[0]===to[0] && origin!==destination){
      const j=(this.count-1)%16384,chunk=this.chunks.at(-1);
      chunk.sameDock??=new Uint8Array(16384);
      chunk.sameDock[j]=1;
    }
  }
  mixed(a,b,inside,outside,types,direction){
    const [key,name,lat,lon]=inside,[outerKey,outerName,outerLat,outerLon]=outside;
    const pair=[lat,lon,outerLat,outerLon,outerKey].join('|');
    let pass=this.passageMap.get(pair);
    if(pass===undefined){
      const point=shoreCrossing(lat,lon,outerLat,outerLon);
      if(!point){this.unverified++;return;}
      pass=this.passages.length;this.passageMap.set(pair,pass);
      this.passages.push({...point,external:outerName||outerKey});
    }
    const distance=stationDisplacement(lat,lon,outerLat,outerLon);
    const innerPlace=this.stationLocations.locate(inside),outerPlace=this.stationLocations.locate(outside);
    const station=this.station(key,name,lat,lon,innerPlace);
    const duration=Math.max(1,Math.round((b-a)*this.passages[pass].fraction));
    if(direction===INBOUND){
      this.inbound++;this.add(b-duration,b,pass,station,types,distance,outerPlace,innerPlace,direction,a);
    }else{
      this.outbound++;this.add(a,a+duration,station,pass,types,distance,innerPlace,outerPlace,direction,b);
    }
  }
  // a/b always bound the visible island segment. For a mixed trip, the exterior endpoint
  // indexes passages, and exteriorTime retains its original departure or return time.
  add(a,b,from,to,types,distance,originPlace,destinationPlace,direction=INTERNAL,exteriorTime=0) {
    const j=this.count%16384;
    if (j===0) this.chunks.push({
      a:new Float64Array(16384), b:new Float64Array(16384), from:new Uint32Array(16384), to:new Uint32Array(16384),
      originPlace:new Uint32Array(16384), destinationPlace:new Uint32Array(16384),
      group:new Uint8Array(16384), direction:new Uint8Array(16384),
      rider:new Uint8Array(16384), bike:new Uint8Array(16384), rectangularKm:new Float64Array(16384), zero:new Uint8Array(16384)
    });
    const c=this.chunks[this.chunks.length-1];
    c.a[j]=a; c.b[j]=b; c.from[j]=from; c.to[j]=to; c.group[j]=types.group; c.direction[j]=direction;
    c.originPlace[j]=originPlace; c.destinationPlace[j]=destinationPlace;
    c.rider[j]=types.rider; c.bike[j]=types.bike; c.rectangularKm[j]=distance.rectangularKm; c.zero[j]=distance.zero;
    this.count++;
    if(direction!==INTERNAL){
      if(!c.exteriorTime)c.exteriorTime=new Float64Array(16384);
      c.exteriorTime[j]=exteriorTime;
    }
    if(types.group===4)this.incomplete++;
    this.min=Math.min(this.min,a); this.max=Math.max(this.max,b);
    this.tripMin=Math.min(this.tripMin,tripStart(c,j));this.tripMax=Math.max(this.tripMax,tripEnd(c,j));
    if(direction===INTERNAL){
      this.internalMin=Math.min(this.internalMin,a);this.internalMax=Math.max(this.internalMax,b);
    }
  }
  availablePeriod(includeMixed,completeTrips){
    let first=this.internalMin,last=this.internalMax;
    if(includeMixed){
      first=completeTrips?this.tripMin:this.min;
      last=completeTrips?this.tripMax:this.max;
    }
    if(!Number.isFinite(first))return null;
    // The date-time fields accept whole seconds. Round outward to include the complete trip.
    return {start:Math.floor(first/1000)*1000,end:Math.ceil(last/1000)*1000};
  }
  interval(lo,hi,includeMixed=true,completeTrips=false) {
    const rows=[];
    let used=0;
    for (const c of this.chunks) {
      const n=Math.min(16384,this.count-used);
      for (let j=0;j<n;j++) {
        if(!includeMixed && c.direction[j]!==INTERNAL)continue;
        if(c.a[j]>=hi || c.b[j]<=lo)continue;
        if(completeTrips && (tripStart(c,j)<lo || tripEnd(c,j)>hi))continue;
        rows.push(used+j);
      }
      used+=n;
    }
    const starts=id=>this.chunks[id>>>14].a[id%16384];
    rows.sort((p,q)=>starts(p)-starts(q));
    return rows;
  }
}
function csvReader(visit) {
  let row=[],cell='',quoted=false,quotePending=false,afterCR=false,sep,head='',hasData=false;
  function field() { row.push(cell);cell=''; }
  function endRow() { field(); if(row.some(s=>s.trim()))visit(row);row=[]; }
  function read(text) {
    for(const ch of text) {
      if(afterCR) {afterCR=false;if(ch==='\n')continue;}
      if(quoted && quotePending) {
        if(ch==='"') {cell+='"';quotePending=false;continue;}
        quoted=false;quotePending=false;
      }
      if(quoted) {if(ch==='"') quotePending=true;else cell+=ch;continue;}
      if(ch==='"' && !cell) {quoted=true;continue;}
      if(ch===sep) {field();continue;}
      if(ch==='\r' || ch==='\n') {endRow();afterCR=ch==='\r';continue;}
      cell+=ch;
    }
  }
  return {
    push(chunk) {
      if(!sep) {
        head+=chunk;
        const nl=head.search(/[\r\n]/);
        if(nl<0)return;
        const line=head.slice(0,nl);
        sep=[',',';','\t'].sort((a,b)=>line.split(b).length-line.split(a).length)[0];
        chunk=head.replace(/^\uFEFF/,'');head='';
      }
      hasData=true; read(chunk);
    },
    end() {
      if(!hasData && head)this.push('\n');
      if(quoted && !quotePending)throw Error('Há um campo entre aspas que ficou aberto no CSV.');
      if(cell || row.length)endRow();
    }
  };
}
function makeImporter(data) {
  let idx;
  return csvReader(row=>{
    if(!idx) {
      const h=row.map(s=>s.toLowerCase().trim().replace(/[\s_\-]+/g,''));
      const at=(...keys)=>keys.map(k=>h.indexOf(k)).find(i=>i>=0)??-1;
      idx={user:at('membercasual','usertype'),bike:at('rideabletype'),a:at('startedat','starttime'),b:at('endedat','stoptime','endtime'),
        from:at('startstationid'),fromName:at('startstationname'),to:at('endstationid'),toName:at('endstationname'),
        sy:at('startlat','startstationlatitude'),sx:at('startlng','startlon','startstationlongitude'),
        ey:at('endlat','endstationlatitude'),ex:at('endlng','endlon','endstationlongitude')};
      if(idx.a<0 || idx.b<0)throw Error('O CSV precisa dos horários de retirada e devolução.');
      return;
    }
    const a=clockValue(row[idx.a]), b=clockValue(row[idx.b]);
    if(!Number.isFinite(a) || !(b>a)) {data.skipped++;return;}
    data.observedMin=Math.min(data.observedMin,a);data.observedMax=Math.max(data.observedMax,b);
    function endpoint(id,n,y,x) {
      const name=(row[n]||'').trim(), key=(row[id]||'').trim()||name;
      const latText=(row[y]||'').trim(),lonText=(row[x]||'').trim();
      const lat=Number(latText.replace(',','.')),lon=Number(lonText.replace(',','.'));
      if(!key||!latText||!lonText||!Number.isFinite(lat)||!Number.isFinite(lon)||
         Math.abs(lat)>90||Math.abs(lon)>180||(lat===0&&lon===0))return null;
      const value=[key,name,lat,lon];
      if(!onManhattanIsland(lat,lon))return {inside:false,value};
      if(!data.eligible.has(key))data.eligible.set(key,value);
      return {inside:true,value};
    }
    const from=endpoint(idx.from,idx.fromName,idx.sy,idx.sx),to=endpoint(idx.to,idx.toName,idx.ey,idx.ex);
    if(!from||!to){data.unverified++;return;}
    if(!from.inside && !to.inside){data.outside++;return;}
    const types=classifyRide(row[idx.user],row[idx.bike]);
    if(from.inside && to.inside)data.internal(a,b,from.value,to.value,types);
    else if(to.inside)data.mixed(a,b,to.value,from.value,types,INBOUND);
    else data.mixed(a,b,from.value,to.value,types,OUTBOUND);
  });
}
function demoData() {
  const d=new DataSet();let seed=7712;
  const rand=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
  for(let i=0;i<58;i++){
    const pos=Math.floor((i+rand())*islandReference.stations.length/58);
    const [key,,name,lat,lon]=islandReference.stations[pos];
    d.station(key,name,lat,lon);
  }
  const base=clockValue('2024-06-12 08:00');
  for(let i=0;i<420;i++){
    const a=base+Math.floor(rand()*7200-1800)*1000;
    const from=Math.floor(rand()*58),to=(from+1+Math.floor(rand()*30))%58;
    const b=a+(180+Math.floor(rand()*1040))*1000;
    const types=classifyRide(i%4<2?'casual':'member',i%2?'electric_bike':'classic_bike');
    if(i%6===0 || i%6===1){
      const s=d.stations[i%6===0?to:from];
      const outside=i%3===0?['demo-east','Estação externa A (exemplo)',40.721,-74.045]:
        ['demo-north','Estação externa B (exemplo)',40.745,-74.032];
      d.mixed(a,b,[s.key,s.name,s.lat,s.lon],outside,types,i%6===0?INBOUND:OUTBOUND);
    }else{
      const origin=d.stations[from],destination=d.stations[to];
      d.internal(a,b,[origin.key,origin.name,origin.lat,origin.lon],
        [destination.key,destination.name,destination.lat,destination.lon],types);
    }
  }
  return d;
}
function tripStart(chunk, index) {
  return chunk.direction[index] === INBOUND ? chunk.exteriorTime[index] : chunk.a[index];
}

function tripEnd(chunk, index) {
  return chunk.direction[index] === OUTBOUND ? chunk.exteriorTime[index] : chunk.b[index];
}

function totalTripDuration(chunk, index) {
  return tripEnd(chunk,index) - tripStart(chunk,index);
}

const summaryMinute = 60000;

function countByDurationLimit(dataset, rows) {
  const counts = [rows.length, 0, 0];
  for (const id of rows) {
    const duration = totalTripDuration(dataset.chunks[id >>> 14], id % 16384);
    if (duration <= 120 * summaryMinute) {
      counts[2]++;
      if (duration <= 90 * summaryMinute) counts[1]++;
    }
  }
  return counts;
}

const radiansPerDegree = Math.PI / 180;
const earthRadiusKm = 6371.0088;
const tenMetreHaversine = Math.sin(0.010 / (2 * earthRadiusKm)) ** 2;

// Haversine values preserve distance order, so a station lookup needs no inverse trig.
function gpsHaversine(lat1, lat2, dLat, dLon) {
  return Math.sin(dLat / 2) ** 2 + Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLon / 2) ** 2;
}

// Allow for the precision of latitude/longitude subtraction at the 10 m boundary.
const stationRadiusLimit = tenMetreHaversine * (1 + 1e-9);

function stationDisplacement(startLat, startLon, endLat, endLon) {
  const lat1 = startLat * radiansPerDegree, lat2 = endLat * radiansPerDegree;
  const dLat = (endLat - startLat) * radiansPerDegree;
  const degreesLon = Math.abs(endLon - startLon);
  const dLon = Math.min(degreesLon, 360 - degreesLon) * radiansPerDegree;
  const haversine = gpsHaversine(lat1, lat2, dLat, dLon);
  const rectangularKm = earthRadiusKm * (Math.abs(dLat) + dLon * Math.cos((lat1 + lat2) / 2));
  return {rectangularKm, zero: haversine <= stationRadiusLimit};
}

class StationLocations {
  constructor() {
    this.places = [];
    this.latitudeBands = new Map();
    this.lastByKey = new Map();
  }

  locate([key, name, lat, lon]) {
    const last = this.lastByKey.get(key);
    if (last && last.lat === lat && last.lon === lon) return last.id;
    // Bands are slightly wider than the search radius. Only three can intersect it.
    const band = Math.floor(lat * radiansPerDegree * earthRadiusKm / 0.011);
    let nearest = -1, best = Infinity;
    for (let i = band - 1; i <= band + 1; i++) {
      const ids = this.latitudeBands.get(i);
      if (!ids) continue;
      for (const id of ids) {
        const place = this.places[id];
        const distance = gpsHaversine(lat * radiansPerDegree, place.lat * radiansPerDegree,
          (lat - place.lat) * radiansPerDegree, (lon - place.lon) * radiansPerDegree);
        if (distance <= stationRadiusLimit && distance < best) {
          best = distance;
          nearest = id;
        }
      }
    }
    if (nearest < 0) {
      nearest = this.places.length;
      this.places.push({key, name: name || key, lat, lon});
      if (!this.latitudeBands.has(band)) this.latitudeBands.set(band, []);
      this.latitudeBands.get(band).push(nearest);
    } else if (name && this.places[nearest].name === this.places[nearest].key) {
      this.places[nearest].name = name;
    }
    this.lastByKey.set(key, {lat, lon, id: nearest});
    return nearest;
  }
}

function categoryStatistics(dataset, rows, limitMinutes) {
  const groups = visibleRideGroups(dataset.incomplete > 0).map(({label}) => ({label, count: 0, zero: 0}));
  const limit = limitMinutes * summaryMinute;
  let total = 0;
  function visit(callback) {
    for (const id of rows) {
      const chunk = dataset.chunks[id >>> 14], index = id % 16384;
      const duration = totalTripDuration(chunk, index);
      if (duration > limit) continue;
      callback(groups[chunk.group[index]], chunk, index, duration);
    }
  }
  visit((group, chunk, index) => {
    total++;
    group.count++;
    group.zero += chunk.zero[index];
  });
  for (const group of groups) {
    group.durations = new Float64Array(group.count);
    group.distances = new Float64Array(group.count);
    group.position = 0;
  }
  visit((group, chunk, index, duration) => {
    group.durations[group.position] = duration;
    group.distances[group.position] = chunk.rectangularKm[index];
    group.position++;
  });
  function median(values) {
    if (!values.length) return null;
    values.sort();
    const mid = Math.floor(values.length / 2);
    return values.length % 2 ? values[mid] : (values[mid - 1] + values[mid]) / 2;
  }
  return {total, groups: groups.map(group => ({
    label: group.label, count: group.count, zero: group.zero,
    durationMinutes: group.count ? median(group.durations) / summaryMinute : null,
    distanceKm: median(group.distances)
  }))};
}

// Report only actual station events in NYC, including the return of a round trip.
function visitStationEvents(dataset, rows, lo, hi, limitMinutes, onPickup, onReturn) {
  const limit = limitMinutes * summaryMinute;
  for (const id of rows) {
    const c = dataset.chunks[id >>> 14], j = id % 16384;
    if (totalTripDuration(c, j) > limit) continue;
    const from = c.originPlace[j], to = c.destinationPlace[j], self = Boolean(c.zero[j]);
    if (c.direction[j] !== INBOUND && c.a[j] >= lo && c.a[j] < hi) onPickup(from, to, self);
    if (c.direction[j] !== OUTBOUND && c.b[j] > lo && c.b[j] <= hi) onReturn(to, from, self);
  }
}

function usedStationPlaces(dataset, rows, lo, hi) {
  const used = new Set();
  const mark = id => used.add(id);
  visitStationEvents(dataset, rows, lo, hi, Infinity, mark, mark);
  return used;
}

function busiestStations(dataset, rows, lo, hi, limitMinutes) {
  const places = dataset.stationLocations.places;
  const moves = new Uint32Array(places.length);
  visitStationEvents(dataset, rows, lo, hi, limitMinutes,
    from => { moves[from]++; },
    (to, from, self) => { if (!self) moves[to]++; }
  );
  const order = [];
  for (let i = 0; i < places.length; i++) if (moves[i]) order.push(i);
  order.sort((a, b) => moves[b] - moves[a] || places[a].name.localeCompare(places[b].name, 'pt-BR')
    || places[a].lat - places[b].lat || places[a].lon - places[b].lon);
  const leaders = new Map(order.slice(0, 3).map(id => [id, {
    arrivals: 0, departures: 0, selfTrips: 0, origins: new Set(), destinations: new Set()
  }]));
  if (leaders.size) {
    visitStationEvents(dataset, rows, lo, hi, limitMinutes,
      (from, to, self) => {
        const station = leaders.get(from);
        if (!station) return;
        if (self) { station.selfTrips++; return; }
        station.departures++;
        station.destinations.add(to);
      },
      (to, from, self) => {
        if (self) return;
        const station = leaders.get(to);
        if (!station) return;
        station.arrivals++;
        station.origins.add(from);
      }
    );
  }
  return Array.from(leaders, ([id, station]) => ({
    placeId: id, name: places[id].name, movement: moves[id], selfTrips: station.selfTrips,
    arrivals: station.arrivals, arrivingFrom: station.origins.size,
    departures: station.departures, leavingFor: station.destinations.size
  }));
}

// Distribute whole tenths of a percent so the displayed shares add up to 100.0%.
function categoryShareTenths(groups) {
  const total = groups.reduce((sum, group) => sum + group.count, 0);
  if (!total) return null;

  const units = groups.map(group => Math.floor(1000 * group.count / total));
  const remaining = 1000 - units.reduce((sum, value) => sum + value, 0);
  const ranked = groups.map((group, index) => ({index, remainder: (1000 * group.count) % total}));
  ranked.sort((a, b) => b.remainder - a.remainder || a.index - b.index);
  for (let i = 0; i < remaining; i++) units[ranked[i].index]++;
  return units;
}

function createTripSummary(onDurationChange) {
  const dialog = el('summarySheet');
  const radios = [...dialog.querySelectorAll('input[name="durationLimit"]')];
  const pages = [...dialog.querySelectorAll('.summaryPage')];
  let page = 0, counts = null, categories = null, ranking = null;
  const selectedLimit = () => Number(radios.find(radio => radio.checked).value);

  function renderCategories(limit) {
    if (!categories) categories = categoryStatistics(data, rows, limit);
    const shares = categoryShareTenths(categories.groups);
    const body = el('categoryStatistics').tBodies[0];
    body.replaceChildren();
    categories.groups.forEach((group, index) => {
      const row = body.insertRow();
      const heading = document.createElement('th');
      heading.scope = 'row';
      heading.textContent = uiText(group.label);
      row.append(heading);
      const values = [
        shares ? formats.percent.format(shares[index] / 1000) : '—',
        group.durationMinutes === null ? '—' : formats.decimal.format(group.durationMinutes),
        group.distanceKm === null ? '—' : formats.decimal.format(group.distanceKm),
        group.count ? formats.percent.format(group.zero / group.count) : '—'
      ];
      values.forEach(value => { row.insertCell().textContent = value; });
    });
  }

  function stationRanking() {
    if (!ranking) ranking = busiestStations(data, rows, lo, hi, selectedLimit());
    return ranking;
  }

  function renderRanking() {
    const body = el('stationRanking').tBodies[0];
    body.replaceChildren();
    const stations = stationRanking();
    stations.forEach((station, index) => {
      const row = body.insertRow();
      row.insertCell().textContent = index + 1;
      const name = document.createElement('th');
      name.scope = 'row';
      name.textContent = station.name;
      row.append(name);
      row.insertCell().textContent = fmtNum(station.movement);
      row.insertCell().textContent = `${fmtNum(station.arrivals)} (${fmtNum(station.arrivingFrom)})`;
      row.insertCell().textContent = `${fmtNum(station.departures)} (${fmtNum(station.leavingFor)})`;
      row.insertCell().textContent = fmtNum(station.selfTrips);
    });
    el('stationRankEmpty').hidden = stations.length > 0;
  }

  function render() {
    const date = time => formats.date.format(time);
    const endDate = date(lo) === date(hi) ? '' : date(hi) + ' ';
    const fileLabel = demo ? uiText('Dados sintéticos · Use Importar CSV para analisar seu arquivo.') : source;
    el('summarySource').textContent = el('summarySource').title = fileLabel;
    el('summaryWindow').textContent = hi>lo ? date(lo) + ' ' + timeLabel(lo) + ' – ' + endDate + timeLabel(hi) : '—';
    el('summaryScope').hidden = el('includeMixed').checked;
    el('summaryComplete').hidden = !el('completeTrips').checked;

    pages.forEach((section, index) => { section.hidden = index !== page; });
    el('prevSummary').disabled = page === 0;
    el('nextSummary').disabled = page === pages.length - 1;
    el('summaryStatus').textContent = uiText('{page} de {total}', {page:page + 1, total:pages.length});
    if (page > 0) {
      if (page === 1) renderCategories(selectedLimit());
      else renderRanking();
      return;
    }
    if (!counts) counts = countByDurationLimit(data, rows);
    const excluded = counts.map(count => counts[0] - count);
    const body = pages[0].querySelector('tbody');
    body.replaceChildren();
    for (const [label, values] of [
      ['Incluídas', counts.map(fmtNum)],
      ['Excluídas', excluded.map(fmtNum)],
      ['% excluído', excluded.map(n => counts[0] ? formats.percent.format(n / counts[0]) : '—')]
    ]) {
      const row = body.insertRow();
      const heading = document.createElement('th');
      heading.scope = 'row';
      heading.textContent = uiText(label);
      row.append(heading);
      values.forEach(value => { row.insertCell().textContent = value; });
    }
    el('summaryEmpty').hidden = counts[0] > 0;
  }

  el('prevSummary').onclick = () => { page--; render(); };
  el('nextSummary').onclick = () => { page++; render(); };
  el('summaryImportInfo').onclick = () => el('noticeSheet').showModal();
  for (const radio of radios) radio.onchange = () => {
    categories = null;
    ranking = null;
    onDurationChange();
  };
  return {
    stationRanking,
    open() { page = 0; render(); dialog.showModal(); },
    reset() { page = 0; radios[0].checked = true; },
    refresh() {
      counts = null;
      categories = null;
      ranking = null;
      if (dialog.open) render();
    }
  };
}

