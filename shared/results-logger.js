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
  // Durable per-event outbox. Failed events are retained and cannot block unrelated answers.
  var prefix='wt_outbox_v4:', oldKey='wt_pending_results_v2', fallback=Object.create(null), callbacks=Object.create(null), busy=false, timer=null;
  function put(item){try{localStorage.setItem(prefix+item.id,JSON.stringify(item));delete fallback[item.id];return true;}catch(e){fallback[item.id]=item;return false;}}
  function remove(id){delete fallback[id];try{localStorage.removeItem(prefix+id);}catch(e){}}
  function items(){var all=Object.assign({},fallback);try{for(var i=0;i<localStorage.length;i++){var k=localStorage.key(i);if(k&&k.indexOf(prefix)===0){try{var x=JSON.parse(localStorage.getItem(k));if(x&&x.id&&x.body)all[x.id]=x;}catch(e){}}}}catch(e){}return Object.values(all);}
  function migrate(){try{var previous=JSON.parse(localStorage.getItem(oldKey)||'[]'),ok=true;if(!Array.isArray(previous))return;previous.forEach(function(x){if(x&&x.body&&x.id){if(!localStorage.getItem(prefix+x.id))ok=put({id:x.id,body:x.body,created:Date.now(),next:0,tries:0,deps:[]})&&ok;}});if(ok)localStorage.removeItem(oldKey);}catch(e){}}
  function settle(id,result){if(callbacks[id]){callbacks[id](result);delete callbacks[id];}}
  function emit(name,item){try{window.dispatchEvent(new CustomEvent(name,{detail:{eventId:item.id,kind:item.body.kind,name:item.body.name,page:item.body.page}}));}catch(e){}}
  function wake(ms){if(timer!==null)clearTimeout(timer);timer=setTimeout(function(){timer=null;drain();},Math.max(0,ms||0));}
  function eligible(){var all=items(),pending=new Set(all.map(function(x){return x.id;})),now=Date.now();return all.filter(function(x){return (x.next||0)<=now&&!(x.deps||[]).some(function(id){return pending.has(id);});}).sort(function(a,b){return (a.created||0)-(b.created||0);})[0];}
  async function sendOne(){var item=eligible();if(!item)return;
    var controller=typeof AbortController==='function'?new AbortController():null,timeout;
    try{
      if(controller)timeout=setTimeout(function(){controller.abort();},25000);
      var r=await fetch(window.WT_RESULTS_ENDPOINT,{method:'POST',headers:{'Content-Type':'text/plain;charset=utf-8'},body:JSON.stringify(item.body),signal:controller?controller.signal:undefined});
      if(!r.ok)throw Error('HTTP '+r.status);var d=await r.json();if(!d.ok)throw Error(d.error||'Save failed');
      remove(item.id);settle(item.id,Object.assign({},d,{ok:true,eventId:item.id}));emit('wt:result-saved',item);
    }catch(e){item.tries=(item.tries||0)+1;item.next=Date.now()+Math.min(120000,3000*Math.pow(2,Math.min(item.tries-1,5)));put(item);settle(item.id,{ok:false,pending:true,eventId:item.id,error:String(e)});emit('wt:result-pending',item);}
    finally{if(timeout)clearTimeout(timeout);}
  }
  async function drain(){if(busy||navigator.onLine===false)return;if(!eligible()){if(items().length)wake(4000);return;}busy=true;
    try{if(navigator.locks&&navigator.locks.request){await navigator.locks.request('wt-results-outbox-v4',{ifAvailable:true},function(lock){return lock?sendOne():null;});}else await sendOne();}
    catch(e){console.error('We Talk outbox:',e);}finally{busy=false;if(items().length)wake(eligible()?150:3000);}
  }
  migrate();
  window.addEventListener('storage',function(e){if(!e.key||e.key.indexOf(prefix)===0)wake(150);});
  window.addEventListener('pagehide',function(){/* Pending records are already on disk. */});
  document.addEventListener('visibilitychange',function(){if(document.visibilityState==='visible')wake(0);});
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
  function enqueue(body,callback,deps){var id=body.eventId;var item={id:id,body:body,created:Date.now(),next:0,tries:0,deps:deps||[]};var durable=put(item);return new Promise(function(resolve){if(callback!==false){callbacks[id]=resolve;setTimeout(function(){settle(id,{ok:false,pending:true,queued:durable,eventId:id});},14000);}else resolve({ok:false,pending:true,queued:durable,eventId:id});wake(0);});}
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
    if(teacherView())return Promise.resolve({ok:false,teacher:true});
    var state=ensureVisit(body.name,body.lesson),assessed=body.kind!=='Регистрация'&&body.kind!=='Начало просмотра материала'&&body.kind!=='WT_VISIT_V1';
    if(assessed){var fingerprint=JSON.stringify([String(body.kind||''),String(body.phrase||''),String(body.answer||'')]);if(!state.attempt||state.reset||state.seen[fingerprint]){state.attempt=makeId();state.seen=Object.create(null);state.reset=false;}state.seen[fingerprint]=true;}
    annotate(body,state,assessed?state.attempt:'');return enqueue(body);
  };
  // Explicit whole-lesson protocol. A marker is persisted after all expected questions
  // have been checked, and is transmitted only after their answer events are acknowledged.
  var verified=Object.create(null);
  window.wtStartVerifiedAttempt=function(name,questionIds,lesson){
    name=normalizeName(name);lesson=lesson||defaultLesson();var ids=Array.isArray(questionIds)?questionIds.map(String):[];
    if(teacherView()||!validName(name)||!ids.length||new Set(ids).size!==ids.length||ids.some(function(x){return !/^[a-zA-Z0-9._:-]{1,60}$/.test(x);}))return '';
    var state=ensureVisit(name,lesson),id=makeId();verified[id]={id:id,name:name,lesson:lesson,state:state,expected:new Set(ids),rows:Object.create(null),complete:null};return id;
  };
  window.wtSaveVerifiedAnswer=function(id,questionId,payload){
    var a=verified[id],q=String(questionId);if(!a||!a.expected.has(q)||!payload||typeof payload.correct!=='boolean'||!String(payload.chosen||'').trim())return Promise.resolve({ok:false,error:'Invalid verified answer'});
    var body=Object.assign({},payload,{name:a.name,lesson:a.lesson,page:location.pathname});
    var rev=(a.rows[q]?a.rows[q].revision:0)+1;annotate(body,a.state,id);body.page+='&wt_q='+encodeURIComponent(q)+'&wt_r='+rev;body.questionId=q;
    a.rows[q]={eventId:body.eventId,correct:body.correct,revision:rev};var promise=enqueue(body,true);promise.eventId=body.eventId;return promise;
  };
  window.wtFinishVerifiedAttempt=function(id){
    var a=verified[id];if(!a)return null;if(a.complete)return a.complete;
    var ids=Array.from(a.expected);if(ids.some(function(q){return !a.rows[q];}))return null;
    var n=ids.filter(function(q){return a.rows[q].correct;}).length;
    var versions=Object.create(null);ids.forEach(function(q){if(a.rows[q].revision>1)versions[q]=a.rows[q].revision;});
    var marker=annotate({name:a.name,lesson:a.lesson,page:location.pathname,kind:'WT_COMPLETE_V1',phrase:'Урок завершён',chosen:JSON.stringify({total:ids.length,correct:n,incorrect:ids.length-n,versions:versions}),answer:''},a.state,id);
    a.complete={eventId:marker.eventId,promise:enqueue(marker,true,ids.map(function(q){return a.rows[q].eventId;}))};return a.complete;
  };
  function onReady(){trackKnown();}
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',onReady,{once:true});else setTimeout(onReady,0);
  // Capture name saves from older lessons that do not send a registration event.
  document.addEventListener('submit',function(){setTimeout(trackKnown,0);},true);
  document.addEventListener('click',function(e){var b=e.target&&e.target.closest&&e.target.closest('button,input[type=button],input[type=submit]');if(!b)return;var label=(b.textContent||b.value||'').trim().toLowerCase(),id=(b.id||'').toLowerCase();if(/сохранить имя|save name|продолжить/.test(label)||/save.?name/.test(id))setTimeout(trackKnown,0);if(/^(reset|restart)([-_].*)?$/.test(id)||b.classList&&b.classList.contains('reset')||/^(начать заново|сбросить|reset|try again|start over)$/.test(label))Object.keys(identities).forEach(function(k){identities[k].reset=true;});},true);
  window.addEventListener('pageshow',function(e){if(e.persisted){visitId=makeId();visitStartedAt=new Date().toISOString();identities=Object.create(null);trackKnown();}});
  window.addEventListener('online',function(){wake(0);});
  wake(0);
})();
