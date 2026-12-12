'use strict';
const Learn=window.DayStudy;
const studyHeader=r=>r.type!=='study'?r.time:r.study.mode==='clock'?r.time:
  r.host?'一起做':r.study.mode==='with'&&!r.entry?'跟随':'随时';
function studyParentOptions(parents,selected,none){
  const missing=selected&&!parents.some(t=>t.id===selected);
  return `<option value="" ${!selected||missing?'selected':''}>${none}</option>`+parents.map(t=>
    `<option value="${esc(t.id)}" ${t.id===selected?'selected':''}>${t.time} · ${esc(t.title)}</option>`).join('');
}
function studyTitle(key){return Learn.subjects[key][0];}
function studySetup(){
  const today=dateNow,parents=Learn.choices(db,today),anchor=Learn.anchor(parents);
  const present=Learn.kinds.map(k=>Learn.existing(db,today,k)).filter(Boolean);
  const available=Learn.kinds.filter(k=>!Learn.existing(db,today,k));
  const first=Learn.suggested.filter(k=>available.includes(k));
  const form=openSheet('学习安排',`
    ${present.length?`<h3>已安排</h3>${present.map(r=>button(badge('book','blue',19)+'<span class="row-text"><b>'+esc(r.title)+'</b><small>'+
      esc(repeatText(r)+' · '+(r.study?.mode==='with'?'跟随 '+(parents.find(t=>t.id===r.study.parent)?.title||'已移除的日程，改为随时'):studyHeader(r))+
      (r.type==='life'?' · 目前在生活分类':''))+'</small></span>'+arrow(),'editRule',r.id,'row',r.from)).join('')}`:''}
    ${available.length?`<div class="control"><span>加入每日打卡 · 可多选</span>
      ${chips('subjects',available.map(k=>[k,studyTitle(k)]),first,true)}</div>
      <label class="field s-follow"><span>背单词和口语跟哪项一起做</span>
        <select class="f-select" name="parent">${studyParentOptions(parents,anchor?.id,'随时做')}</select></label>
      <p class="caption">阅读和其他学习项随时打卡。一起做的项目可以分别勾选，当天没有关联日程时也可随时做。在安全、停下来的时候再操作手机。</p>
      <div class="s-setup"></div>
      ${submit('加入每日安排')}`:hint('以上项目都已安排，可点开调整时间或重复日期。','book')}
    ${button('单独添加学习日程','studyNew','','secondary block s-extra')}`,f=>{
    const ids=many(f,'subjects'),parent=textValue(f,'parent');
    if(!ids.length)throw Error('请选择要加入的学习项目');
    commit(d=>{
      if(!Learn.add(d,today,ids,parent).length)throw Error('所选项目已在日程中');
    },{close:'all',undo:true,message:'已加入学习安排 · 没有新增提醒'});
  },'s-options');
  if(available.length){
    const refresh=()=>{
      const selected=many(form,'subjects');
      $('.s-follow',form).hidden=!parents.length||!selected.some(k=>['words','speak'].includes(k));
      const p=parents.find(x=>x.id===textValue(form,'parent'));
      $('.s-setup',form).innerHTML=selected.map(k=>`<div><b>${studyTitle(k)}</b><small>${p&&['words','speak'].includes(k)?esc(p.title)+' · '+p.time:'随时'}</small></div>`).join('');
      $('button[type=submit]',form).disabled=!selected.length;
    };
    form.onchange=refresh;refresh();
  }
}
function studyFields(r,date){
  const parents=Learn.choices(db,date).filter(x=>x.id!==r.id);
  const info=r.study||{subject:Learn.detect(r.title)||'words',mode:'free'};
  const id=info.parent||Learn.anchor(parents)?.id;
  return `<div class="control" id="study-fields"><span>学习项目</span>
    ${chips('subject',Learn.kinds.map(k=>[k,studyTitle(k)]),info.subject)}
    <span>什么时候做</span>
    ${chips('timing',[['free','随时'],['clock','固定时间'],['with','跟随日程']],info.mode)}
    <label class="field s-choose"><span>在这项日程下显示</span>
      <select name="parent" class="f-select">${studyParentOptions(parents,id,'选择关联日程')}</select></label>
    <p class="caption s-note"></p></div>`;
}
function studySync(form){
  const active=textValue(form,'type')==='study',when=textValue(form,'timing'),show=!active||when==='clock';
  $('#study-fields',form).hidden=!active;
  $('.s-choose',form).hidden=when!=='with';
  const words=Learn.kinds.map(studyTitle),title=form.elements.title;
  if(active&&(!title.value||words.includes(title.value))){
    title.value=studyTitle(textValue(form,'subject'));
    form.autoStudyTitle=title.value;
  }else if(!active&&form.autoStudyTitle&&title.value===form.autoStudyTitle){
    title.value=title.defaultValue;form.autoStudyTitle='';
  }
  form.elements.time.closest('label').hidden=!show;
  form.elements.time.disabled=!show;
  if(show&&form.wasStudyFree&&form.elements.time.value==='23:59')form.elements.time.value=C.stamp();
  form.wasStudyFree=!show;
  form.elements.alert.closest('label').hidden=!show;
  $('.s-note',form).textContent=when==='clock'?'可单独设置时间和提醒。':
    when==='with'?'只跟随显示，不会连带打卡或增加提醒。当天没有对应日程时会转为随时。':'放在「随时」区，不设置固定时间和提醒。';
}
function saveStudyRule(form,rule){
  const subject=textValue(form,'subject'),mode=textValue(form,'timing');
  rule.study={subject,mode};
  if(mode!=='clock'){rule.time='23:59';rule.alert=false;}
  if(mode==='with'){
    const target=textValue(form,'parent'),parent=Learn.choices(db,rule.from).find(t=>t.id===target);
    if(!parent||target===rule.id)throw Error('请选择一项可跟随的日程，或改成随时做');
    rule.time=parent.time;rule.study.parent=parent.id;
  }
  if(!rule.title)rule.title=studyTitle(subject);
}
function studySummary(t){
  const e=t.entry,info=t.study||e.study;
  const parts=[e.amount?e.amount+' '+Learn.subjects[info.subject][1]:'',e.minutes?e.minutes+' 分钟':'',e.note||t.hint].filter(Boolean);
  if(parts.length)return parts.join(' · ');
  return t.status==='done'?'已完成':t.host?'随 '+t.withTitle:'点圆圈打卡，点这里记进度';
}
function studyDetail(t){
  const e=t.entry,[,unit,name]=Learn.subjects[t.study.subject];
  const fields={amount:[name,unit,1,9999],minutes:['学习时长','分钟',1,1440]};
  openSheet(t.title,taskHead(t)+`
    <p class="caption">只打卡也可以。今天分几次完成的，填今天的合计。</p>
    <div class="two">${numeric('amount',fields.amount,e.amount,'1')}${numeric('minutes',fields.minutes,e.minutes,'1')}</div>
    ${area('note','随手记（选填）',e.note,'例如书名、章节或练习内容')}
    ${taskFoot(t)}`,f=>record(t,{status:'done',amount:undefined,minutes:undefined,...readNumbers(f,fields),
      note:textValue(f,'note')},defaultFinish));
}
function studyGroup(cards,nextId){
  const group=new Map(),ids=new Set(cards.map(t=>t.id));
  const main=[],free=[];
  for(const t of cards){
    if(t.free){free.push(t);continue;}
    if(!t.host||!ids.has(t.host)){main.push(t);continue;}
    if(!group.has(t.host))group.set(t.host,[]);
    group.get(t.host).push(t);
  }
  const item=t=>taskRow(t,nextId===t.id);
  const result=main.map(t=>{
    const attached=group.get(t.id);
    return attached?`<section class="s-linked">${item(t)}<div class="s-pair">${attached.map(item).join('')}</div></section>`:item(t);
  }).join('');
  return result+(free.length?`<div class="s-any">${I('book',16)}随时<span>不限时间</span></div>`+free.map(item).join(''):'');
}
function studySection(){
  const totals=Learn.summary(db,dateNow,range);
  if(!totals.total&&!db.routines.some(r=>r.type==='study'))return '';
  return `${sub('学习记录',linkBtn('学习安排','studySetup'))}<div class="card compact">
    ${row('book','近 '+range+' 天 · '+totals.days+' 天学习',totals.total+' 项完成'+(totals.minutes?' · 已记 '+totals.minutes+' 分钟':''),'studyHistory','','blue')}</div>`;
}
function studyHistory(){
  const totals=Learn.summary(db,dateNow,range);
  const lines=Learn.kinds.filter(k=>totals.byKey[k]).map(k=>{
    const s=totals.byKey[k];
    return `<details class="k-more"><summary>${studyTitle(k)} · ${s.count} 次${s.amount?' · '+s.amount+' '+Learn.subjects[k][1]:''}${s.minutes?' · '+s.minutes+' 分钟':''}</summary>
      ${s.records.map(({date,e})=>row('book',date+' · '+e.title,studySummary({entry:e,status:e.status}),'pickDay',date,'blue')).join('')}</details>`;
  }).join('');
  openSheet('学习记录 · 近 '+range+' 天',lines?`<p class="intro">学习 ${totals.days} 天 · 共完成 ${totals.total} 项。页数、课数和时长只合计填过的数值。</p>`+lines:
    empty('book','这段时间还没有打卡','点首页学习项右侧的圆圈就可以打卡。',button('学习安排','studySetup','','primary')));
}
Object.assign(actions,{
  studySetup,studyHistory,
  studyNew(){
    templateEditor(null,true);
    const f=currentSheet().form;
    $('input[name=type][value=study]',f).click();
  }
});
