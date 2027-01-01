const fs=require('fs');const {o,B,LOTS,GREEN,ground,roads,inn,corner,collPlot,roadGap,shapes,S}=require('./plan.cjs');
const esc=s=>s.replace(/&/g,'&amp;');const P=p=>p.map(q=>q.map(v=>v.toFixed(1)).join()).join(' ');
let seed=7;const rnd=()=>{seed=(seed*16807)%2147483647;return seed/2147483647};
const COL={hosp:['#f3e2cb','#d98873'],coll:['#f6edd6','#4f7fb0'],off:['#f5dfc0','#c9472f'],home:['#e5dccb','#9a8f7d']};
const line=(r,w,c,x='')=>`<polyline points="${P(r.pts)}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" ${x}/>`;
function bld(b){const[n,nm,x,z,w,d,r,g,look,fl,tag]=b;const[wall,ac]=COL[g];const L=-w/2,T=-d/2;let s='';
 const rect=(x,y,w,h,f,e='')=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${f}" ${e}/>`;
 const flat=(x,y,w,h)=>rect(x,y,w,h,ac)+rect(x+1.3,y+1.3,w-2.6,h-2.6,wall)+rect(x+1.3,y+1.3,w-2.6,1,'#0002');
 const tile=(x,y,w,h)=>{const k=Math.min(w,h)/2,c='#c8553a';return w>=h?`<path d="M${x} ${y}h${w}l${-k} ${k}H${x+k}z" fill="#d9694a"/><path d="M${x} ${y+h}h${w}l${-k} ${-k}H${x+k}z" fill="#b5452d"/><path d="M${x} ${y}l${k} ${k}l${-k} ${h-k}z" fill="${c}"/><path d="M${x+w} ${y}l${-k} ${k}l${k} ${h-k}z" fill="${c}"/>`:`<path d="M${x} ${y}v${h}l${k} ${-k}V${y+k}z" fill="#d9694a"/><path d="M${x+w} ${y}v${h}l${-k} ${-k}V${y+k}z" fill="#b5452d"/><path d="M${x} ${y}l${k} ${k}l${w-k} ${-k}z" fill="${c}"/><path d="M${x} ${y+h}l${k} ${-k}l${w-k} ${k}z" fill="${c}"/>`};
 const tank=(x,y)=>`<circle cx="${x}" cy="${y}" r="1.6" fill="#222"/>`;
 if(look==='tile')s+=tile(L,T,w,d);
 else if(look==='shops'){for(let i=0;i<9;i++)s+=rect(L,T+i*d/9,w,d/9-.6,['#f2b51c','#2b8f57','#d2432c','#3a78b5'][i%4])}
 else if(look==='pool')s+=flat(L,T,w*.42,d)+rect(w*.0,T+4,w*.48,d-8,'#e9e4d8')+rect(w*.05,T+8,w*.38,d-16,'#45b3d6')+[1,2,3].map(i=>rect(w*.05,T+8+i*(d-16)/4,w*.38,.4,'#fff')).join('');
 else if(look==='round')s+=flat(L,T,w*.5,d)+[-1,1].map(i=>`<circle cx="${w*.24}" cy="${i*d*.25}" r="${d*.24}" fill="${ac}"/><circle cx="${w*.24}" cy="${i*d*.25}" r="${d*.24-1.4}" fill="${wall}"/><circle cx="${w*.24}" cy="${i*d*.25}" r="3" fill="${ac}"/>`).join('');
 else if(look==='court')s+=flat(L,T,w,d)+rect(L+w*.24,T+d*.34,w*.52,d*.4,ac)+rect(L+w*.24+1,T+d*.34+1,w*.52-2,d*.4-2,'#7fae58');
 else if(look==='collect')s+=tile(L,T,w,26)+tile(L,d/2-26,w,26)+flat(L+8,T+24,w-12,d-48)+flat(L-3,-13,w+2,26)+`<circle r="7" fill="#c9472f"/><circle r="4.6" fill="#fff"/><path d="M0 0V-3.4M0 0H2.4" stroke="#222" stroke-width=".9"/>`;
 else{s+=flat(L,T,w,d);
  if(look==='tower')s+=flat(L,-d/2-8,16,d+12)+flat(w/2-16,-d/2-8,16,d+12)+flat(-15,-16,30,26)+rect(-2,-10,4,14,'#d8342a')+rect(-7,-5,14,4,'#d8342a')+rect(-9,d/2,18,7,'#3f6fb5');
  if(look==='helipad')s+=`<circle r="14.5" fill="#57606a"/><circle r="12.8" fill="none" stroke="#ffd21f" stroke-width="1.3"/><path d="M-4.5 -6.5V6.5M4.5 -6.5V6.5M-4.5 0H4.5" stroke="#fff" stroke-width="2.2"/>`;
  if(look==='cross')s+=rect(-3,-11,6,20,'#d8342a')+rect(-10,-4,20,6,'#d8342a')+rect(-22,T-7,44,8,'#d8342a');
  if(look==='books')s+=['#8d2c2c','#d9a520','#2f6f4f','#3a62a5','#7b3f8c','#d2432c'].map((c,i)=>rect(L+4+i*3,T+4,2.4,d-8,c)).join('');
  if(look==='solar')s+=rect(w*.12,T+4,w*.28,d*.35,'#2f5f93')+[1,2,3].map(i=>rect(w*.12+i*w*.07,T+4,.5,d*.35,'#9cc3e6')).join('');
  if(look==='old'||look==='shed'){s+=rect(L+w*.3,T+2,w*.16,d-4,'#8a6f5238')+rect(L+w*.68,T+2,w*.1,d-4,'#6f5a4630')+`<path d="M${L+w*.5} ${T+2}l2 ${d*.3}l-2.5 ${d*.25}l1.5 ${d*.25}" fill="none" stroke="#6b5a48" stroke-width=".6"/>`}
  if(look==='shed')s+=[0,1,2].map(i=>`<circle cx="${w/2-6}" cy="${T+6+i*6}" r="2.5" fill="#e8eef2" stroke="#567" stroke-width=".6"/>`).join('');
  s+=tank(L+4,-T-4)+tank(L+8,-T-4)}
 const h=fl*2.1;return `<g transform="translate(${x+h*.75} ${z+h})"><rect x="${L}" y="${T}" width="${w}" height="${d}" transform="rotate(${r})" fill="#3a2a1a" opacity=".32"/></g><g transform="translate(${x} ${z}) rotate(${r})">${s}</g>`}
function car(x,z,r,c){return `<g transform="translate(${x.toFixed(1)} ${z.toFixed(1)}) rotate(${r})"><rect x="-1" y="-2.1" width="2" height="4.2" rx=".6" fill="${c}"/><rect x="-.8" y="-1" width="1.6" height="1.5" fill="#345"/></g>`}
function lot(l){const[,x,z,w,d,r,,k]=l;let s=`<rect x="${-w/2}" y="${-d/2}" width="${w}" height="${d}" rx="1.5" fill="#8d8a86"/>`;const cs=['#fff','#c43b2b','#f2b51c','#3a62a5','#555','#dcdcdc','#2b8f57'];
 if(k==='amb'){for(let i=0;i<7;i++)s+=`<g transform="translate(-4 ${-d/2+5+i*6.3}) rotate(90)"><rect x="-1.5" y="-3" width="3" height="6" rx=".5" fill="#fff"/><rect x="-1.5" y="-.5" width="3" height="1" fill="#d8342a"/><rect x="-.5" y="-1.5" width="1" height="3" fill="#d8342a"/></g>`}
 else for(let row=0;row<Math.floor(d/12);row++)for(let i=0;i<Math.floor((w-4)/3.2);i++){const px=-w/2+3.6+i*3.2,py=-d/2+5+row*(d-10)/(Math.max(1,Math.floor(d/12)-1));s+=`<path d="M${px-1.6} ${py-2.8}v5.6" stroke="#fff" stroke-width=".3"/>`;if(rnd()<.68)s+=car(px,py,0,k==='white'?'#fff':cs[rnd()*cs.length|0])}
 return `<g transform="translate(${x} ${z}) rotate(${r})">${s}</g>`}
const trees=[];const allq=shapes.map(s=>s.q);
function tree(x,z,rad){return `<circle cx="${(x+rad*.5).toFixed(1)}" cy="${(z+rad*.6).toFixed(1)}" r="${rad}" fill="#2a2a1a" opacity=".25"/><circle cx="${x.toFixed(1)}" cy="${z.toFixed(1)}" r="${rad}" fill="#4d7f3a"/><circle cx="${(x-rad*.25).toFixed(1)}" cy="${(z-rad*.3).toFixed(1)}" r="${rad*.6}" fill="#6a9d4a"/>`}
const clear=(x,z,g)=>{if(roadGap([x,z])[0]<g)return false;if(((x-ground.x)/(ground.rx+8))**2+((z-ground.z)/(ground.rz+8))**2<1)return false;for(const s of shapes){if(/^green/.test(s.t))continue;const[a,b,c,d]=s.q;const cx=(a[0]+c[0])/2,cz=(a[1]+c[1])/2;if(Math.hypot(x-cx,z-cz)>70)continue;if(inn(s.q,x,z))return false;for(let i=0;i<4;i++){const p=s.q[i],q=s.q[(i+1)%4],dx=q[0]-p[0],dz=q[1]-p[1],t=Math.max(0,Math.min(1,((x-p[0])*dx+(z-p[1])*dz)/(dx*dx+dz*dz)));if(Math.hypot(x-p[0]-t*dx,z-p[1]-t*dz)<g)return false}}return !trees.some(t=>Math.hypot(t[0]-x,t[1]-z)<g+t[2]*.8)};
for(let i=0;i<9000;i++){const x=1600+rnd()*840,z=-1700+rnd()*1020;const inC=inn(o.camp,x,z),inK=inn(collPlot,x,z);if(!inC&&!inK)continue;const grove=x>1770&&x<1925&&z>-1480&&z<-1290;if(!grove&&rnd()<.72)continue;const rad=grove?4+rnd()*4:2.8+rnd()*2.4;if(clear(x,z,rad+1))trees.push([x,z,rad])}
// Tea stalls and autos beside the gates (Bunny, 2027-01-02), never in the way in. C is the way out, so it stays clear.
const STREET=[];
function street(){
 for(const [gx,gz,id,stalls,autos] of [[2160,-1012,'A',1,4],[2152,-1054,'B',2,5],[2166,-1360,'D',2,4],[2170,-887,'E',1,3],[2309,-978,'F',1,4]]){
  const spots=[];for(let x=gx-16;x<=gx+12;x+=1)for(let z=gz-44;z<=gz+44;z+=1){const d=Math.abs(z-gz);if(d<13||(id==='A'&&x>gx)||roadGap([x,z])[0]<2.6)continue;if(shapes.some(s=>inn(s.q,x,z)||s.q.some(c=>Math.hypot(c[0]-x,c[1]-z)<4)))continue;if(o.b.some(b=>!inn(o.camp,...b.p[0])&&!inn(collPlot,...b.p[0])&&b.p.some(c=>Math.hypot(c[0]-x,c[1]-z)<4)))continue;
   const out=!inn(o.camp,x,z)&&!inn(collPlot,x,z);spots.push([x,z,(out?0:30)+d+roadGap([x,z])[0]*.8])}
  spots.sort((a,b)=>a[2]-b[2]);let ns=0,na=0;
  for(const [x,z] of spots){const k=ns<stalls?'stall':na<autos?'auto':0;if(!k)break;if(STREET.some(p=>Math.hypot(p[0]-x,p[1]-z)<(k==='auto'&&p[2]==='auto'?3.6:6)))continue;STREET.push([x,z,k]);k==='stall'?ns++:na++}
  console.log('gate',id,'stalls',ns,'of',stalls,'autos',na,'of',autos)}
}
street();
const streetArt=()=>STREET.map(([x,z,k])=>k==='auto'?`<g transform="translate(${x} ${z})"><rect x="-1.1" y="-1.7" width="2.9" height="4" rx=".8" fill="#0004"/><path d="M-1.3 1.9V-.6L-.5 -2.1H.5L1.3 -.6V1.9z" fill="#ffd21f" stroke="#121212" stroke-width=".4"/><rect x="-1.3" y=".9" width="2.6" height="1" fill="#1e8f4e"/></g>`:`<g transform="translate(${x} ${z})"><rect x="-2" y="-2" width="5.4" height="5.4" fill="#0004"/><rect x="-2.5" y="-2.5" width="5" height="5" fill="#fff"/><path d="M-2.5 -2.5h1v5h-1zM-.5 -2.5h1v5h-1zM1.5 -2.5h1v5h-1z" fill="#d8342a"/></g>`).join('');
const main=r=>/primary/.test(r.k);
function scene(){let s='<rect x="1300" y="-1900" width="1500" height="1500" fill="#d9c3a0"/>';
 for(const w of o.water)s+=`<polygon points="${P(w.pts)}" fill="#6fa9bd"/>`;
 s+=`<polygon points="${P(o.camp)}" fill="#dcc79c"/><polygon points="${P(collPlot)}" fill="#e6d4ae"/>`;
 s+=`<ellipse cx="1846" cy="-1385" rx="76" ry="90" fill="#b9bd7c"/>`;
 for(const r of o.ww)s+=line(r,13,'#6fa9bd');
 const inside=b=>{const c=b.p.reduce((a,p)=>[a[0]+p[0]/b.p.length,a[1]+p[1]/b.p.length],[0,0]);return inn(o.camp,...c)||inn(collPlot,...c)};
 for(const b of o.b)if(!inside(b))s+=`<polygon points="${P(b.p)}" fill="#c9b594" stroke="#b39f7e" stroke-width=".6"/>`;
 for(const r of roads)s+=line(r,r.w+2.4,main(r)?'#c8bba3':'#cdb78f');
 for(const r of roads)s+=line(r,r.w,main(r)?'#5f5d5c':r.id<0||r.k==='service'?'#8f8982':'#77736f');
 s+=`<ellipse cx="${ground.x}" cy="${ground.z}" rx="${ground.rx}" ry="${ground.rz}" fill="#a9b866" stroke="#f4ead0" stroke-width="1.2"/><rect x="${ground.x-1.8}" y="${ground.z-10}" width="3.6" height="20" fill="#d3b27c"/>`;
 for(const g of GREEN){const[,x,z,w,d,r,c]=g;s+=c?`<circle cx="${x}" cy="${z}" r="9" fill="#8db35c"/><circle cx="${x}" cy="${z}" r="2.5" fill="#6fa9bd"/>`:`<g transform="translate(${x} ${z}) rotate(${r})"><rect x="${-w/2}" y="${-d/2}" width="${w}" height="${d}" rx="2" fill="#8db35c"/><path d="M${-w/2} 0H${w/2}M0 ${-d/2}V${d/2}" stroke="#e8d8b0" stroke-width="1.6"/><circle r="5" fill="#e8d8b0"/><circle r="3.4" fill="#6fa9bd"/></g>`}
 // ward corridor
 s+=`<path d="M1960 -978L1956 -964M1956 -950L1952 -936" stroke="#b9ab95" stroke-width="4"/>`;
 for(const l of LOTS)s+=lot(l);
 s+=`<polygon points="${P(o.camp)}" fill="none" stroke="#7a3f2c" stroke-width="2.6"/><polygon points="${P(collPlot)}" fill="none" stroke="#c9472f" stroke-width="2.6"/>`;
 for(const r of roads)if(!main(r))s+=line({pts:r.pts},r.w*.8,r.id<0||r.k==='service'?'#8f8982':'#77736f');
 for(const t of trees)if(!STREET.some(p=>Math.hypot(p[0]-t[0],p[1]-t[1])<t[2]+2.5))s+=tree(...t);
 s+=streetArt();
 for(const b of B)s+=bld(b);
 return s}
const GATES=[[2160,-1012,'A'],[2152,-1054,'B'],[2153,-1157,'C'],[2166,-1360,'D'],[2170,-887,'E'],[2309,-978,'F']];
const gate=g=>`<g transform="translate(${g[0]} ${g[1]})"><circle r="8.5" fill="#ffd21f" stroke="#121212" stroke-width="1.6"/><text y="3.9" font-size="11.5" font-weight="800" text-anchor="middle" fill="#121212">${g[2]}</text></g>`;
const css=`@font-face{font-family:B;font-weight:600;src:url(file:///${process.argv[3]}/public/fonts/Baloo2-600.woff)}@font-face{font-family:B;font-weight:800;src:url(file:///${process.argv[3]}/public/fonts/Baloo2-800.woff)}*{font-family:B}body{margin:0;background:#121212}`;
const halo='paint-order="stroke" stroke="#fff8e6" stroke-width="3.2" stroke-linejoin="round"';
const rt=(x,z,t,a=0,f=10)=>`<text transform="translate(${x} ${z}) rotate(${a})" font-size="${f}" font-weight="600" text-anchor="middle" fill="#3b3128" ${halo}>${t}</text>`;
const num=(x,z,n,g)=>`<circle cx="${x}" cy="${z}" r="9" fill="${{hosp:'#c43b2b',coll:'#2f62a0',off:'#8a2f1f',home:'#6b6153'}[g]}" stroke="#fff" stroke-width="1.5"/><text x="${x}" y="${z+4.2}" font-size="12" font-weight="800" text-anchor="middle" fill="#fff">${n}</text>`;
// --- full plan
const vx=1560,vz=-1735,vw=890,vh=1075,sc=2;const W=vw*sc,Hh=vh*sc,LW=640;
let m=`<svg x="0" y="0" width="${W}" height="${Hh}" viewBox="${vx} ${vz} ${vw} ${vh}">${scene()}`;
for(const b of B){if(b[0]===25&&b[2]!==1712||b[0]===25&&b[3]!==-1567)continue;if(b[0]===5&&b[3]!==-957)continue;const sh=[1,2,3,27,26,17,19,20,16].includes(b[0]);m+=num(b[2]+(b[0]===1?0:b[0]===2?-22:b[0]===3?-24:b[0]===27?0:b[0]===26?-12:b[0]===17?-11:b[0]===16?4:0),b[3]+(b[0]===27?34:b[0]===1?28:0),b[0],b[7])}
m+=GATES.map(gate).join('')+rt(2030,-1590,'Sports ground',0,12)+rt(1850,-1385,'Old neem and banyan trees',0,11)+rt(2050,-1034,'Parking',8,10)+rt(1862,-1129,'Parking',9,9)+rt(2012,-1497,'Parking',0,10)+rt(2346,-1049,'Official cars',8,8)+rt(2337,-894,'Parking',6,9)+rt(2040,-932,'Ambulances',0,8)+rt(1810,-1216,'new road',0,8)+rt(2196,-1260,'Main road',88,12)+rt(1700,-1688,'Handri river',-17,15)+rt(1672,-880,'KC Canal',62,13)+rt(2270,-690,'to C-Camp',0,11)+rt(2200,-1700,'to Raj Vihar',0,11)+`</svg>`;
// legend
const groups=[['HOSPITAL','hosp','#e0604c'],['COLLEGE','coll','#6fa3dc'],['COLLECTORATE','off','#ff8a5c'],['HOMES AND SHOPS','home','#cbbfa9']];
let y=70,lg=`<text x="0" y="${y}" font-size="52" font-weight="800" fill="#ffd21f">HOSPITAL SIDE</text>`;y+=38;
lg+=`<text x="0" y="${y}" font-size="25" font-weight="600" fill="#f5f1e6">Draft from above. Not in the game.</text>`;y+=56;
for(const[t,g,c]of groups){lg+=`<text x="0" y="${y}" font-size="28" font-weight="800" fill="${c}">${t}</text>`;y+=12;const seen=new Set();for(const b of B)if(b[7]===g&&!seen.has(b[0])){seen.add(b[0]);y+=36;const nm=b[0]===5?'Wards 1 to 3, joined by a covered way':b[1];const tg={keep:' (today’s)',move:' (moved to the road)',reuse:' (today’s college)'}[b[10]]||'';lg+=`<circle cx="15" cy="${y-9}" r="15" fill="${{hosp:'#c43b2b',coll:'#2f62a0',off:'#8a2f1f',home:'#6b6153'}[g]}"/><text x="15" y="${y-2}" font-size="19" font-weight="800" text-anchor="middle" fill="#fff">${b[0]}</text><text x="42" y="${y}" font-size="24" font-weight="600" fill="#f5f1e6">${esc(nm)}<tspan fill="#a99f8c" font-size="20">${tg}</tspan></text>`}y+=54}
lg+=`<text x="0" y="${y}" font-size="28" font-weight="800" fill="#ffd21f">GATES</text>`;y+=12;
for(const[a,t]of[['A','Main hospital gate, at the circle'],['B','Way in to the hospital front road'],['C','Way out, and shared road with the college'],['D','College gate'],['E','South gate: family rest house, homes'],['F','Collectorate gate']]){y+=36;lg+=`<circle cx="15" cy="${y-9}" r="15" fill="#ffd21f"/><text x="15" y="${y-2}" font-size="19" font-weight="800" text-anchor="middle">${a}</text><text x="42" y="${y}" font-size="24" font-weight="600" fill="#f5f1e6">${t}</text>`}
y+=54;lg+=`<text x="0" y="${y}" font-size="28" font-weight="800" fill="#ffd21f">BESIDE THE GATES</text>`;y+=46;lg+=`<g transform="translate(15 ${y-8}) scale(5)"><rect x="-2.5" y="-2.5" width="5" height="5" fill="#fff"/><path d="M-2.5 -2.5h1v5h-1zM-.5 -2.5h1v5h-1zM1.5 -2.5h1v5h-1z" fill="#d8342a"/></g><text x="42" y="${y}" font-size="24" font-weight="600" fill="#f5f1e6">Tea stall</text><g transform="translate(215 ${y-8}) scale(6.5)"><path d="M-1.3 1.9V-.6L-.5 -2.1H.5L1.3 -.6V1.9z" fill="#ffd21f"/><rect x="-1.3" y=".9" width="2.6" height="1" fill="#1e8f4e"/></g><text x="238" y="${y}" font-size="24" font-weight="600" fill="#f5f1e6">Auto</text>`;y+=70;lg+=`<path d="M0 ${y}h${100*sc}M0 ${y-9}v18M${100*sc} ${y-9}v18" stroke="#f5f1e6" stroke-width="4"/><text x="${100*sc+16}" y="${y+8}" font-size="24" fill="#f5f1e6" font-weight="600">100 metres, north is up</text>`;y+=44;
lg+=`<text x="0" y="${y}" font-size="19" fill="#a99f8c" font-weight="600">Roads and land: © OpenStreetMap contributors</text>`;console.log('legend end',y,'of',Hh,'trees',trees.length);
fs.writeFileSync(S+'/full.html',`<meta charset="utf-8"><style>${css}</style><svg xmlns="http://www.w3.org/2000/svg" width="${W+LW}" height="${Hh}" style="display:block"><rect width="100%" height="100%" fill="#121212"/>${m}<g transform="translate(${W+34} 0)">${lg}</g></svg>`);
// --- close up
const cx=1895,cz=-1200,cw=560,ch=350,cs=3.6;
const lab=(x,z,t,f=7.5)=>{const ls=t.split('|');return ls.map((l,i)=>`<text x="${x}" y="${z+i*f*1.05-(ls.length-1)*f*.5+2.5}" font-size="${f}" font-weight="800" text-anchor="middle" fill="#201812" paint-order="stroke" stroke="#fff8e6" stroke-width="2.4" stroke-linejoin="round">${l}</text>`).join('')};
let k=`<svg width="${cw*cs}" height="${ch*cs}" viewBox="${cx} ${cz} ${cw} ${ch}">${scene()}${GATES.map(gate).join('')}`;
k+=lab(2090,-1087,'Main block and|outpatients')+lab(2137,-1128,'Front|road',6)+lab(2043,-1120,'Inner garden',6.5)+lab(1987,-1106,'Operation theatres')+lab(2103,-951,'Emergency')+lab(2088,-914,'Mother and child')+lab(1956,-957,'Wards')+lab(2050,-1038,'Visitors’ parking')+lab(2115,-1019,'Front garden')+lab(2036,-934,'Ambulances',6)+lab(1957,-1052,'Garden')+lab(2385,-1000,'Collectorate',8.5)+lab(2346,-1052,'Official cars|you can take',6.5)+lab(2337,-897,'Visitors’ parking',6.5)+lab(2386,-876,'Meeting hall',6.5)+lab(2402,-1062,'Records',6)+lab(2343,-952,'Garden',6.5)+lab(2187,-993,'Circle',7)+lab(2040,-1185,'Shared road, college on this side',7)+lab(2240,-1130,'Shops and houses|stay as they are',7)+lab(2205,-870,'to C-Camp',7);
k+=`</svg>`;
fs.writeFileSync(S+'/close.html',`<meta charset="utf-8"><style>${css}</style>${k}`);
fs.writeFileSync(S+'/sizes',`${W+LW},${Hh} ${cw*cs},${ch*cs}`);
