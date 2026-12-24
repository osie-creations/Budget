/* shared data logic, generated from the classic app */
/* ---------- pure logic (also run under Node for testing) ---------- */
var PALETTE=['#3E9E57','#F2A93B','#4BA3E3','#E5739B','#8E6FD6','#2BA99A','#C9A227','#7CB342','#E07A4F','#5C8DD6','#A1887F','#26A69A'];
/* Starter set: [id, name, monthly budget, regular expenses [name, amount]] */
var DEFAULT_CATS=[['groceries','Groceries',0,[]],['eating','Eating Out',0,[]],['bills','Bills and Fees',0,[]],['fun','Fun Money',0,[]],['gifts','Gifts',0,[]],['clothes','Clothes',0,[]],['toiletries','Toiletries and Supplies',0,[]],['exercise','Exercise Things',0,[]],['car','Car Fund',0,[]],['travel','Travel Fund',0,[]],['blessings','Blessings Fund',0,[]],['giving','Giving',0,[]]];
function freshSettings(){ var s={cats:[],defaults:{},overrides:{},rules:{},items:{},sampleBudgets:false,v:2};
  DEFAULT_CATS.forEach(function(c,i){ s.cats.push({id:c[0],name:c[1],color:PALETTE[i%PALETTE.length]}); s.defaults[c[0]]=c[2];
    s.items[c[0]]=c[3].map(function(it,k){return {id:c[0]+k,name:it[0],amt:it[1]}}) }); return s }
function norm(s){return String(s).toUpperCase().replace(/[^A-Z0-9]/g,'')}
function itemMatch(desc,name){var k=norm(name); return k.length>=3&&norm(desc).indexOf(k)>=0}
function round2(n){return Math.round(n*100)/100}
function parseCSV(text,delim){
  text=String(text).replace(/^﻿/,'');
  if(!delim){ var head=text.split(/\r?\n/).slice(0,6).join('\n'),sc=(head.match(/;/g)||[]).length,cm=(head.match(/,/g)||[]).length,tb=(head.match(/\t/g)||[]).length; delim=tb>sc&&tb>cm?'\t':sc>cm?';':',' }
  var rows=[],row=[],cur='',q=false;
  for(var i=0;i<text.length;i++){var ch=text[i];
    if(q){ if(ch==='"'){ if(text[i+1]==='"'){cur+='"';i++} else q=false } else cur+=ch }
    else if(ch==='"') q=true;
    else if(ch===delim){row.push(cur);cur=''}
    else if(ch==='\n'||ch==='\r'){ if(ch==='\r'&&text[i+1]==='\n') i++; row.push(cur);cur=''; if(row.some(function(c){return c.trim()!==''})) rows.push(row); row=[] }
    else cur+=ch }
  row.push(cur); if(row.some(function(c){return c.trim()!==''})) rows.push(row);
  return rows }
function fold(s){return String(s==null?'':s).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g,'').replace(/\s+/g,' ').trim()}
var MONTHS={jan:1,ene:1,feb:2,mar:3,apr:4,abr:4,may:5,jun:6,jul:7,aug:8,ago:8,sep:9,set:9,oct:10,nov:11,dec:12,dic:12};
function dateParts(s){ s=String(s==null?'':s).trim(); var f=fold(s),m=s.match(/^(\d{4})[-\/.](\d{1,2})[-\/.](\d{1,2})/); if(m) return {iso:m[1]+'-'+pad(m[2])+'-'+pad(m[3])};
  m=s.match(/^(\d{1,2})[\/.-](\d{1,2})[\/.-](\d{2,4})(?!\d)/); if(m) return {a:+m[1],b:+m[2],y:m[3].length===2?'20'+m[3]:m[3]};
  m=f.match(/^(\d{1,2})(?: de)?[ -]([a-z]{3})[a-z]*\.?(?: de)?[ ,-]+(\d{4})/); if(m&&MONTHS[m[2]]) return {iso:m[3]+'-'+pad(MONTHS[m[2]])+'-'+pad(m[1])};
  m=f.match(/^([a-z]{3})[a-z]*\.? (\d{1,2}),? (\d{4})/); if(m&&MONTHS[m[1]]) return {iso:m[3]+'-'+pad(MONTHS[m[1]])+'-'+pad(m[2])};
  return null }
function isoDate(s,dayFirst){ var p=dateParts(s); if(!p) return null; if(p.iso) return p.iso; var mo=dayFirst?p.b:p.a,d=dayFirst?p.a:p.b; if(mo<1||mo>12||d<1||d>31) return null; return p.y+'-'+pad(mo)+'-'+pad(d) }
function pad(n){return String(n).padStart(2,'0')}
function money(s){ s=String(s==null?'':s).trim(); if(!s) return null; var bare=s.replace(/[$\s]|USD/g,''),neg=/^\(.*\)$/.test(bare)||/^-|-$/.test(bare);
  var t=bare.replace(/[^0-9.,]/g,''); if(!/\d/.test(t)) return null; var lc=t.lastIndexOf(','),ld=t.lastIndexOf('.');
  if(lc>ld&&t.length-lc-1<=2) t=t.replace(/\./g,'').replace(',','.'); else t=t.replace(/,/g,'');
  var n=parseFloat(t); if(isNaN(n)) return null; return neg?-n:n }
var HDR={dateTx:['transaction date','fecha de transaccion','fecha de la transaccion','fecha de operacion','fecha de compra','trans date','trans. date'],
  date:['date','fecha'],desc:['description','descripcion','payee','merchant','comercio','concepto','detalle','beneficiario','establecimiento'],
  debit:['debit','debito','cargo','retiro'],credit:['credit','credito','abono','deposito'],amount:['amount','monto','importe','cantidad','valor'],
  type:['type','tipo'],cat:['category','categoria'],pf:['paid from','pagado desde'],fm:['for month','para el mes']};
/* Turns a bank download into rows {d,n,a,cc,pay}. a>0 is a charge, a<0 a refund. Reads English or Spanish headers, comma or semicolon files. */
function readStatement(text){
  var rows=parseCSV(text); if(!rows.length) return {error:"That file is empty. Download the CSV version from Capital One and try again."};
  function find(H,keys,skip){for(var k=0;k<H.length;k++){ if(skip&&skip.indexOf(k)>=0) continue; for(var j=0;j<keys.length;j++) if(H[k]===keys[j]||H[k].indexOf(keys[j])>=0) return k} return -1}
  var hi=-1,H=null,i;
  for(i=0;i<Math.min(rows.length,10);i++){var l=rows[i].map(fold); if(find(l,HDR.date)>=0&&(find(l,HDR.desc)>=0||find(l,HDR.amount)>=0||find(l,HDR.debit)>=0)&&!rows[i].some(function(c){return dateParts(c)})){hi=i;H=l;break}}
  var cD,cN,cDeb=-1,cCr=-1,cAmt=-1,cType=-1,cCat=-1,cPF=-1,cFM=-1,start;
  if(H){ cPF=find(H,HDR.pf); cFM=find(H,HDR.fm); cD=find(H,HDR.dateTx); if(cD<0) cD=find(H,HDR.date); cCat=find(H,HDR.cat); cType=find(H,HDR.type,[cCat]); cN=find(H,HDR.desc,[cD]);
    cDeb=find(H,HDR.debit,[cD,cN,cCat,cType]); cCr=find(H,HDR.credit,[cD,cN,cCat,cType,cDeb]); cAmt=find(H,HDR.amount,[cD,cN,cCat,cType]); start=hi+1;
    [cDeb,cCr,cAmt].forEach(function(cc,ix){ if(cc<0) return; var dn=0,n=0; for(var q=start;q<Math.min(rows.length,start+30);q++){var v=(rows[q][cc]||'').trim(); if(v){n++; if(dateParts(v)) dn++}} if(n&&dn>=n*0.6){ if(ix===0)cDeb=-1; else if(ix===1)cCr=-1; else cAmt=-1 } }) }
  else { /* no header row: work the columns out from what is in them */
    var sample=rows.slice(0,60),w=Math.max.apply(null,sample.map(function(r){return r.length})),info=[];
    for(var c=0;c<w;c++){ var ne=0,dn=0,num=0,dec=0,letters=0,seenV={},filled=[];
      sample.forEach(function(r,ri){ var v=(r[c]||'').trim(); if(!v) return; ne++; filled.push(ri); seenV[v]=1; letters+=(v.match(/[a-z]/gi)||[]).length;
        if(dateParts(v)) dn++; else if(money(v)!=null&&!/[a-z]/i.test(v)){num++; if(/[.,]\d{2}\)?$/.test(v)) dec++} });
      info.push({c:c,ne:ne,date:ne&&dn>=ne*0.6,num:num,dec:dec,distinct:Object.keys(seenV).length,letters:ne?letters/ne:0,filled:filled}) }
    var dates=info.filter(function(x){return x.date}); if(!dates.length) return {error:"Couldn't find a date column. The file's first line reads: "+rows[0].join(' | ').slice(0,120)};
    cD=dates[0].c;
    var money_=info.filter(function(x){return !x.date&&x.num>0&&x.num>=x.ne*0.8&&x.dec>0}).sort(function(x,y){return y.dec-x.dec||y.num-x.num});
    if(!money_.length) money_=info.filter(function(x){return !x.date&&x.num>0&&x.num>=x.ne*0.8&&x.distinct>2}).sort(function(x,y){return y.num-x.num});
    if(!money_.length) return {error:"Couldn't find an amount column. The file's first line reads: "+rows[0].join(' | ').slice(0,120)};
    /* two partly filled money columns that rarely overlap are charges and credits */
    var pair=null; for(var x1=0;x1<money_.length&&!pair;x1++) for(var x2=x1+1;x2<money_.length;x2++){ var A=money_[x1],B=money_[x2],ov=A.filled.filter(function(r){return B.filled.indexOf(r)>=0}).length;
      if(ov<=Math.min(A.ne,B.ne)*0.1&&A.ne<sample.length*0.95&&A.ne+B.ne>=sample.length*0.6){pair=A.c<B.c?[A.c,B.c]:[B.c,A.c];break} }
    if(pair){cDeb=pair[0];cCr=pair[1]} else cAmt=money_[0].c;
    var textCols=info.filter(function(x){return !x.date&&x.c!==cDeb&&x.c!==cCr&&x.c!==cAmt&&x.letters>0}).sort(function(x,y){return (y.letters*Math.min(y.distinct,30))-(x.letters*Math.min(x.distinct,30))});
    if(!textCols.length) return {error:"Couldn't find a description column. The file's first line reads: "+rows[0].join(' | ').slice(0,120)};
    cN=textCols[0].c; start=0 }
  if(cD<0||cN<0) return {error:"Couldn't find the date and description columns. The file's first line reads: "+rows[hi<0?0:hi].join(' | ').slice(0,120)};
  if(cDeb<0&&cAmt<0) return {error:"Couldn't find an amount column. The file's first line reads: "+rows[hi].join(' | ').slice(0,120)};
  var dayFirst=false,mdSeen=false; for(i=start;i<rows.length;i++){var p=dateParts(rows[i][cD]); if(p&&!p.iso){ if(p.a>12) dayFirst=true; if(p.b>12) mdSeen=true }}
  if(!dayFirst&&!mdSeen&&H&&/fecha/.test(H[cD])) dayFirst=true;
  /* one amount column, no type: if most amounts are negative, the file shows charges as negatives */
  var flip=false; if(cDeb<0&&cType<0){var ng=0,ps=0; for(i=start;i<rows.length;i++){var mv=money(rows[i][cAmt]); if(mv<0) ng++; else if(mv>0) ps++} flip=ng>ps}
  var out=[],bad=0;
  for(var r=start;r<rows.length;r++){var R=rows[r],d=isoDate(R[cD],dayFirst),n=(R[cN]||'').replace(/\s+/g,' ').trim(),a=null;
    if(cDeb>=0){var db=money(R[cDeb]),cr=cCr>=0?money(R[cCr]):null; if(db!=null&&db!==0) a=Math.abs(db); else if(cr!=null&&cr!==0) a=-Math.abs(cr)}
    else {var v=money(R[cAmt]); if(v!=null){ if(cType>=0&&(R[cType]||'').trim()){a=/credit|deposit|abono/i.test(fold(R[cType]))?-Math.abs(v):Math.abs(v)} else a=flip?-v:v } }
    if(!d||!n||a==null||a===0){bad++;continue}
    var cc=cCat>=0?(R[cCat]||'').trim():'';
    var pay=a<0&&(/payment|pago/i.test(fold(cc))||/\b(pymt|payment|autopay|pago)\b/i.test(fold(n)));
    var o={d:d,n:n,a:round2(a),cc:cc,pay:pay}; if(pay&&cPF>=0&&(R[cPF]||'').trim()){ o.pf=R[cPF].trim(); var fm=cFM>=0?(R[cFM]||'').trim():''; o.fm=/^\d{4}-\d{2}$/.test(fm)?fm:d.slice(0,7) } out.push(o) }
  if(out.length&&out.filter(function(x){return Math.abs(x.a)>=100000}).length>out.length/2) return {error:"Those amounts look wrong (over US$100,000 each), so nothing was added. The file's first line reads: "+rows[hi<0?0:hi].join(' | ').slice(0,120)};
  if(!out.length) return {error:"Found the columns but no charges could be read. The file's first line reads: "+rows[hi<0?0:hi].join(' | ').slice(0,120)};
  return {rows:out,bad:bad} }
function hash(s){var h=5381;for(var i=0;i<s.length;i++) h=((h<<5)+h+s.charCodeAt(i))>>>0; return h.toString(36)}
function merchantKey(n){return n.toUpperCase().replace(/[^A-Z ]+/g,' ').trim().split(/\s+/).slice(0,2).join(' ')}
var BANK_MAP=[[/dining|restaurant/i,'eating'],[/grocer|supermarket/i,'groceries'],[/gas|automotive|parking/i,'car'],[/phone|cable|internet|insurance|utilit/i,'bills'],[/health|medical|pharm/i,'toiletries'],[/entertain/i,'fun'],[/air|lodging|hotel|car rental|travel/i,'travel'],[/cloth/i,'clothes']];
var WORD_MAP=[[/trader joe|whole foods|safeway|kroger|aldi|publix|wegmans|costco|market/i,'groceries'],[/uber eats|doordash|grubhub|starbucks|coffee|cafe|pizza|taco|burger|grill|kitchen|restaurant/i,'eating'],[/shell|chevron|exxon|parking/i,'car'],[/cinema|theat|ticket/i,'fun'],[/cvs|walgreens|pharmacy/i,'toiletries'],[/verizon|at&t|t-mobile|comcast|xfinity|netflix|hulu/i,'bills'],[/airline|delta|united|hotel|airbnb|marriott/i,'travel'],[/gym|fitness|yoga/i,'exercise']];
function suggest(S,n,cc){ var ids={}; S.cats.forEach(function(c){ids[c.id]=1});
  var r=S.rules[merchantKey(n)]; if(r&&ids[r]) return r; var i;
  for(var cid in (S.items||{})) if(ids[cid]) for(i=0;i<S.items[cid].length;i++) if(itemMatch(n,S.items[cid][i].name)) return cid;
  for(i=0;i<WORD_MAP.length;i++) if(WORD_MAP[i][0].test(n)&&ids[WORD_MAP[i][1]]) return WORD_MAP[i][1];
  if(cc) for(i=0;i<BANK_MAP.length;i++) if(BANK_MAP[i][0].test(cc)&&ids[BANK_MAP[i][1]]) return BANK_MAP[i][1];
  return null }
/* Adds new rows to TX (object of month -> items). Returns counts and the months it touched. */
/* Charges added by hand on the card, not yet matched to a downloaded charge, grouped (a split is one purchase). */
function manualGroups(TX,yms){ var g={}; yms.forEach(function(ym){var m=TX[ym]||{}; for(var id in m){var t=m[id]; if(t.src==='manual'&&t.pm!=='other'&&!t.mt){var k=t.g||id; g[k]=g[k]||{d:t.d,tot:0,parts:[],fx:false}; if(t.o) g[k].fx=true; g[k].tot=round2(g[k].tot+t.a); g[k].parts.push([ym,id])}}}); return g }
function dayDiff(a,b){return Math.abs((Date.parse(a+'T12:00:00Z')-Date.parse(b+'T12:00:00Z'))/864e5)}
function importRows(S,TX,rows){ var seen={},added=0,dup=0,pays=0,matched=0,months={},payRows=[];
  rows.forEach(function(r){ if(r.pay){ if(r.pf) payRows.push(r); else pays++; return}
    var k=r.d+'|'+r.n+'|'+r.a; seen[k]=(seen[k]||0)+1; var id='t'+hash(k+'|'+seen[k]),ym=r.d.slice(0,7);
    TX[ym]=TX[ym]||{}; if(TX[ym][id]){dup++;return}
    var gs=manualGroups(TX,[shiftYM(ym,-1),ym,shiftYM(ym,1)]),best=null,bd=99;
    for(var g in gs){var G=gs[g]; if(G.fx?Math.abs(G.tot-r.a)<=Math.max(0.5,Math.abs(G.tot)*0.06):G.tot===r.a){var dd=dayDiff(G.d,r.d); if(dd<=5&&dd<bd){bd=dd;best=G}}}
    if(best){ best.parts.forEach(function(p){TX[p[0]][p[1]].mt=true;TX[p[0]][p[1]].bn=r.n;months[p[0]]=1});
      TX[ym][id]={d:r.d,n:r.n,a:r.a,x:true,dupOf:1}; months[ym]=1; matched++; return }
    TX[ym][id]={d:r.d,n:r.n,a:r.a,c:null,s:suggest(S,r.n,r.cc),ok:false}; added++; months[ym]=1 });
  return {added:added,dup:dup,pays:pays,matched:matched,months:Object.keys(months),payRows:payRows} }
/* parts: [{c, a}] with signed amounts. Returns the month it went into. */
function addManual(TX,e){ var gid='m'+Date.now().toString(36)+Math.random().toString(36).slice(2,6),ym=e.d.slice(0,7); TX[ym]=TX[ym]||{};
  e.parts.forEach(function(p,k){var t={d:e.d,n:e.n,a:round2(p.a),c:p.c,s:p.c,ok:true,src:'manual',g:gid,pm:e.pm==='other'?'other':'card'}; if(p.o) t.o=p.o; if(e.r) t.r=e.r; if(e.nt) t.nt=e.nt; if(e.rc) t.rc=e.rc; TX[ym][e.parts.length>1?gid+'-'+k:gid]=t});
  return ym }
function splitCharge(TX,ym,id,parts){ var t=TX[ym][id]; t.x=true; t.sp=true;
  parts.forEach(function(p,k){TX[ym][id+'-s'+k]={d:t.d,n:t.n,a:round2(p.a),c:p.c,s:p.c,ok:true,g:id,src:t.src||'card'}}) }
function unsplit(TX,ym,orig){ var m=TX[ym]||{}; for(var id in m) if(id!==orig&&m[id].g===orig) delete m[id]; var t=m[orig]; if(t){t.x=false;t.sp=false;t.ok=false;t.c=null} }
function deleteGroup(TX,ym,g){ var gone={},m=TX[ym]||{}; for(var id in m) if(m[id].g===g){gone[id]=m[id];delete m[id]} return gone }
function cardSpentFor(TX,ym,cat){var t=0,m=TX[ym]||{}; for(var id in m){var x=m[id]; if(x.ok&&!x.x&&x.c===cat&&x.pm!=='other') t+=x.a} return round2(t)}
function budgetFor(S,ym,cat){var o=S.overrides[ym]; if(o&&o[cat]!=null) return o[cat]; return S.defaults[cat]||0}
function spentFor(TX,ym,cat){var t=0,m=TX[ym]||{}; for(var id in m){var x=m[id]; if(x.ok&&!x.x&&x.c===cat) t+=x.a} return round2(t)}
function pending(TX){var out=[]; for(var ym in TX) for(var id in TX[ym]){var x=TX[ym][id]; if(!x.ok&&!x.x) out.push({ym:ym,id:id,t:x})} out.sort(function(a,b){return a.t.d<b.t.d?1:a.t.d>b.t.d?-1:0}); return out}
function niceMax(v){ if(v<=0) return 100; var p=Math.pow(10,Math.floor(Math.log10(v))),f=v/p; var s=f<=1?1:f<=2?2:f<=2.5?2.5:f<=5?5:10; return s*p }
function shiftYM(ym,by){var y=+ym.slice(0,4),m=+ym.slice(5,7)-1+by; y+=Math.floor(m/12); m=((m%12)+12)%12; return y+'-'+pad(m+1)}
function sampleData(todayIso){ var seed=20261010; function rnd(){seed|=0;seed=seed+0x6D2B79F5|0;var t=Math.imul(seed^seed>>>15,1|seed);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}
  var M={groceries:['TRADER JOE S','WHOLE FOODS MKT','SAFEWAY'],eating:['BLUE DOOR CAFE','TACO LUNA','NOODLE HOUSE'],car:['SHELL OIL GAS','CITY PARKING'],bills:['SPOTIFY USA','EXTRA SPACE STORAGE','CLAUDE.AI SUBSCRIPTION'],clothes:['OLD NAVY','THRIFT TOWN'],toiletries:['CVS PHARMACY','CORNER DRUGSTORE'],fun:['STARLIGHT CINEMA','BOOK NOOK'],gifts:['GIFT SHOP','FLOWER CART'],exercise:['CITY GYM'],travel:['DELTA AIR LINES','HARBOR HOTEL']};
  var B={groceries:400,eating:225,car:420,bills:149,clothes:50,toiletries:202,fun:60,gifts:70,exercise:90,travel:1200};
  var TX={},cur=todayIso.slice(0,7),day=+todayIso.slice(8,10);
  for(var k=11;k>=0;k--){var ym=shiftYM(cur,-k),lim=k===0?Math.max(day,1):28; TX[ym]={};
    for(var c in M){var n=2+Math.floor(rnd()*3); for(var j=0;j<n;j++){ var d=ym+'-'+pad(1+Math.floor(rnd()*lim)),a=round2(B[c]/3.4*(0.5+rnd())),nm=M[c][Math.floor(rnd()*M[c].length)];
      TX[ym]['s'+hash(ym+c+j)]={d:d,n:nm,a:a,c:c,s:c,ok:true,src:'sample'} } } }
  var ids=Object.keys(TX[cur]).sort(function(a,b){return TX[cur][a].d<TX[cur][b].d?1:-1}).slice(0,5);
  ids.forEach(function(id){TX[cur][id].ok=false;TX[cur][id].c=null});
  return {TX:TX,budgets:B} }

(function(){'use strict';
var S=freshSettings(),TX={},loaded=false,uid=null,dirty={},flushing=false,sb=null;
function todayStr(){ var n=new Date(); return n.getFullYear()+'-'+pad(n.getMonth()+1)+'-'+pad(n.getDate()) }
var TODAY=todayStr(),ui={ym:TODAY.slice(0,7),cat:null,verse:null,auth:'in',panel:''};
var $=function(id){return document.getElementById(id)},hud=$('hud'),panel=$('panel'),reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
function usd(n,whole){ var a=Math.abs(n); return (n<0?'−':'')+'$'+a.toLocaleString('en-US',{minimumFractionDigits:whole||(a%1===0)?0:2,maximumFractionDigits:whole?0:2}) }
var MN=['January','February','March','April','May','June','July','August','September','October','November','December'];
function esc(s){return String(s).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]})}
function ymLabel(ym){return MN[+ym.slice(5,7)-1]+' '+ym.slice(0,4)}
function dLabel(d){return new Date(d+'T12:00:00').toLocaleDateString('en-US',{month:'short',day:'numeric'})}
function catById(id){for(var i=0;i<S.cats.length;i++) if(S.cats[i].id===id) return S.cats[i]; return null}
function clone(o){return JSON.parse(JSON.stringify(o))}
var SB_URL='https://ayjmnlzyrwiydtyrlvym.supabase.co',SB_KEY='sb_publishable_WnD8tI1w_c24R2ascx6oRg_lnS_-9TU',VAPID='BBIJ_VqT1gPnEHGxgo5F61CfoVixQvRAf8rrqKK_-KvLZ0QOSK3NzHIT5vZCL6qdFuv57CQaV-qFp1N89Bo6xOI';
function cacheKey(){return 'bw-cache-'+(uid||'anon')}
function saveCache(){try{localStorage.setItem(cacheKey(),JSON.stringify({S:S,TX:TX,dirty:dirty}))}catch(e){}}
function loadCache(){try{var o=JSON.parse(localStorage.getItem(cacheKey())||'null'); if(o){S=Object.assign(freshSettings(),o.S||{}); TX=o.TX||{}; dirty=o.dirty||{}; return true}}catch(e){} return false}
function persist(id){ ui.seq=(ui.seq||0)+1; dirty[id]=1; saveCache(); flush() }
function flush(){ if(!sb||!uid||flushing) return; var ids=Object.keys(dirty); if(!ids.length){setStatus('','Synced');return}
  if(navigator.onLine===false){setStatus('local','Offline · saves when you reconnect');return}
  flushing=true; setStatus('wait','Saving…'); var id=ids[0]; delete dirty[id];
  var now=new Date().toISOString();
  var req=id==='settings'?sb.from('user_settings').upsert({user_id:uid,data:clone(S),updated_at:now})
    :sb.from('user_months').upsert({user_id:uid,ym:id.slice(3),items:clone(TX[id.slice(3)]||{}),updated_at:now});
  req.then(function(r){ flushing=false; if(r.error) throw r.error; saveCache(); flush() })
   .catch(function(){ flushing=false; dirty[id]=1; saveCache(); setStatus('local','Not saved yet · retrying'); setTimeout(flush,15000) }) }
function saveSettings(){persist('settings')}
function saveMonth(ym){persist('tx-'+ym)}
function migrate(saved){ S.items=S.items||{}; if(!saved||saved.v>=2) return; var real=false,bud=false,k;
  for(var ym in TX) for(var id in TX[ym]) if(TX[ym][id].src!=='sample') real=true;
  if(!saved.sampleBudgets) for(k in (saved.defaults||{})) if(saved.defaults[k]) bud=true; for(k in (saved.overrides||{})) bud=true;
  if(!real&&!bud){var f=freshSettings(); S.cats=f.cats;S.defaults=f.defaults;S.items=f.items;S.rules={};S.sampleBudgets=false} S.v=2 }
var isIOS=/iP(hone|ad|od)/.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
function isStandalone(){ return (window.matchMedia&&window.matchMedia('(display-mode: standalone)').matches)||navigator.standalone===true }
function pushSupported(){ return 'serviceWorker' in navigator&&'PushManager' in window&&'Notification' in window }
function b64u(str){ var p='='.repeat((4-str.length%4)%4),b=atob((str+p).replace(/-/g,'+').replace(/_/g,'/')),a=new Uint8Array(b.length); for(var i=0;i<b.length;i++) a[i]=b.charCodeAt(i); return a }
function checkPush(){ if(!pushSupported()) return; navigator.serviceWorker.ready.then(function(reg){return reg.pushManager.getSubscription()}).then(function(sub){ var on=!!sub&&Notification.permission==='granted'; if(on!==!!ui.pushOn){ui.pushOn=on; if(ui.panel==='sys') redraw()}
  if(sub&&uid) sb.from('push_subscriptions').upsert({user_id:uid,endpoint:sub.endpoint,sub:sub.toJSON()},{onConflict:'endpoint'}).then(function(){}) }).catch(function(){}) }
function enablePush(){
  if(!pushSupported()){ toast(isIOS&&!isStandalone()?'Add the app to your Home Screen first, then open it from there to turn on notifications.':"This browser can't show notifications."); return }
  Notification.requestPermission().then(function(perm){
    if(perm!=='granted'){ toast('Notifications are blocked. Allow them for this app in your phone settings, then try again.'); return }
    return navigator.serviceWorker.ready
      .then(function(reg){ return reg.pushManager.getSubscription().then(function(x){ return x||reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:b64u(VAPID)}) }) })
      .then(function(sub){ return sb.from('push_subscriptions').upsert({user_id:uid,endpoint:sub.endpoint,sub:sub.toJSON()},{onConflict:'endpoint'}) })
      .then(function(r){ if(r&&r.error) throw r.error; S.reports=Object.assign({friday:true,monday:true},S.reports||{}); saveSettings(); ui.pushOn=true; render(); toast('Notifications on: Fridays 9am and Mondays 8am') }) })
  .catch(function(){ toast("Couldn't turn on notifications. Check your connection and try again.") }) }
function testPush(){ if(!ui.pushOn){enablePush();return} toast('Sending a test…');
  sb.functions.invoke('reports',{body:{}}).then(function(r){ if(r.error) throw r.error; toast(r.data&&r.data.sent?'Test sent. It should arrive in a few seconds.':'Nothing was sent. Turn notifications off and on again.') })
   .catch(function(){ toast("Couldn't send a test right now.") }) }
function disablePush(){ navigator.serviceWorker.ready.then(function(reg){return reg.pushManager.getSubscription()}).then(function(sub){ if(!sub) return; var ep=sub.endpoint; return sub.unsubscribe().then(function(){ return sb.from('push_subscriptions').delete().eq('endpoint',ep) }) })
  .then(function(){ ui.pushOn=false; render(); toast('Notifications off on this device') }).catch(function(){ toast("Couldn't turn notifications off.") }) }
function toJpeg(file){ if(file.type==='application/pdf') return Promise.resolve(file);
  return new Promise(function(res){ var img=new Image(),u=URL.createObjectURL(file);
    img.onload=function(){ var k=Math.min(1,1600/Math.max(img.naturalWidth,img.naturalHeight)),c=document.createElement('canvas'); c.width=Math.round(img.naturalWidth*k); c.height=Math.round(img.naturalHeight*k);
      c.getContext('2d').drawImage(img,0,0,c.width,c.height); URL.revokeObjectURL(u); c.toBlob(function(b){res(b||file)},'image/jpeg',0.85) };
    img.onerror=function(){ URL.revokeObjectURL(u); res(file) }; img.src=u }) }
function fnError(err){ if(err&&err.context&&err.context.json) return err.context.json().then(function(j){return j&&j.error},function(){return null}); return Promise.resolve(null) }
var VERSES=[
 ['And my God will supply all your needs according to His glorious riches in Christ Jesus.','Philippians 4:19'],
 ['Trust in the LORD with all your heart, and lean not on your own understanding; in all your ways acknowledge Him, and He will make your paths straight.','Proverbs 3:5–6'],
 ['But seek first the kingdom of God and His righteousness, and all these things will be added unto you.','Matthew 6:33'],
 ['Be anxious for nothing, but in everything, by prayer and petition, with thanksgiving, present your requests to God.','Philippians 4:6'],
 ['Commit your works to the LORD and your plans will be achieved.','Proverbs 16:3'],
 ['Because of the loving devotion of the LORD we are not consumed, for His mercies never fail. They are new every morning; great is Your faithfulness!','Lamentations 3:22–23'],
 ['Do not fear, for I am with you; do not be afraid, for I am your God. I will strengthen you; I will surely help you; I will uphold you with My right hand of righteousness.','Isaiah 41:10'],
 ['The LORD is my shepherd; I shall not want.','Psalm 23:1'],
 ['And God is able to make all grace abound to you, so that in all things, at all times, having all that you need, you will abound in every good work.','2 Corinthians 9:8'],
 ['Keep your lives free from the love of money and be content with what you have, for God has said: “Never will I leave you, never will I forsake you.”','Hebrews 13:5'],
 ['The plans of the diligent bring plenty, as surely as haste leads to poverty.','Proverbs 21:5'],
 ['For I know the plans I have for you, declares the LORD, plans to prosper you and not to harm you, plans to give you hope and a future.','Jeremiah 29:11'],
 ['Delight yourself in the LORD, and He will give you the desires of your heart.','Psalm 37:4'],
 ['Therefore do not worry about tomorrow, for tomorrow will worry about itself. Today has enough trouble of its own.','Matthew 6:34'],
 ['And we know that God works all things together for the good of those who love Him, who are called according to His purpose.','Romans 8:28'],
 ['Cast all your anxiety on Him, because He cares for you.','1 Peter 5:7'],
 ['Let us not grow weary in well-doing, for in due time we will reap a harvest, if we do not give up.','Galatians 6:9'],
 ['God is our refuge and strength, an ever-present help in times of trouble.','Psalm 46:1'],
 ['But those who wait upon the LORD will renew their strength; they will mount up with wings like eagles; they will run and not grow weary, they will walk and not faint.','Isaiah 40:31'],
 ['Each one should give what he has decided in his heart to give, not out of regret or under compulsion. For God loves a cheerful giver.','2 Corinthians 9:7'],
 ['Have I not commanded you to be strong and courageous? Do not be afraid; do not be discouraged, for the LORD your God is with you wherever you go.','Joshua 1:9']];
function pickVerse(){ var n; do{ n=Math.floor(Math.random()*VERSES.length) }while(VERSES.length>1&&n===ui.verse); ui.verse=n }
function ensureIncomes(){ if(S.incomes) return; S.incomes=S.income?[{id:'i1',name:'Paycheck',amt:S.income}]:[] }
function incomeFor(ym){ ensureIncomes(); var o=S.incomeOv&&S.incomeOv[ym]; if(o!=null) return o; return round2(S.incomes.reduce(function(t,i){return t+(Number(i.amt)||0)},0)) }
function allCharges(){ var L=[]; for(var ym in TX){ var m=TX[ym]; for(var id in m){ var t=m[id]; if(!t.x) L.push({ym:ym,id:id,t:t}) } } return L }
function ziggyTips(){ var ym=TODAY.slice(0,7),day=+TODAY.slice(8,10),dim=new Date(+ym.slice(0,4),+ym.slice(5,7),0).getDate(),frac=day/dim,T=[],m=TX[ym]||{};
  var prev=shiftYM(ym,-1),pm=TX[prev]||{};
  S.cats.forEach(function(c){ var b=budgetFor(S,ym,c.id),sp=spentFor(TX,ym,c.id); if(!b) return;
    if(sp>b) T.push({k:'warn',p:3,t:c.name+' is over by '+usd(round2(sp-b))+'. Any more there comes out of another category.'});
    else if(day>=5&&sp/frac>b*1.08){ var proj=round2(sp/frac),pd=Math.max(0,round2((b-sp)/(dim-day+1))); T.push({k:'warn',p:2,t:'At this pace '+c.name+' ends the month near '+usd(proj)+'. Keep it to about '+usd(pd)+' a day to stay on budget.'}) } });
  var st={}; for(var id in m){ var t=m[id]; if(t.ok&&!t.x&&t.a>0){ var k=storeName(t.n); st[k]=st[k]||{n:k,a:0,c:0}; st[k].a=round2(st[k].a+t.a); st[k].c++ } }
  var top=Object.keys(st).map(function(k){return st[k]}).sort(function(a,b){return b.a-a.a})[0]; if(top&&top.c>1) T.push({k:'tip',p:1,t:top.n+' is your top spot this month: '+top.c+' charges, '+usd(top.a)+'.'});
  var prevSt={}; for(var id2 in pm){ var t2=pm[id2]; if(t2.ok&&!t2.x&&t2.a>0) prevSt[storeName(t2.n)+'|'+t2.a]=t2.n }
  var recNames={}; (S.recurring||[]).forEach(function(r){recNames[storeName(r.n)]=1});
  for(var id3 in m){ var t3=m[id3]; var sk=storeName(t3.n); if(t3.ok&&!t3.x&&t3.a>0&&prevSt[sk+'|'+t3.a]&&!recNames[sk]){ T.push({k:'tip',p:1,t:sk+' charged '+usd(t3.a)+' last month too. Make it a repeating charge so it logs itself?',act:'recurring'}); break } }
  var thisSoFar=0,lastSoFar=0,lastDay=prev+'-'+String(day).padStart(2,'0'); for(var a in m){ if(m[a].ok&&!m[a].x) thisSoFar+=m[a].a } for(var b2 in pm){ if(pm[b2].ok&&!pm[b2].x&&pm[b2].d<=lastDay) lastSoFar+=pm[b2].a }
  if(lastSoFar>0&&thisSoFar>0){ var dlt=round2(thisSoFar-lastSoFar); T.push(dlt<0?{k:'good',p:1,t:'You&rsquo;ve spent '+usd(-dlt)+' less than this time last month. Nice work.'}:{k:'tip',p:1,t:'You&rsquo;ve spent '+usd(dlt)+' more than this time last month.'}) }
  var n=pending(TX).length; if(n) T.push({k:'tip',p:2,t:n+(n===1?' charge still needs':' charges still need')+' a category. Sorting keeps my numbers honest.',act:'review'});
  var inc=incomeFor(ym); if(inc){ var all=0; S.cats.forEach(function(c){all+=spentFor(TX,ym,c.id)}); var lf=round2(inc-all); T.push(lf>=0?{k:'good',p:0,t:usd(lf)+' of your income is still free this month.'}:{k:'warn',p:3,t:'Spending is '+usd(-lf)+' past your income this month.'}) }
  if(!T.length) T.push({k:'tip',p:0,t:'Log a few charges and I&rsquo;ll start spotting patterns for you.'});
  return T.sort(function(a,b){return b.p-a.p}).slice(0,4) }
function ziggyWeek(){ var d=new Date(TODAY+'T12:00:00'),dow=(d.getDay()+6)%7; return addD(TODAY,-dow) }
function ziggySummary(){ var ym=TODAY.slice(0,7),prev=shiftYM(ym,-1),out={today:TODAY,income:incomeFor(ym),categories:[],recent:[],lastMonth:{}};
  S.cats.forEach(function(c){ out.categories.push({name:c.name,budget:budgetFor(S,ym,c.id),spent:spentFor(TX,ym,c.id)}); var lp=spentFor(TX,prev,c.id); if(lp) out.lastMonth[c.name]=lp });
  var L=[]; [prev,ym].forEach(function(k){ var m=TX[k]||{}; for(var id in m){ var t=m[id]; if(t.ok&&!t.x){ var c=catById(t.c); L.push([t.d,storeName(t.n),c?c.name:'',t.a]) } } });
  out.recent=L.sort(function(a,b){return a[0]<b[0]?1:-1}).slice(0,160); out.unsorted=pending(TX).length; return out }
function ziggyCall(body){ return sb.functions.invoke('ziggy',{body:body}).then(function(r){ if(r.error) throw r.error; if(r.data&&r.data.error) throw new Error(r.data.error); return r.data.text }) }
function linesToRows(f){ var tot=Number(f.a)||0,sum=0,g={},order=[];
  f.lines.forEach(function(l){ sum+=l.a; var k=l.c||''; if(!(k in g)){g[k]=0;order.push(k)} g[k]+=l.a });
  sum=round2(sum); f.extra=round2(tot-sum); if(!(sum>0)||!(tot>0)) return;
  var rows=order.map(function(k){ return {c:k,a:round2(tot*g[k]/sum)} }),big=0;
  rows.forEach(function(r,i){ if(r.a>rows[big].a) big=i }); rows[big].a=round2(rows[big].a+round2(tot-rows.reduce(function(s,r){return s+r.a},0)));
  if(rows.length>=2){ f.split=true; f.rows=rows.map(function(r){return {c:r.c,a:r.a.toFixed(2)}}) } else { f.split=false; if(rows[0].c){ f.c=rows[0].c; f.picked=true } } }
function addD(ymd,n){ var t=new Date(ymd+'T12:00:00Z'); t.setUTCDate(t.getUTCDate()+n); return t.toISOString().slice(0,10) }
function catByName(nm){ var f=fold(nm||''); if(!f) return null; return S.cats.filter(function(c){ var cn=fold(c.name); return cn===f||cn.indexOf(f)===0||f.indexOf(cn)===0 })[0]||null }
function addPayment(p){ S.payments=S.payments||[]; var c=p.c!=null?catById(p.c):catByName(p.from); var cid=c?c.id:'',src=c?'':String(p.from||'Other account').slice(0,30),a=round2(Math.abs(Number(p.a)||0)); if(!a) return false;
  var ym=p.ym||p.d.slice(0,7),key=p.d+'|'+a+'|'+(cid||fold(src)); if(S.payments.some(function(x){return x.d+'|'+x.a+'|'+(x.c||fold(x.src||''))===key&&(!p.man||x.ym===ym)})) return false; if(p.man) key+='|'+ym;
  S.payments.push({id:'p'+hash(key),d:p.d,a:a,c:cid,src:src,ym:p.ym||p.d.slice(0,7)}); return true }
function payState(ym){ var by={},other=0,list=(S.payments||[]).filter(function(x){return x.ym===ym}); list.forEach(function(x){ if(x.c) by[x.c]=round2((by[x.c]||0)+x.a); else other=round2(other+x.a) });
  var owe=0,charged=0; S.cats.forEach(function(c){ var cs=cardSpentFor(TX,ym,c.id); charged+=cs; owe+=Math.max(0,round2(cs-(by[c.id]||0))) });
  return {by:by,other:other,list:list,charged:round2(charged),left:round2(owe),paid:round2(list.reduce(function(t,x){return t+x.a},0))} }
function payFromName(x){ var c=x.c&&catById(x.c); return c?c.name:(x.src||'Other account') }
function storeName(n){ var s=String(n||'').replace(/^(SQ|SP|TST|PAYU|PVS|MERPAGO|OLO)\s*\*\s*/i,'').replace(/^AR\*/i,''); if(/uber/i.test(n)) return 'Uber'; if(/^orca\b/i.test(s)) return 'ORCA';
  s=s.replace(/\*.*$/,'').replace(/[#\d]+$/,'').replace(/\s+-\s+.*$/,'').trim(); if(!s) s=String(n);
  if(s===s.toUpperCase()&&s.length>4) s=s.toLowerCase().replace(/\b[a-z]/g,function(ch){return ch.toUpperCase()}); return s }
var EVERY={week:'Every week',month:'Every month',year:'Every year'};
function nextDate(d,every,day){ var y=+d.slice(0,4),m=+d.slice(5,7),dd=+d.slice(8,10);
  if(every==='week') return addD(d,7);
  if(every==='year') y++; else { m++; if(m>12){m=1;y++} }
  var want=day||dd,dim=new Date(y,m,0).getDate(); return y+'-'+String(m).padStart(2,'0')+'-'+String(Math.min(want,dim)).padStart(2,'0') }
function runRecurring(){ var R=S.recurring||[],made=[],months={},guard=0;
  R.forEach(function(r){ if(r.paused) return; while(r.next&&r.next<=TODAY&&guard++<500){ var ym=addManual(TX,{d:r.next,n:r.n,pm:r.pm,parts:r.parts,nt:r.nt,rc:r.id}); months[ym]=1; made.push(r.n); r.next=nextDate(r.next,r.every,r.day) } });
  if(made.length){ Object.keys(months).forEach(saveMonth); saveSettings(); setTimeout(function(){ toast('Added '+made.length+' repeating charge'+(made.length===1?'':'s')+': '+made.slice(0,3).join(', ')+(made.length>3?'…':'')) },900) }
  return made.length }
function recTotal(r){ return round2(r.parts.reduce(function(s,p){return s+p.a},0)) }
function authErrText(e){ var m=(e&&e.message)||''; if(/confirm/i.test(m)) return 'Tap the link in the email we sent you first, then sign in.'; if(/invalid login/i.test(m)) return 'That email and password don&#39;t match.'.replace('&#39;',"'"); if(/already registered/i.test(m)) return 'That email already has an account. Sign in instead.'; if(/password/i.test(m)&&/6|8|characters|short/i.test(m)) return 'Use a password with at least 8 characters.'; if(/fetch|network/i.test(m)) return "You're offline. Connect to the internet to sign in."; return m||'Something went wrong. Try again.' }
try{ if(window.supabase) sb=window.supabase.createClient(SB_URL,SB_KEY,{auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:true}}) }catch(e){}
var ROOT=new URL('../',location.href).href,city=null;

/* ---------- small feedback: status, toast, tap, burst, voice ---------- */
var stT=''; function setStatus(kind,text){ if(kind===''&&ui.reload&&!Object.keys(dirty).length){ ui.reload=false; setTimeout(loadAll,0) } stT=kind==='local'?text:''; var e=$('st'); if(e) e.textContent=stT }
var toT,undoFn=null; function toast(msg,undo){ var t=$('toast'); undoFn=undo||null; t.innerHTML='<span>'+esc(msg)+'</span>'+(undo?'<button data-a="undo">Undo</button>':''); t.hidden=false; clearTimeout(toT); toT=setTimeout(function(){t.hidden=true;undoFn=null},undo?7000:3800) }
var hapEl=null; function haptic(){ if(S.haptics===false) return; try{ if(navigator.vibrate&&!isIOS){navigator.vibrate(9);return} if(!isIOS) return;
  if(!hapEl){ hapEl=document.createElement('label'); hapEl.setAttribute('aria-hidden','true'); hapEl.style.cssText='position:fixed;left:-9999px;top:0;opacity:0'; hapEl.innerHTML='<input type="checkbox" switch tabindex="-1">'; hapEl.addEventListener('click',function(e){e.stopPropagation()}); document.body.appendChild(hapEl) } hapEl.click() }catch(e){} }
function burst(w){ if(reduce) return; var b=document.createElement('b'); b.textContent=w; $('fx').replaceChildren(b); setTimeout(function(){b.remove()},900) }
function speak(t){ if(!S.voice||!window.speechSynthesis) return; try{ speechSynthesis.cancel(); var u=new SpeechSynthesisUtterance(plain(t)); u.rate=1.04; u.pitch=.95; speechSynthesis.speak(u) }catch(e){} }
function plain(h){ var d=document.createElement('div'); d.innerHTML=h; return d.textContent }

/* ---------- the money model: one bar answers budget / spent / paid / left ---------- */
function money(c,ym){ var P=ui.P&&ui.P.ym===ym?ui.P:(ui.P=Object.assign(payState(ym),{ym:ym})),b=budgetFor(S,ym,c.id),sp=spentFor(TX,ym,c.id),card=cardSpentFor(TX,ym,c.id),paid=P.by[c.id]||0,owe=Math.max(0,round2(card-paid));
  return {b:b,sp:sp,card:card,paid:paid,owe:owe,cash:round2(sp-card),done:Math.max(0,round2(sp-owe)),left:round2(b-sp),over:b>0&&sp>b} }
function all(ym){ var t={b:0,sp:0,owe:0,done:0,paid:0,card:0}; S.cats.forEach(function(c){ var m=money(c,ym); t.b+=m.b;t.sp+=m.sp;t.owe+=m.owe;t.done+=m.done;t.paid+=m.paid;t.card+=m.card }); for(var k in t) t[k]=round2(t[k]); t.left=round2(t.b-t.sp); t.inc=incomeFor(ym); return t }
function bar(m){ var tot=Math.max(m.b,m.sp,.01),p=Math.max(0,Math.min(m.done,m.sp))/tot*100,o=m.owe/tot*100,l=Math.max(0,m.left)/tot*100;
  return '<span class="mb" aria-hidden="true"><i class="p" style="width:'+p+'%"></i><i class="o" style="width:'+o+'%"></i><i class="l" style="width:'+l+'%"></i>'+(m.over?'<i class="cap" style="left:'+(m.b/tot*100)+'%"></i>':'')+'</span>' }
function legend(m){ return '<span class="lg"><span><i class="sp"></i>Paid <b>'+usd(m.done)+'</b></span><span><i class="so"></i>Owe <b>'+usd(m.owe)+'</b></span>'+(m.b?'<span><i class="sl"'+(m.left<0?' style="background:#fff"':'')+'></i>'+(m.left<0?'Over <b>'+usd(-m.left):'Left <b>'+usd(m.left))+'</b></span>':'')+'</span>' }
function daysLeft(ym){ var dim=new Date(+ym.slice(0,4),+ym.slice(5,7),0).getDate(); return ym===TODAY.slice(0,7)?dim-(+TODAY.slice(8,10))+1:0 }
function color(c){ var h=c.color||'#8E6FD6',r=parseInt(h.slice(1,3),16)/255,g=parseInt(h.slice(3,5),16)/255,b=parseInt(h.slice(5,7),16)/255,x=Math.max(r,g,b),n=Math.min(r,g,b),d=x-n,hu=d?(x===r?((g-b)/d+6)%6:x===g?(b-r)/d+2:(r-g)/d+4)*60:260; return 'hsl('+Math.round(hu)+' 82% 68%)' }
function cats(){ return S.cats }
function shape(c,ym,mx){ var m=money(c,ym),tot=Math.max(m.b,m.sp); return {id:c.id,color:c.color,h:tot?2.1+4.6*Math.sqrt(tot/mx):1.9,paid:tot?Math.max(0,m.done)/tot:0,fill:tot?Math.min(1,Math.max(0,m.sp)/tot):0,over:m.over,none:!tot} }
function maxT(ym){ return Math.max.apply(null,[1].concat(S.cats.map(function(c){return Math.max(budgetFor(S,ym,c.id),spentFor(TX,ym,c.id))}))) }
function sync(){ ui.P=null; if(!city) return; var mx=Math.min(maxT(ui.ym),1500); city.setTowers(cats().map(function(c){ var s=shape(c,ui.ym,mx); s.h=Math.min(s.h,6.9); return s })); if(ui.cat&&city.current()!==ui.cat) city.focus(ui.cat,true) }
function catOpts(sel,blank){ return (blank?'<option value="">'+blank+'</option>':'')+S.cats.map(function(c){return '<option value="'+esc(c.id)+'"'+(c.id===sel?' selected':'')+'>'+esc(c.name)+'</option>'}).join('') }

/* ---------- home ---------- */
function focusHtml(c){ var m=money(c,ui.ym); return '<span class="nm">'+esc(c.name)+'</span><span class="lf">'+(m.b?(m.left<0?usd(-m.left)+' over budget':usd(m.left)+' left of '+usd(m.b)):(m.sp?usd(m.sp)+' spent, no budget':'Tap to set a budget'))+'</span>'+(m.b||m.sp?bar(m)+legend(m):'') }
function drawFocus(){ var c=catById(ui.cat),f=hud.querySelector('.focus'); if(!c||!f) return drawHud(); f.style.setProperty('--c',color(c)); f.querySelector('.mid').innerHTML=focusHtml(c) }
function drawHud(){ if(!uid) return; ui.P=null; var c=catById(ui.cat)||S.cats[0]; if(!c) return; ui.cat=c.id; var T=all(ui.ym),dl=daysLeft(ui.ym),n=pending(TX).length;
  var tip=ui.ym===TODAY.slice(0,7)?ziggyTips()[0].t:'You&rsquo;re looking at '+ymLabel(ui.ym)+'. Tap the total to change months.';
  hud.innerHTML='<button class="tot" data-a="open" data-p="board"><span class="lab">'+(T.b?(T.left<0?'Over budget, ':'Left in ')+MN[+ui.ym.slice(5,7)-1]:'Spent in '+MN[+ui.ym.slice(5,7)-1])+'</span><span class="num'+(T.left<0&&T.b?' neg':'')+'">'+usd(T.b?Math.abs(T.left):T.sp)+'</span><small>'+(T.b?usd(T.sp)+' spent of '+usd(T.b):'No budgets set yet')+(dl?' · '+dl+' day'+(dl===1?'':'s')+' to go':'')+'</small></button>'
   +'<button class="k sys" data-a="open" data-p="sys" aria-label="Settings"><svg viewBox="0 0 24 24"><path d="M4 7h10M18 7h2M4 17h2M10 17h10"/><circle cx="16" cy="7" r="2"/><circle cx="8" cy="17" r="2"/></svg></button>'
   +'<button class="zig" data-a="open" data-p="ask"><span class="wave" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i></span><span>'+tip+' <span id="st" class="neg">'+esc(stT)+'</span></span></button>'
   +'<div class="focus" style="--c:'+color(c)+'"><button class="arr" data-a="spin" data-by="-1" aria-label="Previous category">‹</button><button class="mid" data-a="tower">'+focusHtml(c)+'</button><button class="arr" data-a="spin" data-by="1" aria-label="Next category">›</button></div>';
  $('corebadge').hidden=!n; $('corebadge').textContent=n>99?'99+':n; var dim=new Date(+TODAY.slice(0,4),+TODAY.slice(5,7),0).getDate(); $('coreday').style.strokeDasharray=(+TODAY.slice(8,10)/dim*100)+' 100' }
function setMode(m){ document.body.dataset.mode=m; if(city) city.mode(m) }
/* iPhones keep a box focused when you tap a button, so its edit has to be collected first */
function settleEdits(){ var f=document.activeElement; if(f&&ui.panel&&panel.contains(f)&&/INPUT|SELECT/.test(f.tagName)) f.blur() }
function home(){ settleEdits(); ui.panel=''; if(!panel.hidden&&!panel.classList.contains('bye')){ panel.classList.add('bye'); clearTimeout(ui.byeT); ui.byeT=setTimeout(function(){ panel.hidden=true; panel.classList.remove('bye','low'); panel.innerHTML='' },reduce?0:170) } closeFan(); if(!uid){ open('auth'); return } hud.hidden=false; $('dock').hidden=false; setMode('home'); sync(); drawHud(); if(ui.last){ try{ui.last.focus({preventScroll:true})}catch(e){} ui.last=null } }
function render(){ if(!uid){ if(ui.panel!=='auth') open('auth'); else redraw(); return } if(ui.panel&&ui.panel!=='auth') redraw(); else if(!ui.intro) home() }
function redraw(){ ui.P=null; var y=panel.scrollTop,f=document.activeElement,id=f&&panel.contains(f)&&f.id; panel.innerHTML=P[ui.panel](); panel.scrollTop=y; if(id&&$(id)) $(id).focus({preventScroll:true}); sync() }
function open(p,keep){ settleEdits(); if(!ui.panel) ui.last=document.activeElement; closeFan(); endIntro(true); ui.panel=p; ui.err=''; hud.hidden=true; $('dock').hidden=true; $('toast').hidden=true; clearTimeout(ui.byeT); panel.classList.remove('bye'); panel.hidden=true; void panel.offsetWidth; panel.classList.toggle('low',p==='tower'); ui.P=null; panel.innerHTML=P[p](); panel.hidden=false; panel.scrollTop=0; setMode(p==='tower'?'detail':'panel'); if(!keep) panel.focus({preventScroll:true}); if(p==='ask') askWeekly() }
function hd(t,back){ return '<div class="hd"><h2>'+t+'</h2><button class="k x" data-a="'+(back||'close')+'" aria-label="Close"><svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg></button></div>' }
function sec(t,b){ return '<div class="sec">'+(t?'<h3>'+t+'</h3>':'')+b+'</div>' }
function months(){ return '<div class="row" style="justify-content:space-between;margin-bottom:14px"><button class="k sm" data-a="ym" data-by="-1" aria-label="Previous month">‹</button><b>'+ymLabel(ui.ym)+'</b><button class="k sm" data-a="ym" data-by="1" aria-label="Next month"'+(ui.ym>=shiftYM(TODAY.slice(0,7),1)?' disabled style="opacity:.35"':'')+'>›</button></div>' }

/* ---------- core: hold and slide, or tap ---------- */
var FAN=[['log','Log','M12 5v14M5 12h14'],['scan','Scan','M4 8V4h4M16 4h4v4M20 16v4h-4M8 20H4v-4M7 12h10'],['sort','Sort','M4 7h16M7 12h10M10 17h4'],['pay','Pay','M4 12.5l5 5L20 6.5'],['board','All','M4 20V10M10 20V4M16 20v-8M21 20H3']];
function openFan(){ $('toast').hidden=true; $('dock').classList.add('fan'); var f=$('fan'),r=Math.min(148,innerWidth*.375); f.innerHTML=FAN.map(function(x,i){ var a=(-180+18+i*36)*Math.PI/180; return '<button class="k pet" data-a="fan" data-p="'+x[0]+'" style="--dx:'+Math.round(Math.cos(a)*r)+'px;--dy:'+Math.round(Math.sin(a)*r)+'px;--dl:'+i*28+'ms"><svg viewBox="0 0 24 24"><path d="'+x[2]+'"/></svg><span>'+x[1]+'</span></button>' }).join(''); f.hidden=false; $('core').setAttribute('aria-expanded','true') }
function closeFan(){ $('dock').classList.remove('fan'); $('fan').hidden=true; $('core').setAttribute('aria-expanded','false') }
function fanGo(p){ closeFan(); if(p==='scan'){ $('f-receipt').click(); return } if(p==='log') ui.L=blank(); if(p==='sort') ui.skip={}; open(p) }
(function(){ var c=$('core'),d=null,hot=null;
  c.addEventListener('pointerdown',function(e){ e.preventDefault(); haptic(); d={x:e.clientX,y:e.clientY,was:!$('fan').hidden,m:0}; if(!d.was) openFan(); try{c.setPointerCapture(e.pointerId)}catch(x){} });
  c.addEventListener('pointermove',function(e){ if(!d) return; d.m=Math.max(d.m,Math.hypot(e.clientX-d.x,e.clientY-d.y)); if(d.m<24) return; var best=null,bd=62; $('fan').querySelectorAll('.pet').forEach(function(p){ var r=p.getBoundingClientRect(),q=Math.hypot(e.clientX-r.left-r.width/2,e.clientY-r.top-r.height/2); if(q<bd){bd=q;best=p} }); if(best!==hot){ if(hot) hot.classList.remove('hot'); hot=best; if(hot){hot.classList.add('hot');haptic()} } });
  c.addEventListener('pointerup',function(){ if(!d) return; var w=d; d=null; if(hot){ var p=hot.dataset.p; hot=null; fanGo(p); return } if(w.was||w.m>24) closeFan() });
  c.addEventListener('pointercancel',function(){d=null;hot=null;closeFan()});
  c.addEventListener('keydown',function(e){ if(e.key==='Enter'||e.key===' '){ e.preventDefault(); if($('fan').hidden){openFan();$('fan').querySelector('.pet').focus()} else closeFan() } });
  $('fan').addEventListener('click',function(e){ if(e.target===this) closeFan() }) })();

/* ---------- logging ---------- */
function blank(){ return {a:'',n:'',c:'',d:TODAY,pm:'card',nt:'',rep:'',ref:false,lines:null,r:'',picked:false,extra:0} }
var DAYS=['sunday','monday','tuesday','wednesday','thursday','friday','saturday'],MO=['jan','feb','mar','apr','may','jun','jul','aug','sep','oct','nov','dec'];
function parseLine(t){ var o={},s=' '+t+' ',m;
  if(m=s.match(/\b(yesterday|today)\b/i)){ o.d=/yes/i.test(m[1])?addD(TODAY,-1):TODAY; s=s.replace(m[0],' ') }
  else if(m=s.match(/\b(?:last |on )?(sun|mon|tues|wednes|thurs|fri|satur)day\b(?!['’])/i)){ var want=DAYS.findIndex(function(x){return x.slice(0,3)===m[1].slice(0,3).toLowerCase()}),now=new Date(TODAY+'T12:00:00').getDay(); o.d=addD(TODAY,-(((now-want+7)%7)||7)); s=s.replace(m[0],' ') }
  else if(m=s.match(/\b(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sept?(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\.? (0?[1-9]|[12]\d|3[01])(?:st|nd|rd|th)?(?![\d.])\b/i)){ var mo=MO.indexOf(m[1].slice(0,3).toLowerCase())+1,y=+TODAY.slice(0,4),iso=y+'-'+pad(mo)+'-'+pad(+m[2]); if(iso>TODAY) iso=(y-1)+iso.slice(4); o.d=iso; s=s.replace(m[0],' ') }
  if(m=s.match(/\$\s?(\d[\d,]*(?:\.\d{1,2})?)/)||s.match(/(?:^|\s)(\d[\d,]*\.\d{1,2})(?=\s)/)||s.match(/(?:.*\s)(\d[\d,]*)(?=\s)/)){ o.a=m[1].replace(/,/g,''); var at=s.lastIndexOf(m[1]); s=(s.slice(0,at)+' '+s.slice(at+m[1].length)).replace('$',' ') }
  if(/\b(cash|venmo|zelle|debit)\b/i.test(s)){ o.pm='other'; s=s.replace(/\b(paid )?(in |with |by )?(cash|venmo|zelle|debit)\b/i,' ') }
  if(/\brefund\b/i.test(s)){ o.ref=true; s=s.replace(/\brefund( from)?\b/i,' ') }
  var low=fold(s),best=null; S.cats.forEach(function(c){ var n=fold(c.name),w=n.split(' ')[0]; if(n&&(' '+low+' ').indexOf(' '+n+' ')>=0&&(!best||n.length>best.k.length)) best={c:c,k:n}; else if(!best&&w.length>3&&new RegExp('\\b'+w.replace(/s$/,'').replace(/[^a-z0-9]/g,'')+'s?\\b').test(low)) best={c:c,k:w} });
  if(best){ o.c=best.c.id; var rest=s.replace(new RegExp('\\b'+best.k.replace(/[.*+?^${}()|[\]\\]/g,'\\$&').replace(/s$/,'')+'s?\\b','i'),' ').replace(/\s+/g,' ').trim(); if(rest) s=rest }
  s=s.replace(/\b(at|for|on|in|from|spent|paid|bought|i)\b/gi,' ').replace(/\s+/g,' ').trim(); if(s) o.n=s.charAt(0).toUpperCase()+s.slice(1);
  if(!o.c&&o.n){ var g=suggest(S,o.n,''); if(g) o.c=g } return o }
function catChips(sel,act){ var use={},m; [ui.ym,shiftYM(ui.ym,-1)].forEach(function(k){ m=TX[k]||{}; for(var i in m) if(m[i].c) use[m[i].c]=(use[m[i].c]||0)+1 }); return '<div class="chips">'+S.cats.slice().sort(function(a,b){return (use[b.id]||0)-(use[a.id]||0)}).map(function(c){return '<button class="k sm'+(sel===c.id?' on':'')+'" style="--c:'+color(c)+'" data-a="'+act+'" data-c="'+esc(c.id)+'" aria-pressed="'+(sel===c.id)+'"><i class="sw"></i>'+esc(c.name)+'</button>'}).join('')+'</div>' }
var P={};
P.log=function(){ var L=ui.L||(ui.L=blank()),h=hd(L.r?'Receipt':'Log it');
  if(L.busy) return h+'<p class="say"><span class="wave"><i></i><i></i><i></i><i></i><i></i></span> Reading every line of your receipt…</p>';
  if(!L.r) h+='<label class="fl"><span>Say it in one line, or use the keys</span><input class="in" id="l-say" placeholder="taco bell 11.40 yesterday" autocomplete="off" enterkeyhint="done" value="'+esc(L.say||'')+'"></label>';
  h+=L.lines?'<label class="fl"><span>Total</span><input class="in num" id="l-a" type="number" inputmode="decimal" step="0.01" min="0" style="font-size:30px;text-align:center" value="'+esc(L.a)+'"></label>':'<div class="amt num'+(L.a?'':' z')+'" id="l-amt">'+(L.ref?'−':'')+'$'+(L.a||'0')+'</div>';
  if(L.lines){ h+=sec('Items','<p class="note" style="margin-bottom:6px">Each one lands in its own category. Change any that look wrong.</p>'+L.lines.map(function(l,i){return '<div class="li"><span class="g">'+esc(l.n)+'</span><span class="a">'+usd(l.a)+'</span><select class="in" style="width:42%;min-height:42px;font-size:16px;padding:6px 10px" data-ch="line" data-i="'+i+'" aria-label="Category for '+esc(l.n)+'">'+catOpts(l.c,'Pick one')+'</select></div>'}).join('')
    +(L.split?'<div class="li" style="display:block"><b>Splits into</b><div class="lg" style="justify-content:flex-start;margin-top:6px">'+L.rows.map(function(r){var c=catById(r.c);return '<span style="--c:'+(c?color(c):'#fff')+'"><i class="sl"></i>'+(c?esc(c.name):'No category')+' <b>'+usd(+r.a)+'</b></span>'}).join('')+'</div>'+(L.extra?'<small style="margin-top:6px">Includes '+usd(Math.abs(L.extra))+(L.extra>0?' tax and fees':' savings')+', shared across them</small>':'')+'</div>':'')) }
  else h+='<div class="pad">'+['1','2','3','4','5','6','7','8','9','.','0','⌫'].map(function(k){return '<button class="k" data-a="key" data-k="'+k+'"'+(k==='⌫'?' aria-label="Delete"':'')+'>'+k+'</button>'}).join('')+'</div>';
  h+='<div class="sec"><label class="fl"><span>Where</span><input class="in" id="l-n" value="'+esc(L.n)+'" placeholder="Store or person" maxlength="60" autocomplete="off"></label>'+(L.lines&&L.split?'':catChips(L.c,'lcat'))+'</div>';
  h+='<div class="sec row"><button class="k sm'+(L.d===TODAY?' on':'')+'" data-a="lday" data-d="'+TODAY+'">Today</button><button class="k sm'+(L.d===addD(TODAY,-1)?' on':'')+'" data-a="lday" data-d="'+addD(TODAY,-1)+'">Yesterday</button><input type="date" class="in" style="width:auto;flex:1;min-height:42px" id="l-d" value="'+L.d+'" max="'+TODAY+'" aria-label="Date"></div>';
  h+='<div class="sec row"><button class="k sm" data-a="lpm" aria-pressed="'+(L.pm==='other')+'">Not on the card</button><button class="k sm" data-a="lref" aria-pressed="'+!!L.ref+'">Refund</button><select class="in" style="width:auto;flex:1;min-height:42px;font-size:16px;padding:6px 12px" data-ch="lrep" aria-label="Repeats"><option value="">Just once</option>'+Object.keys(EVERY).map(function(k){return '<option value="'+k+'"'+(L.rep===k?' selected':'')+'>'+EVERY[k]+'</option>'}).join('')+'</select></div>';
  h+='<div class="sec"><label class="fl"><span>Note (optional)</span><input class="in" id="l-nt" value="'+esc(L.nt)+'" maxlength="120"></label>'+(L.r?'':'<div class="row"><button class="k sm" data-a="pick-r">Scan a receipt</button><button class="k sm" data-a="pick-csv">Upload Capital One file</button></div>')+'</div>';
  return h+'<div class="sticky">'+(ui.err?'<p class="err" role="alert">'+esc(ui.err)+'</p>':'')+'<button class="k go" data-a="lsave">Log '+(L.a?usd(+L.a||0):'it')+'</button></div>' };
function grab(){ var L=ui.L; if(!L) return; if($('l-a')&&+$('l-a').value!==+L.a){ L.a=String(round2(+$('l-a').value||0)); linesToRows(L) } if($('l-n')) L.n=$('l-n').value; if($('l-nt')) L.nt=$('l-nt').value; if($('l-d')&&$('l-d').value) L.d=$('l-d').value }
function applySay(v){ var L=ui.L,o=parseLine(v); L.say=v; if(o.a) L.a=o.a; if(o.n) L.n=o.n; if(o.d) L.d=o.d; if(o.c&&!L.picked) L.c=o.c; if(o.pm) L.pm=o.pm; if(o.ref) L.ref=true }
function saveLog(){ grab(); var L=ui.L,tot=round2(Number(L.a)||0),nm=(L.n||'').trim(),sg=L.ref?-1:1; ui.err='';
  if(!(tot>0)){ui.err='Enter an amount first.';return redraw()} if(!nm){ var c0=catById(L.c); if(c0) nm=c0.name; else {ui.err='Add where you spent it.';return redraw()} }
  var parts=L.split&&L.rows?L.rows.map(function(r){return {c:r.c,a:round2(sg*Number(r.a))}}):[{c:L.c,a:sg*tot}];
  if(parts.some(function(p){return !p.c||!catById(p.c)})){ui.err=L.split?'Pick a category for every item.':'Pick a category.';return redraw()}
  var rc=null; if(L.rep&&EVERY[L.rep]){ rc={id:'r'+Date.now().toString(36),n:nm,pm:L.pm,parts:parts.map(function(p){return {c:p.c,a:p.a}}),nt:L.nt,every:L.rep,day:+L.d.slice(8,10),start:L.d}; rc.next=nextDate(L.d,L.rep,rc.day); S.recurring=(S.recurring||[]).concat([rc]); saveSettings() }
  var before={}; Object.keys(TX[L.d.slice(0,7)]||{}).forEach(function(k){before[k]=1});
  var ym=addManual(TX,{d:L.d,n:nm,pm:L.pm,parts:parts,r:L.r,nt:(L.nt||'').trim(),rc:rc&&rc.id}); if(parts.length===1){S.rules[merchantKey(nm)]=parts[0].c;saveSettings()} saveMonth(ym); if(rc) runRecurring();
  var made=Object.keys(TX[ym]).filter(function(k){return !before[k]}),big=parts.slice().sort(function(a,b){return b.a-a.a})[0].c; ui.L=null; ui.ym=ym; ui.cat=big; home(); hit(big,sg>0?'−'+usd(tot):'+'+usd(tot));
  toast(nm+' logged'+(rc?'. Repeats '+EVERY[rc.every].toLowerCase():''),function(){ made.forEach(function(k){delete TX[ym][k]}); saveMonth(ym); if(rc){S.recurring=S.recurring.filter(function(r){return r.id!==rc.id});saveSettings()} render(); toast('Undone') }) }
function hit(id,word){ if(city){ city.focus(id,true); setTimeout(function(){city.pulse(id)},350) } setTimeout(function(){burst(word);haptic()},350) }
function scan(file){ if(!file) return; ui.L=blank(); var L=ui.L; L.busy=true; L.r='x'; open('log'); L.r='';
  toJpeg(file).then(function(b){ var pdf=b.type==='application/pdf',path=uid+'/'+TODAY.slice(0,7)+'/'+Date.now().toString(36)+(pdf?'.pdf':'.jpg');
    return sb.storage.from('receipts').upload(path,b,{contentType:b.type||'image/jpeg'}).then(function(u){ if(u.error) throw u.error; L.r=path; return sb.functions.invoke('read-receipt',{body:{path:path,categories:S.cats.map(function(c){return {id:c.id,name:c.name,items:((S.items||{})[c.id]||[]).map(function(i){return i.name})}})}}) }) })
  .then(function(res){ L.busy=false; if(ui.L!==L) return; var d=res&&res.data; if(res.error) return fnError(res.error).then(function(m){ L.r0=L.r; redrawLog(); toast(m||'Couldn’t read that one. Type it in below.') });
    if(!d||d.error){ redrawLog(); toast('That doesn’t look like a receipt. Type it in below.'); return }
    if(d.merchant) L.n=String(d.merchant).slice(0,60); if(d.total!=null&&!isNaN(+d.total)) L.a=String(+d.total); if(/^\d{4}-\d{2}-\d{2}$/.test(d.date||'')) L.d=d.date; if(d.category&&catById(d.category)) L.c=d.category; if(d.note) L.nt=String(d.note).slice(0,120);
    if(Array.isArray(d.lines)&&d.lines.length&&+L.a>0){ L.lines=d.lines.map(function(l){return {n:String(l.name||'Item'),a:+l.price||0,c:catById(l.category)?l.category:(L.c||'')}}); linesToRows(L) } redrawLog() })
  .catch(function(){ L.busy=false; if(ui.L!==L) return; redrawLog(); toast(navigator.onLine===false?'You’re offline. Type it in for now.':'Couldn’t send that photo. Type it in below.') }) }
function redrawLog(){ if(ui.panel==='log') redraw(); else if(!ui.panel&&!ui.intro&&ui.L&&ui.L.r) open('log') }
function csv(file){ if(!file) return; if(/\.(pdf|xlsx?|numbers|docx?)$/i.test(file.name)){toast('Choose the CSV version when you download from Capital One.');return}
  file.text().then(function(t){ var r=readStatement(t); if(r.error){toast(r.error);return} var o=importRows(S,TX,r.rows),rec=0; o.payRows.forEach(function(x){ if(addPayment({d:x.d,a:-x.a,from:x.pf,ym:x.fm})) rec++ }); o.months.forEach(saveMonth); if(rec) saveSettings();
    toast((o.added?o.added+' charge'+(o.added===1?'':'s')+' added':'Nothing new in that file')+(o.matched?', '+o.matched+' matched to ones you logged':'')+(rec?', '+rec+' payments recorded':'')); if(o.added){ui.skip={};open('sort')} else render() }).catch(function(){toast('That file couldn’t be read.')}) }

/* ---------- sort: a deck you flick ---------- */
function deck(){ var sk=ui.skip||(ui.skip={}),L=pending(TX); return L.filter(function(p){return !sk[p.id]}).concat(L.filter(function(p){return sk[p.id]})) }
P.sort=function(){ var L=deck(),h=hd('Sort'); if(!L.length) return h+'<p class="say">Everything has a home. Nothing to sort.</p>';
  var p=L[0],g=catById(p.t.s); h+='<p class="note" style="margin-bottom:12px">'+L.length+' to go. '+(g?'Flick right for '+esc(g.name)+', left for later, or tap a category.':'Tap a category, or flick left for later.')+'</p><div class="deck">';
  [2,1,0].forEach(function(i){ var q=L[i]; if(!q) return; h+='<div class="card'+(i?' b'+i:'')+'"'+(i?' aria-hidden="true"':' id="card" data-ym="'+q.ym+'" data-id="'+esc(q.id)+'"')+'><div><p class="st">'+esc(storeName(q.t.n))+'</p><p class="note" style="margin-top:10px">'+esc(q.t.n)+' · '+dLabel(q.t.d)+'</p></div><div class="row" style="justify-content:space-between"><span class="num">'+usd(q.t.a)+'</span>'+(i||!g?'':'<span class="k sm on" style="--c:'+color(g)+'"><i class="sw"></i>'+esc(g.name)+'?</span>')+'</div>'+(i?'':(g?'<span class="stamp y">'+esc(g.name)+'</span>':'')+'<span class="stamp n">Later</span>')+'</div>' });
  h+='</div><div class="sec">'+catChips(p.t.s,'scat')+'</div><div class="sec row"><button class="k sm bare" data-a="snot">Not an expense</button><button class="k sm bare" data-a="slater">Later</button></div>'; return h };
function assign(cat){ var p=deck()[0]; if(!p) return; var t=p.t,old=S.rules[merchantKey(t.n)]; t.c=cat; t.ok=true; S.rules[merchantKey(t.n)]=cat; saveMonth(p.ym); saveSettings(); haptic(); if(city) city.pulse(cat);
  toast(storeName(t.n)+' → '+catById(cat).name,function(){ var t=findT(p.ym,p.id); if(!t) return; t.ok=false;t.c=null; if(old) S.rules[merchantKey(t.n)]=old; else delete S.rules[merchantKey(t.n)]; saveMonth(p.ym);saveSettings();render() }); redraw(); if(!deck().length) burst('Sorted!') }
function flick(el,dir,fn){ el.style.transition='transform .22s ease-in'; el.style.transform='translateX('+dir*130+'%) rotate('+dir*18+'deg)'; setTimeout(fn,reduce?0:190) }
(function(){ var d=null; panel.addEventListener('pointerdown',function(e){ var c=e.target.closest('#card'); if(!c) return; d={x:e.clientX,c:c,dx:0}; try{c.setPointerCapture(e.pointerId)}catch(x){} c.style.transition='none' });
  panel.addEventListener('pointermove',function(e){ if(!d) return; d.dx=e.clientX-d.x; d.c.style.transform='translateX('+d.dx+'px) rotate('+d.dx*.05+'deg)'; var y=d.c.querySelector('.y'),n=d.c.querySelector('.n'); if(y) y.style.opacity=Math.max(0,d.dx/90); n.style.opacity=Math.max(0,-d.dx/90) });
  function end(){ if(!d) return; var q=d,t=findT(q.c.dataset.ym,q.c.dataset.id); d=null; if(q.dx>90&&t&&catById(t.s)) flick(q.c,1,function(){assign(t.s)}); else if(q.dx<-90) flick(q.c,-1,later); else { q.c.style.transition='transform .3s cubic-bezier(.2,1.5,.4,1)'; q.c.style.transform=''; q.c.querySelectorAll('.stamp').forEach(function(s){s.style.opacity=0}) } }
  panel.addEventListener('pointerup',end); panel.addEventListener('pointercancel',function(){ if(d) d.dx=0; end() }) })();
function findT(ym,id){return TX[ym]&&TX[ym][id]}
function later(){ var p=deck()[0]; if(p) ui.skip[p.id]=1; if(deck().every(function(x){return ui.skip[x.id]})) ui.skip={}; haptic(); redraw() }

/* ---------- pay: hold to lock it in ---------- */
P.pay=function(){ var T=all(ui.ym),L=S.cats.map(function(c){return {c:c,m:money(c,ui.ym)}}).filter(function(x){return x.m.owe>0}).sort(function(a,b){return b.m.owe-a.m.owe}),prev=shiftYM(TODAY.slice(0,7),-1),h=hd('I paid')+months();
  if(ui.ym!==prev){ var sv=ui.ym,o; ui.ym=prev; ui.P=null; o=all(prev).owe; ui.ym=sv; ui.P=null; if(o>0&&ui.ym===TODAY.slice(0,7)) h+='<div><button class="k sm" style="margin-bottom:14px" data-a="ym" data-by="-1">'+MN[+prev.slice(5,7)-1]+' still owes '+usd(o)+'</button></div>' }
  h+='<div><span class="lab">Still owe the card</span><p class="big num">'+usd(T.owe)+'</p>'+bar({b:T.sp,sp:T.sp,done:T.done,owe:T.owe,left:0})+'<p class="note">'+usd(T.sp)+' spent, '+usd(T.done)+' settled so far. Due by the 3rd.</p></div>';
  for(var i=0;i<L.length;i+=3){ h+=sec('Round '+(i/3+1),L.slice(i,i+3).map(function(x){ return '<div class="li" style="--c:'+color(x.c)+'"><i class="sw"></i><span class="g">'+esc(x.c.name)+(x.m.paid?'<small>'+usd(x.m.paid)+' already paid</small>':'')+'</span><input class="in num" style="width:104px;min-height:44px;padding:6px 10px;text-align:right" type="number" inputmode="decimal" step="0.01" min="0" id="pa-'+esc(x.c.id)+'" value="'+x.m.owe.toFixed(2)+'" aria-label="Amount paid from '+esc(x.c.name)+'"><button class="k sm hold" data-hold="paid" data-c="'+esc(x.c.id)+'" aria-label="Hold to mark '+esc(x.c.name)+' paid"><span>Hold</span></button></div>' }).join('')) }
  if(!L.length) h+='<p class="say" style="margin-top:18px">'+(T.sp?'Nothing left to pay for '+MN[+ui.ym.slice(5,7)-1]+'.':'No card charges in '+MN[+ui.ym.slice(5,7)-1]+' yet.')+'</p>'; else h+='<p class="note" style="margin-top:12px">Capital One takes 3 at a time, so they’re in rounds, biggest first. After you send one, hold its button to lock it in.</p>';
  var n=pending(TX).filter(function(p){return p.ym===ui.ym}).length; if(n) h+='<div class="sec"><button class="k sm" data-a="open" data-p="sort">'+n+' unsorted charge'+(n===1?' isn’t':'s aren’t')+' counted yet</button></div>';
  h+=sec('Log a different payment','<div class="row"><select class="in" id="op-c" style="flex:1 1 180px" aria-label="Paid from">'+catOpts('','Paid from…')+'<option value="__o">Another account</option></select><input class="in" id="op-a" type="number" inputmode="decimal" step="0.01" min="0" placeholder="0.00" style="flex:1 1 90px;width:90px" aria-label="Amount"><input class="in" id="op-d" type="date" value="'+TODAY+'" style="flex:1 1 140px;width:140px" aria-label="Date paid"><button class="k" data-a="opay">Add payment</button></div>'+(ui.err?'<p class="err" role="alert">'+esc(ui.err)+'</p>':''));
  var H=payState(ui.ym).list.slice().sort(function(a,b){return a.d<b.d?1:-1}); if(H.length) h+=sec('Paid so far',H.map(function(x){return '<div class="li"><span class="g">'+esc(payFromName(x))+'<small>'+dLabel(x.d)+'</small></span><span class="a">'+usd(x.a)+'</span><button class="k x sm" data-a="pdel" data-id="'+esc(x.id)+'" aria-label="Remove this payment">✕</button></div>'}).join('')); return h };
function pay(o,then){ o.ym=o.ym||ui.ym; o.man=1; if(!addPayment(o)){ toast('That exact payment is already logged for that day.'); return false } var id=S.payments[S.payments.length-1].id; saveSettings(); haptic(); burst('Paid!'); if(o.c&&city) city.pulse(o.c); redraw(); var c=catById(o.c); toast(usd(o.a)+' paid from '+(c?c.name:'another account'),function(){ S.payments=S.payments.filter(function(x){return x.id!==id}); saveSettings(); render() }); return true }
var HOLD={paid:function(b){ var i=$('pa-'+b.dataset.c),a=round2(+i.value||0); if(!(a>0)){toast('Enter how much you paid.');return} pay({d:TODAY,a:a,c:b.dataset.c}) }};
(function(){ var t=null,b=null; function stop(){ if(b){b.classList.remove('hd-on');b=null} clearTimeout(t) }
  document.addEventListener('pointerdown',function(e){ var h=e.target.closest('.hold'); if(!h) return; b=h; haptic(); h.classList.add('hd-on'); t=setTimeout(function(){ var q=b; if(!q||!q.isConnected) return stop(); ui.held=Date.now(); stop(); HOLD[q.dataset.hold](q) },640) });
  ['pointerup','pointercancel'].forEach(function(n){document.addEventListener(n,stop)});
  document.addEventListener('contextmenu',function(e){ if(e.target.closest('.hold,#core,canvas')) e.preventDefault() });
  document.addEventListener('click',function(e){ var h=e.target.closest('.hold'); if(!h) return; if(e.detail===0) HOLD[h.dataset.hold](h); else if(Date.now()-(ui.held||0)>500) toast('Keep holding until it fills.') }) })();

/* ---------- one tower, opened up ---------- */
P.tower=function(){ var c=catById(ui.cat),m=money(c,ui.ym),dl=daysLeft(ui.ym),L=[],g={},mt=TX[ui.ym]||{}; for(var id in mt){ var t=mt[id]; if(t.ok&&!t.x&&t.c===c.id){ L.push([id,t]); var k=storeName(t.n); g[k]=round2((g[k]||0)+t.a) } } L.sort(function(a,b){return a[1].d<b[1].d?1:-1});
  panel.style.setProperty('--c',color(c)); var h=hd(esc(c.name));
  h+='<div>'+bar(m)+'</div><dl class="stat"><div><dt>Budget</dt><dd>'+(m.b?usd(m.b):'Not set')+'</dd></div><div><dt>Spent to date</dt><dd>'+usd(m.sp)+'</dd></div><div><dt><i class="sw" style="--c:var(--teal);display:inline-block;margin-right:6px"></i>Paid off</dt><dd>'+usd(m.done)+'</dd></div><div><dt><i class="sw" style="--c:var(--mg);display:inline-block;margin-right:6px"></i>Still owe the card</dt><dd>'+usd(m.owe)+'</dd></div><div style="grid-column:1/-1"><dt><i class="sw" style="display:inline-block;margin-right:6px"></i>'+(m.left<0?'Over budget by':'Left to spend')+'</dt><dd style="font-size:34px" class="'+(m.left<0?'neg':'')+'">'+(m.b?usd(Math.abs(m.left)):'Set a budget')+(m.b&&m.left>0&&dl?' <span class="note" style="font-weight:400">about '+usd(Math.floor(m.left/dl*100)/100)+' a day</span>':'')+'</dd></div></dl>';
  if(m.paid>m.card) h+='<p class="note">You’ve paid '+usd(round2(m.paid-m.card))+' more than was charged to the card here.</p>';
  if(m.cash>0) h+='<p class="note">'+usd(m.cash)+' of this wasn’t on the card, so it counts as paid.</p>';
  if(m.owe>0) h+='<div class="row" style="margin-top:12px"><input class="in num" style="width:120px;text-align:right" type="number" inputmode="decimal" step="0.01" min="0" id="pa-'+esc(c.id)+'" value="'+m.owe.toFixed(2)+'" aria-label="Amount paid"><button class="k go hold" style="flex:1" data-hold="paid" data-c="'+esc(c.id)+'"><span>Hold to mark paid</span></button></div>';
  var mx=Math.max(500,Math.ceil(Math.max(m.b,m.sp)*1.6/50)*50); h+=sec('Budget','<div class="row" style="justify-content:space-between"><label for="bud" class="note">Drag to raise or lower the tower</label><input class="in num" style="width:120px;min-height:42px;text-align:right" id="budn" type="number" inputmode="decimal" min="0" step="1" value="'+(m.b||'')+'" placeholder="0" aria-label="Monthly budget"></div><input type="range" id="bud" min="0" max="'+mx+'" step="5" value="'+m.b+'" style="--v:'+(m.b/mx*100)+'%" aria-label="Budget slider"><label class="row note" style="min-height:40px"><input type="checkbox" id="budone"'+(S.overrides[ui.ym]?' checked':'')+' style="width:22px;height:22px;accent-color:#3FE3CF"> Only change '+MN[+ui.ym.slice(5,7)-1]+'</label>');
  var top=Object.keys(g).sort(function(a,b){return g[b]-g[a]}).slice(0,3); if(top.length>1) h+=sec('Where it goes',top.map(function(k){return '<div class="li"><span class="g">'+esc(k)+'</span><span class="a">'+usd(g[k])+'</span></div>'}).join(''));
  h+=sec(L.length?L.length+' charge'+(L.length===1?'':'s'):'No charges yet',L.map(function(x){var t=x[1];return '<div class="li"><span class="g">'+esc(storeName(t.n))+'<small>'+dLabel(t.d)+(t.nt?' · '+esc(t.nt):'')+(t.pm==='other'?' · not on the card':'')+'</small></span><span class="a">'+usd(t.a)+'</span><select class="in" style="width:44px;min-height:42px;padding:0;text-align:center;text-align-last:center;font-size:16px" data-ch="move" data-id="'+esc(x[0])+'" aria-label="Move or delete '+esc(t.n)+'"><option value="">⋯</option><optgroup label="Move to">'+S.cats.filter(function(q){return q.id!==c.id}).map(function(q){return '<option value="'+esc(q.id)+'">'+esc(q.name)+'</option>'}).join('')+'</optgroup>'+(t.src==='manual'?'<option value="__del">Delete</option>':'')+'</select></div>'}).join('')); return h };
function setBudget(v,save){ var id=ui.cat,mo=S.overrides[ui.ym],one=$('budone')&&$('budone').checked; v=Math.max(0,round2(+v||0)); if(save){ if(one){ if(!mo){ mo=S.overrides[ui.ym]={}; S.cats.forEach(function(c){mo[c.id]=S.defaults[c.id]||0}) } mo[id]=v } else { S.defaults[id]=v; if(mo) mo[id]=v } S.sampleBudgets=false; saveSettings(); redraw(); return }
  var c=catById(id),m=money(c,ui.ym),tot=Math.max(v,m.sp),mx=Math.min(maxT(ui.ym),1500); if(city&&tot) city.preview(id,Math.min(6.9,2.1+4.6*Math.sqrt(tot/mx)),m.sp/tot,v>0&&m.sp>v,Math.max(0,m.done)/tot) }

/* ---------- everything at once ---------- */
P.board=function(){ var T=all(ui.ym),h=hd('All of it')+months(); h+='<div style="--c:var(--sun)">'+bar(T)+legend(T)+'</div><dl class="stat"><div><dt>Budgeted</dt><dd>'+usd(T.b)+'</dd></div><div><dt>Spent to date</dt><dd>'+usd(T.sp)+'</dd></div>'+(T.inc?'<div><dt>Income</dt><dd>'+usd(T.inc)+'</dd></div><div><dt>'+(T.inc-T.sp<0?'Past your income':'Income left')+'</dt><dd class="'+(T.inc-T.sp<0?'neg':'')+'">'+usd(Math.abs(round2(T.inc-T.sp)))+'</dd></div>':'')+'</dl>';
  if(T.inc){ var u=round2(T.inc-T.b); h+='<p class="note">'+(u>0?usd(u)+' of your income isn’t in a budget yet.':u<0?'Your budgets add up to '+usd(-u)+' more than your income.':'Every dollar has a job.')+'</p>' } else h+='<button class="k sm" data-a="open" data-p="sys">Add your income</button>';
  return h+'<div class="sec board">'+S.cats.slice().sort(function(a,b){return money(b,ui.ym).sp-money(a,ui.ym).sp}).map(function(c){var m=money(c,ui.ym);return '<button class="li" style="--c:'+color(c)+'" data-a="goto" data-c="'+esc(c.id)+'"><span class="top"><span class="nm">'+esc(c.name)+'</span><span class="a">'+usd(m.sp)+(m.b?' of '+usd(m.b):'')+'</span></span>'+bar(m)+'<span style="display:block">'+legend(m)+'</span></button>'}).join('')+'</div>' };

/* ---------- Ziggy: search and ask in one line ---------- */
P.ask=function(){ var h=hd('Ziggy')+'<div class="row" style="flex-wrap:nowrap"><input class="in" id="q" type="search" value="'+esc(ui.q||'')+'" placeholder="Find a charge or ask anything" autocomplete="off" enterkeyhint="send" aria-label="Find a charge or ask Ziggy"><button class="k go" data-a="ask">Ask</button></div><div id="ans">'+answer()+'</div>'; return h };
function answer(){ var q=(ui.q||'').trim(),h=''; if(ui.busy) h+='<p class="say sec"><span class="wave"><i></i><i></i><i></i><i></i><i></i></span> Thinking…</p>'; else if(ui.ans) h+='<p class="say sec" role="status">'+esc(ui.ans)+'</p>';
  if(q&&!ui.busy) h+=results(q);
  if(!q){ if(!ui.ans&&!ui.busy) h+='<div class="sec chips">'+['Where did my money go?','What can I still spend this week?','What should I cut back on?'].map(function(x){return '<button class="k sm" data-a="askq" data-q="'+x+'">'+x+'</button>'}).join('')+'</div>';
    h+='<div class="sec">'+ziggyTips().map(function(t){return '<div class="tip '+(t.k==='warn'?'warn':t.k==='tip'?'tip2':'')+'">'+t.t+(t.act==='review'?' <button class="k sm bare" data-a="open" data-p="sort">Sort them</button>':'')+'</div>'}).join('')+'</div>'; if(S.ziggy&&S.ziggy.text) h+=sec('This week','<p class="say">'+esc(S.ziggy.text)+'</p>') } return h }
function results(q){ var f=fold(q),num=Number(q.replace(/[$,]/g,'')),isN=/\d/.test(q)&&!isNaN(num),cid={}; S.cats.forEach(function(c){ if(fold(c.name).indexOf(f)>=0) cid[c.id]=1 });
  var L=allCharges().filter(function(x){var t=x.t; return (isN&&Math.abs(Math.abs(t.a)-num)<.005)||fold(t.n).indexOf(f)>=0||fold(storeName(t.n)).indexOf(f)>=0||(t.nt&&fold(t.nt).indexOf(f)>=0)||cid[t.c]}).sort(function(a,b){return a.t.d<b.t.d?1:-1}); if(!L.length) return ui.ans?'':'<p class="note sec">No charges match. Tap Ask and I’ll answer instead.</p>';
  return sec(L.length+' charge'+(L.length===1?'':'s')+', '+usd(round2(L.reduce(function(s,x){return s+x.t.a},0))),L.slice(0,80).map(function(x){var t=x.t,c=catById(t.c);return '<div class="li"'+(c?' style="--c:'+color(c)+'"':'')+'>'+(c?'<i class="sw"></i>':'')+'<span class="g">'+esc(storeName(t.n))+'<small>'+dLabel(t.d)+(x.ym.slice(0,4)!==TODAY.slice(0,4)?', '+x.ym.slice(0,4):'')+' · '+(c?esc(c.name):'Needs sorting')+(t.nt?' · '+esc(t.nt):'')+'</small></span><span class="a">'+usd(t.a)+'</span></div>'}).join('')) }
function paint(){ var a=$('ans'); if(a) a.innerHTML=answer() }
function ask(q){ q=(q||'').trim(); if(!q||ui.busy) return; ui.q=''; if($('q')) $('q').value=''; ui.busy=true; ui.ans=''; paint(); ziggyCall({mode:'ask',question:q,summary:sumUp()}).then(function(t){ui.ans=t;speak(t)}).catch(function(){ui.ans='I couldn’t get to that right now. Check your connection and try again.'}).then(function(){ui.busy=false;paint()}) }
function sumUp(){ var s=ziggySummary(),ym=TODAY.slice(0,7),sv=ui.P; ui.P=null; s.categories.forEach(function(r){ var c=S.cats.filter(function(x){return x.name===r.name})[0],m=money(c,ym); r.paidOff=m.done; r.stillOwedToCard=m.owe; r.left=m.left }); ui.P=sv; return s }
function askWeekly(){ var wk=ziggyWeek(); if(ui.wkb||!allCharges().length||(S.ziggy&&S.ziggy.wk===wk)) return; ui.wkb=true; ziggyCall({mode:'weekly',summary:sumUp()}).then(function(t){ S.ziggy={wk:wk,text:t,at:new Date().toISOString()}; saveSettings(); if(!ui.q) paint() }).catch(function(){}).then(function(){ui.wkb=false}) }

/* ---------- settings + sign in ---------- */
function tog(k,t,on){ return '<button class="li" data-a="tog" data-k="'+k+'" role="switch" aria-checked="'+!!on+'"><span class="g">'+t+'</span><span class="k sm'+(on?' on':'')+'" aria-hidden="true">'+(on?'On':'Off')+'</span></button>' }
P.sys=function(){ ensureIncomes(); return hd('Settings')
  +sec('Income','<p class="note">What you take home each month.</p>'+S.incomes.map(function(i){return '<div class="li"><input class="in" style="flex:1" data-ch="incn" data-id="'+esc(i.id)+'" value="'+esc(i.name)+'" aria-label="Income name"><input class="in num" style="width:120px;text-align:right" type="number" inputmode="decimal" data-ch="inca" data-id="'+esc(i.id)+'" value="'+i.amt+'" aria-label="Monthly amount"><button class="k x sm" data-a="incdel" data-id="'+esc(i.id)+'" aria-label="Remove '+esc(i.name)+'">✕</button></div>'}).join('')+'<button class="k sm bare" data-a="incadd">Add income</button>')
  +sec('Alerts','<p class="note">Monday 8am: what’s left. Friday 9am: what you spent and what to pay.</p>'+(isIOS&&!isStandalone()?'<p class="err">Open this from your Home Screen icon to turn alerts on.</p>':'')+'<div class="row" style="margin-top:10px">'+(ui.pushOn?'<button class="k sm" data-a="ptest">Send a test</button><button class="k sm bare" data-a="poff">Turn off</button>':'<button class="k go" data-a="pon">Turn on alerts</button>')+'</div>')
  +sec('Feel',tog('haptics','Tap feedback',S.haptics!==false)+tog('voice','Ziggy reads answers out loud',S.voice)+('DeviceOrientationEvent' in window?tog('tilt','City moves when you tilt your phone',ui.tilt):''))
  +sec('Data','<button class="k sm" data-a="pick-csv">Upload Capital One file</button>')
  +sec('Classic version','<p class="note">Clover, category groups, adding or renaming categories, repeating charges and backups live there. Same data.</p><button class="k sm" style="margin-top:10px" data-a="classic">Switch to Classic</button>')
  +sec('Account','<p class="note">'+esc(ui.email||'')+'</p><button class="k sm bare" data-a="out">Sign out</button>') };
P.auth=function(){ var m=ui.auth; return '<div class="hd" style="margin-top:16vh"><h2>'+(m==='up'?'Get started':m==='forgot'?'Reset password':'Welcome back')+'</h2></div><form id="af"><label class="fl"><span>Email</span><input class="in" type="email" id="au-e" autocomplete="email" value="'+esc(ui.ae||'')+'"></label>'+(m==='forgot'?'':'<label class="fl"><span>Password'+(m==='up'?', at least 8 characters':'')+'</span><input class="in" type="password" id="au-p" autocomplete="'+(m==='up'?'new-password':'current-password')+'"></label>')+'<button class="k go" style="width:100%;min-height:54px">'+(m==='up'?'Create account':m==='forgot'?'Send reset link':'Sign in')+'</button>'+(ui.err?'<p class="err" role="alert">'+esc(ui.err)+'</p>':'')+(ui.msg?'<p class="say" style="margin-top:12px">'+esc(ui.msg)+'</p>':'')+'</form><div class="row" style="margin-top:14px">'+(m==='in'?'<button class="k sm bare" data-a="am" data-m="up">Create account</button><button class="k sm bare" data-a="am" data-m="forgot">Forgot password</button>':'<button class="k sm bare" data-a="am" data-m="in">Back to sign in</button>')+'</div>' };
document.addEventListener('submit',function(e){ if(e.target.id!=='af') return; e.preventDefault(); var em=$('au-e').value.trim(),pw=($('au-p')||{}).value,m=ui.auth; ui.ae=em; ui.err=ui.msg=''; if(!/.+@.+\..+/.test(em)){ui.err='Enter your email address.';return redraw()}
  if(m==='forgot'){ sb.auth.resetPasswordForEmail(em,{redirectTo:ROOT}).then(function(r){ if(r.error) ui.err=authErrText(r.error); else ui.msg='Check your email for the link.'; redraw() }); return }
  if(!pw||(m==='up'&&pw.length<8)){ui.err=m==='up'?'Use at least 8 characters.':'Enter your password.';return redraw()}
  (m==='up'?sb.auth.signUp({email:em,password:pw,options:{emailRedirectTo:ROOT}}):sb.auth.signInWithPassword({email:em,password:pw})).then(function(r){ if(r.error){ui.err=authErrText(r.error);return redraw()} if(m==='up'&&!r.data.session){ui.auth='in';ui.msg='Open the email we just sent, tap the link, then sign in here.';redraw()} }) });

/* ---------- touch light on every button ---------- */
document.addEventListener('pointerdown',function(e){ var k=e.target.closest('.k'); if(!k) return; var r=k.getBoundingClientRect(),x=e.clientX-r.left,y=e.clientY-r.top; k.style.setProperty('--x',x+'px'); k.style.setProperty('--y',y+'px'); k.style.setProperty('--ry',((x/r.width-.5)*16)+'deg'); k.style.setProperty('--rx',((.5-y/r.height)*16)+'deg'); k.classList.add('lit'); ui.lit=k });
document.addEventListener('pointermove',function(e){ var k=ui.lit; if(!k) return; var r=k.getBoundingClientRect(); k.style.setProperty('--x',(e.clientX-r.left)+'px'); k.style.setProperty('--y',(e.clientY-r.top)+'px') });
['pointerup','pointercancel'].forEach(function(n){document.addEventListener(n,function(){ var k=ui.lit; ui.lit=null; if(k) setTimeout(function(){k.classList.remove('lit');k.style.setProperty('--rx','0deg');k.style.setProperty('--ry','0deg')},60) })});

/* ---------- actions ---------- */
document.addEventListener('click',function(e){ var b=e.target.closest('[data-a]'); if(!b) return; var a=b.dataset.a,d=b.dataset,L=ui.L; haptic();
  if(a==='undo'){ var u=undoFn; $('toast').hidden=true; if(u) u() }
  else if(a==='open'){ if(d.p==='pay'&&!ui.panel) ui.ym=ui.ym; open(d.p) } else if(a==='close') home(); else if(a==='fan') fanGo(d.p)
  else if(a==='spin'){ var ix=S.cats.findIndex(function(c){return c.id===ui.cat}),n=S.cats.length; ui.cat=S.cats[(ix+ +d.by+n)%n].id; if(city) city.go(+d.by); drawFocus() }
  else if(a==='tower') open('tower'); else if(a==='goto'){ ui.cat=d.c; if(city) city.focus(d.c,true); open('tower') }
  else if(a==='ym'){ ui.ym=shiftYM(ui.ym,+d.by); redraw() }
  else if(a==='key'){ grab(); var k=d.k,v=L.a; if(k==='⌫') v=v.slice(0,-1); else if(k==='.'){ if(v.indexOf('.')<0) v=(v||'0')+'.' } else if(!/\.\d\d$/.test(v)&&v.length<8) v=v==='0'?k:v+k; L.a=v; var m=$('l-amt'); m.textContent=(L.ref?'−':'')+'$'+(v||'0'); m.classList.toggle('z',!v); var go=panel.querySelector('[data-a=lsave]'); if(go) go.textContent='Log '+(v?usd(+v||0):'it') }
  else if(a==='lcat'){ L.c=d.c; L.picked=true; panel.querySelectorAll('[data-a=lcat]').forEach(function(q){ var on=q===b; q.classList.toggle('on',on); q.setAttribute('aria-pressed',on) }) } else if(a==='lday'){ grab(); L.d=d.d; redraw() } else if(a==='lpm'){ grab(); L.pm=L.pm==='card'?'other':'card'; b.setAttribute('aria-pressed',L.pm==='other') } else if(a==='lref'){ grab(); L.ref=!L.ref; redraw() }
  else if(a==='lsave') saveLog(); else if(a==='pick-r') $('f-receipt').click(); else if(a==='pick-csv') $('f-csv').click()
  else if(a==='scat') assign(d.c); else if(a==='slater') later(); else if(a==='snot'){ var p=deck()[0]; p.t.x=true; saveMonth(p.ym); toast('Left out of your spending',function(){var t=findT(p.ym,p.id); if(t) delete t.x;saveMonth(p.ym);render()}); redraw() }
  else if(a==='opay'){ var c=$('op-c').value,am=round2(+$('op-a').value||0),dt=$('op-d').value; ui.err=!c?'Choose where the payment came from.':!(am>0)?'Enter the amount.':!dt?'Enter the date.':''; if(ui.err) return redraw(); pay(c==='__o'?{d:dt,a:am,from:'Other account'}:{d:dt,a:am,c:c}) }
  else if(a==='pdel'){ var x=S.payments.filter(function(q){return q.id===d.id})[0]; S.payments=S.payments.filter(function(q){return q.id!==d.id}); saveSettings(); redraw(); toast('Payment removed',function(){S.payments.push(x);saveSettings();render()}) }
  else if(a==='ask') ask($('q').value); else if(a==='askq') ask(d.q)
  else if(a==='tog'){ if(d.k==='tilt') tilt(!ui.tilt); else { S[d.k]=d.k==='haptics'?S.haptics===false:!S[d.k]; saveSettings(); if(d.k==='voice') speak('Ziggy here.'); redraw() } }
  else if(a==='incadd'){ S.incomes.push({id:'i'+Date.now().toString(36),name:'Income',amt:0}); saveSettings(); redraw() } else if(a==='incdel'){ var od=S.incomes; S.incomes=od.filter(function(i){return i.id!==d.id}); delete S.incomeOv; saveSettings(); redraw(); toast('Income removed',function(){S.incomes=od;saveSettings();render()}) }
  else if(a==='pon') enablePush(); else if(a==='ptest') testPush(); else if(a==='poff') disablePush()
  else if(a==='classic'){ try{localStorage.setItem('bb-look','classic')}catch(x){} look('classic'); location.href='../' }
  else if(a==='out'){ sb.auth.signOut() } else if(a==='am'){ ui.auth=d.m; ui.err=ui.msg=''; redraw() } });
document.addEventListener('change',function(e){ var t=e.target,c=t.dataset.ch,L=ui.L; if(t.id==='f-receipt'){ var f=t.files[0]; t.value=''; scan(f); return } if(t.id==='f-csv'){ var g=t.files[0]; t.value=''; csv(g); return }
  if(t.id==='bud'||t.id==='budn'){ setBudget(t.value,true); return } if(t.id==='l-d'){ grab(); redraw(); return } if(t.id==='l-a'){ grab(); L.a=String(round2(+t.value||0)); linesToRows(L); redraw(); return } if(t.id==='l-say'){ grab(); applySay(t.value); redraw(); return }
  if(c==='line'){ grab(); L.lines[+t.dataset.i].c=t.value; linesToRows(L); redraw() } else if(c==='lrep') L.rep=t.value;
  else if(c==='move'&&t.value){ var id=t.dataset.id,ym=ui.ym,x=TX[ym][id]; if(!x) return; if(t.value==='__del'){ var gone=x.g?deleteGroup(TX,ym,x.g):null; if(!gone){gone={};gone[id]=x;delete TX[ym][id]} saveMonth(ym); redraw(); toast('Deleted',function(){Object.assign(TX[ym],gone);saveMonth(ym);render()}) } else { var o=x.c; x.c=t.value; S.rules[merchantKey(x.n)]=x.c; saveMonth(ym); saveSettings(); redraw(); toast('Moved to '+catById(x.c).name,function(){var x=findT(ym,id); if(!x) return; x.c=o;S.rules[merchantKey(x.n)]=o;saveMonth(ym);saveSettings();render()}) } }
  else if(c==='incn'||c==='inca'){ S.incomes.forEach(function(i){ if(i.id===t.dataset.id){ if(c==='incn') i.name=t.value.trim()||'Income'; else i.amt=round2(Math.max(0,+t.value||0)) } }); delete S.incomeOv; saveSettings(); toast('Income saved') } });
document.addEventListener('input',function(e){ var t=e.target; if(t.id==='q'){ ui.q=t.value; ui.ans=''; clearTimeout(ui.qt); ui.qt=setTimeout(paint,140) } else if(t.id==='bud'){ t.style.setProperty('--v',(t.value/t.max*100)+'%'); $('budn').value=t.value; setBudget(t.value) } else if(t.id==='l-say'){ applySay(t.value); var L=ui.L; $('l-amt').textContent='$'+(L.a||'0'); $('l-amt').classList.toggle('z',!L.a); if($('l-n')) $('l-n').value=L.n; panel.querySelectorAll('[data-a=lcat]').forEach(function(b){b.classList.toggle('on',b.dataset.c===L.c)}) } });
document.addEventListener('keydown',function(e){ if(e.key==='Enter'&&e.target.id==='q'){ e.preventDefault(); ask(e.target.value) } else if(e.key==='Enter'&&e.target.id==='l-say'){ e.target.blur() } else if(e.key==='Escape'){ if(!$('fan').hidden) closeFan(); else if(ui.panel&&uid) home(); else endIntro() } else if(!ui.panel&&uid&&/^Arrow(Left|Right)$/.test(e.key)){ var b=hud.querySelector('[data-by="'+(e.key==='ArrowRight'?1:-1)+'"]'); if(b) b.click() } });
function tilt(on){ function h(e){ if(city) city.tilt(Math.max(-1,Math.min(1,(e.gamma||0)/28)),Math.max(-1,Math.min(1,((e.beta||45)-45)/28))) } if(!on){ ui.tilt=false; if(ui.th) removeEventListener('deviceorientation',ui.th); if(city) city.tilt(0,0); redraw(); return }
  var go=function(){ ui.tilt=true; ui.th=h; addEventListener('deviceorientation',h); redraw() },D=window.DeviceOrientationEvent; if(D&&D.requestPermission) D.requestPermission().then(function(r){ if(r==='granted') go(); else toast('Motion access was declined.') }).catch(function(){toast('Motion isn’t available here.')}); else go() }

/* ---------- opening: verse painted on the sky, then down into the city ---------- */
var HOT=/^(lord|god|hope|strong|strength|courageous|courage|peace|trust|abound|faithfulness|mercies|refuge|good|love|new|shepherd|help|uphold|kingdom|prosper|future|heart|eagles|harvest|cheerful|glorious|grace|prayer|thanksgiving|plans|cares|renew|content|diligent|plenty)$/i;
function intro(){ ui.intro=true; setMode('intro'); $('verse').classList.remove('on'); clearTimeout(ui.it); var my=ui.iv=(ui.iv||0)+1,go=function(){ if(my===ui.iv&&ui.intro) verse() },font=document.fonts&&document.fonts.load?document.fonts.load('40px Marker').catch(function(){}):0;
  Promise.race([Promise.all([font,ui.ready]),new Promise(function(r){setTimeout(r,1600)})]).then(go); ui.it=setTimeout(endIntro,14000) }
function verse(){ var held=null; try{held=sessionStorage.getItem('zv');sessionStorage.removeItem('zv')}catch(e){} if(held!=null&&VERSES[+held]) ui.verse=+held; else pickVerse(); var v=VERSES[ui.verse],w=v[0].split(' '),n=v[0].length,st=reduce||held!=null?0:Math.min(85,1900/w.length),fs=Math.min(n<70?46:n<110?38:n<150?31:26,innerWidth*(n<70?.108:n<110?.092:n<150?.077:.067)); if(innerWidth>900) fs*=1.35;
  $('verse').style.fontSize=fs+'px'; $('verse').innerHTML=w.map(function(x,i){ var k=x.replace(/[^a-z]/gi,''); return '<span class="'+(HOT.test(k)?(/^(lord|god)$/i.test(k)||i%2?'t':'m'):'')+'" style="--dl:'+(80+i*st)+'ms">'+esc(x)+'</span>' }).join(' ')+'<span class="rf" style="--dl:'+(260+w.length*st)+'ms">'+esc(v[1])+' (BSB)</span>'; $('verse').classList.add('on'); clearTimeout(ui.it); ui.it=setTimeout(endIntro,1400+w.length*st+Math.min(3200,n*24)) }
function endIntro(quiet){ if(!ui.intro) return; ui.intro=false; clearTimeout(ui.it); ui.iv++; $('verse').classList.remove('on'); if(quiet!==true&&!ui.panel) { if(uid) home(); else open('auth') } }

/* ---------- data in, data out ---------- */
function countAll(T){ var n=0; for(var k in T) n+=Object.keys(T[k]).length; return n }
function loadAll(){ if(!sb||!uid||!ui.live) return; if(flushing||Object.keys(dirty).length){ui.reload=true;flush();return}
  var me=uid,seq=ui.seq; sb.auth.getSession().then(function(x){ var q=x.data.session; if(!q||q.user.id!==me) throw 0; return Promise.all([sb.from('user_settings').select('data').eq('user_id',uid).maybeSingle(),sb.from('user_months').select('ym,items').eq('user_id',uid)]) }).then(function(r){ if(r[0].error||r[1].error) throw r[0].error||r[1].error; if(uid!==me) return; if(ui.seq!==seq){ui.reload=true;flush();return} if(!r[0].data&&(countAll(TX)||(S.payments||[]).length)) throw 0;
    var fresh=!r[0].data; S=fresh?freshSettings():Object.assign(freshSettings(),r[0].data.data||{}); TX={}; (r[1].data||[]).forEach(function(x){TX[x.ym]=x.items||{}}); if(!fresh) migrate(r[0].data.data); var tz=Intl.DateTimeFormat().resolvedOptions().timeZone; if(fresh||(tz&&S.tz!==tz)){S.tz=tz;saveSettings()}
    loaded=true; runRecurring(); saveCache(); setStatus('',''); settle() }).catch(function(){ loaded=true; setStatus('local','Offline. Showing what’s saved on this device.'); settle() }) }
document.addEventListener('pointerdown',function(){ui.down=true},true);
['pointerup','pointercancel'].forEach(function(n){addEventListener(n,function(){ ui.down=false; if(ui.wait){ ui.wait=false; setTimeout(settle,60) } },true)});
function settle(){ if(ui.down){ui.wait=true;return} sync(); var f=document.activeElement; if(ui.panel&&panel.contains(f)&&/INPUT|SELECT/.test(f.tagName)) return; if(ui.intro) return; if(ui.panel==='log'||ui.panel==='tower'&&ui.lit) return; if(ui.panel) redraw(); else if(hud.hidden) home(); else drawHud() }
/* the sign-in saved on this device: lets the app open straight to your numbers, even with no signal */
function saved(){ try{ var o=JSON.parse(localStorage.getItem('sb-'+SB_URL.split('//')[1].split('.')[0]+'-auth-token')||'null'); return o&&o.user&&o.refresh_token?o:null }catch(e){ return null } }
function setUser(s,peek){ var nu=s&&s.user?s.user.id:null; if(!nu&&uid&&saved()) return; if(nu&&!peek&&!ui.live){ ui.live=true; if(nu===uid){ loadAll(); checkPush(); return } } if(!nu) ui.live=false; if(nu===uid) return; uid=nu; if(!uid){ S=freshSettings();TX={};dirty={};ui.panel='';hud.hidden=true;$('dock').hidden=true; if(!ui.intro) open('auth'); return }
  ui.email=s.user.email; dirty={}; loaded=loadCache(); ui.cat=S.cats[0]&&S.cats[0].id; if(ui.panel==='auth'){ ui.panel=''; panel.hidden=true; intro() } sync(); flush(); if(ui.live){loadAll();checkPush()} route() }
function route(){ var h=location.hash.slice(1),p={week:'pay',pay:'pay',left:'board',cats:'board',add:'log',sort:'sort',settings:'sys'}[h]; if(!p||!uid) return; try{history.replaceState(null,'',location.pathname)}catch(e){} open(p) }
function look(v){ try{ caches.open('bloom-look').then(function(c){c.put('look',new Response(v))}) }catch(e){} }

/* ---------- start ---------- */
try{localStorage.setItem('bb-look','v2')}catch(e){} look('v2');
var okReady; ui.ready=new Promise(function(r){okReady=r});
try{ if(!window.createCity) throw 0; city=window.createCity($('city'),{onFocus:function(id){ ui.cat=id; if(ui.intro) return; if(!ui.panel){haptic();drawFocus()} else if(ui.panel==='tower'){ haptic(); redraw(); panel.scrollTop=0 } },onOpen:function(id){ ui.cat=id; if(ui.panel==='tower') return; haptic(); open('tower') },onTapSky:function(){ if(ui.intro) endIntro(); else if(!$('fan').hidden) closeFan(); else if(ui.panel==='tower'||(ui.panel&&ui.panel!=='log'&&ui.panel!=='auth')) home() },onLost:function(){ $('flat').hidden=false },onBack:function(){ $('flat').hidden=true },onReady:function(){ okReady() }}) }catch(e){ city=null; okReady(); $('flat').hidden=false; $('flat').addEventListener('click',function(){endIntro()}) }
intro();
if(!sb){ toast('Open again with internet to sign in.') } else { sb.auth.onAuthStateChange(function(ev,s){ setTimeout(function(){setUser(s)},0) }); sb.auth.getSession().then(function(r){ if(r.data.session) setUser(r.data.session) }); var sv=saved(); if(sv) setUser(sv,true) }
addEventListener('online',function(){ sb&&sb.auth.getSession().then(function(r){ if(r.data.session) setUser(r.data.session); flush(); loadAll() }) }); addEventListener('hashchange',route);
document.addEventListener('visibilitychange',function(){ if(document.hidden){ui.away=Date.now();return} var t=todayStr(); if(t!==TODAY){ if(ui.ym===TODAY.slice(0,7)) ui.ym=t.slice(0,7); TODAY=t } if(uid){ route(); loadAll(); navigator.serviceWorker&&navigator.serviceWorker.getRegistration().then(function(r){r&&r.update()}).catch(function(){}); if(!ui.panel&&ui.away&&Date.now()-ui.away>6e5){ hud.hidden=true; $('dock').hidden=true; intro() } } });
if('serviceWorker' in navigator&&location.protocol.indexOf('http')===0){ var had=!!navigator.serviceWorker.controller,rl=false; navigator.serviceWorker.addEventListener('controllerchange',function(){ if(had&&!rl&&!ui.panel&&!ui.down){rl=true; if(ui.intro) try{sessionStorage.setItem('zv',ui.verse)}catch(e){} location.reload()} }); navigator.serviceWorker.register('../sw.js').then(function(r){r.update()}).catch(function(){}) }

})();
