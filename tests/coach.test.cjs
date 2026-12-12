'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const C=require('../app/src/main/assets/core.js');
const K=require('../app/src/main/assets/coachlogic.js');
const S=require('../app/src/main/assets/storage.js');
const today='2024-04-02';
const fresh=()=>{
  const d=C.create(today);
  d.settings.coach=K.defaults();
  return d;
};
const exercise=(id,unit,goal,count,rest)=>({id,unit,goal,rest,
  sets:Array.from({length:count},()=>({done:false,reps:goal}))});

test('custom settings affect all new sets and preserve an actual result',()=>{
  const d=fresh();
  const cfg=d.settings.coach;
  cfg.custom.squat={sets:3,goal:9,kg:2.5,rest:0};
  cfg.custom.plank={mode:'time',goal:35};
  S.validate(d);
  const first=K.plan(d,today), squat=first.find(x=>x.id==='squat');
  assert.equal(squat.rest,0);
  assert.deepEqual(squat.sets,Array(3).fill({done:false,reps:9,kg:2.5}));
  assert.equal(first.find(x=>x.id==='plank').goal,35);
  squat.sets[1]={done:true,reps:7,kg:2};
  cfg.custom.squat.goal=8;
  const changed=K.plan(d,today,first).find(x=>x.id==='squat');
  assert.equal(changed.sets[0].reps,8);
  assert.deepEqual(changed.sets[1],{done:true,reps:7,kg:2});
  cfg.custom.squat.sets=1;
  assert.throws(()=>K.plan(d,today,first),/已打卡/);
  cfg.custom.squat.mode='time';
  assert.throws(()=>K.plan(d,today,first),/已有记录/);
});

test('manual reps never auto-complete, paused rest freezes, resume and extension follow elapsed time',()=>{
  const cfg={...K.defaults(),prep:3};
  const w=[exercise('squat','次',8,2,20)];
  let g=K.begin(w,cfg,1000);
  assert.equal(g.phase,'prep');
  g=K.advance(w,cfg,g,4000);
  assert.equal(g.phase,'work');
  assert.equal(g.end,0);
  assert.equal(K.advance(w,cfg,g,30000),g);
  assert.equal(C.workoutCount(w).done,0);
  g=K.complete(w,cfg,g,31000,6);
  assert.equal(g.phase,'rest');
  assert.equal(g.j,1);
  assert.equal(w[0].sets[0].reps,6);
  assert.equal(K.remaining(g,41000),10);
  g=K.pause(g,41350);
  assert.equal(K.remaining(g,72000),10);
  g=K.extend(g,73000);
  assert.equal(g.left,25);
  assert.equal(g.end,0);
  g=K.resume(g,74000);
  assert.equal(g.end,99000);
  assert.equal(K.remaining(g,98001),1);
  assert.equal(K.remaining(g,99000),0);
  assert.equal(K.advance(w,cfg,g,99000).phase,'work');
});

test('manual restart, zero rest, early finish and skips never award extra sets',()=>{
  const cfg={...K.defaults(),prep:0,auto:false};
  const w=[exercise('plank','秒',25,2,0),exercise('squat','次',10,2,10)];
  let g=K.begin(w,cfg,1000);
  assert.equal(g.end,26000);
  g=K.complete(w,cfg,g,17000,16);
  assert.equal(w[0].sets[0].reps,16);
  assert.equal(g.phase,'ready');
  g=K.advance(w,cfg,g,30000);
  g=K.advance(w,cfg,g,55000);
  assert.equal(g.phase,'ready');
  g=K.advance(w,cfg,g,57000);
  g=K.complete(w,cfg,g,62000);
  assert.equal(g.phase,'rest');
  g=K.advance(w,cfg,g,72000);
  assert.equal(g.phase,'ready');
  g=K.skip(w,cfg,g,79000);
  assert.equal(g.phase,'finished');
  assert.deepEqual(C.workoutCount(w),{done:3,total:4});
  assert.equal(K.nextSet(w),null);
  assert.equal(w[1].sets[1].skip,true);
  assert.ok(!w[1].sets[0].skip);
});

test('both sides of a timed row must finish before the set is recorded',()=>{
  const cfg={...K.defaults(),prep:0};
  const w=[exercise('row','秒/侧',17,1,60)];
  let g=K.begin(w,cfg,4000);
  g=K.advance(w,cfg,g,21000);
  assert.equal(g.side,2);
  assert.equal(g.duration,5);
  assert.equal(C.workoutCount(w).done,0);
  g=K.advance(w,cfg,g,26000);
  assert.equal(g.end,43000);
  g=K.advance(w,cfg,g,43000);
  assert.equal(g.phase,'finished');
  assert.equal(C.workoutCount(w).done,1);
});

test('restored guide stays in range, corrupted configuration or set index is rejected',()=>{
  const d=fresh(), w=K.plan(d,today), cfg=d.settings.coach;
  const task=C.tasks(d,today).find(t=>t.type==='gym');
  const guide=K.pause(K.begin(w,cfg,1000),3000);
  C.writeEntry(d,today,task.id,C.entryFor(task,{guide,workout:w}));
  assert.deepEqual(S.decode(JSON.stringify(d)),d);
  for(const value of [-1,901,1.5]) {
    const bad=C.clone(d);bad.settings.coach.rest=value;
    assert.throws(()=>S.validate(bad));
  }
  d.days[today].entries[task.id].guide.i=50;
  assert.throws(()=>S.validate(d));
});

test('walk countdown resumes after restart and cannot count paused or unconfirmed minutes',()=>{
  const d=fresh(), walk=C.tasks(d,today).find(t=>t.type==='walk');
  let a=K.activity(12,1000);
  assert.equal(K.elapsedMinutes(a,60999),0);
  a=K.pause(a,92000);
  assert.equal(K.remaining(a,200000),629);
  assert.equal(K.elapsedMinutes(a,200000),1);
  C.writeEntry(d,today,walk.id,C.entryFor(walk,{activity:a}));
  const restored=S.decode(JSON.stringify(d));
  assert.equal(C.stats(restored,today,today).minutes,0);
  const entry=C.entries(restored,today)[walk.id];
  a=K.resume(entry.activity,300000);
  assert.equal(a.end,929000);
  assert.equal(K.elapsedMinutes(a,930000),12);
  assert.equal(K.elapsedMinutes(a,3100000),12);
  assert.equal(C.stats(restored,today,today).minutes,0);
  assert.throws(()=>K.activity(0,1000));
  assert.throws(()=>K.activity(301,1000));
  assert.throws(()=>S.validateEntry({...entry,status:'done'}));
  assert.throws(()=>S.validateEntry({...entry,kind:'meal'}));
});
