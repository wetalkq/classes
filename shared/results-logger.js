/*
 * We Talk — universal student-results logger.
 *
 * Include this file in any lesson page BEFORE the page's own <script> block:
 *   <script src="shared/results-logger.js"></script>
 *
 * It exposes window.logStudentResult(payload), which the lesson's own
 * reportActivity() function calls once per quiz answer. Every call is sent
 * to a single Google Apps Script Web App (set up once in Дина's own Google
 * account), which appends a row to a Google Sheet and emails her about that
 * one answer. This file needs no per-lesson edits — the lesson identifies
 * itself automatically via document.title.
 *
 * ONE-TIME SETUP (done once, not per lesson):
 *   1. Deploy the companion Apps Script (see results-logger-apps-script.gs
 *      in this same folder) as a Web App.
 *   2. Paste the resulting URL below, replacing the placeholder.
 */

window.WT_RESULTS_ENDPOINT = 'https://script.google.com/macros/s/AKfycbwByEOdSPguZ-zcSoMjC-1P_htfNM7nTpw2jb_5-f-du8qY0E1vTXmb2DVmAGkdD0it/exec';

/*
 * window.wtGetStudentName(teacherName) — resolves a stable name for the
 * person viewing the page SYNCHRONOUSLY whenever possible (teacher view,
 * ?name= in the URL, or a name already saved on this device), so every
 * lesson she opens logs into the SAME personal result store.
 *
 * On a brand-new device with no saved name yet, this returns a placeholder
 * ('Без имени') AND immediately shows an on-page (not browser-native) name
 * form. Call sites should treat the name as potentially updated afterwards —
 * see window.wtEnsureStudentName below, which every lesson page should call
 * once at startup right after declaring VIEWER_NAME with `let` (not `const`).
 */
window.wtGetStudentName = function (teacherName) {
  try {
    var params = new URLSearchParams(location.search);
    if (params.get('teacher') === '1') return teacherName || 'Дина';

    var fromUrl = params.get('name');
    if (fromUrl && fromUrl.trim()) {
      localStorage.setItem('wt_student_name', fromUrl.trim());
      return fromUrl.trim();
    }

    var saved = localStorage.getItem('wt_student_name');
    if (saved && saved.trim()) return saved.trim();

    return 'Без имени';
  } catch (e) {
    return 'Без имени';
  }
};

/*
 * window.wtEnsureStudentName(teacherName, onResolved) — call this once at
 * page startup, right after:
 *   let VIEWER_NAME = window.wtGetStudentName ? window.wtGetStudentName('Дина') : '...';
 *   if (window.wtEnsureStudentName) {
 *     window.wtEnsureStudentName('Дина', function (name) { VIEWER_NAME = name; });
 *   }
 *
 * If a name is already known (teacher view, ?name=, or saved on this
 * device), onResolved fires immediately and nothing is shown on screen.
 * Otherwise it shows a branded on-page overlay (no browser-native prompt())
 * asking for the student's name, blocking interaction with the lesson until
 * she submits it; onResolved then fires with the entered name, which is
 * also saved to localStorage for every future lesson on this device.
 */
window.wtEnsureStudentName = function (teacherName, onResolved) {
  try {
    var params = new URLSearchParams(location.search);
    if (params.get('teacher') === '1') { onResolved(teacherName || 'Дина'); return; }

    var fromUrl = params.get('name');
    if (fromUrl && fromUrl.trim()) { onResolved(fromUrl.trim()); return; }

    var saved = localStorage.getItem('wt_student_name');
    if (saved && saved.trim()) { onResolved(saved.trim()); return; }

    wtShowNamePrompt(onResolved);
  } catch (e) {
    onResolved('Без имени');
  }
};

function wtEnsureFontsLoaded() {
  if (document.getElementById('wt-fonts-link')) return;
  var link = document.createElement('link');
  link.id = 'wt-fonts-link';
  link.rel = 'stylesheet';
  link.href = 'https://fonts.googleapis.com/css2?family=Great+Vibes&family=Special+Elite&family=Playfair+Display:ital@0;1&display=swap';
  document.head.appendChild(link);
}

function wtShowNamePrompt(onResolved) {
  wtEnsureFontsLoaded();

  var overlay = document.createElement('div');
  overlay.setAttribute('style',
    'position:fixed; inset:0; z-index:999999; background:rgba(36,50,38,0.62);' +
    'display:flex; align-items:center; justify-content:center; padding:20px;' +
    'font-family:\'Playfair Display\', Georgia, serif;');

  var card = document.createElement('div');
  card.setAttribute('style',
    'background:#faf6e9; border:1px solid #d9c89b; border-radius:6px;' +
    'max-width:360px; width:100%; padding:30px 24px 26px; text-align:center;' +
    'box-shadow:0 16px 36px rgba(36,50,38,0.3); position:relative;');

  var title = document.createElement('div');
  title.textContent = 'Как тебя зовут?';
  title.setAttribute('style',
    'font-family:\'Great Vibes\', cursive; font-size:34px; color:#243226; margin-bottom:6px; line-height:1.1;');

  var hint = document.createElement('div');
  hint.textContent = 'Чтобы твои ответы сохранялись в твою личную папку с результатами';
  hint.setAttribute('style',
    'font-family:\'Special Elite\', monospace; font-size:11px; letter-spacing:0.5px;' +
    'text-transform:uppercase; color:#8c8468; margin-bottom:18px; line-height:1.5;');

  var input = document.createElement('input');
  input.type = 'text';
  input.placeholder = 'Введи своё имя';
  input.setAttribute('style',
    'width:100%; box-sizing:border-box; font-family:\'Playfair Display\', Georgia, serif; font-size:16px;' +
    'padding:10px 12px; border:1px solid #d9c89b; border-radius:4px;' +
    'background:#ffffff; color:#2b2a21; margin-bottom:14px;');

  var warn = document.createElement('div');
  warn.setAttribute('style', 'font-size:12.5px; color:#8a3a2e; margin-bottom:10px; min-height:16px;');

  var button = document.createElement('button');
  button.textContent = 'Продолжить';
  button.setAttribute('style',
    'font-family:\'Special Elite\', monospace; font-size:13px; letter-spacing:1px; text-transform:uppercase;' +
    'font-weight:normal; color:#faf6e9; background:#9c7d3f; border:none; border-radius:4px;' +
    'padding:11px 20px; cursor:pointer; width:100%;');

  function submit() {
    var name = (input.value || '').trim();
    if (!name) {
      warn.textContent = 'Пожалуйста, введи имя';
      input.focus();
      return;
    }
    localStorage.setItem('wt_student_name', name);
    document.body.removeChild(overlay);
    onResolved(name);
  }

  button.addEventListener('click', submit);
  input.addEventListener('keydown', function (e) {
    if (e.key === 'Enter') submit();
  });

  card.appendChild(title);
  card.appendChild(hint);
  card.appendChild(input);
  card.appendChild(warn);
  card.appendChild(button);
  overlay.appendChild(card);
  document.body.appendChild(overlay);
  setTimeout(function () { input.focus(); }, 50);
}

window.wtCanonicalName = function(name) {
  var raw=String(name||'').trim();
  var key=raw.normalize('NFKC').toLowerCase().replace(/\s+/g,'');
  var aliases={linda:'Linda','линда':'Linda',saida:'Saida',sayda:'Saida','саида':'Saida','сайда':'Saida',muhammad:'Muhammad',mohammad:'Muhammad',muhammed:'Muhammad','мухаммад':'Muhammad','мухьаммад':'Muhammad','мухамед':'Muhammad',dara:'Dara','дара':'Dara',marem:'Marem','марем':'Marem',stefania:'Stefania',stefaniya:'Stefania','стефания':'Stefania',fatima:'Fatima','фатима':'Fatima',diana:'Diana','диана':'Diana',amina:'Amina','амина':'Amina'};
  return Object.prototype.hasOwnProperty.call(aliases,key)?aliases[key]:raw;
};

/* One request at a time; retain unsent answers across reloads. */
(function(){
  var key='wt_pending_results_v2', queue=[], busy=false, callbacks={};
  try { queue=JSON.parse(localStorage.getItem(key)||'[]'); if(!Array.isArray(queue))queue=[]; queue=queue.filter(function(x){return !x.body||x.body.kind!=='Регистрация';}); localStorage.setItem(key,JSON.stringify(queue)); } catch(e){queue=[];}
  function persist(){try{localStorage.setItem(key,JSON.stringify(queue));}catch(e){console.error('Results queue storage unavailable',e);}}
  function drain(){
    if(busy||!queue.length||navigator.onLine===false)return;
    busy=true;
    var item=queue[0];
    fetch(window.WT_RESULTS_ENDPOINT,{method:'POST',headers:{'Content-Type':'text/plain;charset=utf-8'},body:JSON.stringify(item.body)})
    .then(function(r){if(!r.ok)throw Error('HTTP '+r.status);return r.json();})
    .then(function(d){if(!d.ok)throw Error(d.error||'Save failed');queue.shift();persist();if(callbacks[item.id]){callbacks[item.id](d);delete callbacks[item.id];}busy=false;drain();})
    .catch(function(e){busy=false;console.error('We Talk results pending:',e);if(callbacks[item.id]){callbacks[item.id]({ok:false,pending:true,error:String(e)});delete callbacks[item.id];}if(/lock|429|503|network|fetch/i.test(String(e)))setTimeout(drain,15000);});
  }
  // Version 3: identify page visits without changing the existing receiver's JSON schema.
  // The receiver preserves `page` and `eventId` (explicit visitId/attemptId may be ignored).
  // Store metadata in a fragment of the existing page field as a backwards-compatible fallback.
  var visitId=makeId(), visitStartedAt=new Date().toISOString(), identities=Object.create(null);
  function makeId(){try{if(window.crypto&&typeof window.crypto.randomUUID==='function')return window.crypto.randomUUID();}catch(e){}return Date.now().toString(36)+'-'+Math.random().toString(36).slice(2)+'-'+Math.random().toString(36).slice(2);}
  function teacherView(){try{return new URLSearchParams(location.search).get('teacher')==='1';}catch(e){return false;}}
  function normalizeName(n){return window.wtCanonicalName(String(n||'').trim());}
  function validName(n){return !!n&&n!=='Без имени'&&n.length<=100;}
  function knownName(){if(window.WT_REQUIRE_EXPLICIT_NAME===true)return '';try{var p=new URLSearchParams(location.search),n=p.get('name')||localStorage.getItem('wt_student_name')||'';return normalizeName(n);}catch(e){return '';}}
  function defaultLesson(){return document.title||location.pathname;}
  function enqueue(body,callback){var id=body.eventId;return new Promise(function(resolve){if(callback!==false)callbacks[id]=resolve;queue.push({id:id,body:body});persist();drain();if(callback===false)resolve({ok:true,queued:true});});}
  function annotate(body,state,attempt,occurredAt){
    body.eventId=makeId();body.occurredAt=occurredAt||new Date().toISOString();body.visitId=state.visit;body.attemptId=attempt||'';
    var base=String(body.page||location.pathname).split('#')[0];body.page=base+'#wt_v='+encodeURIComponent(state.visit)+'&wt_a='+encodeURIComponent(attempt||'')+'&wt_e='+encodeURIComponent(body.eventId)+'&wt_t='+encodeURIComponent(body.occurredAt);
    return body;
  }
  function ensureVisit(name,lesson){
    var key=JSON.stringify([name,lesson]),state=identities[key];if(state)return state;
    state={visit:visitId,attempt:'',seen:Object.create(null),reset:false};identities[key]=state;
    var marker=annotate({name:name,lesson:lesson,page:location.pathname,kind:'WT_VISIT_V1',phrase:'Посещение урока',chosen:'',answer:'',eventType:'visit'},state,'',visitStartedAt);
    enqueue(marker,false);return state;
  }
  function trackKnown(){if(teacherView())return;var name=knownName();if(validName(name))ensureVisit(name,defaultLesson());}
  // Explicit attempt boundaries can also be supplied by new lesson code. For legacy
  // lesson code, reset controls or repeating a question initiate a new series.
  window.wtBeginAttempt=function(name,lesson){name=normalizeName(name||knownName());if(teacherView()||!validName(name))return;ensureVisit(name,lesson||defaultLesson()).reset=true;};
  window.wtTrackVisit=function(name,lesson){name=normalizeName(name||knownName());if(!teacherView()&&validName(name))ensureVisit(name,lesson||defaultLesson());};
  window.logStudentResult=function(payload){
    var body=Object.assign({lesson:defaultLesson(),page:location.pathname},payload);
    body.name=normalizeName(body.name);if(!validName(body.name))return Promise.resolve({ok:false,error:'Name required'});
    if(teacherView()){body.eventId=makeId();body.occurredAt=new Date().toISOString();return enqueue(body);}
    var state=ensureVisit(body.name,body.lesson),assessed=body.kind!=='Регистрация'&&body.kind!=='Начало просмотра материала'&&body.kind!=='WT_VISIT_V1';
    if(assessed){var fingerprint=JSON.stringify([String(body.kind||''),String(body.phrase||''),String(body.answer||'')]);if(!state.attempt||state.reset||state.seen[fingerprint]){state.attempt=makeId();state.seen=Object.create(null);state.reset=false;}state.seen[fingerprint]=true;}
    annotate(body,state,assessed?state.attempt:'');return enqueue(body);
  };
  function onReady(){trackKnown();}
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',onReady,{once:true});else setTimeout(onReady,0);
  // Capture name saves from older lessons that do not send a registration event.
  document.addEventListener('submit',function(){setTimeout(trackKnown,0);},true);
  document.addEventListener('click',function(e){var b=e.target&&e.target.closest&&e.target.closest('button,input[type=button],input[type=submit]');if(!b)return;var label=(b.textContent||b.value||'').trim().toLowerCase(),id=(b.id||'').toLowerCase();if(/сохранить имя|save name|продолжить/.test(label)||/save.?name/.test(id))setTimeout(trackKnown,0);if(/^(reset|restart)([-_].*)?$/.test(id)||b.classList&&b.classList.contains('reset')||/^(начать заново|сбросить|reset|try again|start over)$/.test(label))Object.keys(identities).forEach(function(k){identities[k].reset=true;});},true);
  window.addEventListener('pageshow',function(e){if(e.persisted){visitId=makeId();visitStartedAt=new Date().toISOString();identities=Object.create(null);trackKnown();}});
  window.addEventListener('online',drain);
  drain();
})();
