'use strict';
const Assess=window.DayAssess;
function assessmentItem(id,t,date){
  const [name,,keys,rules]=Assess.choices[id];
  if(id==='walk'&&t.wear)return `<section class="a-item" data-item="walk">
    ${watchSummary({date,data:t.wear,test:true})}
    <input type="hidden" name="walkMinutes" value="${t.walkMinutes}">
    ${area('walkNote','步行感受',t.walkNote)}
    <p class="caption">已计入有氧时长。可在「记录 → 步行与跑步」编辑手表数据。</p></section>`;
  const fields=keys.map(k=>numeric(k,C.testFields[k],t[k],'1')).join('');
  const last=keys.map(k=>{
    const points=Assess.history(db,C.shift(date,-1),k),p=points[points.length-1];
    return p?C.shortDay(p.day)+' '+C.testFields[k][0]+' '+p.value+C.testFields[k][1]:'';
  }).filter(Boolean).join(' · ');
  let note='';
  if(id==='squat')note=area('squatNote','深蹲感受',t.squatNote);
  if(id==='single')note=toggle('unstable','骨盆不稳或腿后侧过度发力',t.unstable)+area('bridgeNote','左右侧感受',t.bridgeNote);
  if(id==='plank')note=toggle('backTired','支撑时腰累或动作不稳',t.backTired)+area('plankNote','平板支撑感受',t.plankNote);
  if(id==='walk')note=`<div class="two">${input('walkStart','开始时间',t.walkStart,'time')+paceField('平均配速',t.pace)}</div>`+
    area('walkNote','步行感受',t.walkNote)+hint('时长计入有氧统计。同一次快走只需记录一处。','walk');
  const timed=['plank','balance','chair30'].includes(id)&&date===dateNow;
  return `<section class="a-item" data-item="${id}">
    <div class="flex"><h3>${name}</h3><div>${timed?button(I('timer',16)+' 计时','assessTime',id,'inline'):''}${linkBtn('图解','assessPose',id)}</div></div>
    ${last?`<p class="a-before">上次 · ${esc(last)}</p>`:''}
    ${id==='chair30'||id==='deadbug'||id==='balance'?`<p class="caption">${rules}</p>`:''}
    <div class="${keys.length===2?'two':''}">${fields}</div>
    ${note?`<details class="a-feedback" ${((id==='walk'&&(t.walkStart||t.pace||t.walkNote||t.wear))||
      (id==='squat'&&t.squatNote)||(id==='single'&&(t.bridgeNote||t.unstable))||(id==='plank'&&(t.plankNote||t.backTired)))?'open':''}>
      <summary>${id==='walk'?'开始时间、配速与感受':'动作反馈与感受'}</summary>${note}</details>`:''}
    </section>`;
}
function showAssessment(form,requested){
  let kept=false;
  for(const el of $$('[data-item]',form)){
    const id=el.dataset.item,box=$('input[name="tests"][value="'+id+'"]',form);
    const filled=$$('input,textarea',el).some(v=>v.type==='checkbox'?v.checked:v.value.trim()||v.validity.badInput);
    if(!requested.includes(id)&&filled)kept=true;
    el.hidden=!(requested.includes(id)||filled);
    box.checked=!el.hidden;
  }
  if(kept)toast('已保留有数据的项目。清空这个项目后可以取消勾选。');
  $('.a-count',form).textContent='已选 '+many(form,'tests').length+' 项';
}
function openTest(date=day) {
  if(date>dateNow)return;
  const t=C.dayData(db,date).test||{},existing=Assess.included(t);
  const prior=Assess.fromPrevious(db,date),rec=Assess.suggest(db,date);
  const presets={recommend:rec.items,usual:Assess.usual,last:prior.items,custom:[],full:Assess.kinds};
  const initial=existing.length?existing:(prior.items.length?prior.items:rec.items);
  const form=openSheet('体能测试',`<div class="flex form-date"><b>${date} · ${C.weekName(date)}</b>${linkBtn('换日期','testDate',date)}</div>
    <div class="a-pick">
      <div class="flex"><b>这次测什么</b><small class="a-count"></small></div>
      <div class="a-presets">${button('推荐','assessSet','recommend','inline')}
        ${prior.items.length?button('复测上次','assessSet','last','inline'):''}
        ${button('原六项','assessSet','usual','inline')}${button('全选','assessSet','full','inline')}${button('清空选择','assessSet','custom','inline')}</div>
      ${Assess.sections.map(([group,...ids])=>`<div class="a-cats"><small>${group}</small>${chips('tests',ids.map(id=>[id,Assess.choices[id][0]]),initial,true)}</div>`).join('')}
    </div>
    <p class="caption a-caption">${rec.why?esc(rec.why)+'。':''}只填做过的项目，空白不计。尽量固定条件，姿势变形或不适就停。</p>
    ${Assess.kinds.map(id=>assessmentItem(id,t,date)).join('')}
    <details class="a-feedback" ${t.interval!=null||t.notes?'open':''}><summary>休息间隔与备注</summary>
       ${numeric('interval',C.testFields.interval,t.interval,'1')+area('notes','测试条件与其他说明',t.notes,'可记录台面高度、椅子高度、动作幅度等')}</details>
    ${submit('保存测试',Object.keys(t).length?button('删除','deleteTest',date,'secondary red'):'')}`, f=>{
      const value=readNumbers(f,C.testFields);
      if(!Assess.values.some(key=>value[key]!=null))throw Error('请至少填一项测试结果');
      if(value.bridgeL!=null||value.bridgeR!=null||checked(f,'unstable'))value.unstable=checked(f,'unstable');
      if(value.plank!=null||checked(f,'backTired'))value.backTired=checked(f,'backTired');
      copyTextFields(value,f,['squatNote','bridgeNote','plankNote','walkNote','notes','walkStart','pace']);
      if(value.pace){value.pace=value.pace.replace('：',':');if(!C.validPace(value.pace))throw Error('请按 分:秒 填写平均配速');}
      if(t.wear){
        value.wear=C.clone(t.wear);
        for(const k of ['walkStart','walkHR','pace'])if(t[k]!=null)value[k]=t[k];
      }
      S.validateTest(value);
      commit(d=>{C.ensureDay(d,date).test=value;},{close:'all',reward:true,message:'测试已保存',undo:true});
    },'a-test');
  currentSheet().quantityContext={date,kind:'test'};
  currentSheet().presets=presets;
  form.addEventListener('change',e=>{if(e.target.name==='tests')showAssessment(form,many(form,'tests'));});
  showAssessment(form,initial);
}
function assessPlot(form){
  const key=textValue(form,'measureKey'),points=Assess.history(db,dateNow,key),box=$('.a-plot',form);
  if(!box||!points.length)return;
  const first=points[0],end=points[points.length-1],unit=C.testFields[key][1],diff=end.value-first.value;
  box.innerHTML=`<div class="chart-value"><strong>${end.value}</strong><span>${unit}</span><small>${C.shortDay(end.day)} · 最近一次</small></div>
    ${lineGraph(points)}
    ${points.length>1?`<div class="chart-footer"><span>首次 <b>${first.value} ${unit}</b></span><span>首末变化 <b>${diff>0?'+':''}${diff} ${unit}</b></span></div>`:'<p class="caption">下次再测同一项，就能看到变化。</p>'}
    <details class="a-feedback"><summary>查看这项的 ${points.length} 次测试</summary>${points.reverse().map(p=>row('target',p.day,p.value+' '+unit,'datedTest',p.day,'lilac')).join('')}</details>`;
}
function listTests(){
  const dates=C.recordDays(db,dateNow).filter(d=>db.days[d].test);
  const keys=Assess.values.filter(k=>dates.some(d=>db.days[d].test[k]!=null));
  const form=openSheet('体能测试',button(I('plus',18)+' 记录测试','datedTest',dateNow,'primary block')+
    row('stats','国民体测对照','查看同龄均值，记录已有的标准化测定结果','normBook')+
    (keys.length?`<h3>单项变化</h3><label class="field"><select name="measureKey" aria-label="选择测试项目">
      ${keys.map(k=>`<option value="${k}">${C.testFields[k][0]}</option>`).join('')}</select></label><div class="a-plot"></div>`:'')+
    `${sub('测试历史',linkBtn('全部图解','testPoses'))}`+
    (dates.length?dates.map(d=>row('target',d,Assess.summary(db.days[d].test)||'查看详情','datedTest',d,'lilac')).join(''):
      empty('target','从一两项开始','任选上肢、下肢、平衡、核心或快走。下次可以直接复测。'))+
    hint('建议在类似条件下比较同一项。原有力量测试仍可用于起步建议。可比测试的稳定进步也计入成长等级的能力条件。','info'));
  if(keys.length){form.onchange=()=>assessPlot(form);assessPlot(form);}
}
function assessIllustration(id){
  const [name,pose,,rules]=Assess.choices[id];
  const move=Moves.get(pose);
  return `<div class="reading"><b>${name}</b>${poseArt(pose)}<p>${rules}</p>${move?`<p>主要发力 · ${esc(move.primary)}</p>`:''}</div>`;
}
function assessTimer(id){
  const [name,,keys,rules]=Assess.choices[id],owner=currentSheet(),fixed=id==='chair30',limited=id!=='plank';
  const cap=limited?30:7200;
  const f=openSheet(name+' · 计时',`<div class="a-clock">
    ${poseArt(Assess.choices[id][1])}<p class="caption">${rules}</p>
    ${keys.length>1?chips('side',keys.map(k=>[k,C.testFields[k][0]]),keys.find(k=>!textValue(owner.form,k))||keys[0]):''}
    <span class="a-phase">准备 3 秒后开始</span><b class="a-elapsed">${fixed?'00:30':'00:00'}</b>
    ${button('开始计时','assessStart','','primary block')}${button('结束','assessStop','','secondary block')}
    ${button('','assessFill','','primary block')}
    <p class="caption">保持此页在前台。可以提前结束，不需要坚持到上限。</p></div>`);
  const view=currentSheet(),start=$('[data-a="assessStart"]',f),stop=$('[data-a="assessStop"]',f),fill=$('[data-a="assessFill"]',f);
  stop.hidden=fill.hidden=true;
  const phase=$('.a-phase',f),elapsed=$('.a-elapsed',f);
  let t0,interval,seconds=0,running=false;
  const awake=on=>{if(signals)signals.awake(on);};
  const sound=()=>{const s=coach.settings(db);if(signals&&!document.hidden)signals.preview(s.sound,s.vibrate);};
  const finish=(done=false)=>{
    if(!interval)return;
    clearInterval(interval);interval=null;awake(false);
    seconds=C.bound(Math.floor((Date.now()-t0)/1000),0,cap);
    const enough=fixed?seconds===cap:seconds>0;
    start.hidden=false;stop.hidden=true;fill.hidden=!enough;
    start.textContent='重新计时';
    fill.textContent=fixed?'返回填次数':'填入 '+seconds+' 秒';
    elapsed.textContent=clockText(fixed?cap-seconds:seconds);
    phase.textContent=enough?(fixed?'时间到，请记下站起次数':'已结束'):'已提前结束，未填入成绩';
    if(done)sound();
    for(const input of $$('input',f))input.disabled=false;
  };
  const update=()=>{
    const now=Date.now();
    if(now<t0){phase.textContent='准备 · '+Math.ceil((t0-now)/1000);return;}
    if(now>=t0+cap*1000){finish(true);return;}
    if(!running){running=true;sound();phase.textContent=fixed?'剩余时间':'已用时间';}
    const delta=Math.floor((now-t0)/1000);
    elapsed.textContent=clockText(fixed?cap-delta:delta);
  };
  view.begin=()=>{
    if(interval)return;
    view.name=keys.length>1?textValue(f,'side'):keys[0];
    for(const input of $$('input',f))input.disabled=true;
    t0=Date.now()+3000;running=false;start.hidden=fill.hidden=true;stop.hidden=false;
    elapsed.textContent=clockText(fixed?cap:0);
    awake(true);interval=setInterval(update,100);update();
  };
  view.finish=finish;
  view.fill=()=>{
    if(interval||fill.hidden)return;
    const input=owner.form.elements[view.name];
    if(!fixed)input.value=seconds;
    closeSheet();
    input.closest('label, .q-field, .a-item')?.scrollIntoView({block:'center'});
  };
  view.onClose=()=>{if(interval){clearInterval(interval);awake(false);}};
}
Object.assign(actions,{
  assessSet(key){const s=currentSheet();showAssessment(s.form,s.presets[key]);},
  testPoses(){openSheet('测试动作图解',Assess.kinds.map(assessIllustration).join(''));},
  assessPose(id){openSheet('测试动作图解',assessIllustration(id));},
  assessTime:assessTimer,assessStart(){currentSheet().begin();},assessStop(){currentSheet().finish();},assessFill(){currentSheet().fill();}
});
