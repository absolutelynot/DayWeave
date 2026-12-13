/* Progress is rebuilt from local records. Reopening the page, changing a goal and duplicate taps award no points. */
(function(root){
  'use strict';
  const C=typeof module==='undefined'?root.DayCore:require('./core.js');
  const P=typeof module==='undefined'?root.DayStrength:require('./strength.js');
  const M=typeof module==='undefined'?root.DayMoves:require('./moves.js');
  const T=typeof module==='undefined'?root.DayTrail:require('./trail.js');
  const B=typeof module==='undefined'?root.DayMedals:require('./medals.js');
  const A=typeof module==='undefined'?root.DayAssess:require('./assessment.js');
  const F=typeof module==='undefined'?root.DayAbility:require('./ability.js');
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
    const {add,max,result}=B.counter(),events=[];
    const baselines=new Map(),practised=new Map(),parts=new Set();
    const firstTest=new Map(),reviewed=new Set();
    const activeWeeks=new Set(),months=new Set(),quarters=new Set(),testMonths=new Set();
    const gymWeeks=new Map(),cardioWeeks=new Map(),weighed=new Set();
    const fitness=F.tracker(),journey=T.journey();
    let xp=0;
    const award=(date,label,value)=>{events.push({date,label,xp:value});xp+=value;};
    let days=0,fullDays=0,bestDays=0,cardioDays=0,trained=0;
    let first=true,lastGym=null,lastActive=null,run=0,weekState;
    function assess(t,date,month){
      let measured=false;
      for(const key of A.kinds){
        // A note, interval or heart-rate field alone is not a repeat test.
        const metrics=A.choices[key][2].filter(k=>!k.endsWith('HR')&&t[k]!=null);
        if(!metrics.length)continue;
        measured=true;
        for(const field of metrics){
          if(!firstTest.has(field))firstTest.set(field,month);
          if(firstTest.get(field)!==month&&!reviewed.has(key)){
            add('review',date);reviewed.add(key);
          }
        }
      }
      if(measured&&!testMonths.has(month)){add('test',date);testMonths.add(month);}
    }
    function strength(date,records,entries,week){
      const valid=entries.filter(e=>e.kind==='gym'&&e.status==='done'&&e.workout?.some(ex=>ex.sets.some(s=>s.done)));
      const hadPain=valid.some(e=>e.feel==='pain'||e.workout.some(ex=>ex.feedback==='pain'));
      const full=valid.length>0&&valid.every(e=>e.workout.every(ex=>ex.sets.every(s=>s.done&&!s.skip)))&&
        records.every(r=>r.met&&!['pain','form'].includes(r.feedback))&&!hadPain;
      const n=(gymWeeks.get(week)||0)+1;gymWeeks.set(week,n);
      days++;add('gym',date);
      if(n===1){
        run=lastGym&&C.distance(week,lastGym)===7?run+1:1;
        lastGym=week;max('runWeeks',date,run);
      }
      if(n===2)add('two',date);
      let better=false,repeated=false,free=false,loaded=false,adhoc=false;
      const today=[],moves=new Set(),groups=new Set();
      for(const r of records){
        if(['pain','form'].includes(r.feedback)||!r.met)continue;
        const m=M.get(r.id);
        parts.add(m.group);groups.add(m.group);moves.add(r.id);
        if(!m.db&&r.id!=='pull')free=true;
        if(m.db&&r.sets.every(s=>s.kg>0))loaded=true;
        if(r.single||r.adHoc)adhoc=true;
        add('sets',date,r.count);
        if(r.id==='pull'&&r.unit==='次'&&r.count>=3){
          max('triple',date,r.sets.map(s=>s.reps).sort((a,b)=>b-a)[2]);
        }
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
      if(free){add('body',date);weekState.free=true;}
      if(loaded){add('db',date);weekState.loaded=true;}
      if(adhoc)add('singleLog',date);
      for(const id of moves){
        const count=1+(practised.get(id)||0);
        practised.set(id,count);
        if(count>1)repeated=true;
        if(count===10)add('range',date);
        add('move-'+id,date);
      }
      for(const g of groups){
        add('part'+M.groups.indexOf(g),date);weekState.parts.add(g);
      }
      if(repeated)add('repeat',date);
      max('groups',date,parts.size);max('diverse',date,practised.size);
      if(full){fullDays++;add('full',date);}
      if(better&&full){bestDays++;add('pb',date);}
      if(n<=3){
        award(date,'完成力量练习',20);
        if(full)award(date,'全部目标达成',8);
        if(better&&full)award(date,'动作取得突破',6);
      }
    }
    function cardio(date,t,entries,week,items){
      const sports=new Set();
      function count(wear,sport,minutes,record){
        const kind=wear?.sport||sport;
        items.push(F.aerobic(wear,minutes,sport,record));
        sports.add(kind);
        add('hours',date,wear?.elapsed||minutes*60);
        // Only the walking and running medal series have distance thresholds.
        if(wear?.km&&['walk','run'].includes(kind))add(kind+'Km',date,Math.round(wear.km*1000));
      }
      if(t?.walkMinutes)count(t.wear,'walk',t.walkMinutes,t);
      for(const e of entries){
        if((e.kind==='walk'||e.kind==='aerobic')&&e.status==='done'&&e.minutes>0&&e.feel!=='pain'){
          count(e.wear,e.kind,e.minutes,e);
        }
      }
      if(!sports.size)return false;
      for(const key of sports)if(['walk','run'].includes(key))add(key,date);
      add('cardio',date);cardioDays++;weekState.cardio=true;
      const n=(cardioWeeks.get(week)||0)+1;cardioWeeks.set(week,n);
      if(n<=3)award(date,'完成步行或有氧',10);
      return true;
    }
    function activity(date,week,month){
      add('active',date);trained++;
      if(lastActive&&C.distance(date,lastActive)>7)add('return',date);
      lastActive=date;
      const slot=Number(month.slice(5,7)),quarter=month.slice(0,4)+Math.ceil(slot/3);
      add(['winter','spring','summer','autumn','winter'][Math.floor(slot/3)],date);
      for(const [key,set,id] of [['weeks',activeWeeks,week],['months',months,month],['season',quarters,quarter]]){
        if(!set.has(id)){add(key,date);set.add(id);}
      }
      const {parts:covered,earned,cardio,free,loaded}=weekState;
      const covers=(...parts)=>parts.every(g=>covered.has(g));
      const qualify=(key,ok)=>{
        if(ok&&!earned.has(key)){add(key,date);earned.add(key);}
      };
      qualify('opposing',covers('胸部','背部'));
      qualify('base',covers('臀腿','核心'));
      qualify('upper',covers('胸部','背部','肩部','手臂'));
      qualify('whole',covers(...M.groups));
      qualify('both',free&&loaded);
      qualify('hybrid',covered.size&&cardio);
    }
    for(const date of C.recordDays(db,day).reverse()){
      const d=db.days[date],m=d.measure,month=date.slice(0,7),week=C.monday(date);
      if(weekState?.week!==week)weekState={week,parts:new Set(),earned:new Set()};
      if(d.test)assess(d.test,date,month);
      const records=[];
      P.readDay(d,date,r=>{
        if(r.test){
          if(first){award(date,'首次力量测试',10);first=false;}
        }else if(r.finished)records.push(r);
      });
      if(m?.period==='morning'&&(m.weight!=null||m.fat!=null)&&!weighed.has(week)){
        weighed.add(week);award(date,'本周晨起测量',5);
      }
      const entries=Object.values(d.entries||{});
      if(records.length)strength(date,records,entries,week);
      const items=records.map(F.strength);
      if(d.test)items.push(...F.tests(d.test));
      const aerobic=cardio(date,d.test,entries,week,items);
      const active=!!(records.length||aerobic);
      if(active)activity(date,week,month);
      const state=fitness.log(date,items,d.norm,active);
      max('confirmed',date,state.improved);
      max('maintained',date,state.months);
      journey.advance(date,xp,state);
    }
    events.reverse();
    const ability=fitness.finish(),stage=journey.finish(xp,ability);
    for(const [n,date] of Object.entries(stage.arrivals))max('trail',date,Number(n));
    const medals=result(),current=C.monday(day);
    return {...stage,ability,body:body(db,day),events,days,fullDays,bestDays,cardioDays,trained,
      weekDays:gymWeeks.get(current)||0,weekCardio:cardioWeeks.get(current)||0,
      exercises:practised.size,groups:parts.size,medals,awards:medals.filter(m=>m.earned).length,
      thisWeek:events.filter(e=>e.date>=current).reduce((n,e)=>n+e.xp,0)};
  }
  const api={...T,...B,body,profile};
  if(typeof module!=='undefined')module.exports=api;else root.DayGrowth=api;
})(globalThis);
