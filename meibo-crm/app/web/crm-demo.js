// MeiboCrm demo: no login. The role and the language are chosen on the top bar.
// A block (blood pressure; breakfast, lunch, snack, dinner) is filled in its own time.
// When it is complete, the page asks "save?". After saving the block is sealed (shown as text).
// Changing a sealed block needs a confirmation and follows the editing rules of the role.

const ROLES = {
  worker:    { settings:false, roles:false, log:false },
  moderator: { settings:false, roles:false, log:false },
  admin:     { settings:false, roles:false, log:false },
  super:     { settings:true,  roles:true,  log:true  }
};
const WEEK = 7 * 24 * 3600;
const MEALS = ['朝','昼','夕'];
const MEDS  = ['朝','昼','夕','翌朝','貼り薬','寝る前'];
const ACT   = [1,2,3,4,5,6,7];
// colour of each medicine once it is ticked; TODO: take these colours from the medicine settings of meibo
const MED_COLOR = { '朝':'#fde68a', '昼':'#fdba74', '夕':'#93c5fd', '翌朝':'#bbf7d0', '貼り薬':'#ddd6fe', '寝る前':'#c7d2fe' };
const DIGIT_FIELDS = ['bath', 'bill.電気器具'];
const DIGIT_LEN = { 'bath': 1, 'bill.電気器具': 6 };   // bath: one digit; electricity: up to six digits
// medicine times: the reminder starts at the deadline if the medicine is not taken
const MED_SLOTS = [ { med:'朝', time:'10:00', name:'утреннее' }, { med:'昼', time:'13:00', name:'дневное' }, { med:'夕', time:'18:00', name:'вечернее' } ];
const ESC = {};      // person|med -> escalation state
const NOTIFS = [];   // delivered notifications: { to, text, t, key, snooze }
const BP_TIME = '12:00';
function notify(to, text, key, snooze){ NOTIFS.push({ to, text, t: simNow(), key, snooze: !!snooze }); toast(text); }
function toast(text){ const el = document.getElementById('toast'); if (!el) return; el.textContent = text; el.hidden = false; clearTimeout(toast.t); toast.t = setTimeout(() => el.hidden = true, 6000); }
const BP    = ['bpU','bpL','pul','kt'];
// the clock of the demo: can be started at any time and run faster, to see the reminders at once
const SIM = { t0: Date.now(), r0: Date.now(), speed: 1 };
const simNow = () => SIM.t0 + (Date.now() - SIM.r0) * SIM.speed;
const now = () => Math.floor(simNow()/1000);
function setClock(hhmm){ const [h,m] = hhmm.split(':').map(Number); const d = new Date(); d.setHours(h, m, 0, 0); SIM.t0 = d.getTime(); SIM.r0 = Date.now(); }
function setSpeed(s){ SIM.t0 = simNow(); SIM.r0 = Date.now(); SIM.speed = s; }
const dayAt = (hhmm) => { const [h,m] = hhmm.split(':').map(Number); const d = new Date(simNow()); d.setHours(h, m, 0, 0); return d.getTime(); };
const MIN = 60000;
// ----- design settings -----
const THEMES = {
  light: { bg:'#f3f5f4', card:'#ffffff', ink:'#1b1f24', mut:'#7a838d', line:'#e9edf1', soft:'#e6f7ef', field:'#ffffff' },
  dark:  { bg:'#12171c', card:'#1d252c', ink:'#eef2f5', mut:'#9aa6b2', line:'#2c3742', soft:'#20352b', field:'#263039' }
};
const ACCENTS = [
  { c:'#21b573', d:'#189a60' }, { c:'#2f7de1', d:'#1f63c0' }, { c:'#f08a24', d:'#cf7114' },
  { c:'#8b5cf6', d:'#6d3fe0' }, { c:'#e95d8e', d:'#c94474' }
];
// warm background colours for the Admin (СуперАдмин)
const WARM = ['#ff8c42','#ff6f61','#f4a261','#e9c46a','#ffb38a','#c8553d'];
// the text colour that is readable on a colour: dark on light colours, white on dark ones
function lum(hex){ const n=parseInt(hex.slice(1),16); const c=[(n>>16)&255,(n>>8)&255,n&255].map(v => { v/=255; return v<=0.03928 ? v/12.92 : Math.pow((v+0.055)/1.055,2.4); }); return 0.2126*c[0]+0.7152*c[1]+0.0722*c[2]; }
function onColor(hex){ const L=lum(hex); const white=1.05/(L+0.05), ink=(L+0.05)/(lum('#1b1f24')+0.05); return white >= ink ? '#ffffff' : '#1b1f24'; }
function lighten(hex){ const n=parseInt(hex.slice(1),16); const f=c=>Math.round(c+(255-c)*0.45); return '#'+[(n>>16)&255,(n>>8)&255,n&255].map(f).map(c=>c.toString(16).padStart(2,'0')).join(''); }
// every user has his own design; the Admin (super) also has a background picture and a header colour
const PREFS = { worker:{theme:'light',accent:0}, moderator:{theme:'light',accent:0}, admin:{theme:'light',accent:0}, super:{theme:'light',accent:0,warm:null,bg:null} };
const myPrefs = () => PREFS[role];
function applyPrefs(){
  const p = myPrefs(), th = THEMES[p.theme], ac = ACCENTS[p.accent], root = document.documentElement.style;
  root.setProperty('--card', th.card); root.setProperty('--ink', th.ink); root.setProperty('--mut', th.mut);
  root.setProperty('--line', th.line); root.setProperty('--green-soft', th.soft); root.setProperty('--field', th.field);
  // the main colour is the header for everybody and the colour of the buttons
  root.setProperty('--green', ac.c); root.setProperty('--green-dark', ac.d);
  root.setProperty('--head', ac.c); root.setProperty('--on-head', onColor(ac.c)); root.setProperty('--on-acc', onColor(ac.c));
  // text in the accent colour (e.g. the selected items): darker on light themes, lighter on dark ones
  root.setProperty('--acc-text', p.theme === 'dark' ? lighten(ac.c) : ac.d);
  // the Admin's page: a warm background colour, or a picture
  const warm = (role === 'super' && p.warm) ? p.warm : null;
  root.setProperty('--bg', warm || th.bg);
  document.body.style.backgroundColor = warm || th.bg;
  document.body.style.backgroundImage = (role === 'super' && p.bg) ? `url("${p.bg}")` : 'none';
  document.body.style.backgroundSize = 'cover';
  document.body.style.backgroundAttachment = 'fixed';
}
function designHTML(){
  const p = myPrefs(), t = T();
  let h = `<div class="adm"><b>${t.design}</b>`;
  h += `<div class="row"><label>${t.theme}: <select id="themeSel"><option value="light" ${p.theme==='light'?'selected':''}>${t.light}</option><option value="dark" ${p.theme==='dark'?'selected':''}>${t.dark}</option></select></label></div>`;
  h += `<div class="row"><span class="hint">${t.accent}</span>${ACCENTS.map((a,i)=>`<button type="button" class="sw ${p.accent===i?'on':''}" data-accent="${i}" style="background:${a.c}" title="${t.accentNames[i]}"></button>`).join('')}</div>`;
  if (role === 'super') {
    h += `<div class="row"><span class="hint">${t.warmBg}</span>${WARM.map((c,i)=>`<button type="button" class="sw ${p.warm===c?'on':''}" data-warm="${c}" style="background:${c}" title="${t.warmNames[i]}"></button>`).join('')}</div>`;
    h += `<div class="row"><span class="hint">${t.bgImage}</span><input type="file" id="bgFile" accept="image/*"> ${p.bg?`<button type="button" id="bgClear">${t.bgRemove}</button>`:''}</div>`;
  }
  return h + '</div>';
}
function bindDesign(){
  const p = myPrefs();
  const ts = document.getElementById('themeSel'); if (ts) ts.onchange = () => { p.theme = ts.value; drawAll(); };
  document.querySelectorAll('[data-accent]').forEach(b => b.onclick = () => { p.accent = +b.dataset.accent; drawAll(); });
  document.querySelectorAll('[data-warm]').forEach(b => b.onclick = () => { p.warm = b.dataset.warm; drawAll(); });
  const bf = document.getElementById('bgFile');
  if (bf) bf.onchange = () => {
    const f = bf.files[0]; if (!f) return;
    if (f.size > 2 * 1024 * 1024) { alert(T().bgBig); return; }
    const rd = new FileReader(); rd.onload = () => { p.bg = rd.result; drawAll(); }; rd.readAsDataURL(f);
  };
  const bc = document.getElementById('bgClear'); if (bc) bc.onclick = () => { p.bg = null; drawAll(); };
}

const today = new Date();
const DATE = today.getFullYear()+'年'+(today.getMonth()+1)+'月'+today.getDate()+'日';
const PEOPLE = [
  { key:'p1', name:'田口　菊江', kind:'day', allow:{ meds:['朝','夕','寝る前'], rinyaku:false, meals:{朝:true,昼:true,夕:true} } },
  { key:'p2', name:'佐藤　秀徳', kind:'night', allow:{ meds:['朝','昼','夕'], rinyaku:true,  meals:{朝:true,昼:true,夕:true} } },
  { key:'p3', name:'豊田　栄子', kind:'day', allow:{ meds:['朝','夕'], rinyaku:false, meals:{朝:false,昼:true,夕:true} } },
  { key:'p4', name:'横山　薫明', kind:'night', allow:{ meds:['朝','貼り薬','寝る前'], rinyaku:false, meals:{朝:true,昼:true,夕:false} } },
  { key:'p5', name:'三好　益枝', kind:'day', allow:{ meds:['朝','昼','夕'], rinyaku:false, meals:{朝:true,昼:true,夕:true} } },
  { key:'p6', name:'平井　英治', kind:'night', allow:{ meds:['朝'], rinyaku:false, meals:{朝:true,昼:true,夕:true} } },
  { key:'p7', name:'大和　乙平', kind:'visit',   allow:{ meds:[], rinyaku:false, meals:{朝:false,昼:false,夕:false} } },
  { key:'p8', name:'池田　美智子', kind:'day', allow:{ meds:['朝','昼','夕','翌朝'], rinyaku:true, meals:{朝:true,昼:true,夕:true} } }
];

// ----- data -----
const ENT = {};    // person -> field -> { value, by, at }
const LOG = [];    // every change: who, what, from, to, when
const SAVED = {};  // person -> block -> true once the block is saved (sealed)
const get = (k,f) => (ENT[k] && ENT[k][f]) || null;
const sameDay = (a,b) => new Date(a*1000).toDateString() === new Date(b*1000).toDateString();
const set = (k,f,v,by) => {
  const old = get(k,f);
  LOG.push({ k, f, o: old ? old.value : '', n: v, by, at: now() });
  (ENT[k] = ENT[k] || {})[f] = { value:v, by, at:now() };
};
const isSaved = (k,b) => !!(SAVED[k] && SAVED[k][b]);
const setSaved = (k,b,v) => { (SAVED[k] = SAVED[k] || {})[b] = v; };

// ----- state of the page -----
let role = 'worker', cur = 'p1', lang = DEVICE_LANG;
let editMode = {}, confirmFor = null, dismissed = {}, changed = {}, askOpen = false;
let pendingEvents = [];   // { at, to, text, key, decide, final }
const T = () => I18N[lang];

// ----- rules -----
// filling an empty field: any role that works with the sheet
function can(field, k){ const e = get(k, field); if (!e || e.value === '') return true; return canChange(e); }
// changing a filled value:
//  worker    — only what he filled himself, within 5 minutes
//  moderator — entries of the same day
//  admin     — entries of the last week
//  Admin     — anything, any time
function canChange(e){
  if (role === 'super') return true;
  if (role === 'admin') return (now() - e.at) <= WEEK;
  if (role === 'moderator') return sameDay(e.at, now());
  return e.by === 'worker' && (now() - e.at) <= 300;
}
// putting back the previous value: admin within the week, Admin any time
function canRevert(e){ return role === 'super' || (role === 'admin' && e && (now() - e.at) <= WEEK); }
function revertField(k, f){
  const last = LOG.filter(x => x.k===k && x.f===f).pop();
  if (!last) return;
  LOG.push({ k, f, o: get(k,f) ? get(k,f).value : '', n: last.o, by: role, at: now(), revert: true });
  (ENT[k] = ENT[k] || {})[f] = { value: last.o, by: role, at: now() };
  drawAll();
}
function blockOf(f){ if (f==='snack') return 'snack'; if (f.indexOf('meal.')===0) return 'm'+f.split('.')[1]; return 'bp'; }
function saveField(k, f, v){
  if (!can(f, k)) { alert(T().alertLocked); return false; }
  set(k, f, v, role); delete dismissed[k+'|'+blockOf(f)];
  if (editMode[blockOf(f)]) changed[k+'|'+blockOf(f)] = true;
  return true;
}
function checkNum(v){ if (v === '') return ''; if (!/^\d{1,2}$/.test(v) || +v > 10) return null; return String(+v); }
function fmtTemp(v){ const d=String(v||'').replace(/[^0-9]/g,'').slice(0,3); return d.length>=3 ? d.slice(0,2)+','+d.slice(2) : d; }
function esc(s){ return String(s).replace(/&/g,'&amp;').replace(/"/g,'&quot;').replace(/</g,'&lt;'); }
function who(f, k){ const e = get(k,f); if (!e) return ''; const rv = canRevert(e) ? ` <button type="button" class="rv" data-revert="${f}" data-rk="${k}">${T().revert}</button>` : ''; return `<span class="hint">${T().by[e.by]} · ${new Date(e.at*1000).toLocaleTimeString(lang==='ru'?'ru-RU':'ja-JP')}</span>${rv}`; }

// ----- controls -----
function textCtl(p, f, ph, cls){
  const e = get(p.key,f), lock = !can(f,p.key);
  return `<input type="text" class="${cls||''} ${lock?'lock':''}" data-f="${f}" value="${e?esc(e.value):''}" placeholder="${esc(ph||'')}" ${lock?'disabled':''}>`;
}
function numCtl(p, f, bp){
  const e = get(p.key,f), lock = !can(f,p.key);
  const cls = bp ? (f==='kt' ? 'n4' : 'n3') : 'n2';
  const max = bp ? 3 : 2;
  return `<input type="text" class="${cls} ${lock?'lock':''}" maxlength="${max}" inputmode="numeric" pattern="[0-9,]*" data-f="${f}" data-num="${bp?1:1}" data-bp="${bp?1:0}" value="${e?esc(e.value):''}" ${lock?'disabled':''}>`;
}
function digitCtl(p, f, label){
  const e = get(p.key,f), v = e ? e.value : '', lock = !can(f,p.key);
  return `<button type="button" class="chk ${v!==''?'on':''} ${lock?'off':''}" data-digit="${f}" data-label="${esc(label)}" ${lock?'disabled':''}>${esc(label)}${v!==''?' · '+esc(v):''}</button>`;
}
function medCtl(p, m){
  const e = get(p.key,'med.'+m), on = !!(e && e.value==='1'), lock = !can('med.'+m,p.key);
  const st = on ? `style="background:${MED_COLOR[m]}"` : '';
  return `<label class="chk med-on ${on?'on':''} ${lock?'off':''}" ${st}><input type="checkbox" data-f="med.${m}" data-chk="1" ${on?'checked':''} ${lock?'disabled':''}>${m}</label>`;
}
function chkCtl(p, f, label){
  const e = get(p.key,f), on = !!(e && e.value==='1'), lock = !can(f,p.key);
  return `<label class="chk ${on?'on':''} ${lock?'off':''}"><input type="checkbox" data-f="${f}" data-chk="1" ${on?'checked':''} ${lock?'disabled':''}>${label}</label>`;
}
function row(p, f, label, ctl){
  return `<div class="k">${label}</div><div class="v">${ctl}${who(f,p.key)}${(!can(f,p.key)&&get(p.key,f))?' '+T().locked:''}</div>`;
}

// the chain: workers at the deadline, after 15 and after 35 minutes; the moderator at 35 minutes
// (may postpone by 30 minutes: the workers are reminded again); if nobody takes it, Admin and Admin at 50 minutes
function startChain(k, slot, t0){
  const name = PEOPLE.find(x => x.key===k).name, text = `Не принято: ${slot.name} лекарство (${slot.med}) — ${name}`;
  ESC[k+'|'+slot.med] = { done:false, snoozed:false };
  pendingEvents.push(
    { at:t0,        to:'worker',    text, key:k+'|'+slot.med },
    { at:t0+15*MIN, to:'worker',    text, key:k+'|'+slot.med },
    { at:t0+35*MIN, to:'worker',    text, key:k+'|'+slot.med },
    { at:t0+35*MIN, to:'moderator', text, key:k+'|'+slot.med, decide:true },
    { at:t0+50*MIN, to:'admin',     text:'Не принято, модератор не ответил: '+text, key:k+'|'+slot.med, final:true },
    { at:t0+50*MIN, to:'super',     text:'Не принято, модератор не ответил: '+text, key:k+'|'+slot.med, final:true });
}
// the moderator postpones by 30 minutes: the workers are reminded again, then the moderator decides again
function snoozeChain(key){
  const st = ESC[key]; if (!st || st.done) return;
  const t = simNow(), text = 'Отложено модератором на 30 минут: ' + key;
  pendingEvents = pendingEvents.filter(e => !(e.key===key && (e.decide || e.final)));
  st.snoozed = true;
  pendingEvents.push({ at:t+30*MIN, to:'worker', text, key }, { at:t+45*MIN, to:'worker', text, key },
    { at:t+65*MIN, to:'moderator', text, key, decide:true },
    { at:t+80*MIN, to:'admin', text:'Не принято после отсрочки: '+key, key, final:true },
    { at:t+80*MIN, to:'super', text:'Не принято после отсрочки: '+key, key, final:true });
}
// the scheduler: starts chains for missed medicines, sends due notifications, stops when the medicine is taken
function tick(){
  const t = simNow();
  PEOPLE.forEach(p => {
    MED_SLOTS.forEach(slot => {
      const key = p.key+'|'+slot.med, st = ESC[key];
      if (!p.allow.meds.includes(slot.med)) return;
      const taken = get(p.key,'med.'+slot.med);
      if (taken && taken.value === '1') { if (st) { st.done = true; pendingEvents = pendingEvents.filter(e => e.key !== key); } return; }
      if (!st && t >= dayAt(slot.time)) startChain(p.key, slot, dayAt(slot.time));
    });
    // blood pressure must be written by 12:00, unless the person is absent
    const bpKey = p.key+'|bp', absent = get(p.key,'bpAbsent') && get(p.key,'bpAbsent').value==='1';
    if (!ESC[bpKey] && t >= dayAt(BP_TIME) && !absent && !bpComplete(p.key)) {
      ESC[bpKey] = { done:false }; const text = 'Не заполнено АД / пульс / t° до 12:00 — ' + p.name;
      pendingEvents.push({ at:t, to:'worker', text, key:bpKey }, { at:t+15*MIN, to:'moderator', text, key:bpKey });
    }
  });
  const due = pendingEvents.filter(e => e.at <= t);
  pendingEvents = pendingEvents.filter(e => e.at > t);
  due.forEach(e => notify(e.to, e.text, e.key, e.decide));
  if (due.length) drawAll();
}
setInterval(tick, 1000);
// what each role sees in the notifications
function visibleTo(to){
  if (role === 'super') return true;
  if (role === 'admin') return to === 'admin';
  if (role === 'moderator') return to === 'worker' || to === 'moderator';
  return to === 'worker';
}
// ----- blocks: each is saved on its own -----
function bpComplete(k){ return BP.every(f => get(k,f) && get(k,f).value !== ''); }
function bpText(k){ const g = f => (get(k,f) ? get(k,f).value : ''); return `${g('bpU')}${g('bpL')?'/'+g('bpL'):''}${g('pul')?'  P '+g('pul'):''}${g('kt')?'  '+g('kt')+'°':''}`; }
function mealComplete(k,m){ const x=get(k,'meal.'+m+'.x'); if (x && x.value==='1') return true; const a=get(k,'meal.'+m+'.a'), b=get(k,'meal.'+m+'.b'); return !!(a&&a.value!==''&&b&&b.value!==''); }
function mealText(k,m){ const x=get(k,'meal.'+m+'.x'); if (x&&x.value==='1') return 'X'; const a=get(k,'meal.'+m+'.a'), b=get(k,'meal.'+m+'.b'); return (a?a.value:'')+'/'+(b?b.value:''); }
function snackComplete(k){ const s=get(k,'snack'); return !!(s && s.value !== ''); }
function snackCtl(p){ const s=get(p.key,'snack'), v=s?s.value:'', lock=!can('snack',p.key); return `<button type="button" class="tick ${lock?'lock':''}" data-tick="1" ${lock?'disabled':''}>${v==='1'?'✔':v==='0'?'✖':'□'}</button>`; }
function nextTick(v){ return v===''?'1':v==='1'?'0':''; }

// one block: inputs while it is open; text once it is saved
function block(p, id, label, inputs, complete, text, canEdit){
  const k = p.key, t = T(), saved = isSaved(k,id);
  if (saved && !editMode[id]) {
    let act;
    if (confirmFor === id) act = `<span class="confirm">${t.confirmEdit} <button data-yes="${id}">${t.yes}</button> <button data-no="1">${t.no}</button></span>`;
    else if (canEdit) act = `<button data-edit="${id}">${t.edit}</button>`;
    else act = `<span class="hint">${t.sealed}</span>`;
    return `<div class="k">${label}</div><div class="v wide"><div class="sealed">${esc(text)}</div><div class="hint">${act}</div></div>`;
  }
  return `<div class="k big-lbl">${label}</div><div class="v">${inputs}</div>`;
}
const blockCanEdit = (k, fields) => fields.some(f => get(k,f) && canChange(get(k,f)));

// ----- the panel -----
function drawList(){
  document.getElementById('dayline').textContent = T().dayLine(DATE, PEOPLE.length);
  document.getElementById('list').innerHTML = PEOPLE.map(p =>
    `<div class="person ${p.key===cur?'on':''}" data-k="${p.key}"><div class="n">${p.name}</div>`+
    `<div class="s">${T().kind[p.kind]} · ${T().allowedIn}: ${p.allow.meds.length ? p.allow.meds.length : T().medsNone}</div></div>`).join('');
  document.querySelectorAll('.person').forEach(el => el.onclick = () => { cur = el.dataset.k; setDrawer(false); drawAll(); });
}
let view = 'sheet';   // 'sheet' or 'settings' (the gear button in the header)
function drawSettings(){
  const t = T();
  document.getElementById('panel').innerHTML = `<div class="set-head"><h3>${t.settingsView}</h3><button type="button" id="backBtn">${t.backSheet}</button></div>` + designHTML();
  document.getElementById('backBtn').onclick = () => { view = 'sheet'; drawAll(); };
  bindDesign();
  document.getElementById('roleInfo').textContent = '';
}
function drawPanel(){
  if (view === 'settings') { drawSettings(); return; }
  const p = PEOPLE.find(x => x.key===cur), A = p.allow, t = T(), k = p.key;
  const meds = MEDS.filter(m => A.meds.includes(m));
  const mealsOn = MEALS.filter(m => A.meals[m]);
  let h = `<h3 style="margin:0 0 4px">${p.name}</h3><div class="hint">${T().kind[p.kind]} · ${t.allowedIn}: ${meds.length?meds.join(', '):t.medsNone}${A.rinyaku?' · '+t.rinyakuOn:''}</div>`;
  h += '<div class="grid" style="margin-top:8px">';


  // Показатели (АД / пульс / t°)
  h += `<div class="sec">${t.secShow}</div>`;
  const bpInputs = `${numCtl(p,'bpU',true)} / ${numCtl(p,'bpL',true)} P ${numCtl(p,'pul',true)} t° ${numCtl(p,'kt',true)}`;
  const absent = get(k,'bpAbsent') && get(k,'bpAbsent').value==='1';
  h += `<div class="k">${t.bpAbsent}</div><div class="v"><label class="chk ${absent?'on':''}"><input type="checkbox" data-f="bpAbsent" data-chk="1" ${absent?'checked':''}>${t.bpAbsentLbl}</label></div>`;
  h += block(p, 'bp', t.bpLabel, bpInputs, bpComplete(k), bpText(k), blockCanEdit(k, BP));

  // Питание: отдельная колонка на каждый приём
  h += `<div class="sec">${t.secMeal}</div>`;
  const blocks = [];
  if (A.meals['朝']) blocks.push(['m朝', t.breakfast, `${numCtl(p,'meal.朝.a')}/${numCtl(p,'meal.朝.b')} ${chkCtl(p,'meal.朝.x',t.mealX)}`, mealComplete(k,'朝'), mealText(k,'朝'), blockCanEdit(k,['meal.朝.a','meal.朝.b','meal.朝.x'])]);
  if (A.meals['昼']) blocks.push(['m昼', t.lunch, `${numCtl(p,'meal.昼.a')}/${numCtl(p,'meal.昼.b')} ${chkCtl(p,'meal.昼.x',t.mealX)}`, mealComplete(k,'昼'), mealText(k,'昼'), blockCanEdit(k,['meal.昼.a','meal.昼.b','meal.昼.x'])]);
  blocks.push(['snack', t.snack, snackCtl(p), snackComplete(k), (get(k,'snack')&&get(k,'snack').value==='1')?'✔':(get(k,'snack')&&get(k,'snack').value==='0')?'✖':'', blockCanEdit(k,['snack'])]);
  if (A.meals['夕']) blocks.push(['m夕', t.dinner, `${numCtl(p,'meal.夕.a')}/${numCtl(p,'meal.夕.b')} ${chkCtl(p,'meal.夕.x',t.mealX)}`, mealComplete(k,'夕'), mealText(k,'夕'), blockCanEdit(k,['meal.夕.a','meal.夕.b','meal.夕.x'])]);
  blocks.forEach(b => { h += block(p, b[0], b[1], b[2], b[3], b[4], b[5]); });


  // Лекарства
  h += `<div class="sec">${t.secMed}</div>`;
  h += `<div class="k">${t.medTaken}</div><div class="v">${meds.length ? meds.map(m => medCtl(p,m)).join('') : `<span class="hint">${t.mealNone}</span>`}</div>`;
  h += row(p,'rinyaku', t.rinyaku, A.rinyaku ? textCtl(p,'rinyaku',t.rinyakuPh) : `<span class="hint">${t.notAllowed}</span>`);

  // Уход и активность
  h += `<div class="sec">${t.secCare}</div>`;
  h += `<div class="k">${t.oral}</div><div class="v">${MEALS.map(m => chkCtl(p,'oral.'+m,m)).join('')}</div>`;
  h += `<div class="k">${t.seiyo}</div><div class="v">${chkCtl(p,'seiyo.髭剃り',t.shave)}${chkCtl(p,'seiyo.爪切り',t.nail)}${digitCtl(p,'bath',t.bath)}</div>`;
  h += `<div class="sec">${t.secAct}</div>`;
  h += `<div class="k">${t.act}</div><div class="v act-row">${ACT.map(i => `<label class="chk act ${get(k,'act.'+i)&&get(k,'act.'+i).value==='1'?'on':''}"><input type="checkbox" data-f="act.${i}" data-chk="1" ${get(k,'act.'+i)&&get(k,'act.'+i).value==='1'?'checked':''} ${!can('act.'+i,k)?'disabled':''}><span>${i}</span><span class="act-lbl">${t.actShort[i-1]}</span></label>`).join('')}</div>`;

  // Счета
  h += `<div class="sec">${t.secBill}</div>`;
  h += `<div class="k">${t.bill}</div><div class="v">${digitCtl(p,'bill.電気器具',t.electric)}${chkCtl(p,'bill.洗濯',t.laundry)}${textCtl(p,'wash',t.washPh)}</div>`;

  // Основное (транспорт) и Стул идут после Счетов
  h += `<div class="sec">${t.secBowel}</div>`;
  h += row(p,'lastBm', t.lastBm, textCtl(p,'lastBm',t.lastBmPh));
  h += row(p,'bmDays', t.bmDays, textCtl(p,'bmDays',t.bmDaysLabel));
  h += `<div class="sec">${t.secComments}</div><div class="v wide"><textarea class="day-note" data-f="dayNote" placeholder="${esc(t.dayNotePh)}" ${!can('dayNote',k)?'disabled':''}>${get(k,'dayNote')?esc(get(k,'dayNote').value):''}</textarea></div>`;
  h += '</div>';

  const r = ROLES[role];
  if (r.settings) h += `<div class="adm"><b>${t.settingsTitle}</b><div class="hint">${t.settingsHint}</div>`+
      t.settingsItems.map(l=>`<div class="row"><label class="chk on"><input type="checkbox" checked>${l}</label></div>`).join('')+'</div>';
  const mine = NOTIFS.filter(n => visibleTo(n.to)).slice().reverse().slice(0,12);
  h += `<div class="adm"><b>${t.notifTitle}</b>` + (mine.length ? mine.map(n => `<div class="hint">${new Date(n.t).toLocaleTimeString(lang==='ru'?'ru-RU':'ja-JP')} · ${esc(n.text)}${(role==='moderator' && n.snooze && ESC[n.key] && !ESC[n.key].done) ? ` <button type="button" data-snooze="${esc(n.key)}">${t.snooze30}</button>` : ''}</div>`).join('') : `<div class="hint">${t.notifNone}</div>`) + '</div>';
  if (r.log) { h += `<div class="adm"><b>${t.logTitle}</b>`; const items = LOG.slice().reverse().slice(0,50); h += items.length ? items.map(x => `<div class="hint">${t.logChange(t.by[x.by], x.f, x.o, x.n, new Date(x.at*1000).toLocaleTimeString(lang==='ru'?'ru-RU':'ja-JP'))}</div>`).join('') : `<div class="hint">${t.logNone}</div>`; h += '</div>'; }
  if (r.roles) h += `<div class="adm"><b>${t.rolesTitle}</b><div class="hint">${t.rolesHint}</div><div class="row">${t.roleNames.join(' · ')}</div></div>`;
  document.getElementById('panel').innerHTML = h;
  bindPanel(p);
  document.getElementById('roleInfo').textContent = ROLES[role].settings ? t.roleInfo.all : (role==='worker' ? t.roleInfo.worker : t.roleInfo.moderator);
}
function bindPanel(p){
  const k = p.key;
  bindDesign();
  // save the block (seals it) — the answer 'yes' to 'save?'
  document.querySelectorAll('[data-edit]').forEach(b => b.onclick = () => { confirmFor = b.dataset.edit; drawAll(); });
  document.querySelectorAll('[data-yes]').forEach(b => b.onclick = () => { editMode[b.dataset.yes] = true; confirmFor = null; drawAll(); });
  document.querySelectorAll('[data-no]').forEach(b => b.onclick = () => { confirmFor = null; drawAll(); });
  document.querySelectorAll('[data-tick]').forEach(b => b.onclick = () => { const s=get(k,'snack'); saveField(k,'snack', nextTick(s?s.value:'')); drawAll(); });
  document.querySelectorAll('[data-digit]').forEach(b => b.onclick = () => openDigit(k, b.dataset.digit, b.dataset.label));
  document.querySelectorAll('[data-revert]').forEach(b => b.onclick = () => revertField(b.dataset.rk, b.dataset.revert));
  document.querySelectorAll('[data-snooze]').forEach(b => b.onclick = () => { snoozeChain(b.dataset.snooze); drawAll(); });
  // moving between the fields of one row: Enter or Tab goes to the next EMPTY field of the same row;
  // Enter on the last field finishes the row (the field loses focus and the change is saved)
  let navigating = false;
  const afterChange = () => { if (!navigating) drawAll(); };
  document.querySelectorAll('#panel input[data-f]').forEach(inp => {
    if (inp.dataset.num) {
      inp.onchange = () => {
        let v = inp.value.trim();
        if (inp.dataset.f === 'kt') v = fmtTemp(v);
        else if (inp.dataset.bp === '1') { if (v !== '' && !/^\d{1,3}$/.test(v)) { alert(T().numErr); inp.value = get(k,inp.dataset.f)?get(k,inp.dataset.f).value:''; return; } }
        else { v = checkNum(v); if (v === null) { alert(T().numErr); inp.value = get(k,inp.dataset.f)?get(k,inp.dataset.f).value:''; return; } }
        saveField(k, inp.dataset.f, v); afterChange();
      };
    } else if (inp.dataset.chk) {
      inp.onchange = () => { saveField(k, inp.dataset.f, inp.checked?'1':''); afterChange(); };
    } else {
      inp.onchange = () => { let v = inp.value; if (inp.dataset.f === 'kt') v = fmtTemp(v); saveField(k, inp.dataset.f, v); afterChange(); };
      if (inp.dataset.f === 'kt') inp.oninput = () => { inp.value = fmtTemp(inp.value); };
    }
    if (!inp.disabled && !inp.dataset.chk) {
      inp.addEventListener('keydown', e => {
        if (e.key !== 'Enter' && e.key !== 'Tab') return;
        const scope = inp.closest('.v'); if (!scope) return;
        const row = [...scope.querySelectorAll('input[data-f]:not([disabled]):not([data-chk])')];
        const next = row.slice(row.indexOf(inp) + 1).find(x => x.value === '');
        if (next) { e.preventDefault(); navigating = true; next.focus(); navigating = false; }
        else if (e.key === 'Enter') { e.preventDefault(); inp.blur(); }
      });
    }
  });
}
function applyStatic(){
  const t = T();
  applyPrefs();
  document.getElementById('title').textContent = t.title;
  document.getElementById('roleLabel').textContent = t.role;
  document.getElementById('langLabel').textContent = t.langLabel;
  [...document.getElementById('role').options].forEach(o => o.textContent = t.roles[o.value]);
  document.getElementById('setBtn').textContent = t.openSettings;
  document.documentElement.lang = lang;
}
function pendingBlock(){
  const p = PEOPLE.find(x => x.key===cur), A = p.allow, k = p.key, order = [];
  if (bpComplete(k)) order.push(['bp', bpComplete(k)]);
  if (A.meals['朝']) order.push(['m朝', mealComplete(k,'朝')]);
  if (A.meals['昼']) order.push(['m昼', mealComplete(k,'昼')]);
  order.push(['snack', snackComplete(k)]);
  if (A.meals['夕']) order.push(['m夕', mealComplete(k,'夕')]);
  for (const [id, done] of order) { if (done && isSaved(k,id) && editMode[id] && changed[k+'|'+id] && !dismissed[k+'|'+id]) return id; }
  return null;
}
function showAsk(id){
  const k = cur, t = T();
  askOpen = true; document.getElementById('askText').textContent = t.saveAsk;
  document.getElementById('askYes').textContent = t.yes; document.getElementById('askNo').textContent = t.no;
  document.getElementById('ask').hidden = false;
  document.getElementById('askYes').onclick = () => { setSaved(k,id,true); editMode[id]=false; delete changed[k+'|'+id]; hideAsk(); drawAll(); };
  document.getElementById('askNo').onclick  = () => { dismissed[k+'|'+id] = true; hideAsk(); drawAll(); };
}
// one digit window: bath, electricity
let digitTarget = null;
function openDigit(k, f, label){
  digitTarget = { k, f }; const e = get(k,f), inp = document.getElementById('digitIn'); inp.maxLength = DIGIT_LEN[f] || 1;
  document.getElementById('digitTitle').textContent = label + ' — ' + T().digitTitle;
  document.getElementById('digitIn').value = e ? e.value : '';
  document.getElementById('digit').hidden = false;
  document.getElementById('digitIn').focus();
  document.getElementById('digitOk').onclick = () => {
    const v = document.getElementById('digitIn').value.trim();
    if (v !== '' && !new RegExp('^\\d{1,' + (DIGIT_LEN[digitTarget.f]||1) + '}$').test(v)) { alert(T().numErr); return; }
    saveField(digitTarget.k, digitTarget.f, v); closeDigit(); drawAll();
  };
  document.getElementById('digitCancel').onclick = () => { closeDigit(); };
}
function closeDigit(){ document.getElementById('digit').hidden = true; digitTarget = null; }
function hideAsk(){ askOpen = false; document.getElementById('ask').hidden = true; }
// the first complete fill of a block is saved by itself: no question
function autoSaveFirstFill(){
  const p = PEOPLE.find(x => x.key===cur), A = p.allow, k = p.key;
  const done = [['bp', bpComplete(k)], ['snack', snackComplete(k)]];
  if (A.meals['朝']) done.push(['m朝', mealComplete(k,'朝')]);
  if (A.meals['昼']) done.push(['m昼', mealComplete(k,'昼')]);
  if (A.meals['夕']) done.push(['m夕', mealComplete(k,'夕')]);
  done.forEach(([id, ok]) => { if (ok && !isSaved(k,id)) setSaved(k,id,true); });
}
function drawAll(){ applyStatic(); autoSaveFirstFill(); drawList(); drawPanel(); if (!askOpen) { const pb = pendingBlock(); if (pb) showAsk(pb); } }
// names drawer (narrow screens): slides in from the left, closes on a choice or on the overlay
function setDrawer(open){ document.getElementById('drawer').classList.toggle('open', open); document.getElementById('overlay').classList.toggle('open', open); }
document.getElementById('menuBtn').onclick = () => setDrawer(!document.getElementById('drawer').classList.contains('open'));
document.getElementById('overlay').onclick = () => setDrawer(false);
document.getElementById('role').onchange = e => { role = e.target.value; editMode = {}; confirmFor = null; drawAll(); };
document.getElementById('lang').onchange = e => { lang = e.target.value; drawAll(); };
document.getElementById('setBtn').onclick = () => { view = view === 'sheet' ? 'settings' : 'sheet'; drawAll(); };
document.getElementById('lang').value = lang;
document.getElementById('role').value = role;
drawAll();

// the clock and the speed of the demo
document.getElementById('clock').onchange = e => { if (e.target.value) setClock(e.target.value); drawAll(); };
document.getElementById('speed').onchange = e => setSpeed(+e.target.value);
document.getElementById('clock').value = new Date().toTimeString().slice(0,5);
