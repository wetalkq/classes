/* We Talk: verified full-lesson tracking for select gap-fill exercises.
 * Requires results-logger.js (v4). Lesson content and answer keys remain in the HTML.
 */
(function(){
"use strict";
const cfg=window.WT_SELECT_LESSON;
if(!cfg||!Array.isArray(cfg.groups))return;
const input=document.getElementById("studentName"),nameStatus=document.getElementById("studentStatus"),saveButton=document.getElementById("saveStudentName");
const preview=new URLSearchParams(location.search).get("teacher")==="1";
const groups=cfg.groups.map((g,i)=>{
 const box=document.getElementById(g.box),button=document.getElementById(g.button),score=document.getElementById(g.score);
 if(!box||!button||!score)throw Error("We Talk exercise configuration is incomplete");
 const fields=Array.from(box.querySelectorAll("select.gap-select[data-answer]")).map((el,j)=>({el,id:"g"+(i+1)+"-q"+(j+1),index:j}));
 const sync=document.createElement("p");sync.className="student-status";sync.setAttribute("role","status");sync.hidden=true;score.insertAdjacentElement("afterend",sync);
 return {box,button,score,sync,fields,kind:g.kind,scoreLabel:g.scoreLabel??"Результат: ",touched:false};
});
const fields=groups.flatMap(g=>g.fields),expected=fields.map(f=>f.id);
if(!input||!nameStatus||!saveButton||!fields.length||fields.some(f=>!f.el.dataset.answer))throw Error("We Talk name or question configuration is incomplete");
const last=groups[groups.length-1],restart=document.createElement("button");
restart.type="button";restart.className=last.button.className||"btn";restart.textContent="Пройти урок ещё раз";restart.hidden=true;restart.style.marginTop="10px";last.sync.insertAdjacentElement("afterend",restart);
let student="",attempt="",checked=new Map(),eventStates=new Map(),completion=null,completionState="";
input.value="";input.setAttribute("autocomplete","off");nameStatus.textContent="";
function showStatus(message){nameStatus.textContent=message;}
function startAttempt(){attempt=preview?"preview":typeof window.wtStartVerifiedAttempt==="function"?window.wtStartVerifiedAttempt(student,expected):"";checked=new Map();eventStates=new Map();completion=null;completionState="";groups.forEach(g=>{g.touched=false;g.sync.hidden=true;g.sync.textContent="";});restart.hidden=true;return !!attempt;}
function currentCount(){return fields.filter(f=>{const r=checked.get(f.id);return r&&!!f.el.value&&r.value===f.el.value;}).length;}
function syncText(){
 const done=currentCount(),states=Array.from(eventStates.values()),saved=states.filter(x=>x==="saved").length;
 let message;
 if(preview)message="Режим преподавателя: результаты не отправляются.";
 else if(completionState==="saved")message="✓ Урок полностью пройден. Результат сохранён у преподавателя.";
 else if(completionState==="pending")message="Урок выполнен. Ожидаем подтверждения сервера. Не закрывай страницу до подтверждения.";
 else if(completionState==="error")message="Сохранение не подтверждено. Проверь интернет и повтори проверку.";
 else message="Проверено "+done+" из "+fields.length+". "+(states.length&&saved<states.length?"Ответы сохраняются. ":"")+(done<fields.length?"Заполни и проверь все пропуски.":"");
 groups.forEach(g=>{if(g.touched){g.sync.hidden=false;g.sync.textContent=message;}});
 restart.hidden=!(checked.size||completion);
}
function saveName(){
 const raw=input.value.trim();
 if(!raw||raw.length>60||!/^[\p{L}\p{M}][\p{L}\p{M}'’\-]*$/u.test(raw)){showStatus("Введи только своё имя, без фамилии, одним словом.");input.focus();return;}
 const name=typeof window.wtCanonicalName==="function"?window.wtCanonicalName(raw):raw;
 if(student&&student!==name&&checked.size){input.value=student;showStatus("Чтобы изменить имя, сначала начни урок заново.");return;}
 if(student!==name||!attempt){student=name;if(!startAttempt()){showStatus("Сервис сохранения недоступен. Обнови страницу перед выполнением заданий.");return;}}
 input.value=name;showStatus(preview?"Режим преподавателя: результаты не отправляются.":"Имя сохранено: "+name+". Всегда вводи его одинаково.");
}
saveButton.addEventListener("click",saveName);
input.addEventListener("keydown",e=>{if(e.key==="Enter"){e.preventDefault();saveName();}});
function ready(){if(student&&attempt&&input.value.trim()===student)return true;showStatus("Введи и сохрани своё имя перед проверкой ответов.");input.focus();return false;}
window.addEventListener("wt:result-saved",e=>{const id=e.detail?.eventId;if(!id)return;if(eventStates.has(id))eventStates.set(id,"saved");if(completion&&id===completion.eventId)completionState="saved";syncText();});
function record(g,f){
 const chosen=f.el.value,prior=checked.get(f.id);if(!chosen)return false;
 const correct=chosen===f.el.dataset.answer;
 f.el.classList.remove("correct","wrong");f.el.classList.add(correct?"correct":"wrong");
 if(prior&&prior.value===chosen)return correct;
 if(preview){checked.set(f.id,{value:chosen,correct});return correct;}
 const p=window.wtSaveVerifiedAnswer&&window.wtSaveVerifiedAnswer(attempt,f.id,{kind:g.kind,phrase:"Gap "+(f.index+1),chosen,answer:f.el.dataset.answer,correct});
 if(!p||!p.eventId){completionState="error";return correct;}
 const id=p.eventId;checked.set(f.id,{value:chosen,correct});eventStates.set(id,"sending");
 Promise.resolve(p).then(r=>{if(eventStates.has(id)&&eventStates.get(id)!=="saved")eventStates.set(id,r?.ok?"saved":"pending");syncText();}).catch(()=>{if(eventStates.has(id))eventStates.set(id,"pending");syncText();});
 return correct;
}
function finish(){
 if(preview||completion||currentCount()!==fields.length)return;
 const marker=window.wtFinishVerifiedAttempt&&window.wtFinishVerifiedAttempt(attempt);if(!marker){completionState="error";syncText();return;}
 completion=marker;completionState="pending";syncText();
 marker.promise.then(r=>{if(completion!==marker)return;if(r?.ok)completionState="saved";else if(completionState!=="saved")completionState="pending";syncText();}).catch(()=>{if(completion===marker&&completionState!=="saved"){completionState="pending";syncText();}});
}
groups.forEach(g=>{
 g.fields.forEach(f=>f.el.addEventListener("change",()=>{f.el.classList.remove("correct","wrong");if(!completion&&g.touched)syncText();}));
 g.button.addEventListener("click",()=>{
  if(!ready())return;
  g.touched=true;if(completionState==="error"&&!completion)completionState="";let correct=0,answered=0;
  g.fields.forEach(f=>{if(f.el.value){answered++;if(record(g,f))correct++;}else f.el.classList.remove("correct","wrong");});
  g.score.hidden=false;g.score.style.display="inline-block";
  g.score.textContent=g.scoreLabel+correct+" / "+g.fields.length+(cfg.englishScore?" correct":"")+(answered<g.fields.length?" · заполнено "+answered+" из "+g.fields.length:"");
  syncText();finish();
 });
});
restart.addEventListener("click",()=>{
 if(!window.confirm("Начать урок заново? Сохранённые ответы останутся у преподавателя."))return;
 groups.forEach(g=>{g.fields.forEach(f=>{f.el.value="";f.el.classList.remove("correct","wrong");});g.score.hidden=true;g.score.style.display="none";g.score.textContent="";});
 if(student)startAttempt();groups[0].box.scrollIntoView({block:"start"});showStatus(student?"Имя сохранено: "+student+".":"Введи своё имя.");
});
})();
