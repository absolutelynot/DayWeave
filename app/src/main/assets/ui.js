'use strict';
const C=window.DayCore, S=window.DayStorage, I=window.icon, native=window.NativeDay;
const $=(selector,root=document)=>root.querySelector(selector);
const $$=(selector,root=document)=>Array.from(root.querySelectorAll(selector));
const surface=$('#screen'), nav=$('#nav'), layer=$('#layer'), notices=$('#notices');
const actions=Object.create(null);
const sheets=[];
const htmlChars={'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'};
const esc=(value='')=>String(value).replace(/[&<>"']/g,ch=>htmlChars[ch]);
const attrs=(a,v='',k='')=>`data-a="${a}" data-v="${esc(v)}" data-k="${esc(k)}"`;
const button=(content,a,v='',cls='',k='',label='')=>`<button type="button" class="${cls}" ${attrs(a,v,k)}${label?' aria-label="'+esc(label)+'"':''}>${content}</button>`;
const symbol=(icon,a,label,v='',cls='',k='')=>button(I(icon),a,v,'round '+cls,k,label);
const tag=(text,cls='')=>`<span class="tag ${cls}">${esc(text)}</span>`;
const badge=(name,color='mint',size=22)=>`<span class="badge ${color}">${I(name,size)}</span>`;
const empty=(name,title,hint,more='')=>`<div class="empty">${badge(name)}<b>${esc(title)}</b><p>${esc(hint)}</p>${more}</div>`;
const arrow=(size=18)=>I('right',size,1.9);
const sub=(title,more='')=>`<div class="sub"><h2>${esc(title)}</h2>${more}</div>`;
const row=(name,title,detail,a,v='',color='mint',extra=arrow())=>button(`${badge(name,color,20)}<span class="row-text"><b>${esc(title)}</b>${detail?'<small>'+esc(detail)+'</small>':''}</span>${extra}`,a,v,'row');
const linkBtn=(text,a,v='',k='')=>button(esc(text)+arrow(15),a,v,'link',k);
const segment=(items,selected,a,cls='')=>`<div class="seg ${cls}">${items.map(([v,text])=>button(esc(text),a,v,String(selected)===String(v)?'on':'')).join('')}</div>`;
const hint=(content,name='info',cls='')=>`<div class="hint ${cls}">${I(name,18)}<div>${content}</div></div>`;
const input=(name,title,value='',type='text',more='')=>`<label class="field"><span>${esc(title)}</span><input name="${name}" type="${type}" value="${esc(value)}" ${more}></label>`;
const area=(name,title,value='',placeholder='',len=500)=>`<label class="field"><span>${esc(title)}</span><textarea rows="3" name="${name}" placeholder="${esc(placeholder)}" maxlength="${len}">${esc(value)}</textarea></label>`;
const numeric=(name,spec,value,step='any')=>quantityField(name,spec,value,step);
const toggle=(name,title,on,detail='')=>`<label class="switch-row"><span><b>${esc(title)}</b>${detail?'<small>'+esc(detail)+'</small>':''}</span><input type="checkbox" name="${name}" ${on?'checked':''}><i></i></label>`;
const chips=(name,list,value,multi=false)=>`<div class="chips">${list.map(([id,text])=>`<label><input type="${multi?'checkbox':'radio'}" name="${name}" value="${esc(id)}" ${(multi?value.includes(id):id===value)?'checked':''}><span>${esc(text)}</span></label>`).join('')}</div>`;
const submit=(title='保存',left='')=>`<div class="bottom-actions">${left}<button class="primary grow" type="submit">${esc(title)}</button></div>`;
const textValue=(form,key)=>String((form.elements[key] || {}).value || '').trim();
const checked=(form,key)=>Boolean(form.elements[key] && form.elements[key].checked);
const many=(form,key)=>new FormData(form).getAll(key);
const formatted=(value,digits=2)=>Number(value.toFixed(digits)).toString();
const asDate=day=>C.shortDay(day)+' '+C.weekName(day);
const currentSheet=()=>sheets[sheets.length-1];
const appVersion=()=>native ? native.version() : '预览';
const repoName=()=>db.settings.repo || (native ? native.repository() : 'absolutelynot/DayWeave');
const STASH='dayweave.v1';
let dateNow=C.today(), day=dateNow, page='home', filter='all', range=30, metric='weight', morning=true;
let db, damaged=false, toastTimer, undoState=null, reminderCache='', calendarMonth, pendingNotifications=false;
const closeIcon=()=>symbol('x','back','关闭','','muted');
const goDate=(date,openHome=true)=>{
  if(!C.validDate(date)) return;
  day=date; filter='all';
  if(openHome) page='home';
  closeAll(); render(false);
};
const currentTask=id=>C.tasks(db,day).find(t=>t.id===id);
function toast(message,previous=null,award='',ids=[]) {
  clearTimeout(toastTimer);
  undoState=previous;
  notices.innerHTML=`<div class="toast"><span>${esc(message)}</span>${award?button('查看','levelBook',award,'undo',award==='shelf'?['lit',...ids].join('|'):''):''}${previous?button('撤销','undo','','undo'):''}</div>`;
  toastTimer=setTimeout(()=>{notices.innerHTML=''; undoState=null;},previous||award?6000:3300);
}
function updateSchedule() {
  if(!native || damaged) return;
  const queue=JSON.stringify(C.reminders(db));
  if(queue!==reminderCache){
    if(native.schedule(queue)) reminderCache=queue;
    else toast('系统无法安排提醒，请检查通知设置');
  }
}
function persist(next) {
  S.validate(next);
  const raw=JSON.stringify(next);
  if(native) {
    if(!native.write(raw)) throw new Error('未能保存，请检查可用空间或导出备份');
  } else localStorage.setItem(STASH,raw);
  db=next;
  damaged=false;
  updateSchedule();
}
function commit(edit,options={}) {
  const old=db;
  try {
    if(damaged && !options.recover) throw new Error('原文件无法读取，请先恢复备份');
    const next=C.clone(db);
    edit(next);
    persist(next);
  } catch(error) {
    toast(error.message || '保存失败');
    return false;
  }
  if(options.close==='all') closeAll();
  else if(options.close) closeSheet();
  if(options.render!==false) render(true);
  if(options.message) {
    const feedback=options.reward?rewardSummary(old,db,options.message):{text:options.message};
    toast(feedback.text,options.undo?old:null,feedback.tab,feedback.ids);
  }
  else if(undoState) {undoState=null; notices.innerHTML='';}
  return true;
}
function openSheet(title,markup,onSubmit=null,style='') {
  // Hide only the previous undo banner while editing a new sheet. Going back restores it
  // if its normal timeout has not elapsed.
  const pausedUndo=undoState&&notices.firstElementChild&&!notices.firstElementChild.hidden?notices.firstElementChild:null;
  if(pausedUndo)pausedUndo.hidden=true;
  const previous=currentSheet();
  if(previous) previous.el.hidden=true;
  const panel=document.createElement('section');
  panel.className='sheet '+style;
  panel.setAttribute('role','dialog');
  panel.setAttribute('aria-modal','true');
  panel.setAttribute('aria-label',title);
  panel.innerHTML=`<div class="handle"></div><header class="sheet-top"><h2 tabindex="-1">${esc(title)}</h2>${closeIcon()}</header>
    <form class="sheet-form"><div class="body">${markup}</div></form>`;
  const focus=document.activeElement;
  layer.appendChild(panel); layer.classList.add('visible');
  $('#app').setAttribute('aria-hidden','true');
  if('inert' in HTMLElement.prototype) $('#app').inert=true;
  const form=$('form',panel);
  form.addEventListener('submit',event=>{
    event.preventDefault();
    if(onSubmit) {
      try {onSubmit(form);} catch(e){toast(e.message||'请检查输入');}
    }
  });
  sheets.push({el:panel,form,focus,pausedUndo});
  $('.sheet-top h2',panel).focus({preventScroll:true});
  return form;
}
function closeSheet() {
  const top=sheets.pop();
  if(!top) return;
  if(top.pausedUndo)top.pausedUndo.hidden=false;
  if(top.onClose) top.onClose();
  top.el.remove();
  const previous=currentSheet();
  if(previous) previous.el.hidden=false;
  else {
    layer.classList.remove('visible'); $('#app').removeAttribute('aria-hidden');
    if('inert' in HTMLElement.prototype) $('#app').inert=false;
  }
  if(top.focus && top.focus.isConnected) top.focus.focus({preventScroll:true});
}
function closeAll(){while(sheets.length) closeSheet();}
function confirmAction(title,detail,fn,label='确认',danger=false) {
  openSheet(title,`<p class="intro">${esc(detail)}</p><div class="bottom-actions">${button('取消','back','','secondary')}<button type="submit" class="grow primary ${danger?'danger':''}">${esc(label)}</button></div>`,
      ()=>{closeSheet(); fn();});
}
function readNumbers(form,spec) {
  const data={};
  for(const [key,[label,,min,max]] of Object.entries(spec)){
    const field=form.elements[key];
    if(!field) continue;
    if(field.validity.badInput) throw new Error('请检查'+label);
    if(!field.value.trim()) continue;
    const val=Number(field.value);
    if(!Number.isFinite(val) || val<min || val>max || (field.step==='1'&&!Number.isInteger(val)))
      throw new Error(label+'需在 '+min+'–'+max+' 之间');
    data[key]=val;
  }
  return data;
}
function copyTextFields(target,form,keys) {
  for(const k of keys) {
    const val=textValue(form,k);
    if(val) target[k]=val;
    else delete target[k];
  }
}
function record(task,patch,opts={}) {
  if(day>dateNow) {toast('可以提前安排，到了当天再打卡');return false;}
  const entry=patch ? C.entryFor(task,{updated:C.stamp(),...patch}) : null;
  if(!entry) return commit(d=>C.writeEntry(d,day,task.id,null),opts);
  for(const key of Object.keys(entry)) if(entry[key]===undefined) delete entry[key];
  return commit(d=>C.writeEntry(d,day,task.id,C.clone(entry)),{reward:['gym','walk','aerobic'].includes(entry.kind)&&entry.status==='done',...opts});
}
function canLog(){
  if(day>dateNow){toast('请先选择今天或过去的日期');return false;}
  return true;
}
Object.assign(actions,{
  back:closeSheet,
  undo(){
    if(!undoState)return;
    const target=undoState;
    if(commit(d=>{for(const k of Object.keys(d)) delete d[k]; Object.assign(d,C.clone(target));},
      {close:'all',message:'已撤销'})) render(true);
  },
  tab(id){
    if(id==='home' && page==='home') day=dateNow;
    if(id==='plan')weekShift=0;
    page=id; filter='all'; closeAll(); render(false);
  },
  pickDay:v=>goDate(v),
  now:()=>goDate(dateNow),
  filter(v){ filter=v; render(true); },
  add:()=>quickAdd(),
  task:id=>openTask(currentTask(id)),
  tick:id=>toggleTask(currentTask(id))
});
