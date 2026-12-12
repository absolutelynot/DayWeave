'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const C=require('../app/src/main/assets/core.js'),S=require('../app/src/main/assets/storage.js');
const L=require('../app/src/main/assets/study.js');
const date='2024-08-11',next=C.shift(date,1);
function start(){
  const db=C.create(date);
  db.settings.notifications=true;
  db.routines.push({id:'r_sample',type:'life',title:'遛狗散步',time:'19:00',days:'1234567',hint:'',from:date,alert:true});
  return db;
}
test('one tap adds three study tasks once, rescheduling the parent follows its date without extra notifications',()=>{
  const db=start(),times=C.reminders(db,date,7);
  const host=L.anchor(L.choices(db,date));
  const [a,b,c]=L.add(db,date,L.suggested,host.id);
  assert.equal(L.add(db,date,L.suggested,host.id).length,0);
  assert.deepEqual(C.reminders(db,date,7),times);
  assert.equal(c.study.mode,'free');
  C.revise(db,host.id,next,{...host,time:'21:03',days:'1'});
  const find=(d,r)=>C.tasks(db,d).find(t=>t.id===r.id);
  for(const r of [a,b]){
    assert.equal(find(date,r).time,'19:00');
    assert.equal(find(next,r).time,'21:03');
    assert.ok(find(C.shift(next,1),r).free);
  }
  C.revise(db,host.id,next);
  assert.ok(find(next,b).free);
  assert.ok(C.nextTask(C.tasks(db,next),'22:59').type!=='study');
  S.validate(db);
});
test('linked completion remains independent, optional units survive backups and removing schedules',()=>{
  const db=start(),[a,b]=L.add(db,date,L.suggested,'r_sample');
  const save=(d,id,patch={})=>C.writeEntry(db,d,id,C.entryFor(C.tasks(db,d).find(t=>t.id===id),{status:'done',...patch}));
  save(date,'r_sample');
  assert.ok(C.tasks(db,date).filter(t=>t.type==='study').every(t=>t.status==='open'));
  save(date,a.id,{amount:30,minutes:7});save(date,b.id,{amount:2});save(next,a.id,{amount:10});
  C.revise(db,a.id,date);
  const restored=S.decode(JSON.stringify(db)),totals=L.summary(restored,next,7);
  assert.deepEqual([totals.days,totals.total,totals.minutes,totals.byKey.words.amount,totals.byKey.speak.amount],[2,3,7,40,2]);
  assert.equal(L.summary(restored,next,1).byKey.words.amount,10);
  assert.equal(C.tasks(restored,date).find(x=>x.id===a.id).study.subject,'words');
  const e=C.entries(db,date)[b.id];
  for(const bad of [{amount:-3},{study:{...e.study,subject:'constructor'}},{kind:'life'},{amount:1.2}])
    assert.throws(()=>S.validateEntry({...e,...bad}));
});
test('only fixed-time study schedules can add reminders and linked items cannot reference themselves',()=>{
  const db=start(),r=L.rule(db,date,'read');
  assert.throws(()=>S.validateRule({...r,alert:true}));
  assert.throws(()=>S.validateRule({...r,study:{...r.study,mode:'with',parent:r.id}}));
  db.routines.push({...r,study:{mode:'clock',subject:'read'},time:'09:28',alert:true});
  assert.ok(C.reminders(db,date,2).includes(date+'T09:28'));
  S.validate(db);
});
test('personal plan import keeps local study preferences and pre-existing life habits without duplicates',()=>{
  const db=start(),plan=start();plan.format='dayweave-plan';
  db.routines.push({id:'r_read',type:'life',title:'晚上看书',time:'21:25',days:'1234567',hint:'',from:date});
  const local=L.add(db,date,L.suggested);
  assert.equal(local.length,2);
  L.add(plan,date,L.suggested,'r_sample');
  const merged=S.prepareImport(db,plan);
  const tasks=C.tasks(merged,date).filter(x=>x.type==='study');
  assert.equal(tasks.length,2);assert.ok(tasks.every(t=>t.free));
  assert.equal(L.existing(merged,date,'read').id,'r_read');
  assert.equal(L.add(merged,date,L.suggested).length,0);
});
