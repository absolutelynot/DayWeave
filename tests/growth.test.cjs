'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const dir='../app/src/main/assets/';
const C=require(dir+'core.js'),M=require(dir+'moves.js'),G=require(dir+'growth.js'),S=require(dir+'storage.js');
const A=require(dir+'activity.js');
const {tenYears}=require('../tools/decade.cjs');
const start='2023-12-25'; // Monday, just before a new year
const date=n=>C.shift(start,n);
const fresh=()=>C.create(start);
const item=(p,id)=>p.medals.find(m=>m.id===id);
function add(db,n,ids=['push'],sets=[5,5],feedback='fine',props={}){
  const workout=ids.map(id=>({id,unit:M.get(id).unit,goal:Math.min(...sets),feedback,
    sets:sets.map(reps=>({reps,done:true,...(M.get(id).db?{kg:2}:{})}))}));
  const entry={kind:'gym',title:'练习',hint:'',time:'18:00',workout,status:'done',...props};
  C.writeEntry(db,date(n),C.uid(),entry);
  return entry;
}
function walk(db,n,minutes=15,more={}){
  const e={kind:'walk',title:'散步',hint:'',time:'17:00',minutes,status:'done',...more};
  C.writeEntry(db,date(n),C.uid(),e);
  return e;
}
test('30 unique titles, strictly increasing costs, six stages, no promotion beyond the cap',()=>{
  const names=new Set();
  assert.equal(G.required(30),52000);
  for(let n=1;n<=30;n++){
    const r=G.rank(G.required(n));
    assert.equal(n,r.level);assert.equal(r.current,0);assert.equal(r.region.id,Math.floor((n-1)/5));
    if(n<30){
      assert.ok(r.next>(n>1?G.xpFor(n-1):0));assert.equal(r.remaining,G.xpFor(n));
      assert.equal(r.nextName,G.rank(G.required(n+1)).name);
      const end=G.rank(G.required(n+1)-1);
      assert.equal(end.remaining,1);assert.equal(end.level,n);
    }
    names.add(r.name);
  }
  assert.equal(names.size,30);assert.equal(G.rank(0).name,'初试身手');
  const max=G.rank(999999);
  assert.equal(max.level,30);assert.equal(max.next,0);assert.equal(max.percent,100);
  assert.equal(max.capped,true);assert.equal(max.blocked,false);assert.equal(max.nextName,'');
});
test('all series have ordered, reachable steps and unique stable names and keys',()=>{
  const m=G.catalogue;
  assert.equal(G.groups.length,8);
  assert.equal(G.families.length,74);
  assert.equal(m.length,1165);
  assert.equal(new Set(m.map(x=>x.id)).size,m.length);
  assert.equal(new Set(m.map(x=>x.name)).size,m.length);
  assert.equal(G.families.filter(f=>f.move).length,M.ids.length);
  for(const f of G.families){
    assert.ok(f.targets.every((n,i,a)=>Number.isInteger(n)&&n>(a[i-1]||0)));
    const c=G.counter(),end=f.targets.at(-1)*(f.scale||1);
    c.add(f.key,start,end-1);
    assert.equal(c.result().filter(x=>x.earned).length,f.targets.length-1);
    c.add(f.key,date(2));
    const list=c.result().filter(x=>x.key===f.key);
    assert.ok(list.every(x=>x.earned&&x.percent===100&&!x.front));
    assert.equal(list.at(-1).date,date(2));
  }
});
test('six original achievements keep their labels and first qualifying dates including over New Year',()=>{
  const d=fresh();
  add(d,0);
  const first=G.profile(d,start);
  assert.equal(first.xp,28);
  assert.deepEqual(G.filter(first.medals,{status:'lit'}).map(m=>m.name).sort(),['全组达标','初次出发'].sort());
  add(d,0,['push'],[10]);
  add(d,3,['push'],[11]);
  add(d,7,['row','squat','wallslide','curl','plank']);
  for(let n=2;n<=10;n++)add(d,n*7);
  const p=G.profile(S.decode(JSON.stringify(d)),date(70));
  for(const [name,n] of [['初次出发',0],['全组达标',0],['突破自我',3],['周周见',7],['全面发展',7],['稳扎稳打',70]]){
    const m=p.medals.find(x=>x.name===name);
    assert.equal(m.date,date(n),name);
    assert.equal(m.earned,true,name);
  }
  assert.equal(p.days,12);assert.equal(p.bestDays,1);
  assert.equal(p.arrivals[2],date(3));assert.equal(p.arrivals[3],date(14));
  assert.equal(item(p,'trail.2').date,date(3));
  const snapshot=JSON.stringify(d);
  assert.deepEqual(G.profile(d,date(70)),p);
  assert.equal(JSON.stringify(d),snapshot);
  delete d.days[date(3)];
  assert.equal(item(G.profile(d,date(70)),'gym.12').earned,false);
  assert.equal(item(G.profile(d,date(70)),'pb.1').earned,false);
});
test('a later plan, skipped set, test, pain, unstable feedback or wrong unit cannot unlock the pull-up challenge',()=>{
  const d=fresh(),pull=(n,sets,feedback,props)=>add(d,n,['pull'],sets,feedback,props);
  C.ensureDay(d,start).test={pull:12};
  pull(1,[12,12,12],'fine',{status:'open'});
  pull(2,[12,12,12],'fine',{status:'skip'});
  pull(3,[12,12,12],'form');pull(4,[12,12,12],'pain');
  const skip=pull(5,[12,12,12]);skip.workout[0].sets[1]={reps:12,done:false,skip:true};
  const hold=pull(6,[12,12,12]);hold.workout[0].unit='秒';
  pull(7,[10,9]);pull(7,[10]);pull(8,[10,1,9,10]);
  pull(9,[10,11,10]);
  const p=G.profile(S.decode(JSON.stringify(d)),date(8));
  assert.equal(item(p,'triple.9').date,date(8));
  assert.equal(item(p,'triple.10').value,9);
  assert.equal(item(p,'triple.10').front,true);
  assert.equal(item(p,'move-pull.2').date,date(7));
  assert.equal(item(p,'move-pull.2').value,3);
  assert.equal(item(G.profile(d,date(9)),'triple.10').date,date(9));
  assert.ok(G.filter(p.medals,{query:'引体',group:'mix',status:'near'}).every(m=>m.id==='triple.10'));
});
test('only a stable complete action counts for action, muscle, combined and equipment collections',()=>{
  const d=fresh();
  for(const n of [0,7]){
    add(d,n,['push','row','squat','plank','wallslide']);
    add(d,n+1,['push','row','squat','plank','wallslide']);
    add(d,n+2,['curl']);
    walk(d,n+4);
  }
  const p=G.profile(d,date(12));
  for(const [id,n] of [['both.2',7],['opposing.2',7],['base.2',7],['upper.2',9],['whole.2',9],['hybrid.2',11],['part0.3',7]]){
    assert.equal(item(p,id).date,date(n),id);
  }
  const set=G.filter(p.medals,{group:'moves',part:'背部',query:'哑铃 划船'});
  assert.equal(set.length,15);assert.ok(set.every(m=>m.move==='row'));
  assert.equal(item(p,'db.1').value,6);
  const missing=fresh(),e=add(missing,1,['curl']);delete e.workout[0].sets[0].kg;
  assert.equal(item(G.profile(missing,date(1)),'db.1').value,0);
});
test('nonconsecutive weeks, months, quarters and return continue when a streak ends',()=>{
  const d=fresh();
  for(const n of [0,1,7,8,98,99])add(d,n);
  const p=G.profile(d,date(100));
  assert.equal(item(p,'weeks.2').value,3);
  assert.equal(item(p,'two.2').value,3);
  assert.equal(item(p,'runWeeks.2').value,2);
  assert.equal(item(p,'return.1').date,date(98));
  assert.equal(item(p,'months.3').date,date(98));
  assert.equal(item(p,'season.2').value,3);
  assert.equal(item(p,'spring.5').value,2);
  assert.equal(item(p,'winter.5').value,4);
  assert.equal(item(p,'active.3').value,6);
  assert.equal(item(p,'active.3').date,date(7));
});
test('cardio XP uses a separate three-day allowance and the achievement clock counts seconds and actual metres',()=>{
  const d=fresh();
  walk(d,0,30,{wear:{sport:'walk',elapsed:1799,source:'manual',km:2.501}});
  walk(d,0,30,{wear:{sport:'walk',elapsed:1800,source:'manual',km:2.499}});
  walk(d,1,30,{status:'open'});walk(d,1,5,{feel:'pain'});walk(d,1,5,{status:'skip'});
  add(d,1);walk(d,2,15,{kind:'aerobic'});
  walk(d,3,30,{kind:'aerobic',wear:{sport:'run',elapsed:1800,source:'manual',km:5}});
  walk(d,4,2);walk(d,7,5);
  const first=G.profile(d,date(1));
  assert.equal(first.xp,38);
  assert.equal(item(first,'hours.1').earned,false);
  assert.equal(item(first,'hours.1').percent,99);
  assert.equal(item(first,'walkKm.5').date,start);
  assert.equal(item(first,'walk.2').value,1);
  const p=G.profile(S.decode(JSON.stringify(d)),date(6));
  assert.equal(p.xp,58);assert.equal(p.weekCardio,4);assert.equal(p.trained,5);
  assert.equal(item(p,'hours.1').date,date(2));assert.equal(item(p,'runKm.5').date,date(3));
  assert.equal(item(p,'walkKm.5').value,5);
  assert.equal(G.profile(d,date(7)).thisWeek,10);
});
test('upgrading a walk test with watch measurements, repeated imports and test editing do not double award',()=>{
  const d=fresh();
  C.ensureDay(d,start).test={walkMinutes:25,walkStart:'09:00',walkNote:'观察',push:5};
  C.ensureDay(d,date(3)).test={push:5};
  C.ensureDay(d,date(7)).test={push:4,walkNote:'计划'};
  C.ensureDay(d,date(8)).test={walkHR:96};
  const before=G.profile(d,date(8));
  assert.equal(before.xp,20);
  assert.equal(item(before,'review.1').value,1);
  assert.equal(item(before,'test.2').date,date(7));
  const watch={sport:'walk',source:'huawei',start:'09:00',elapsed:1501,km:2.4};
  A.save(d,start,watch,'@test',{});A.save(d,start,watch,'@test',{});
  const p=G.profile(S.decode(JSON.stringify(d)),date(8));
  assert.equal(p.xp,before.xp);assert.equal(p.cardioDays,1);
  assert.equal(item(p,'walkKm.5').value,2.4);assert.equal(p.awards,before.awards);
});
test('pinned medals are optional, local to the account and validated on restore',()=>{
  const db=fresh(),incoming=fresh();
  incoming.format='dayweave-plan';incoming.settings.medalPins=['gym.3'];
  assert.equal(S.prepareImport(db,incoming).settings.medalPins,undefined);
  db.settings.medalPins=['triple.10','gym.12','db.1'];
  const p=G.profile(db,start);
  assert.deepEqual(S.prepareImport(db,incoming).settings.medalPins,db.settings.medalPins);
  assert.deepEqual(S.decode(JSON.stringify(db)),db);
  for(const bad of [['missing'],['gym.1','gym.1'],['gym.1','gym.3','gym.5','gym.8'],null,[{}]]){
    db.settings.medalPins=bad;assert.throws(()=>S.decode(JSON.stringify(db)));
  }
  delete db.settings.medalPins;
  assert.deepEqual(G.profile(db,start),p);
});
test('520 weeks of training still leave new levels for all three weekly rhythms',()=>{
  for(const [rate,lv] of [[1,20],[2,25],[3,28]]){
    const {db,end}=tenYears(rate);
    const p=G.profile(db,end);
    assert.equal(p.days,520*rate);
    assert.equal(p.level,lv);assert.equal(p.xp,28*520*rate+18);
    assert.equal(item(p,'weeks.520').earned,true);
    assert.equal(item(p,'weeks.650').earned,false);
    assert.equal(Object.keys(p.arrivals).length,p.level-1);
    assert.ok(G.visit(p,p.level+1).rows.some(r=>r.level===p.level+1&&r.left===p.remaining));
    assert.equal(G.visit(p,1001).rows.at(-1).level,30);
    assert.ok(p.ability.months>100);
    assert.ok(p.awards<p.medals.length);
  }
});
test('a ten-year combined diary over the old 8 MiB limit round-trips with goals, progress and dates intact',()=>{
  const {db,end}=tenYears(3,true);
  db.settings.medalPins=['triple.10','weeks.520'];
  const raw=JSON.stringify(db);
  assert.ok(Buffer.byteLength(raw)>8*1024*1024&&Buffer.byteLength(raw)<S.LIMIT);
  const p=G.profile(S.decode(raw),end);
  assert.equal(p.level,30);assert.equal(p.days,1560);assert.equal(p.cardioDays,2600);
  assert.equal(p.xp,520*(28*3+10*3+5)+18);
  assert.deepEqual(p,G.profile(db,end));
  assert.equal(S.LIMIT,32*1024*1024);
  assert.throws(()=>S.decode(' '.repeat(S.LIMIT+1)),/32 MB/);
});
