/* Plush (Raj Nirmal) — operations app: sales & returns, stock, production, what to make, P&L, masters, TKC link.
   Loaded after the shared core (logins, team access, tasks & doer scoring) in index.html. */

/* ================= language ================= */
const HI={Home:'होम',Sales:'सेल',Production:'प्रोडक्शन',Tasks:'काम',More:'और',Stock:'स्टॉक','What to make':'क्या बनाना है','P&L':'लाभ-हानि',
 Masters:'मास्टर','TKC link':'TKC लिंक','Team access':'टीम एक्सेस',Settings:'सेटिंग्स',Save:'सेव करें',Cancel:'रद्द',Back:'वापस',Copy:'कॉपी',
 'Upload report':'रिपोर्ट अपलोड','Net sales':'नेट सेल','Returns':'रिटर्न','Return %':'रिटर्न %','Profit (est.)':'अनुमानित मुनाफा',
 'In-house stock':'गोदाम स्टॉक','FBA stock':'FBA स्टॉक','Running out':'खत्म हो रहा','Lost sales':'खोई हुई सेल','Open lots':'चालू लॉट',
 'Delayed lots':'देरी वाले लॉट','My tasks':'मेरे काम','New lot':'नया लॉट','Receive':'प्राप्त करें','Send on':'आगे भेजें','Rejects':'रिजेक्ट',
 Reason:'कारण',Qty:'मात्रा',Date:'तारीख',Article:'आर्टिकल',Colour:'कलर',Size:'साइज़',Lot:'लॉट','Lot no':'लॉट नं',Stage:'स्टेज',
 Approve:'मंज़ूर करें','Stock entry':'स्टॉक एंट्री',Expenses:'खर्च','Fabric request':'फैब्रिक रिक्वेस्ट',Notes:'नोट',Edit:'बदलें',Delete:'हटाएं',
 Yesterday:'कल','This month':'इस महीने',Due:'डिलीवरी',All:'सभी',Search:'खोजें',Amount:'रकम',Status:'स्थिति','Days of cover':'कितने दिन चलेगा',Tasks2:'काम'};
const ROLES=[['owner','Owner','मालिक'],['planner','Planner','प्लानर'],['supervisor','Production supervisor','प्रोडक्शन सुपरवाइज़र'],['store','Store','स्टोर'],
 ['online','Online & dispatch','ऑनलाइन व डिस्पैच'],['accounts','Accounts','अकाउंट्स'],['hr','HR','HR']];
const STAGES=[['cutting','Cutting','कटिंग'],['printing','Printing @ TKC','प्रिंटिंग @ TKC'],['stitching','Stitching','सिलाई'],['kaaj','Kaaj / label','काज / लेबल'],['press','Press','प्रेस'],['packing','Packing','पैकिंग']];

/* ================= data ================= */
const COLS=['access','members','depts','people','tasks','templates','articles','listings','sales','uploads','stockmv','plots','expenses','fabreq'];
const S={config:null};COLS.forEach(c=>S[c]={});S.pos={};S.lots={};S.parties={};
const LOCS=[['inhouse','In-house','गोदाम'],['fk_fba','Flipkart FBA','फ्लिपकार्ट FBA'],['amz_fba','Amazon FBA','अमेज़न FBA'],['returns','Returns to check','चेक होने वाले रिटर्न'],['reject','Reject','रिजेक्ट']];
const SELL=['inhouse','fk_fba','amz_fba'];
const locName=k=>{const l=LOCS.find(x=>x[0]===k);return l?(LANG==='hi'?l[2]:l[1]):(k||'—')};
const DEF_CONFIG={firmName:'Raj Nirmal',brand:'Plush',
 portals:[{k:'amazon',name:'Amazon',ship:'amz_fba',fee:30},{k:'flipkart',name:'Flipkart',ship:'fk_fba',fee:28},{k:'meesho',name:'Meesho',ship:'inhouse',fee:12},{k:'myntra',name:'Myntra',ship:'inhouse',fee:30},{k:'website',name:'Own website',ship:'inhouse',fee:3}],
 stageDays:{cutting:2,printing:4,stitching:4,kaaj:1,press:1,packing:1},
 targetCover:30,fbaCover:21,lowCover:7,holdReturnPct:35,
 expenseHeads:['Ads','Salary','Rent','Electricity','Packing material','Courier','Other'],
 rejectReasons:['Fabric fault','Cutting fault','Print fault','Stitching fault','Stain','Short received','Other']};
const C=k=>{const c=cfg();return c[k]!==undefined?c[k]:DEF_CONFIG[k]};
function autoSync(){}
const portals=()=>C('portals');
const portal=k=>portals().find(p=>p.k===k)||{k,name:k||'—',ship:'inhouse',fee:0};

/* ================= access ================= */
const MODS=[['sales','Sales & returns'],['stock','Stock'],['production','Production'],['plan','What to make'],['pl','P&L & expenses'],['masters','Articles & listings'],['tkc','TKC link'],['tasks','Tasks']];
const STEPS=[['import','Upload portal reports'],['lot','Create lots'],['move','Receive / send on at stages'],['stock','Stock transfers & return grading'],['expense','Expense entry'],['master','Edit articles & listings']];
const PRESETS={
 owner:{modules:MODS.map(m=>m[0]),steps:STEPS.map(s=>s[0]),taskScope:'all'},
 planner:{modules:['plan','production','stock','sales','masters','tkc','tasks'],steps:['lot','master'],taskScope:'dept'},
 supervisor:{modules:['production','tkc','tasks'],steps:['move'],taskScope:'dept'},
 store:{modules:['stock','production','tkc','tasks'],steps:['stock','move'],taskScope:'own'},
 online:{modules:['sales','stock','masters','tasks'],steps:['import','stock'],taskScope:'own'},
 accounts:{modules:['pl','sales','tasks'],steps:['expense','import'],taskScope:'own'},
 hr:{modules:['tasks'],steps:[],taskScope:'all'}};
const VIEW_MOD={sales:'sales',link:'sales',stock:'stock',prod:'production',plot:'production',plan:'plan',pl:'pl',masters:'masters',article:'masters',tkc:'tkc',tasks:'tasks',task:'tasks'};

/* ================= masters ================= */
const artsArr=()=>vals(S.articles).sort((a,b)=>String(a.code).localeCompare(String(b.code),'en',{numeric:true}));
const activeArts=()=>artsArr().filter(a=>a.active!==false);
const art=id=>S.articles[id]||{code:'?',name:'',sizes:[],colours:[]};
const skuKey=(aid,col,size)=>aid+'|'+col+'|'+size;
const skuParts=k=>{const [a,c,s]=String(k).split('|');return {a,c,s}};
const skuLabel=k=>{if(!k)return '—';const p=skuParts(k);return art(p.a).code+' · '+p.c+' · '+p.s};
const normS=s=>String(s||'').toLowerCase().replace(/[^a-z0-9]/g,'');
function allSkus(){const out=[];activeArts().forEach(a=>(a.colours||[]).forEach(c=>(a.sizes||[]).forEach(s=>out.push(skuKey(a.id,c,s)))));return out}
let _lm=null,_lmv=-1;
function listingMap(){if(_lmv===VER)return _lm;const m={};
  allSkus().forEach(k=>{const p=skuParts(k);m['*|'+normS(art(p.a).code+p.c+p.s)]=k});
  vals(S.listings).forEach(l=>{m[l.portal+'|'+normS(l.psku)]=l.k});_lm=m;_lmv=VER;return m}
function matchSku(portalK,psku){const m=listingMap();return m[portalK+'|'+normS(psku)]||m['*|'+normS(psku)]||''}

/* ================= derived numbers (recomputed once per data change) ================= */
let VER=0,_D=null,_Dv=-1;
function D(){if(_Dv===VER&&_D)return _D;const td=today(),from30=addDays(td,-29);
  const stock={},sold30={},ret30={},amt30={},locSold30={},byDay={},soldDay={};
  const add=(k,loc,q)=>{if(!k||!loc)return;(stock[k]=stock[k]||{});stock[k][loc]=(stock[k][loc]||0)+q};
  const dd=(k,d,q)=>{if(!k||!d)return;(byDay[k]=byDay[k]||{});byDay[k][d]=(byDay[k][d]||0)+q};
  vals(S.stockmv).forEach(m=>{const q=num(m.q);if(m.from)add(m.k,m.from,-q);if(m.to)add(m.k,m.to,q);
    const sv=(SELL.includes(m.to)?q:0)-(SELL.includes(m.from)?q:0);if(sv)dd(m.k,m.d,sv)});
  vals(S.sales).forEach(r=>{if(!r.k||r.ty==='F')return;const q=num(r.q)||1;
    if(r.ty==='S'){add(r.k,r.loc||'inhouse',-q);dd(r.k,r.d,-q);(soldDay[r.k]=soldDay[r.k]||{})[r.d]=1;if(r.d>=from30){sold30[r.k]=(sold30[r.k]||0)+q;amt30[r.k]=(amt30[r.k]||0)+num(r.a);const lk=r.k+'@'+(r.loc||'inhouse');locSold30[lk]=(locSold30[lk]||0)+q}}
    else if(r.ty==='R'){add(r.k,'returns',q);if(r.d>=from30)ret30[r.k]=(ret30[r.k]||0)+q}});
  const wip={};vals(S.plots).filter(l=>l.status!=='packed'&&l.status!=='cancelled').forEach(l=>{const tot=lotTotal(l)||1;const cq=lotCurQty(l);
    Object.entries(l.sizes||{}).forEach(([s,q])=>{const k=skuKey(l.artId,l.colour,s);wip[k]=(wip[k]||0)+Math.round(num(q)*cq/tot)})});
  _D={stock,sold30,ret30,amt30,locSold30,byDay,soldDay,wip};_Dv=VER;return _D}
const sellable=k=>{const s=D().stock[k]||{};return SELL.reduce((a,l)=>a+(s[l]||0),0)};
const speed=k=>Math.max(0,((D().sold30[k]||0)-(D().ret30[k]||0))/30);
const cover=k=>{const sp=speed(k);return sp>0?sellable(k)/sp:Infinity};
const avgPrice=k=>{const q=D().sold30[k];if(q)return D().amt30[k]/q;const p=skuParts(k);return num(art(p.a).mrp)*0.6};
function locTotal(loc){let s=0;Object.values(D().stock).forEach(x=>s+=x[loc]||0);return s}
/* sales lost to stock-outs in the last 30 days: replay sellable stock backwards day by day */
function lostSales(){const d=D();if(d.lost)return d.lost;const td=today();const out=[];
  Object.keys(Object.assign({},d.sold30,d.stock)).forEach(k=>{if(!skuParts(k).s)return;let st=sellable(k);let outDays=0,inDays=0;
    for(let i=0;i<30;i++){const day=addDays(td,-i);if(st<=0&&!(d.soldDay[k]||{})[day])outDays++;else inDays++;st-=(d.byDay[k]||{})[day]||0}
    const net=(d.sold30[k]||0)-(d.ret30[k]||0);if(!outDays||net<=0)return;const sp=inDays>=7?net/inDays:net/30;
    const units=Math.round(outDays*sp);if(units<1)return;const p=skuParts(k);
    const lot=openLots().find(l=>l.artId===p.a&&l.colour===p.c&&(l.sizes||{})[p.s]);
    out.push({k,outDays,units,value:units*avgPrice(k),lot})});
  out.sort((a,b)=>b.value-a.value);d.lost=out;return out}

/* ================= production lots ================= */
const stName=k=>{const s=STAGES.find(x=>x[0]===k);return s?(LANG==='hi'?s[2]:s[1]):k};
const lotsP=()=>vals(S.plots).sort((a,b)=>(b.createdAt||'').localeCompare(a.createdAt||''));
const openLots=()=>lotsP().filter(l=>l.status!=='packed'&&l.status!=='cancelled');
const lotTotal=l=>Object.values(l.sizes||{}).reduce((s,q)=>s+num(q),0);
const lotStages=l=>(l.stages&&l.stages.length?l.stages:STAGES.map(s=>s[0]));
const curStage=l=>lotStages(l)[l.cur||0];
function lotCurQty(l){const st=lotStages(l);for(let i=(l.cur||0);i>=0;i--){const r=(l.recs||{})[st[i]];if(r&&r.outQty!=null)return num(r.outQty);if(r&&r.inQty!=null)return num(r.inQty)}return lotTotal(l)}
function stageSinceTs(l){const r=(l.recs||{})[curStage(l)]||{};return r.sentAt||r.inAt||l.createdAt}
function lotDelay(l){if(l.status==='packed'||l.status==='cancelled'||l.status==='pending')return {days:0,lim:0,lvl:''};
  const days=(Date.now()-new Date(stageSinceTs(l)).getTime())/864e5;const lim=num((C('stageDays')||{})[curStage(l)])||2;
  return {days,lim,lvl:days>lim?'bad':days>lim*0.75?'warn':'ok'}}
const delayedLots=()=>openLots().filter(l=>lotDelay(l).lvl==='bad');
function lotShort(l){const st=lotStages(l);const out=[];for(let i=1;i<st.length;i++){const p=(l.recs||{})[st[i-1]],c=(l.recs||{})[st[i]];
  if(p&&c&&p.outQty!=null&&c.inQty!=null&&num(c.inQty)<num(p.outQty))out.push(stName(st[i])+': '+(num(p.outQty)-num(c.inQty))+' short')}return out}
const lotName=l=>'Lot '+(l.lotNo||'?')+' · '+art(l.artId).code+' · '+(l.colour||'');

/* ================= common bits ================= */
const fmtN=n=>Math.round(num(n)).toLocaleString('en-IN');
const pct=(a,b)=>b?Math.round(a*1000/b)/10+'%':'—';
const back=(v,l)=>`<a href="#${v}" class="mut">← ${t(l)}</a>`;
const kpi=(v,l,cls,go_)=>`<div class="kpi ${cls||''}" ${go_?`onclick="go('${go_}')"`:''}><div class="v">${v}</div><div class="l">${l}</div></div>`;
const coverTxt=c=>c===Infinity?'no sales':Math.round(c)+' d';
const monthOf=d=>String(d||'').slice(0,7);
const thisMonth=()=>today().slice(0,7);
const monthName=m=>{if(!m)return '';const [y,mm]=m.split('-');return ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'][+mm-1]+' '+y};
function hashStr(s){let h1=0xdeadbeef,h2=0x41c6ce57;for(let i=0;i<s.length;i++){const c=s.charCodeAt(i);h1=Math.imul(h1^c,2654435761);h2=Math.imul(h2^c,1597334677)}
  h1=Math.imul(h1^(h1>>>16),2246822507)^Math.imul(h2^(h2>>>13),3266489909);h2=Math.imul(h2^(h2>>>16),2246822507)^Math.imul(h1^(h1>>>13),3266489909);
  return (h2>>>0).toString(36)+(h1>>>0).toString(36)}
const canW=s=>canStep(s);
/* bulk save straight to the database (imports): one round-trip per 400 rows, one activity line */
async function bulkPut(col,rows,label){if(!rows.length)return;if(!canEditAny()){toast('You have view-only access');throw new Error('ro')}
  const by=meName(),at=nowISO();
  for(let i=0;i<rows.length;i+=400){const part=rows.slice(i,i+400).map(r=>{const d=Object.assign({},r);delete d.id;d._by=by;d._at=at;return {col,id:r.id,data:d,updated_at:at}});
    const {error}=await window.SB.from('docs').upsert(part);if(error){toast(error.message);throw error}
    part.forEach(p=>S[col][p.id]=Object.assign({},p.data,{id:p.id}));if(i+400<rows.length)toast(`Saved ${i+400} of ${rows.length}…`)}
  window.SB.from('activity').insert({col,doc_id:'bulk',action:'imported',label:String(label||rows.length+' rows').slice(0,120),username:'',name:by}).then(()=>{},()=>{});
  VER++;scheduleRender()}

/* ================= file reading (CSV / Excel) ================= */
function parseCSVText(t){const rows=[];let row=[],f='',q=false;const sep=(t.split('\n')[0].match(/\t/g)||[]).length>(t.split('\n')[0].match(/,/g)||[]).length?'\t':',';
  for(let i=0;i<t.length;i++){const c=t[i];if(q){if(c==='"'){if(t[i+1]==='"'){f+='"';i++}else q=false}else f+=c}
    else if(c==='"')q=true;else if(c===sep){row.push(f);f=''}else if(c==='\n'){row.push(f);rows.push(row);row=[];f=''}else if(c!=='\r')f+=c}
  if(f!==''||row.length){row.push(f);rows.push(row)}return rows}
let _xlsx=null;
const xlsxLib=()=>_xlsx||(_xlsx=loadScript('https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js').catch(e=>{_xlsx=null;throw e}));
async function readTable(file){const name=file.name.toLowerCase();let rows;
  if(/\.(xlsx|xls|xlsm)$/.test(name)){await xlsxLib();const wb=XLSX.read(await file.arrayBuffer(),{type:'array',cellDates:false});
    let best=null;wb.SheetNames.forEach(n=>{const r=XLSX.utils.sheet_to_json(wb.Sheets[n],{header:1,raw:true,defval:''});if(!best||r.length>best.length)best=r});rows=best||[]}
  else rows=parseCSVText(await file.text());
  rows=rows.map(r=>r.map(c=>typeof c==='string'?c.trim():c)).filter(r=>r.some(c=>c!==''&&c!=null));
  let h=0;for(let i=0;i<Math.min(15,rows.length);i++){const n=rows[i].filter(c=>typeof c==='string'&&/[a-z]/i.test(c)).length;if(n>=3){h=i;break}}
  const head=(rows[h]||[]).map((c,i)=>String(c||'Column '+(i+1)));return {head,rows:rows.slice(h+1)}}
function toDate(v){if(v==null||v==='')return '';if(typeof v==='string'&&/^\d{5}(\.\d+)?$/.test(v.trim()))v=parseFloat(v);if(typeof v==='number'&&v>20000&&v<80000){const d=new Date(Math.round((v-25569)*864e5));return d.toISOString().slice(0,10)}
  const s=String(v).trim();let m=s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);if(m)return m[1]+'-'+pad(m[2])+'-'+pad(m[3]);
  m=s.match(/^(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{2,4})/);if(m){const y=m[3].length===2?'20'+m[3]:m[3];return y+'-'+pad(m[2])+'-'+pad(m[1])}
  m=s.match(/^(\d{1,2})[\s\-]([A-Za-z]{3})[a-z]*[\s\-,]+(\d{2,4})/);const MO=['jan','feb','mar','apr','may','jun','jul','aug','sep','oct','nov','dec'];
  if(m){const mi=MO.indexOf(m[2].toLowerCase());if(mi>=0){const y=m[3].length===2?'20'+m[3]:m[3];return y+'-'+pad(mi+1)+'-'+pad(m[1])}}
  const d=new Date(s);return isNaN(d)?'':d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate())}
const money=v=>{if(typeof v==='number')return v;const n=parseFloat(String(v||'').replace(/[₹,\s]|INR|Rs\.?/gi,''));return isFinite(n)?n:0};
/* field detectors: first header matching wins; the user can change any of them */
const FIELDS={
 sales:[['order','Order ID',/sub.?order|order.?item.?id|order.?id|order.?no|^order$/i],['date','Date',/(order|invoice|return|created|purchase|dispatch).?date|^date/i],
   ['sku','Seller SKU',/seller.?sku|^sku|sku.?(id|code)|msku|style.?code|\bsku\b/i],['qty','Quantity',/qty|quantity|units/i],
   ['amount','Amount (₹)',/(invoice|item|total|selling|sale|final).?(amount|price|value)|order.?value|amount|price|value/i],['status','Status',/status|order.?state|event.?type/i],
   ['reason','Return reason',/reason|sub.?reason/i],['fulfil','Fulfilment / ships from',/fulfil|fulfill|channel|shipped.?from|dispatch.?from/i]],
 settle:[['order','Order ID',/sub.?order|order.?item.?id|order.?id|order.?no|^order$/i],['date','Date',/(settle|payment|order|transaction|posted).?date|^date/i],
   ['fee','Fees / deductions (₹)',/total.?fee|marketplace.?fee|commission|fees|charges|deduction/i],['sku','Seller SKU (optional)',/seller.?sku|^sku|msku/i]],
 vastra:[['lot','Lot no',/lot/i],['article','Article / style',/article|style|design|item/i],['colour','Colour',/colou?r|shade/i],['size','Size',/size/i],['qty','Qty',/qty|quantity|pcs|pieces/i],['stage','Stage / process',/stage|process|status|department/i]],
 articles:[['code','Article code',/code|article|style/i],['name','Name',/name|desc/i],['sizes','Sizes (comma)',/size/i],['colours','Colours (comma)',/colou?r/i],['fabric','Fabric',/fabric|quality/i],
   ['g','Grams per piece',/gram|gm|weight|consum/i],['mrp','MRP',/mrp/i],['ws','Wholesale price',/whole|ws/i],['cost','Cost per piece',/cost/i]]};
function detect(kind,head){const used=new Set();const m={};FIELDS[kind].forEach(([f,,re])=>{const i=head.findIndex((h,j)=>!used.has(j)&&re.test(h));m[f]=i;if(i>=0)used.add(i)});return m}

/* ================= SALES & RETURNS ================= */
let UPL=null,STAB='portal',SMONTH=null,SPORTAL='';
function salesIn(m,portalK){return vals(S.sales).filter(r=>r.ty!=='F'&&(!m||monthOf(r.d)===m)&&(!portalK||r.p===portalK))}
function sumSales(rows){let gs=0,gu=0,ra=0,ru=0;rows.forEach(r=>{const q=num(r.q)||1;if(r.ty==='S'){gs+=num(r.a);gu+=q}else if(r.ty==='R'){ru+=q;ra+=num(r.a)||(r.k?avgPrice(r.k)*q:0)}});return {gs,gu,ra,ru,net:gs-ra,nu:gu-ru}}
function vSales(){const m=SMONTH||thisMonth();const rows=salesIn(m,SPORTAL);const T=sumSales(rows);
  const unm=vals(S.sales).filter(r=>!r.k&&r.ty!=='F');const unmSkus=new Set(unm.map(r=>r.p+'|'+r.ps)).size;
  const months=[...new Set(vals(S.sales).map(r=>monthOf(r.d)).concat([thisMonth()]))].filter(Boolean).sort().reverse();
  let body='';
  const grp=(keyFn,labelFn)=>{const g={};rows.forEach(r=>{const k=keyFn(r);(g[k]=g[k]||[]).push(r)});
    return Object.entries(g).map(([k,rs_])=>[k,sumSales(rs_)]).sort((a,b)=>b[1].net-a[1].net).map(([k,x])=>`<tr><td>${labelFn(k)}</td><td class="n">${fmtN(x.gu)}</td><td class="n">${fmtN(x.ru)}</td><td class="n">${pct(x.ru,x.gu)}</td><td class="n">${rs(x.net)}</td></tr>`).join('')};
  const th=`<tr><th></th><th class="n">Sold</th><th class="n">Ret.</th><th class="n">Ret %</th><th class="n">Net ₹</th></tr>`;
  if(STAB==='portal')body=`<div class="card" style="padding:4px 8px;overflow-x:auto"><table>${th}${grp(r=>r.p,k=>esc(portal(k).name))||'<tr><td colspan=5 class="empty">No sales this month</td></tr>'}</table></div>`;
  if(STAB==='article')body=`<div class="card" style="padding:4px 8px;overflow-x:auto"><table>${th}${grp(r=>r.k?skuParts(r.k).a:'?',k=>k==='?'?'<i>Not linked</i>':esc(art(k).code+' '+(art(k).name||'')))}</table></div>`;
  if(STAB==='colour')body=`<div class="card" style="padding:4px 8px;overflow-x:auto"><table>${th}${grp(r=>r.k?skuParts(r.k).a+'|'+skuParts(r.k).c:'?',k=>{if(k==='?')return '<i>Not linked</i>';const [a,c]=k.split('|');return esc(art(a).code+' · '+c)})}</table></div>`;
  if(STAB==='reasons'){const g={};rows.filter(r=>r.ty==='R').forEach(r=>{const k=r.r||'Not given';g[k]=(g[k]||0)+(num(r.q)||1)});
    body=`<div class="card" style="padding:4px 8px"><table><tr><th>Return reason</th><th class="n">Pcs</th><th class="n">Share</th></tr>${Object.entries(g).sort((a,b)=>b[1]-a[1]).map(([k,n])=>`<tr><td>${esc(k)}</td><td class="n">${n}</td><td class="n">${pct(n,T.ru)}</td></tr>`).join('')||'<tr><td colspan=3 class="empty">No returns</td></tr>'}</table></div>`}
  if(STAB==='uploads'){const us=vals(S.uploads).sort((a,b)=>(b.at||'').localeCompare(a.at||''));
    body=us.map(u=>`<div class="item" style="cursor:default"><div class="row between"><span class="t">${esc(portal(u.portal).name)} · ${esc(u.kind)}</span><span class="mut">${new Date(u.at).toLocaleString('en-IN',{day:'2-digit',month:'short',hour:'numeric',minute:'2-digit',hour12:true})}</span></div><div class="mut">${esc(u.file||'')} · ${u.added} added · ${u.dup} already there · ${u.skipped} skipped · by ${esc(u.by||'')}</div></div>`).join('')||'<div class="empty">No uploads yet</div>'}
  return `<div class="row between"><h2>📈 ${t('Sales')}</h2>${canW('import')?`<button class="btn sm" onclick="fUpload()">⬆ ${t('Upload report')}</button>`:''}</div>
  <div class="two"><select onchange="SMONTH=this.value;render()">${opt(months.map(x=>[x,monthName(x)]),m)}</select><select onchange="SPORTAL=this.value;render()"><option value="">All portals</option>${opt(portals().map(p=>[p.k,p.name]),SPORTAL)}</select></div>
  <div class="grid" style="margin-top:10px">${kpi(rs(T.gs),'Gross sales · '+fmtN(T.gu)+' pcs')}${kpi(rs(T.ra),'Returns · '+fmtN(T.ru)+' pcs','warn')}${kpi(rs(T.net),t('Net sales'),'ok')}${kpi(pct(T.ru,T.gu),t('Return %'),T.gu&&T.ru/T.gu>0.25?'bad':'')}</div>
  ${unmSkus?`<div class="card" style="background:var(--warn-soft);margin-top:10px" onclick="go('link')"><b>${unmSkus} portal SKU${unmSkus>1?'s':''} not linked</b> · ${unm.length} rows don't count in stock or article reports yet. <u>Link now</u></div>`:''}
  <div class="chips" style="margin-top:10px">${[['portal','By portal'],['article','By article'],['colour','By article · colour'],['reasons','Return reasons'],['uploads','Uploads']].map(([k,l])=>`<span class="chip ${STAB===k?'on':''}" onclick="STAB='${k}';render()">${l}</span>`).join('')}</div>${body}`}

function fUpload(){UPL={portal:(portals()[0]||{}).k,kind:'orders',ship:''};drawUpload()}
function drawUpload(){const u=UPL;const P=portal(u.portal);const kinds=[['orders','Orders / sales report'],['returns','Returns report'],['settle','Payment / settlement report (fees)']];
  let map='';
  if(u.head){const fk=u.kind==='settle'?'settle':'sales';const fields=FIELDS[fk].filter(f=>u.kind!=='returns'||f[0]!=='fulfil');
    map=`<h3>Columns found — change if wrong</h3>${fields.map(([f,l])=>`<label>${l}</label><select onchange="UPL.map['${f}']=+this.value;uplPreview()"><option value="-1">— not in this file —</option>${u.head.map((h,i)=>`<option value="${i}" ${u.map[f]===i?'selected':''}>${esc(h)}</option>`).join('')}</select>`).join('')}
    <div class="card" id="uplPrev" style="margin-top:12px;background:var(--navy-soft)">${uplSummary()}</div>
    <div class="two" style="margin-top:12px"><button class="btn sec" onclick="closeSheet()">${t('Cancel')}</button><button class="btn" onclick="doUpload(this)">Import</button></div>`}
  openSheet(`<h2>⬆ ${t('Upload report')}</h2>
  <label>Portal</label><select onchange="UPL.portal=this.value;UPL.ship='';drawUpload()">${opt(portals().map(p=>[p.k,p.name]),u.portal)}</select>
  <label>Report type</label><select onchange="UPL.kind=this.value;if(UPL.head){UPL.map=detect(UPL.kind==='settle'?'settle':'sales',UPL.head)};drawUpload()">${opt(kinds,u.kind)}</select>
  ${u.kind==='orders'?`<label>Orders ship from (when the file doesn't say)</label><select onchange="UPL.ship=this.value;uplPreview()">${opt(SELL.map(l=>[l,locName(l)]),u.ship||P.ship)}</select>`:''}
  <label>File (CSV or Excel)</label><input type="file" accept=".csv,.txt,.tsv,.xlsx,.xls" onchange="uplFile(this.files[0])">
  ${u.file?`<div class="mut">${esc(u.file)} · ${u.rows.length} rows</div>`:''}${map}
  ${u.head?'':`<div class="two" style="margin-top:16px"><button class="btn sec" onclick="closeSheet()">${t('Cancel')}</button></div>`}`)}
async function uplFile(f){if(!f)return;try{toast('Reading file…');const tb_=await readTable(f);UPL.file=f.name;UPL.head=tb_.head;UPL.rows=tb_.rows;UPL.map=detect(UPL.kind==='settle'?'settle':'sales',tb_.head);
  const nm=f.name.toLowerCase();if(UPL.kind==='orders'&&/return/.test(nm))UPL.kind='returns';if(/settle|payment|payout/.test(nm))UPL.kind='settle';
  if(UPL.kind!=='orders')UPL.map=detect(UPL.kind==='settle'?'settle':'sales',tb_.head);drawUpload()}catch(e){toast('Could not read the file: '+(e.message||e))}}
function uplRows(){const u=UPL,P=portal(u.portal),m=u.map,g=(r,f)=>m[f]>=0?r[m[f]]:'';const out=[];let skipped=0,cancelled=0;
  const fba=P.k==='amazon'?'amz_fba':P.k==='flipkart'?'fk_fba':P.ship;
  u.rows.forEach((r,i)=>{const order=String(g(r,'order')||'').trim();const d=toDate(g(r,'date'))||today();
    if(u.kind==='settle'){const fee=Math.abs(money(g(r,'fee')));if(!fee){skipped++;return}
      out.push({id:'f_'+hashStr(P.k+'|'+order+'|'+d+'|'+fee+'|'+i),p:P.k,o:order,d,ty:'F',a:fee,ps:String(g(r,'sku')||''),k:''});return}
    const psku=String(g(r,'sku')||'').trim();if(!psku&&!order){skipped++;return}
    const st=String(g(r,'status')||'');if(/cancel/i.test(st)){cancelled++;return}
    let ty=u.kind==='returns'?'R':'S';let reason=String(g(r,'reason')||'');if(ty==='S'&&/return|rto/i.test(st)){ty='R';reason=reason||st}
    const q=Math.max(1,Math.round(num(g(r,'qty'))||1));const a=Math.abs(money(g(r,'amount')));
    let loc=u.ship||P.ship;const fv=String(g(r,'fulfil')||'');if(fv){if(/afn|fba|amazon|smart|fbf|fulfilled by flipkart|fa\b/i.test(fv)&&!/non/i.test(fv))loc=fba;else if(/mfn|merchant|seller|self|easy.?ship|non/i.test(fv))loc='inhouse'}
    out.push({id:'s_'+hashStr(P.k+'|'+(order||('row'+i+d))+'|'+psku+'|'+ty),p:P.k,o:order,d,ps:psku,k:matchSku(P.k,psku),q,a,ty,r:reason,loc:ty==='S'?loc:''})});
  return {out,skipped,cancelled}}
function uplSummary(){const {out,skipped,cancelled}=uplRows();const seen=new Set();let dup=0,nw=0,unm=new Set();
  out.forEach(r=>{if(S.sales[r.id]||seen.has(r.id))dup++;else{nw++;if(r.ty!=='F'&&!r.k)unm.add(r.ps)}seen.add(r.id)});
  const ns=out.filter(r=>r.ty==='S').length,nr=out.filter(r=>r.ty==='R').length,nf=out.filter(r=>r.ty==='F').length;
  return `<b>${nw} new rows</b> to import${dup?` · ${dup} already imported (will not be added twice)`:''}<br>${UPL.kind==='settle'?nf+' fee rows':ns+' sales · '+nr+' returns'}${cancelled?' · '+cancelled+' cancelled skipped':''}${skipped?' · '+skipped+' blank skipped':''}
   ${unm.size?`<br><span style="color:var(--warn)">${unm.size} SKU${unm.size>1?'s':''} not linked yet — you can link them after import.</span>`:''}
   ${UPL.map.date<0&&UPL.kind!=='settle'?'<br><span style="color:var(--bad)">No date column — today\'s date will be used.</span>':''}`}
function uplPreview(){const el=$('#uplPrev');if(el)el.innerHTML=uplSummary()}
async function doUpload(btn){const {out,skipped,cancelled}=uplRows();const seen=new Set();const rows=[];let dup=0;
  out.forEach(r=>{if(S.sales[r.id]||seen.has(r.id)){dup++;return}seen.add(r.id);rows.push(r)});
  btn.disabled=true;btn.textContent='Saving…';
  try{await bulkPut('sales',rows,`${portal(UPL.portal).name} ${UPL.kind}: ${rows.length} rows`);
    await put('uploads',{id:uid('U'),portal:UPL.portal,kind:UPL.kind,file:UPL.file,at:nowISO(),added:rows.length,dup,skipped:skipped+cancelled,by:meName(),d:today()});
    closeSheet();toast(`Imported ${rows.length} rows${dup?' · '+dup+' already there':''}`);go('sales')}catch(e){btn.disabled=false;btn.textContent='Import'}}

/* link unmatched portal SKUs once; every past and future row follows */
function vLink(){const g={};vals(S.sales).filter(r=>!r.k&&r.ty!=='F'&&r.ps).forEach(r=>{const k=r.p+'|'+r.ps;(g[k]=g[k]||{p:r.p,ps:r.ps,n:0}).n+=num(r.q)||1});
  const list=Object.values(g).sort((a,b)=>b.n-a.n);
  return `${back('sales','Sales')}<h2>🔗 Link portal SKUs</h2><div class="mut">Tell the app which of your SKUs each portal SKU is. Done once — later uploads link by themselves.</div>
  ${activeArts().length?'':'<div class="card" style="background:var(--warn-soft)">Add your articles first (More → Masters).</div>'}
  ${list.map(x=>`<div class="item" onclick="fLink('${esc(x.p)}','${encodeURIComponent(x.ps)}')"><div class="row between"><span class="t">${esc(x.ps)}</span><span class="pill">${esc(portal(x.p).name)}</span></div><div class="mut">${x.n} pcs waiting</div></div>`).join('')||'<div class="empty">All portal SKUs are linked ✓</div>'}`}
function skuOptions(sel){return activeArts().map(a=>`<optgroup label="${esc(a.code+' '+(a.name||''))}">${(a.colours||[]).map(c=>(a.sizes||[]).map(s=>{const k=skuKey(a.id,c,s);return `<option value="${esc(k)}" ${k===sel?'selected':''}>${esc(a.code+' · '+c+' · '+s)}</option>`}).join('')).join('')}</optgroup>`).join('')}
function fLink(p,ps){ps=decodeURIComponent(ps);openSheet(formWrap('Link '+esc(ps),`<input type="hidden" name="p" value="${esc(p)}"><input type="hidden" name="ps" value="${esc(ps)}">
  <div class="mut">${esc(portal(p).name)} SKU <b>${esc(ps)}</b> is our:</div><label>Article · colour · size</label><select name="k" required><option value="">— select —</option>${skuOptions()}</select>`,'sLink'))}
async function sLink(f){const v=fd(f);if(!v.k)return;await put('listings',{id:'l_'+hashStr(v.p+'|'+normS(v.ps)),portal:v.p,psku:v.ps,k:v.k});VER++;
  const rows=vals(S.sales).filter(r=>!r.k&&r.p===v.p&&normS(r.ps)===normS(v.ps)).map(r=>Object.assign({},r,{k:v.k}));
  await bulkPut('sales',rows,'Linked '+v.ps+' → '+skuLabel(v.k));closeSheet();toast('Linked · '+rows.length+' rows updated')}

/* ================= STOCK ================= */
let KQ='',KLOC='';
function vStock(){const d=D();const keys=[...new Set(allSkus().concat(Object.keys(d.stock)))].filter(k=>skuParts(k).s);
  const q=KQ.toLowerCase();const rows=keys.filter(k=>!q||skuLabel(k).toLowerCase().includes(q)).map(k=>({k,s:d.stock[k]||{},c:cover(k),w:d.wip[k]||0}))
    .filter(r=>!KLOC||(r.s[KLOC]||0)!==0).sort((a,b)=>a.c-b.c);
  const tot=l=>locTotal(l);
  return `<a href="#more" class="mut">← ${t('More')}</a><div class="row between"><h2>📦 ${t('Stock')}</h2>${canW('stock')?`<button class="btn sm" onclick="fStock()">+ ${t('Stock entry')}</button>`:''}</div>
  <div class="grid">${LOCS.map(([l])=>kpi(fmtN(tot(l)),locName(l),l==='returns'&&tot(l)>0?'warn':l==='reject'?'bad':'',null).replace('class="kpi','onclick="KLOC=KLOC===\''+l+'\'?\'\':\''+l+'\';render()" class="kpi'+(KLOC===l?' on':''))).join('')}</div>
  ${tot('returns')>0&&canW('stock')?`<button class="btn warn block" style="margin-top:10px" onclick="fStock('grade')">Grade ${fmtN(tot('returns'))} returned pcs → good / damaged</button>`:''}
  <input style="margin-top:10px" placeholder="🔍 ${t('Search')} article, colour, size" value="${esc(KQ)}" oninput="KQ=this.value;clearTimeout(window._kq);window._kq=setTimeout(render,300)">
  ${KLOC?`<div class="mut" style="margin-top:6px">Showing ${esc(locName(KLOC))} only · <a href="javascript:KLOC='';render()">show all</a></div>`:''}
  <div class="card" style="padding:4px 8px;overflow-x:auto;margin-top:8px"><table><tr><th>SKU</th><th class="n">In-house</th><th class="n">FK FBA</th><th class="n">AMZ FBA</th><th class="n">Returns</th><th class="n">WIP</th><th class="n">Sells/day</th><th class="n">Cover</th></tr>
  ${rows.slice(0,300).map(r=>`<tr><td>${esc(skuLabel(r.k))}</td><td class="n">${fmtN(r.s.inhouse||0)}</td><td class="n">${fmtN(r.s.fk_fba||0)}</td><td class="n">${fmtN(r.s.amz_fba||0)}</td><td class="n">${fmtN(r.s.returns||0)}</td><td class="n">${fmtN(r.w)}</td><td class="n">${speed(r.k).toFixed(1)}</td><td class="n" style="${r.c<C('lowCover')?'color:var(--bad);font-weight:600':''}">${coverTxt(r.c)}</td></tr>`).join('')||'<tr><td colspan=8 class="empty">No stock yet. Add articles in Masters, then pack lots or enter opening stock (Count adjust).</td></tr>'}</table>
  ${rows.length>300?`<div class="mut">Showing 300 of ${rows.length} — search to narrow.</div>`:''}</div>
  <h3>Latest stock entries</h3>${vals(S.stockmv).sort((a,b)=>(b._at||b.d||'').localeCompare(a._at||a.d||'')).slice(0,15).map(m=>`<div class="mut" style="padding:4px 0;border-bottom:1px solid var(--line)">${dfmt(m.d)} · <b>${esc(m.ty)}</b> · ${esc(skuLabel(m.k))} · ${fmtN(m.q)} pcs · ${esc(m.from?locName(m.from):'—')} → ${esc(m.to?locName(m.to):'out')}${m.note?' · '+esc(m.note):''}${m._by?' · '+esc(String(m._by).split(' (')[0]):''}</div>`).join('')||'<div class="empty">None yet</div>'}`}
const MV_TYPES={transfer:['Transfer','inhouse','fk_fba'],wholesale:['Wholesale out','inhouse',''],grade:['Grade returns','returns','inhouse'],adjust:['Count adjust (owner)','','inhouse']};
let STK=null;
function fStock(ty,pre){STK=Object.assign({ty:ty||'transfer',artId:'',colour:''},pre||{});drawStock()}
function drawStock(){const s=STK;const types=Object.entries(MV_TYPES).filter(([k])=>k!=='adjust'||FULL);const a=s.artId?art(s.artId):null;const d=D();
  const sizeRows=a&&s.colour?(a.sizes||[]).map(z=>{const k=skuKey(a.id,s.colour,z);const st=d.stock[k]||{};
    const have=s.ty==='adjust'?(st[s.to||'inhouse']||0):s.ty==='grade'?(st.returns||0):(st[s.from||'inhouse']||0);
    return `<div class="row" style="margin:4px 0"><span style="width:70px;font-weight:600">${esc(z)}</span><span class="mut" style="width:110px">${s.ty==='adjust'?'now '+have:'has '+have}</span>
     ${s.ty==='grade'?`<input name="g_${esc(z)}" inputmode="numeric" placeholder="good" style="flex:1"><input name="b_${esc(z)}" inputmode="numeric" placeholder="damaged" style="flex:1">`:`<input name="q_${esc(z)}" inputmode="numeric" placeholder="${s.ty==='adjust'?'counted':'pcs'}" value="${esc((s.qty||{})[z]||'')}" style="flex:1">`}</div>`}).join(''):'';
  openSheet(`<h2>📦 ${t('Stock entry')}</h2><form onsubmit="event.preventDefault();sStock(this)">
  <label>Type</label><select onchange="STK.ty=this.value;STK.from=STK.to=undefined;drawStock()">${opt(types.map(([k,v])=>[k,v[0]]),s.ty)}</select>
  ${s.ty==='transfer'?`<div class="two"><div><label>From</label><select onchange="STK.from=this.value;drawStock()">${opt(SELL.map(l=>[l,locName(l)]),s.from||'inhouse')}</select></div><div><label>To</label><select onchange="STK.to=this.value">${opt(SELL.map(l=>[l,locName(l)]),s.to||'fk_fba')}</select></div></div>`:''}
  ${s.ty==='wholesale'?`<label>From</label><select onchange="STK.from=this.value;drawStock()">${opt(SELL.map(l=>[l,locName(l)]),s.from||'inhouse')}</select><label>Party / bill no</label><input name="note" value="${esc(s.note||'')}">`:''}
  ${s.ty==='adjust'?`<label>Location counted</label><select onchange="STK.to=this.value;drawStock()">${opt(LOCS.map(l=>[l[0],l[1]]),s.to||'inhouse')}</select><div class="mut">Enter the physical count. The app books the difference.</div>`:''}
  ${s.ty==='grade'?'<div class="mut">Good pieces go back to in-house stock; damaged go to Reject.</div>':''}
  <label>${t('Article')}</label><select onchange="STK.artId=this.value;STK.colour='';drawStock()"><option value="">— select —</option>${opt(activeArts().map(a=>[a.id,a.code+' '+(a.name||'')]),s.artId)}</select>
  ${a?`<label>${t('Colour')}</label><select onchange="STK.colour=this.value;drawStock()"><option value="">— select —</option>${opt(a.colours||[],s.colour)}</select>`:''}
  ${sizeRows?'<label>Size-wise</label>'+sizeRows:''}
  <label>${t('Date')}</label><input type="date" name="d" value="${today()}" max="${today()}">
  ${s.ty!=='wholesale'?`<label>${t('Notes')}</label><input name="note" value="${esc(s.note||'')}">`:''}
  <div class="two" style="margin-top:16px"><button type="button" class="btn sec" onclick="closeSheet()">${t('Cancel')}</button><button class="btn" ${sizeRows?'':'disabled'}>${t('Save')}</button></div></form>`)}
async function sStock(f){const s=STK,v=fd(f),a=art(s.artId),d=D();const ty=MV_TYPES[s.ty];let n=0;const by=meName();
  for(const z of a.sizes||[]){const k=skuKey(a.id,s.colour,z);const base={d:v.d||today(),k,note:v.note||'',by};
    if(s.ty==='grade'){const g=num(v['g_'+z]),b=num(v['b_'+z]);if(g>0){await put('stockmv',Object.assign({id:uid('M'),ty:'Return good',from:'returns',to:'inhouse',q:g},base));n++}if(b>0){await put('stockmv',Object.assign({id:uid('M'),ty:'Return damaged',from:'returns',to:'reject',q:b},base));n++}continue}
    const raw=v['q_'+z];if(raw===''||raw==null)continue;const q=num(raw);
    if(s.ty==='adjust'){const loc=s.to||'inhouse';const diff=q-((d.stock[k]||{})[loc]||0);if(!diff)continue;await put('stockmv',Object.assign({id:uid('M'),ty:'Count adjust',from:'',to:loc,q:diff},base));n++;continue}
    if(q<=0)continue;
    if(s.ty==='transfer'){const fr=s.from||'inhouse',to=s.to||'fk_fba';if(fr===to){toast('From and To are the same');return}await put('stockmv',Object.assign({id:uid('M'),ty:'Transfer',from:fr,to,q},base))}
    else await put('stockmv',Object.assign({id:uid('M'),ty:'Wholesale',from:s.from||'inhouse',to:'',q},base));n++}
  VER++;closeSheet();toast(n?n+' entr'+(n>1?'ies':'y')+' saved':'Nothing entered')}

/* ================= PRODUCTION ================= */
let PTAB='wip';
function lotCard(l){const dl=lotDelay(l);const sh=lotShort(l);const cq=lotCurQty(l);
  return `<div class="item" onclick="go('plot','${l.id}')" style="border-left:4px solid var(--${l.status==='pending'?'navy':dl.lvl==='bad'?'bad':dl.lvl==='warn'?'warn':'ok'})"><div class="row between"><span class="t">${esc(lotName(l))}</span>
  <span class="pill ${l.status==='packed'?'ok':l.status==='pending'?'grey':dl.lvl}">${l.status==='packed'?'Packed':l.status==='pending'?'Needs approval':l.status==='cancelled'?'Cancelled':esc(stName(curStage(l)))}</span></div>
  <div class="mut">${fmtN(cq)} pcs${l.status==='open'?' · '+(dl.days<1?Math.round(dl.days*24)+' h':dl.days.toFixed(1)+' d')+' in stage (limit '+dl.lim+' d)':''}${l.due?' · due '+dfmt(l.due):''}${sh.length?' · <b style="color:var(--bad)">'+esc(sh.join(', '))+'</b>':''}</div></div>`}
function vProd(){const open=openLots();const st=STAGES.map(s=>s[0]);
  let body='';
  if(PTAB==='wip')body=`<div style="overflow-x:auto"><div style="display:grid;grid-template-columns:repeat(${st.length},minmax(150px,1fr));gap:8px;min-width:${st.length*156}px">${st.map(s=>{const ls=open.filter(l=>l.status==='open'&&curStage(l)===s);
    return `<div><div class="mut" style="font-weight:600;margin-bottom:6px">${esc(stName(s))} · ${ls.length}<br><span style="font-weight:400">${fmtN(ls.reduce((a,l)=>a+lotCurQty(l),0))} pcs · limit ${num((C('stageDays')||{})[s])} d</span></div>${ls.map(lotCard).join('')}</div>`}).join('')}</div></div>
    ${open.filter(l=>l.status==='pending').length?'<h3>Waiting for owner approval</h3>'+open.filter(l=>l.status==='pending').map(lotCard).join(''):''}`;
  if(PTAB==='delayed')body=delayedLots().sort((a,b)=>lotDelay(b).days/lotDelay(b).lim-lotDelay(a).days/lotDelay(a).lim).map(lotCard).join('')||'<div class="empty">No delayed lots ✓</div>';
  if(PTAB==='packed')body=lotsP().filter(l=>l.status==='packed'||l.status==='cancelled').slice(0,60).map(lotCard).join('')||'<div class="empty">No packed lots yet</div>';
  return `<div class="row between"><h2>🧵 ${t('Production')}</h2><div class="row">${FULL||canW('lot')?`<button class="btn sec sm" onclick="fVastra()">Vastra import</button><button class="btn sm" onclick="fLot()">+ ${t('Lot')}</button>`:''}</div></div>
  <div class="grid">${kpi(open.filter(l=>l.status==='open').length,t('Open lots'))}${kpi(fmtN(open.reduce((a,l)=>a+lotCurQty(l),0)),'Pcs in WIP')}${kpi(delayedLots().length,t('Delayed lots'),delayedLots().length?'bad':'ok')}${kpi(open.filter(l=>lotShort(l).length).length,'With shortage',open.filter(l=>lotShort(l).length).length?'warn':'')}</div>
  <div class="chips" style="margin-top:10px">${[['wip','WIP board'],['delayed','Delayed'],['packed','Packed']].map(([k,l])=>`<span class="chip ${PTAB===k?'on':''}" onclick="PTAB='${k}';render()">${l}</span>`).join('')}</div>${body}`}
let LOTF=null;
function fLot(pre){LOTF=Object.assign({artId:'',colour:'',sizes:{},stages:STAGES.map(s=>s[0]).filter(s=>s!=='printing')},pre||{});drawLot()}
function drawLot(){const s=LOTF,a=s.artId?art(s.artId):null;
  openSheet(`<h2>🧵 ${t('New lot')}</h2><form onsubmit="event.preventDefault();sLot(this)">
  <div class="two"><div><label>${t('Lot no')}</label><input name="lotNo" required value="${esc(s.lotNo||nextNo(vals(S.plots),'lotNo',''))}"></div><div><label>${t('Due')}</label><input type="date" name="due" value="${esc(s.due||'')}"></div></div>
  <label>${t('Article')}</label><select name="artId" required onchange="LOTF.artId=this.value;LOTF.colour='';drawLot()"><option value="">— select —</option>${opt(activeArts().map(a=>[a.id,a.code+' '+(a.name||'')]),s.artId)}</select>
  ${a?`<label>${t('Colour')}</label><select name="colour" required onchange="LOTF.colour=this.value"><option value="">— select —</option>${opt(a.colours||[],s.colour)}</select>
  <label>Cut quantity by size</label><div class="grid" style="grid-template-columns:repeat(auto-fill,minmax(80px,1fr))">${(a.sizes||[]).map(z=>`<div><label style="margin:0">${esc(z)}</label><input name="z_${esc(z)}" inputmode="numeric" value="${esc(s.sizes[z]||'')}"></div>`).join('')}</div>`:''}
  <label>Stages for this lot</label>${checks('stages',STAGES.map(x=>x[1]),STAGES.filter(x=>s.stages.includes(x[0])).map(x=>x[1]))}
  <label>${t('Notes')}</label><input name="note" value="${esc(s.note||'')}">
  ${FULL?'':'<div class="mut" style="margin-top:8px">The owner approves new lots before cutting starts.</div>'}
  <div class="two" style="margin-top:16px"><button type="button" class="btn sec" onclick="closeSheet()">${t('Cancel')}</button><button class="btn">${t('Save')}</button></div></form>`)}
async function sLot(f){const v=fd(f);const a=art(v.artId);const sizes={};(a.sizes||[]).forEach(z=>{const q=num(v['z_'+z]);if(q>0)sizes[z]=q});
  if(!Object.keys(sizes).length){toast('Enter cut quantity for at least one size');return}
  if(vals(S.plots).some(l=>String(l.lotNo)===String(v.lotNo))){toast('Lot no '+v.lotNo+' already exists');return}
  const stages=STAGES.filter(x=>(v.stages||[]).includes(x[1])).map(x=>x[0]);if(!stages.length){toast('Pick at least one stage');return}
  const l={id:uid('P'),lotNo:v.lotNo,artId:v.artId,colour:v.colour,sizes,stages,cur:0,recs:{},status:FULL?'open':'pending',due:v.due||'',note:v.note||'',createdAt:nowISO(),by:meName(),fabReqId:LOTF.fabReqId||''};
  if(FULL)l.recs[stages[0]]={sentAt:nowISO()};
  await put('plots',l);VER++;closeSheet();toast(FULL?'Lot created':'Lot sent to the owner for approval');go('plot',l.id)}
function vPlot(){const l=S.plots[PARAM];if(!l)return back('prod','Production')+'<div class="empty">Lot not found</div>';
  const st=lotStages(l),cs=curStage(l),r=(l.recs||{})[cs]||{},dl=lotDelay(l),a=art(l.artId);const can=canW('move')&&l.status==='open';
  return `${back('prod','Production')}<h2>${esc(lotName(l))}</h2>
  <div class="card"><div class="row between wrap"><span>${l.status==='packed'?'<span class="pill ok">Packed</span>':l.status==='pending'?'<span class="pill grey">Needs owner approval</span>':l.status==='cancelled'?'<span class="pill bad">Cancelled</span>':`<span class="pill ${dl.lvl}">${esc(stName(cs))} · ${dl.days.toFixed(1)} of ${dl.lim} d</span>`}</span><span class="mut">${l.due?'Due '+dfmt(l.due):''}</span></div>
  <table style="margin-top:8px"><tr>${Object.keys(l.sizes).map(z=>`<th class="n">${esc(z)}</th>`).join('')}<th class="n">Total</th></tr><tr>${Object.values(l.sizes).map(q=>`<td class="n">${q}</td>`).join('')}<td class="n"><b>${lotTotal(l)}</b></td></tr></table>
  ${lotShort(l).length?`<div style="color:var(--bad);font-weight:600;margin-top:6px">⚠ ${esc(lotShort(l).join(' · '))}</div>`:''}${l.note?`<div class="mut">${esc(l.note)}</div>`:''}<div class="mut">Created by ${esc(l.by||'')} · ${dfmt((l.createdAt||'').slice(0,10))}${l.source?' · from '+esc(l.source):''}</div></div>
  ${l.status==='pending'&&FULL?`<div class="two"><button class="btn ok" onclick="approveLot('${l.id}')">✓ ${t('Approve')}</button><button class="btn bad" onclick="cancelLot('${l.id}')">Reject</button></div>`:''}
  ${can?`<div class="two" style="margin:8px 0">${r.inQty==null?`<button class="btn sec" onclick="fStage('${l.id}','in')">📥 ${t('Receive')} at ${esc(stName(cs))}</button>`:'<span></span>'}<button class="btn" onclick="fStage('${l.id}','out')">${cs==='packing'?'📦 Packed → stock':'➡ '+t('Send on')+' to '+esc(stName(st[(l.cur||0)+1]||''))}</button></div>`:''}
  <h3>Stages</h3><div class="card" style="padding:4px 8px;overflow-x:auto"><table><tr><th>${t('Stage')}</th><th class="n">Received</th><th class="n">Sent on</th><th class="n">${t('Rejects')}</th><th>When</th></tr>
  ${st.map((s,i)=>{const x=(l.recs||{})[s]||{};return `<tr style="${i===(l.cur||0)&&l.status==='open'?'background:var(--pri-soft)':''}"><td>${esc(stName(s))}</td><td class="n">${x.inQty??''}</td><td class="n">${x.outQty??''}</td><td class="n">${x.rej?x.rej+(x.reason?' <span class="mut">'+esc(x.reason)+'</span>':''):''}</td><td class="mut">${x.outAt?dfmt(x.outAt.slice(0,10))+' '+esc(x.outBy||''):x.inAt?'in '+dfmt(x.inAt.slice(0,10)):''}</td></tr>`}).join('')}</table></div>
  ${l.status==='open'&&FULL?`<button class="btn sec sm" onclick="cancelLot('${l.id}')">Cancel lot</button>`:''}`}
async function approveLot(id){const l=JSON.parse(JSON.stringify(S.plots[id]));l.status='open';l.approvedBy=meName();l.recs=l.recs||{};l.recs[lotStages(l)[0]]={sentAt:nowISO()};await put('plots',l);VER++;toast('Approved')}
async function cancelLot(id){if(!confirm('Cancel this lot?'))return;const l=JSON.parse(JSON.stringify(S.plots[id]));l.status='cancelled';await put('plots',l);VER++;toast('Cancelled')}
function fStage(id,dir){const l=S.plots[id],cs=curStage(l),r=(l.recs||{})[cs]||{};const prevOut=(()=>{const st=lotStages(l);const p=(l.recs||{})[st[(l.cur||0)-1]];return p&&p.outQty!=null?num(p.outQty):lotTotal(l)})();
  if(dir==='in')return openSheet(formWrap(t('Receive')+' · '+esc(stName(cs)),`<input type="hidden" name="id" value="${id}"><input type="hidden" name="dir" value="in"><div class="mut">Sent from the previous stage: <b>${prevOut}</b> pcs</div><label>Pcs received</label><input name="qty" inputmode="numeric" required value="${prevOut}">`,'sStage'));
  const have=r.inQty!=null?num(r.inQty):prevOut;
  if(cs==='packing'){const tot=lotTotal(l);return openSheet(formWrap('📦 Packed → in-house stock',`<input type="hidden" name="id" value="${id}"><input type="hidden" name="dir" value="out"><div class="mut">${have} pcs at packing. Enter packed pieces per size.</div>
    <div class="grid" style="grid-template-columns:repeat(auto-fill,minmax(80px,1fr))">${Object.entries(l.sizes).map(([z,q])=>`<div><label style="margin:0">${esc(z)}</label><input name="z_${esc(z)}" inputmode="numeric" value="${Math.round(num(q)*have/(tot||1))}"></div>`).join('')}</div>
    <label>${t('Reason')} for any rejects</label><select name="reason"><option value="">—</option>${opt(C('rejectReasons'))}</select>`,'sStage','Pack'))}
  openSheet(formWrap(t('Send on')+' · '+esc(stName(cs)),`<input type="hidden" name="id" value="${id}"><input type="hidden" name="dir" value="out"><div class="mut">${have} pcs at this stage</div>
   <div class="two"><div><label>Pcs sent on</label><input name="qty" inputmode="numeric" required value="${have}"></div><div><label>${t('Rejects')}</label><input name="rej" inputmode="numeric" value="0"></div></div>
   <label>${t('Reason')}</label><select name="reason"><option value="">—</option>${opt(C('rejectReasons'))}</select>`,'sStage'))}
async function sStage(f){const v=fd(f);const l=JSON.parse(JSON.stringify(S.plots[v.id]));const st=lotStages(l),cs=curStage(l);l.recs=l.recs||{};const r=l.recs[cs]=l.recs[cs]||{};const who=meName();
  if(v.dir==='in'){r.inQty=num(v.qty);r.inAt=nowISO();r.inBy=who;await put('plots',l);VER++;closeSheet();toast('Received');return}
  if(cs==='packing'){let tot=0;const packed={};Object.keys(l.sizes).forEach(z=>{const q=num(v['z_'+z]);if(q>0){packed[z]=q;tot+=q}});
    const have=r.inQty!=null?num(r.inQty):lotCurQty(l);r.outQty=tot;r.rej=Math.max(0,have-tot);r.reason=v.reason||'';r.outAt=nowISO();r.outBy=who;r.packed=packed;l.status='packed';l.packedAt=nowISO();
    await put('plots',l);for(const [z,q] of Object.entries(packed))await put('stockmv',{id:uid('M'),ty:'Packed',from:'',to:'inhouse',q,k:skuKey(l.artId,l.colour,z),d:today(),note:'Lot '+l.lotNo,by:who});
    VER++;closeSheet();toast(tot+' pcs added to in-house stock');return}
  r.outQty=num(v.qty);r.rej=num(v.rej);r.reason=v.reason||'';r.outAt=nowISO();r.outBy=who;if(r.inQty==null){r.inQty=r.outQty+r.rej}
  l.cur=(l.cur||0)+1;l.recs[st[l.cur]]=Object.assign(l.recs[st[l.cur]]||{},{sentAt:nowISO()});await put('plots',l);VER++;closeSheet();toast('Sent to '+stName(st[l.cur]))}
/* Vastra CSV import: one row per lot × size */
let VIMP=null;
function fVastra(){VIMP={};drawVastra()}
function drawVastra(){const u=VIMP;openSheet(`<h2>Import lots from Vastra</h2><div class="mut">Export the lot / WIP report from Vastra as CSV or Excel (one row per lot and size).</div>
  <label>File</label><input type="file" accept=".csv,.xlsx,.xls" onchange="(async f=>{try{const x=await readTable(f);VIMP={file:f.name,head:x.head,rows:x.rows,map:detect('vastra',x.head)};drawVastra()}catch(e){toast('Could not read: '+e.message)}})(this.files[0])">
  ${u.head?FIELDS.vastra.map(([f,l])=>`<label>${l}</label><select onchange="VIMP.map['${f}']=+this.value;drawVastra()"><option value="-1">— not in file —</option>${u.head.map((h,i)=>`<option value="${i}" ${u.map[f]===i?'selected':''}>${esc(h)}</option>`).join('')}</select>`).join('')+`<div class="card" style="margin-top:10px;background:var(--navy-soft)">${vastraPlan().msg}</div>`:''}
  <div class="two" style="margin-top:16px"><button class="btn sec" onclick="closeSheet()">${t('Cancel')}</button>${u.head?'<button class="btn" onclick="doVastra(this)">Import</button>':''}</div>`)}
function vastraPlan(){const u=VIMP,m=u.map,g=(r,f)=>m[f]>=0?String(r[m[f]]??'').trim():'';const lots={};let bad=0;const byCode={};artsArr().forEach(a=>byCode[normS(a.code)]=a);
  u.rows.forEach(r=>{const ln=g(r,'lot');const a=byCode[normS(g(r,'article'))];if(!ln||!a){bad++;return}const L=lots[ln]=lots[ln]||{lotNo:ln,artId:a.id,colour:g(r,'colour'),sizes:{},stage:g(r,'stage')};
    const z=g(r,'size')||'Free';L.sizes[z]=(L.sizes[z]||0)+num(g(r,'qty'))});
  const exist=new Set(vals(S.plots).map(l=>String(l.lotNo)));const nw=Object.values(lots).filter(l=>!exist.has(l.lotNo));
  return {nw,msg:`<b>${nw.length} new lots</b>${Object.keys(lots).length-nw.length?' · '+(Object.keys(lots).length-nw.length)+' already in the app':''}${bad?` · ${bad} rows skipped (no lot no or article code not in Masters)`:''}`}}
async function doVastra(btn){const {nw}=vastraPlan();btn.disabled=true;const rows=nw.map(x=>{const si=Math.max(0,STAGES.findIndex(s=>x.stage&&(normS(x.stage).includes(normS(s[0]).slice(0,4))||normS(s[1]).includes(normS(x.stage)))));
  const stages=STAGES.map(s=>s[0]);const recs={};recs[stages[si]]={sentAt:nowISO()};return {id:uid('P'),lotNo:x.lotNo,artId:x.artId,colour:x.colour,sizes:x.sizes,stages,cur:si,recs,status:'open',createdAt:nowISO(),by:meName(),source:'Vastra'}});
  try{await bulkPut('plots',rows,'Vastra import: '+rows.length+' lots');closeSheet();toast(rows.length+' lots imported')}catch(e){btn.disabled=false}}

/* ================= WHAT TO MAKE ================= */
let WTAB='cut';
function cutPlan(){const d=D(),tc=num(C('targetCover'))||30,hold=num(C('holdReturnPct'))||35;const g={};
  activeArts().forEach(a=>{let sold=0,ret=0;(a.colours||[]).forEach(c=>(a.sizes||[]).forEach(z=>{const k=skuKey(a.id,c,z);sold+=d.sold30[k]||0;ret+=d.ret30[k]||0}));
    const rp=sold?ret*100/sold:0;const target=num(a.targetCover)||tc;
    (a.colours||[]).forEach(c=>{const rows=(a.sizes||[]).map(z=>{const k=skuKey(a.id,c,z);const sp=speed(k),st=sellable(k),w=d.wip[k]||0;return {z,k,sp,st,w,need:Math.max(0,Math.ceil(sp*target-st-w)),cov:sp>0?(st+w)/sp:Infinity}});
      const need=rows.reduce((s,r)=>s+r.need,0);if(!need)return;g[a.id+'|'+c]={a,c,rows,need,rp,held:rp>hold,cov:Math.min(...rows.map(r=>r.cov)),kg:need*num(a.g)/1000}})});
  return Object.values(g).sort((x,y)=>x.held-y.held||x.cov-y.cov)}
function fbaPlan(){const d=D(),fc=num(C('fbaCover'))||21;const out={fk_fba:[],amz_fba:[]};
  Object.keys(out).forEach(loc=>{allSkus().forEach(k=>{const sp=(d.locSold30[k+'@'+loc]||0)/30;if(!sp)return;const have=(d.stock[k]||{})[loc]||0;const need=Math.ceil(sp*fc-have);if(need<=0)return;
    const inh=(d.stock[k]||{}).inhouse||0;out[loc].push({k,sp,have,need,send:Math.max(0,Math.min(need,inh)),inh})});out[loc].sort((a,b)=>a.have/a.sp-b.have/b.sp)});return out}
function vPlan(){let body='';
  if(WTAB==='cut'){const P=cutPlan();const fab={};P.filter(x=>!x.held).forEach(x=>{const k=(x.a.fabric||'Fabric not set')+' · '+x.c;fab[k]=(fab[k]||0)+x.kg});
    body=`<div class="mut">Suggested cutting = sells/day (net of returns, last 30 days) × ${num(C('targetCover'))} days of cover − stock − WIP. Articles with returns above ${num(C('holdReturnPct'))}% are held back.</div>
    ${P.map(x=>`<div class="card" style="${x.held?'opacity:.7':''}"><div class="row between"><b>${esc(x.a.code+' · '+x.c)}</b><span class="pill ${x.held?'grey':x.cov<num(C('lowCover'))?'bad':'warn'}">${x.held?'Held · returns '+Math.round(x.rp)+'%':'Cut '+x.need+' pcs'}</span></div>
     <table style="margin-top:6px"><tr><th>${t('Size')}</th><th class="n">Sells/day</th><th class="n">Stock</th><th class="n">WIP</th><th class="n">Cover</th><th class="n">Cut</th></tr>${x.rows.map(r=>`<tr><td>${esc(r.z)}</td><td class="n">${r.sp.toFixed(1)}</td><td class="n">${r.st}</td><td class="n">${r.w}</td><td class="n">${coverTxt(r.cov)}</td><td class="n"><b>${r.need||''}</b></td></tr>`).join('')}</table>
     <div class="mut">Fabric needed: ${x.a.g?x.kg.toFixed(1)+' kg '+esc(x.a.fabric||''):'set grams per piece in Masters'}</div>
     ${!x.held&&(FULL||canW('lot'))?`<div class="row" style="margin-top:6px"><button class="btn sm" onclick='fLot(${JSON.stringify({artId:x.a.id,colour:x.c,sizes:Object.fromEntries(x.rows.filter(r=>r.need).map(r=>[r.z,r.need]))}).replace(/'/g,"&#39;")})'>Make lot</button><button class="btn sec sm" onclick='fFab(${JSON.stringify({artId:x.a.id,colour:x.c,fabric:x.a.fabric||'',kg:Math.round(x.kg*10)/10}).replace(/'/g,"&#39;")})'>Fabric request to TKC</button></div>`:''}</div>`).join('')||'<div class="empty">Nothing to cut — every SKU has enough stock + WIP for the target cover (or no sales uploaded yet).</div>'}
    ${Object.keys(fab).length?`<h3>Fabric needed for all suggestions</h3><div class="card" style="padding:4px 8px"><table>${Object.entries(fab).map(([k,v])=>`<tr><td>${esc(k)}</td><td class="n">${v.toFixed(1)} kg</td></tr>`).join('')}</table></div>`:''}`}
  if(WTAB==='fba'){const F=fbaPlan();body=`<div class="mut">Refill each FBA warehouse to ${num(C('fbaCover'))} days of that warehouse's own sales, from in-house stock first.</div>`+
    Object.entries(F).map(([loc,rows])=>`<h3>${esc(locName(loc))}</h3>${rows.length?`<div class="card" style="padding:4px 8px;overflow-x:auto"><table><tr><th>SKU</th><th class="n">Sells/day</th><th class="n">At FBA</th><th class="n">Need</th><th class="n">In-house</th><th class="n">Send</th></tr>
     ${rows.map(r=>`<tr><td>${esc(skuLabel(r.k))}</td><td class="n">${r.sp.toFixed(1)}</td><td class="n">${r.have}</td><td class="n">${r.need}</td><td class="n">${r.inh}</td><td class="n"><b>${r.send}</b>${r.send<r.need?' <span style="color:var(--bad)">short '+(r.need-r.send)+'</span>':''}</td></tr>`).join('')}</table>
     ${canW('stock')&&rows.some(r=>r.send)?`<button class="btn sm" style="margin:8px 0" onclick="doRefill('${loc}',this)">Book transfer of ${rows.reduce((s,r)=>s+r.send,0)} pcs → ${esc(locName(loc))}</button>`:''}</div>`:'<div class="mut">Nothing needed ✓</div>'}`).join('')}
  if(WTAB==='lost'){const L=lostSales();body=`<div class="mut">Last 30 days: days out of stock × sells/day (on in-stock days) × average price.</div><div class="grid" style="margin:8px 0">${kpi(rs(L.reduce((s,x)=>s+x.value,0)),'Lost sales, 30 days','bad')}${kpi(fmtN(L.reduce((s,x)=>s+x.units,0)),'Pcs not sold')}</div>
    <div class="card" style="padding:4px 8px;overflow-x:auto"><table><tr><th>SKU</th><th class="n">Days out</th><th class="n">Pcs</th><th class="n">₹ lost</th><th>Lot coming</th></tr>${L.slice(0,80).map(x=>`<tr><td>${esc(skuLabel(x.k))}</td><td class="n">${x.outDays}</td><td class="n">${x.units}</td><td class="n">${rs(x.value)}</td><td>${x.lot?`<a href="#plot-${x.lot.id}">Lot ${esc(x.lot.lotNo)}</a> · ${esc(stName(curStage(x.lot)))}${lotDelay(x.lot).lvl==='bad'?' <span class="pill bad">delayed</span>':''}`:'<span class="mut">none</span>'}</td></tr>`).join('')||'<tr><td colspan=5 class="empty">No stock-outs found</td></tr>'}</table></div>`}
  return `<a href="#more" class="mut">← ${t('More')}</a><h2>🎯 ${t('What to make')}</h2><div class="chips">${[['cut','Cutting plan'],['fba','FBA refill'],['lost','Lost sales']].map(([k,l])=>`<span class="chip ${WTAB===k?'on':''}" onclick="WTAB='${k}';render()">${l}</span>`).join('')}</div>${body}`}
async function doRefill(loc,btn){const rows=fbaPlan()[loc].filter(r=>r.send>0);if(!confirm(`Book ${rows.reduce((s,r)=>s+r.send,0)} pcs from In-house to ${locName(loc)}?`))return;btn.disabled=true;
  const by=meName();await bulkPut('stockmv',rows.map(r=>({id:uid('M'),ty:'Transfer',from:'inhouse',to:loc,q:r.send,k:r.k,d:today(),note:'FBA refill',by})),'FBA refill '+locName(loc));toast('Transfer booked')}

/* ================= P&L ================= */
let PLM=null;
function plData(m){const rows=salesIn(m);const T=sumSales(rows);const byP={},byA={};
  rows.forEach(r=>{const q=num(r.q)||1;const sgn=r.ty==='S'?1:-1;const amt=r.ty==='S'?num(r.a):(num(r.a)||(r.k?avgPrice(r.k)*q:0));const cost=r.k?num(art(skuParts(r.k).a).cost)*q:0;
    const P=byP[r.p]=byP[r.p]||{net:0,units:0,ret:0,sold:0,cost:0};P.net+=sgn*amt;P.units+=sgn*q;P.cost+=sgn*cost;if(r.ty==='S')P.sold+=q;else P.ret+=q;
    const ak=r.k?skuParts(r.k).a:'?';const A=byA[ak]=byA[ak]||{net:0,units:0,ret:0,sold:0,cost:0};A.net+=sgn*amt;A.units+=sgn*q;A.cost+=sgn*cost;if(r.ty==='S')A.sold+=q;else A.ret+=q});
  const feeRows=vals(S.sales).filter(r=>r.ty==='F'&&monthOf(r.d)===m);
  Object.entries(byP).forEach(([k,P])=>{const fr=feeRows.filter(r=>r.p===k);P.feeFrom=fr.length?'settlement':'fee %';P.fees=fr.length?fr.reduce((s,r)=>s+num(r.a),0):Math.max(0,P.net)*num(portal(k).fee)/100});
  feeRows.forEach(r=>{if(!byP[r.p])byP[r.p]={net:0,units:0,ret:0,sold:0,cost:0,fees:feeRows.filter(x=>x.p===r.p).reduce((s,x)=>s+num(x.a),0),feeFrom:'settlement'}});
  const ex=vals(S.expenses).filter(e=>monthOf(e.d)===m);const ads=ex.filter(e=>/^ads?$/i.test(e.head)).reduce((s,e)=>s+num(e.amount),0);const over=ex.filter(e=>!/^ads?$/i.test(e.head)).reduce((s,e)=>s+num(e.amount),0);
  const fees=Object.values(byP).reduce((s,p)=>s+(p.fees||0),0);const cost=Object.values(byP).reduce((s,p)=>s+p.cost,0);const contrib=T.net-fees-cost-ads;
  const noCost=Object.keys(byA).filter(k=>k!=='?'&&!num(art(k).cost));
  return {T,byP,byA,fees,cost,ads,over,contrib,profit:contrib-over,ex,noCost,unlinked:byA['?']}}
function vPL(){const m=PLM||thisMonth();const X=plData(m);const months=[...new Set(vals(S.sales).map(r=>monthOf(r.d)).concat(vals(S.expenses).map(e=>monthOf(e.d)),[thisMonth()]))].filter(Boolean).sort().reverse();
  const line=(l,v,b,neg)=>`<tr><td>${b?'<b>'+l+'</b>':l}</td><td class="n">${b?'<b>':''}${neg&&v?'− ':''}${rs(Math.abs(v))}${b?'</b>':''}</td></tr>`;
  return `<a href="#more" class="mut">← ${t('More')}</a><div class="row between"><h2>₹ ${t('P&L')}</h2>${canW('expense')?`<button class="btn sm" onclick="fExp()">+ Expense</button>`:''}</div>
  <select onchange="PLM=this.value;render()">${opt(months.map(x=>[x,monthName(x)]),m)}</select>
  <div class="card" style="margin-top:10px;padding:4px 8px"><table>${line('Gross sales',X.T.gs)}${line('Returns',X.T.ra,0,1)}${line('Net sales',X.T.net,1)}${line('Portal fees',X.fees,0,1)}${line('Product cost',X.cost,0,1)}${line('Ads',X.ads,0,1)}${line('Contribution',X.contrib,1)}${line('Overheads',X.over,0,1)}
  <tr><td><b>Profit</b></td><td class="n" style="color:var(--${X.profit>=0?'ok':'bad'});font-weight:700">${X.profit<0?'− ':''}${rs(Math.abs(X.profit))}</td></tr></table></div>
  ${X.noCost.length?`<div class="card" style="background:var(--warn-soft)">${X.noCost.length} article${X.noCost.length>1?'s have':' has'} no costing per piece — product cost is understated. Set it in Masters.</div>`:''}
  ${X.unlinked?`<div class="card" style="background:var(--warn-soft)" onclick="go('link')">${rs(X.unlinked.net)} of sales are on SKUs not linked yet (no product cost). <u>Link</u></div>`:''}
  <h3>By portal</h3><div class="card" style="padding:4px 8px;overflow-x:auto"><table><tr><th>Portal</th><th class="n">Net ₹</th><th class="n">Ret %</th><th class="n">Fees</th><th class="n">Cost</th><th class="n">Contribution*</th></tr>
  ${Object.entries(X.byP).sort((a,b)=>b[1].net-a[1].net).map(([k,p])=>`<tr><td>${esc(portal(k).name)}<div class="mut" style="font-size:11px">fees from ${p.feeFrom}</div></td><td class="n">${rs(p.net)}</td><td class="n">${pct(p.ret,p.sold)}</td><td class="n">${rs(p.fees)}</td><td class="n">${rs(p.cost)}</td><td class="n">${rs(p.net-p.fees-p.cost)}</td></tr>`).join('')||'<tr><td colspan=6 class="empty">No sales</td></tr>'}</table><div class="mut" style="font-size:11px">*before ads and overheads</div></div>
  <h3>By article</h3><div class="card" style="padding:4px 8px;overflow-x:auto"><table><tr><th>Article</th><th class="n">Pcs</th><th class="n">Net ₹</th><th class="n">Ret %</th><th class="n">Cost</th><th class="n">Margin*</th></tr>
  ${Object.entries(X.byA).sort((a,b)=>b[1].net-a[1].net).map(([k,p])=>{const fee=X.T.net?p.net*X.fees/X.T.net:0;return `<tr><td>${k==='?'?'<i>Not linked</i>':esc(art(k).code+' '+(art(k).name||''))}</td><td class="n">${fmtN(p.units)}</td><td class="n">${rs(p.net)}</td><td class="n">${pct(p.ret,p.sold)}</td><td class="n">${rs(p.cost)}</td><td class="n">${rs(p.net-fee-p.cost)}</td></tr>`}).join('')}</table><div class="mut" style="font-size:11px">*after a share of portal fees, before ads and overheads</div></div>
  <h3>Expenses · ${monthName(m)}</h3>${X.ex.sort((a,b)=>(b.d||'').localeCompare(a.d||'')).map(e=>`<div class="item" ${canW('expense')?`onclick="fExp('${e.id}')"`:''}><div class="row between"><span class="t">${esc(e.head)}${e.portal?' · '+esc(portal(e.portal).name):''}</span><b>${rs(e.amount)}</b></div><div class="mut">${dfmt(e.d)}${e.note?' · '+esc(e.note):''}</div></div>`).join('')||'<div class="empty">No expenses entered</div>'}`}
function fExp(id){const e=id?S.expenses[id]:{d:today(),head:'Ads'};openSheet(formWrap(id?'Edit expense':'New expense',`<input type="hidden" name="id" value="${esc(id||'')}">
  <div class="two"><div><label>${t('Date')}</label><input type="date" name="d" required value="${esc(e.d)}"></div><div><label>${t('Amount')} ₹</label><input name="amount" inputmode="decimal" required value="${esc(e.amount||'')}"></div></div>
  <label>Head</label><select name="head">${opt(C('expenseHeads'),e.head)}</select><label>Portal (for ads)</label><select name="portal"><option value="">—</option>${opt(portals().map(p=>[p.k,p.name]),e.portal)}</select>
  <label>${t('Notes')}</label><input name="note" value="${esc(e.note||'')}">${id?`<button type="button" class="btn bad sm" style="margin-top:10px" onclick="del('expenses','${id}');closeSheet()">${t('Delete')}</button>`:''}`,'sExp'))}
async function sExp(f){const v=fd(f);await put('expenses',{id:v.id||uid('E'),d:v.d,head:v.head,amount:num(v.amount),portal:v.portal||'',note:v.note||''});closeSheet();toast('Saved')}

/* ================= MASTERS ================= */
let MTAB='articles';
function vMasters(){let body='';const cw=canW('master');
  if(MTAB==='articles')body=`${cw?`<div class="row" style="margin-bottom:8px"><button class="btn sm" onclick="fArt()">+ ${t('Article')}</button><button class="btn sec sm" onclick="fArtImp()">Import from sheet / Excel</button></div>`:''}
    ${artsArr().map(a=>`<div class="item" ${cw?`onclick="fArt('${a.id}')"`:''} style="${a.active===false?'opacity:.5':''}"><div class="row between"><span class="t">${esc(a.code)} · ${esc(a.name||'')}</span><span class="mut">MRP ${rs(a.mrp)} · cost ${a.cost?rs(a.cost):'<b style="color:var(--warn)">not set</b>'}</span></div>
     <div class="mut">${esc((a.sizes||[]).join(', '))} · ${(a.colours||[]).length} colours · ${esc(a.fabric||'fabric not set')}${a.g?' · '+a.g+' g/pc':''}</div></div>`).join('')||'<div class="empty">No articles yet. Add them one by one or import your article sheet.</div>'}`;
  if(MTAB==='listings'){const ls=vals(S.listings).sort((a,b)=>(a.portal+a.psku).localeCompare(b.portal+b.psku));
    body=`<div class="mut">Portal SKU → our article · colour · size. SKUs that already read like CODE-COLOUR-SIZE link by themselves.</div>${cw?`<button class="btn sm" style="margin:8px 0" onclick="fListing()">+ Listing</button> <button class="btn sec sm" onclick="go('link')">Unlinked SKUs</button>`:''}
    <div class="card" style="padding:4px 8px;overflow-x:auto"><table><tr><th>Portal</th><th>Portal SKU</th><th>Our SKU</th><th></th></tr>${ls.map(l=>`<tr><td>${esc(portal(l.portal).name)}</td><td>${esc(l.psku)}</td><td>${esc(skuLabel(l.k))}</td><td>${cw?`<button class="x" onclick="del('listings','${l.id}');VER++">×</button>`:''}</td></tr>`).join('')||'<tr><td colspan=4 class="empty">None yet</td></tr>'}</table></div>`}
  return `<a href="#more" class="mut">← ${t('More')}</a><h2>🗂 ${t('Masters')}</h2><div class="chips">${[['articles','Articles'],['listings','Portal listings']].map(([k,l])=>`<span class="chip ${MTAB===k?'on':''}" onclick="MTAB='${k}';render()">${l}</span>`).join('')}</div>${body}`}
const splitL=s=>String(s||'').split(/[,;\/]+/).map(x=>x.trim()).filter(Boolean);
function fArt(id){const a=id?S.articles[id]:{sizes:['S','M','L','XL','XXL'],colours:[],active:true};openSheet(formWrap(id?'Edit article':'New article',`<input type="hidden" name="id" value="${esc(id||'')}">
  <div class="two"><div><label>Article code</label><input name="code" required value="${esc(a.code||'')}"></div><div><label>Name</label><input name="name" value="${esc(a.name||'')}"></div></div>
  <label>Sizes (comma separated)</label><input name="sizes" required value="${esc((a.sizes||[]).join(', '))}"><label>Colours (comma separated)</label><input name="colours" required value="${esc((a.colours||[]).join(', '))}">
  <div class="two"><div><label>Fabric</label><input name="fabric" value="${esc(a.fabric||'')}"></div><div><label>Grams per piece (consumption)</label><input name="g" inputmode="decimal" value="${esc(a.g||'')}"></div></div>
  <div class="three"><div><label>MRP</label><input name="mrp" inputmode="decimal" value="${esc(a.mrp||'')}"></div><div><label>Wholesale price</label><input name="ws" inputmode="decimal" value="${esc(a.ws||'')}"></div><div><label>Cost per piece</label><input name="cost" inputmode="decimal" value="${esc(a.cost||'')}"></div></div>
  <div class="two"><div><label>Target days of cover</label><input name="targetCover" inputmode="numeric" placeholder="${num(C('targetCover'))}" value="${esc(a.targetCover||'')}"></div><div><label>Active</label><select name="active">${opt([['1','Yes'],['0','No — stop planning']],a.active===false?'0':'1')}</select></div></div>
  ${id?'<div class="mut" style="margin-top:6px">Renaming a colour or size breaks the link to its past sales and stock — add the new one instead.</div>':''}`,'sArt'))}
async function sArt(f){const v=fd(f);if(!v.id&&artsArr().some(a=>normS(a.code)===normS(v.code))){toast('Article code already exists');return}
  await put('articles',{id:v.id||uid('A'),code:v.code.trim(),name:v.name,sizes:splitL(v.sizes),colours:splitL(v.colours),fabric:v.fabric,g:num(v.g),mrp:num(v.mrp),ws:num(v.ws),cost:num(v.cost),targetCover:num(v.targetCover)||'',active:v.active==='1'});VER++;closeSheet();toast('Saved')}
let AIMP=null;
function fArtImp(){AIMP={};drawArtImp()}
function drawArtImp(){const u=AIMP;openSheet(`<h2>Import articles</h2><div class="mut">From Google Sheets: File → Download → CSV or Excel. One row per article (sizes and colours comma separated) — or one row per article·colour·size, rows are merged.</div>
  <label>File</label><input type="file" accept=".csv,.xlsx,.xls" onchange="(async f=>{try{const x=await readTable(f);AIMP={head:x.head,rows:x.rows,map:detect('articles',x.head)};drawArtImp()}catch(e){toast('Could not read: '+e.message)}})(this.files[0])">
  ${u.head?FIELDS.articles.map(([f,l])=>`<label>${l}</label><select onchange="AIMP.map['${f}']=+this.value;drawArtImp()"><option value="-1">— not in file —</option>${u.head.map((h,i)=>`<option value="${i}" ${u.map[f]===i?'selected':''}>${esc(h)}</option>`).join('')}</select>`).join('')+`<div class="card" style="margin-top:10px;background:var(--navy-soft)">${artImpPlan().length} articles will be added or updated</div>`:''}
  <div class="two" style="margin-top:16px"><button class="btn sec" onclick="closeSheet()">${t('Cancel')}</button>${u.head?'<button class="btn" onclick="doArtImp(this)">Import</button>':''}</div>`)}
function artImpPlan(){const u=AIMP,m=u.map,g=(r,f)=>m[f]>=0?String(r[m[f]]??'').trim():'';const by={};const ex={};artsArr().forEach(a=>ex[normS(a.code)]=a);
  u.rows.forEach(r=>{const code=g(r,'code');if(!code)return;const k=normS(code);const o=by[k]=by[k]||Object.assign({sizes:[],colours:[]},ex[k]?JSON.parse(JSON.stringify(ex[k])):{id:uid('A'),code,active:true});
    splitL(g(r,'sizes')).forEach(s=>{if(!o.sizes.includes(s))o.sizes.push(s)});splitL(g(r,'colours')).forEach(s=>{if(!o.colours.includes(s))o.colours.push(s)});
    [['name','name'],['fabric','fabric']].forEach(([f,p])=>{if(g(r,f))o[p]=g(r,f)});[['g','g'],['mrp','mrp'],['ws','ws'],['cost','cost']].forEach(([f,p])=>{if(money(g(r,f)))o[p]=money(g(r,f))})});
  return Object.values(by)}
async function doArtImp(btn){btn.disabled=true;try{const rows=artImpPlan();await bulkPut('articles',rows,'Articles import: '+rows.length);closeSheet();toast(rows.length+' articles saved')}catch(e){btn.disabled=false}}
function fListing(){openSheet(formWrap('New listing',`<label>Portal</label><select name="p">${opt(portals().map(p=>[p.k,p.name]))}</select><label>Portal SKU</label><input name="ps" required>
  <label>Our article · colour · size</label><select name="k" required><option value="">— select —</option>${skuOptions()}</select>`,'sLink'))}

/* ================= TKC LINK ================= */
const FAB_ST=[['requested','Requested'],['accepted','Accepted by TKC'],['dyeing','In dyeing / printing'],['dispatched','Dispatched by TKC'],['received','Received at Raj Nirmal'],['cancelled','Cancelled']];
const fabSt=k=>(FAB_ST.find(x=>x[0]===k)||[k,k])[1];
function fFab(pre){const x=pre&&pre.id?S.fabreq[pre.id]:Object.assign({d:today(),status:'requested'},pre||{});openSheet(formWrap(x.id?'Fabric request':'Fabric request to TKC',`<input type="hidden" name="id" value="${esc(x.id||'')}">
  <div class="two"><div><label>Fabric / quality</label><input name="fabric" required value="${esc(x.fabric||'')}"></div><div><label>${t('Colour')} / shade</label><input name="colour" value="${esc(x.colour||'')}"></div></div>
  <div class="three"><div><label>Kg</label><input name="kg" inputmode="decimal" required value="${esc(x.kg||'')}"></div><div><label>Need by</label><input type="date" name="needBy" value="${esc(x.needBy||addDays(today(),7))}"></div><div><label>${t('Status')}</label><select name="status">${opt(FAB_ST,x.status)}</select></div></div>
  <label>For article</label><select name="artId"><option value="">—</option>${opt(activeArts().map(a=>[a.id,a.code+' '+(a.name||'')]),x.artId)}</select>
  <label>${t('Notes')}</label><input name="note" value="${esc(x.note||'')}">`,'sFab'))}
async function sFab(f){const v=fd(f);const old=v.id?S.fabreq[v.id]:null;const x=Object.assign({},old||{id:uid('F'),d:today(),reqNo:nextNo(vals(S.fabreq),'reqNo','FR-'),by:meName()},{fabric:v.fabric,colour:v.colour,kg:num(v.kg),needBy:v.needBy,status:v.status,artId:v.artId,note:v.note});
  (x.hist=x.hist||[]);if(!old||old.status!==v.status)x.hist.push({s:v.status,at:nowISO(),u:meName()});await put('fabreq',x);closeSheet();toast('Saved')}
function vTKC(){const fr=vals(S.fabreq).sort((a,b)=>(b.d||'').localeCompare(a.d||''));const atTkc=openLots().filter(l=>l.status==='open'&&curStage(l)==='printing');
  return `<a href="#more" class="mut">← ${t('More')}</a><div class="row between"><h2>🔗 ${t('TKC link')}</h2>${FULL||canW('lot')?`<button class="btn sm" onclick="fFab()">+ ${t('Fabric request')}</button>`:''}</div>
  <div class="card mut" style="font-size:13px">Fabric requests and cut pieces sent to Techno Knit Craft for printing. Statuses are updated here for now; the live two-way link with the TKC Operations app comes next.</div>
  <h3>Fabric requests</h3>${fr.map(x=>{const late=x.needBy&&x.needBy<today()&&!['received','cancelled'].includes(x.status);return `<div class="item" onclick="fFab({id:'${x.id}'})"><div class="row between"><span class="t">${esc(x.reqNo||'')} · ${esc(x.fabric)} ${esc(x.colour||'')}</span><span class="pill ${x.status==='received'?'ok':late?'bad':x.status==='cancelled'?'grey':''}">${esc(fabSt(x.status))}</span></div>
   <div class="mut">${num(x.kg)} kg · need by ${dfmt(x.needBy)}${late?' · <b style="color:var(--bad)">late</b>':''}${x.artId?' · for '+esc(art(x.artId).code):''}</div></div>`}).join('')||'<div class="empty">No fabric requests yet</div>'}
  <h3>Cut pieces at TKC for printing · ${atTkc.length}</h3>${atTkc.map(lotCard).join('')||'<div class="empty">None at TKC</div>'}`}

/* ================= HOME ================= */
function vHome(){const td=today(),yd=addDays(td,-1),m=thisMonth();const all=vals(S.sales).filter(r=>r.ty!=='F');
  const Y=sumSales(all.filter(r=>r.d===yd)),M=sumSales(all.filter(r=>monthOf(r.d)===m));const showMoney=canMod('sales')||canMod('pl');
  const X=canMod('pl')?plData(m):null;
  const lowSk=canMod('stock')||canMod('plan')?allSkus().map(k=>({k,c:cover(k)})).filter(x=>x.c<num(C('lowCover'))).sort((a,b)=>a.c-b.c):[];
  const L=canMod('plan')?lostSales():[];const dl=delayedLots();const pend=FULL?vals(S.plots).filter(l=>l.status==='pending'):[];
  const myT=ME?vals(S.tasks).filter(x=>x.assigneeId===ME&&x.status!=='done').sort((a,b)=>(a.due||'9').localeCompare(b.due||'9')):[];
  const upToday=vals(S.uploads).some(u=>u.d===td);
  return `<h2>Good ${new Date().getHours()<12?'morning':new Date().getHours()<17?'afternoon':'evening'}${MYNAME?', '+esc(String(MYNAME).split(' ')[0]):''}</h2>
  ${canW('import')&&!upToday?`<div class="card" style="background:var(--navy-soft);cursor:pointer" onclick="go('sales');setTimeout(fUpload,50)">⬆ <b>Upload today's portal reports</b><div class="mut">Orders, returns and settlement files from each portal — duplicates are ignored.</div></div>`:''}
  ${pend.length?`<div class="card" style="background:var(--warn-soft)"><b>${pend.length} lot${pend.length>1?'s':''} waiting for your approval</b>${pend.map(l=>`<div class="row between" style="margin-top:6px"><a href="#plot-${l.id}">${esc(lotName(l))} · ${lotTotal(l)} pcs</a><button class="btn ok sm" onclick="approveLot('${l.id}')">${t('Approve')}</button></div>`).join('')}</div>`:''}
  ${showMoney?`<div class="grid">${kpi(rs(Y.net),t('Net sales')+' · '+t('Yesterday'),'','sales')}${kpi(rs(M.net),t('Net sales')+' · '+t('This month'),'ok','sales')}${kpi(pct(M.ru,M.gu),t('Return %')+' · '+t('This month'),M.gu&&M.ru/M.gu>0.25?'bad':'','sales')}${X?kpi(rs(X.profit),t('Profit (est.)')+' · '+t('This month'),X.profit<0?'bad':'ok','pl'):''}</div>`:''}
  ${canMod('stock')?`<div class="grid" style="margin-top:10px">${kpi(fmtN(locTotal('inhouse')),t('In-house stock'),'','stock')}${kpi(fmtN(locTotal('fk_fba')+locTotal('amz_fba')),t('FBA stock'),'','stock')}${locTotal('returns')?kpi(fmtN(locTotal('returns')),'Returns to check','warn','stock'):''}</div>`:''}
  ${lowSk.length?`<h3>⚠ ${t('Running out')} (under ${num(C('lowCover'))} days)</h3><div class="card" style="padding:4px 8px"><table>${lowSk.slice(0,8).map(x=>`<tr><td>${esc(skuLabel(x.k))}</td><td class="n">${sellable(x.k)} pcs</td><td class="n" style="color:var(--bad)">${coverTxt(x.c)}</td><td class="n mut">WIP ${D().wip[x.k]||0}</td></tr>`).join('')}</table>${lowSk.length>8?`<a class="mut" href="#plan">+${lowSk.length-8} more → What to make</a>`:''}</div>`:''}
  ${L.length?`<h3>💸 ${t('Lost sales')} · 30 days · ${rs(L.reduce((s,x)=>s+x.value,0))}</h3><div class="card" style="padding:4px 8px"><table>${L.slice(0,5).map(x=>`<tr><td>${esc(skuLabel(x.k))}</td><td class="n">${x.outDays} d out</td><td class="n">${rs(x.value)}</td><td>${x.lot?`<a href="#plot-${x.lot.id}">Lot ${esc(x.lot.lotNo)}</a>${lotDelay(x.lot).lvl==='bad'?' <span class="pill bad">delayed</span>':''}`:''}</td></tr>`).join('')}</table></div>`:''}
  ${canMod('production')?`<h3>🧵 Production</h3><div class="grid">${kpi(openLots().filter(l=>l.status==='open').length,t('Open lots'),'','prod')}${kpi(dl.length,t('Delayed lots'),dl.length?'bad':'ok','prod')}</div>${dl.slice(0,5).map(lotCard).join('')}`:''}
  ${canMod('tasks')||myT.length?`<h3>✅ ${t('My tasks')} · ${myT.length}</h3>${myT.slice(0,5).map(taskItem).join('')||'<div class="mut">Nothing pending</div>'}`:''}
  ${!activeArts().length&&FULL?`<div class="card" style="margin-top:12px"><b>Getting started</b><ol class="mut" style="margin:6px 0 0 18px;padding:0"><li>More → Masters: add or import your articles (sizes, colours, fabric, g/pc, MRP, cost).</li><li>Tasks → Setup: departments and people; More → Team access: approve staff logins.</li><li>Stock → Count adjust: enter opening stock per location.</li><li>Sales → Upload report: each portal's orders and returns.</li></ol></div>`:''}`}

/* ================= MORE / SETTINGS ================= */
function vMore(){return `<h2>☰ ${t('More')}</h2><div class="tiles">
 ${[['stock','📦','Stock'],['plan','🎯','What to make'],['pl','₹','P&L'],['masters','🗂','Masters'],['tkc','🔗','TKC link'],['tasks','✅','Tasks'],['team','🔐','Team access'],['settings','⚙️','Settings']].filter(x=>canView(x[0])).map(([k,i,l])=>`<div class="tile" onclick="go('${k}')"><i>${i}</i>${t(l)}</div>`).join('')}</div>
 <div class="mut" style="margin-top:16px">${LIVE?'Connected · shared with your team':'Preview mode'} · ${activeArts().length} articles · ${vals(S.sales).length} sales rows · ${openLots().length} open lots</div>`}
function vSettings(){const c=cfg();const sd=C('stageDays');
  return `<a href="#more" class="mut">← ${t('More')}</a><h2>⚙️ ${t('Settings')}</h2><form onsubmit="event.preventDefault();sSettings(this)" class="card">
  <div class="two"><div><label>Firm name</label><input name="firmName" value="${esc(C('firmName'))}"></div><div><label>Brand</label><input name="brand" value="${esc(C('brand'))}"></div></div>
  <h3>Portals</h3><div class="mut">Fee % is used for P&L until a settlement report is uploaded for that month.</div>
  ${portals().map((p,i)=>`<div class="three" style="margin-top:6px"><input name="pn_${i}" value="${esc(p.name)}"><select name="ps_${i}">${opt(SELL.map(l=>[l,locName(l)]),p.ship)}</select><input name="pf_${i}" inputmode="decimal" value="${esc(p.fee)}" placeholder="fee %"></div><input type="hidden" name="pk_${i}" value="${esc(p.k)}">`).join('')}
  <div class="three" style="margin-top:6px"><input name="pn_new" placeholder="+ new portal"><select name="ps_new">${opt(SELL.map(l=>[l,locName(l)]),'inhouse')}</select><input name="pf_new" inputmode="decimal" placeholder="fee %"></div>
  <h3>Days allowed per stage</h3><div class="three">${STAGES.map(s=>`<div><label>${esc(s[1])}</label><input name="sd_${s[0]}" inputmode="decimal" value="${esc(sd[s[0]])}"></div>`).join('')}</div>
  <h3>Planning</h3><div class="two"><div><label>Target days of cover</label><input name="targetCover" inputmode="numeric" value="${esc(C('targetCover'))}"></div><div><label>FBA days of cover</label><input name="fbaCover" inputmode="numeric" value="${esc(C('fbaCover'))}"></div>
  <div><label>"Running out" below (days)</label><input name="lowCover" inputmode="numeric" value="${esc(C('lowCover'))}"></div><div><label>Hold articles with returns above %</label><input name="holdReturnPct" inputmode="numeric" value="${esc(C('holdReturnPct'))}"></div></div>
  <label>Expense heads (comma separated)</label><input name="expenseHeads" value="${esc(C('expenseHeads').join(', '))}">
  <label>Reject reasons (comma separated)</label><input name="rejectReasons" value="${esc(C('rejectReasons').join(', '))}">
  <button class="btn block" style="margin-top:12px">${t('Save')}</button></form>
  <div class="mut">Portal APIs (Amazon SP-API, Flipkart, Meesho) can replace the manual uploads later — the upload screen stays as the fallback.</div>`}
async function sSettings(f){const v=fd(f);const ps=portals().map((p,i)=>({k:v['pk_'+i],name:v['pn_'+i]||p.name,ship:v['ps_'+i],fee:num(v['pf_'+i])})).filter(p=>p.name);
  if(v.pn_new)ps.push({k:normS(v.pn_new)||uid('p'),name:v.pn_new,ship:v.ps_new,fee:num(v.pf_new)});
  const sd={};STAGES.forEach(s=>sd[s[0]]=num(v['sd_'+s[0]])||1);
  await putConfig(Object.assign({},cfg(),{firmName:v.firmName,brand:v.brand,portals:ps,stageDays:sd,targetCover:num(v.targetCover)||30,fbaCover:num(v.fbaCover)||21,lowCover:num(v.lowCover)||7,holdReturnPct:num(v.holdReturnPct)||35,expenseHeads:splitL(v.expenseHeads),rejectReasons:splitL(v.rejectReasons)}));VER++;toast('Saved')}

/* ================= chrome, render, boot ================= */
const TABS=[['home','🏠','Home'],['sales','📈','Sales'],['prod','🧵','Production'],['tasks','✅','Tasks'],['more','☰','More']];
const TAB_OF={link:'sales',plot:'prod',task:'tasks',stock:'more',plan:'more',pl:'more',masters:'more',tkc:'more',team:'more',settings:'more'};
function renderChrome(){
  $('#tabs').innerHTML=TABS.filter(([k])=>k==='home'||k==='more'||canView(k)).map(([k,i,l])=>`<a href="#${k}" class="${VIEW===k||TAB_OF[VIEW]===k?'on':''}"><b>${i}</b>${t(l)}</a>`).join('');
  $('#roleSel').innerHTML=ROLES.map(r=>`<option value="${r[0]}" ${r[0]===ROLE?'selected':''}>${LANG==='hi'?r[2]:r[1]}</option>`).join('');
  $('#langBtn').textContent=LANG==='hi'?'EN':'हिं'}
function fabAction(){if(VIEW==='tasks'||VIEW==='task')return canAssign()?fTask:null;if(VIEW==='prod'||VIEW==='plot')return FULL||canW('lot')?()=>fLot():null;
  if(VIEW==='sales')return canW('import')?fUpload:null;if(VIEW==='stock')return canW('stock')?()=>fStock():null;if(VIEW==='pl')return canW('expense')?()=>fExp():null;if(VIEW==='tkc')return FULL||canW('lot')?()=>fFab():null;if(VIEW==='masters')return canW('master')?()=>fArt():null;return null}
function render(){
  VER++;
  if(!ACCREADY){$('#tabs').innerHTML='';$('#roleSel').style.display='none';$('#fab').style.display='none';$('#main').innerHTML='<div class="empty">Loading…</div>';return}
  const A=acc();$('#roleSel').style.display=FULL?'':'none';
  if(A===false){$('#tabs').innerHTML='';$('#fab').style.display='none';
    $('#main').innerHTML=`<div class="card" style="margin-top:30px;text-align:center"><div style="font-size:40px">🔐</div><h2>Waiting for access</h2><p class="mut">${MYNAME?esc(MYNAME)+', y':'Y'}ou are signed in. Ask the owner to give you access in <b>More → Team access</b>. This page opens by itself once they do.</p><p class="mut">प्रवेश के लिए मालिक से कहें। अनुमति मिलते ही यह पेज खुद खुल जाएगा।</p></div>`;return}
  if(A&&A.personId)ME=A.personId;
  if(!canView(VIEW)){VIEW='home';PARAM=null}
  renderChrome();$('#fab').style.display=fabAction()?'':'none';
  const V={home:vHome,sales:vSales,link:vLink,stock:vStock,prod:vProd,plot:vPlot,plan:vPlan,pl:vPL,masters:vMasters,tkc:vTKC,more:vMore,team:vTeam,settings:vSettings,tasks:vTasks,task:vTask}[VIEW]||vHome;
  try{$('#main').innerHTML=V()}catch(e){console.error(e);$('#main').innerHTML=`<div class="card" style="background:var(--bad-soft)">Something went wrong on this screen: ${esc(e.message)}</div>`}}
/* data changes arrive through put()/realtime → bump the version so derived numbers recompute */
$('#langBtn').onclick=()=>{LANG=LANG==='hi'?'en':'hi';try{localStorage.setItem('plush_lang',LANG)}catch(e){}render()};
$('#roleSel').onchange=e=>{ROLE=e.target.value;try{localStorage.setItem('plush_role',ROLE)}catch(e){}go('home')};
$('#fab').onclick=()=>{const f=fabAction();if(f)f()};
readHash();render();
(function boot(n){if(window.claude&&typeof claude.use==='function')initDB();else if(n<20)setTimeout(()=>boot(n+1),100);else{$('#banner').style.display='block';$('#banner').textContent='Preview mode — entries are not being saved.'}})(0);
