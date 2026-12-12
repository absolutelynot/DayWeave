(function (root) {
  'use strict';
  const N = typeof module === 'undefined' ? root.DayNutrition : require('./nutrition.js');
  const B = typeof module === 'undefined' ? root.DayBowel : require('./bowel.js');
  const C = typeof module === 'undefined' ? root.DayCore : require('./core.js');
  const W = typeof module === 'undefined' ? root.DayProgram : require('./program.js');
  const M = typeof module === 'undefined' ? root.DayMoves : require('./moves.js');
  const badges = typeof module === 'undefined' ? root.DayMedals : require('./medals.js');
  const Standards=typeof module==='undefined'?root.DayStandards:require('./standards.js');
  const medalIds = new Set(badges.catalogue.map(m=>m.id));
  const LIMIT = 32 * 1024 * 1024;
  const ok = (yes,msg) => { if (!yes) throw new Error(msg||'文件内容有误，未修改本机记录'); };
  const fields = (obj,keys) => ok(C.isObject(obj) && Object.keys(obj).every(k=>keys.includes(k)));
  const str = (val,limit=500) => typeof val==='string' && val.length<=limit;
  const num = (val,a,b) => Number.isFinite(val) && val>=a && val<=b;
  const id = key => typeof key==='string' && /^[a-z][a-z0-9_-]{0,40}$/i.test(key) && !(key in Object.prototype);
  const opt = (obj,key,check) => ok(!C.has(obj,key) || check(obj[key]));
  const flag = v => typeof v==='boolean';
  const checkData = (obj,spec,additional) => {
    fields(obj,[...Object.keys(spec),...additional]);
    for (const [key,[,,a,b]] of Object.entries(spec))
      opt(obj,key,v=>num(v,a,b) && (spec!==C.testFields || Number.isInteger(v)));
  };

  const Activity=typeof module==='undefined'?root.DayActivity:require('./activity.js');
  const Study=typeof module==='undefined'?root.DayStudy:require('./study.js');
  function studyData(item,type){
    if(type!=='study'){ok(item.study===undefined&&item.amount===undefined);return;}
    const value=item.study;
    ok(C.isObject(value),'学习项目格式有误');
    fields(value,['subject','mode','parent']);
    ok(typeof value.subject==='string'&&C.has(Study.subjects,value.subject)&&['with','free','clock'].includes(value.mode));
    ok(value.mode==='with'?id(value.parent)&&value.parent!==item.id:value.parent===undefined);
    ok(!item.alert||value.mode==='clock');
    opt(item,'amount',v=>Number.isInteger(v)&&num(v,1,9999));
  }
  function validateRule(r) {
    fields(r,['id','type','time','title','hint','days','from','until','slot','alert','extra','every','minutes','template','study']);
    studyData(r,r.type);
    ok(id(r.id) && C.has(C.types,r.type) && C.validTime(r.time) && C.validDate(r.from));
    ok(str(r.title,36) && r.title.trim() && str(r.hint,160));
    ok(typeof r.days==='string' && /^[1-7]{1,7}$/.test(r.days) && new Set(r.days).size===r.days.length);
    opt(r,'until',v=>C.validDate(v) && v>=r.from);
    opt(r,'slot',v=>['','main','breakfast','snack'].includes(v));
    opt(r,'alert',flag); opt(r,'extra',flag);
    opt(r,'every',v=>Number.isInteger(v)&&num(v,1,52));
    opt(r,'minutes',v=>Number.isInteger(v)&&num(v,1,300));
    opt(r,'template',v=>r.type==='gym'&&id(v));
  }

  function validateTest(t) {
    checkData(t,C.testFields,['unstable','backTired','pace','walkStart','notes','squatNote','bridgeNote','plankNote','walkNote','wear']);
    if(t.wear!==undefined)Activity.validate(t.wear,t,true);
    ok(Object.keys(C.testFields).some(k=>C.has(t,k)),'请至少填写一项测试结果');
    opt(t,'pace',C.validPace); opt(t,'walkStart',C.validTime);
    opt(t,'unstable',flag); opt(t,'backTired',flag);
    for (const k of ['notes','squatNote','bridgeNote','plankNote','walkNote']) opt(t,k,v=>str(v));
  }
  function validateMeasure(m) {
    checkData(m,C.metrics,['period','note','report','time']);
    opt(m,'time',v=>str(v,8) && /^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/.test(v));
    if(m.report!==undefined) {
      checkData(m.report,C.reportDetails,['source','shape','sex','balance']);
      ok(m.report.source==='Fitdays');
      for (const k of ['shape','sex','balance']) opt(m.report,k,v=>str(v,64));
    }
    ok(['morning','other'].includes(m.period));
    ok(Object.keys(C.metrics).some(k=>C.has(m,k)),'请至少输入一个数值');
    opt(m,'note',v=>str(v));
  }
  function validateEntry(e) {
    fields(e,['kind','title','hint','time','slot','status','note','choice','foods','plate','minutes','hr','pace','feel',
      'workout','updated','timerEnd','timerLeft','guide','activity','singleLog','adHoc','study','amount','wear']);
    studyData(e,e.kind);
    if(e.wear!==undefined)Activity.validate(e.wear,e);
    ok(C.has(C.types,e.kind) && str(e.title,36) && e.title.trim() && str(e.hint,256) && C.validTime(e.time));
    ok(['open','done','skip'].includes(e.status));
    opt(e,'slot',v=>['','main','breakfast','snack'].includes(v));
    opt(e,'note',v=>str(v)); opt(e,'choice',v=>str(v,50));
    if(e.plate!==undefined){ok(e.kind==='meal');N.validatePlate(e.plate);}
    opt(e,'foods',v=>Array.isArray(v)&&v.length<=5&&v.every(s=>str(s,12)));
    opt(e,'updated',C.validTime);
    opt(e,'feel',v=>['easy','fine','hard','pain',''].includes(v));
    opt(e,'singleLog',v=>flag(v)&&e.kind==='gym'&&Array.isArray(e.workout)&&e.workout.length===1);
    opt(e,'adHoc',v=>flag(v)&&e.kind==='gym'&&Array.isArray(e.workout));
    opt(e,'minutes',v=>Number.isInteger(v)&&num(v,1,1440));
    opt(e,'hr',v=>Number.isInteger(v)&&num(v,25,260));
    opt(e,'pace',C.validPace);
    opt(e,'timerEnd',v=>Number.isInteger(v)&&num(v,0,9999999999999));
    opt(e,'timerLeft',v=>Number.isInteger(v)&&num(v,0,3600));
    if(e.activity!==undefined) {
      const a=e.activity;
      fields(a,['duration','end','left','paused']);
      ok(['aerobic','walk'].includes(e.kind) && e.status==='open');
      ok(Number.isInteger(a.duration) && num(a.duration,60,18000) && a.duration%60===0 &&
         Number.isInteger(a.left) && num(a.left,0,a.duration) &&
         Number.isInteger(a.end) && num(a.end,0,9999999999999) && flag(a.paused) && a.paused===(a.end===0));
    }
    if (e.workout !== undefined) {
      ok(e.kind==='gym' && Array.isArray(e.workout) && num(e.workout.length,1,24));
      ok(new Set(e.workout.map(ex=>ex.id)).size===e.workout.length);
      for (const ex of e.workout) {
        fields(ex,['id','goal','unit','sets','rest','targets','targetKg','reason','feedback','change']);
        ok(C.has(C.descriptions,ex.id) && ['次','次/侧','秒','秒/侧'].includes(ex.unit) && num(ex.goal,1,3600));
        opt(ex,'rest',v=>Number.isInteger(v)&&num(v,0,900));
        ok(Array.isArray(ex.sets) && num(ex.sets.length,1,12));
        opt(ex,'feedback',v=>['easy','fine','hard','form','pain',''].includes(v));
        opt(ex,'reason',v=>str(v,180));
        opt(ex,'change',v=>['start','fixed','hold','ease','set','rep','load'].includes(v));
        opt(ex,'targets',a=>Array.isArray(a)&&a.length===ex.sets.length&&a.every(v=>Number.isInteger(v)&&num(v,1,3600)));
        opt(ex,'targetKg',v=>num(v,0,300));
        for (const s of ex.sets) {
          fields(s,['done','reps','kg','skip']);
          ok(flag(s.done) && Number.isInteger(s.reps) && num(s.reps,1,3600));
          opt(s,'kg',v=>num(v,0,300));
          opt(s,'skip',flag);
          ok(!(s.skip&&s.done));
        }
      }
    }
    if(e.guide!==undefined) {
      const g=e.guide;
      fields(g,['phase','i','j','side','end','left','duration','paused']);
      ok(Array.isArray(e.workout) && ['prep','work','rest','ready','finished'].includes(g.phase));
      ok(Number.isInteger(g.i) && Number.isInteger(g.j) && e.workout[g.i] && e.workout[g.i].sets[g.j]);
      ok(num(g.end,0,9999999999999) && Number.isInteger(g.end) && num(g.left,0,3600)
        && num(g.duration,0,3600) && [1,2].includes(g.side) && flag(g.paused));
    }
  }
  function validateCoach(cfg) {
    fields(cfg,['rest','prep','sound','vibrate','auto','custom']);
    ok(Number.isInteger(cfg.rest) && num(cfg.rest,0,900) &&
      Number.isInteger(cfg.prep) && num(cfg.prep,0,30) && isFlags(cfg));
    function isFlags(v){return [v.sound,v.vibrate,v.auto].every(flag);}
    ok(C.isObject(cfg.custom));
    for(const [name,p] of Object.entries(cfg.custom)) {
      ok(C.has(C.descriptions,name));
      fields(p,['sets','mode','goal','kg','rest','fixed','since','after']);
      opt(p,'fixed',flag);
      opt(p,'since',C.validDate);
      opt(p,'after',v=>!!p.since&&id(v));
      opt(p,'sets',v=>Number.isInteger(v)&&num(v,1,12));
      opt(p,'mode',v=>['time','count'].includes(v));
      opt(p,'goal',v=>Number.isInteger(v)&&num(v,1,3600));
      opt(p,'kg',v=>num(v,0,300));
      opt(p,'rest',v=>Number.isInteger(v)&&num(v,0,900));
    }
  }
  function validateStrength(s) {
    fields(s,['auto','kit','total','eta','weights','handle','plates','lists','cleared']);
    opt(s,'auto',flag);opt(s,'kit',v=>str(v,50));opt(s,'eta',C.validDate);
    opt(s,'total',v=>num(v,.1,1000));opt(s,'handle',v=>num(v,.01,50));
    opt(s,'plates',v=>Array.isArray(v)&&v.length===3&&v.every(n=>Number.isInteger(n)&&num(n,0,32)));
    opt(s,'weights',a=>Array.isArray(a)&&a.length<=100&&a.every((v,i)=>num(v,.01,300)&&(!i||v>a[i-1])));
    if(s.lists!==undefined){
      fields(s.lists,['a','b','home','extra']);
      for(const list of Object.values(s.lists)){
        ok(Array.isArray(list)&&list.length>=1&&list.length<=16&&list.every(id=>C.has(C.descriptions,id))&&new Set(list).size===list.length);
      }
    }
    if(s.cleared!==undefined){
      fields(s.cleared,Object.keys(C.descriptions));ok(Object.values(s.cleared).every(C.validDate));
    }
  }
  function validateProgram(p){
    fields(p,['minutes','focus','slow','managed','templates']);
    opt(p,'minutes',v=>Number.isInteger(v)&&num(v,10,90));
    opt(p,'focus',v=>Array.isArray(v)&&v.length<=3&&new Set(v).size===v.length&&v.every(g=>M.groups.includes(g)));
    opt(p,'slow',flag);opt(p,'managed',flag);
    if(p.templates===undefined)return;
    ok(Array.isArray(p.templates)&&p.templates.length<=80);
    const keys=new Set(),names=new Set();
    for(const item of p.templates){
      fields(item,['id','name','ids','base']);
      ok(id(item.id)&&item.id.startsWith('p_')&&!keys.has(item.id));
      ok(str(item.name,28)&&item.name.trim()&&!names.has(W.normalizeName(item.name)));
      ok(Array.isArray(item.ids)&&num(item.ids.length,1,16)&&new Set(item.ids).size===item.ids.length&&
        item.ids.every(k=>M.ids.includes(k)));
      if(item.base!==undefined){
        fields(item.base,item.ids);
        validateCoach({rest:90,prep:5,sound:true,vibrate:true,auto:true,custom:item.base});
      }
      keys.add(item.id);names.add(W.normalizeName(item.name));
    }
  }
  function validate(db) {
    fields(db,['format','version','settings','routines','days','reference']);
    ok(['dayweave','dayweave-plan'].includes(db.format) && db.version===1,'版本不支持，请选择日循的计划或备份文件');
    const s = db.settings;
    fields(s,['start','goal','bar','dumbbell','extraGym','notifications','repo','coach','strength','program','nutrition','medalPins']);
    opt(s,'medalPins',v=>Array.isArray(v)&&v.length<=3&&new Set(v).size===v.length&&v.every(id=>medalIds.has(id)));
    if(s.nutrition!==undefined)N.validateSettings(s.nutrition);
    if(s.program!==undefined)validateProgram(s.program);
    const known=k=>W.choices.includes(k)||!!W.lookup(db,k);
    if(s.strength!==undefined)validateStrength(s.strength);
    if(s.coach!==undefined) validateCoach(s.coach);
    ok(C.validDate(s.start) && str(s.goal,48) && s.goal.trim());
    for (const k of ['bar','dumbbell','extraGym','notifications']) ok(flag(s[k]));
    opt(s,'repo',v=>!v || C.validRepo(v));
    ok(Array.isArray(db.routines) && db.routines.length<=4096);
    const last = new Map();
    for (const r of db.routines.slice().sort((a,b)=>String(a.from).localeCompare(String(b.from)))) {
      validateRule(r);
      opt(r,'template',known);
      ok(!last.has(r.id) || last.get(r.id)<r.from,'日程日期冲突');
      last.set(r.id,r.until||'9999-12-31');
    }
    ok(C.isObject(db.days) && Object.keys(db.days).length<=20000);
    const bowelIds=new Set();
    for (const [date,d] of Object.entries(db.days)) {
      ok(C.validDate(date));
      fields(d,['measure','entries','test','memo','swaps','bowel','norm']);
      opt(d,'norm',Standards.valid);
      if(d.bowel!==undefined)B.validate(d.bowel,bowelIds);
      if(d.swaps!==undefined)ok(C.isObject(d.swaps)&&Object.keys(d.swaps).length<=200&&
        Object.entries(d.swaps).every(([key,val])=>id(key)&&known(val)));
      opt(d,'memo',v=>str(v,1000));
      if (d.measure!==undefined) validateMeasure(d.measure);
      if (d.test!==undefined) validateTest(d.test);
      if (d.entries!==undefined) {
        ok(C.isObject(d.entries) && Object.keys(d.entries).length<=200);
        for (const [key,e] of Object.entries(d.entries)) {ok(id(key));validateEntry(e);}
      }
    }
    if (db.reference!==undefined) {
      const r=db.reference;
      fields(r,['height','weight','fat','muscle','source']);
      ok(str(r.source,240));
      opt(r,'height',v=>num(v,70,260)); opt(r,'weight',v=>num(v,15,450));
      opt(r,'fat',v=>num(v,1,90)); opt(r,'muscle',v=>num(v,1,300));
    }
    return db;
  }
  function decode(text) {
    ok(str(text,LIMIT)&&(text.length<=LIMIT/3||new TextEncoder().encode(text).length<=LIMIT),'文件太大，最大支持 32 MB');
    let obj;
    try {
      obj=JSON.parse(text.replace(/^\uFEFF/,''),(key,v)=>{
        if (['__proto__','constructor','prototype'].includes(key)) throw new Error();
        return v;
      });
    } catch (_) { throw new Error('无法解析，请选择日循导出的 JSON 文件'); }
    return validate(obj);
  }

  function prepareImport(current,incoming) {
    validate(incoming);
    const next=C.clone(incoming);
    const plan=next.format==='dayweave-plan';
    next.format='dayweave';
    // The backup cannot grant itself a permission or switch the configured update repository.
    next.settings.notifications=false;
    delete next.settings.repo;
    if (current.settings.repo) next.settings.repo=current.settings.repo;
    if (plan) {
      B.mergePlan(current,next);
      delete next.settings.medalPins;
      if(current.settings.medalPins)next.settings.medalPins=current.settings.medalPins.slice();
      for (const [day,local] of Object.entries(current.days)) {
        const incomingDay = next.days[day] || {};
        const merged={...incomingDay,...C.clone(local)};
        if(incomingDay.bowel)merged.bowel=incomingDay.bowel;
        if(incomingDay.entries || local.entries)merged.entries={...(incomingDay.entries||{}),...C.clone(local.entries||{})};
        // A circumference-only entry can coexist with an imported scale report.
        if(local.measure && incomingDay.measure) {
          const m=local.measure, other=incomingDay.measure;
          const hasScale=Object.keys(C.metrics).some(k=>!C.tapeKeys.includes(k) && m[k]!=null);
          if(!hasScale) merged.measure={...other,...C.clone(m),period:other.period};
          else for(const k of C.tapeKeys)if(m[k]==null && other[k]!=null)merged.measure[k]=other[k];
        }
        next.days[day]=merged;
        if(incomingDay.test?.wear)Activity.mergeWalk(next,day,local,incomingDay);
      }
      if(current.reference) next.reference=C.clone(current.reference);
      if(current.settings.nutrition)next.settings.nutrition=C.clone(current.settings.nutrition);
      if(current.settings.coach) next.settings.coach=C.clone(current.settings.coach);
      if(current.settings.program){
        const merged={...W.prefs(next),...C.clone(current.settings.program)};
        const saved=C.clone(W.library(current));
        for(const t of W.library(next))if(!saved.some(x=>x.id===t.id||W.normalizeName(x.name)===W.normalizeName(t.name)))saved.push(t);
        if(saved.length)merged.templates=saved;
        next.settings.program=merged;
        if(merged.managed){
          const prev=current.routines.filter(r=>W.regular(r)||r.template);
          const ids=new Set(prev.map(r=>r.id));
          next.routines=next.routines.filter(r=>!W.regular(r)&&!ids.has(r.id)).concat(C.clone(prev));
        }
      }
      if(current.settings.strength)next.settings.strength={...(next.settings.strength||{}),...C.clone(current.settings.strength)};
      if(current.settings.dumbbell)next.settings.dumbbell=true;
      // Keep the user's own study schedules when a plan supplies the same daily preset.
      const owned=new Set(current.routines.filter(r=>r.type==='study').map(r=>r.id));
      const replaceable=incoming.routines.filter(x=>x.type==='study'&&x.from!==x.until&&
        (owned.has(x.id)||current.routines.some(r=>r.id.startsWith('r')&&r.from!==r.until&&(!r.until||r.until>=x.from)&&
          (r.type==='study'?r.study.subject:r.type==='life'?Study.detect(r.title):null)===x.study.subject))&&
        (owned.has(x.id)||!Object.values(next.days).some(v=>v.entries?.[x.id])));
      const replaced=new Set(replaceable.map(x=>x.id));
      next.routines=next.routines.filter(x=>!replaced.has(x.id));
      for(const r of current.routines) {
        if((r.id.startsWith('r')||owned.has(r.id))&&!next.routines.some(x=>x.id===r.id&&x.from===r.from)&&
          (replaced.has(r.id)||!incoming.routines.some(x=>x.id===r.id)))
          next.routines.push(C.clone(r));
      }
    }
    return validate(next);
  }

  const api={LIMIT,decode,validate,validateTest,validateMeasure,validateEntry,validateRule,prepareImport};
  if(typeof module!=='undefined') module.exports=api;
  else root.DayStorage=api;
})(globalThis);
