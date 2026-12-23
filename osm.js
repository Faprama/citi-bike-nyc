
// The map and the router share OSM node IDs. Grade-separated crossings stay separate.
function createStreetMap(source) {
  function unpack(text, Type) {
    const binary = atob(text), bytes = new Uint8Array(binary.length);
    for (let i=0; i<binary.length; i++) bytes[i]=binary.charCodeAt(i);
    return new Type(bytes.buffer);
  }
  const coords=unpack(source.coords,Int32Array), refs=unpack(source.refs,Uint32Array), ways=unpack(source.ways,Uint32Array);
  const wayCount=ways.length/3, nodeCount=coords.length/2, starts=new Uint32Array(wayCount+1);
  const east=84200, north=111195;
  const x=id=>coords[id*2]/1e6, y=id=>coords[id*2+1]/1e6;
  const distance=(x1,y1,x2,y2)=>Math.hypot((x2-x1)*east,(y2-y1)*north);
  const tiles=new Map(), cell=.012;
  const cellId=(a,b)=>a*10000+b;
  const degree=new Uint32Array(nodeCount);
  function edgePass(visit) {
    for(let w=0;w<wayCount;w++){
      const flag=ways[3*w]>>4;
      if(!flag)continue;
      for(let k=starts[w]+1;k<starts[w+1];k++){
        const a=refs[k-1],b=refs[k];
        if(a===b)continue;
        if(flag&1)visit(a,b);
        if(flag&2)visit(b,a);
      }
    }
  }
  for(let w=0;w<wayCount;w++){
    const end=starts[w+1]=starts[w]+ways[3*w+2];
    let left=Infinity,right=-Infinity,low=Infinity,high=-Infinity;
    for(let k=starts[w];k<end;k++){
      const id=refs[k],lon=x(id),lat=y(id);
      left=Math.min(lon,left);right=Math.max(lon,right);low=Math.min(lat,low);high=Math.max(lat,high);
    }
    for(let a=Math.floor(left/cell);a<=Math.floor(right/cell);a++){
      for(let b=Math.floor(low/cell);b<=Math.floor(high/cell);b++){
        const key=cellId(a,b);
        if(!tiles.has(key))tiles.set(key,[]);
        tiles.get(key).push(w);
      }
    }
  }
  function inBox(west,south,eastBound,northBound){
    const found=new Set();
    for(let a=Math.floor(west/cell);a<=Math.floor(eastBound/cell);a++){
      for(let b=Math.floor(south/cell);b<=Math.floor(northBound/cell);b++){
        for(const w of tiles.get(cellId(a,b)) || [])found.add(w);
      }
    }
    return found;
  }
  edgePass(a=>degree[a]++);
  const first=new Uint32Array(nodeCount+1);
  for(let i=0;i<nodeCount;i++)first[i+1]=first[i]+degree[i];
  const next=first.slice(), neighbours=new Uint32Array(first[nodeCount]), metres=new Float32Array(neighbours.length);
  const ux=new Float32Array(neighbours.length),uy=new Float32Array(neighbours.length);
  edgePass((a,b)=>{
    const i=next[a]++;
    neighbours[i]=b;metres[i]=distance(x(a),y(a),x(b),y(b));
    if(metres[i]>0){
      ux[i]=(x(b)-x(a))*east/metres[i];uy[i]=(y(b)-y(a))*north/metres[i];
    }
  });
  // A station can be closer to an isolated service lane than to the street it serves.
  // Identify the two-way reachable component around Midtown only if an initial search fails.
  let connected=null;
  function midtownComponent(){
    if(connected)return connected;
    const reverseFirst=new Uint32Array(nodeCount+1);
    for(const to of neighbours)reverseFirst[to+1]++;
    for(let i=1;i<=nodeCount;i++)reverseFirst[i]+=reverseFirst[i-1];
    const tail=reverseFirst.slice(),back=new Uint32Array(neighbours.length);
    let seed=-1, minimum=Infinity;
    for(let a=0;a<nodeCount;a++){
      for(let e=first[a];e<first[a+1];e++)back[tail[neighbours[e]]++]=a;
      if(first[a+1]-first[a]<2 || reverseFirst[a+1]-reverseFirst[a]<2)continue;
      const d=distance(x(a),y(a),-73.9855,40.758);
      if(d<minimum){minimum=d;seed=a;}
    }
    function visit(starts,edges){
      const visited=new Uint8Array(nodeCount);
      if(seed<0)return visited;
      const q=new Uint32Array(nodeCount);let end=1;q[0]=seed;visited[seed]=1;
      for(let i=0;i<end;i++){
        const a=q[i];
        for(let k=starts[a];k<starts[a+1];k++){
          const b=edges[k];
          if(!visited[b]){visited[b]=1;q[end++]=b;}
        }
      }
      return visited;
    }
    const outward=visit(first,neighbours),inward=visit(reverseFirst,back);
    connected=outward.map((v,i)=>v & inward[i]);
    return connected;
  }
  const anchors=new Map(), cache=new Map();
  function anchor(st,core=null){
    const key=st.lon+','+st.lat+(core?'*':'');
    if(anchors.has(key))return anchors.get(key);
    const candidates=[];
    for(const w of inBox(st.lon-.0013,st.lat-.001,st.lon+.0013,st.lat+.001)){
      const dir=ways[3*w]>>4;
      if(!dir)continue;
      for(let k=starts[w]+1;k<starts[w+1];k++){
        const a=refs[k-1], b=refs[k], dx=(x(b)-x(a))*east,dy=(y(b)-y(a))*north;
        if(core && (!core[a] || !core[b]))continue;
        const len=Math.hypot(dx,dy);
        if(!len)continue;
        const t=Math.max(0,Math.min(1,(((st.lon-x(a))*east)*dx+((st.lat-y(a))*north)*dy)/(len*len)));
        const lon=x(a)+t*(x(b)-x(a)),lat=y(a)+t*(y(b)-y(a)),d=distance(lon,lat,st.lon,st.lat);
        if(d<100)candidates.push({a,b,dir,t,len,lon,lat,d,name:ways[3*w+1]});
      }
    }
    // Several street or cycleway entrances can be equally close to a dock.
    candidates.sort((a,b)=>a.d-b.d);
    const nearby=[];
    for(const c of candidates){
      const nearest=candidates[0];
      if(c.d>nearest.d+18 || nearby.length===6)break;
      if(c.d>nearest.d+8 && (!nearest.name || c.name!==nearest.name))continue;
      if(!nearby.some(p=>p.a===c.a && p.b===c.b && p.dir===c.dir))nearby.push(c);
    }
    anchors.set(key,nearby);return nearby;
  }
  function ends(s,depart){
    const candidates=[];
    if((s.dir&(depart?2:1))||s.t===0)candidates.push([s.a,s.t*s.len]);
    if((s.dir&(depart?1:2))||s.t===1)candidates.push([s.b,(1-s.t)*s.len]);
    return candidates;
  }
  // Cost is measured in equivalent metres. Small bends have no charge.
  // Keep a separate search state per incoming edge so that turns can be priced correctly.
  const edges=neighbours.length, virtualCount=12;
  const cost=new Float64Array(edges+virtualCount),parent=new Int32Array(cost.length),seen=new Uint32Array(cost.length);
  let searchId=0;
  function turn(ax,ay,bx,by){
    if((!ax && !ay) || (!bx && !by))return 0;
    const dot=ax*bx+ay*by;
    return dot>.866?0:14*(1-dot)+(dot<-.75?55:0);
  }
  function shortest(sources,targets,dest){
    const heap=[],sourceStates=[],targetNodes=new Map();
    let best=Infinity,finish=-1,lastAnchor,firstAnchor;
    searchId++;
    // Travelling directly between two projections on one directed segment avoids a spurious circuit.
    for(const s of sources)for(const t of targets){
      if(s.a!==t.a || s.b!==t.b)continue;
      if(!(t.t===s.t || (t.t>s.t && (s.dir&1)) || (t.t<s.t && (s.dir&2))))continue;
      const value=3*(s.d+t.d)+Math.abs(t.t-s.t)*s.len;
      if(value<best){best=value;firstAnchor=s;lastAnchor=t;}
    }
    function offer(state,id,value,from){
      if(seen[state]===searchId && cost[state]<=value)return;
      const bound=value+distance(x(id),y(id),dest.lon,dest.lat);
      if(bound>=best)return;
      cost[state]=value;seen[state]=searchId;parent[state]=from;
      const item=[bound,state,value];
      let i=heap.length;heap.push(item);
      while(i>0){
        const p=(i-1)>>1;
        if(heap[p][0]<=item[0])break;
        heap[i]=heap[p];i=p;
      }
      heap[i]=item;
    }
    function take(){
      const top=heap[0],last=heap.pop();
      if(heap.length){
        let i=0;
        while(i*2+1<heap.length){
          let c=i*2+1;
          if(c+1<heap.length && heap[c+1][0]<heap[c][0])c++;
          if(heap[c][0]>=last[0])break;
          heap[i]=heap[c];i=c;
        }
        heap[i]=last;
      }
      return top;
    }
    for(const anchor of targets)for(const [id,length] of ends(anchor,false)){
      const vx=length>.001?(anchor.lon-x(id))*east/length:0;
      const vy=length>.001?(anchor.lat-y(id))*north/length:0;
      if(!targetNodes.has(id))targetNodes.set(id,[]);
      targetNodes.get(id).push({anchor,vx,vy,extra:length+3*anchor.d});
    }
    for(const anchor of sources)for(const [id,length] of ends(anchor,true)){
      const vx=length>.001?(x(id)-anchor.lon)*east/length:0;
      const vy=length>.001?(y(id)-anchor.lat)*north/length:0;
      const state=edges+sourceStates.length;
      sourceStates.push({id,anchor,vx,vy});offer(state,id,length+3*anchor.d,-1);
    }
    while(heap.length){
      const [bound,state,value]=take();
      if(bound>=best)break;
      if(value!==cost[state])continue;
      const start=state>=edges?sourceStates[state-edges]:null;
      const id=start?start.id:neighbours[state],vx=start?start.vx:ux[state],vy=start?start.vy:uy[state];
      for(const target of targetNodes.get(id)||[]){
        const total=value+target.extra+turn(vx,vy,target.vx,target.vy);
        if(total<best){best=total;finish=state;lastAnchor=target.anchor;}
      }
      for(let e=first[id];e<first[id+1];e++){
        offer(e,neighbours[e],value+metres[e]+turn(vx,vy,ux[e],uy[e]),state);
      }
    }
    if(!lastAnchor)return null;
    const middle=[];
    if(finish>=0){
      let state=finish;
      while(state<edges){middle.push(neighbours[state]);state=parent[state];}
      const start=sourceStates[state-edges];firstAnchor=start.anchor;middle.push(start.id);middle.reverse();
    }
    // A turn at a real junction is always preferable to revisiting it on a gratuitous circuit.
    const path=[],position=new Map();
    for(const id of middle){
      if(position.has(id)){
        while(path.length>position.get(id)+1)position.delete(path.pop());
      }else{position.set(id,path.length);path.push(id);}
    }
    return [[firstAnchor.lon,firstAnchor.lat],...path.map(id=>[x(id),y(id)]),[lastAnchor.lon,lastAnchor.lat]];
  }
  function measure(points){
    const kept=[points[0]],lengths=[0];
    for(const p of points.slice(1)){
      const d=distance(...kept.at(-1),...p);
      if(d>.001){kept.push(p);lengths.push(lengths.at(-1)+d/180);}
    }
    return {points:kept,lengths,total:lengths.at(-1)};
  }
  function route(a,b){
    const key=[a.lon,a.lat,b.lon,b.lat].join(',');
    if(cache.has(key))return cache.get(key);
    const from=[a.lon,a.lat],to=[b.lon,b.lat];
    let path=null;
    if(a.lon===b.lon && a.lat===b.lat)path=measure([from]);
    else {
      const s=anchor(a),t=anchor(b);
      if(s.length && t.length){
        let middle=shortest(s,t,b);
        if(!middle){
          const core=midtownComponent();
          const cs=anchor(a,core),ct=anchor(b,core);
          if(cs.length && ct.length)middle=shortest(cs,ct,b);
        }
        if(middle)path=measure([from,...middle,to]);
      }
    }
    if(cache.size>=3500)cache.delete(cache.keys().next().value);
    cache.set(key,path);
    return path;
  }

  function draw(brush,screen,bounds,pixelsPerDegree,w,h){
    const visible=inBox(...bounds);
    const strokes=['#89968f','#bbae87','#9ca993','#899b8c','#72877b','#62766e','#6ba79e','#678d82'];
    const widths=[1.6,1.65,1.3,1.1,.8,.55,1,.65];
    const order=[7,5,4,0,3,2,1,6], groups=Array.from({length:8},()=>new Path2D());
    const labels=new Map();
    const detail=pixelsPerDegree>4400;
    for(const way of visible){
      const type=ways[3*way]&15;
      if(!detail && (type===5||type===7))continue;
      const shape=groups[type],name=source.names[ways[3*way+1]],labelIt=name && type>=1 && (type<=3 || (type===4 && pixelsPerDegree>22500));
      let previous=null;
      for(let k=starts[way];k<starts[way+1];k++){
        const id=refs[k],p=screen(x(id),y(id));
        if(previous){
          shape.lineTo(p[0],p[1]);
          if(labelIt){
            const mx=(previous[0]+p[0])/2,my=(previous[1]+p[1])/2,dx=p[0]-previous[0],dy=p[1]-previous[1];
            if(mx>60 && mx<w-55 && my>55 && my<h-38 && onManhattanIsland(y(id),x(id))){
              const len=Math.hypot(dx,dy),old=labels.get(name);
              if(len>12 && (!old || len>old.len)){
                let angle=Math.atan2(dy,dx);
                if(angle>Math.PI/2)angle-=Math.PI;
                if(angle< -Math.PI/2)angle+=Math.PI;
                labels.set(name,{name,mx,my,angle,len,type});
              }
            }
          }
        }else shape.moveTo(p[0],p[1]);
        previous=p;
      }
    }
    brush.lineJoin='round';brush.lineCap='round';
    for(const type of order){
      brush.strokeStyle=strokes[type];
      brush.lineWidth=widths[type]*(detail?1:.72);
      brush.stroke(groups[type]);
    }
    brush.font='500 11px system-ui';brush.textAlign='center';brush.textBaseline='middle';brush.lineWidth=3;
    const occupied=[];
    for(const label of [...labels.values()].sort((a,b)=>a.type-b.type || b.len-a.len)){
      const {name,mx,my,angle}=label,half=brush.measureText(name).width/2;
      const rx=Math.abs(Math.cos(angle))*half+10,ry=Math.abs(Math.sin(angle))*half+9;
      if(occupied.some(b=>Math.abs(mx-b[0])<rx+b[2] && Math.abs(my-b[1])<ry+b[3]))continue;
      if(occupied.length>=Math.max(4,w*h/12000))break;
      occupied.push([mx,my,rx,ry]);brush.save();brush.translate(mx,my);brush.rotate(angle);
      brush.strokeStyle='#354b43';brush.fillStyle='#e8e8d6';brush.strokeText(name,0,-2);brush.fillText(name,0,-2);brush.restore();
    }
    brush.textBaseline='alphabetic';
  }
  return {route,draw,measure};
}

