'use strict';
// Local changes for today's workout do not edit the repeating schedule or the other sessions.
function replaceExercises(session,changed){
  const current=session.workout,previous=current.slice(),guide=session.guide;
  const timer=[session.timerEnd,session.timerLeft];
  current.splice(0,current.length,...changed);
  session.guide=null;session.timerEnd=undefined;session.timerLeft=undefined;
  if(session.t.entry.workout&&!saveSession()){
    session.guide=guide;
    [session.timerEnd,session.timerLeft]=timer;
    current.splice(0,current.length,...previous);
  }else cancelCues();
  $('#timer',session.form).innerHTML='';
  redrawWorkout();
}
function reflectFeedback(form,workout,value){
  for(const block of $$('.feedback-picks',form)){
    const ex=workout[Number(block.dataset.index)];
    if(ex&&!ex.feedback)block.outerHTML=feedbackButtons(ex,Number(block.dataset.index),value);
  }
}
function feedbackButtons(ex,index,overall){
  const view=currentSheet(),session=view?.session||view?.training;
  const selected=ex.feedback||overall||(session&&textValue(session.form,'feel'))||'fine';
  return `<div class="feedback-picks" data-index="${index}" aria-label="${esc(Moves.get(ex.id).name)}的感受">
    ${moveFeedback.map(([id,name])=>button(name,'moveFeel',index,selected===id?'active '+id+(ex.feedback?'':' inherited'):'',id)).join('')}
    </div>`;
}
function editOnce(index){
  const session=currentSheet().session,ex=session.workout[index];
  const m=Moves.get(ex.id),timed=coach.timed(ex),side=coach.perSide(ex)?'/侧':'';
  if(ex.sets.every(s=>s.done))return toast('已全部完成，要修正数据请点每组右侧的铅笔');
  const finished=ex.sets.some(s=>s.done),current=ex.sets.find(set=>!set.done)||ex.sets[0];
  const mixedReps=new Set(ex.sets.map(set=>set.reps)).size>1;
  const mixedKg=new Set(ex.sets.map(set=>set.kg??null)).size>1;
  const options={sets:['组数（含已完成）','组',1,12],reps:['每组',ex.unit,1,3600],
    kg:loadSpec(ex.id),rest:['组间休息','秒',0,900]};
  const form=openSheet(m.name+' · 仅本次',`
    ${muscleTags(ex.id)}
    <div class="target-summary">调整前 · ${esc(lineOf(ex))}</div>
    ${cueLine(ex)}
    ${finished?hint('保留已完成的组，修改只作用于其余各组。计时方式已锁定。','info'):
      chips('mode',[['count','按次数'],['time','按时间']],timed?'time':'count')}
    <div class="two">
      ${numeric('sets',options.sets,ex.sets.length,'1')}
      <div class="dose-goal">${numeric('reps',options.reps,mixedReps?null:current.reps,'1')}</div>
      ${numeric('kg',options.kg,mixedKg?null:current.kg)}
      ${numeric('rest',options.rest,ex.rest??coach.settings(db).rest,'1')}</div>
    ${weightChips(ex)}
    ${mixedReps||mixedKg?hint('各组用量不同，留空保留原来各组的设置，填写则统一未完成的组。','info'):''}
    <p class="caption">${m.db?'记录一只哑铃含杆、卡扣的重量。留空可逐组填写。':'徒手动作可留空负重。'}${side?'每侧分别达到目标算一组。':''}要修改某一组，回清单点这一组右侧的铅笔。</p>
    ${submit('应用到本次训练')}`,f=>{
      const data=readNumbers(f,options),n=data.sets;
      const mode=finished?timed:textValue(f,'mode')==='time';
      if(!n||data.rest==null||(!data.reps&&(!mixedReps||mode!==timed)))throw new Error('请填写组数、目标和休息时间');
      if(ex.sets.slice(n).some(s=>s.done))throw new Error('请保留已完成的组');
      const copy=C.clone(ex);
      copy.unit=(mode?'秒':'次')+side;
      const targets=copy.targets||copy.sets.map(()=>copy.goal);
      copy.targets=[];
      copy.sets=Array.from({length:n},(_,i)=>{
        const previous=ex.sets[i]||ex.sets[ex.sets.length-1];
        if(i<ex.sets.length&&previous.done){copy.targets.push(targets[i]);return C.clone(previous);}
        const reps=data.reps??previous.reps,kg=data.kg??(mixedKg?previous.kg:undefined);
        copy.targets.push(reps);
        return {reps,done:false,...(kg==null?{}:{kg})};
      });
      copy.goal=Math.min(...copy.targets);copy.rest=data.rest;
      if(data.kg!=null&&!finished)copy.targetKg=data.kg;
      else if(!mixedKg&&!finished)delete copy.targetKg;
      copy.change='fixed';copy.reason='你为这次训练设定的目标';
      closeSheet();
      replaceExercises(session,session.workout.map((e,i)=>Number(index)===i?copy:e));
    });
  form.addEventListener('change',ev=>{
    if(ev.target.name!=='mode')return;
    const time=textValue(form,'mode')==='time';
    $('.dose-goal small',form).textContent=(time?'秒':'次')+side;
    form.elements.reps.value=time===timed?(mixedReps?'':current.reps):time?20:8;
  });
}
function moveFeel(i,feedback){
  const view=currentSheet(),s=view.session||view.training,ex=s.workout[i];
  const previous=ex.feedback||'';
  ex.feedback=previous===feedback?'':feedback;
  if(ex.feedback==='pain'){
    for(const set of ex.sets)if(!set.done)set.skip=true;
    toast('这个动作已暂停，有不适请停止训练');
  }else if(previous==='pain'){
    for(const set of ex.sets)delete set.skip;
  }
  if(view.training){
    const saved=stashGuide(s,false);
    if(!saved)ex.feedback=previous;
    const block=$('[data-feedback="'+i+'"]',view.el);
    if(block)block.innerHTML=feedbackButtons(ex,i);
    return;
  }
  if(ex.feedback==='pain'){
    cancelCues();s.timerEnd=undefined;s.timerLeft=undefined;s.guide=null;
  }
  if(!saveSession())ex.feedback=previous;
}
function guideEdit(){
  const view=currentSheet(),s=view.training,g=s.guide,ex=s.workout[g.i],set=ex.sets[g.j];
  const timed=coach.timed(ex),recording=timed&&(g.phase==='work'||g.side===2);
  if(!g.paused)pauseGuide();
  const specs={reps:['本组',ex.unit,1,3600],kg:loadSpec(ex.id)};
  openSheet(Moves.get(ex.id).name+' · 第 '+(g.j+1)+' 组',`
    ${recording?hint('计时进行中，当前组可提前结束。这里的秒数调整从下一组开始。','timer'):''}
    <div class="two">${numeric('reps',specs.reps,set.reps,'1')+numeric('kg',specs.kg,set.kg)}</div>
    ${weightChips(ex)}
    ${toggle('apply','同步未完成的后续组',false,'不改已完成的记录')}
    ${submit('保存并返回跟练')}`,form=>{
      const fields=readNumbers(form,specs);
      if(!fields.reps)throw new Error('请填写次数或秒数');
      const all=checked(form,'apply');
      if(recording&&fields.reps!==set.reps&&(!all||g.j===ex.sets.length-1))
        throw new Error('计时已开始，可在跟练页提前结束本组');
      const old=C.clone(ex.sets);
      ex.sets.forEach((row,i)=>{
        if(row.done||i<g.j||(i!==g.j&&!all))return;
        if(i!==g.j||!recording)row.reps=fields.reps;
        if(fields.kg!=null)row.kg=fields.kg;else delete row.kg;
      });
      if(!stashGuide(s,false)){ex.sets=old;return;}
      closeSheet();drawGuide(view);
    });
}
Object.assign(actions,{editOnce,moveFeel,guideEdit});
