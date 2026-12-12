/* Progress is rebuilt from local records. Reopening the page, changing a goal and duplicate taps award no points. */
(function(root){
  'use strict';
  const C=typeof module==='undefined'?root.DayCore:require('./core.js');
  const P=typeof module==='undefined'?root.DayStrength:require('./strength.js');
  const M=typeof module==='undefined'?root.DayMoves:require('./moves.js');
  const names=['初试身手','渐入佳境','稳步前行','动作能手','训练达人','持之以恒'];
  const title=l=>names[l>=12?5:l>=8?4:l>=5?3:l>=3?2:l>=2?1:0];
  const xpFor=level=>Math.min(100,50+(level-1)*10);
  function rank(points){
    let level=1,left=points;
    while(left>=xpFor(level)){left-=xpFor(level);level++;}
    const next=xpFor(level);
    return {level,name:title(level),nextName:title(level+1),
      xp:points,current:left,next,remaining:next-left,percent:Math.round(100*left/next)};
  }
  function body(db,day){
    const value=key=>{
      const readings=C.series(db,key,'1900-01-01',day,true);
      const latest=readings[readings.length-1];
      const prior=latest&&readings.filter(p=>p.day<C.monday(latest.day)).slice(-1)[0];
      return latest?{...latest,delta:prior?latest.value-prior.value:null}:null;
    };
    return {weight:value('weight'),fat:value('fat')};
  }
  function profile(db,day){
    const rows=P.history(db,day),days=new Map(),baselines=new Map();
    const assessed=new Set(),parts=new Set(),exercises=new Set(),sessions=new Map(),weighed=new Set();
    const events=[];
    const award=(date,label,xp)=>events.push({date,label,xp});
    for(const [id,list] of Object.entries(rows)){
      for(const r of list){
        if(r.test){assessed.add(r.date);continue;}
        if(!r.finished)continue;
        if(!days.has(r.date))days.set(r.date,[]);
        days.get(r.date).push(r);
      }
    }
    if(assessed.size)award([...assessed].sort()[0],'首次力量测试',10);
    for(const date of C.recordDays(db,day).reverse()){
      const m=db.days[date].measure,week=C.monday(date);
      if(m?.period==='morning'&&(m.weight!=null||m.fat!=null)&&!weighed.has(week)){
        weighed.add(week);award(date,'本周晨起测量',5);
      }
    }
    let bestDays=0,fullDays=0;
    for(const date of [...days.keys()].sort()){
      const records=days.get(date),week=C.monday(date),entries=Object.values(C.entries(db,date));
      const valid=entries.filter(e=>e.kind==='gym'&&e.status==='done'&&e.workout?.some(ex=>ex.sets.some(s=>s.done)));
      const hadPain=valid.some(e=>e.feel==='pain'||e.workout.some(ex=>ex.feedback==='pain'));
      const full=valid.length>0&&valid.every(e=>e.workout.every(ex=>ex.sets.every(s=>s.done&&!s.skip)))&&
         records.every(r=>r.met&&!['pain','form'].includes(r.feedback));
      const n=(sessions.get(week)||0)+1;sessions.set(week,n);
      let better=false;
      const today=[];
      for(const r of records){
        if(['pain','form'].includes(r.feedback)||!r.met)continue;
        const m=M.get(r.id);
        parts.add(m.group);exercises.add(r.id);
        const kg=P.uniformWeight(r);
        if((m.db&&!(kg>0))||(kg==null&&r.sets.some(s=>s.kg>0)))continue;
        const key=r.id+'|'+r.unit;
        if(!baselines.has(key))baselines.set(key,{max:0,byLoad:new Map()});
        const best=baselines.get(key),old=best.byLoad.get(kg);
        if((old!=null&&r.total>old)||(best.max>0&&kg>best.max))better=true;
        today.push({best,kg,total:r.total});
      }
      // Compare only across dates. Multiple workouts on the same day share one baseline.
      for(const {best,kg,total} of today){
        best.max=Math.max(best.max,kg||0);
        best.byLoad.set(kg,Math.max(best.byLoad.get(kg)||0,total));
      }
      if(full&&!hadPain)fullDays++;
      if(better&&full&&!hadPain)bestDays++;
      if(n<=3){
        award(date,'完成力量练习',20);
        if(full&&!hadPain)award(date,'全部目标达成',8);
        if(better&&full&&!hadPain)award(date,'动作取得突破',6);
      }
    }
    const weeks=[...sessions.keys()].sort();
    let run=0,bestRun=0,prior=null;
    for(const week of weeks){
      run=prior&&C.distance(week,prior)===7?run+1:1;
      prior=week;bestRun=Math.max(run,bestRun);
    }
    const medals=[
      ['flag','初次出发',days.size,1,'完成 1 个力量训练日'],
      ['target','全组达标',fullDays,1,'完整达标 1 天'],
      ['chart','突破自我',bestDays,1,'同重总量或重量创新高'],
      ['repeat','周周见',bestRun,2,'连续 2 周练力量'],
      ['dumbbell','全面发展',parts.size,6,'六个部位各完成练习'],
      ['calendar','稳扎稳打',days.size,12,'累计 12 个力量训练日']
    ].map(([icon,name,value,target,desc])=>({icon,name,value,target,desc,earned:value>=target}));
    events.sort((a,b)=>b.date.localeCompare(a.date));
    const xp=events.reduce((n,e)=>n+e.xp,0);
    return {...rank(xp),body:body(db,day),events,days:days.size,fullDays,bestDays,weekDays:sessions.get(C.monday(day))||0,
      exercises:exercises.size,groups:parts.size,medals,awards:medals.filter(m=>m.earned).length,
      thisWeek:events.filter(e=>e.date>=C.monday(day)).reduce((n,e)=>n+e.xp,0)};
  }
  const api={xpFor,rank,body,profile};
  if(typeof module!=='undefined')module.exports=api;else root.DayGrowth=api;
})(globalThis);
