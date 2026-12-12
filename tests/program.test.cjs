'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const C=require('../app/src/main/assets/core.js');
const M=require('../app/src/main/assets/moves.js');
const K=require('../app/src/main/assets/coachlogic.js');
const P=require('../app/src/main/assets/strength.js');
const S=require('../app/src/main/assets/storage.js');
const W=require('../app/src/main/assets/program.js');
const G=require('../app/src/main/assets/growth.js');

const start='2024-04-01'; // Monday
const date=n=>C.shift(start,n);
const gym=(d,n)=>C.tasks(d,date(n)).find(t=>t.type==='gym');
const info=(d,n)=>W.session(d,date(n),gym(d,n));
const slots=(d,n)=>W.calendar(d,date(n));
const template=(id='p_custom',name='推举练习')=>({id,name,ids:['push','floor','plank']});
const fresh=()=>C.create(start);
function add(d,n,id,nums,feedback='',load,patch={}){
  const sets=nums.map(reps=>({done:true,reps,...(load==null?{}:{kg:load})}));
  const ex={id,sets,unit:M.get(id).unit,goal:Math.min(...nums),targets:nums.slice(),feedback};
  const record={kind:'gym',title:'练习',hint:'',time:'17:00',status:'done',workout:[ex],...patch};
  C.writeEntry(d,date(n),C.uid(),record);
  return record;
}
function advise(d,n,id){
  return P.suggest(d,date(n),K.settings(d),'quick',[id])[0];
}

test('existing preferences and tests shape suggested templates without saving inferred settings',()=>{
  const d=fresh();
  d.settings.goal='训练背部与手臂';
  d.routines.find(W.regular).hint='25–35 分钟';
  d.settings.bar=true;
  C.ensureDay(d,start).test={pull:4,push:7,squat:14,unstable:true,backTired:true,plank:80};
  const before=C.clone(d);
  assert.deepEqual(W.preferences(d),{focus:['背部','手臂'],minutes:30,slow:false});
  const plan=W.compose(d,date(5),'flowA');
  assert.ok(plan.minutes<=30);
  assert.ok(plan.groups.includes('手臂'));
  assert.equal(plan.exs.find(e=>e.id==='pull').goal,2);
  assert.ok(!plan.exs.some(e=>M.get(e.id).db));
  assert.equal(W.next(d,start).date,date(5));
  assert.deepEqual(d,before);
  d.settings.dumbbell=true;
  const b=W.compose(d,date(5),'flowB');
  assert.ok(b.exs.some(e=>e.id==='row'));
  assert.ok(!b.exs.some(e=>['hinge','single'].includes(e.id)));
  assert.ok(!b.exs.some(e=>e.sets.some(s=>s.kg!=null)));
  assert.equal(W.compose(d,date(5),'flowA').exs.find(e=>e.id==='pull').sets.length,2);
  const p=W.setup(d);p.focus=['胸部'];p.minutes=15;
  const compact=W.compose(d,date(5),'focus');
  assert.ok(compact.minutes<=15&&compact.sets>0);
  assert.deepEqual(compact.groups,['胸部']);
  p.focus=['核心'];p.minutes=10;
  assert.deepEqual(W.compose(d,date(5),'focus').groups,['核心']);
  assert.equal(W.compose(d,date(5),'flowA').groups[0],'核心');
  S.validate(d);
});
test('time estimate includes warmup, actual rests, switching and both sides',()=>{
  const a={unit:'次/侧',sets:[{reps:10},{reps:10}],rest:30};
  const b={unit:'秒',sets:[{reps:20}],rest:500};
  assert.equal(W.estimate([]),0);
  assert.equal(W.estimate([a]),Math.ceil((300+130+30)/60));
  assert.equal(W.estimate([a,b]),Math.ceil((300+130+60+20+20)/60));
  const d=fresh();d.settings.dumbbell=true;
  const entry=template();entry.base={push:{fixed:true,sets:4,rest:90,goal:12}};
  W.putTemplate(d,entry);W.setup(d).minutes=10;
  const plan=W.compose(d,start,entry.id);
  assert.ok(plan.over);
  assert.deepEqual(plan.exs.map(e=>e.id),entry.ids);
  assert.equal(plan.exs[0].sets.length,4);
  assert.equal(W.intensity([]),0);
  assert.ok(W.intensity([plan.exs[0]])>W.intensity([K.plan(d,start,null,'quick',['push'])[0]]));
  S.validate(d);
});
test('weekly defaults, prior custom lists and extra sessions can coexist',()=>{
  const d=fresh();
  assert.deepEqual(W.week(d,start).flatMap(w=>w.sessions.map(s=>s.info.key)),['flowA','flowB']);
  d.settings.strength={lists:{home:['incline','bird']}};
  assert.equal(info(d,1).key,'home');
  assert.deepEqual(info(d,1).exs.map(e=>e.id),['incline','bird']);
  const extra={...d.routines.find(W.regular),id:'refinement',extra:true,days:'4'};
  const one={...extra,extra:false,id:'once',from:date(4),days:'5',until:date(4)};
  const fortnight={...extra,extra:false,id:'biweek',every:2,days:'1'};
  d.settings.extraGym=true;
  d.routines.push(extra,one,fortnight);
  const weekly=slots(d,0);
  assert.deepEqual(weekly.filter(s=>s.enabled).map(s=>s.w),[2,6]);
  weekly.forEach(s=>s.enabled=false);
  W.saveCalendar(d,start,weekly);
  assert.ok(d.routines.includes(extra)&&d.routines.includes(one)&&d.routines.includes(fortnight));
  assert.equal(info(d,17).key,'extra');
  assert.equal(slots(d,14).filter(s=>s.enabled).length,0);
  S.validate(d);
});
test('editing one weekday retains former weeks, current ids and reminders and moves a future swap',()=>{
  const d=fresh();
  d.settings.notifications=true;
  const record=C.entryFor(gym(d,1),{workout:info(d,1).exs,status:'open'});
  C.writeEntry(d,date(1),'strength',C.clone(record));
  W.setSwap(d,date(8),'strength','light');
  const before=d.routines.filter(r=>r.type!=='gym');
  const weekly=slots(d,5);
  Object.assign(weekly[5],{key:'focus',time:'17:45'});
  Object.assign(weekly[3],{enabled:true,key:'flowB',time:'17:15',alert:false});
  W.saveCalendar(d,date(5),weekly);
  assert.equal(gym(d,5).id,'strength');
  assert.equal(info(d,5).key,'focus');
  assert.equal(info(d,8).key,'light');
  assert.equal(info(d,15).key,'flowA');
  assert.notEqual(gym(d,8).id,'strength');
  assert.equal(gym(d,1).time,'20:30');
  assert.deepEqual(gym(d,1).entry,record);
  assert.ok(info(d,1).snapshot);
  assert.deepEqual(d.routines.filter(r=>r.type!=='gym'),before);
  assert.equal(C.reminders(d,date(5),7).filter(a=>a===date(5)+'T17:45').length,1);
  assert.ok(!C.reminders(d,date(5),7).includes(date(10)+'T17:15'));
  const length=d.routines.length;
  W.saveCalendar(d,date(5),slots(d,5));
  assert.equal(d.routines.length,length);
  S.validate(d);
});
test('named templates can be reused, renamed, swapped, exported and removed without changing saved work',()=>{
  const d=fresh();d.settings.dumbbell=true;
  const t=template();W.putTemplate(d,t);
  assert.throws(()=>W.putTemplate(d,template('p_other','  '+t.name+' ')),/使用/);
  const plan=slots(d,0);plan[1].key=t.id;W.saveCalendar(d,start,plan);
  const session=info(d,1);assert.equal(session.title,t.name);
  const task=gym(d,1);
  const saved=C.entryFor(task,{workout:session.exs,title:session.title});
  C.writeEntry(d,date(1),task.id,C.clone(saved));
  assert.throws(()=>W.setSwap(d,date(1),task.id,'light'),/开始/);
  const id=gym(d,5).id;
  W.setSwap(d,date(5),id,t.id);
  assert.equal(info(d,5).key,t.id);
  assert.equal(info(d,12).key,'flowB');
  assert.deepEqual(C.recordDays(d),[date(1)]);
  W.putTemplate(d,{...t,name:'新名字',ids:['bird']});
  assert.equal(info(d,5).title,'新名字');
  assert.equal(info(d,8).title,'新名字');
  assert.equal(info(d,1).title,t.name);
  assert.deepEqual(info(d,1).exs,saved.workout);
  const copy=S.decode(JSON.stringify(d));
  assert.deepEqual(W.library(copy),W.library(d));
  W.removeTemplate(copy,t.id);
  assert.deepEqual(gym(copy,1).entry,saved);
  assert.equal(info(copy,5).key,'flowB');
  assert.equal(info(copy,8).key,'flowA');
  assert.equal(C.dayData(copy,date(5)).swaps,undefined);
  S.validate(copy);
});
test('one-time changes can be undone, and disabling a weekday removes its orphan overrides',()=>{
  const d=fresh();
  W.setSwap(d,date(1),'strength','light');
  W.setSwap(d,date(1),'strength','');
  assert.equal(info(d,1).key,'flowA');
  W.setSwap(d,date(5),'strength','focus');
  const plan=slots(d,0);plan[5].enabled=false;
  W.saveCalendar(d,start,plan);
  assert.equal(gym(d,5),undefined);
  assert.equal(C.dayData(d,date(5)).swaps,undefined);
  assert.throws(()=>W.setSwap(d,date(8),gym(d,8).id,'p_missing'));
  const bad=slots(d,0);bad[3].time='28:10';
  assert.throws(()=>W.saveCalendar(d,start,bad));
  S.validate(d);
});
test('backward compatible plan import preserves user-managed training, swaps and custom templates',()=>{
  const d=fresh();W.putTemplate(d,template());
  const plan=slots(d,3);plan[5].key='p_custom';plan[5].time='15:00';
  W.saveCalendar(d,date(3),plan);W.setSwap(d,date(12),gym(d,12).id,'light');
  W.setup(d).minutes=27;
  const newPlan=fresh();newPlan.format='dayweave-plan';
  W.putTemplate(newPlan,template('p_new','另一份'));
  const out=S.prepareImport(d,newPlan);
  assert.equal(info(out,5).key,'p_custom');
  assert.equal(gym(out,5).time,'15:00');
  assert.equal(info(out,12).key,'light');
  assert.equal(W.library(out).length,2);
  assert.equal(W.preferences(out).minutes,27);
  assert.equal(S.prepareImport(fresh(),out).settings.program.templates.length,2);
  S.validate(out);
});
test('each preset can use history, a timed baseline, local lock and global override',()=>{
  const d=fresh();d.settings.dumbbell=true;
  const t=template();
  t.base={push:{goal:6,mode:'count',sets:3,fixed:false},floor:{kg:5,goal:6,sets:3,rest:45,fixed:true},
    plank:{mode:'time',goal:17,rest:0,fixed:false}};
  W.putTemplate(d,t);
  const build=()=>W.compose(d,date(6),t.id).exs;
  assert.equal(build()[0].sets.length,3);
  assert.equal(build()[2].rest,0);
  assert.equal(build()[2].sets[0].reps,17);
  add(d,1,'push',[8,7]);add(d,2,'floor',[7,8],'hard',4);
  const [push,floor]=build();
  assert.deepEqual(push.targets,[8,7]);
  assert.equal(floor.change,'fixed');
  assert.deepEqual([floor.goal,floor.targetKg,floor.rest],[6,5,45]);
  d.settings.coach=K.defaults();
  d.settings.coach.custom.floor={mode:'time',goal:13,kg:4,sets:2,fixed:true};
  const locked=build()[1];
  assert.deepEqual([locked.unit,locked.goal,locked.targetKg,locked.sets.length],['秒',13,4,2]);
  S.validate(d);
});
test('unavailable or paused movements are excluded without destroying the template',()=>{
  const d=fresh();
  const item={...template(),ids:['pull','row','push']};
  W.putTemplate(d,item);
  let plan=W.compose(d,start,item.id);
  assert.deepEqual(plan.missing,['pull','row']);
  assert.deepEqual(plan.exs.map(e=>e.id),['push']);
  add(d,1,'push',[7,7],'pain');
  plan=W.compose(d,date(3),item.id);
  assert.equal(plan.exs.length,0);
  assert.equal(plan.blocked[0].id,'push');
  assert.equal(plan.difficulty,0);
  assert.deepEqual(W.compose(d,date(3),item.id,{all:true}).exs.map(e=>e.id),['pull','row']);
  d.settings.bar=true;d.settings.dumbbell=true;
  d.settings.strength={cleared:{push:date(3)}};
  const allowed=W.compose(d,date(3),item.id);
  assert.deepEqual(allowed.exs.map(e=>e.id),item.ids);
  assert.equal(allowed.exs[2].sets.length,1);
  S.validate(d);
});
test('feedback defaults to normal, with a longer streak for advanced exercises and an optional extra day',()=>{
  const d=fresh();d.settings.bar=true;
  for(const n of [0,3,6])for(const id of ['push','pull'])add(d,n,id,id==='push'?[6,6]:[1,1]);
  assert.equal(P.history(d,date(7)).push[0].feedback,'fine');
  assert.equal(advise(d,8,'push').change,'rep');
  assert.equal(advise(d,8,'pull').need,4);
  assert.deepEqual(advise(d,8,'pull').targets,[1,1]);
  add(d,9,'pull',[1,1]);
  assert.deepEqual(advise(d,12,'pull').targets,[1,1,1]);
  W.setup(d).slow=true;
  assert.equal(advise(d,13,'push').need,4);
  assert.equal(advise(d,13,'pull').need,5);
  add(d,12,'pull',[1,1]);
  assert.equal(advise(d,15,'pull').change,'set');
  S.validate(d);
});
test('omitting a whole movement resets progression without recording a fictitious zero',()=>{
  const d=fresh();
  for(const n of [0,3,6])add(d,n,'push',[6,6]);
  assert.equal(advise(d,8,'push').change,'rep');
  const e=add(d,9,'squat',[6,6]);
  const omitted={id:'push',goal:6,unit:'次',sets:[{done:false,skip:true,reps:6}]};
  e.workout.push(omitted);
  assert.equal(advise(d,12,'push').change,'hold');
  assert.equal(P.history(d,date(12)).push.length,3);
  omitted.feedback='hard';
  assert.equal(advise(d,12,'push').change,'ease');
  assert.equal(advise(d,12,'push').goal,5);
  add(d,12,'push',[6,6]);
  assert.equal(advise(d,14,'push').streak,1);
  S.validate(d);
});
test('invalid plan fields and dangling references are rejected before overwriting local history',()=>{
  const invalid=[
    {minutes:5},{minutes:1000},{minutes:12.5},{slow:1},{focus:['胸部','胸部']},{focus:['其他']},
    {focus:M.groups.slice(0,4)},{templates:[template(),template()]},
    {templates:[template('p_one','A b'),template('p_two','a   B')]},
    {templates:[template('p_ok',' ')]},{templates:[template('builtIn')]},
    {templates:[{...template(),ids:[]}]},{templates:[{...template(),ids:['bird','bird']}]},
    {templates:[{...template(),ids:['walk']}]},
    {templates:[{...template(),base:{bird:{sets:2}}}]},
    {templates:[{...template(),base:{push:{sets:0}}}]},
    {templates:[{...template(),base:{floor:{mode:'bad'}}}]}
  ];
  for(const program of invalid){
    const d=fresh();d.settings.program=program;
    assert.throws(()=>S.decode(JSON.stringify(d)));
  }
  const d=fresh();
  d.routines.find(W.regular).template='p_missing';
  assert.throws(()=>S.validate(d));
  delete d.routines.find(W.regular).template;
  C.ensureDay(d,start).swaps={strength:'p_missing'};
  assert.throws(()=>S.validate(d));
});
test('rank advances on real history only and is recalculated when a result is removed',()=>{
  const d=fresh();
  assert.equal(G.profile(d,start).xp,0);
  assert.equal(G.rank(49).remaining,1);
  assert.equal(G.rank(50).level,2);
  assert.equal(G.rank(110).level,3);
  assert.equal(G.rank(2000).next,540); // Lv.11 → 12, on the 30-level curve.
  C.ensureDay(d,start).test={squat:12};
  C.ensureDay(d,date(3)).test={squat:12};
  const a=add(d,1,'push',[6,6]),b=add(d,4,'push',[7,7]);
  a.status='open';b.status='skip';
  assert.equal(G.profile(d,date(6)).xp,10);
  a.status='done';b.status='done';
  const p=G.profile(d,date(6));
  assert.deepEqual([p.xp,p.level,p.days,p.bestDays,p.fullDays],[72,2,2,1,2]);
  assert.deepEqual(G.profile(d,date(6)),p);
  add(d,4,'push',[8,8],'easy',null,{adHoc:true});
  assert.equal(G.profile(d,date(6)).xp,p.xp);
  delete d.days[date(4)];
  assert.equal(G.profile(d,date(6)).xp,38);
  assert.equal(G.profile(d,date(6)).level,1);
  S.validate(d);
});
test('weight and body fat give weekly context independent of direction and daily changes',()=>{
  const d=fresh();
  const measure=(n,weight,fat,period='morning')=>C.ensureDay(d,date(n)).measure={period,weight,fat};
  measure(0,70,20);measure(2,71,21);measure(8,72,22);measure(9,80,24,'other');
  const p=G.profile(d,date(12));
  assert.equal(p.xp,10);
  assert.equal(p.thisWeek,5);
  assert.equal(p.body.weight.delta,1);
  assert.equal(p.body.fat.value,22);
  assert.equal(p.body.fat.delta,1);
  measure(8,69,18);
  assert.equal(G.profile(d,date(12)).xp,p.xp);
  assert.equal(G.profile(d,date(12)).body.weight.delta,-2);
  S.validate(d);
});
test('progress rewards are capped per week, compare like units and ignore unstable or unfinished work',()=>{
  const d=fresh();
  add(d,0,'curl',[6,6],'',3);
  add(d,2,'curl',[7,7],'',3);
  add(d,4,'curl',[6,6],'',4);
  const first=G.profile(d,date(6));
  assert.equal(first.bestDays,2);
  assert.equal(first.xp,96);
  add(d,6,'curl',[8,8],'',4);
  assert.equal(G.profile(d,date(6)).xp,first.xp);
  const another=add(d,8,'curl',[10,10],'',4);
  another.workout[0].unit='秒';
  assert.equal(G.profile(d,date(9)).bestDays,3);
  add(d,10,'curl',[12,12],'form',4);
  const partial=add(d,12,'curl',[13,13],'',4);
  partial.workout[0].sets[1].done=false;
  const result=G.profile(d,date(13));
  assert.equal(result.bestDays,3);
  assert.equal(result.fullDays,5);
  assert.equal(result.thisWeek,68);
  assert.ok(result.medals.find(b=>b.name==='周周见').earned);
  S.validate(d);
});
test('a typed starting dose overrides older and same-day history once, then adapts without restarting on rename',()=>{
  const d=fresh();d.settings.dumbbell=true;
  add(d,1,'floor',[9,9],'easy',3);
  add(d,4,'floor',[9,9],'easy',3);
  const t={id:'p_press',name:'地板卧推',ids:['floor'],base:{floor:{goal:8,sets:3,mode:'count'}}};
  W.putTemplate(d,t,date(4));
  const show=n=>W.compose(d,date(n),t.id).exs[0];
  assert.deepEqual(show(4).targets,[8,8,8]);
  assert.equal(show(4).targetKg,3);
  assert.equal(show(5).change,'start');
  const prior=W.lookup(d,t.id).base.floor.after;
  assert.ok(prior);
  add(d,4,'floor',[8,8,8],'easy',3);
  assert.equal(show(7).change,'hold');
  add(d,7,'floor',[8,8,8],'easy',3);
  assert.deepEqual(show(10).targets,[9,9,9]);
  t.name='试练组合';t.base.floor.rest=45;
  W.putTemplate(d,t,date(9));
  assert.equal(W.lookup(d,t.id).base.floor.after,prior);
  assert.deepEqual(show(10).targets,[9,9,9]);
  assert.equal(show(10).rest,45);
  t.base.floor.goal=7;
  W.putTemplate(d,t,date(9));
  assert.deepEqual(show(10).targets,[7,7,7]);
  add(d,10,'floor',[7,7,7],'hard',3);
  assert.deepEqual(show(13).targets,[6,6]);
  assert.deepEqual(S.decode(JSON.stringify(d)),d);
});
test('planned movement preview respects template-specific targets, recovery and single-date swaps',()=>{
  const d=fresh();
  W.putTemplate(d,{id:'p_pause',name:'保持',ids:['bird'],base:{bird:{goal:7,sets:3,fixed:true}}});
  const plan=slots(d,0);plan[1].key='p_pause';plan[5].key='light';
  W.saveCalendar(d,start,plan);
  const initial=W.nextForMove(d,start,'bird');
  assert.equal(initial.title,'保持');
  assert.deepEqual(initial.ex.targets,[7,7,7]);
  W.setSwap(d,date(1),gym(d,1).id,'light');
  assert.equal(W.nextForMove(d,start,'bird').ex.sets.length,1);
  add(d,0,'push',[8,8]);
  assert.equal(W.nextForMove(d,start,'bird').date,date(5));
  assert.equal(W.nextForMove(d,start,'floor'),null);
  S.validate(d);
});
test('several weeks of repeated edits work at any weekday and keep old sessions and one-time swaps',()=>{
  for(let day=0;day<7;day++){
    const d=fresh();
    const first=slots(d,0);
    for(const s of first){s.enabled=true;s.key='focus';}
    W.saveCalendar(d,start,first);
    for(let i=0;i<7;i++){
      const n=day+i+7;
      W.setSwap(d,date(n),gym(d,n).id,'light');
    }
    for(let i=day;i<day+7;i++){
      const before=slots(d,i);
      const s=before.find(v=>v.w===C.weekday(date(i)));
      s.key='flowB';s.time='18:45';
      W.saveCalendar(d,date(i),before);
      assert.equal(gym(d,i).time,'18:45');
      assert.equal(info(d,i+7).key,'light');
      assert.equal(info(d,i+14).key,'flowB');
      assert.equal(C.routinesFor(d,date(i+7)).filter(W.regular).length,1);
      S.validate(d);
    }
  }
});
