(function(root){
  'use strict';
  const C=typeof module==='undefined'?root.DayCore:require('./core.js');
  const M=typeof module==='undefined'?root.DayMoves:require('./moves.js');
  const opts=db=>db.settings.strength||{};
  const titles={a:'A · 蹲与推',b:'B · 髋与拉',home:'自重全身',extra:'轻量巩固'};
  const levelName={easy:'轻松',fine:'一般',hard:'吃力',form:'动作不稳',pain:'不适','':'未评价'};
  function threshold(db,id){
    const extra=Number(M.get(id).difficulty==='进阶')+Number(!!db.settings.program?.slow);
    return {easy:2+extra,fine:3+extra};
  }
  const auto=db=>opts(db).auto!==false;
  const fixtures={pull:'pull',push:'push',squat:'squat',plank:'plank'};
  const canUse=(db,id)=>!!M.get(id)&&id!=='walk'&&(!M.get(id).db||db.settings.dumbbell)&&(id!=='pull'||db.settings.bar);
  const round=n=>Math.round(n*100)/100;
  function availableWeights(db,id){
    const kit=opts(db),bells=M.get(id)?.db||1;
    return (kit.weights||[]).filter(n=>!kit.total||bells*n<=kit.total+.00001);
  }
  // Plate counts describe the entire kit. All four ends of a pair must match.
  function weightsForPair(handle,counts) {
    if(!Number.isFinite(handle)||handle<=0||handle>50 || !Array.isArray(counts)||counts.length!==3||
       counts.some(c=>!Number.isInteger(c)||c<0||c>32))return [];
    const set=new Map([[round(handle),[]]]);
    const plates=[.5,1.25,2.5];
    for(let i=0;i<3;i++){
      const before=[...set.entries()];
      for(const [weight,used] of before)for(let n=1;n<=Math.floor(counts[i]/4);n++){
        const kg=round(weight+2*n*plates[i]);
        const parts=used.concat(Array(n).fill(plates[i]));
        if(!set.has(kg)||set.get(kg).length>parts.length)set.set(kg,parts);
      }
    }
    return Array.from(set,([kg,parts])=>({kg,parts})).sort((a,b)=>a.kg-b.kg);
  }
  function nextDate(db,start) {
    return C.span(start,35).find(d=>C.tasks(db,d).some(t=>t.type==='gym'&&t.status==='open'&&!t.entry.singleLog&&!t.entry.adHoc))||'';
  }
  function rotation(db,day) {
    const today=C.routinesFor(db,day);
    if(today.some(r=>r.type==='gym'&&r.extra)&&!today.some(r=>r.type==='gym'&&!r.extra))return 'extra';
    if(!db.settings.dumbbell)return 'home';
    const days=C.span(C.monday(day),7);
    const regular=days.filter(d=>C.routinesFor(db,d).some(r=>r.type==='gym'&&!r.extra));
    if(regular.length<2) return C.trainingWeek(db,day)%2?'a':'b';
    return Math.max(0,regular.indexOf(day))%2?'b':'a';
  }
  function template(db,day,key=rotation(db,day)) {
    const custom=(opts(db).lists||{})[key];
    if(custom)return custom.filter(id=>canUse(db,id));
    const basis=C.exercise(db,day).map(ex=>ex.id);
    if(auto(db)&&(!basis.includes('push')||(db.settings.bar&&!basis.includes('pull')))){
      const logged=history(db,day);
      const practiced=(id,minimum)=>{
        const entries=logged[id]||[];
        const cutoff=entries.filter(e=>e.test).slice(-1)[0]?.date||'';
        const recent=entries.filter(e=>e.finished&&e.date>=cutoff&&e.date<day&&C.distance(day,e.date)<28).slice(-2);
        return recent.length===2&&recent[0].date!==recent[1].date&&recent.every(e=>
          e.unit==='次'&&e.peak>=minimum&&e.met&&['easy','fine'].includes(e.feedback));
      };
      if(db.settings.bar&&!basis.includes('pull')&&practiced('pull',2))basis.unshift('pull');
      if(basis.includes('incline')&&practiced('push',6))basis[basis.indexOf('incline')]='push';
    }
    if(key==='home')return basis;
    const t=C.baseline(db,day);
    const push=basis.includes('push')?'push':'incline';
    if(key==='extra')return ['prone','bird','calf','deadbug'].filter(id=>canUse(db,id));
    const pull=basis.includes('pull')?['pull']:[];
    // Keep a bodyweight hinge while a bridge still feels unstable.
    const a=[...pull,'goblet','floor','row','bridge','lateral','plank'];
    const b=[...pull,t.backTired||t.unstable?'bridge':'hinge',push,'row','squat','curl','deadbug'];
    return (key==='a'?a:b).filter(id=>{
      if(['bridge','squat','plank'].includes(id))return basis.includes(id);
      if(id==='goblet' && t.squat===0)return false;
      if(id==='floor' && t.push===0)return false;
      return canUse(db,id);
    });
  }
  function initial(db,day,id,key) {
    const info=M.get(id),found=C.exercise(db,day).find(ex=>ex.id===id);
    return {id,unit:info.unit,goal:found?found.goal:info.start,sets:key==='extra'?1:2};
  }
  function record(id,date,unit,sets,other) {
    const reps=sets.map(s=>s.reps);
    const loaded=sets.filter(s=>s.kg>0).map(s=>s.kg);
    return {id,date,unit,sets,count:sets.length,peak:Math.max(...reps),total:reps.reduce((n,v)=>n+v,0),
      maxKg:loaded.length?Math.max(...loaded):null,...other};
  }
  // One pass across all activities, ordered by calendar day. Tests and sets remain distinct.
  function history(db,until,omitted) {
    const index={};
    const add=(item)=>{(index[item.id]||(index[item.id]=[])).push(item);};
    const dates=Object.keys(db.days).filter(d=>d<=until).sort();
    for(const date of dates)readDay(db.days[date],date,add,omitted);
    return index;
  }
  // Growth consumes a day at a time so it never needs a second copy of the entire training history.
  function readDay(day,date,add,omitted){
    const t=day.test||{};
    for(const [field,id] of Object.entries(fixtures))if(t[field]!=null){
      add(record(id,date,M.get(id).unit,[{reps:t[field]}],{test:true,note:t[field+'Note']||''}));
    }
    if(t.bridgeL!=null||t.bridgeR!=null){
      const values=[t.bridgeL,t.bridgeR].filter(v=>v!=null);
      // A single-leg test cannot be compared with a double-leg bridge.
      add(record('single',date,'次/侧',[{reps:Math.min(...values)}],{
        test:true,left:t.bridgeL,right:t.bridgeR,partial:values.length<2,note:t.bridgeNote||''}));
    }
    for(const [ref,e] of Object.entries(day.entries||{})){
      if(e.kind!=='gym'||e.status==='skip'||!Array.isArray(e.workout))continue;
      for(const ex of e.workout) {
        const completed=ex.sets.filter(s=>s.done&&!s.skip);
        if(!completed.length){
          // Skipped movements interrupt a promotion streak but never become zero-rep performances.
          if(omitted&&e.status==='done'&&e.workout.some(item=>item.sets.some(s=>s.done&&!s.skip)))
            omitted[ex.id]={date,feedback:ex.feedback||e.feel||'fine'};
          continue;
        }
        const targets=ex.targets||ex.sets.map(()=>ex.goal);
        const met=completed.length===ex.sets.length&&ex.sets.every((s,i)=>s.reps>=targets[i]&&
          (ex.targetKg==null||(s.kg!=null&&s.kg>=ex.targetKg)));
        const feedback=e.feel==='pain'?'pain':ex.feedback||e.feel||(e.status==='done'?'fine':'');
        add(record(ex.id,date,ex.unit,completed.map(s=>({...s})),{
          ref,feedback,met,targets:[...targets],targetKg:ex.targetKg,planned:ex.sets.length,
          note:e.note||'',test:false,single:!!e.singleLog,adHoc:!!e.adHoc,rest:ex.rest,finished:e.status==='done'
        }));
      }
    }
  }
  function setsText(sets,unit) {
    if(!sets.length)return '未完成';
    const runs=[];
    for(const s of sets) {
      const prev=runs[runs.length-1];
      if(prev&&prev.reps===s.reps&&prev.kg===s.kg)prev.count++;
      else runs.push({kg:s.kg,reps:s.reps,count:1});
    }
    return runs.map(s=>(s.kg>0?s.kg+' kg × ':'')+s.reps+' '+unit+' × '+s.count+' 组').join('，');
  }
  function label(r) {
    if(!r.test)return setsText(r.sets,r.unit);
    if(r.id==='single')return '左 '+(r.left??'—')+' 次 · 右 '+(r.right??'—')+' 次';
    return r.peak+' '+r.unit;
  }
  function series(rows,unit,metric) {
    const byDay=new Map();
    for(const r of rows){
      if(r.unit!==unit||r.partial||(!r.test&&!r.finished))continue;
      if(metric==='total'&&r.test)continue;
      const val=r[metric];
      if(!Number.isFinite(val))continue;
      byDay.set(r.date,metric==='total'?(byDay.get(r.date)||0)+val:Math.max(byDay.get(r.date)??0,val));
    }
    return Array.from(byDay,([day,value])=>({day,value})).sort((a,b)=>a.day.localeCompare(b.day));
  }
  function uniformWeight(entry) {
    const weights=new Set(entry.sets.map(s=>s.kg??null));
    return weights.size===1?[...weights][0]:null;
  }
  const sameReps=(x,y)=>x.length===y.length&&x.every((value,i)=>value===y[i]);
  function discomfort(db,day){
    const index={};
    for(const [date,d] of Object.entries(db.days)){
      if(date>day)continue;
      for(const e of Object.values(d.entries||{})){
        for(const ex of e.workout||[]){
          if((ex.feedback==='pain'||(e.feel==='pain'&&ex.sets.some(s=>s.done))) &&
             (!index[ex.id]||date>index[ex.id]))index[ex.id]=date;
        }
      }
    }
    return index;
  }
  function safety(db,id,historyList,day,pains=discomfort(db,day)) {
    const date=pains[id];
    if(!date)return {blocked:false};
    const cleared=(opts(db).cleared||{})[id];
    const blocked=!cleared||cleared<date||cleared>day;
    const retried=(historyList||[]).some(r=>!r.test&&r.finished&&r.feedback!=='pain'&&r.date>=cleared&&r.date<=day);
    return {blocked,retake:!blocked&&!retried,date};
  }
  function recommend(db,day,id,config,entries,key,allowProgress=true,pains,skipped) {
    const info=M.get(id), origin=initial(db,day,id,key),cfg=config.custom[id]||{};
    const latest=(entries||[]).filter(r=>r.finished&&!r.test&&r.date<=day).slice(-1)[0];
    const useLast=latest&&!cfg.mode&&(!cfg.since||latest.date>=cfg.since);
    const side=info.unit.endsWith('/侧'), timed=cfg.mode?cfg.mode==='time':(useLast?latest.unit:info.unit).startsWith('秒');
    const unit=(timed?'秒':'次')+(side?'/侧':'');
    const lo=timed?Math.min(10,info.unit.startsWith('秒')?info.low:10):Math.min(info.low,6);
    const test=C.baseline(db,day);
    const hi=timed?(id==='plank'&&test.backTired?20:info.unit.startsWith('秒')?info.high:60):
      info.unit.startsWith('秒')?12:info.high;
    const carry=cfg.since&&latest?.unit===unit?latest:null;
    const goal=cfg.goal||(carry?Math.min(...carry.sets.map(s=>s.reps)):timed!==info.unit.startsWith('秒')?(timed?20:8):origin.goal);
    const count=cfg.sets||carry?.count||origin.sets,rest=cfg.rest??(key==='quick'?latest?.rest:undefined)??config.rest;
    const base={id,unit,rest,goal,targets:Array(count).fill(goal),kg:cfg.kg??(carry?uniformWeight(carry):undefined),change:'start',
      reason:cfg.since?'按你新设置的起点，之后根据记录调整':
        info.db?'首次先试可控的轻重量，记录单只实际重量':'按当前测试和器械安排起点'};
    const safe=safety(db,id,entries,day,pains);
    if(safe.blocked)return {...base,blocked:true,change:'hold',reason:'上次记录不适，暂缓这个动作'};
    const pinned=cfg.fixed??(cfg.sets!=null||cfg.goal!=null||cfg.kg!=null);
    const tests=(entries||[]).filter(r=>r.test&&r.date<=day);
    const cut=tests.length?tests[tests.length-1].date:'';
    const rows=[];
    for(const r of (entries||[]).slice().reverse()){
      if(r.date>day||!r.finished||r.test)continue;
      if(r.unit!==unit||r.date<cut||(cfg.since&&r.date<cfg.since)||(r.date===cfg.since&&cfg.after===r.ref))break;
      rows.push(r);
    }
    const last=rows[0];
    const make=(targets,kg,change,reason)=>({...base,targets,goal:Math.min(...targets),kg,change,reason});
    const easier=(why)=>{
      const prior=last?last.sets.map(s=>s.reps):base.targets;
      const step=timed?5:1;
      const n=prior.length>2||Math.min(...prior)===1?Math.max(1,prior.length-1):prior.length;
      const value=Math.max(1,Math.min(...prior)-step);
      let kg=last?uniformWeight(last):base.kg;
      const lower=availableWeights(db,id).filter(k=>k<kg).pop();
      if(info.db && lower!=null && (value<lo||safe.retake))kg=lower;
      if(safe.retake && info.db && lower==null)kg=null;
      const reps=safe.retake?Math.min(value,lo):value;
      const nextCount=safe.retake?1:n;
      return make(Array(nextCount).fill(reps),kg,'ease',why);
    };
    if(safe.retake)return easier('恢复尝试，先从一组轻量开始，不适就停');
    if(pinned||(!auto(db)&&(!last||key!=='quick'))){
      const kg=base.kg??(last?uniformWeight(last):undefined);
      return make(base.targets,kg,'fixed',pinned?'按你固定的组数和目标':'已关闭自动调节');
    }
    const gap=skipped&&skipped.date>=cut&&(!cfg.since||skipped.date>=cfg.since)?skipped:null;
    const missed=gap&&(!last||gap.date>last.date);
    if(auto(db)&&missed&&['hard','form'].includes(gap.feedback))return easier('上次未能完成此动作，先降低目标');
    if(!last)return base;
    const since=C.distance(day,last.date);
    const old=last.sets.map(s=>s.reps),kg=uniformWeight(last);
    const mixed=new Set(last.sets.map(s=>s.kg??null)).size>1;
    const keep=(reason,change='hold')=>({...make(old,kg,change,reason),...(mixed?{perSetKgs:last.sets.map(s=>s.kg)}:{})});
    const hold=reason=>keep(reason);
    if(!auto(db))return hold('自动调节已关闭，本次沿用上次实绩');
    if(key==='extra'){
      const light=make([Math.min(old[0],goal)],kg,'hold','轻量巩固日，只练一组');
      if(since>=21||['hard','form'].includes(last.feedback)){
        const easy=easier('轻量巩固日，降低目标');
        easy.targets=[easy.goal];return easy;
      }
      return light;
    }
    if(since>=21)return easier('距上次已满三周，先降低训练量找回节奏');
    if(last.feedback==='form'||last.feedback==='hard')return easier(last.feedback==='form'?'上次动作不稳，减量并检查姿势':'上次偏吃力，降低目标');
    if(!last.met){
      const below=last.count<last.planned;
      return keep(below?'上次只完成部分组，先按实做组数练':'上次未达原目标，沿用实际完成量','ease');
    }
    if(missed)return hold('上次跳过此动作，先巩固已完成的训练量');
    if(mixed)return hold('沿用上一次各组的实际重量，请逐组核对');
    if(since===0)return hold('今天已练过，沿用本次实绩，不再上调');
    if(info.db && !(kg>0))return hold('还没有可靠的单只重量，先记录负重');
    // At most one sample per day. Stop at the first incomplete, changed, or difficult dose.
    const streak=[],min=threshold(db,id);
    for(const r of rows) {
      if(streak.length&&streak[streak.length-1].date===r.date)continue;
      if((gap&&r.date<gap.date)||!r.met || ['form','hard','pain'].includes(r.feedback) ||
          uniformWeight(r)!==kg || !sameReps(old,r.sets.map(s=>s.reps)) ||
          (streak.length&&C.distance(streak[streak.length-1].date,r.date)>=21))break;
      streak.push(r);if(streak.length===min.fine)break;
    }
    const need=streak.slice(0,min.easy).some(r=>r.feedback==='easy')?min.easy:min.fine;
    if(streak.length<need)return {...hold((info.difficulty==='进阶'?'进阶动作，':'')+
      '已稳定达标 '+streak.length+' / '+need+' 个训练日，先保持'),streak:streak.length,need};
    if(!allowProgress)return hold('本次先调整其他动作，这项保持不变');
    const message='近 '+streak.length+' 次稳定达标，';
    if(old.length>3 || Math.max(...old)>hi)return hold('保持你实际完成的训练量，不继续加量');
    if(old.length===1 || (id==='pull'&&old.length<3&&Math.min(...old)===1)){
      return make([...old,Math.min(...old)],kg,'set',message+'增加一组');
    }
    if(Math.min(...old)<hi) {
      const bumped=old.slice(),step=timed?5:1;
      if(!timed&&Math.min(...old)<=4){
        const i=old.indexOf(Math.min(...old));bumped[i]++;
        return make(bumped,kg,'rep',message+'第 '+(i+1)+' 组加 1 次');
      }
      for(let j=0;j<bumped.length;j++)bumped[j]=Math.min(hi,bumped[j]+step);
      return make(bumped,kg,'rep',message+(timed?'每组延长至多 5 秒':'每组加 1 次'));
    }
    if(old.length<3 && !(id==='plank'&&test.backTired)){
      return make([...old,Math.max(lo,Math.floor(hi*.6))],kg,'set',message+'增加一组短组');
    }
    if(info.db&&kg>0&&!timed){
      const next=availableWeights(db,id).find(x=>x>kg);
      if(!next)return hold('已达次数上限，等确认更高的单只档位');
      if(next>kg*1.1+1e-6)return hold('下一档跨度超过 10%，保持原重量');
      if(streak.slice(0,2).some(r=>r.feedback!=='easy'))return hold('达到次数上限，等连续两次明确有余力');
      return make(old.map(()=>Math.max(info.low,Math.floor(hi*.72))),next,'load',
        '连续两次有余力，单只 '+kg+' → '+next+' kg，回落次数');
    }
    return hold('已到当前建议上限，保持动作质量');
  }
  const upgraded=v=>['set','rep','load'].includes(v.change);
  function suggest(db,day,config,key=rotation(db,day),ids=template(db,day,key)){
    const omitted={},index=history(db,day,omitted),pains=discomfort(db,day);
    // Rotate the two available progression slots to avoid favoring the first exercise.
    const priority=ids.map(id=>({id,advice:recommend(db,day,id,config,index[id],key,true,pains,omitted[id])}));
    const ordered=priority.filter(x=>upgraded(x.advice));
    const pass=Object.keys(db.days).filter(d=>d<day&&Object.values(C.entries(db,d)).some(e=>e.kind==='gym'&&e.status==='done')).length;
    const promote=new Set();
    for(let n=0;n<Math.min(ordered.length,2);n++)promote.add(ordered[(pass+n)%ordered.length].id);
    return priority.map(({id,advice})=>upgraded(advice)&&!promote.has(id)?
      recommend(db,day,id,config,index[id],key,false,pains,omitted[id]):advice);
  }
  function makeExercise(plan){
    const {id,unit,goal,targets,rest,kg,reason,change}=plan;
    const ex={id,unit,goal,rest,targets:targets.slice(),reason,change,
      sets:targets.map(reps=>({reps,done:false}))};
    if(kg!=null){ex.targetKg=kg;for(const s of ex.sets)s.kg=kg;}
    if(plan.perSetKgs)plan.perSetKgs.forEach((value,i)=>{if(value!=null)ex.sets[i].kg=value;});
    return ex;
  }
  const api={opts,titles,levelName,threshold,weightsForPair,availableWeights,auto,nextDate,rotation,template,initial,canUse,
    history,readDay,record,setsText,label,series,safety,uniformWeight,discomfort,recommend,suggest,makeExercise};
  if(typeof module!=='undefined')module.exports=api;else root.DayStrength=api;
})(globalThis);
