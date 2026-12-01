/* Plush (Raj Nirmal) — standalone platform layer
   Gives the app (index.html) the same services it had inside Claude, backed by Supabase:
   login with user ID + password, shared live database, Google Sheet lists, file downloads. */
(function(){
const SB=window.supabase.createClient(window.PLUSH_CONFIG.supabaseUrl,window.PLUSH_CONFIG.supabaseKey,{auth:{persistSession:true,autoRefreshToken:true}});
window.SB=SB;
const DOMAIN='staff.plush.app';
const idToEmail=u=>String(u).trim().toLowerCase()+'@'+DOMAIN;
let PROFILE=null,SESSION=null;let readyRes;const READY=new Promise(r=>readyRes=r);
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

/* ---------------- styles ---------------- */
const css=`#tkcAuth{position:fixed;inset:0;z-index:100;background:linear-gradient(135deg,#123c45 0%,#0f5e5a 55%,#b0624a 100%);display:flex;align-items:center;justify-content:center;padding:16px;font:15px/1.45 Inter,system-ui,sans-serif}
#tkcAuth .bx{background:#fff;border-radius:16px;width:100%;max-width:400px;padding:24px 22px;box-shadow:0 20px 60px rgba(0,0,0,.35)}
#tkcAuth h1{margin:0;font-size:22px;color:#0f5e5a}#tkcAuth .sub{color:#667085;font-size:13px;margin:4px 0 16px}
#tkcAuth label{display:block;font-size:12px;font-weight:600;color:#475467;margin:12px 0 4px}
#tkcAuth input{width:100%;box-sizing:border-box;border:1px solid #d0d5dd;border-radius:10px;padding:12px;font-size:16px}
#tkcAuth button.go{width:100%;margin-top:16px;border:0;border-radius:10px;padding:13px;font-weight:700;font-size:15px;background:#0f5e5a;color:#fff;cursor:pointer}
#tkcAuth .sw{margin-top:14px;text-align:center;font-size:14px;color:#475467}#tkcAuth .sw a{color:#0f5e5a;font-weight:600;cursor:pointer}
#tkcAuth .err{color:#b42318;font-size:13px;margin-top:10px;min-height:18px}
#tkcAcct{position:fixed;inset:0;z-index:90;background:rgba(15,23,42,.45);display:none;align-items:flex-end;justify-content:center}
#tkcAcct.on{display:flex}#tkcAcct .bx{background:#fff;width:100%;max-width:620px;max-height:92vh;overflow:auto;border-radius:16px 16px 0 0;padding:18px}
#tkcAcct h2{margin:0 0 4px;font-size:18px}#tkcAcct .m{color:#667085;font-size:13px}
#tkcAcct .r{display:flex;gap:8px;align-items:center;justify-content:space-between;padding:8px 0;border-bottom:1px solid #e4e7ec}
#tkcAcct button{border:1px solid #e4e7ec;background:#fff;border-radius:8px;padding:8px 12px;font-weight:600;cursor:pointer}
#tkcAcct button.p{background:#0f5e5a;color:#fff;border-color:#0f5e5a}#tkcAcct button.d{color:#b42318}
#tkcAcct input{width:100%;box-sizing:border-box;border:1px solid #d0d5dd;border-radius:10px;padding:10px;font-size:16px;margin:6px 0}`;
const st=document.createElement('style');st.textContent=css;document.head.appendChild(st);

/* ---------------- login / sign-up screen ---------------- */
function authScreen(mode,msg){
  if(!document.body){document.addEventListener('DOMContentLoaded',()=>authScreen(mode,msg),{once:true});return}
  let el=document.getElementById('tkcAuth');if(!el){el=document.createElement('div');el.id='tkcAuth';document.body.appendChild(el)}
  const up=mode==='up';
  el.innerHTML=`<form class="bx" autocomplete="on"><h1>Plush · Raj Nirmal</h1><div class="sub">${up?'Create your login. The owner will approve your access.':'Sign in to the operations app'}</div>
  ${up?'<label>Your full name</label><input name="name" required autocomplete="name">':''}
  <label>User ID</label><input name="uid" required autocapitalize="none" autocomplete="username" placeholder="e.g. ravi.dyeing">
  <label>Password</label><input name="pw" type="password" required minlength="6" autocomplete="${up?'new-password':'current-password'}">
  ${up?'<label>Confirm password</label><input name="pw2" type="password" required minlength="6" autocomplete="new-password">':''}
  <div class="err">${esc(msg||'')}</div>
  <button class="go">${up?'Create account':'Sign in'}</button>
  <div class="sw">${up?'Already have a login? <a data-m="in">Sign in</a>':'New here? <a data-m="up">Create a login</a>'}</div>
  <div class="sw" style="font-size:12px">${up?'':'Forgot password? Ask the owner to reset it.'}</div></form>`;
  el.querySelector('[data-m]').onclick=()=>authScreen(up?'in':'up');
  el.querySelector('form').onsubmit=async e=>{e.preventDefault();const f=e.target;const btn=f.querySelector('.go');const er=f.querySelector('.err');
    const uid=f.uid.value.trim().toLowerCase();
    if(!/^[a-z0-9._-]{3,30}$/.test(uid)){er.textContent='User ID: 3–30 letters, numbers, dot, dash or underscore. No spaces.';return}
    btn.disabled=true;btn.textContent='Please wait…';er.textContent='';
    try{
      if(up){if(f.pw.value!==f.pw2.value)throw new Error('Passwords do not match');
        const {error}=await SB.rpc('app_signup',{p_username:uid,p_password:f.pw.value,p_name:f.name.value.trim()});
        if(error)throw error;
        const r=await SB.auth.signInWithPassword({email:idToEmail(uid),password:f.pw.value});if(r.error)throw r.error;
      }else{const {error}=await SB.auth.signInWithPassword({email:idToEmail(uid),password:f.pw.value});if(error)throw error}
    }catch(err){let m=err.message||String(err);if(/already registered|already exists/i.test(m))m='That user ID is taken. Choose another.';if(/invalid login/i.test(m))m='Wrong user ID or password.';
      er.textContent=m;btn.disabled=false;btn.textContent=up?'Create account':'Sign in'}};
}
async function loadProfile(){const {data}=await SB.from('profiles').select('*').eq('id',SESSION.user.id).maybeSingle();PROFILE=data||{id:SESSION.user.id,username:(SESSION.user.email||'').split('@')[0],name:'',is_owner:false}}
let started=false;
SB.auth.onAuthStateChange(async(ev,session)=>{
  SESSION=session;
  if(!session){if(started){location.reload();return}authScreen('in');return}
  if(started)return;started=true;
  await loadProfile();const rm=()=>{const a=document.getElementById('tkcAuth');if(a)a.remove()};rm();document.addEventListener('DOMContentLoaded',rm,{once:true});
  readyRes();addAcctButton();
});

/* ---------------- database (same calls the app used inside Claude) ---------------- */
const cache={};const subs={};const docSubs={};
function snapOf(col){const m=cache[col]||{};return {docs:Object.keys(m).map(id=>({id,exists:true,data:()=>m[id]})),metadata:{fromCache:false}}}
function emit(col){(subs[col]||[]).forEach(f=>{try{f(snapOf(col))}catch(e){console.error(e)}});
  Object.keys(docSubs).forEach(p=>{const [c,id]=p.split('/');if(c===col)docSubs[p].forEach(f=>f(docSnap(c,id)))})}
function docSnap(col,id){const d=cache[col]&&cache[col][id];return {exists:!!d,id,data:()=>d}}
async function loadCol(col){const out={};let from=0;const N=1000;
  for(;;){const {data,error}=await SB.from('docs').select('id,data').eq('col',col).range(from,from+N-1);if(error)throw error;
    data.forEach(r=>out[r.id]=r.data);if(data.length<N)break;from+=N}
  cache[col]=out;return out}
const loading={};
function ensure(col){if(!loading[col])loading[col]=loadCol(col).then(()=>emit(col)).catch(e=>{loading[col]=null;throw e});return loading[col]}
let channel=null;
function startRealtime(){if(channel)return;
  channel=SB.channel('docs-all').on('postgres_changes',{event:'*',schema:'public',table:'docs'},p=>{
    const row=p.eventType==='DELETE'?p.old:p.new;if(!row||!row.col)return;const col=row.col;if(!cache[col])return;
    if(p.eventType==='DELETE')delete cache[col][row.id];else cache[col][row.id]=row.data;emit(col)})
  .subscribe(s=>{if(s==='SUBSCRIBED'){Object.keys(cache).forEach(c=>{loading[c]=null;ensure(c)})}})}
function mapErr(e){const err=new Error(e.message||'Save failed');if(e.code==='42501'||/row-level security/i.test(e.message||''))err.code='invalid_argument';return err}
const who=()=>PROFILE?((PROFILE.name||PROFILE.username)+' ('+PROFILE.username+')'):'';
function logAct(action,col,id,data){if(col==='members'||col==='activity')return;const label=data&&(data.lotNo?'Lot '+data.lotNo:data.reqNo||data.code||data.invNo||data.dcNo||data.name||data.title||'');
  SB.from('activity').insert({col,doc_id:id,action,label:String(label||'').slice(0,120),username:PROFILE&&PROFILE.username,name:PROFILE&&PROFILE.name}).then(()=>{},()=>{})}
async function setDoc(col,id,obj){const data=JSON.parse(JSON.stringify(obj));
  if(col!=='members'){data._by=who();data._at=new Date().toISOString();if(Array.isArray(data.log))data.log.forEach(e=>{if(e&&!e.u)e.u=PROFILE&&(PROFILE.name||PROFILE.username)});if(Array.isArray(data.history))data.history.forEach(e=>{if(e&&!e.u)e.u=PROFILE&&(PROFILE.name||PROFILE.username)})}
  const existed=!!(cache[col]&&cache[col][id]);
  const {error}=await SB.from('docs').upsert({col,id,data,updated_at:new Date().toISOString()});if(error)throw mapErr(error);
  (cache[col]=cache[col]||{})[id]=data;emit(col);logAct(existed?'edited':'created',col,id,data)}
async function delDoc(col,id){const {error}=await SB.from('docs').delete().eq('col',col).eq('id',id);if(error)throw mapErr(error);const old=cache[col]&&cache[col][id];if(cache[col]){delete cache[col][id];emit(col)}logAct('deleted',col,id,old)}
function docRef(col,id){return {
  set:o=>setDoc(col,id,o),delete:()=>delDoc(col,id),
  get:async()=>{const {data,error}=await SB.from('docs').select('data').eq('col',col).eq('id',id).maybeSingle();if(error)throw error;return {exists:!!data,id,data:()=>data&&data.data}},
  onSnapshot:(cb,err)=>{const p=col+'/'+id;(docSubs[p]=docSubs[p]||[]).push(cb);startRealtime();ensure(col).then(()=>cb(docSnap(col,id))).catch(e=>err&&err(e));return ()=>{docSubs[p]=docSubs[p].filter(f=>f!==cb)}}}}
const DB={
  collection:col=>({doc:id=>docRef(col,id),
    onSnapshot:(cb,err)=>{(subs[col]=subs[col]||[]).push(cb);startRealtime();ensure(col).catch(e=>err&&err(e));if(cache[col])cb(snapOf(col));return ()=>{subs[col]=subs[col].filter(f=>f!==cb)}}}),
  doc:path=>{const i=path.indexOf('/');return docRef(path.slice(0,i),path.slice(i+1))}};

const USER={isOwner:async()=>!!(PROFILE&&PROFILE.is_owner),id:async()=>SESSION&&SESSION.user.id,
  me:async()=>({name:((PROFILE&&PROFILE.name)||'')+(PROFILE&&PROFILE.username?' ('+PROFILE.username+')':'')}),can:async()=>true};

/* ---------------- Google Sheet lists (sheet shared as "anyone with the link can view") ---------------- */
function parseCSV(t){const rows=[];let row=[],f='',q=false;for(let i=0;i<t.length;i++){const c=t[i];
  if(q){if(c==='"'){if(t[i+1]==='"'){f+='"';i++}else q=false}else f+=c}
  else if(c==='"')q=true;else if(c===','){row.push(f);f=''}else if(c==='\n'){row.push(f);rows.push(row);row=[];f=''}else if(c!=='\r')f+=c}
  if(f!==''||row.length){row.push(f);rows.push(row)}return rows}
const MCP={callTool:async(server,tool,input)=>{
  if(tool!=='get_values')throw Object.assign(new Error('Not available'),{code:'tool_error'});
  const m=String(input.range).match(/^'?(.*?)'?!([A-Z]+\d*(?::[A-Z]+\d*)?)$/);const sheet=m?m[1]:'';const rng=m?m[2]:input.range;
  const url=`https://docs.google.com/spreadsheets/d/${encodeURIComponent(input.spreadsheetId)}/gviz/tq?tqx=out:csv&headers=0&sheet=${encodeURIComponent(sheet)}&range=${encodeURIComponent(rng)}`;
  const r=await fetch(url);if(!r.ok)throw Object.assign(new Error('Google Sheet not reachable — share it as "Anyone with the link: Viewer"'),{code:'tool_error'});
  const txt=await r.text();if(/^\s*</.test(txt))throw Object.assign(new Error('Google Sheet is not shared publicly (view only)'),{code:'tool_error'});
  return {payload:{range:input.range,values:parseCSV(txt)}}}};

/* ---------------- downloads ---------------- */
const DL={save:async({filename,data})=>{const b=data instanceof Blob?data:new Blob([data]);const u=URL.createObjectURL(b);const a=document.createElement('a');a.href=u;a.download=filename;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),60000);return {status:'saved'}}};

window.claude={use:async name=>{await READY;return {db:DB,user:USER,mcp:MCP,downloads:DL}[name]||null}};

/* ---------------- account menu: password, staff logins, data import, sign out ---------------- */
function addAcctButton(){if(!document.body){document.addEventListener('DOMContentLoaded',addAcctButton,{once:true});return}const h=document.querySelector('header');if(!h||document.getElementById('acctBtn'))return;
  const b=document.createElement('button');b.id='acctBtn';b.textContent='👤';b.title='My account';b.onclick=openAcct;h.appendChild(b);
  const box=document.createElement('div');box.id='tkcAcct';box.innerHTML='<div class="bx"></div>';box.onclick=e=>{if(e.target.id==='tkcAcct')box.classList.remove('on')};document.body.appendChild(box)}
async function openAcct(){const box=document.getElementById('tkcAcct');const bx=box.querySelector('.bx');box.classList.add('on');
  const own=PROFILE&&PROFILE.is_owner;
  bx.innerHTML=`<h2>${esc(PROFILE.name||PROFILE.username)}</h2><div class="m">User ID: <b>${esc(PROFILE.username)}</b>${own?' · Owner':''}</div>
  <h3 style="margin:16px 0 4px;font-size:15px">Change my password</h3><input id="npw" type="password" placeholder="New password (min 6)" autocomplete="new-password"><button class="p" id="npwB">Update password</button>
  ${own?`<h3 style="margin:18px 0 4px;font-size:15px">Staff logins</h3><div class="m">Everyone who created a login. Give them access in More → Team access. Reset a password here if someone forgets it.</div><div id="ulist" class="m">Loading…</div>
  <h3 style="margin:18px 0 4px;font-size:15px">Who did what (latest 200)</h3><input id="actQ" placeholder="Filter by name, lot, party…"><div id="alist" class="m" style="max-height:320px;overflow:auto">Loading…</div>
  <h3 style="margin:18px 0 4px;font-size:15px">Import data from the old app</h3><div class="m">Pick a <b>data export .json</b> file. Existing records with the same id are overwritten. Old Claude logins and access are not copied — give staff access again in Team access.</div><input id="impF" type="file" accept=".json,application/json"><div id="impS" class="m"></div>`:''}
  <div style="display:flex;gap:8px;margin-top:18px"><button class="d" id="soB">Sign out</button><button id="clB">Close</button></div>`;
  bx.querySelector('#clB').onclick=()=>box.classList.remove('on');
  bx.querySelector('#soB').onclick=async()=>{await SB.auth.signOut();location.reload()};
  bx.querySelector('#npwB').onclick=async()=>{const v=bx.querySelector('#npw').value;if(v.length<6){alertBox('Password must be at least 6 characters');return}
    const {error}=await SB.auth.updateUser({password:v});alertBox(error?error.message:'Password updated');bx.querySelector('#npw').value=''};
  if(own){const {data,error}=await SB.rpc('owner_list_users');const ul=bx.querySelector('#ulist');
    const nm=u=>(u.name||'').trim().toLowerCase();const cnt={};(data||[]).forEach(u=>{if(nm(u))cnt[nm(u)]=(cnt[nm(u)]||0)+1});
    const accOf=id=>{try{return (typeof S!=='undefined'&&S.access&&S.access[id])||null}catch(e){return null}};
    ul.innerHTML=error?esc(error.message):(data||[]).map(u=>{const ac=accOf(u.id);const dup=cnt[nm(u)]>1;
      return `<div class="r" style="align-items:flex-start;gap:6px"><span><b>${esc(u.name||'—')}</b> · ${esc(u.username)}${u.is_owner?' · owner':''}${dup?' <b style="color:#b42318">· duplicate name</b>':''}
        <br><span style="font-size:11px;color:#667085">created ${new Date(u.created_at).toLocaleDateString('en-IN',{day:'2-digit',month:'short',year:'2-digit'})} · ${u.is_owner?'full access':ac?'has access ('+esc(ac.role||'custom')+')':'no access yet'}</span></span>
        ${u.is_owner?'':`<span style="display:flex;gap:4px;flex-wrap:wrap;justify-content:flex-end"><button data-u="${esc(u.id)}" data-n="${esc(u.username)}">Reset password</button><button data-del="${esc(u.id)}" data-n="${esc(u.username)}" style="color:#b42318">Delete</button></span>`}</div>`}).join('')||'No one yet';
    ul.querySelectorAll('[data-del]').forEach(b=>b.onclick=async()=>{
      if(b.dataset.arm!=='1'){b.dataset.arm='1';b.textContent='Tap again to delete '+b.dataset.n;b.style.fontWeight='700';return}
      b.disabled=true;const {error}=await SB.rpc('owner_delete_user',{uid:b.dataset.del});
      if(error){b.disabled=false;alertBox(error.message.includes('owner_delete_user')?'Delete is not switched on in the database yet.':error.message);return}
      b.closest('.r').remove();alertBox('Login '+b.dataset.n+' deleted. They can no longer sign in; their past entries keep their name.')});
    ul.querySelectorAll('[data-u]').forEach(b=>b.onclick=async()=>{const pw=Math.random().toString(36).slice(2,8)+Math.floor(10+Math.random()*89);
      const {error}=await SB.rpc('owner_set_password',{uid:b.dataset.u,new_password:pw});alertBox(error?error.message:`New password for ${b.dataset.n}: ${pw}\nTell them to change it from 👤 after signing in.`)});
    const COLN={plots:'Lot',sales:'Sales rows',uploads:'Upload',stockmv:'Stock entry',articles:'Article',listings:'Listing',expenses:'Expense',fabreq:'Fabric request',tasks:'Task',access:'Access',people:'Person',depts:'Department',config:'Settings',templates:'Template'};
    const ac=await SB.from('activity').select('*').order('at',{ascending:false}).limit(200);const al=bx.querySelector('#alist');
    const drawA=q=>{q=(q||'').toLowerCase();al.innerHTML=ac.error?esc(ac.error.message):(ac.data||[]).filter(a=>!q||JSON.stringify(a).toLowerCase().includes(q)).map(a=>`<div class="r"><span><b>${esc(a.name||a.username)}</b> ${esc(a.action)} ${esc(COLN[a.col]||a.col)} <i>${esc(a.label||'')}</i></span><span>${new Date(a.at).toLocaleString('en-IN',{day:'2-digit',month:'short',hour:'2-digit',minute:'2-digit'})}</span></div>`).join('')||'Nothing yet'};
    drawA('');bx.querySelector('#actQ').oninput=e=>drawA(e.target.value);
    bx.querySelector('#impF').onchange=e=>importFile(e.target.files[0],bx.querySelector('#impS'))}}
function alertBox(m){const t=document.getElementById('toast');if(t){t.textContent=m;t.style.display='block';t.style.whiteSpace='pre-line';clearTimeout(alertBox._t);alertBox._t=setTimeout(()=>t.style.display='none',8000)}else console.log(m)}
async function importFile(file,out){if(!file)return;out.textContent='Reading…';
  try{const j=JSON.parse(await file.text());const rows=[];
    if(j.config)rows.push({col:'config',id:'main',data:j.config});
    Object.entries(j.cols||{}).filter(([col])=>col!=='access'&&col!=='members').forEach(([col,m])=>Object.entries(m||{}).forEach(([id,d])=>{const x=Object.assign({},d);delete x.id;rows.push({col,id,data:x})}));
    for(let i=0;i<rows.length;i+=300){const {error}=await SB.from('docs').upsert(rows.slice(i,i+300).map(r=>Object.assign(r,{updated_at:new Date().toISOString()})));if(error)throw error;out.textContent=`Imported ${Math.min(i+300,rows.length)} of ${rows.length}…`}
    out.textContent=`Done: ${rows.length} records imported. Reloading…`;setTimeout(()=>location.reload(),1500)}
  catch(e){out.textContent='Import failed: '+(e.message||e)}}
})();
