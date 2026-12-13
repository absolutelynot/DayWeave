/* Longitudinal, within-person comparisons. No attempt to estimate a VO2max, percentile or physiological limit. */
(function(root){
  'use strict';
  const M=typeof module==='undefined'?root.DayMoves:require('./moves.js');
  const S=typeof module==='undefined'?root.DayStandards:require('./standards.js');
  const P=typeof module==='undefined'?root.DayStrength:require('./strength.js');
  const A=typeof module==='undefined'?root.DayAssess:require('./assessment.js');
  const activity=typeof module==='undefined'?root.DayActivity:require('./activity.js');
  const fmt=n=>String(Number(n.toFixed(2)));
  function label(r){
    if(r.seconds){
      const seconds=r.seconds%60;
      return Math.floor(r.seconds/60)+' 分'+(seconds?seconds+' 秒':'')+(r.speed?' · '+fmt(r.speed)+' km/h':'')+
        (r.hr?' · 心率 '+r.hr:'');
    }
    return (r.load?fmt(r.load)+' kg · ':'')+(r.sets?r.sets+' 组 × ':'')+r.amount+' '+r.unit;
  }
  function strength(r){
    const m=M.get(r.id),load=P.uniformWeight(r);
    if(!r.finished||!r.met||r.unit!==m.unit||['pain','form'].includes(r.feedback))return;
    if((m.db&&!(load>0))||(load==null&&r.sets.some(s=>s.kg>0)))return;
    return {id:r.id,key:r.id+'|'+r.unit+'|'+r.count+'|'+(load>0?'load':'free'),
      name:m.name,source:'力量',amount:Math.min(...r.sets.map(s=>s.reps)),load:load||0,unit:r.unit,sets:r.count};
  }
  function tests(t){
    const out=[];
    for(const key of A.kinds){
      if(key==='walk'||(key==='plank'&&t.backTired)||(key==='single'&&t.unstable))continue;
      const [name,,fields]=A.choices[key],required=fields.filter(k=>!k.endsWith('HR'));
      if(required.some(field=>t[field]==null))continue;
      const amount=Math.min(...required.map(k=>t[k]));
      const unit=key==='balance'||key==='plank'?'秒':key==='deadbug'?'对':'次';
      out.push({id:key,key:'test|'+key,name,source:'体测',amount,unit,load:0});
    }
    return out;
  }
  function aerobic(wear,minutes,kind,record={}){
    const type=wear?.sport||kind;
    // Generic cardio may describe different activities on different days.
    if(!['walk','run','cycle','swim'].includes(type))return;
    const seconds=wear?.elapsed||minutes*60;
    if(seconds<60)return;
    const swimming=type==='swim';
    const km=swimming?wear?.meters/1000:wear?.km;
    const pace=activity.paceSeconds(swimming?wear?.swimPace:wear?.pace||record.pace);
    const speed=km?km*3600/seconds:wear?.speed||(pace?(swimming?360:3600)/pace:0);
    const hr=wear?.hr||record.hr||record.walkHR;
    const effort=['easy','fine','hard'].indexOf(record.feel);
    return {id:type,key:type+'|'+(speed?'speed':'time'),name:activity.sports[type],source:'有氧',seconds,speed,hr,effort};
  }
  function improved(a,b){
    if(a.seconds){
      if(!a.speed||(a.hr&&b.hr&&b.hr>a.hr+5)||(a.effort>=0&&b.effort>a.effort))return false;
      const ratio=b.seconds/a.seconds;
      return (ratio>=.8&&ratio<=1.2&&b.speed+1e-8>=a.speed*1.05)||
        (ratio>=1.2&&b.speed+1e-8>=a.speed);
    }
    const delta=a.unit.startsWith('秒')?5:1;
    return (b.load>=a.load&&b.amount>=a.amount+delta)||
      (a.load>0&&b.load>a.load&&b.amount>=a.amount);
  }
  function tracker(){
    const entries=new Map(),skills=new Set(),bySkill=new Map(),markers=[];
    let repeated=0,months=0,score=0,activity=0;
    const values=()=>({repeated,months,improved:skills.size,score,activity});
    function log(date,items,norm,active){
      if(active)activity++;
      if(norm){
        const tests=S.compare(norm).filter(v=>v.value!=null);
        score=Math.max(score,...tests.map(v=>v.score));
        markers.push({date,...norm,tests});
      }
      const session=new Map();
      for(const r of items){
        if(!r)continue;
        const other=session.get(r.key),past=entries.get(r.key);
        // Count at most one appearance per date; don't treat another set that day as a retest.
        if(!other||(past&&improved(past.base,r)&&!improved(past.base,other))||
          (r.load===other.load&&r.amount>other.amount)||(r.load>other.load&&r.amount>=other.amount)||
          (r.seconds>other.seconds&&(!past||!improved(past.base,other))))session.set(r.key,r);
      }
      for(const [key,r] of session){
        if(!entries.has(key))entries.set(key,{base:r,since:date,days:0,gains:0,dates:new Set()});
        const e=entries.get(key);
        e.days++;e.last=r;e.date=date;
        if(r.seconds||r.amount>0)repeated=Math.max(repeated,e.days);
        e.higher=e.days>1&&improved(e.base,r);
        if(!e.higher)continue;
        e.gains++;e.dates.add(date.slice(0,7));e.bestDate=date;e.better=r;
        if(e.gains>=2){
          skills.add(r.id);
          months=Math.max(months,e.dates.size);
          if(!bySkill.has(r.id))bySkill.set(r.id,date);
        }
      }
      return values();
    }
    function finish(){
      const rows=[...entries.values()].map(e=>({
        id:e.base.id,key:e.base.key,name:e.base.name,source:e.base.source,when:e.since,date:e.date,
        baseline:label(e.base),last:label(e.last),days:e.days,months:e.dates.size,gains:e.gains,
        better:e.better?label(e.better):'',bestDate:e.bestDate||'',higher:e.higher,
        timed:!!e.base.seconds&&!e.base.speed
      })).sort((a,b)=>Number(b.gains>=2)-Number(a.gains>=2)||b.date.localeCompare(a.date)||b.days-a.days);
      return {...values(),rows,markers:markers.reverse(),confirmed:Object.fromEntries(bySkill)};
    }
    return {log,finish};
  }
  const api={tracker,improved,strength,tests,aerobic};
  if(typeof module!=='undefined')module.exports=api;else root.DayAbility=api;
})(globalThis);
