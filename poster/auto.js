// 自选景点海报：?fav=键1,键2…（键＝导览 id 或 "纬度,经度"）。全部在客人浏览器里按规则现画，不用 AI、不花 token。
// 规则（boss 12-18 定）：分数＝级别分(1级4/2级2/3级1)×标签修正(历史.85 人文1.05 自然1.1 艺术1.15 购物1.15)×附带点.75；
// 按地图上的三大类（艺术/人文·历史/自然·庭园）判主题：≥65% 纯主题，45–65% 且第二≥25% 主副双题，其余城市漫游。
(()=>{
const KEYS=((location.search.match(/[?&]fav=([^&]*)/)||[])[1]||'').split(',').map(x=>{try{return decodeURIComponent(x);}catch(e){return x;}}).reduce((o,x)=>{if(/^1[34]\d(\.\d+)?$/.test(x)&&/^3\d(\.\d+)?$/.test(o[o.length-1]||''))o[o.length-1]+=','+x;else if(x)o.push(x);return o;},[]);if(!KEYS.length)return;
const W={1:4,2:2,3:1},IC={history:.85,culture:1.05,nature:1.1,art:1.15,shop:1.15},CAT3=c=>c==='history'||c==='shop'?'culture':c;
const LI={zh:0,ja:1,en:2}[LANG];
const TH={art:{zh:'艺术',ja:'アート',en:'Art'},culture:{zh:'人文·历史',ja:'歴史・文化',en:'History & culture'},nature:{zh:'自然·庭园',ja:'自然・庭園',en:'Nature & gardens'}};
const CATCOL={art:'#c0392b',culture:'#2f5d8a',nature:'#4f7a3a'};
const WARD_EN={'千代田区':'Chiyoda','中央区':'Chūō','港区':'Minato','新宿区':'Shinjuku','文京区':'Bunkyō','台東区':'Taitō','墨田区':'Sumida','江東区':'Kōtō','品川区':'Shinagawa','目黒区':'Meguro','大田区':'Ōta','世田谷区':'Setagaya','渋谷区':'Shibuya','中野区':'Nakano','杉並区':'Suginami','豊島区':'Toshima','北区':'Kita','荒川区':'Arakawa','板橋区':'Itabashi','練馬区':'Nerima','足立区':'Adachi','葛飾区':'Katsushika','江戸川区':'Edogawa'};
const GENERIC=/^(艺术|アート|Art|自然|Nature|神社|Shrine|寺院|Temple|寺|人文|歴史|History|Culture|文化|庭園|庭园|Garden|博物館|博物馆|Museum)/i;
const hav=(a,b)=>{const R=6371,t=Math.PI/180,dl=(b[1]-a[1])*t,dn=(b[0]-a[0])*t;const x=Math.sin(dl/2)**2+Math.cos(a[1]*t)*Math.cos(b[1]*t)*Math.sin(dn/2)**2;return 2*R*Math.asin(Math.sqrt(x));};
const hash=s=>{let h=2166136261;for(const ch of s){h^=ch.charCodeAt(0);h=Math.imul(h,16777619);}return h>>>0;};
const med=a=>{const s=a.slice().sort((x,y)=>x-y);return s[Math.floor(s.length/2)];};
const TL0=LA=>LA;const dec=arr=>arr.map(c=>c.map(q=>[139+q[0]/1e5,35+q[1]/1e5]));
const TO=(t=8000)=>AbortSignal.timeout?AbortSignal.timeout(t):undefined;
async function J(u){try{const r=await fetch(u,{signal:TO()});return r.ok?await r.json():null;}catch(e){return null;}}
function photoURL(f){const [o,n]=[f.slice(0,1),f.slice(2)];return o==='m'?'../photos/'+n:'/edo-ramble-guides/photos/'+n;}
function pip(pt,poly){let ins=false;for(let i=0,j=poly.length-1;i<poly.length;j=i++){const [x1,y1]=poly[i],[x2,y2]=poly[j];if((y1>pt[1])!==(y2>pt[1])&&pt[0]<(x2-x1)*(pt[1]-y1)/(y2-y1+1e-12)+x1)ins=!ins;}return ins;}

// ===== 1. 读资料、清洗 =====
async function prepare(){
 const [PTS,META,NOTES]=await Promise.all([J('../points.json'),J('data/pts.json'),J('../notes.json')]);
 const idx=new Map(PTS.flatMap(p=>[p.guide||p.p.join(','),...(p.al||[])].map(k=>[k,p])));
 let sel=[...new Set(KEYS.map(k=>idx.get(k)).filter(Boolean))].map(p=>{const m=(p.guide&&META[p.guide])||{};const note=Number.isInteger(p.note)&&NOTES[p.note]?NOTES[p.note][LI]:'';
  const town=/^东京/.test(p.a||'')?'':((p.a||'').split(p.w)[1]||'').replace(/\s+/g,'').replace(/([0-9０-９]|[一二三四五六七八九十]+丁目|番地|-).*$/,'');
  return {town,key:p.guide||p.p.join(','),p:[p.p[1],p.p[0]],name:p.n[LI]||p.n[1],ja:p.n[1],en:p.n[2],t:p.t,c:p.c,c3:CAT3(p.c),g:p.g,w:p.w,meta:m,
   closed:/^(已停止开放|已迁离|存续待确认|公開終了|移転|存続未確認|Closed|Moved|Status unconfirmed)/.test(note),same:/^(同一处还可看|同じ場所で|Also here)/.test(note)?note:'',
   score:W[p.t]*(IC[p.c]||1)*(p.g==='extra'?.75:1)};});
 const dropped=Math.max(0,sel.length-12);
 if(sel.length>12){const keep=new Set(sel.slice().sort((a,b)=>b.score-a.score).slice(0,12).map(s=>s.key));sel=sel.filter(s=>keep.has(s.key));}
 return {sel,dropped};
}
// ===== 2. 判主题 =====
function theme(sel){
 const tot=sel.reduce((a,s)=>a+s.score,0),by={};sel.forEach(s=>by[s.c3]=(by[s.c3]||0)+s.score);
 const rank=Object.entries(by).map(([k,v])=>[k,v/tot]).sort((a,b)=>b[1]-a[1]);
 const [t1,s1]=rank[0],[t2,s2]=rank[1]||[null,0];
 const mode=s1>=.65?'pure':(s1>=.45&&s2>=.25)?'duo':s1>=.45?'pure':'mixed';
 let variant=t1;
 if(t1==='culture'){const cs=sel.filter(s=>s.c3==='culture'),ct=cs.reduce((a,s)=>a+s.score,0);const ts=cs.filter(s=>s.g==='temple'||s.g==='shrine').reduce((a,s)=>a+s.score,0),sh=cs.filter(s=>s.c==='shop').reduce((a,s)=>a+s.score,0);
  variant=ts/ct>=.6?'pilgrim':sh/ct>=.4?'street':'culture';}
 const sub={};sel.forEach(s=>(s.meta.sub||[]).forEach(k=>sub[k]=(sub[k]||0)+s.score));Object.keys(sub).forEach(k=>sub[k]/=tot);
 return {mode:mode==='mixed'?'mixed':mode,main:mode==='mixed'?'mixed':t1,second:mode==='duo'?t2:null,variant:mode==='mixed'?'mixed':variant,rank,sub};
}
// ===== 3. 空间：离群点、范围 =====
function space(sel){
 const c=[med(sel.map(s=>s.p[0])),med(sel.map(s=>s.p[1]))],d=sel.map(s=>hav(c,s.p)),m=med(d);
 let out=[];if(sel.length>=3){out=sel.map((s,i)=>[s,d[i]]).filter(([s,x])=>x>Math.max(3,3*m)).sort((a,b)=>b[1]-a[1]).slice(0,Math.floor(sel.length/3)).map(x=>x[0]);}
 const main=sel.filter(s=>!out.includes(s));const xs=main.map(s=>s.p[0]),ys=main.map(s=>s.p[1]);
 const span=main.length>1?hav([Math.min(...xs),Math.min(...ys)],[Math.max(...xs),Math.max(...ys)]):0;
 const loop=main.length>=3&&hav(main[0].p,main[main.length-1].p)<.3;
 return {main,out,span,loop};
}
// ===== 4. 步行线：公共 OSRM，6 秒不回就画直线 =====
async function walkLine(main){
 if(main.length<2)return {walk:main.map(s=>s.p),km:0,real:false};
 try{const ctl=new AbortController();setTimeout(()=>ctl.abort(),6000);
  const r=await fetch('https://routing.openstreetmap.de/routed-foot/route/v1/driving/'+main.map(s=>s.p[0].toFixed(5)+','+s.p[1].toFixed(5)).join(';')+'?overview=full&geometries=geojson',{signal:ctl.signal});
  const j=await r.json();const rt=j.routes[0];return {walk:rt.geometry.coordinates,km:rt.distance/1000,real:true};}catch(e){}
 let km=0;for(let i=1;i<main.length;i++)km+=hav(main[i-1].p,main[i].p)*1.25;return {walk:main.map(s=>s.p),km,real:false};
}
// ===== 5. 地图：客人浏览器直接从 OpenFreeMap 取矢量瓦片（免费、免密钥、给公众用的 CDN），自己解码画 =====
function pbfR(buf){let p=0;const v=()=>{let r=0,s=0,b;do{b=buf[p++];r+=(b&127)*2**s;s+=7;}while(b&128);return r;};
 return {get end(){return p>=buf.length;},v,tag(){const t=v();return [t>>>3,t&7];},bytes(){const n=v(),o=buf.subarray(p,p+n);p+=n;return o;},
  skip(w){if(w===0)v();else if(w===1)p+=8;else if(w===2){const n=v();p+=n;}else if(w===5)p+=4;},
  f64(){const d=new DataView(buf.buffer,buf.byteOffset+p,8);p+=8;return d.getFloat64(0,true);},f32(){const d=new DataView(buf.buffer,buf.byteOffset+p,4);p+=4;return d.getFloat32(0,true);}};}
const td=new TextDecoder();
function packed(b){const r=pbfR(b),o=[];while(!r.end)o.push(r.v());return o;}
function mvt(buf,want){const out={},r=pbfR(buf);
 while(!r.end){const [f,w]=r.tag();if(f!==3){r.skip(w);continue;}const L=pbfR(r.bytes());let name='',keys=[],vals=[],feats=[],ext=4096;
  while(!L.end){const [g,ww]=L.tag();if(g===1)name=td.decode(L.bytes());else if(g===2)feats.push(L.bytes());else if(g===3)keys.push(td.decode(L.bytes()));
   else if(g===4){const V=pbfR(L.bytes());let val=null;while(!V.end){const [h,x]=V.tag();if(h===1)val=td.decode(V.bytes());else if(h===2)val=V.f32();else if(h===3)val=V.f64();else if(h===4||h===5)val=V.v();else if(h===6){const z=V.v();val=(z%2?-(z+1)/2:z/2);}else if(h===7)val=!!V.v();else V.skip(x);}vals.push(val);}
   else if(g===5)ext=L.v();else L.skip(ww);}
  if(!want.has(name))continue;out[name]=feats.map(fb=>{const F=pbfR(fb);let tags=[],type=0,geom=[];while(!F.end){const [h,x]=F.tag();if(h===2)tags=packed(F.bytes());else if(h===3)type=F.v();else if(h===4)geom=packed(F.bytes());else F.skip(x);}
   const pr={};for(let i=0;i<tags.length;i+=2)pr[keys[tags[i]]]=vals[tags[i+1]];
   const rings=[];let cur=null,x=0,y=0,i=0;while(i<geom.length){const ci=geom[i++],cmd=ci&7,cnt=ci>>3;if(cmd===7){if(cur&&cur.length)cur.push(cur[0]);continue;}
    for(let k=0;k<cnt;k++){const dx=geom[i++],dy=geom[i++];x+=dx%2?-(dx+1)/2:dx/2;y+=dy%2?-(dy+1)/2:dy/2;if(cmd===1){cur=[];rings.push(cur);}cur.push([x/ext,y/ext]);}}
   return {pr,type,rings};});}
 return out;}
let OFM=null;
async function tiles(d,span,needB){
 const pts=d.view;let x0=Math.min(...pts.map(p=>p[0])),x1=Math.max(...pts.map(p=>p[0])),y0=Math.min(...pts.map(p=>p[1])),y1=Math.max(...pts.map(p=>p[1]));
 const px=Math.max(.004,(x1-x0)*.35),py=Math.max(.0035,(y1-y0)*.35);x0-=px;x1+=px;y0-=py;y1+=py;
 let z=span<2.2?14:span<5?13:span<11?12:11;const tx=(lon,z)=>Math.floor((lon+180)/360*2**z),ty=(lat,z)=>Math.floor(my(lat)*2**z);
 const G={names:[],green:[],water:[],ww:[],rel:[],rail:[],tram:[],sea:[],bld:[],ht:[],pow:[],road:{major:[],minor:[],foot:[]},stopfp:{},missing:0};
 const ids=[];for(let X=tx(x0,z);X<=tx(x1,z);X++)for(let Y=ty(y1,z);Y<=ty(y0,z);Y++)ids.push([X,Y]);
 if(!OFM){try{OFM=(await J('https://tiles.openfreemap.org/planet')).tiles[0];}catch(e){G.missing=-1;G.ras=await rasTiles(ids,z);return G;}}
 const want=new Set(['water','waterway','park','landcover','landuse','transportation','building','poi','place']);
 const toLL=(X,Y,z)=>q=>{const n=2**z,lon=(X+q[0])/n*360-180,yy=(Y+q[1])/n,lat=Math.atan(Math.sinh(Math.PI*(1-2*yy)))*180/Math.PI;return [lon,lat];};
 await Promise.all(ids.map(async([X,Y])=>{let buf;try{const r=await fetch(OFM.replace('{z}',z).replace('{x}',X).replace('{y}',Y),{signal:TO()});if(!r.ok)throw 0;buf=new Uint8Array(await r.arrayBuffer());}catch(e){G.missing++;return;}
  const T=mvt(buf,want),f=toLL(X,Y,z),R=fe=>fe.rings.map(rg=>rg.map(f));
  (T.water||[]).forEach(fe=>(fe.pr.class==='ocean'?G.sea:G.water).push(...R(fe)));
  (T.waterway||[]).forEach(fe=>{if(fe.pr.brunnel!=='tunnel')G.ww.push(...R(fe));});
  (T.park||[]).forEach(fe=>G.green.push(...R(fe)));
  (T.landcover||[]).forEach(fe=>{if(['grass','wood','farmland'].includes(fe.pr.class))G.green.push(...R(fe));});
  (T.landuse||[]).forEach(fe=>{if(fe.pr.class==='cemetery')G.green.push(...R(fe));});
  (T.poi||[]).forEach(fe=>{if(fe.pr.class==='place_of_worship')G.pow.push(f(fe.rings[0][0]));if(fe.pr.class==='railway'&&fe.pr.subclass==='station'&&fe.pr.name)G.names.push({n:fe.pr['name:ja']||fe.pr.name,en:fe.pr['name:en']||fe.pr['name:latin']||'',p:f(fe.rings[0][0]),k:'st'});});
  (T.place||[]).forEach(fe=>{if(['suburb','quarter','neighbourhood'].includes(fe.pr.class)&&fe.pr.name)G.names.push({n:fe.pr['name:ja']||fe.pr.name,en:fe.pr['name:en']||fe.pr['name:latin']||'',p:f(fe.rings[0][0]),k:fe.pr.class});});
  (T.transportation||[]).forEach(fe=>{const c=fe.pr.class,b=fe.pr.brunnel;if(b==='tunnel')return;const g=R(fe);
   if(c==='rail'||c==='transit'){(fe.pr.subclass==='tram'?G.tram:G.rail).push(...g);}
   else if(['motorway','trunk','primary','secondary','tertiary'].includes(c))G.road.major.push(...g);
   else if(c==='minor'||c==='service'||c==='raceway')G.road.minor.push(...g);else if(c==='path'||c==='track'||c==='pedestrian')G.road.foot.push(...g);});
  if(needB&&z>=14)(T.building||[]).forEach(fe=>{const g=R(fe);g.forEach(rg=>{G.bld.push(rg);G.ht.push(fe.pr.render_height||9);});});
 }));
 G.tiles=ids.length;G.z=z;
 d.stops.forEach(s=>{let best=null;for(const poly of G.bld){if(poly.length>3&&Math.abs(poly[0][0]-s.p[0])<.003&&Math.abs(poly[0][1]-s.p[1])<.003&&pip(s.p,poly)){const a=Math.abs(poly.reduce((acc,q,i)=>{const r=poly[(i+1)%poly.length];return acc+q[0]*r[1]-r[0]*q[1];},0));if(!best||a>best[0])best=[a,poly];}}if(best)G.stopfp[s.key]=best[1];});
 if(G.missing>=ids.length){G.missing=-1;G.ras=await rasTiles(ids,z);}
 return G;
}
// 备用底图：国土地理院 淡色地図（栅格，CORS 开放）；只在 OpenFreeMap 取不到时用
async function rasTiles(ids,z){const zz=Math.min(z,18),toLL=(X,Y)=>{const n=2**zz;return[X/n*360-180,Math.atan(Math.sinh(Math.PI*(1-2*Y/n)))*180/Math.PI];};
 const out=await Promise.all(ids.map(([X,Y])=>new Promise(r=>{const m=new Image();m.crossOrigin='anonymous';m.onload=()=>r({im:m,nw:toLL(X,Y),se:toLL(X+1,Y+1)});m.onerror=()=>r(null);setTimeout(()=>r(null),8000);m.src=`https://cyberjapandata.gsi.go.jp/xyz/pale/${zz}/${X}/${Y}.png`;})));
 return out.filter(Boolean);}

// ===== 5b. 等高线：国土地理院 dem_png（z14，约 10 m 网格），浏览器里画等高线 =====
async function contours(view){
 let x0=Math.min(...view.map(p=>p[0])),x1=Math.max(...view.map(p=>p[0])),y0=Math.min(...view.map(p=>p[1])),y1=Math.max(...view.map(p=>p[1]));
 const z=14,tx=l=>Math.floor((l+180)/360*2**z),ty=b=>Math.floor(my(b)*2**z);const X0=tx(x0-.004),X1=tx(x1+.004),Y0=ty(y1+.003),Y1=ty(y0-.003);
 if((X1-X0+1)*(Y1-Y0+1)>12)return null;const nx=(X1-X0+1)*256,ny=(Y1-Y0+1)*256,H=new Float32Array(nx*ny).fill(NaN);
 await Promise.all([...Array(X1-X0+1)].flatMap((_,i)=>[...Array(Y1-Y0+1)].map(async(_,j)=>{const im=await new Promise(r=>{const m=new Image();m.crossOrigin='anonymous';m.onload=()=>r(m);m.onerror=()=>r(null);setTimeout(()=>r(null),8000);m.src=`https://cyberjapandata.gsi.go.jp/xyz/dem_png/${z}/${X0+i}/${Y0+j}.png`;});if(!im)return;
  const cv=document.createElement('canvas');cv.width=cv.height=256;const x=cv.getContext('2d');x.drawImage(im,0,0);const px=x.getImageData(0,0,256,256).data;
  for(let k=0;k<65536;k++){const r=px[k*4],g=px[k*4+1],b=px[k*4+2];const v=r*65536+g*256+b;if(v===8388608)continue;H[(j*256+Math.floor(k/256))*nx+i*256+k%256]=(v<8388608?v:v-16777216)*.01;}})));
 let lo=Infinity,hi=-Infinity;for(const v of H)if(!isNaN(v)){lo=Math.min(lo,v);hi=Math.max(hi,v);}if(!isFinite(lo))return null;
 const step=hi-lo<12?1:hi-lo<35?2:5,ll=(gx,gy)=>{const n=2**z,lon=(X0+gx/256)/n*360-180,yy=(Y0+gy/256)/n;return [lon,Math.atan(Math.sinh(Math.PI*(1-2*yy)))*180/Math.PI];};
 const segs=[];const at=(x,y)=>H[y*nx+x];
 for(let lev=Math.ceil(lo/step)*step;lev<=hi;lev+=step){const L=[];for(let y=0;y<ny-1;y+=2)for(let x=0;x<nx-1;x+=2){const a=at(x,y),b=at(x+2<nx?x+2:x,y),c=at(x+2<nx?x+2:x,y+2<ny?y+2:y),e=at(x,y+2<ny?y+2:y);if([a,b,c,e].some(isNaN))continue;
  const idx=(a>lev)|(b>lev)<<1|(c>lev)<<2|(e>lev)<<3;if(idx===0||idx===15)continue;const it=(p,q,va,vb)=>{const t=(lev-va)/(vb-va);return [p[0]+(q[0]-p[0])*t,p[1]+(q[1]-p[1])*t];};
  const A=[x,y],B=[x+2,y],C=[x+2,y+2],D=[x,y+2],eT=it(A,B,a,b),eR=it(B,C,b,c),eB=it(D,C,e,c),eL=it(A,D,a,e);
  const map={1:[[eL,eT]],2:[[eT,eR]],3:[[eL,eR]],4:[[eR,eB]],5:[[eL,eT],[eR,eB]],6:[[eT,eB]],7:[[eL,eB]],8:[[eL,eB]],9:[[eT,eB]],10:[[eL,eB],[eT,eR]],11:[[eR,eB]],12:[[eL,eR]],13:[[eT,eR]],14:[[eL,eT]]};
  (map[idx]||[]).forEach(([p,q])=>L.push([ll(...p),ll(...q)]));}segs.push([lev,L,Math.round(lev)%(step*5)===0]);}
 return {segs,range:hi-lo};}

// ===== 6. 标题、文字 =====
let enClean;
function placeTitle(sel,G){
 if(sel.length===1||!G.names.length)return null;const norm=n=>n.replace(/駅$/,'').replace(/[一二三四五六七八九十]+丁目$/,'').replace(/[0-9０-９]+丁目$/,'').trim();
 const W=new Set(Object.keys(WARD_EN).map(w=>w.replace(/区$/,'')));const sc={},en={};
 G.names.forEach(x=>{const n=norm(x.n);if(!n||n.length>8||W.has(n)||n==='東京'||/[A-Za-z]/.test(n))return;let v=0;sel.forEach(s=>{const d=hav(s.p,x.p)*1000;if(d<900)v+=s.score/(1+d/300);});if(v<=0)return;v*=x.k==='st'?1.5:x.k==='quarter'?1.1:1;sc[n]=(sc[n]||0)+v;if(x.en&&!en[n])en[n]=x.en.replace(/ Station$/,'');});
 let r=Object.entries(sc).sort((a,b)=>b[1]-a[1]);if(!r.length)return null;
 // 同前缀的小町名合并成大地名（日本橋室町＋日本橋本石町→日本橋）
 if(r[1]){let k=0;while(k<r[0][0].length&&r[0][0][k]===r[1][0][k])k++;if(k>=2&&k<r[0][0].length){const pre=r[0][0].slice(0,k).replace(/[・ー]$/,'');en[pre]=(en[r[0][0]]||'').split(/[- ]/)[0];r=[[pre,r[0][1]+r[1][1]]].concat(r.slice(2));}}
 enClean=x=>(x||'').replace(/\s*\d+-chome$/i,'');
 // 大范围：起点一带 — 终点一带
 const span=hav([Math.min(...sel.map(s=>s.p[0])),Math.min(...sel.map(s=>s.p[1]))],[Math.max(...sel.map(s=>s.p[0])),Math.max(...sel.map(s=>s.p[1]))]);
 if(span>4){const best=s0=>{let b=null;G.names.forEach(x=>{const n=norm(x.n);if(!n||W.has(n)||n==='東京'||n.length>8||/[区市県]$/.test(n))return;const d=hav(s0.p,x.p);if(!b||d<b[0])b=[d,n,x.en];});return b;};const a=best(sel[0]),z=best(sel[sel.length-1]);if(a&&z&&a[1]!==z[1])return {ja:a[1]+' — '+z[1],en:enClean(a[2])+' — '+enClean(z[2])};}
 if(r[1]&&r[1][1]>=r[0][1]*.75&&!r[0][0].includes(r[1][0])&&!r[1][0].includes(r[0][0])){const a=[r[0],r[1]].sort((x,y)=>{const px=G.names.find(q=>norm(q.n)===x[0]).p,py=G.names.find(q=>norm(q.n)===y[0]).p;return (sel[0]&&hav(sel[0].p,px)-hav(sel[0].p,py))||0;});return {ja:a[0][0]+'・'+a[1][0],en:enClean(en[a[0][0]])+(en[a[1][0]]?' · '+enClean(en[a[1][0]]):'')};}
 return {ja:r[0][0],en:enClean(en[r[0][0]])};}
function titleOf(sel){
 if(sel.length===1)return {ja:sel[0].ja,en:sel[0].en};
 const nb={};sel.forEach(s=>{if(s.town&&s.town.length<=6){nb[s.town]=(nb[s.town]||0)+s.score;}});
 const tot=sel.reduce((a,s)=>a+s.score,0),r=Object.entries(nb).sort((a,b)=>b[1]-a[1]),wen=WARD_EN[sel[0].w]||'';
 const tn=t=>t.length<=2?sel.find(s=>s.town===t).w+t:t;
 if(r[0]&&r[0][1]/tot>=.5)return {ja:tn(r[0][0]),en:wen};
 if(r[1]&&(r[0][1]+r[1][1])/tot>=.7&&new Set(sel.map(s=>s.w)).size===1)return {ja:r[0][0]+'・'+r[1][0],en:wen};
 const wd=[...new Set(sel.map(s=>s.w))];
 if(wd.length===1)return {ja:wd[0],en:WARD_EN[wd[0]]||wd[0]};
 const wA=sel[0].w,wB=sel.slice().reverse().find(s=>s.w!==wA).w;
 return {ja:wA+' — '+wB,en:(WARD_EN[wA]||'')+' — '+(WARD_EN[wB]||''),wards:wd.length};
}
function stats(d){const n=d.all.length,km=d.km,min=Math.round(km/4.5*60/5)*5,free=d.all.filter(s=>s.meta.fee==='free').length;
 const kmS=km<10?km.toFixed(1):Math.round(km);const parts=n>1?[TL(`${n} 处`,`${n} か所`,`${n} stops`)]:[];
 if(n>1&&km>15){const w=new Set(d.all.map(s=>s.w)).size;if(w>1)parts.push(TL(`分布在 ${w} 个区`,`${w} つの区`,`across ${w} wards`),TL('适合分几天去','数日に分けて','best over a few days'));}
 else if(n>1)parts.push(TL(`${kmS} 公里`,`${kmS} km`,`${kmS} km`),TL(`步行约 ${min} 分钟`,`徒歩約 ${min} 分`,`about ${min} min on foot`));
 if(free)parts.push(TL(`${free} 处免费`,`${free} か所無料`,`${free} free`));return parts;}

// ===== 7. 配色：有照片取照片色，没有用各主题预设 =====
const PRESET={art:{bg:'#16181d',ink:'#ece7dd',sub:'#a8a397',street:'#d9d3c6',streetA:.28,water:'#24405a',park:'#1f2a22',acc:'#e8553d',dark:true},
 culture:{bg:'#f1ece2',ink:'#1e2430',sub:'#5b5f68',street:'#1e2430',streetA:.5,water:'#a9c4d6',park:'#d9dfc9',acc:'#2f5d8a'},
 pilgrim:{bg:'#efe6d6',ink:'#2a1d14',sub:'#6b5a49',street:'#2a1d14',streetA:.42,water:'#9fb9c6',park:'#d3d6bb',acc:'#b33a24'},
 street:{bg:'#f4efe6',ink:'#22201c',sub:'#615c54',street:'#22201c',streetA:.62,water:'#a7c3d4',park:'#dfe2cf',acc:'#d0611e'},
 nature:{bg:'#e9ede4',ink:'#1d2a1f',sub:'#58655a',street:'#1d2a1f',streetA:.28,water:'#8fb7cc',park:'#b9cfa4',acc:'#b54a2c'},
 mixed:{bg:'#eeece8',ink:'#1c1c1e',sub:'#5d5d62',street:'#1c1c1e',streetA:.4,water:'#9dbcd1',park:'#d5dccb',acc:'#cf3f2a'}};
function palette(th,hero){const dark=th.main==='art';if(hero)return pal(hero,dark?'dark':'light');return {...PRESET[th.variant]||PRESET.mixed};}

// ===== 8. 各主题地图 =====
function drawMap(c,R,d,G,th,p,o={}){
 c.save();c.beginPath();c.rect(...R);c.clip();c.fillStyle=p.bg;c.fillRect(...R);const P=proj({walk:d.view,stops:[]},G,R[0],R[1],R[2],R[3],o.pad||.16,0);const v=th.variant,sub=th.sub;
 if(G.ras&&G.ras.length){const h=p.bg.replace('#',''),lum=h.length>=6?(parseInt(h.slice(0,2),16)*.3+parseInt(h.slice(2,4),16)*.59+parseInt(h.slice(4,6),16)*.11):200,dark=lum<110;c.save();c.globalAlpha=dark?.32:.55;c.globalCompositeOperation=dark?'screen':'multiply';c.filter=dark?'grayscale(1) invert(1) contrast(1.2)':'grayscale(1) contrast(1.15)';G.ras.forEach(t=>{const a=P(t.nw),b=P(t.se);c.drawImage(t.im,a[0],a[1],b[0]-a[0]+.6,b[1]-a[1]+.6);});c.restore();c.save();c.font='15px sans-serif';c.textAlign='right';c.fillStyle=p.ink;c.globalAlpha=.5;c.fillText('地図：地理院タイル',R[0]+R[2]-10,R[1]+R[3]-10);c.restore();}
 fillAll(c,P,G.sea,p.water);
 c.globalAlpha=v==='nature'?1:v==='art'?.8:.85;fillAll(c,P,G.green,v==='nature'?p.park:p.park);c.globalAlpha=1;
 fillAll(c,P,G.water,p.water);strokeAll(c,P,G.ww,p.water,v==='nature'||sub.water>.35?9:5);
 if(v==='pilgrim'||v==='culture'){c.save();c.globalAlpha=v==='pilgrim'?.55:.3;c.fillStyle=p.ink;G.pow.forEach(q0=>{const q=P(q0);c.fillRect(q[0]-3,q[1]-3,6,6);});c.restore();}if(v==='pilgrim'){c.globalAlpha=.7;fillAll(c,P,G.rel,p.ink);c.globalAlpha=1;}else if(v==='culture'||v==='mixed'){c.globalAlpha=.3;fillAll(c,P,G.rel,p.acc);c.globalAlpha=1;}else if(v!=='art'){c.globalAlpha=.18;fillAll(c,P,G.rel,p.ink);c.globalAlpha=1;}
 const hero=o.dev&&(o.dev.contour||o.dev.river||o.dev.rings);
 if(G.bld.length&&!(o.dev&&o.dev.contour)){c.globalAlpha=(v==='art'?.16:.1)*(hero?.45:1);fillAll(c,P,G.bld,p.ink);c.globalAlpha=1;}
 const sA=p.streetA*(v==='nature'?.6:v==='mixed'?.0:1)*(hero?.5:1);
 c.save();c.globalAlpha=sA;strokeAll(c,P,G.road.foot,p.street,v==='street'?.9:.5);strokeAll(c,P,G.road.minor,p.street,v==='street'?1.6:1.1);c.restore();
 c.save();c.globalAlpha=Math.max(p.streetA,.35)*(v==='nature'?.7:1)*(hero?.6:1);strokeAll(c,P,G.road.major,p.street,v==='street'||v==='mixed'?3.2:2.4);c.restore();
 if(v==='culture'||v==='mixed'||v==='street'){c.save();c.globalAlpha=.75;strokeAll(c,P,G.rail,p.ink,3.4,'butt');c.setLineDash([10,10]);strokeAll(c,P,G.rail,p.bg,1.8,'butt');c.restore();}
 else{c.save();c.globalAlpha=.4;strokeAll(c,P,G.rail,p.ink,1.6);c.restore();}
 strokeAll(c,P,G.tram,'#d9507a',5);
 Object.entries(G.stopfp).forEach(([k,poly])=>{if(v==='art'||v==='pilgrim'||sub.modern>.3||sub.contemp>.3){path(c,P,poly);c.fillStyle=p.acc;c.globalAlpha=.85;c.fill();c.globalAlpha=1;}});
 // 招牌画法：等高线、主河、都电
 if(o.dev&&o.dev.contour&&d.contour){c.save();d.contour.segs.forEach(([lev,L,idx])=>{c.strokeStyle=p.dark?'rgba(255,236,210,'+(idx?.8:.4)+')':'rgba(120,76,40,'+(idx?.9:.5)+')';c.lineWidth=idx?2.2:1.1;c.beginPath();L.forEach(([a,b])=>{const q=P(a),r=P(b);c.moveTo(q[0],q[1]);c.lineTo(r[0],r[1]);});c.stroke();});c.restore();}
 if(o.dev&&o.dev.river){fillAll(c,P,G.water,p.water);strokeAll(c,P,G.ww,p.water,14);}
 if(o.dev&&o.dev.tram&&G.tram.length){strokeAll(c,P,G.tram,p.bg,13);strokeAll(c,P,G.tram,'#d9507a',8);}
 // 路线
 const rs=o.rstyle;if(d.walk.length>1){if(rs===1){c.setLineDash([1,12]);strokeAll(c,P,[d.walk],p.acc,9);c.setLineDash([]);}else if(rs===2){strokeAll(c,P,[d.walk],p.acc,12);strokeAll(c,P,[d.walk],p.bg,5);}else{strokeAll(c,P,[d.walk],p.bg,15);strokeAll(c,P,[d.walk],p.acc,v==='mixed'?9:7);}
  if(!d.real){/* 直线兜底时不加说明，线就是示意 */}}
 // 距离圈：以分量最重的那一处为圆心，每 250 m 一圈
 if(o.dev&&o.dev.rings){const a=d.stops.slice().sort((x,y)=>y.score-x.score)[0],O=P(a.p);c.save();c.strokeStyle=p.ink;c.fillStyle=p.ink;c.globalAlpha=.7;c.setLineDash([2,7]);c.lineWidth=1.6;c.font=`600 16px ${F.ar}`;c.textAlign='left';c.textBaseline='alphabetic';
  const far=Math.max(...d.stops.map(s=>hav(a.p,s.p)))*1000,stp=far>1600?500:250;for(let m=stp;m<=Math.max(stp*2,far+stp);m+=stp){const r=m/P.mpp;c.beginPath();c.arc(O[0],O[1],r,0,7);c.stroke();c.fillText(m>=1000?(m/1000)+' km':m+' m',O[0]+r*.707+6,O[1]-r*.707);}c.restore();}
 // 站点：级别定大小，双题/漫游按类别上色
 const used=(o.used||[]).slice(),many=d.stops.length>8;
 d.stops.forEach((s,i)=>{const q=P(s.p),r=s.t===1?17:s.t===2?14:11;const col=(th.mode!=='pure'&&s.c3!==th.main)?CATCOL[s.c3]:p.acc;
  c.fillStyle=col;c.beginPath();c.arc(q[0],q[1],r,0,7);c.fill();c.strokeStyle=p.bg;c.lineWidth=3;c.stroke();c.fillStyle=p.bg;c.font=`700 ${s.t===3?13:16}px ${F.ar}`;c.textAlign='center';c.textBaseline='middle';c.fillText(s.no,q[0],q[1]+1);
  if(many&&s.t===3)return;const fs=s.t===1?24:s.t===2?20:17;c.font=`${s.t===1?900:700} ${fs}px ${F.zen}`;const tx=s.short,w=c.measureText(tx).width,h=fs+4;const [x0,y0]=placeLabel(q,w,h,R,used,r+8);
  c.textAlign='left';c.textBaseline='top';c.lineWidth=7;c.strokeStyle=p.bg;c.lineJoin='round';c.strokeText(tx,x0,y0);c.fillStyle=s.closed?p.sub:p.ink;c.fillText(tx,x0,y0);});
 // 离群点：边上画箭头＋距离
 (d.out||[]).forEach(s=>{const ctr=[R[0]+R[2]/2,R[1]+R[3]/2],q=P(s.p);let ang=Math.atan2(q[1]-ctr[1],q[0]-ctr[0]);const ex=Math.cos(ang),ey=Math.sin(ang);const k=Math.min((R[2]/2-46)/Math.abs(ex||1e-9),(R[3]/2-46)/Math.abs(ey||1e-9));const ax=ctr[0]+ex*k,ay=ctr[1]+ey*k;
  c.save();c.translate(ax,ay);c.rotate(ang);c.fillStyle=p.ink;c.beginPath();c.moveTo(14,0);c.lineTo(-8,-10);c.lineTo(-8,10);c.closePath();c.fill();c.restore();
  const km=hav(d.walk[d.walk.length-1]||d.stops[0].p,s.p);c.font=`700 18px ${F.zen}`;const tx=`${s.no} ${s.short}  ${km.toFixed(1)} km`,w=c.measureText(tx).width;const lx=Math.min(Math.max(ax-w/2,R[0]+12),R[0]+R[2]-w-12),ly=Math.min(Math.max(ay+(ey>0?-44:22),R[1]+10),R[1]+R[3]-30);
  c.textAlign='left';c.textBaseline='top';c.lineWidth=6;c.strokeStyle=p.bg;c.strokeText(tx,lx,ly);c.fillStyle=p.ink;c.fillText(tx,lx,ly);});
 c.restore();return P;}

// ===== 9. 文字块、页脚 =====
function infoAuto(c,d,x,y,p,size,maxW){c.save();c.textAlign='left';c.textBaseline='alphabetic';c.fillStyle=p.ink;let s=size;do{c.font=`900 ${s}px ${F.old}`;s-=4;}while(c.measureText(d.title.ja).width>maxW&&s>44);c.fillText(d.title.ja,x,y);
 c.font=`600 22px ${F.ar}`;c.fillStyle=p.acc;var en=(d.title.en||'').toUpperCase()+'   '+(d.th.main==='mixed'?TL('城市漫游','街歩き','CITY WALK'):TH[d.th.main][LANG]).toUpperCase();{let fs2=22;while(c.measureText(en).width>maxW&&fs2>14){fs2--;c.font=`600 ${fs2}px ${F.ar}`;}}c.fillText(en,x,y+44);
 c.fillStyle=p.ink;c.font=`500 23px ${F.sans}`;const SEP=LANG==='en'?' · ':'　';let sl='',sy=y+88;stats(d).forEach(t=>{const nx=sl?sl+SEP+t:t;if(c.measureText(nx).width>maxW&&sl){c.fillText(sl,x,sy);sy+=32;sl=t;}else sl=nx;});c.fillText(sl,x,sy);
 {let e2=c.font;c.font=`600 22px ${F.ar}`;}
 let yy=sy+40,line=[],lw=0;const segs=d.all.map((st,i)=>({t:`${st.no} ${st.short}${st.closed?TL('（已停开）','（公開終了）',' (closed)'):''}`,b:st.t===1}));
 const fs=d.all.length>8?17:19;const flush=()=>{let xx=x;line.forEach(sg=>{c.font=`${sg.b?700:400} ${fs}px ${F.serif}`;c.fillStyle=sg.b?p.ink:p.sub;c.fillText(sg.t,xx,yy);xx+=c.measureText(sg.t+'　·　').width;});line=[];lw=0;yy+=fs+9;};
 segs.forEach(sg=>{c.font=`${sg.b?700:400} ${fs}px ${F.serif}`;const w=c.measureText(sg.t+'　·　').width;if(lw+w>maxW&&line.length)flush();line.push(sg);lw+=w;});if(line.length)flush();
 const same=d.all.filter(s=>s.same&&s.t<=2).slice(0,2);c.font=`400 15px ${F.sans}`;c.fillStyle=p.sub;same.forEach(s=>{const t=`${s.no} ${s.same}`;c.fillText(t.length>60?t.slice(0,58)+'…':t,x,yy);yy+=22;});
 c.restore();return yy;}
function footerAuto(c,d,ink){c.save();c.strokeStyle=ink;c.globalAlpha=.5;c.lineWidth=1;c.beginPath();c.moveTo(MG,FOOT);c.lineTo(Wd-MG,FOOT);c.stroke();c.globalAlpha=1;
 c.fillStyle=ink;c.textAlign='left';c.textBaseline='alphabetic';c.font=`700 20px ${F.ar}`;c.fillText('EDO RAMBLE',MG,FOOT+46);c.globalAlpha=.7;c.font=`500 18px ${F.zen}`;c.fillText(TL('江戸散歩　我的路线','江戸散歩　マイルート','江戸散歩　MY WALK'),MG+150,FOOT+46);c.globalAlpha=1;
 qr(c,d.url,Wd-MG-64,FOOT+12,64,ink,null);c.restore();}
function capLine(s){const cp=s.meta.cap&&s.meta.cap[LI];return TL('照片：','写真：','Photo: ')+(cp&&cp.length<46?cp:s.name);}

// ===== 10. 版式 =====
function L_map(c,d,G,I,p,o){c.fillStyle=p.bg;c.fillRect(0,0,Wd,Ht);const MH=1000;let used=[],box=null;
 if(I.hero){const w=I.hero.width>=I.hero.height?300:220,h=w*I.hero.height/I.hero.width;box=[o.side?MG:Wd-MG-w,MH-h-34,w,h];used=[[box[0]-14,box[1]-14,w+28,h+28]];}
 drawMap(c,[0,0,Wd,MH],d,G,d.th,p,{used,rstyle:o.rstyle,pad:.14,dev:o.dev});if(box){frame(c,I.hero,box[0],box[1],box[2],box[3],p,10);}
 const end=infoAuto(c,d,MG,MH+104,p,104,Wd-2*MG);if(box){c.fillStyle=p.sub;c.font=`400 15px ${F.sans}`;c.textAlign=o.side?'left':'right';c.fillText(capLine(d.hero),o.side?MG:Wd-MG,MH-10);}footerAuto(c,d,p.ink);}
function L_fuse(c,d,G,I,p,o){c.fillStyle=p.bg;c.fillRect(0,0,Wd,Ht);const MH=960,im=I.hero;const pw=im.width>=im.height?540:400,ph=pw*im.height/im.width,px=o.side?Wd-MG-pw:MG,py=Math.min(MH-140,FOOT-40-ph);
 drawMap(c,[0,0,Wd,MH],d,G,d.th,p,{used:[[px-12,py-12,pw+24,ph+24]],rstyle:o.rstyle,pad:.16,dev:o.dev});frame(c,im,px,py,pw,ph,p,12);
 const tx=o.side?MG:px+pw+44,tw=Wd-2*MG-pw-44;infoAuto(c,d,tx,MH+100,p,96,tw);c.fillStyle=p.sub;c.font=`400 15px ${F.sans}`;c.textAlign='left';c.fillText(capLine(d.hero),px,py+ph+34);footerAuto(c,d,p.ink);}
function L_photo(c,d,G,I,p,o){c.fillStyle=p.bg;c.fillRect(0,0,Wd,Ht);const im=I.hero;
 if(im.height>im.width*1.1){// 竖图：照片左列，右侧文字，下方地图
  const ph=760,pw=ph*im.width/im.height;c.drawImage(im,MG,MG,pw,ph);const tx=MG+pw+40,tw=Wd-MG-tx;const end=infoAuto(c,d,tx,MG+110,p,90,tw);
  const R=[MG,MG+ph+40,Wd-2*MG,FOOT-24-(MG+ph+40)];drawMap(c,R,d,G,d.th,p,{rstyle:o.rstyle,pad:.1,dev:o.dev});c.strokeStyle=p.ink;c.globalAlpha=.4;c.lineWidth=1;c.strokeRect(...R);c.globalAlpha=1;
  c.fillStyle=p.sub;c.font=`400 15px ${F.sans}`;c.textAlign='left';c.fillText(capLine(d.hero),tx,MG+ph-4);footerAuto(c,d,p.ink);return;}
 const ph0=Math.min(640,Wd*im.height/im.width),pw=ph0*im.width/im.height,pt=pw<Wd-2?MG/2:0;c.drawImage(im,(Wd-pw)/2,pt,pw,ph0);const ph=pt+ph0;
 const end=infoAuto(c,d,MG,ph+124,p,100,Wd-2*MG);const R=[MG,end+24,Wd-2*MG,FOOT-24-(end+24)];let used=[];const i2=I.second;let w2=0,h2=0;
 if(i2&&R[3]>260){w2=i2.width>=i2.height?280:200;h2=w2*i2.height/i2.width;if(h2>R[3]-40){h2=R[3]-40;w2=h2*i2.width/i2.height;}used=[[R[0]+(o.side?0:R[2]-w2-24),R[1]+R[3]-h2-24,w2+24,h2+24]];}
 drawMap(c,R,d,G,d.th,p,{used,rstyle:o.rstyle,pad:.1,dev:o.dev});c.strokeStyle=p.ink;c.globalAlpha=.4;c.lineWidth=1;c.strokeRect(...R);c.globalAlpha=1;
 if(w2)frame(c,i2,o.side?R[0]+10:R[0]+R[2]-w2-10,R[1]+R[3]-h2-10,w2,h2,p,10);
 c.fillStyle=p.sub;c.font=`400 15px ${F.sans}`;c.textAlign='right';c.fillText(capLine(d.hero),Wd-MG,ph+34);footerAuto(c,d,p.ink);}
function L_card(c,d,G,I,p,o){c.fillStyle=p.bg;c.fillRect(0,0,Wd,Ht);const s=d.all[0];
 if(I.hero){const im=I.hero;const [w,h]=fitBox(im,Wd-2*MG,700);c.drawImage(im,(Wd-w)/2,MG,w,h);const y=MG+h;const end=infoAuto(c,d,MG,y+120,p,96,Wd-2*MG);
  const R=[MG,end+20,Wd-2*MG,FOOT-24-(end+20)];if(R[3]>200){drawMap(c,R,d,G,d.th,p,{rstyle:o.rstyle,pad:.05,dev:o.dev});c.strokeStyle=p.ink;c.globalAlpha=.4;c.strokeRect(...R);c.globalAlpha=1;}
  c.fillStyle=p.sub;c.font=`400 15px ${F.sans}`;c.textAlign='right';c.fillText(capLine(s),Wd-MG,y+34);}
 else{drawMap(c,[0,0,Wd,1000],d,G,d.th,p,{rstyle:o.rstyle,pad:.05,dev:o.dev});infoAuto(c,d,MG,1104,p,100,Wd-2*MG);}
 footerAuto(c,d,p.ink);}
function L_iso(c,d,G,I,p0,o){const BG='#0f1a2a',CR='#efe8da',BR='#e0603f';c.fillStyle=BG;c.fillRect(0,0,Wd,Ht);
 const P0=proj({walk:d.view,stops:[]},G,0,40,1080,1100,.18);const k=1/P0.mpp*1.2;const Q=iso(P0,-.6,.6);c.save();c.beginPath();c.rect(0,0,Wd,1000);c.clip();
 const gnd=(arr,col)=>{c.fillStyle=col;c.beginPath();arr.forEach(poly=>{poly.forEach((q0,i)=>{const q=Q(q0);i?c.lineTo(q[0],q[1]):c.moveTo(q[0],q[1]);});c.closePath();});c.fill('evenodd');};
 gnd(G.sea,'#1d3553');gnd(G.green,'#16301f');gnd(G.water,'#1d3553');c.strokeStyle='#2d4563';c.lineWidth=2;c.beginPath();G.road.major.concat(G.road.minor).forEach(l=>l.forEach((q0,i)=>{const q=Q(q0);i?c.lineTo(q[0],q[1]):c.moveTo(q[0],q[1]);}));c.stroke();
 c.strokeStyle=BR;c.lineWidth=6;c.lineJoin='round';c.beginPath();d.walk.forEach((q0,i)=>{const q=Q(q0);i?c.lineTo(q[0],q[1]):c.moveTo(q[0],q[1]);});c.stroke();
 const hot=new Set(Object.values(G.stopfp).map(q=>JSON.stringify(q[0])));const B=G.bld.map((poly,i)=>{const h=(G.ht[i]||9)*k;const base=poly.map(q=>Q(q));return{base,h,cy:base.reduce((a,q)=>a+q[1],0)/base.length,hot:hot.has(JSON.stringify(poly[0]))};}).filter(b=>b.base.length>2&&b.cy>-200&&b.cy<1300).sort((a,b)=>a.cy-b.cy);
 B.forEach(b=>{for(let i=0;i<b.base.length-1;i++){const a=b.base[i],e=b.base[i+1];c.fillStyle=(e[1]-a[1])>0?(b.hot?'#a8432c':'#33465f'):(b.hot?'#7e3020':'#243549');c.beginPath();c.moveTo(a[0],a[1]);c.lineTo(e[0],e[1]);c.lineTo(e[0],e[1]-b.h);c.lineTo(a[0],a[1]-b.h);c.closePath();c.fill();}
  c.fillStyle=b.hot?BR:'#4a5f7b';c.beginPath();b.base.forEach((q,i)=>i?c.lineTo(q[0],q[1]-b.h):c.moveTo(q[0],q[1]-b.h));c.closePath();c.fill();});c.restore();
 const used=[];d.stops.forEach(s=>{const q=Q(s.p);c.font=`700 20px ${F.zen}`;const tx=`${s.no}  ${s.short}`,w=c.measureText(tx).width+18,h=32;const [x0,y0]=placeLabel([q[0],q[1]-80],w,h,[0,0,Wd,980],used,4);
  c.strokeStyle=CR;c.lineWidth=1;c.beginPath();c.moveTo(q[0],q[1]);c.lineTo(x0+w/2,y0+h);c.stroke();c.fillStyle=CR;c.beginPath();c.arc(q[0],q[1],4,0,7);c.fill();c.fillStyle=BG;c.fillRect(x0,y0,w,h);c.strokeStyle=CR;c.strokeRect(x0,y0,w,h);c.fillStyle=CR;c.textAlign='left';c.textBaseline='middle';c.fillText(tx,x0+9,y0+h/2+1);});
 infoAuto(c,d,MG,1100,{bg:BG,ink:CR,sub:'#9fb0c4',acc:BR},104,Wd-2*MG);footerAuto(c,d,CR);}

// 竖排大字＋照片＋地图（参照浅草那张）
function L_vert(c,d,G,I,p,o){c.fillStyle=p.bg;c.fillRect(0,0,Wd,Ht);const im=I.hero,jt=d.title.ja.replace(/[・ ].*$/,'');const col=jt.length<=2?250:jt.length<=3?200:160;
 const pw=Wd-MG-col-20,ph=Math.min(620,pw*im.height/im.width),pw2=ph*im.width/im.height;c.drawImage(im,Wd-MG-pw2,MG,pw2,ph);
 let fs=Math.min(col*.85,(FOOT-2*MG-360)/jt.length/1.02);c.fillStyle=p.ink;c.font=`900 ${fs}px ${F.old}`;c.textAlign='center';c.textBaseline='top';vtext(c,jt,MG+col/2-10,MG-6,fs,1.02);
 const R=[Wd-MG-pw,MG+ph+28,pw,FOOT-24-(MG+ph+28)];let used=[];let w2=0,h2=0;if(I.second&&R[3]>300){w2=I.second.width>=I.second.height?240:170;h2=w2*I.second.height/I.second.width;used=[[R[0]-10,R[1]+R[3]-h2-20,w2+20,h2+20]];}
 drawMap(c,R,d,G,d.th,p,{used,rstyle:o.rstyle,pad:.08,dev:o.dev});if(w2)frame(c,I.second,R[0],R[1]+R[3]-h2-10,w2,h2,p,10);
 const tx=MG,ty=MG+jt.length*fs*1.02+40;c.save();c.textAlign='left';c.textBaseline='alphabetic';c.fillStyle=p.acc;c.font=`600 20px ${F.ar}`;(d.title.en||'').toUpperCase().split(/\s*[·—]\s*/).forEach((t,i)=>c.fillText(t,tx,ty+i*26));
 c.fillStyle=p.sub;c.font=`400 17px ${F.ar}`;let yy=ty+70;stats(d).forEach(t=>{c.fillText(t,tx,yy);yy+=24;});
 c.fillStyle=p.ink;yy+=14;const fsz=d.all.length>8?15:17;d.all.forEach(st=>{c.font=`${st.t===1?700:400} ${fsz}px ${F.serif}`;let t=`${st.no}  ${st.short}`;while(c.measureText(t).width>col-6&&t.length>4)t=t.slice(0,-2)+'…';if(yy<FOOT-30)c.fillText(t,tx,yy);yy+=fsz+10;});c.restore();
 c.fillStyle=p.sub;c.font=`400 15px ${F.sans}`;c.textAlign='right';c.fillText(capLine(d.hero),Wd-MG,MG+ph+20);footerAuto(c,d,p.ink);}
// 满版照片＋圆形地图（参照两国那张）
function L_medal(c,d,G,I,p,o){c.fillStyle=p.bg;c.fillRect(0,0,Wd,Ht);const im=I.hero,ph=Math.min(720,Wd*im.height/im.width),pw=ph*im.width/im.height;c.drawImage(im,(Wd-pw)/2,0,pw,ph);
 const R0=Math.min(250,(FOOT-ph)/2+40),cx=o.side?MG+R0+10:Wd-MG-R0-10,cy=ph+R0*.55;c.save();c.beginPath();c.arc(cx,cy,R0,0,7);c.clip();drawMap(c,[cx-R0,cy-R0,2*R0,2*R0],d,G,d.th,p,{rstyle:o.rstyle,pad:.12,dev:o.dev});c.restore();
 c.strokeStyle=p.ink;c.lineWidth=3;c.beginPath();c.arc(cx,cy,R0+8,0,7);c.stroke();c.lineWidth=1;c.beginPath();c.arc(cx,cy,R0+16,0,7);c.stroke();
 const tx=o.side?cx+R0+50:MG,tw=Wd-2*MG-2*R0-70;infoAuto(c,d,tx,ph+130,p,100,tw);c.fillStyle=p.sub;c.font=`400 15px ${F.sans}`;c.textAlign=o.side?'right':'left';c.fillText(capLine(d.hero),o.side?Wd-MG:MG,ph+32);footerAuto(c,d,p.ink);}

// ===== 11. 主流程 =====
(async()=>{try{
 const say=t=>{const m=document.getElementById('msg');if(m)m.textContent=t;};const V=+(QS.get('v')||0);
 say(TL('正在读景点资料……','スポット情報を読み込み中…','Reading your spots…'));
 const {sel,dropped}=await prepare();if(!sel.length)throw new Error('nothing');
 sel.forEach((s,i)=>{s.no=i+1;const nm=s.name;{const lim=LANG==='en'?28:12;let t=nm.replace(/\s*[（(].*$/,'');if(t.length>lim){t=LANG==='en'?t.slice(0,lim).replace(/\s+\S*$/,'')+'…':t.slice(0,lim-1)+'…';}s.short=t;}});
 const th=theme(sel),sp=space(sel),h=hash(sel.map(s=>s.key).join('|'));
 say(TL('正在算步行路线……','徒歩ルートを計算中…','Working out the walking route…'));
 const wl=await walkLine(sp.main);const d={stops:sp.main,out:sp.out,all:sel,walk:wl.walk,real:wl.real,km:wl.km+(sp.out.length?0:0),th,loop:sp.loop,dropped};
 {const pts=d.walk.concat(d.stops.map(s=>s.p));const cx=(Math.min(...pts.map(q=>q[0]))+Math.max(...pts.map(q=>q[0])))/2,cy=(Math.min(...pts.map(q=>q[1]))+Math.max(...pts.map(q=>q[1])))/2;const ex=n1=>[[cx-n1*1.1,cy-n1*.9],[cx+n1*1.1,cy+n1*.9]];d.view=pts.concat(ex(sel.length===1?.0035:.0028));}
 d.title=titleOf(sp.main.length?sp.main:sel);d.url=location.origin+'/edo-ramble-map/?lang='+LANG+'#fav='+sel.map(s=>encodeURIComponent(s.key)).join(',');
 // 照片：先看构建时的分级（3 招牌、2 能代表、1 只当小图、0 不用），再看分量和主题
 const gr=f=>f[4]===undefined||f[4]<0?2:f[4];
 const cands=sel.filter(s=>s.meta.ph&&s.meta.ph.length&&gr(s.meta.ph[0])>=1).map(s=>{const f=s.meta.ph[0],g=gr(f);return {s,f,g,v:s.score*(1+g*1.5)*(1+f[3]/300)*(s.c3===th.main?1.3:1)};}).sort((a,b)=>b.v-a.v);
 const big=cands.filter(x=>x.g>=2),small=cands.filter(x=>!big.includes(x)||big.indexOf(x)>0);
 const I={};if(big[0]){I.hero=await loadImg(photoURL(big[0].f[0]));d.hero=big[0].s;d.heroG=big[0].g;}
 const sec=cands.find(x=>x!==big[0]&&x.g>=1);if(sec){I.second=await loadImg(photoURL(sec.f[0]));d.second=sec.s;}
 if(!I.hero&&I.second&&sec.g>=2){I.hero=I.second;I.second=null;d.hero=d.second;}
 // 版式：先列出合适的几种，再按这组景点算出的数在前两种里轮换，免得雷同
 const n=sel.length,hero=d.hero,land=I.hero&&I.hero.width>=I.hero.height*1.15;let E=[];
 if(n===1)E=['card'];
 else if(!I.hero)E=['map'];
 else{
  if(sp.span<=1.6&&d.heroG===3&&n<=6&&land)E.push('medal');
  if((th.variant==='pilgrim'||th.variant==='culture')&&hero.t===1&&n<=7&&land)E.push('vert');
  if(n<=5&&(th.main==='art'||th.variant==='street'||d.heroG===3))E.push('photo');
  if(th.mode==='duo'||(n>=3&&n<=6))E.push('fuse');
  if(n>=7||sp.span>4||th.mode==='mixed'||th.main==='nature')E.unshift('map');
  if(!E.length)E=['fuse'];}
 let L;
 say(TL('正在取这一带的地图……','この辺りの地図を取得中…','Fetching the map of this area…'));
 const G=await tiles(d,sp.span,true);
 say(TL('正在画海报……','ポスターを描いています…','Drawing your poster…'));
 {const pt=placeTitle(sp.main.length?sp.main:sel,G);if(pt)d.title=pt;}
 // 高楼区：立体地图（参照丸の内那张）
 if(G.bld.length>200&&n>1&&sp.span<2.2){let nb=0,tall=0;G.bld.forEach((b,i)=>{const q=b[0];if(sp.main.some(s=>Math.abs(s.p[0]-q[0])<.004&&Math.abs(s.p[1]-q[1])<.0032)){nb++;if(G.ht[i]>=45)tall++;}});if(nb>50&&tall/nb>=.12&&tall>=15)E.unshift('iso');d.tallRatio=nb?tall/nb:0;}
 L=E[0]==="iso"||E[0]==="map"&&(n>=7||sp.span>4)?E[0]:E[((h>>>3)+V)%E.length];
 // 招牌画法：按主题和地形自动挑
 const dev={};const tot=sel.reduce((a,s)=>a+s.score,0),top=Math.max(...sp.main.map(s=>s.score));
 if(th.sub.slope>.2||th.main==='nature'){d.contour=await contours(d.view);if(d.contour&&d.contour.range>=8)dev.contour=true;}
 if(th.sub.water>.5&&!dev.contour&&G.ww.length+G.water.length>3)dev.river=true;
 if(G.tram.length)dev.tram=true;
 if(!dev.contour&&sp.main.length>=3&&top/tot>=.35&&sp.span<3)dev.rings=true;
 const p=palette(th,I.hero);const o={side:(h+V)&1,rstyle:((h>>1)+V)%3,dev};
 const ALL=JSON.stringify(d.title)+sel.map(s=>s.short+s.name+(s.same||'')).join('')+stats(d).join('')+'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZōūĀĒĪŌŪāēī–·—:,（）()照片写真城市漫游街歩き我的路线マイルート已停开公開終了艺术人文历史自然庭园アート歴史文化庭園処か所无料免费公里分钟徒歩約步行';
 await Promise.all([['900',F.old],['400',F.serif],['700',F.serif],['500',F.sans],['400',F.sans],['600',F.ar],['700',F.ar],['900',F.zen],['700',F.zen],['500',F.zen]].map(([w,f])=>Promise.race([document.fonts.load(`${w} 40px ${f}`,ALL),new Promise(r=>setTimeout(r,2500))])));
 const cv=document.getElementById('out');cv.width=1080;cv.height=1440;const c=cv.getContext('2d');
 ({map:L_map,fuse:L_fuse,photo:L_photo,card:L_card,iso:L_iso,vert:L_vert,medal:L_medal})[L](c,d,G,I,p,o);
 window.__poster={tall:d.tallRatio,dev:Object.keys(dev).join('+'),E:E.join('/'),heroG:d.heroG,layout:L,theme:th,span:sp.span,out:sp.out.length,tiles:G.tiles,missing:G.missing,real:wl.real,hero:hero&&hero.key,dropped};
 document.title=TL(d.title.ja+' 散步海报',d.title.ja+' 散歩ポスター',(d.title.en||d.title.ja)+' walk poster')+' · EDO RAMBLE';
 const url=cv.toDataURL('image/png');const img=document.getElementById('img');img.src=url;img.alt=document.title;document.getElementById('msg').style.display='none';document.body.dataset.done='1';
 document.getElementById('routes').style.display='none';
 [['back',TL('← 回地图','← 地図へ戻る','← Back to map')],['save',TL('保存海报','ポスターを保存','Save poster')],['tip0',TL('手机上也可以长按图片保存','スマホでは画像を長押しして保存できます','On a phone you can also long-press the image to save')],['tip',TL('海报在你的浏览器里现画，不上传任何东西。','ポスターはこのブラウザの中で描いています。何も送信しません。','This poster is drawn right here in your browser. Nothing is uploaded.')]].forEach(([id,t])=>document.getElementById(id).textContent=t);
 document.getElementById('back').href='../?lang='+LANG+'#fav='+sel.map(s=>encodeURIComponent(s.key)).join(',');
 if(dropped)document.getElementById('tip').textContent+=TL(`　选了 ${n+dropped} 处，海报只放分量最重的 12 处。`,`　${n+dropped} か所のうち、重要な 12 か所だけ載せています。`,` You picked ${n+dropped}; the poster shows the 12 most notable.`);
 {const nb=document.createElement('a');nb.id='again';nb.textContent=TL('换一种排法','別のレイアウト','Try another layout');const q=location.search.replace(/([?&])v=\d+&?/,'$1').replace(/[?&]$/,'');nb.href=location.pathname+q+(q?'&':'?')+'v='+(V+1);document.getElementById('save').after(nb);}
 const btn=document.getElementById('save');btn.disabled=false;btn.onclick=()=>cv.toBlob(async b=>{const f=new File([b],'edo-ramble-my-walk.png',{type:'image/png'});
  if(navigator.canShare&&navigator.canShare({files:[f]})){try{await navigator.share({files:[f],title:'EDO RAMBLE'});return;}catch(e){}}
  const a=document.createElement('a');a.href=URL.createObjectURL(b);a.download=f.name;document.body.appendChild(a);a.click();a.remove();},'image/png');
}catch(e){console.error(e);document.title='err '+e.message;document.getElementById('msg').textContent=TL('这张海报没画出来，请刷新再试。','ポスターを描けませんでした。再読み込みしてください。','The poster could not be drawn. Please reload.');}})();
})();
