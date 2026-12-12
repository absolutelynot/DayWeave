'use strict';
const coach=window.DayCoach, signals=window.NativeCoach;
const clockText=n=>C.pad(Math.floor(n/60))+':'+C.pad(n%60);
function armManual(s) {
  const cfg=coach.settings(db);
  if(signals)signals.arm('rest',s.timerEnd||0,cfg.sound,cfg.vibrate);
}
function cancelCues() {
  if(signals)signals.arm('off',0,false,false);
}
function doseEditor(ex,p={}) {
  const k=ex.id, unit=coach.perSide(ex)?' / 侧':'';
  const fixed=p.fixed??(p.goal!=null||p.sets!=null||p.kg!=null);
  const isTimed=fixed&&p.mode?p.mode==='time':coach.timed(ex);
  const goal=fixed?p.goal??ex.goal:ex.goal,sets=fixed?p.sets||ex.sets.length:ex.sets.length;
  return `<details class="dose" data-ex="${k}"><summary>${C.descriptions[k][0]}
    <small>${sets} × ${goal} ${isTimed?'秒':'次'}${unit}</small></summary>
    ${poseArt(k)}
    ${chips('mode_'+k,[['count','按次数'],['time','按时间']],isTimed?'time':'count')}
    <div class="two">
      ${numeric('sets_'+k,['组数','组',1,12],sets,'1')}
      <div class="dose-goal">${numeric('goal_'+k,['每组',(isTimed?'秒':'次')+unit,1,3600],goal,'1')}</div>
      ${numeric('rest_'+k,['单独休息','秒',0,900],p.rest,'1')}
      ${numeric('kg_'+k,loadSpec(k),fixed?p.kg??P.uniformWeight(ex):P.uniformWeight(ex))}
    </div>
    ${toggle('fixed_'+k,'锁定目标',fixed,'关闭后，当前目标可根据之后的记录自动调整')}
    <p class="caption">休息留空沿用全局设置。单侧动作按每侧计算，配重按单只计算。</p>
  </details>`;
}
function settingsCoach() {
  const session=currentSheet() && currentSheet().session;
  const parent=currentSheet()?.viewPlan;
  const target=session?day:parent?.d||nextTraining();
  const cfg=coach.settings(db);
  const ids=Moves.ids.filter(id=>P.canUse(db,id)||cfg.custom[id]);
  const base=session?session.workout:parent?parent.info.exs:coach.plan(db,target,null,'quick',ids);
  const form=openSheet('跟练设置',`
    <div class="two">${numeric('rest',['组间休息','秒',0,900],cfg.rest,'1')+numeric('prep',['开始前准备','秒',0,30],cfg.prep,'1')}</div>
    <div class="quick-times">${[30,60,90,120,180].map(n=>button(n+' 秒','quickRest',n,'quick-seconds')).join('')}</div>
    ${toggle('auto','休息结束自动开始',cfg.auto,'关闭后需手动点下一组')}
    ${toggle('sound','提示音',cfg.sound,'跟随手机媒体音量')}
    ${toggle('vibrate','振动',cfg.vibrate,'取决于设备支持和系统设置')}
    ${button(I('sound',17)+' 试听提示','soundCheck','','inline')}
    ${hint('组间休息剩 10 秒时提示，最后 3 秒逐秒提示。跟练时屏幕保持常亮，请让应用停留在前台。','timer')}
    <h3>每个动作怎么练</h3>
    <p class="caption">这里会影响以后同一动作。只想改今天，回清单点「本次设置」。锁定后保持目标，已完成的组保留原数据。</p>
    ${base.map(ex=>doseEditor(ex,cfg.custom[ex.id])).join('')}
    <div class="bottom-actions sticky-actions">${button('恢复建议','defaultTraining','','secondary')}
      <button type="submit" class="primary grow">保存设置</button></div>`,f=>{
       const config={rest:Number(textValue(f,'rest')),prep:Number(textValue(f,'prep')),
         auto:checked(f,'auto'),sound:checked(f,'sound'),vibrate:checked(f,'vibrate'),custom:C.clone(cfg.custom)};
       for(const ex of base){
         const id=ex.id,before=cfg.custom[id]||{},p={...before};
         const sets=Number(textValue(f,'sets_'+id)), goal=Number(textValue(f,'goal_'+id));
         const mode=textValue(f,'mode_'+id);
         if(!sets||!goal)throw new Error('请检查'+C.descriptions[id][0]+'的组数和目标');
         const kg=textValue(f,'kg_'+id);
         const fixed=checked(f,'fixed_'+id);
         const pin=before.fixed??(before.goal!=null||before.sets!=null||before.kg!=null);
         const startKg=pin?before.kg??P.uniformWeight(ex):P.uniformWeight(ex);
         const changed=sets!==(pin&&before.sets||ex.sets.length)||goal!==(pin&&before.goal||ex.goal)||
           mode!==(pin&&before.mode||(coach.timed(ex)?'time':'count'))||kg!==String(startKg??'');
         if(changed||fixed!==pin){
           p.fixed=fixed;
           if(changed||fixed){
             Object.assign(p,{sets,goal,mode,since:dateNow});
             if(kg!=='')p.kg=Number(kg);else delete p.kg;
           }else delete p.since;
         }
         if(textValue(f,'rest_'+id)!=='')p.rest=Number(textValue(f,'rest_'+id));else delete p.rest;
         if(Object.keys(p).length)config.custom[id]=p;else delete config.custom[id];
       }
       applyCoachConfig(config,session);
    });
  currentSheet().setupFor=session;
  form.elements.rest.required=true;
  form.elements.prep.required=true;
  form.addEventListener('change',e=>{
    const field=e.target;
    if(field.name.indexOf('mode_')!==0)return;
    const id=field.name.slice(5),timed=field.value==='time';
    const ex=base.find(it=>it.id===id);
    const label=$('.dose-goal small',field.closest('details'));
    label.textContent=(timed?'秒':'次')+(coach.perSide(ex)?' / 侧':'');
    form.elements['goal_'+id].value=coach.timed(ex)===timed?ex.goal:timed?20:8;
  });
  form.addEventListener('invalid',e=>{const box=e.target.closest('details');if(box)box.open=true;},true);
}
function applyCoachConfig(config,s) {
  const nextDb=C.clone(db);
  nextDb.settings.coach=config;
  const nextPlan=s?coach.plan(nextDb,day,s.workout,s.t.entry.adHoc?'quick':undefined):null;
  if(s&&nextPlan.length===0&&s.t.entry.workout)throw new Error('本次动作都已暂缓，请先返回清单');
  if(s){
    const before=coach.settings(db);
    for(const [i,e] of nextPlan.entries()){
      const old=s.workout.find(x=>x.id===e.id);
      if(old&&JSON.stringify(before.custom[e.id])===JSON.stringify(config.custom[e.id])){
        nextPlan[i]=C.clone(old);
        if(before.rest!==config.rest&&config.custom[e.id]?.rest==null)nextPlan[i].rest=config.rest;
      }
    }
  }
  const ok=commit(d=>{
    d.settings.coach=config;
    if(s && s.t.entry.workout) {
      const e=C.entries(d,day)[s.t.id];e.workout=C.clone(nextPlan);
      delete e.guide; delete e.timerEnd;delete e.timerLeft;
    }
  },{message:'已保存跟练设置'});
  if(!ok)return;
  closeSheet();
  if(s){
    cancelCues();s.timerEnd=undefined;s.timerLeft=undefined;s.guide=null;
    s.workout.splice(0,s.workout.length,...nextPlan);
    if(s.t.entry.workout)s.t=currentTask(s.t.id)||s.t;
    $('#timer',s.form).innerHTML='';redrawWorkout();
  } else if(currentSheet()?.viewPlan) {
    const {d,key,taskId}=currentSheet().viewPlan;closeSheet();showPlan(d,key,taskId);
  }
}

function stashGuide(s,replace=true) {
  const patch={status:'open',workout:C.clone(s.workout),guide:s.guide?C.clone(s.guide):undefined,
    timerEnd:undefined,timerLeft:undefined,note:textValue(s.form,'note'),feel:textValue(s.form,'feel')};
  if(!record(s.t,patch,{render:replace}))return false;
  s.t=currentTask(s.t.id);
  return true;
}
function startGuide() {
  const s=currentSheet().session;
  if(!s.workout.length)return toast('先选择练习动作');
  if(textValue(s.form,'feel')==='pain')return toast('已记录不适，请停止本次练习');
  const now=Date.now(), cfg=coach.settings(db);
  if(day!==dateNow) {toast('跟练仅用于今天，补记可直接勾选组数');return;}
  const upcoming=coach.nextSet(s.workout);
  if(s.guide && s.guide.phase!=='finished' && upcoming && s.guide.i===upcoming.i && s.guide.j===upcoming.j){
    const g=s.guide;
    if(!g.paused && g.end && g.end<=now){
      s.guide=coach.state('ready',g,0,now);
    } else s.guide=coach.resume(g,now);
  } else if(upcoming && remaining(s)>0) s.guide=coach.state('rest',upcoming,remaining(s),now);
  else s.guide=coach.begin(s.workout,cfg,now);
  s.timerEnd=undefined;s.timerLeft=undefined;
  if(!stashGuide(s))return;
  const form=openSheet('今日跟练','<div id="guide-screen"></div>',null,'coach-sheet');
  const view=currentSheet();view.training=s;
  form.addEventListener('input',event=>{
    const field=event.target;
    if(field.name==='resultNote')s.form.elements.note.value=field.value;
    if(field.name==='resultFeeling'){
      s.form.elements.feel.value=field.value;
      reflectFeedback(form,s.workout,field.value);
    }
  });
  if(signals)signals.awake(true);
  view.onClose=()=>{
    if(signals)signals.awake(false);
    cancelCues();
    if(!view.finalized){
      s.guide=coach.pause(s.guide,Date.now());
      stashGuide(s);
      if(currentSheet() && currentSheet().session)redrawWorkout();
    }
  };
  view.form=form;drawGuide(view);
}
function drawGuide(view) {
  const s=view.training,g=s.guide,cfg=coach.settings(db);
  const ex=s.workout[g.i], set=ex.sets[g.j], name=C.descriptions[ex.id][0];
  const n=C.workoutCount(s.workout), rest=g.phase==='rest', finished=g.phase==='finished';
  const phase={prep:g.side===2?'换到另一侧':'准备动作',work:'训练中',rest:'组间休息',ready:'等待开始',finished:'练习结束'}[g.phase];
  const content=$('#guide-screen',view.el);
  const sound=g.paused?0:g.end;
  if(signals)signals.arm(g.phase,sound,cfg.sound,cfg.vibrate);
  if(finished){
    if(signals)signals.awake(false);
    content.innerHTML=`<div class="finish-mark">${I('check',32,2.5)}</div><h2>已完成 ${n.done} / ${n.total} 组</h2>
      <p class="caption">核对实际完成量。未单独评价的动作跟随整体感受，默认一般。</p>
      <div class="finish-moves">${s.workout.map((item,i)=>{
        const done=item.sets.filter(x=>x.done);
        return !done.length?'':`<div class="finish-move"><b>${Moves.get(item.id).name}</b>
          <span>${esc(P.setsText(done,item.unit))}</span>
          <div data-feedback="${i}">${feedbackButtons(item,i)}</div></div>`;
      }).join('')}</div>
      <h3>整体感受</h3>
      <div class="control">${chips('resultFeeling',workoutFeel,textValue(s.form,'feel')||'fine')}</div>
      ${area('resultNote','这次感觉如何？',textValue(s.form,'note'),'记录动作或负重的感受')}
      ${button(n.done?'完成打卡':'返回清单',n.done?'finishGuide':'back','','primary block')}
      ${n.done?button('返回清单修正次数或重量','back','','inline block'):''}`;
    view.form.scrollTop=0;
    return;
  }
  const timed=coach.timed(ex), working=g.phase==='work';
  const side=coach.perSide(ex)?(timed?' · '+(g.side===1?'第一侧':'另一侧'):' · 左右各做'):'';
  const count=timed?set.reps+' 秒':set.reps+' 次';
  const main=g.paused?'继续':rest?'提前开始':working?(timed?'提前结束本组':'完成这一组'):'开始这一组';
  const style=rest?'resting':g.paused?'paused':'';
  content.innerHTML=`<div class="guide-phase ${style}">
    <div class="flex">${tag(g.paused?'已暂停':phase,rest?'sand':'mint')}<span>完成 ${n.done} / ${n.total} 组</span></div>
    <h2>${rest?'下一组 · ':''}${name}</h2>
    <p>第 ${g.j+1} / ${ex.sets.length} 组 · ${count}${side}${set.kg?' · '+(Moves.get(ex.id).db?'单只 ':'')+set.kg+' kg':''}</p>
    <div class="guide-detail">${muscleTags(ex.id)}${button(I('edit',15)+' 改本组','guideEdit','','inline')}</div>
    ${poseArt(ex.id,true)}
    <div class="guide-clock" aria-live="off"><strong id="time-readout"></strong><small id="time-status"></small></div>
    <p class="move-tip">${esc(C.descriptions[ex.id][1])}</p>
    <div class="guide-buttons">
       ${!g.paused&&g.phase!=='ready'?button(I('pause',18),'pauseGuide','','secondary','','暂停'):''}
       ${button(I(g.paused||!working?'play':'check',18)+main,'mainGuide','','primary grow')}
    </div>
    <div class="flex">
       ${rest?button('再休息 15 秒','moreRest','','inline'):button('跳过此动作','skipGuide','','inline')}
       ${button('回清单调整','back','','inline')}
    </div>
  </div>`;
  view.form.scrollTop=0;paintClock(view);
}
function paintClock(view) {
  const {guide:g,workout}=view.training;
  if(g.phase==='finished')return;
  const ex=workout[g.i],set=ex.sets[g.j];
  const left=coach.remaining(g,Date.now());
  const alarm=g.phase==='rest' && left<=10;
  const clock=$('#time-readout',view.el);
  clock.classList.toggle('urgent',alarm && !g.paused);
  clock.textContent=g.duration>0?clockText(left):set.reps+(coach.timed(ex)?' 秒':' 次');
  $('#time-status',view.el).textContent=g.paused?'已暂停':g.phase==='rest'?(alarm?'休息即将结束，准备下一组':'放松呼吸，按需要延长休息'):
    g.phase==='prep'?'调整姿势，准备开始':g.phase==='ready'?'准备好后再开始':g.duration?'保持动作，注意呼吸':'按自己的节奏完成，再点下方按钮';
}
function transition(view,g) {
  const s=view.training;
  s.guide=g;
  if(!stashGuide(s)){
    s.guide=coach.pause(g,Date.now());cancelCues();
  }
  drawGuide(view);
}
function tickGuide(){
  const view=currentSheet(),s=view.training,g=s.guide;
  if(g.phase==='finished' || g.paused)return;
  const now=Date.now();
  if(g.end && now>=g.end){
    // Never award unobserved sets after a long suspension or a clock jump.
    if(now-g.end>3500)transition(view,coach.state('ready',g,0,now));
    else transition(view,coach.advance(s.workout,coach.settings(db),g,now));
  }else paintClock(view);
}
function pauseGuide() {
  const view=currentSheet(),g=view.training.guide;
  transition(view,coach.pause(g,Date.now()));
}
function finishGuide() {
  const view=currentSheet(),s=view.training;
  if(!C.workoutCount(s.workout).done)return toast('没有完成的组');
  const patch={status:'done',workout:C.clone(s.workout),feel:textValue(view.form,'resultFeeling'),
    note:textValue(view.form,'resultNote'),guide:undefined,timerEnd:undefined,timerLeft:undefined};
  view.finalized=true;
  if(!record(s.t,patch,{close:'all',message:'力量训练已记录',undo:true}))view.finalized=false;
}
Object.assign(actions,{
  coachSettings:settingsCoach,
  quickRest(v){currentSheet().form.elements.rest.value=v;},
  soundCheck(){
    const f=currentSheet().form;
    if(signals)signals.preview(checked(f,'sound'),checked(f,'vibrate'));
    toast('休息剩 10 秒时会提示');
  },
  defaultTraining(){
    const s=currentSheet().setupFor;
    confirmAction('恢复建议设置？','将清除自定义训练量，恢复默认倒计时与提醒。已完成的组会保留。',()=>applyCoachConfig(coach.defaults(),s),'恢复建议');
  },
  startGuide,pauseGuide,finishGuide,
  mainGuide() {
    const view=currentSheet(),s=view.training,g=s.guide,now=Date.now();
    if(g.paused){transition(view,coach.resume(g,now));return;}
    if(g.phase==='work') {
      if(g.duration>0){
        const actual=g.duration-coach.remaining(g,now);
        if(actual<1)return toast('如需跳过，请点「跳过此动作」');
        transition(view,coach.complete(s.workout,coach.settings(db),g,now,actual));
      }else transition(view,coach.complete(s.workout,coach.settings(db),g,now));
    }else transition(view,coach.work(s.workout,g,now));
  },
  moreRest(){const view=currentSheet();transition(view,coach.extend(view.training.guide,Date.now()));},
  skipGuide(){
    const view=currentSheet(),s=view.training;
    if(!s.guide.paused)pauseGuide();
    confirmAction('跳过这个动作？','已完成的组会保留。跳过后也可以回清单手动补记。',()=>{
      transition(view,coach.skip(s.workout,coach.settings(db),s.guide,Date.now()));
    },'跳过');
  },
  testPoses(){
    const names=['pull','push','squat','single','plank','walk'];
    const extra={single:['单腿臀桥','屈一条腿悬空，另一脚靠近臀部踩地，抬髋时骨盆保持水平。若不稳或腿后侧紧张，退回双腿练习。'],
      walk:['快走','抬头，肩颈放松，手臂自然摆动。先慢走，再按体感增速。']};
    openSheet('测试动作图解',names.map(id=>{
      const [name,help]=extra[id]||C.descriptions[id];
      return `<div class="reading"><b>${name}</b>${poseArt(id)}<p>${esc(help)}</p></div>`;
    }).join(''));
  }
});
