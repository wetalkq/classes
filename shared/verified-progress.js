/* Verified completion controller for lessons with custom exercises.
 * Site results are sent per actually checked answer. A whole-lesson marker is
 * queued only after every required question has a checked, nonempty answer.
 */
(function(){
"use strict";
window.wtCreateProgressController=function(opts){
 const input=opts.input,status=opts.nameStatus,saveButton=opts.saveButton,preview=new URLSearchParams(location.search).get("teacher")==="1";
 const expected=new Map(opts.fields.map(x=>[x.id,x.field])),ids=[...expected.keys()];
 if(!input||!status||!saveButton||!ids.length||ids.length!==opts.fields.length)throw Error("Invalid We Talk lesson configuration");
 let student="",attempt="",checked=new Map(),eventStates=new Map(),completion=null,phase="",hadAnswers=false;
 input.value="";input.setAttribute("autocomplete","off");status.textContent="";
 function count(){return ids.filter(id=>{const f=expected.get(id),r=checked.get(id);return !!r&&!!f.value&&r.value===String(f.value);}).length;}
 function state(){
  const done=count(),pending=[...eventStates.values()].filter(x=>x!=="saved").length;
  let message;
  if(preview)message="Режим преподавателя: результаты не отправляются.";
  else if(phase==="saved")message=done===ids.length?"✓ Урок полностью пройден. Результат сохранён у преподавателя.":"Предыдущая полная попытка сохранена. Для новой попытки пройди весь урок заново.";
  else if(phase==="pending")message="Урок выполнен. Ожидаем подтверждения сервера. Не закрывай страницу до подтверждения.";
  else if(phase==="error")message="Не удалось подтвердить запись. Проверь интернет и повтори проверку.";
  else message="Проверено "+done+" из "+ids.length+". "+(pending?"Ответы сохраняются. ":"")+(done<ids.length?"Заверши все задания.":"");
  return {message,done,total:ids.length,phase,hasAnswers:hadAnswers,preview};
 }
 function update(){if(opts.onUpdate)opts.onUpdate(state());}
 function start(){
  attempt=preview?"preview":typeof window.wtStartVerifiedAttempt==="function"?window.wtStartVerifiedAttempt(student,ids,opts.lesson):"";
  checked=new Map();eventStates=new Map();completion=null;phase="";hadAnswers=false;update();return !!attempt;
 }
 function save(){
  const raw=input.value.trim(),valid=opts.latinOnly?/^\p{Script=Latin}[\p{Script=Latin}\p{M}'’\-]*$/u.test(raw):/^[\p{L}\p{M}][\p{L}\p{M}'’\-]*$/u.test(raw);
  if(!raw||raw.length>60||!valid){status.textContent=opts.latinOnly?"Введи только своё имя латиницей.":"Введи только своё имя, без фамилии, одним словом.";input.focus();return false;}
  const name=typeof window.wtCanonicalName==="function"?window.wtCanonicalName(raw):raw;
  if(student&&student!==name&&hadAnswers){input.value=student;status.textContent="Чтобы изменить имя, начни урок заново.";return false;}
  if(student!==name||!attempt){student=name;if(!start()){status.textContent="Сервис сохранения недоступен. Обнови страницу перед выполнением заданий.";return false;}}
  input.value=student;status.textContent=preview?"Режим преподавателя: результаты не отправляются.":"Имя сохранено: "+student+". Всегда вводи его одинаково.";return true;
 }
 function ready(){if(student&&attempt&&input.value.trim()===student)return true;status.textContent="Введи и сохрани своё имя перед проверкой ответов.";input.focus();return false;}
 function record(id,payload){
  const field=expected.get(id),value=field&&String(field.value||"");
  if(!attempt||!field||!value||!payload||typeof payload.correct!=="boolean"||!String(payload.chosen||"").trim()){phase="error";update();return false;}
  if(checked.get(id)?.value===value)return true;
  if(preview){checked.set(id,{value});hadAnswers=true;update();return true;}
  const p=window.wtSaveVerifiedAnswer&&window.wtSaveVerifiedAnswer(attempt,id,payload);
  if(!p||!p.eventId){phase="error";update();return false;}
  if(phase==="error"&&!completion)phase="";
  const event=p.eventId;checked.set(id,{value});hadAnswers=true;eventStates.set(event,"sending");update();
  Promise.resolve(p).then(r=>{if(eventStates.has(event)&&eventStates.get(event)!=="saved")eventStates.set(event,r?.ok?"saved":"pending");update();}).catch(()=>{if(eventStates.has(event))eventStates.set(event,"pending");update();});
  return true;
 }
 function finish(){
  if(!attempt||count()!==ids.length||completion||preview){update();return null;}
  const marker=window.wtFinishVerifiedAttempt&&window.wtFinishVerifiedAttempt(attempt);
  if(!marker){phase="error";update();return null;}
  completion=marker;phase="pending";update();
  marker.promise.then(r=>{if(completion!==marker)return;if(r?.ok)phase="saved";else if(phase!=="saved")phase="pending";update();}).catch(()=>{if(completion===marker&&phase!=="saved"){phase="pending";update();}});return marker;
 }
 function clear(groupIds){groupIds.forEach(id=>checked.delete(id));update();}
 function restart(){if(!student){checked=new Map();eventStates=new Map();completion=null;phase="";hadAnswers=false;update();return false;}return start();}
 saveButton.addEventListener("click",save);input.addEventListener("keydown",e=>{if(e.key==="Enter"){e.preventDefault();save();}});
 window.addEventListener("wt:result-saved",e=>{const id=e.detail?.eventId;if(!id)return;if(eventStates.has(id))eventStates.set(id,"saved");if(completion&&id===completion.eventId)phase="saved";update();});
 opts.fields.forEach(x=>x.field.addEventListener("change",update));
 return {ready,record,finish,clear,restart,state,save};
};
})();
