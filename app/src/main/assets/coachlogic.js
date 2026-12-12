(function(root){
  'use strict';
  const C=typeof module==='undefined'?root.DayCore:require('./core.js');
  const defaults=()=>({rest:90,prep:5,auto:true,sound:true,vibrate:true,custom:{}});
  const settings=db=>db.settings.coach||defaults();
  const timed=ex=>ex.unit.startsWith('秒');
  const perSide=ex=>ex.unit.endsWith('/侧');
  const nextSet=workout=>{
    for(let i=0;i<workout.length;i++) {
      const j=workout[i].sets.findIndex(set=>!set.done && !set.skip);
      if(j>=0)return {i,j,side:1};
    }
    return null;
  };
  function plan(db,day,previous) {
    const cfg=settings(db);
    const all=C.exercise(db,day);
    if(previous)for(const ex of previous)if(!all.some(v=>v.id===ex.id) && ex.sets.some(s=>s.done))all.push(ex);
    return all.map(ex=>{
      const changes=cfg.custom[ex.id]||{};
      const before=previous && previous.find(v=>v.id===ex.id);
      const mode=changes.mode || (timed(ex)?'time':'count');
      const unit=(mode==='time'?'秒':'次')+(ex.id==='row'?'/侧':'');
      const goal=changes.goal||ex.goal;
      const sets=Array.from({length:changes.sets||ex.sets.length},()=>{
        const set={done:false,reps:goal};
        if(changes.kg!=null)set.kg=changes.kg;
        return set;
      });
      if(before && before.sets.some(s=>s.done)) {
        if(before.unit!==unit)throw new Error(C.descriptions[ex.id][0]+'已有记录，下次训练再切换计时方式');
        for(const [j,s] of before.sets.entries()) {
          if(j>=sets.length && s.done)throw new Error('不能移除已打卡的组');
          if(s.done)sets[j]=C.clone(s);
        }
      }
      return {id:ex.id,goal,unit,sets,rest:changes.rest??cfg.rest};
    });
  }
  function state(phase,index,seconds,now){
    return {phase,i:index.i,j:index.j,side:index.side||1,duration:seconds,left:seconds,paused:false,
      end:seconds>0?now+seconds*1000:0};
  }
  const finished=now=>state('finished',{i:0,j:0},0,now);
  const remaining=(g,now)=>!g.end||g.paused?g.left:Math.min(g.duration,Math.max(0,Math.ceil((g.end-now)/1000)));
  function activity(minutes,now) {
    if(!Number.isInteger(minutes)||minutes<1||minutes>300)throw new Error('计时目标请填 1–300 分钟的整数');
    const duration=minutes*60;
    return {duration,end:now+duration*1000,left:duration,paused:false};
  }
  const elapsedMinutes=(a,now)=>Math.floor((a.duration-remaining(a,now))/60);
  function work(workout,at,now) {
    const ex=workout[at.i];
    return state('work',at,timed(ex)?ex.sets[at.j].reps:0,now);
  }
  function begin(workout,cfg,now,at=nextSet(workout)) {
    if(!at)return finished(now);
    return cfg.prep?state('prep',at,cfg.prep,now):work(workout,at,now);
  }
  function pause(g,now){
    if(g.paused)return g;
    return {...g,left:remaining(g,now),paused:true,end:0};
  }
  function resume(g,now){
    if(!g.paused)return g;
    return {...g,paused:false,end:g.duration>0?now+g.left*1000:0};
  }
  function complete(workout,cfg,g,now,actual){
    if(g.phase!=='work'||g.paused)return g;
    const ex=workout[g.i], item=ex.sets[g.j];
    if(timed(ex)&&perSide(ex)&&g.side===1) {
      if(actual) item.reps=actual;
      return state('prep',{...g,side:2},Math.max(cfg.prep,5),now);
    }
    if(actual)item.reps=actual;
    item.done=true;delete item.skip;
    const upcoming=nextSet(workout);
    if(!upcoming)return finished(now);
    const seconds=ex.rest??cfg.rest;
    if(seconds>0)return state('rest',upcoming,seconds,now);
    return cfg.auto?begin(workout,cfg,now,upcoming):state('ready',upcoming,0,now);
  }
  function advance(workout,cfg,g,now) {
    if(g.phase==='prep'||g.phase==='ready')return work(workout,g,now);
    if(g.phase==='rest')return cfg.auto?work(workout,g,now):state('ready',g,0,now);
    if(g.phase==='work'&&g.duration>0)return complete(workout,cfg,g,now);
    return g;
  }
  function skip(workout,cfg,g,now){
    for(const item of workout[g.i].sets)if(!item.done)item.skip=true;
    return begin(workout,cfg,now);
  }
  function extend(g,now){
    const left=Math.min(900,remaining(g,now)+15);
    return {...g,left,duration:Math.max(left,g.duration),end:g.paused?0:now+left*1000};
  }
  const api={defaults,settings,plan,begin,work,state,advance,complete,skip,remaining,pause,resume,extend,nextSet,timed,perSide,activity,elapsedMinutes};
  if(typeof module!=='undefined')module.exports=api;else root.DayCoach=api;
})(globalThis);
