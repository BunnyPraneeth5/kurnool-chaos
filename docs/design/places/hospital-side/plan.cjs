const fs=require('fs');const S=process.argv[2];const o=JSON.parse(fs.readFileSync(S+'/base.json'));
const H='hosp',C='coll',K='off',R='home';
// n, name, x, z, w, d, rot, group, look, floors, tag
const B=[
[1,'Main block and outpatients',2091,-1112,78,34,-85.5,H,'tower',4,'keep'],
[2,'Operation theatres, helipad on the roof',1987,-1130,60,42,9,H,'helipad',5],
[3,'Emergency and trauma',2103,-967,64,34,7,H,'cross',3],
[4,'Mother and child',2088,-916,72,24,4,H,'solar',4],
[5,'Ward 1',1960,-985,64,14,9,H,'old',3],[5,'Ward 2',1956,-957,64,14,9,H,'old',3],[5,'Ward 3',1952,-929,64,14,9,H,'old',3],
[6,'Children’s block',1853,-1022,56,30,9,H,'solar',3],
[7,'Mind care ward',1786,-1040,42,22,9,H,'tile',1],
[8,'Isolation ward',1848,-964,48,20,9,H,'old',2],
[9,'Mortuary',1790,-952,24,16,9,H,'old',1],
[10,'Kitchen, laundry, oxygen tanks',1803,-1132,50,24,9,H,'shed',1],
[11,'Family rest house and canteen',2033,-822,54,24,3,H,'tile',2],
[12,'Staff quarters',1900,-866,38,13,12,R,'old',3],[12,'',1940,-826,38,13,12,R,'old',3],[12,'',1892,-826,38,13,12,R,'old',3],[12,'',2034,-748,38,13,5,R,'old',3],
[13,'Medicine shops and tea stalls',2184,-735,13,54,0,R,'shops',1],
[14,'Main college',2111,-1391,56,48,-2,C,'court',3,'move'],
[15,'College office',2124,-1451,48,22,-3,C,'tile',2],
[16,'Library',2111,-1304,34,22,58,C,'books',3,'keep'],
[17,'Lecture halls',2043,-1222,42,40,6,C,'round',2],
[18,'Anatomy block',1984,-1230,26,42,6,C,'old',3],
[19,'Exam hall',1916,-1232,60,30,11,C,'solar',3,'reuse'],
[20,'Labs',1984,-1320,74,24,0,C,'solar',3],[20,'',2046,-1320,30,34,0,C,'old',3],
[21,'Student centre and canteen',1976,-1391,48,24,-3,C,'tile',1],[21,'',2049,-1394,40,20,-2,C,'old',2],
[22,'Nursing college',1907,-1630,40,24,-27.6,C,'tile',2,'keep'],
[23,'Girls’ hostels',1806,-1590,15,56,-2,R,'old',4],[23,'',1845,-1588,15,56,-2,R,'old',4],
[24,'Boys’ hostels',1674,-1362,15,62,4,R,'old',4],[24,'',1712,-1350,15,62,4,R,'old',4],[24,'',1672,-1238,42,34,4,R,'court',4],[24,'',1702,-1147,40,50,9,R,'court',4],
[25,'Doctors’ houses',1690,-1560,13,11,-17,R,'tile',1],[25,'',1712,-1567,13,11,-17,R,'tile',1],[25,'',1734,-1574,13,11,-17,R,'tile',1],[25,'',1684,-1535,13,11,-17,R,'tile',1],[25,'',1706,-1542,13,11,-17,R,'tile',1],[25,'',1728,-1549,13,11,-17,R,'tile',1],
[26,'Sports centre and pool',1772,-1500,48,36,0,C,'pool',1],
[27,'Collectorate',2383,-973,34,108,6,K,'collect',2,'keep'],
[28,'Meeting hall',2386,-888,24,20,6,K,'tile',1],
[29,'Record office',2402,-1054,24,14,8,K,'old',2],
];
const LOTS=[['Visitors’ parking',2050,-1038,62,28,8,26],['Ambulances',2038,-962,20,48,8,0,'amb'],['Staff parking',1862,-1132,46,26,9,16],['College parking',2012,-1500,70,30,0,24],['Official cars and jeeps',2346,-1052,38,26,8,16,'white'],['Visitors’ parking',2337,-897,46,28,6,16]];
const GREEN=[['',2043,-1120,36,44,9],['Lawn north',2126,-1138,11,30,4.5],['Lawn south',2122,-1086,11,30,4.5],['Front garden',2115,-1035,44,26,8],['',1957,-1052,44,30,9],['',2343,-974,22,54,6],['',2126,-780,26,26,0,'circle']];
const ground={x:2030,z:-1618,rx:70,rz:46};
const drop=new Set([279949256]);const newRoad=[[1883,-1203],[1820,-1206],[1749,-1213]];
const link=[[2086,-1065],[2130,-1057]];
const STUBS=new Set([279947021,742777843,629460101]);const roads=[...o.roads.filter(r=>!STUBS.has(r.id)),{id:-1,k:'service',w:6,pts:newRoad,nw:1},{id:-2,k:'service',w:5,pts:link},{id:-3,k:'service',w:5,pts:[[1846,-1527],[1826,-1545],[1826,-1626]],nw:1},{id:-5,k:'service',w:7,pts:[[2142,-1162],[2137,-1110],[2133,-1057]],nw:1},{id:-6,k:'service',w:8,pts:[[2137,-1112],[2121,-1112]],nw:1},{id:-4,k:'service',w:5,pts:[[2308,-978],[2326,-976]],nw:1}];
const inn=(p,x,y)=>{let c=false;for(let i=0,j=p.length-1;i<p.length;j=i++){if((p[i][1]>y)!=(p[j][1]>y)&&x<(p[j][0]-p[i][0])*(y-p[i][1])/(p[j][1]-p[i][1])+p[i][0])c=!c}return c};
const corner=(x,z,w,d,r)=>{const a=r*Math.PI/180,c=Math.cos(a),s=Math.sin(a);return[[-1,-1],[1,-1],[1,1],[-1,1]].map(([i,j])=>[x+i*w/2*c-j*d/2*s,z+i*w/2*s+j*d/2*c])};
const collPlot=[[2304,-876],[2404,-864],[2424,-1064],[2326,-1077],[2315,-985],[2306,-912]];
const dseg=(p,a,b)=>{const dx=b[0]-a[0],dz=b[1]-a[1];const t=Math.max(0,Math.min(1,((p[0]-a[0])*dx+(p[1]-a[1])*dz)/(dx*dx+dz*dz||1)));return Math.hypot(p[0]-a[0]-t*dx,p[1]-a[1]-t*dz)};
const edge=(q,n=14)=>q.flatMap((a,i)=>{const b=q[(i+1)%4];return[...Array(n)].map((_,k)=>[a[0]+(b[0]-a[0])*k/n,a[1]+(b[1]-a[1])*k/n])});
const roadGap=p=>{let m=1e9,id;for(const r of roads)for(let i=1;i<r.pts.length;i++){const d=dseg(p,r.pts[i-1],r.pts[i])-r.w/2;if(d<m){m=d;id=r.id}}return[m,id]};
const shapes=[...B.map(b=>({t:'b'+b[0]+' '+b[1],q:corner(b[2],b[3],b[4],b[5],b[6]),x:b[2],z:b[3]})),...LOTS.map(l=>({t:'lot '+l[0],q:corner(...l.slice(1,6))})),...GREEN.map(l=>({t:'green '+l[0],q:corner(...l.slice(1,6))})),{t:'ground',q:[[ground.x-ground.rx,ground.z-ground.rz],[ground.x+ground.rx,ground.z-ground.rz],[ground.x+ground.rx,ground.z+ground.rz],[ground.x-ground.rx,ground.z+ground.rz]]}];
let bad=0;
for(const s of shapes){const g=edge(s.q).map(roadGap).reduce((a,b)=>a[0]<b[0]?a:b);if(g[0]<1&&!/green $/.test(s.t)){bad++;console.log('ROAD',s.t,g[0].toFixed(1),g[1])}
 if(!edge(s.q).every(p=>inn(o.camp,...p)||inn(collPlot,...p))){bad++;console.log('OUTSIDE',s.t)}
 for(const u of shapes)if(u!==s&&edge(s.q).some(p=>inn(u.q,...p))){bad++;console.log('OVERLAP',s.t,'/',u.t)}}
console.log('problems',bad);
const gone=o.b.filter(b=>{const c=b.p.reduce((a,p)=>[a[0]+p[0]/b.p.length,a[1]+p[1]/b.p.length],[0,0]);return inn(o.camp,...c)||inn(collPlot,...c)}).length;console.log('old boxes replaced',gone,'collectorate plot m2',Math.abs(collPlot.reduce((s,a,i)=>{const b=collPlot[(i+1)%6];return s+a[0]*b[1]-b[0]*a[1]},0)/2)|0);
module.exports={o,B,LOTS,GREEN,ground,roads,inn,corner,collPlot,roadGap,shapes,S};
