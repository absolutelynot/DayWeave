'use strict';
const feelings=[['easy','轻松'],['fine','适中'],['hard','吃力'],['pain','不适']];
const walkNumbers={minutes:['实际时长','分钟',1,1440],hr:['参考心率','次/分',25,260]};
const defaultFinish={close:'all',message:'打卡成功',undo:true};
function toggleTask(t) {
  if(!t||!canLog()) return;
  if(t.status!=='open') {
    const reset=t.archived || (!t.entry.note && !t.entry.workout && !t.entry.minutes && !t.entry.choice &&
      !(t.entry.foods||[]).length)?null:{status:'open',timerEnd:undefined,timerLeft:undefined};
    record(t,reset,{message:t.status==='skip'?'已恢复安排':t.archived?'已移除记录':'已撤销打卡',undo:true});
  } else if(['life','meal','rest'].includes(t.type)) {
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
  return `<div class="task-banner">${taskBadge(t)}<div><b>${asDate(day)} · ${t.time}</b><p>${esc(t.hint||C.types[t.type][0])}</p></div></div>`;
}
function openTask(t) {
  if(!t)return;
  if(day>dateNow) {
    openSheet(t.title,taskHead(t)+hint('到了当天就能打卡。你可以先调整这项安排。','calendar')+
      (t.type==='gym'?button('预览动作','preview',day,'secondary block',t.id):'')+taskActions(t));
    return;
  }
  if(t.type==='weigh'||t.type==='tape') return measureSheet(day,t);
  if(t.type==='gym') return gymSheet(t);
  if(t.type==='meal') return mealSheet(t);
  if(t.type==='walk'||t.type==='aerobic') return walkSheet(t);
  const feedback=t.type==='rest'?hint('昨天有力量练习或不适反馈。今天留给恢复，感觉良好时可以轻松活动；如果仍有不适，就休息。','wind'):'';
  openSheet(t.title,taskHead(t)+feedback+area('note','记录感受（选填）',t.entry.note,'今天怎么样？')+taskFoot(t),
    f=>record(t,{status:'done',note:textValue(f,'note')},defaultFinish));
}
function mealSheet(t) {
  const e=t.entry, options=C.meals[t.slot||'main'];
  const match=options.find(([s])=>s===e.choice);
  const form=openSheet(t.title,taskHead(t)+`
    <div class="control"><span>点餐灵感 · 点选查看搭配</span>
      ${chips('choice',options.map(([s])=>[s,s]).concat([['','其他']]),e.choice||'')}
      <p class="suggestion" id="food-note">${esc((match||options[0])[1])}</p></div>
    <div class="control"><span>吃了哪些（可多选）</span>
      ${chips('foods',['主食','蔬菜','肉蛋豆','奶类','水果'].map(x=>[x,x]),e.foods||[],true)}</div>
    ${area('note','实际吃了什么（选填）',e.note,'例如，青椒肉丝、米饭和一份青菜')}
    ${taskFoot(t)}`,f=>{
      const choice=textValue(f,'choice');
      record(t,{status:'done',foods:many(f,'foods'),choice,note:textValue(f,'note')},defaultFinish);
    });
  form.addEventListener('change',()=>{
    const selected=options.find(([s])=>s===textValue(form,'choice'));
    $('#food-note',form).textContent=selected?selected[1]:'按实际吃的记录即可。';
  });
}
function walkSheet(t) {
  const e=t.entry, walking=t.type==='walk';
  const minutes=walking?C.walkTarget(db,day):(t.minutes||20);
  const form=openSheet(t.title,taskHead(t)+hint(walking?'先慢走，能说话但不太能唱歌可作为中等强度参考。根据体感调整，心率仅作记录。':'选择喜欢的活动，按体感调整时长和强度。','heart')+
    ((day===dateNow && t.status==='open')||e.activity?'<div id="cardio-clock"></div>':'')+
    (walking?poseArt('walk'):'')+
    `<div class="two">${numeric('minutes',walkNumbers.minutes,e.minutes,'1')}${numeric('hr',walkNumbers.hr,e.hr,'1')}</div>
     ${button('填入计划时长 '+minutes+' 分钟','fillMinutes',minutes,'inline')}
     ${walking?input('pace','平均配速 · 分钟和秒 / 公里（选填）',e.pace,'text','maxlength="5" placeholder="例如 11:20"'):''}
     <div class="control"><span>这次感觉如何？</span>${chips('feel',feelings,e.feel||'')}</div>
     <div id="walk-response"></div>
     ${area('note','活动与感受（选填）',e.note,'做了什么，呼吸和身体感觉如何？')}
     ${taskFoot(t)}`,f=>{
      const numbers=readNumbers(f,walkNumbers), pace=textValue(f,'pace').replace('：',':');
      if(!numbers.minutes)throw new Error('请填入实际运动时长');
      if(pace && !C.validPace(pace))throw new Error('配速请按 分:秒 填写，秒数小于 60');
      const active=currentSheet().cardio && currentSheet().cardio.timer;
      if(record(t,{status:'done',activity:undefined,hr:undefined,pace:pace||undefined,...numbers,feel:textValue(f,'feel'),note:textValue(f,'note')},defaultFinish) && active)cancelCues();
    });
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
function openTest(date=day) {
  if(date>dateNow)return;
  const t=C.dayData(db,date).test||{};
  const fields=(...keys)=>'<div class="two">'+keys.map(k=>numeric(k,C.testFields[k],t[k],'1')).join('')+'</div>';
  openSheet('体能测试',`<div class="flex form-date"><b>${date} · ${C.weekName(date)}</b>${linkBtn('换日期','testDate',date)}</div>
    ${hint('可以只记已测项目。以动作稳定为先，出现不适就停。不同次测试尽量保持相同条件。','target','lilac')}
    ${button(I('photos',16)+' 查看测试动作图解','testPoses','','inline')}
    <h3>上肢与深蹲</h3>${fields('pull','push','squat','squatHR')}
    ${area('squatNote','深蹲感受',t.squatNote)}
    <h3>臀桥与核心</h3>${fields('bridgeL','bridgeR')}
    ${toggle('unstable','骨盆不稳或腿后侧过度发力',t.unstable)}
    ${area('bridgeNote','左右侧感受',t.bridgeNote)}
    ${fields('plank','plankHR')}
    ${toggle('backTired','支撑时腰累或动作不稳',t.backTired)}
    ${area('plankNote','平板支撑感受',t.plankNote)}
    <h3>快走</h3>${fields('walkMinutes','walkHR')}
    <div class="two">${input('walkStart','开始时间',t.walkStart,'time')+input('pace','平均配速 / 公里',t.pace,'text','maxlength="5" placeholder="分:秒"')}</div>
    ${area('walkNote','步行感受',t.walkNote)}
    <h3>测试条件</h3>${fields('interval')}
    ${area('notes','其他说明',t.notes)}
    ${hint('测试中的快走时长会计入有氧统计。同一次快走请只记录一处。','info')}
    ${submit('保存测试',Object.keys(t).length?button('删除','deleteTest',date,'secondary red'):'')}`, f=>{
      const value=readNumbers(f,C.testFields);
      value.unstable=checked(f,'unstable'); value.backTired=checked(f,'backTired');
      copyTextFields(value,f,['squatNote','bridgeNote','plankNote','walkNote','notes','walkStart','pace']);
      if(value.pace){value.pace=value.pace.replace('：',':');if(!C.validPace(value.pace))throw new Error('请检查平均配速，格式为 分:秒');}
      S.validateTest(value);
      commit(d=>{C.ensureDay(d,date).test=value;},{close:'all',reward:true,message:'测试已保存，建议已更新',undo:true});
    });
}
function listTests(){
  const dates=C.recordDays(db,dateNow).filter(d=>db.days[d].test);
  openSheet('体能测试',button(I('plus',18)+' 记录测试','datedTest',dateNow,'primary block')+
    dates.map(d=>{
      const t=db.days[d].test;
      const title=['pull','push','squat','plank','walkMinutes'].filter(k=>t[k]!=null).map(k=>C.testFields[k][0]+' '+t[k]+C.testFields[k][1]).join(' · ');
      return row('target',d,title||'查看详情','datedTest',d,'lilac');
    }).join('')+hint('点击日期查看或修改测试。记录只用来调整起步难度和下次建议。','info'));
}
Object.assign(actions,{
  measure:()=>measureSheet(day),measureHelp,measureDate:d=>changeRecordDate(d,'measure'),
  testDate:d=>changeRecordDate(d,'test'),memo:memoSheet,test:()=>openTest(),tests:listTests,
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
