'use strict';
// Timer deadlines are wall-clock times, so switching apps does not reset a rest interval.
function remaining(e) {
  return e.timerLeft || (e.timerEnd ? Math.max(0, Math.ceil((e.timerEnd-Date.now())/1000)) : 0);
}
function workoutBody(exercises) {
  return exercises.map((ex,i)=>{
    const [name,help]=C.descriptions[ex.id];
    const complete=ex.sets.every(s=>s.done);
    return `<section class="exercise ${complete?'complete':''}">
      <div class="flex"><b><em>${String(i+1).padStart(2,'0')}</em>${name}</b>
        ${button(I('info',18),'helpEx',ex.id,'inline','','查看'+name+'动作要点')}</div>
      ${button(poseArt(ex.id),'helpEx',ex.id,'pose-link','','打开'+name+'图解')}
      <p>${esc(help)}</p>
      <div class="sets">${ex.sets.map((s,j)=>`<div class="set ${s.done?'checked':''}">
        ${button(`<span class="set-circle">${s.done?I('check',15,2.6):j+1}</span><b>${s.reps} ${ex.unit}${s.kg?' · '+s.kg+' kg':''}</b>`,'set',i,'set-main',j,(s.done?'撤销':'完成')+name+'第'+(j+1)+'组')}
        ${button(I('edit',16),'setOptions',i,'set-edit',j,'改次数与负重')}</div>`).join('')}</div>
      </section>`;
  }).join('');
}
function gymSheet(t) {
  const e=t.entry;
  const workout=C.clone(e.workout||DayCoach.plan(db,day));
  const form=openSheet(t.title,`
    <div class="training-progress"><div class="flex"><span id="work-count"></span><div id="timer"></div></div>
      <div class="progress"><i id="work-bar"></i></div></div>
    <div class="coach-start" id="coach-start"></div>
    ${hint('先热身 5–10 分钟。跟练会逐组提示，也可以点组数手动打卡。点铅笔改次数和重量，动作不稳就停。','dumbbell','lilac')}
    <div id="exercises"></div>
    <div class="control"><span>训练感受</span>${chips('feel',feelings,e.feel||'')}</div>
    ${area('note','训练笔记（选填）',e.note,'哪些动作还需要调整？')}
    ${taskFoot(t,'结束并记录')}`,f=>{
       const n=C.workoutCount(workout);
       if(!n.done)throw new Error('先勾选完成的组，休息日可以跳过');
       const feel=textValue(f,'feel');
       const finish=()=>{
         if(record(t,{status:'done',workout,feel,note:textValue(f,'note'),timerEnd:undefined,timerLeft:undefined,guide:undefined},
           {close:'all',message:'已记录 '+n.done+' 组训练',undo:true}))cancelCues();
       };
       if(n.done<n.total)confirmAction('完成本次训练？','已完成 '+n.done+' / '+n.total+' 组，按实际完成量保存即可。',finish,'保存实际组数');
       else finish();
    },'workout-sheet');
  currentSheet().session={t,workout,form,day,timerEnd:e.timerEnd,timerLeft:e.timerLeft,guide:e.guide?C.clone(e.guide):null};
  form.addEventListener('change',event=>{
    if(event.target.name==='feel' && event.target.value==='pain')
      toast('有不适请立即停止，记录已完成的组即可');
  });
  redrawWorkout();
}
function drawTimer() {
  const session=currentSheet() && currentSheet().session;
  if(!session) return;
  const timer=$('#timer',session.form);
  const secs=remaining(session);
  const label=secs?C.pad(Math.floor(secs/60))+':'+C.pad(secs%60):'';
  const paused=Boolean(session.timerLeft);
  const current=timer.querySelector('time');
  if(secs && current && timer.dataset.paused===String(paused)) {
    current.textContent=label; return;
  }
  timer.dataset.paused=String(paused);
  if (secs) {
    timer.innerHTML=`<time>${label}</time>${button(paused?'继续':'暂停','restTimer',paused?'resume':'pause','mini-btn')}${button('结束','restTimer','stop','mini-btn')}`;
  } else if(!timer.querySelector('.start-rest') || timer.dataset.end!==String(session.timerEnd)){
    timer.dataset.end=String(session.timerEnd);
    timer.innerHTML=button(I('timer',15)+(session.timerEnd?'休息到时':'休息 '+(DayCoach.settings(db).rest||60)+' 秒'),'restTimer','start','inline start-rest');
  }
}
function redrawWorkout(){
  const {workout,form}=currentSheet().session;
  const n=C.workoutCount(workout);
  const session=currentSheet().session;
  $('#coach-start',form).innerHTML=(day===dateNow && session.t.status!=='done' ?
    button(I('play',19)+(session.guide || n.done?'继续跟练':'开始跟练'),'startGuide','','primary grow'):'')+
    (session.t.status!=='done'?button(I('adjust',18)+' 跟练设置','coachSettings','','secondary grow'):'');
  $('#exercises',form).innerHTML=workoutBody(workout);
  $('#work-count',form).textContent=n.done+' / '+n.total+' 组';
  $('#work-bar',form).style.width=n.done*100/n.total+'%';
  drawTimer();
}
function saveSession() {
  const s=currentSheet().session;
  const success=record(s.t,{workout:s.workout,status:s.t.status==='done'?'done':'open',
     timerEnd:s.timerEnd, timerLeft:s.timerLeft,guide:s.guide||undefined,
     note:textValue(s.form,'note'), feel:textValue(s.form,'feel')},{render:true});
  if(success) {
    s.t=currentTask(s.t.id);
    redrawWorkout();
  }
  return success;
}
Object.assign(actions,{
  helpEx(id){
    const [title,help]=C.descriptions[id];
    openSheet(title,poseArt(id,true)+hint(esc(help),'dumbbell','lilac')+
      '<p class="intro">动作全程保持呼吸。以不痛、可控、能保持姿势为准，有余力就停。需要现场纠正时请找专业人士。</p>'+button('知道了','back','','primary block'));
  },
  set(i,j) {
    const s=currentSheet().session;
    const set=s.workout[i].sets[j];
    s.guide=null;
    set.done=!set.done;
    delete set.skip;
    const n=C.workoutCount(s.workout);
    const sec=s.workout[i].rest??DayCoach.settings(db).rest;
    s.timerEnd=(sec>0 && set.done && n.done<n.total && day===dateNow)?Date.now()+sec*1000:undefined;
    s.timerLeft=undefined;
    if(!saveSession())set.done=!set.done;else armManual(s);
  },
  setOptions(i,j){
    const session=currentSheet().session, ex=session.workout[i], set=ex.sets[j];
    const specs={reps:['实际完成',ex.unit,1,3600],kg:['负重（选填）','kg',0,300]};
    openSheet(C.descriptions[ex.id][0]+' · 第 '+(Number(j)+1)+' 组',
      numeric('reps',specs.reps,set.reps,'1')+numeric('kg',specs.kg,set.kg)+
      toggle('done','这组已完成',set.done)+submit('保存这一组'),form=>{
        const fields=readNumbers(form,specs);
        if(!fields.reps)throw new Error('请填写次数或秒数');
        const done=checked(form,'done');
        session.guide=null;ex.sets[j]={...fields,done};closeSheet();
        if(done && !set.done && day===dateNow && C.workoutCount(session.workout).done<C.workoutCount(session.workout).total){
          const sec=ex.rest??DayCoach.settings(db).rest;
          session.timerEnd=sec?Date.now()+sec*1000:undefined;session.timerLeft=undefined;
        }
        if(!saveSession())ex.sets[j]=set;else armManual(session);
      });
  },
  restTimer(action){
    const s=currentSheet().session;
    const left=remaining(s);
    s.timerLeft=action==='pause'?left:undefined;
    s.guide=null;
    s.timerEnd=action==='start'?Date.now()+(DayCoach.settings(db).rest||60)*1000:action==='resume'?Date.now()+left*1000:undefined;
    if(saveSession())armManual(s);
  }
});
