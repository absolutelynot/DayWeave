'use strict';
const feelings=[['easy','轻松'],['fine','适中'],['hard','吃力'],['pain','不适']];
const walkNumbers={minutes:['实际时长','分钟',1,1440],hr:['参考心率','次/分',25,260]};
const defaultFinish={close:'all',message:'打卡成功',undo:true};
function toggleTask(t) {
  if(!t||!canLog()) return;
  if(t.status!=='open') {
    const reset=t.archived || (!t.entry.amount && !t.entry.plate && !t.entry.note && !t.entry.workout && !t.entry.minutes && !t.entry.choice &&
      !(t.entry.foods||[]).length)?null:{status:'open',timerEnd:undefined,timerLeft:undefined};
    record(t,reset,{message:t.status==='skip'?'已恢复安排':t.archived?'已移除记录':'已撤销打卡',undo:true});
  } else if(['life','meal','rest','study'].includes(t.type)) {
    record(t,{status:'done'},{message:'已完成 · '+t.title,undo:true});
  } else openTask(t);
}
function taskActions(t) {
  const r=db.routines.find(r=>r.id===t.id && C.active(r,day));
  const edit=r && (!r.until || r.until>=dateNow)?button(I('edit',16)+' 编辑日程','editRule',r.id,'inline',r.from):'';
  const remove=t.entry.kind && t.archived?button('删除记录','removeEntry',t.id,'inline red'):'';
  return `<div class="task-actions">${edit}${remove}</div>`;
}
function taskFoot(t,title='完成打卡') {
  return taskActions(t)+submit(t.status==='done'?'保存修改':title,t.archived?'':
    button(t.status==='skip'?'取消跳过':t.status==='done'?'撤销打卡':'跳过','skip',t.id,'secondary'));
}
function taskHead(t) {
  return `<div class="task-banner">${taskBadge(t)}<div><b>${asDate(day)} · ${esc(t.withTitle?'随 '+t.withTitle:studyHeader(t))}</b><p>${esc(t.hint||C.types[t.type][0])}</p></div></div>`;
}
function openTask(t) {
  if(!t)return;
  if(day>dateNow) {
    openSheet(t.title,taskHead(t)+hint('到了当天就能打卡。你可以先调整这项安排。','calendar')+
      (t.type==='gym'?button('预览动作','preview',day,'secondary block',t.id):'')+taskActions(t));
    return;
  }
  if(t.type==='weigh'||t.type==='tape') return measureSheet(day,t);
  if(t.type==='study') return studyDetail(t);
  if(t.type==='gym') return gymSheet(t);
  if(t.type==='meal') return mealSheet(t);
  if(t.type==='walk'||t.type==='aerobic') return walkSheet(t);
  const feedback=t.type==='rest'?hint('昨天有力量练习或不适反馈。今天留给恢复，感觉良好时可以轻松活动；如果仍有不适，就休息。','wind'):'';
  openSheet(t.title,taskHead(t)+feedback+area('note','记录感受（选填）',t.entry.note,'今天怎么样？')+taskFoot(t),
    f=>record(t,{status:'done',note:textValue(f,'note')},defaultFinish));
}
function walkSheet(t) {
  const e=t.entry, walking=t.type==='walk';
  if(e.wear)return activityForm({date:day,id:t.id,data:e.wear,note:e.note,feel:e.feel});
  const minutes=walking?C.walkTarget(db,day):(t.minutes||20);
  const form=openSheet(t.title,taskHead(t)+hint(walking?'先慢走，能说话但不太能唱歌可作为中等强度参考。根据体感调整，心率仅作记录。':'选择喜欢的活动，按体感调整时长和强度。','heart')+
    (walking?'':`<div class="control w-sports"><span>运动类型</span>${chips('cardioSport',Object.entries(Act.sports).filter(([k])=>k!=='walk'),'other')}</div>`)+
    (!e.activity?`<div class="w-links">${row('scan','使用华为运动截图','核对运动类型、时长、心率等数据','watchScan','','blue')}${button('手动补充详细数据','activityManual',walking?'walk':'','inline')}</div>`:'')+
    ((day===dateNow && t.status==='open')||e.activity?'<div id="cardio-clock"></div>':'')+
    (walking?poseArt('walk'):'')+
    `<div class="two">${numeric('minutes',walkNumbers.minutes,e.minutes,'1')}${numeric('hr',walkNumbers.hr,e.hr,'1')}</div>
     ${button('填入计划时长 '+minutes+' 分钟','fillMinutes',minutes,'inline')}
     ${walking?paceField('平均配速（选填）',e.pace):''}
     <div class="control"><span>这次感觉如何？</span>${chips('feel',feelings,e.feel||'')}</div>
     <div id="walk-response"></div>
     ${area('note','活动与感受（选填）',e.note,'做了什么，呼吸和身体感觉如何？')}
     ${taskFoot(t)}`,f=>{
      const numbers=readNumbers(f,walkNumbers), pace=textValue(f,'pace').replace('：',':');
      if(!numbers.minutes)throw new Error('请填入实际运动时长');
      if(pace && !C.validPace(pace))throw new Error('配速请按 分:秒 填写，秒数小于 60');
      const active=currentSheet().cardio && currentSheet().cardio.timer;
      const sport=textValue(f,'cardioSport');
      const wear=walking?undefined:{sport,source:'manual',elapsed:numbers.minutes*60,...(numbers.hr?{hr:numbers.hr}:{})};
      if(record(t,{status:'done',activity:undefined,wear,hr:undefined,pace:pace||undefined,...numbers,feel:textValue(f,'feel'),note:textValue(f,'note')},defaultFinish) && active)cancelCues();
    });
  currentSheet().quantityContext={date:day,kind:t.type};
  if($('#cardio-clock',form)) {
    currentSheet().cardio={task:t,minutes,timer:e.activity};
    drawCardio();
    if(e.activity && !e.activity.paused)armCardio(e.activity);
  }
  form.addEventListener('change',()=>{
    const feeling=textValue(form,'feel');
    $('#walk-response',form).innerHTML=feeling==='pain'?hint('先停下来休息，不要勉强继续。若不适持续，请及时咨询专业人士。','info','sand'):
      feeling==='hard'?hint('下次放慢脚步，也可以缩短时长。','leaf'):'';
  });
}
function memoSheet() {
  if(!canLog())return;
  openSheet(asDate(day)+' · 感受',area('memo','当天小记',C.dayData(db,day).memo,'睡得好吗？今天的运动感觉如何？',1000)+
    submit('保存'),form=>{
      const memo=textValue(form,'memo');
      commit(d=>{const data=C.ensureDay(d,day); if(memo)data.memo=memo;else delete data.memo;},
        {close:'all',message:memo?'已保存感受':'已清空感受',undo:true});
    });
}
function changeRecordDate(date,which){
  openSheet('选择记录日期',input('date','日期',date,'date','min="1900-01-01" max="'+dateNow+'" required')+
    hint('切换日期会载入那天已保存的内容。当前未保存的输入将丢弃。','calendar')+submit('切换日期'),
    form=>{
      const value=textValue(form,'date');
      if(!C.validDate(value)||value>dateNow) throw new Error('请选择有效的过去日期或今天');
      closeAll(); day=value; render(true);
      if(which==='measure')measureSheet(value);else openTest(value);
    });
}
Object.assign(actions,{
  measure:()=>measureSheet(day),measureHelp,measureDate:d=>changeRecordDate(d,'measure'),
  testDate:d=>changeRecordDate(d,'test'),memo:memoSheet,test:()=>openTest(),tests:()=>listTests(),
  fillMinutes(v){currentSheet().form.elements.minutes.value=v;},
  skip(id) {
    const t=currentTask(id);
    if(!t)return;
    const skip=t.status==='open';
    if(record(t,{status:skip?'skip':'open',timerEnd:undefined,timerLeft:undefined,activity:undefined,guide:undefined},
      {close:'all',message:skip?'已跳过这一项':'已恢复为待完成',undo:true}) && (t.entry.timerEnd||t.entry.guide||t.entry.activity))cancelCues();
  },
  removeEntry(id){confirmAction('删除这条记录？','只删除当天的这一次记录。',()=>{
    const t=currentTask(id);
    if(record(t,null,{close:'all',message:'已删除记录',undo:true}) && (t.entry.timerEnd||t.entry.guide||t.entry.activity))cancelCues();
  },'删除',true);},
  deleteMeasure(d){confirmAction('删除当天测量？','当天的体重、围度、体脂率和关联打卡会一同移除。',()=>{
    commit(next=>{const data=C.ensureDay(next,d);delete data.measure;
      for(const [id,e] of Object.entries(data.entries)) if(['weigh','tape'].includes(e.kind))delete data.entries[id];
    },{close:'all',message:'已删除测量',undo:true});
  },'删除',true);},
  deleteTest(d){confirmAction('删除这次测试？','训练建议将改用保留的最近一次测试。',()=>{
    commit(next=>{delete next.days[d].test;},{close:'all',message:'已删除测试',undo:true});
  },'删除',true);}
});
