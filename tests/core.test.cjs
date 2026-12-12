'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const C=require('../app/src/main/assets/core.js');
const S=require('../app/src/main/assets/storage.js');
const date='2024-02-26'; // Monday of a leap week
const fresh=()=>C.create(date);
const day=n=>C.shift(date,n);
function entry(db,d,id,patch={}) {
  const task=C.tasks(db,d).find(item=>item.id===id);
  assert.ok(task,id);
  C.writeEntry(db,d,id,C.entryFor(task,{status:'done',...patch}));
}

test('calendar uses local dates, includes leap days and crosses years',()=>{
  assert.equal(day(3),'2024-02-29');
  assert.equal(C.monday('2023-01-01'),'2022-12-26');
  assert.equal(C.weekday('2023-01-01'),7);
  assert.equal(C.distance(C.shift(date,90),date),90);
  assert.equal(C.validDate('2023-02-29'),false);
  assert.equal(C.validDate('2024-02-29'),true);
  assert.equal(C.validDate('2024-02-31'),false);
  assert.equal(C.validTime('23:59'),true);
  assert.equal(C.validTime('24:00'),false);
  assert.equal(C.validPace('8:05'),true);
  assert.equal(C.validPace('08:60'),false);
  assert.equal(C.validPace('0:00'),false);
});

test('first install is empty and yesterday has no fictional entries',()=>{
  const d=fresh();
  assert.deepEqual(C.recordDays(d),[]);
  assert.deepEqual(C.tasks(d,day(-1)),[]);
  assert.equal(C.count(C.tasks(d,date)).done,0);
  assert.equal(C.tasks(d,date).find(t=>t.type==='walk').time,'18:00');
  assert.equal(C.nextTask(C.tasks(d,date),'10:15').id,'lunch');
  assert.equal(C.tasks(d,day(5)).some(t=>t.type==='weigh'),true);
  assert.equal(C.tasks(d,day(6)).some(t=>t.type==='aerobic'),true);
  assert.equal(C.trainingWeek(d,day(13)),2);
  assert.equal(C.trainingWeek(d,day(14)),3);
});

test('skip is explicit, progress never counts it as completed',()=>{
  const d=fresh();
  const all=C.tasks(d,date).length;
  entry(d,date,'breakfast');
  entry(d,date,'snack',{status:'skip'});
  assert.deepEqual(C.count(C.tasks(d,date)),{done:1,total:all-1,open:all-2,skipped:1,pct:Math.round(100/(all-1))});
  assert.equal(C.stats(d,date,day(6)).mealsDone,1);
  assert.equal(C.count([{status:'skip'}]).pct,0);
});

test('changing the weekly plan leaves history intact, even after an item is removed',()=>{
  const d=fresh();
  const rule=d.routines.find(r=>r.id==='lunch');
  C.revise(d,rule.id,day(1),{...rule,time:'13:25'});
  assert.equal(C.tasks(d,date).find(t=>t.id==='lunch').time,'12:00');
  assert.equal(C.tasks(d,day(1)).find(t=>t.id==='lunch').time,'13:25');
  entry(d,day(2),'lunch',{note:'real log'});
  C.revise(d,rule.id,day(2),null);
  assert.equal(C.tasks(d,day(2)).find(t=>t.id==='lunch').entry.note,'real log');
  assert.equal(C.tasks(d,day(3)).some(t=>t.id==='lunch'),false);
  S.validate(d);
});

test('single dates and four-week intervals remain anchored across month boundaries',()=>{
  const d=fresh();
  d.routines.push({type:'tape',id:'circ',from:day(5),time:'08:20',days:'7',title:'围度',hint:'',every:4});
  d.routines.push({type:'life',id:'one',from:date,until:date,time:'09:15',days:'1',title:'单次',hint:''});
  S.validate(d);
  assert.deepEqual(C.span(date,42).filter(x=>C.tasks(d,x).some(t=>t.id==='circ')),[day(6),day(34)]);
  assert.deepEqual(C.span(date,42).filter(x=>C.tasks(d,x).some(t=>t.id==='one')),[date]);
});

test('a strength assessment changes the next gym day to recovery without moving later workouts',()=>{
  const d=fresh();
  C.ensureDay(d,date).test={pull:4,push:14,squat:16,plank:75,backTired:true,unstable:true};
  d.settings.bar=true;
  assert.equal(C.tasks(d,day(1)).find(t=>t.id==='strength').type,'rest');
  assert.equal(C.tasks(d,day(5)).find(t=>t.id==='strength').type,'gym');
  const planned=C.exercise(d,day(5));
  assert.equal(planned.find(ex=>ex.id==='pull').goal,2);
  assert.equal(planned.find(ex=>ex.id==='plank').goal,20);
  assert.equal(planned.find(ex=>ex.id==='push').goal,7);
  assert.equal(planned.find(ex=>ex.id==='bridge').goal,6);
  assert.ok(!planned.some(ex=>ex.id==='row'));
  d.settings.dumbbell=true;
  assert.ok(C.exercise(d,day(5)).some(ex=>ex.id==='row'));
});

test('a later partial measurement does not discard strength or walking results',()=>{
  const d=fresh();
  C.ensureDay(d,date).test={push:8,plank:87,backTired:true};
  C.ensureDay(d,day(1)).test={walkMinutes:14,backTired:false};
  C.ensureDay(d,day(2)).test={squat:0};
  assert.equal(C.walkTarget(d,day(3)),14);
  const plan=C.exercise(d,day(4));
  assert.equal(plan.find(ex=>ex.id==='push').goal,4);
  assert.equal(plan.find(ex=>ex.id==='plank').goal,20);
  assert(!plan.some(ex=>ex.id==='squat'));
  assert.equal(C.walkTarget(d,date),12);
  S.validate(d);
});

test('only completed consecutive easy walks increase duration, challenging walks reduce it',()=>{
  const d=fresh();
  const walk=(n,feel)=>entry(d,day(n),'walk',{minutes:12,feel});
  walk(0,'easy');walk(1,'easy');walk(2,'fine');walk(3,'easy');
  assert.equal(C.walkTarget(d,day(4)),12);
  walk(4,'easy');walk(7,'easy');
  assert.equal(C.walkTarget(d,day(8)),14);
  walk(8,'hard');
  assert.equal(C.walkTarget(d,day(9)),9);
  assert.equal(C.stats(d,date,day(9)).minutes,84);
});

test('a single good day is held and repeated success promotes at most two exercises',()=>{
  const K=require('../app/src/main/assets/coachlogic.js');
  const d=fresh();
  const workout=C.exercise(d,day(12));
  for(const ex of workout)for(const set of ex.sets)set.done=true;
  entry(d,day(12),'strength',{workout,feel:'easy'});
  const next=K.plan(d,day(15));
  assert.ok(next.every((ex,i)=>ex.goal===workout[i].goal));
  entry(d,day(15),'strength',{workout:C.clone(workout),feel:'easy'});
  const increased=K.plan(d,day(19));
  assert.equal(increased.filter((ex,i)=>ex.goal!==workout[i].goal).length,2);
  assert.equal(C.workoutCount(increased).done,0);
  workout[0].sets[1].done=false;
  assert.equal(K.plan(d,day(19))[0].goal,workout[0].goal);
  assert.equal(C.needsRecovery(d,day(13)),true);
  assert.equal(C.stats(d,date,day(14)).gym,1);
  S.validate(d);
});

test('reminders are opt in, deduplicated, and skip recovery and completed work',()=>{
  const d=fresh();
  assert.deepEqual(C.reminders(d),[]);
  d.settings.notifications=true;
  C.ensureDay(d,date).test={push:1};
  const time=date+'T18:00';
  assert.ok(C.reminders(d,date,2).includes(time));
  assert(!C.reminders(d,date,2).includes(day(1)+'T20:30'));
  entry(d,date,'walk',{minutes:17});
  assert(!C.reminders(d,date,2).includes(time));
  d.routines.push({...d.routines.find(t=>t.id==='walk'),id:'duplicate'});
  const queue=C.reminders(d,date);
  assert.equal(new Set(queue).size,queue.length);
  assert.ok(queue.every(t=>t.length===16 && t.includes('T')));
});

test('morning trend has no imputation, evening or old report values',()=>{
  const d=fresh();
  d.reference={source:'example',weight:70};
  C.ensureDay(d,date).measure={period:'morning',weight:64.1};
  C.ensureDay(d,day(1)).measure={period:'other',weight:65.35};
  C.ensureDay(d,day(3)).measure={period:'morning',waist:75};
  assert.deepEqual(C.series(d,'weight',date,day(4),true),[{day:date,value:64.1}]);
  assert.equal(C.series(d,'weight',date,day(4)).length,2);
  assert.deepEqual(C.series(d,'waist',date,day(4)),[{day:day(3),value:75}]);
  S.validate(d);
});

test('one-off activities and walk tests are included once',()=>{
  const d=fresh();
  C.ensureDay(d,date).test={walkMinutes:16};
  C.writeEntry(d,date,'standalone',{title:'骑车',time:'12:40',kind:'aerobic',status:'done',hint:'',minutes:22});
  assert.equal(C.stats(d,date,date).minutes,38);
  assert.equal(C.count(C.tasks(d,date)).done,1);
  assert.equal(S.decode(JSON.stringify(d)).days[date].entries.standalone.minutes,22);
});

test('backup round-trip handles Chinese notes and disarms notifications and external repo changes',()=>{
  const d=fresh();
  d.settings.notifications=true; d.settings.repo='example/project';
  C.ensureDay(d,date).memo='早餐 \\n🎈 <html> & "test"';
  const parsed=S.decode('\ufeff'+JSON.stringify(d));
  assert.deepEqual(d,parsed);
  const restored=S.prepareImport(fresh(),parsed);
  assert.equal(restored.settings.notifications,false);
  assert.equal(restored.settings.repo,undefined);
  assert.deepEqual(restored.days,d.days);
});

test('private plans merge existing entries and keep user-created routines',()=>{
  const d=fresh(), plan=fresh();
  plan.format='dayweave-plan';
  plan.settings.goal='新目标';
  C.ensureDay(plan,date).test={push:18};
  C.ensureDay(plan,date).memo='sample';
  C.ensureDay(d,date).memo='keep mine';
  d.routines.push({...d.routines[0],id:'r2222'});
  entry(d,date,'lunch');
  const applied=S.prepareImport(d,plan);
  assert.equal(applied.settings.goal,'新目标');
  assert.equal(applied.days[date].memo,'keep mine');
  assert.equal(applied.days[date].test.push,18);
  assert.equal(applied.days[date].entries.lunch.status,'done');
  assert.equal(applied.routines.length,d.routines.length);
  assert.deepEqual(S.prepareImport(applied,plan),applied);
});

test('import can add a scale report to a day with only a tape measurement without replacing local weights',()=>{
  const local=fresh(), plan=fresh();
  plan.format='dayweave-plan';
  C.ensureDay(plan,date).measure={period:'morning',weight:75,report:{source:'Fitdays'},time:'07:15:05'};
  C.ensureDay(local,date).measure={period:'other',waist:82,note:'tape'};
  const merged=S.prepareImport(local,plan);
  assert.deepEqual(merged.days[date].measure,{...plan.days[date].measure,waist:82,note:'tape'});
  assert.deepEqual(C.series(merged,'weight',date,date,true),[{day:date,value:75}]);
  local.days[date].measure.weight=76;
  assert.deepEqual(S.prepareImport(local,plan).days[date].measure,local.days[date].measure);
});

test('untrusted or invalid imports are rejected atomically',()=>{
  const good=fresh();
  for(const mutate of [
    d=>d.version=2,d=>d.settings.start='2024-02-30',d=>d.settings.repo='other.com/foo/bar',
    d=>d.routines[0].days='81',d=>d.routines[0].id='toString',d=>d.routines.push(d.routines[1]),
    d=>d.routines[0].time='25:10',d=>d.routines[0].title='   ',
    d=>d.days[date]={measure:{period:'other',weight:-2}},
    d=>d.days[date]={measure:{period:'morning',fat:101}},
    d=>d.days[date]={test:{plank:20,pace:'10:80'}},
    d=>d.days[date]={test:{pull:2.1}},d=>d.days[date]={test:{walkHR:'xyz'}},
    d=>d.days[date]={entries:{entry:{kind:'unknown'}}},
    d=>d.routines[0].kind='evil',d=>d.days[date]={memo:'x'.repeat(1100)}
  ]) {
    const bad=C.clone(good); mutate(bad);
    assert.throws(()=>S.decode(JSON.stringify(bad)));
  }
  for(const raw of ['{"__proto__":{}}','null','', '[', '12','{"prototype":3}'])assert.throws(()=>S.decode(raw));
  assert.deepEqual(good,fresh());
});
