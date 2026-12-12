/* Optional study routines. A linked item follows another schedule only for its placement.
   Each item still has its own completion, optional amount and reminder. */
(function(root){
  'use strict';
  const C=typeof module==='undefined'?root.DayCore:require('./core.js');
  const subjects={
    words:['背单词','个','记住或复习的单词',/背单词|记单词|词汇|词卡/],
    speak:['多邻国口语','课','完成的口语课',/多邻国|口语|跟读/],
    read:['阅读','页','阅读页数',/阅读|看书|读书/],
    course:['学习课程','节','完成的章节',/听课|网课|课程/],
    review:['每日复习','次','复习次数',/复习|回顾知识/]
  };
  const kinds=Object.keys(subjects);
  const suggested=['words','speak','read'];
  const detect=title=>kinds.find(key=>subjects[key][3].test(title||''));
  const choices=(db,from)=>db.routines.filter(r=>r.type!=='study'&&(!r.until||r.until>=from)&&r.from!==r.until)
    .sort((a,b)=>a.from.localeCompare(b.from)||a.time.localeCompare(b.time))
    .filter((r,i,a)=>a.findIndex(v=>v.id===r.id)===i);
  const anchor=items=>items.find(r=>/陪狗|遛|放风|散步|宠物/.test(r.title));
  const existing=(db,from,kind)=>db.routines.find(r=>(r.type==='study'&&r.study.subject===kind||
    r.type==='life'&&detect(r.title)===kind)&&(!r.until||r.until>=from)&&r.from!==r.until);
  function rule(db,from,subject,parent='',id=C.uid()){
    if(!C.has(subjects,subject))throw Error('请选择学习项目');
    const host=choices(db,from).find(r=>r.id===parent);
    const study=host?{subject,mode:'with',parent:host.id}:{subject,mode:'free'};
    return {id,type:'study',title:subjects[subject][0],study,time:host?.time||'23:59',
      days:'1234567',hint:'',from,alert:false};
  }
  function add(db,from,keys,parent=''){
    if(!C.validDate(from))throw Error('请核对开始日期');
    const next=[];
    for(const key of new Set(keys)){
      if(existing(db,from,key))continue;
      const r=rule(db,from,key,['words','speak'].includes(key)?parent:'');
      db.routines.push(r);next.push(r);
    }
    return next;
  }
  function summary(db,until,length){
    const since=C.shift(until,1-length),days=C.recordDays(db,until).filter(date=>date>=since);
    const byKey={};let total=0,minutes=0;
    const active=new Set();
    for(const date of days)for(const [id,e] of Object.entries(C.entries(db,date))){
      if(e.kind!=='study'||e.status!=='done')continue;
      const k=e.study.subject;
      if(!byKey[k])byKey[k]={count:0,minutes:0,amount:0,records:[]};
      const item=byKey[k];
      item.count++;total++;active.add(date);
      item.minutes+=e.minutes||0;minutes+=e.minutes||0;
      item.amount+=e.amount||0;item.records.push({date,id,e});
    }
    return {total,minutes,days:active.size,byKey};
  }
  const api={subjects,kinds,suggested,detect,choices,anchor,existing,rule,add,summary};
  if(typeof module!=='undefined')module.exports=api;else root.DayStudy=api;
})(globalThis);
