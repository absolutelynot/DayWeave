'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const C=require('../app/src/main/assets/core.js');
const K=require('../app/src/main/assets/coachlogic.js');
const M=require('../app/src/main/assets/moves.js');
const P=require('../app/src/main/assets/strength.js');
const S=require('../app/src/main/assets/storage.js');

const start='2024-04-01';
const on=n=>C.shift(start,n);
function ready(){
  const d=C.create(start);
  d.settings.dumbbell=true;d.settings.bar=true;
  d.settings.strength={auto:true,weights:[1,2,3,4,4.25,5,6]};
  d.settings.coach=K.defaults();
  return d;
}
function add(d,n,id,nums,kg,feedback='easy',other={}){
  const unit=other.unit||M.get(id).unit;
  const sets=nums.map((reps,i)=>{
    const v=Array.isArray(kg)?kg[i]:kg;
    return {done:true,reps,...(v==null?{}:{kg:v})};
  });
  const e={kind:'gym',status:'done',title:'练习',time:'17:30',hint:'',feel:'fine',
    workout:[{id,sets,goal:nums[0],unit,feedback,targets:nums.slice(),rest:45}]};
  const ref=C.uid();
  C.writeEntry(d,on(n),ref,e);
  return e;
}
const advice=(d,n,id,key='quick')=>P.suggest(d,on(n),K.settings(d),key,[id])[0];
const plan=(d,n,id)=>P.makeExercise(advice(d,n,id));

test('all muscle groups offer an exercise with and without equipment',()=>{
  assert.equal(new Set(M.ids).size,M.ids.length);
  for(const region of M.groups){
    for(const kind of ['无器械','有器械'])assert.ok(M.filterIds('',region,kind).length,region+' '+kind);
  }
  assert.ok(M.filterIds('','背部','有器械').includes('pull'));
  assert.ok(!M.filterIds('','','无器械').includes('pull'));
  assert.deepEqual(M.filterIds('背阔 肌','背部','哑铃'),['row']);
  assert.ok(M.filterIds('肱二头').includes('curl'));
  assert.ok(M.filterIds('高脚杯').includes('goblet'));
  assert.deepEqual(M.filterIds(' rDl '),['hinge']);
  assert.deepEqual(M.filterIds('推举','手臂'),[]);
  assert.equal(M.get('walk').unit,'分钟');
  for(const id of M.ids){
    const m=M.get(id);
    assert.ok(m.primary&&m.cue&&m.error&&m.regions.length);
    assert.ok(m.high>=m.low&&m.start>=m.low&&m.start<=m.high);
    assert.ok(M.groups.includes(m.group));
  }
});

test('weekly scheduling preserves past weigh-ins and a single alert on its chosen weekday',()=>{
  const d=ready();d.settings.notifications=true;
  const original=d.routines.find(r=>r.id==='weight');
  C.ensureDay(d,on(5)).measure={weight:64,period:'morning'};
  C.revise(d,original.id,on(7),{...original,days:'4',every:1,time:'08:11'});
  assert.equal(C.span(on(7),7).filter(x=>C.tasks(d,x).some(t=>t.type==='weigh')).length,1);
  assert.deepEqual(C.reminders(d,on(7),7).filter(x=>x.endsWith('08:11')),[on(10)+'T08:11']);
  assert.equal(C.tasks(d,on(5)).find(t=>t.type==='weigh').time,'07:30');
  assert.deepEqual(C.series(d,'weight',start,on(20),true),[{day:on(5),value:64}]);
  S.validate(d);
});

test('the dumbbell kit is opt-in, and both templates retain separate custom lists',()=>{
  const d=ready();
  C.ensureDay(d,start).test={pull:3,push:9,unstable:true,backTired:true};
  assert.equal(P.rotation(d,on(1)),'a');
  assert.equal(P.rotation(d,on(5)),'b');
  assert.ok(P.template(d,on(1)).includes('floor'));
  assert.ok(P.template(d,on(5)).includes('push'));
  assert.ok(!P.template(d,on(5)).includes('hinge'));
  assert.equal(P.nextDate(d,start),on(5));
  d.settings.strength.lists={a:['row','incline','pull'],b:['curl','squat'],home:['bird','incline']};
  assert.deepEqual(K.plan(d,on(1)).map(e=>e.id),['row','incline','pull']);
  assert.deepEqual(K.plan(d,on(5)).map(e=>e.id),['curl','squat']);
  d.settings.dumbbell=false;
  assert.deepEqual(K.plan(d,on(5)).map(e=>e.id),['bird','incline']);
  d.settings.dumbbell=true;d.settings.bar=false;
  assert.deepEqual(K.plan(d,on(1)).map(e=>e.id),['row','incline']);
  S.validate(d);
});

test('plate math uses the mass of one handle with clips and four symmetric ends',()=>{
  assert.deepEqual(P.weightsForPair(.75,[4,4,4]).map(a=>a.kg),[.75,1.75,3.25,4.25,5.75,6.75,8.25,9.25]);
  assert.deepEqual(P.weightsForPair(.6,[3,2,0]),[{kg:.6,parts:[]}]);
  assert.deepEqual(P.weightsForPair(1,[0,8,4]).find(r=>r.kg===6).parts,[2.5]);
  assert.deepEqual(P.weightsForPair(0,[4,4,4]),[]);
  assert.deepEqual(P.weightsForPair(1,[4.5,4,0]),[]);
  assert.deepEqual(P.weightsForPair(1,[4,-4,0]),[]);
});

test('first assessment and later regular, spontaneous and single exercise logs remain distinct',()=>{
  const d=ready();
  C.ensureDay(d,start).test={pull:3,bridgeL:7,bridgeR:9,plank:45};
  add(d,4,'pull',[8,8,8]).adHoc=true;
  add(d,4,'pull',[4,6]).singleLog=true;
  add(d,5,'pull',[6,8]).status='open';
  add(d,6,'pull',[9,9]).status='skip';
  add(d,7,'bridge',[7,7]);
  add(d,9,'curl',[8,10],[2.5,3]);
  add(d,10,'curl',[20,20],2.5,'fine',{unit:'秒'});
  const idx=P.history(d,on(10));
  assert.equal(idx.pull.length,4);
  assert.equal(P.label(idx.pull[0]),'3 次');
  assert.equal(P.label(idx.pull[1]),'8 次 × 3 组');
  assert.equal(P.label(idx.single[0]),'左 7 次 · 右 9 次');
  assert.equal(idx.single[0].peak,7);
  assert.equal(idx.bridge.length,1);
  assert.equal(P.label(idx.curl[0]),'2.5 kg × 8 次 × 1 组，3 kg × 10 次 × 1 组');
  assert.deepEqual(P.series(idx.pull,'次','peak').map(p=>p.value),[3,8]);
  assert.deepEqual(P.series(idx.pull,'次','total').map(p=>p.value),[34]);
  assert.deepEqual(P.series(idx.curl,'次','maxKg').map(p=>p.value),[3]);
  assert.deepEqual(P.series(idx.curl,'秒','peak').map(p=>p.value),[20]);
  assert.equal(C.stats(d,on(4),on(4)).gym,1);
  assert.equal(C.stats(d,on(5),on(6)).gym,0);
  assert.equal(P.history(d,on(6)).curl,undefined);
  assert.ok(C.needsRecovery(d,on(5)));
  S.validate(d);
});

test('spontaneous practice reuses actual per-set weight, volume, mode and rest time',()=>{
  const d=ready();
  add(d,2,'curl',[7,8,9],[2,2.25,2.25]);
  const mixed=plan(d,4,'curl');
  assert.deepEqual(mixed.sets.map(x=>x.kg),[2,2.25,2.25]);
  assert.deepEqual(mixed.sets.map(x=>x.reps),[7,8,9]);
  assert.equal(mixed.change,'hold');
  assert.equal(mixed.rest,45);
  const stored=add(d,5,'row',[23,23],3,'fine',{unit:'秒/侧'});
  const next=plan(d,8,'row');
  assert.equal(next.unit,'秒/侧');
  assert.equal(next.targetKg,3);
  assert.deepEqual(next.sets.map(s=>s.reps),[23,23]);
  assert.ok(next.sets.every(s=>!s.done));
  next.sets[0].kg=7;
  assert.equal(stored.workout[0].sets[0].kg,3);
  S.validate(d);
});

test('progression requires distinct dates and consensus rather than repeated taps',()=>{
  const d=ready();
  add(d,1,'pull',[1,1]);
  add(d,1,'pull',[1,1]);
  assert.equal(advice(d,4,'pull').change,'hold');
  add(d,4,'pull',[1,1]);
  assert.equal(advice(d,4,'pull').change,'hold');
  assert.equal(advice(d,7,'pull').need,3);
  add(d,7,'pull',[1,1]);
  assert.deepEqual(advice(d,10,'pull').targets,[1,1,1]);
  add(d,10,'pull',[1,1,1]);
  add(d,13,'pull',[1,1,1]);
  add(d,16,'pull',[1,1,1]);
  assert.deepEqual(advice(d,19,'pull').targets,[2,1,1]);
  C.ensureDay(d,on(20)).test={pull:6};
  assert.equal(advice(d,21,'pull').change,'start');
  assert.equal(plan(d,21,'pull').goal,3);
  S.validate(d);
});

test('repetition and duration advance only after consistent, manageable sessions',()=>{
  const d=ready();
  for(const i of [1,4]){
    add(d,i,'plank',[20,20],null,'easy');
    add(d,i,'row',[9,9],3,'fine');
    add(d,i,'curl',[8,8],null,'easy');
  }
  assert.deepEqual(advice(d,7,'plank').targets,[25,25]);
  assert.equal(advice(d,7,'row').change,'hold');
  assert.equal(advice(d,7,'curl').change,'hold');
  add(d,7,'row',[9,9],3,'fine');
  assert.deepEqual(advice(d,10,'row').targets,[10,10]);
  const paused=add(d,11,'row',[14,14],3,'easy');
  paused.status='open';
  assert.deepEqual(advice(d,12,'row').targets,[10,10]);
  S.validate(d);
});

test('new load must be a confirmed attainable step, within 10%, with reserve on two days',()=>{
  const d=ready();
  for(const i of [1,4]){
    add(d,i,'curl',[15,15,15],4,'easy');
    add(d,i,'floor',[12,12,12],2,'easy');
    add(d,i,'lateral',[15,15,15],4,i===1?'fine':'easy');
  }
  const next=advice(d,6,'curl');
  assert.equal(next.change,'load');
  assert.equal(next.kg,4.25);
  assert.ok(next.targets.every(x=>x<15));
  assert.equal(advice(d,6,'floor').change,'hold');
  assert.equal(advice(d,6,'lateral').change,'hold');
  d.settings.strength.weights=[];
  assert.equal(advice(d,6,'curl').change,'hold');
  d.settings.strength.total=25;
  assert.equal(plan(d,6,'hammer').sets[0].kg,undefined);
  S.validate(d);
});

test('incomplete sets, difficult technique, inactivity and discomfort take priority',()=>{
  const d=ready();
  const partial=add(d,1,'floor',[12,12,12],4);
  partial.workout[0].sets[2]={reps:12,kg:4,done:false,skip:true};
  assert.deepEqual(advice(d,5,'floor').targets,[12,12]);
  assert.equal(advice(d,5,'floor').change,'ease');
  add(d,3,'squat',[8,8],null,'form');
  add(d,3,'curl',[9,9],4,'hard');
  assert.equal(advice(d,5,'squat').goal,7);
  assert.equal(advice(d,5,'curl').goal,8);
  add(d,4,'calf',[15,15],3);
  assert.equal(advice(d,26,'calf').change,'ease');
  const bad=add(d,5,'row',[7,8],4,'pain');
  assert.ok(advice(d,8,'row').blocked);
  assert.ok(!K.plan(d,on(8)).some(e=>e.id==='row'));
  bad.workout[0].sets.forEach(set=>set.done=false);
  assert.equal(P.history(d,on(8)).row,undefined);
  assert.ok(advice(d,8,'row').blocked);
  d.settings.strength.cleared={row:on(8)};
  assert.ok(advice(d,7,'row').blocked);
  assert.deepEqual(advice(d,9,'row').targets,[6]);
  add(d,9,'row',[6],2,'fine');
  assert.equal(advice(d,10,'row').change,'hold');
  S.validate(d);
});
test('manual targets and disabled progression preserve user controls',()=>{
  const d=ready();
  for(const i of [1,3,5])add(d,i,'curl',[10,10],3);
  d.settings.coach.custom.curl={kg:2.5,sets:4,goal:7,rest:61,fixed:true};
  const fixed=plan(d,7,'curl');
  assert.deepEqual(fixed.targets,[7,7,7,7]);
  assert.equal(fixed.rest,61);
  assert.equal(fixed.targetKg,2.5);
  d.settings.coach.custom.curl.fixed=false;
  assert.equal(advice(d,7,'curl').change,'rep');
  d.settings.coach.custom.curl.since=on(6);
  assert.equal(advice(d,7,'curl').goal,7);
  d.settings.strength.auto=false;
  assert.equal(advice(d,7,'curl').change,'fixed');
  S.validate(d);
});
test('alternating sides keeps the shorter actual duration',()=>{
  const d=ready(),cfg=K.settings(d);
  const workout=[plan(d,1,'march')];
  const start=K.work(workout,{i:0,j:0,side:1},100);
  const second=K.complete(workout,cfg,start,9100,9);
  const actual=K.work(workout,second,15000);
  assert.equal(actual.duration,9);
  K.complete(workout,cfg,actual,21000,6);
  assert.deepEqual(workout[0].sets[0],{reps:6,done:true});
});
test('older training records remain readable after local migration and round trips',()=>{
  const d=ready();
  const entry=add(d,3,'curl',[7,7],2.5);
  entry.adHoc=true;entry.workout[0].change='start';entry.workout[0].targetKg=2;
  d.settings.strength.lists={a:['floor','curl'],home:['bird','plank']};
  const source=C.create(start);source.format='dayweave-plan';
  const merged=S.prepareImport(d,source);
  assert.deepEqual(merged.days,d.days);
  assert.deepEqual(merged.settings.strength,d.settings.strength);
  assert.deepEqual(merged.settings.coach,d.settings.coach);
  assert.ok(merged.settings.dumbbell);
  const legacy=C.create(start);
  add(legacy,1,'squat',[5,5]).workout.forEach(ex=>{delete ex.targets;delete ex.feedback;});
  assert.equal(plan(S.decode(JSON.stringify(legacy)),4,'squat').goal,5);
  assert.deepEqual(S.decode(JSON.stringify(merged)),merged);
});
test('invalid lists, labels, weights, dates, targets and modes are rejected on import',()=>{
  const d=ready();
  for(const bad of [{weights:[2,1]},{weights:[1,1]},{plates:[4,4,4.5]},{cleared:{pull:'no'}},
    {handle:-2},{lists:{a:['pull','pull']}},{lists:{a:['constructor']}},{lists:{a:['walk']}},
    {lists:{b:[]}},{eta:'2024-02-31'},{auto:'on'},{kit:1}]){
    d.settings.strength=bad;assert.throws(()=>S.validate(d));
  }
  d.settings.strength={};
  const e=add(d,2,'push',[6,6]);
  for(const bad of [{targets:[1]},{feedback:'?'},{change:'huge'},{targetKg:1000}]){
    const copy=C.clone(e);Object.assign(copy.workout[0],bad);
    assert.throws(()=>S.validateEntry(copy));
  }
  d.settings.coach.custom.push={fixed:true,since:'bad'};
  assert.throws(()=>S.validate(d));
});

test('new symptoms on the same day override an earlier acknowledgement',()=>{
  const d=ready();
  add(d,2,'push',[6,6],null,'pain');
  d.settings.strength.cleared={push:on(5)};
  assert.equal(advice(d,5,'push').change,'ease');
  add(d,5,'push',[2],null,'pain');
  assert.ok(advice(d,6,'push').blocked);
  S.validate(d);
});
test('different units break a streak and a difficult minimum-rep effort drops a set',()=>{
  const d=ready();
  add(d,1,'push',[8,8]);
  add(d,3,'push',[22,22],null,'easy',{unit:'秒'});
  add(d,5,'push',[8,8]);
  assert.equal(advice(d,7,'push').change,'hold');
  add(d,6,'pull',[1,1],null,'hard');
  assert.deepEqual(advice(d,9,'pull').targets,[1]);
});
test('recent practice can establish ability without repeating a max assessment',()=>{
  const d=ready();d.settings.dumbbell=false;
  for(const id of ['pull','push']){
    const reps=id==='pull'?3:7;
    assert.ok(!P.template(d,on(2)).includes(id));
    add(d,1,id,[reps,reps]);
    add(d,4,id,[reps,reps]);
    assert.ok(P.template(d,on(6)).includes(id));
    assert.ok(!P.template(d,on(60)).includes(id));
  }
  assert.ok(!P.template(d,on(6)).includes('incline'));
  d.settings.bar=false;
  assert.ok(!P.template(d,on(6)).includes('pull'));
  S.validate(d);
});
test('optional practice days stay short, including with body weight alone',()=>{
  const d=ready();d.settings.dumbbell=false;d.settings.extraGym=true;
  d.routines.push({id:'extra',type:'gym',title:'巩固',time:'17:00',from:start,days:'4',hint:'',extra:true});
  add(d,15,'prone',[12,12,12],null,'hard');
  assert.equal(P.rotation(d,on(17)),'extra');
  const extra=K.plan(d,on(17));
  assert.ok(extra.length>0&&extra.every(e=>e.sets.length===1&&!M.get(e.id).db));
  S.validate(d);
});
test('manual practice retains previous values with progression off',()=>{
  const d=ready();d.settings.strength.auto=false;
  add(d,1,'row',[10,9,8],[4,3.5,3]);
  const next=plan(d,4,'row');
  assert.deepEqual(next.sets.map(s=>s.reps),[10,9,8]);
  assert.deepEqual(next.sets.map(s=>s.kg),[4,3.5,3]);
  assert.equal(next.change,'hold');
});
test('common descriptions are searchable and both muscle and gear filters apply',()=>{
  assert.ok(M.filterIds('练胸','','哑铃').includes('floor'));
  assert.ok(M.filterIds('腹肌','核心','无器械').includes('deadbug'));
  assert.ok(M.filterIds('屁股','','无器械').includes('bridge'));
  assert.equal(M.filterIds('哑铃','','无器械').length,0);
});
test('two-dumbbell moves exclude steps that exceed the total available mass for a pair',()=>{
  const d=ready();
  d.settings.strength.total=8.25;
  assert.ok(P.availableWeights(d,'row').includes(4.25));
  assert.ok(!P.availableWeights(d,'floor').includes(4.25));
  for(const i of [1,4])add(d,i,'floor',[12,12,12],4,'easy');
  assert.equal(advice(d,6,'floor').change,'hold');
});
