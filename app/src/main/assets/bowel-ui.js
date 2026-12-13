'use strict';
// Diary input and review. The human-readable labels are shared with import validation.
const B=window.DayBowel;
const bowelForms=[
  '',
  '<circle cx="10" cy="14" r="4"/><circle cx="19" cy="8" r="3.5"/><circle cx="23" cy="18" r="3.7"/><circle cx="33" cy="10" r="4.5"/><circle cx="42" cy="17" r="3"/>',
  '<path d="M5 17Q4 12 9 11Q10 6 16 8Q19 3 26 6Q31 3 36 7Q42 6 44 11Q50 15 45 20Q42 23 37 20Q32 21 28 17Q24 21 19 18Q15 22 12 20Q6 23 5 17Z"/><path d="M15 9q4 2 2 5m10-7q3 2 2 5m9-2q-3 2-2 5" fill="none" stroke="#fff" stroke-width="1.3"/>',
  '<path d="M5 16Q5 11 17 7T40 8Q48 11 47 17Q46 22 39 20Q26 14 14 20Q5 23 5 16Z"/><path d="m14 8 3 4-2 3m14-10-3 5 2 2m7 5 2-4-2-2" stroke="#fff" fill="none" stroke-width="1.5"/>',
  '<path d="M5 15C7 9 15 12 21 10S34 3 41 6C49 9 48 17 40 17C31 17 24 24 13 21C8 20 4 19 5 15Z"/>',
  '<path d="M4 9Q6 4 14 6Q21 7 18 12Q16 17 8 15Q2 14 4 9ZM21 16Q22 10 30 12Q38 14 33 20Q31 23 24 22Q19 21 21 16ZM34 8Q36 4 44 6Q51 9 47 13Q41 17 36 13Q33 11 34 8Z"/>',
  '<path d="m6 17 2-4-3-3 6-1 3-4 5 3 6-4 5 3-1 5 7-2 3-4 5 4-1 3 5 3-5 1-2 4-6-2-4 4-8-3-4 2-5-4-5 3z"/><circle cx="6" cy="6" r="1.6"/><circle cx="46" cy="5" r="1.2"/>',
  '<path d="M4 10q5 4 11 0t11 0 11 0 11 0M4 17q5 4 11 0t11 0 11 0 11 0" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round"/>'
];
const bowelSketch=n=>`<svg class="b-sketch" viewBox="0 0 52 27" fill="currentColor" aria-hidden="true">${bowelForms[n]||''}</svg>`;
const bowelBanana=`<svg aria-hidden="true" viewBox="0 0 32 26" width="26" height="23" fill="none" stroke-linejoin="round" stroke-linecap="round"><path d="M23 3h4v5c5 14-16 20-24 9l1-2c10 4 19-2 19-8Z" stroke="#977027" fill="#f5ce64" stroke-width="1.5"/><path d="M5 17c9 5 20-1 20-9" stroke="#b38327" stroke-width="1.2"/></svg>`;
const bowelDot=color=>`<i class="b-dot" style="background:${B.swatch[color]}"></i>`;
const bowelCount=rows=>rows.length?'排便 '+rows.length+' 次':'已记未排便';
function bowelDateRow(date){
  if(!B.observed(db,date))return '';
  const items=B.list(db,date).slice().sort(B.byTime);
  return row('bowel','排便记录',items.length?items.length+' 次 · 最近 '+items[0].time:'当天未排便','bowelDay',date,'sand');
}
function bowelWarning(alert,prefix=''){
  return alert?`<div class="b-danger" role="alert"><b>${I('info',18)}${esc(prefix+alert.label)}</b><p>${esc(alert.why)}。${esc(alert.message)}</p></div>`:'';
}
function bowelGroup(key,entry,cols=3,tip=''){
  const graphic=key==='shape',color=key==='color';
  const opts=Object.entries(B.choices[key]).map(([value,label])=>{
    const content=graphic?`${bowelSketch(value)}<b>${value} 型</b><small>${label}</small>`:
      (color?bowelDot(value):'')+esc(label);
    return `<label><input type="radio" name="${key}" value="${value}" ${entry[key]===value?'checked':''}><span>${content}</span></label>`;
  }).join('');
  return `<div class="b-field" data-part="${key}" role="group" aria-label="${B.names[key]}">
    <div class="b-label"><b>${key==='amount'?bowelBanana:''}${B.names[key]}</b>${tip?`<small>${tip}</small>`:''}
      ${button('清除','bowelClear',key,'b-clear','','清除'+B.names[key])}</div>
    <div class="chips b-grid b-${key}" style="--cols:${cols}">${opts}
      ${graphic?button(I('info',18)+'<small>看说明</small>','bowelHelp','shape','b-explain'):''}
    </div></div>`;
}
const bowelFastMinutes=[0,1,2,3,5,8,10,12,15,20,30];
function bowelDuration(value){
  const quick=bowelFastMinutes.includes(value),long=value!=null&&!quick;
  const choices=bowelFastMinutes.map(n=>`<label><input type="radio" name="fast" value="${n}" ${n===value?'checked':''}><span>${n||'＜1'}</span></label>`);
  const mins=Array.from({length:122},(_,i)=>`<option value="${i}" ${long&&value===i?'selected':''}>${B.duration(i)}</option>`);
  return `<div class="b-field" data-part="minutes" role="group" aria-label="排便时长">
    <div class="b-label"><b>排便时长</b><small>分钟</small>${button('清除','bowelClear','minutes','b-clear','','清除排便时长')}</div>
    <div class="chips b-grid b-minutes" style="--cols:4">${choices.join('')}
      <label class="b-other"><span aria-hidden="true">其他</span><select name="exact" aria-label="选择排便时长（分钟）"><option value="">未记录</option>${mins.join('')}</select></label>
    </div></div>`;
}
function bowelTimeQuick(form){
  const current=form.elements.date.value===C.today();
  const presets=current?[['0','现在'],['5','5 分钟前'],['10','10 分钟前'],['20','20 分钟前']]:
    [['07:00','07:00'],['09:00','09:00'],['13:00','13:00'],['20:00','20:00']];
  $('.b-preset',form).innerHTML=presets.map(([id,label])=>button(label,'bowelClock',id)).join('');
}
function bowelDraft(sheet){
  const {form,bowelId,source,bowel}=sheet;
  const date=form.elements.date.value,time=form.elements.time.value;
  const data=source?{values:bowel.edits,verify:[],carried:[]}:
    B.draft(db,date,time,bowel.mode,bowel.edits);
  return {...data,date,entry:{id:bowelId,time,...data.values}};
}
function bowelEditor(date,id){
  const edit=!!id,old=edit?B.find(db,date,id):null;
  if(edit&&!old)return toast('未找到原记录，请重新打开');
  const form=openSheet(edit?'修改排便记录':'记录排便',`
    <div class="two b-date">
      ${input('date','日期',date,'date','min="1900-01-01" max="'+C.today()+'" required')}
      ${input('time','开始时间',old?.time||C.stamp(),'time','required')}
    </div>
    <div class="b-preset"></div>
    <div class="b-source"></div>
    <div class="b-review"></div>
    <div class="b-tools"></div>
    <div class="b-actions">
      <div class="b-now" role="alert" aria-live="assertive"></div>
      <div class="flex">
        <div class="b-summary"></div>
        <button type="submit" class="primary">${edit?'保存修改':'确认并保存'}</button>
      </div>
    </div>`,()=>{
    const {date:dest,entry:value,verify}=bowelDraft(sheet);
    const save=()=>{
      if(commit(d=>B.save(d,dest,value,edit?date:''),{close:'all'}))bowelDetail(dest,value.id,true);
    };
    const duplicate=B.list(db,dest).some(v=>v.time===value.time&&v.id!==value.id);
    const carry=verify.map(k=>B.names[k]+' · '+B.title(k,value[k])).join('、');
    if(duplicate||carry){
      const text=(duplicate?'同一分钟已有一条记录，请确认这是另一次排便。':'')+
        (carry?'上次记录为「'+carry+'」。如果这次有变化，请返回修改。若目前有不适，请优先处理就医提示。':'');
      confirmAction(carry?'这次也有这些情况吗？':'这个时间已有记录',text,save,carry?'本次也有，保存':'仍然保存');
    }else save();
  },'b-editor');
  const sheet=currentSheet();
  sheet.bowelId=old?.id||'b_'+C.uid();
  sheet.source=edit?date:'';
  sheet.bowel={mode:'last',edits:edit?Object.fromEntries(B.fields.filter(k=>old[k]!=null).map(k=>[k,old[k]])):{}};
  form.onchange=()=>{bowelTimeQuick(form);bowelRefresh();};
  bowelTimeQuick(form);
  bowelRefresh();
}
function bowelCard(k,v,review){
  const show=v!=null;
  const icon=!show?'':k==='shape'?bowelSketch(v):k==='color'?bowelDot(v):'';
  const label=(k==='shape'&&show?v+' 型 · ':'')+B.title(k,v);
  const warn=review||B.signal({[k]:v})||k==='minutes'&&v>10||k==='pain'&&v&&v!=='none';
  return button(`<span><small>${B.names[k]}${review?' · 请核对':''}</small><b>${icon}${esc(label)}</b></span>${arrow(15)}`,
    'bowelPick',k,'b-item'+(warn?' b-care':'')+(!show?' b-unknown':''),'','修改'+B.names[k]+'，'+label);
}
function bowelRefresh(){
  const sheet=currentSheet(),{form,source,bowel}=sheet;
  form.elements.date.max=C.today();
  const {date,entry,prior,verify,carried}=bowelDraft(sheet);
  const n=B.fields.filter(k=>entry[k]!=null).length;
  const valid=C.validDate(date)&&date<=C.today(),clock=C.validTime(entry.time);
  const alert=(valid&&clock?B.preview(db,date,entry,source).item.alert:null)||B.signal(entry);
  const filled=Object.keys(bowel.edits).length;
  const from=source?'原记录':bowel.mode==='blank'?'手动选择':
    bowel.mode==='last'&&prior?'沿用 '+prior.date.slice(5).replace('-','/')+' '+prior.entry.time:'常见示例';
  const note=source?'只修改有变化的项':bowel.mode==='blank'?'没留意的可留空':
    prior&&bowel.mode==='last'&&filled+carried.length<B.fields.length?'未填项用示例补齐':'点选有变化的项';
  $('.b-source',form).innerHTML=`<b>${esc(from)}</b><small>${note}</small>`;
  const order=['minutes','shape','color','amount','odor','effort','feeling','pain','blood','sign'];
  $('.b-review',form).innerHTML=order.map(k=>bowelCard(k,entry[k],verify.includes(k))).join('');
  const modeButtons=source?'':(prior&&(bowel.mode!=='last'||filled)?button('恢复上次','bowelMode','last'):'')+
    (prior&&bowel.mode==='last'||bowel.mode==='blank'||filled?button('用常见值','bowelMode','usual'):'')+
    (n?button('全部清空','bowelMode','blank'):'');
  $('.b-tools',form).innerHTML=modeButtons+linkBtn('记录说明','bowelHelp');
  $('.b-now',form).innerHTML=alert?`<b>${esc(alert.label)} · ${esc(alert.why)}</b><span>${alert.level===3?'若正在发生，请立即前往急诊或拨打当地急救电话。':'若正在发生，请及时就医，切勿等待评分。'}</span>`:'';
  const absence=valid&&!source&&!B.list(db,date).length;
  const duration=entry.minutes;
  const message=alert?'本次不评分':verify.length?'请核对上次的不适':duration>10?'超过 10 分钟，别硬挤':
    !n?'至少选一项':B.comfort(entry).missing.length?'可保存，暂不评分':'请核对本次情况';
  $('.b-summary',form).innerHTML=`<b>${message}</b>`+(absence?(B.observed(db,date)?
    button('已记未排便 · 查看','bowelDay',date,'text-button'):
    button('这天未排便','bowelNone',date,'text-button')):'');
}
function bowelPick(k){
  if(!B.fields.includes(k))return;
  const parent=currentSheet(),{entry}=bowelDraft(parent);
  const cols={shape:4,feeling:2,pain:2,blood:2,sign:2};
  const tip={shape:'布里斯托分型',amount:'以一根中等香蕉为参考',sign:'如有多种，选最严重的一项'};
  const group=k==='minutes'?bowelDuration(entry.minutes):bowelGroup(k,entry,cols[k]||3,tip[k]||'');
  const help=k==='minutes'?'按实际情况估计。不必赶时间，也不要久坐或屏气用力。':
    k==='amount'?'香蕉仅用于大致对照，没有统一的理想量。':'点一项即可返回，没留意到可清除。';
  const form=openSheet('选择'+B.names[k],group+'<p class="caption">'+help+'</p>',null,'b-choice-sheet');
  const sheet=currentSheet();
  sheet.selectValue=value=>{
    if(sheet!==currentSheet())return;
    if(value==null&&parent.source)delete parent.bowel.edits[k];
    else parent.bowel.edits[k]=value;
    closeSheet();
    bowelRefresh();
    $('.b-item[data-v="'+k+'"]',parent.form)?.focus({preventScroll:true});
  };
  form.onclick=e=>{
    if(e.target.type==='radio')sheet.selectValue(k==='minutes'?Number(e.target.value):e.target.value);
  };
  form.onchange=e=>{
    if(e.target.name==='exact')sheet.selectValue(e.target.value===''?null:Number(e.target.value));
  };
}
function bowelScore(item){
  const {score,alert}=item;
  if(alert)return bowelWarning(alert)+`<p class="caption">本次暂不评分。请优先处理上述情况。</p>`;
  const head=`<div class="flex"><b>本次舒适度</b>${linkBtn('计分说明','bowelHelp')}</div>`;
  if(score.value==null)return `<div class="b-result">${head}<p>暂未评分</p><small>还需确认${score.missing.join('、')}。「说不清」或未观察的内容可以保留，照样能回看记录。</small></div>`;
  return `<div class="b-result">${head}
    <div class="b-total"><strong>${score.value}</strong><small> / 100</small></div>
    <div class="b-points">${score.parts.map(p=>`<div><span>${B.names[p.key]}</span><b>${p.points}<small> / ${p.max}</small></b><i><i style="width:${100*p.points/p.max}%"></i></i></div>`).join('')}</div>
    <div class="b-time-cost${score.cost?' long':''}"><span>${score.cost==null?'未记录时长 · 仅按四项计算':B.duration(item.entry.minutes)+' · 时长调整'}</span><b>${score.cost?'−'+score.cost+' 分':score.cost===0?'不扣分':'—'}</b></div>
    <small>${score.cost?'四项合计 '+score.base+' 分。':''}只供个人对照。高分也不能排除健康问题。</small>
  </div>`;
}
function bowelNotes(entry,stats){
  return `<div class="b-notes"><b>${I('leaf',17)}结合这次和近 7 天的建议</b>
    ${B.tips(entry,stats).map(t=>`<p>${esc(t)}</p>`).join('')}</div>`;
}
function bowelDetail(date,id,saved=false){
  const report=B.reviewDay(db,date),item=report.items.find(r=>r.entry.id===id);
  if(!item)return toast('找不到这条记录');
  const v=item.entry;
  // A backdated edit can be the event that changes the next day's rolling 24-hour total.
  const follow=saved?[1,2].map(n=>B.reviewDay(db,C.shift(date,n))).find(day=>day.cluster):null;
  const context=!item.alert&&report.alert?report:follow;
  const values=B.fields.filter(key=>v[key]!=null).map(key=>{
    const icon=key==='shape'?bowelSketch(v.shape)+v.shape+' 型 · ':key==='color'?bowelDot(v.color):'';
    return `<div><dt>${B.names[key]}</dt><dd>${icon}${esc(B.title(key,v[key]))}</dd></div>`;
  }).join('');
  openSheet(saved?'已保存排便记录':'排便详情',`<div class="b-head"><b>${date} · ${v.time}</b>${linkBtn('修改','bowelEdit',date,id)}</div>
    ${context?bowelWarning(context.alert,C.shortDay(context.date)+' 其他记录 · '):''}
    ${context&&!item.alert?'<p class="caption">请先留意其他记录的提示。下面的舒适度只描述这一条记录。</p>':''}
    ${bowelScore(item)}
    ${item.alert||context?'':bowelNotes(v,report.stats)}
    <dl class="b-values">${values}</dl>
    <div class="bottom-actions">
      ${button(I('trash',17)+'删除','bowelRemove',date,'b-delete',id)}
      ${button('查看排便趋势','bowelOverview',date,'secondary grow')}
      ${button('完成','back','','primary')}
    </div>`,null,'b-details');
}
function bowelHelp(key){
  const shapes=`<div class="b-guide">${Object.entries(B.choices.shape).map(([k,name])=>
    `<div>${bowelSketch(k)}<b>${k} 型</b>${name}</div>`).join('')}</div>
    <p class="intro">按最接近的外观选。1–2 型偏硬，3–4 型成形，5 型柔软，6–7 型偏稀。单次形状不能诊断便秘或腹泻。</p>`;
  const guide=`<div class="reading"><b>怎样记录</b><p>新记录默认用当前时间，其他项目沿用该时间前最近一次的选项。上次没记的项目用常见示例补齐。5 分钟、4 型、棕褐色、约一根等是方便点选的示例，时长和量没有统一的最佳值。</p><p>点要修改的项即可，没留意的可以清除。改日期和时间时只更新尚未调整的项目。全部核对后再保存。</p></div>
    <div class="reading"><b>舒适度怎么算</b><p>这是日循自定的个人回顾分数，没有经过临床验证。形状、用力程度、排后感受和疼痛都明确才相加，再按时长调整。颜色、气味、量和次数不加减分。出现需就医的提示时优先提示，不给本次打分。</p></div>
    <div class="b-formula">${Object.entries(B.pointTable).map(([key,table])=>`<div><b>${B.names[key]} · 满分 ${B.maxima[key]}</b><p>${Object.entries(table).map(([v,n])=>(key==='shape'?v+' 型':B.title(key,v))+' '+n+' 分').join('，')}</p></div>`).join('')}</div>
    <div class="reading"><b>时长如何影响分数</b><p>10 分钟以内不扣分，11–15 分钟减 5 分，16–20 分钟减 10 分，超过 20 分钟减 15 分，最低 0 分。没有记录时长时只计算原来的四项。历史记录按同一规则重新显示。</p><p>不必抢时间。坐了约 10 分钟还不顺利，就先起来活动，等有便意再试。分档是日循的提醒规则，不是医学分界线。</p></div>
    <div class="reading"><b>时间与趋势</b><p>同一天可记多次。只有选过「这天未排便」才显示零次。有就医提示的日期不计入舒适度趋势和均值。记录天数不代表每天都记全了。看均值时也要看样本数。开放区间（不到 1 分钟、超过 120 分钟）不进入时长均值。</p></div>`;
  openSheet(key==='shape'?'七种形状':'排便记录说明',`${key==='shape'?'':guide}
    ${shapes}
    <div class="b-danger"><b>出现不适，先就医</b><p>大量或持续出血、黑黏柏油样便、剧烈腹痛、晕厥或腹胀且完全无法排气，请立即急诊。其他便血、红便、黑便、灰白便、高热、脱水、持续腹痛、频繁呕吐或腹泻超过 2 天，请立即联系医生。提示无法覆盖所有情况。</p></div>
    <p class="caption">面向成人日常记录。形状参考布里斯托大便分类法，提示参考美国 NIDDK、英国 NHS 和梅奥诊所的患者教育资料。分值仅供个人对照，不能诊断、排除疾病或替代就医。</p>
    ${button('知道了','back','','primary block')}`);
}
function bowelAbsence(date,marked){
  const msg=marked?'把 '+date+' 标为未排便？之后补记这一天的排便，会自动取代零次标记。若剧痛、呕吐或腹胀且完全不排气，请立即就医。':
    '撤销 '+date+' 的未排便标记后，这一天会恢复为未记录。';
  confirmAction(marked?'这天未排便':'撤销标记',msg,()=>{
    if(commit(d=>B.mark(d,date,marked),{close:'all',undo:!marked,message:marked?'':'已撤销未排便标记'})&&marked)bowelDay(date);
  },marked?'确认未排便':'撤销标记');
}
Object.assign(actions,{
  bowelAdd:v=>bowelEditor(v||dateNow),
  bowelEdit:(v,k)=>bowelEditor(v,k),
  bowelClock(v){
    const {form}=currentSheet();
    if(C.validTime(v))form.elements.time.value=v;
    else{
      const time=new Date(Date.now()-Number(v)*60000);
      form.elements.date.value=C.iso(time);
      form.elements.time.value=C.pad(time.getHours())+':'+C.pad(time.getMinutes());
    }
    bowelTimeQuick(form);bowelRefresh();
  },
  bowelPick,
  bowelMode(v){
    currentSheet().bowel={mode:v,edits:{}};
    bowelRefresh();
  },
  bowelClear(){currentSheet().selectValue(null);},
  bowelDetail:(v,k)=>bowelDetail(v,k),
  bowelHelp,
  bowelRemove(date,id){
    const entry=B.find(db,date,id);
    if(entry)confirmAction('删除这次记录？',date+' '+entry.time+' 的排便记录将被删除。其他记录不变。',
      ()=>commit(d=>B.remove(d,date,id),{close:'all',undo:true,message:'已删除排便记录'}),'删除',true);
  },
  bowelNone:v=>bowelAbsence(v,true),
  bowelUnmark:v=>bowelAbsence(v,false)
});
