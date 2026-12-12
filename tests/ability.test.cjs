'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const base='../app/src/main/assets/';
const C=require(base+'core.js'),G=require(base+'growth.js'),S=require(base+'storage.js');
const A=require(base+'ability.js'),R=require(base+'standards.js'),M=require(base+'moves.js');
const {tenYears}=require('../tools/decade.cjs');
const start='2022-04-04',date=n=>C.shift(start,n);
function train(db,n,id,reps,kg=0,feel='fine'){
  const sets=reps.map(reps=>({reps,done:true,...(kg?{kg}:{})}));
  const move={id,sets,unit:M.get(id).unit,goal:Math.min(...reps),feedback:feel};
  C.writeEntry(db,date(n),C.uid(),{time:'15:00',kind:'gym',status:'done',title:'训练',hint:'',workout:[move]});
  return move;
}
test('one effort or an unstable set never proves a sustained improvement',()=>{
  const db=C.create(start);
  train(db,0,'curl',[8,8,8],3);
  train(db,1,'curl',[10,10],4); // different set count, not compared
  train(db,2,'curl',[12,11,7],4); // one set below original
  train(db,3,'curl',[12,12,12],2); // lower load
  train(db,4,'curl',[12,12,12],3,'form');
  train(db,5,'curl',[12,12,12],4,'pain');
  train(db,6,'curl',[12,12,12],4).sets[1].kg=5;
  train(db,7,'curl',[9,9,9],3);
  train(db,7,'curl',[10,10,10],4);
  const early=G.profile(db,date(7));
  assert.equal(early.ability.improved,0);
  assert.equal(early.ability.rows.find(r=>r.baseline.startsWith('3 kg')).gains,1);
  train(db,11,'curl',[8,8,8],4);
  const p=G.profile(S.decode(JSON.stringify(db)),date(11));
  assert.equal(p.ability.improved,1);
  assert.equal(p.ability.confirmed.curl,date(11));
  assert.equal(p.ability.rows[0].months,1);
  train(db,60,'curl',[8,8,8],4);
  assert.equal(G.profile(db,date(60)).ability.months,2);
});
test('different exercise modes share one achievement but never share a comparison baseline',()=>{
  const db=C.create(start);
  for(const n of [0,2,7]){
    const reps=n?6:4;
    train(db,n,'push',[reps]);
    train(db,n,'push',[reps,reps]);
    C.ensureDay(db,date(n)).test={push:reps+3,bridgeL:reps,bridgeR:reps+1,plank:reps*8,backTired:true,unstable:true};
  }
  const a=G.profile(db,date(10)).ability;
  assert.equal(a.rows.length,3);assert.equal(a.improved,1);
  assert.ok(a.rows.every(r=>r.id==='push'&&r.gains===2));
  assert.equal(a.rows.filter(r=>r.source==='体测').length,1);
  assert.equal(A.tests({bridgeL:5}).length,0);
  assert.equal(A.tests({bridgeL:5,bridgeR:8})[0].amount,5);
  const hold={amount:20,unit:'秒',load:0};
  assert.equal(A.improved(hold,{...hold,amount:24}),false);
  assert.equal(A.improved(hold,{...hold,amount:25}),true);
});
test('walk and run use separate clocks and comparable effort, speed and duration',()=>{
  const db=C.create(start);
  function log(n,pace,hr,feel='fine',minutes=20){
    C.writeEntry(db,date(n),C.uid(),{time:'08:00',kind:'walk',status:'done',minutes,title:'步行',hint:'',hr,feel,pace});
  }
  log(0,'12:00',105);
  log(1,'10:00',125);
  log(2,'10:00',107,'hard');
  log(3,'11:00',106,'fine',10);
  log(4,'10:00',105,'pain');
  log(5,'11:00',106);
  const first=G.profile(db,date(5)).ability;
  assert.equal(first.improved,0);assert.equal(first.rows[0].gains,1);
  assert.equal(first.rows[0].days,5);
  log(10,'12:00',110,'fine',24);
  assert.equal(G.profile(db,date(10)).ability.improved,1);
  const watch=A.aerobic({sport:'run',elapsed:1200,km:3},20,'aerobic');
  assert.equal(watch.speed,9);assert.equal(watch.id,'run');
  assert.equal(A.aerobic(null,10,'aerobic'),undefined);
  assert.equal(A.improved(A.aerobic(null,8,'walk'),A.aerobic(null,12,'walk')),false);
  assert.notEqual(A.aerobic(null,8,'walk').key,A.aerobic({sport:'walk',speed:4},8,'walk').key);
});
test('years of unchanging work bank XP at a real gate, adding evidence releases it on the correct date',()=>{
  const {db,end}=tenYears(3,false,false);
  const stalled=G.profile(db,end);
  assert.equal(stalled.level,10);assert.equal(stalled.xp,43680);assert.ok(stalled.blocked);
  assert.equal(stalled.goal.level,11);assert.equal(stalled.goal.ok,false);
  assert.equal(stalled.remaining,0);assert.equal(stalled.next,stalled.current);
  assert.equal(stalled.arrivals[11],undefined);
  const later=C.shift(end,8);
  C.ensureDay(db,later).norm={sex:'m',band:45,reps:25};
  const passed=G.profile(db,later);
  assert.equal(passed.ability.score,85);
  assert.equal(passed.level,15);assert.equal(passed.arrivals[11],later);assert.equal(passed.arrivals[15],later);
  assert.equal(passed.arrivals[16],undefined);
  assert.equal(passed.xp,stalled.xp);
  assert.equal(passed.medals.find(m=>m.id==='trail.11').date,later);
  assert.deepEqual(G.profile(db,end),stalled);
  delete db.days[later].norm;
  assert.deepEqual(G.profile(db,later),{...stalled,weekDays:0,thisWeek:0});
});
test('standard results are opt-in, age and sex specific, persisted and never guessed from home reps',()=>{
  const d=C.create(start);
  C.ensureDay(d,start).test={push:30,pull:8,plank:110};
  assert.equal(G.profile(d,start).ability.score,0);
  const r={sex:'f',band:25,reps:14,grip:27.1};
  C.ensureDay(d,date(3)).norm=r;
  const result=G.profile(S.decode(JSON.stringify(d)),date(3)).ability;
  assert.equal(result.score,75);assert.equal(result.markers.length,1);
  assert.equal(result.markers[0].tests[1].name,'跪卧撑');
  const incoming=C.create(start);incoming.format='dayweave-plan';
  assert.deepEqual(S.prepareImport(d,incoming).days[date(3)].norm,r);
  assert.equal(R.suggested(d,date(3)).band,25);
  assert.equal(R.suggested(d,date(370)).band,0);
  for(const bad of [{},{...r,sex:'x'},{...r,band:60},{...r,band:24},{...r,grip:-1},{...r,grip:27.01},
    {...r,reps:2.2},{...r,reps:null},{...r,rank:'a'},null,{sex:'f',band:25}]){
    d.days[date(3)].norm=bad;assert.throws(()=>S.validate(d));
  }
});
test('all reference cutoffs map at the boundary, no extrapolation to unlisted groups',()=>{
  for(const sex of ['f','m'])for(const band of R.bands){
    for(const [i,key] of ['grip','reps'].entries()){
      const {marks,mean}=R.compare({sex,band})[i];
      assert.ok(marks.length===3&&marks[0]<marks[1]&&marks[1]<marks[2]&&mean>0);
      for(let j=0;j<3;j++){
        const data={sex,band,[key]:marks[j]};
        assert.ok(R.valid(data));
        assert.equal(R.compare(data)[i].score,R.lines[j]);
        assert.equal(R.compare({...data,[key]:marks[j]-(i?1:.1)})[i].score,R.lines[j-1]||0);
      }
    }
  }
  assert.deepEqual(R.compare({sex:'f',band:65}),[]);
  assert.equal(R.compare({sex:'m',band:50})[1].name,'俯卧撑');
  assert.equal(R.landmarks.at(-1).name,'巴黎奥运冠军');
});
test('different paths can pass skill gates, and long-term maintenance counts only after improvement',()=>{
  const status={activity:3,repeated:5,improved:1,score:0,months:2};
  for(const [level,n] of [[16,3],[21,6],[26,12],[30,24]]){
    assert.ok(!G.gate(level,{...status,months:n-1}).ok);
    assert.ok(G.gate(level,{...status,months:n}).ok);
  }
  assert.ok(G.gate(16,{...status,score:75}).ok);
  assert.ok(!G.gate(21,{...status,score:85}).ok);
  assert.ok(G.gate(21,{...status,score:85,improved:2}).ok);
  assert.ok(G.gate(30,{...status,improved:3,months:12}).ok);
  assert.ok(!G.gate(26,{...status,improved:0,score:85}).ok);
  const journal=G.journey();
  journal.advance(start,100000,{...status,months:1});
  const p=journal.finish(100000,status);
  assert.equal(p.level,15);assert.equal(p.blocked,true);
  journal.advance(date(300),100000,{...status,months:24});
  const cap=journal.finish(100000,{...status,months:24});
  assert.equal(cap.level,30);assert.equal(cap.next,0);
  assert.equal(cap.capped,true);assert.equal(cap.blocked,false);
});
test('measurements alone never give an athletic rank or erase original XP',()=>{
  const d=C.create(start);
  for(let i=0;i<60;++i)C.ensureDay(d,date(7*i)).measure={period:'morning',weight:64};
  const p=G.profile(d,date(420));
  assert.equal(p.xp,300);assert.equal(p.level,1);assert.ok(p.blocked);
  assert.equal(p.ability.improved,0);assert.equal(p.goal.level,2);
});
