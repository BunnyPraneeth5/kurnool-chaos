const fs=require('fs'),z=require('zlib');const S=process.argv[2];
const m=JSON.parse(fs.readFileSync('public/map/kurnool.json','utf8'));
const seen=new Map();
for(const f of ['raw','details']){const raw=JSON.parse(z.gunzipSync(fs.readFileSync(`scripts/osm/${f}.json.gz`)));
(function w(o){if(Array.isArray(o))o.forEach(w);else if(o&&typeof o==='object'){if((o.type==='way'||o.type==='node'||o.type==='relation')&&o.id)seen.set(o.type+o.id,{...seen.get(o.type+o.id),...o});else Object.values(o).forEach(w)}})(raw);}
const {lat:la,lon:lo}=m.center;const T=n=>[(n.lon-lo)*111320*Math.cos(la*Math.PI/180),-(n.lat-la)*110574];
const camp=seen.get('way265165619').geometry.map(T);
console.log('camp',JSON.stringify(camp.map(p=>p.map(Math.round))));
const box=p=>p[0]>1500&&p[0]<2560&&p[1]>-1760&&p[1]<-580;
for(const o of seen.values()){if(!o.tags)continue;const g=o.geometry?o.geometry.filter(Boolean).map(T):o.lat?[T(o)]:[];if(!g.length)continue;const c=g.reduce((a,p)=>[a[0]+p[0]/g.length,a[1]+p[1]/g.length],[0,0]);if(!box(c))continue;const t=o.tags;if(t.name||t.amenity||t.barrier||t.landuse||t.leisure||t.healthcare||(t.building&&t.building!=='yes'))console.log(o.type,o.id,c.map(Math.round).join(),g.length>1?'sz '+[0,1].map(i=>Math.round(Math.max(...g.map(p=>p[i]))-Math.min(...g.map(p=>p[i])))).join('x'):'',JSON.stringify(t).slice(0,170));}
const dec=b=>{let x=b.p[0]/10,y=b.p[1]/10,o=[[x,y]];for(let i=2;i<b.p.length;i+=2){x+=b.p[i]/10;y+=b.p[i+1]/10;o.push([x,y])}return o};
const near=pts=>pts.some(p=>p[0]>1450&&p[0]<2620&&p[1]>-1820&&p[1]<-540);
const out={camp,roads:m.roads.filter(r=>near(r.pts)).map(r=>({id:r.id,k:r.kind,w:r.width,pts:r.pts})),b:m.buildings.map(b=>({p:dec(b),h:b.h})).filter(b=>near(b.p)),water:m.water.filter(w=>near(w.pts||w.p||w.outer||[])),ww:m.waterways,parks:m.parks.filter(p=>near(p.pts||[])),hk:Object.keys(m.water[0])};
fs.writeFileSync(S+'/base.json',JSON.stringify(out));console.log(out.hk,out.roads.length,out.b.length,out.water.length,out.parks.length);
const P=p=>p.map(q=>q.map(v=>v.toFixed(1)).join()).join(' ');
let s=`<svg xmlns="http://www.w3.org/2000/svg" viewBox="1480 -1780 1100 1220" width="1260" height="1400" style="background:#eee"><polygon points="${P(camp)}" fill="#dfd"/>`;
for(const w of out.water)s+=`<polygon points="${P(w.pts||w.outer||[])}" fill="#8bd"/>`;
for(const w of m.waterways)s+=`<polyline points="${P(w.pts)}" fill="none" stroke="#58a" stroke-width="6"/>`;
for(const r of out.roads)s+=`<polyline points="${P(r.pts)}" fill="none" stroke="${r.k==='service'?'#c80':'#333'}" stroke-width="${r.w}" opacity=".6"/>`;
for(const b of out.b)s+=`<polygon points="${P(b.p)}" fill="#a66"/>`;
for(let x=1500;x<2580;x+=100)s+=`<path d="M${x} -1780V-560" stroke="#00f" stroke-width=".5"/><text x="${x}" y="-1768" font-size="14">${x}</text>`;
for(let y=-1700;y<-560;y+=100)s+=`<path d="M1480 ${y}H2580" stroke="#00f" stroke-width=".5"/><text x="1482" y="${y}" font-size="14">${y}</text>`;
fs.writeFileSync(S+'/base.html','<body style="margin:0">'+s+'</svg>');
