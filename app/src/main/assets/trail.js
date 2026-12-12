/* 30 named training levels. All thresholds are application rules, never athlete classifications. */
(function(root){
  'use strict';
  const S=typeof module==='undefined'?root.DayStandards:require('./standards.js');
  const cap=30;
  const regions=[
    ['起步','初试身手 渐入佳境 稳步前行 找到节奏 动作能手',0,'#165e4d','#66ac83','#ffcf78'],
    ['打基础','习惯养成 流畅发力 训练达人 步履轻盈 稳如磐石',1,'#15576b','#65aea9','#ffe19b'],
    ['稳步进阶','更进一步 持之以恒 协调自如 精准控制 厚积薄发',2,'#645325','#b9b165','#ffda8c'],
    ['专项提升','崭露头角 反复磨练 突破自我 收放自如 日益精进',3,'#3e5278','#839abe','#ffcfa9'],
    ['长期巩固','百炼成钢 沉着应对 驾轻就熟 精益求精 历久弥坚',6,'#28516a','#65b7cc','#bbffdb'],
    ['巅峰挑战','攀登高峰 出类拔萃 登峰造极 超越昨天 巅峰时刻',9,'#7d4040','#ce7a68','#ffe49c']
  ].map(([name,titles,art,base,mid,light],id)=>({name,titles:titles.split(' '),id,art,base,mid,light,start:1+id*5}));
  const costs=[50,60,75,95,120,160,210,270,330,410,540,655,800,955,1140,1340,1570,1830,
    2100,2380,2670,2990,3330,3670,4040,4430,4830,5250,5700];
  const totals=[0];
  for(const cost of costs)totals.push(totals[totals.length-1]+cost);
  const xpFor=level=>costs[level-1]||0;
  const required=level=>totals[level-1];
  const bound=n=>Math.max(1,Math.min(cap,Math.trunc(Number(n))||1));
  function placeAt(value){
    const level=bound(value),region=regions[Math.floor((level-1)/5)];
    const landmark=S.landmarks.find(x=>x.level===level);
    return {region,name:region.titles[(level-1)%5],start:region.start,landmark};
  }
  // Each checkpoint stays unlocked after rest. Editing records replays the same checks in calendar order.
  const gates=[2,6,11,16,21,26,30];
  function gate(level,v={}){
    const {activity=0,repeated=0,improved=0,months=0,score=0}=v;
    const checks={
      2:[activity>=1,'完成一次运动','有记录的运动日 '+activity+' 天'],
      6:[repeated>=3,'同一项目在 3 天留下实绩','同一项目最多 '+repeated+' 天'],
      11:[improved>=1||score>=60,'1 项进步已复现，或体测单项达 60 分线','已确认 '+improved+' 项'],
      16:[improved>=2||months>=3||(score>=75&&improved>=1),'2 项进步，或同项保持 3 个月，或 1 项进步且体测单项达 75 分线','已确认 '+improved+' 项 · 同项 '+months+' 个月'],
      21:[improved>=3||months>=6||(score>=85&&improved>=2),'3 项进步，或同项保持 6 个月，或 2 项进步且体测单项达 85 分线','已确认 '+improved+' 项 · 同项 '+months+' 个月'],
      26:[(improved>=3&&months>=6)||months>=12,'3 项进步且其中一项保持 6 个月，或同项保持 12 个月','已确认 '+improved+' 项 · 同项 '+months+' 个月'],
      30:[(improved>=3&&months>=12)||months>=24,'3 项进步且其中一项保持 12 个月，或同项保持 24 个月','已确认 '+improved+' 项 · 同项 '+months+' 个月']
    };
    if(!checks[level])return null;
    const [ok,title,progress]=checks[level];
    return {level,ok,title,progress:progress+(score&&[11,16,21].includes(level)?' · 体测达 '+score+' 分线':'')};
  }
  function rank(points,limit=cap){
    const xp=Math.max(0,Math.trunc(points)||0);
    let level=1;
    while(level<bound(limit)&&xp>=required(level+1))level++;
    const next=xpFor(level),current=Math.min(next,xp-required(level)),remaining=next-current,capped=level===cap;
    return {...placeAt(level),level,xp,next,current,remaining,capped,blocked:!capped&&remaining===0,
      nextName:capped?'':placeAt(level+1).name,percent:capped?100:Math.floor(100*current/next)};
  }
  function journey(){
    const arrivals={};
    let level=1;
    function advance(date,xp,ability){
      while(level<cap&&xp>=required(level+1)&&gate(level+1,ability)?.ok!==false)arrivals[++level]=date;
    }
    function finish(xp,ability){
      const p=rank(xp,level);
      return {...p,arrivals,goal:gate(level+1,ability),checks:gates.map(n=>gate(n,ability))};
    }
    return {advance,finish};
  }
  function visit(p,n){
    const {region,start}=placeAt(n),rows=[];
    for(let level=start;level<start+5;level++){
      const {name,landmark}=placeAt(level),xp=required(level);
      rows.push({level,name,landmark,xp,left:Math.max(0,xp-p.xp),date:p.arrivals[level]||'',
        current:level===p.level,prior:level<p.level,goal:gate(level,p.ability)});
    }
    return {region,start,rows};
  }
  const api={regions,cap,xpFor,required,rank,placeAt,visit,journey,gate,gates};
  if(typeof module!=='undefined')module.exports=api;else root.DayTrail=api;
})(globalThis);
