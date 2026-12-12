'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const C=require('../app/src/main/assets/core.js');
const S=require('../app/src/main/assets/storage.js');
const B=require('../app/src/main/assets/bowel.js');
const G=require('../app/src/main/assets/growth.js');
const today='2024-03-11',at=n=>C.shift(today,n);
const fresh=()=>C.create(at(-180));
const row=(id,patch={})=>({id:'b_'+id,time:'08:10',shape:'4',effort:'easy',feeling:'clear',pain:'none',...patch});
const add=(d,n,entry,old='')=>B.save(d,at(n),entry,old,today,'19:00');
const zero=(d,n)=>B.mark(d,at(n),true,today);

test('only an explicit no-event day is a zero, and removing a final event restores an unknown date',()=>{
  const d=fresh();
  assert.equal(B.observed(d,today),false);
  assert.equal(B.recent(d,today).coverage,0);
  assert.deepEqual(B.period(d,today,7).days,[]);
  assert.equal(B.period(d,today,7).average,null);
  assert.deepEqual(B.trend(B.period(d,today,7),'count').map(p=>p.value),Array(7).fill(null));
  zero(d,0);
  assert.equal(B.observed(d,today),true);
  assert.equal(B.period(d,today,7).absent,1);
  assert.equal(B.trend(B.period(d,today,7),'count')[6].value,0);
  assert.deepEqual(C.recordDays(d),[today]);
  B.mark(d,today,false,today);
  assert.deepEqual(C.recordDays(d),[]);
  zero(d,0);
  add(d,0,row(1));
  assert.equal(B.period(d,today,7).absent,0);
  assert.throws(()=>zero(d,0));
  B.remove(d,today,'b_1');
  assert.equal(B.observed(d,today),false);
  assert.deepEqual(C.recordDays(d),[]);
  assert.throws(()=>B.remove(d,today,'b_1'));
});

test('multiple daily events, including the same minute, edit by id, cross-day correction, safe clone',()=>{
  const d=fresh(),v=row(1);
  add(d,0,v);
  v.shape='7';
  add(d,0,row(2,{time:'17:40'}));add(d,0,row(3));
  assert.deepEqual(B.list(d,today).map(v=>v.id),['b_2','b_3','b_1']);
  assert.equal(B.find(d,today,'b_1').shape,'4');
  add(d,0,row(1,{time:'18:23',color:'light'}),today);
  assert.equal(B.list(d,today)[0].color,'light');
  assert.equal(B.list(d,today).length,3);
  add(d,-2,row(1),today);
  assert.equal(B.list(d,today).length,2);
  assert.equal(B.list(d,at(-2)).length,1);
  add(d,-3,row(1),at(-2));
  assert.equal(B.observed(d,at(-2)),false);
  const prior=C.clone(d);
  assert.throws(()=>add(d,-1,row(1)));
  assert.throws(()=>add(d,-1,row(1),today));
  assert.throws(()=>add(d,1,row(2),today));
  assert.throws(()=>add(d,0,row(1,{time:'19:01'}),at(-3)));
  assert.throws(()=>add(d,0,row(4,{time:'24:00'})));
  assert.throws(()=>add(d,0,{id:'b_4',time:'07:55'}));
  assert.throws(()=>zero(d,1));
  assert.deepEqual(d,prior);
});

test('import rejects unknown labels, invalid times and durations, unsafe fields and reused IDs',()=>{
  for(const patch of [{id:'x'}, {id:'b_<b>'}, {id:'b_'+'a'.repeat(37)}, {time:'10:60'}, {time:'1:00'},
    {color:'blue'}, {odor:'toString'}, {shape:4}, {shape:'0'}, {shape:'8'}, {sign:['none']}, {amount:' '},
    {blood:1}, {effort:'ok'}, {pain:'mild '}, {feeling:null}, {minutes:'5'}, {minutes:-1}, {minutes:122},
    {minutes:1.1}, {minutes:null}, {score:100}, {html:'<a/>'}]){
    const d=fresh();d.days[today]={bowel:[row(1,patch)]};
    assert.throws(()=>S.decode(JSON.stringify(d)),JSON.stringify(patch));
  }
  const d=fresh();
  for(const invalid of [null,{},1,false,'',[null],[{}],[row(2),row(2)],Array.from({length:201},(_,i)=>row(i))]){
    d.days[today]={bowel:invalid};
    assert.throws(()=>S.validate(d));
  }
  d.days[at(-1)]={bowel:[row(3)]};d.days[today]={bowel:[row(3)]};
  assert.throws(()=>S.validate(d));
  const ids=new Set();
  B.validate([row(1,{minutes:0}),row(2,{minutes:1}),row(3,{minutes:120}),row(4,{minutes:121})],ids);
  assert.equal(ids.size,4);
});

test('all categorical options and optional omissions round-trip without a fabricated observation',()=>{
  const d=fresh();
  let n=1;
  for(const [key,options] of Object.entries(B.choices)){
    for(const v of Object.keys(options)){
      add(d,-1,{id:'b_'+n++,time:'00:00',[key]:v});
      assert.ok(B.title(key,v));
    }
  }
  add(d,0,{id:'b_only_duration',minutes:0,time:'00:00'});
  zero(d,-2);
  const copy=S.decode(JSON.stringify(d));
  assert.deepEqual(copy,d);
  const original=S.prepareImport(fresh(),copy);
  assert.deepEqual(original,d);
  assert.equal(B.period(original,today,7).rated,0);
  assert.equal(B.list(original,today)[0].minutes,0);
  assert.equal(B.observed(original,at(-2)),true);
  assert.match(B.duration(0),/不到/);assert.match(B.duration(121),/超过/);
  assert.equal(B.duration(5),'5 分钟');
  assert.equal(B.title('shape',undefined),'未记录');
});

test('old backups, merging a plan with overlapping records, moved records and zeroes, restoring a backup',()=>{
  const original=fresh();
  assert.deepEqual(S.decode(JSON.stringify(original)),original);
  const d=fresh(),plan=fresh();
  d.days[today]={memo:'local'};add(d,0,row('local'));
  add(d,-1,row('moved'));zero(d,-2);
  plan.format='dayweave-plan';
  add(plan,0,row('local',{shape:'1'}));add(plan,0,row('other'));
  add(plan,-3,row('moved'));add(plan,-2,row('remote'));zero(plan,-4);
  const snapshot=C.clone(d),planCopy=C.clone(plan),merged=S.prepareImport(d,plan);
  assert.equal(merged.days[today].memo,'local');
  assert.equal(B.find(merged,today,'b_local').shape,'4');
  assert.equal(B.list(merged,today).length,2);
  assert.ok(B.find(merged,at(-1),'b_moved'));
  assert.equal(B.observed(merged,at(-3)),false);
  assert.deepEqual(B.list(merged,at(-2)),[]);
  assert.equal(B.observed(merged,at(-4)),true);
  assert.equal(B.observed(merged,at(-2)),true);
  assert.deepEqual(d,snapshot);
  assert.deepEqual(plan,planCopy);
  assert.deepEqual(S.prepareImport(merged,plan),merged);
  assert.deepEqual(S.prepareImport(merged,original),original);
});

test('day counts and history include the diary but training XP, tasks and reminders do not change',()=>{
  const d=fresh(),prior=G.profile(d,today);
  const reminders=C.reminders(d,today),tasks=C.tasks(d,today);
  zero(d,-2);add(d,0,row(1));add(d,0,row(2));
  assert.deepEqual(C.recordDays(d),[today,at(-2)]);
  assert.deepEqual(C.recordDays(d,at(-1)),[at(-2)]);
  const stats=C.stats(d,at(-6),today);
  assert.equal(stats.days,2);assert.equal(stats.done,0);assert.equal(stats.gym,0);
  assert.deepEqual(G.profile(d,today),prior);
  assert.deepEqual(C.tasks(d,today),tasks);
  assert.deepEqual(C.reminders(d,today),reminders);
});

test('custom comfort is transparent, requires four observations, and ignores non-scoring features',()=>{
  const base=row(1);
  const score=B.comfort(base);
  assert.equal(score.value,100);
  assert.deepEqual(score.parts.map(p=>p.points),[35,25,20,20]);
  for(const k of Object.keys(B.maxima)){
    const copy={...base};delete copy[k];
    assert.equal(B.comfort(copy).value,null);
    assert.deepEqual(B.comfort(copy).missing,[B.names[k]]);
  }
  assert.equal(B.comfort({...base,feeling:'mixed'}).value,null);
  assert.equal(B.comfort({...base,effort:'some'}).value,91);
  assert.equal(B.comfort({...base,shape:'1',effort:'hard',pain:'mild',feeling:'left'}).value,28);
  for(const patch of [{minutes:0},{minutes:10},{amount:'large'},{odor:'foul'},{color:'yellow'}])
    assert.equal(B.comfort({...base,...patch}).value,100);
  for(const [k,table] of Object.entries(B.pointTable))for(const [value,points] of Object.entries(table)){
    if(!B.signal({...base,[k]:value}))assert.equal(B.comfort({...base,[k]:value}).value,100-B.maxima[k]+points);
  }
});

test('single urgent or emergency observations override numeric scores including partial input',()=>{
  const groups=[
    [3,{blood:'heavy'},{pain:'severe'},{color:'tar'},{sign:'sudden'},{sign:'faint'},{sign:'gas'}],
    [2,{blood:'trace'},{blood:'visible'},{color:'black'},{color:'red'},{color:'clay'},
      {sign:'dry'},{sign:'ongoing'},{sign:'vomit'},{sign:'fever'},{sign:'days'}]
  ];
  for(const [level,...patches] of groups)for(const patch of patches){
    const d=fresh(),entry=row(1,patch);
    assert.equal(B.signal(patch).level,level);
    assert.equal(B.comfort(entry).value,null);
    assert.equal(B.preview(d,today,entry).item.alert.level,level);
    assert.deepEqual(d.days,{});
    add(d,0,entry);
    const data=B.period(d,today,30);
    assert.equal(data.urgentDay.alert.level,level);
    assert.equal(data.rated,0);assert.equal(data.average,null);
    assert.equal(data.rows[0].score.value,null);
  }
  assert.equal(B.signal({color:'clay',blood:'trace',sign:'faint'}).level,3);
  assert.equal(B.signal({sign:'none',blood:'none',odor:'foul'}),null);
});

test('later observations cannot obscure an alert or inflate a flagged day’s aggregate',()=>{
  const d=fresh();
  add(d,-1,row('previous',{effort:'some'}));
  add(d,0,row('a',{color:'tar'}));
  add(d,0,row('b',{time:'12:00',minutes:7}));
  const data=B.period(d,today,7);
  assert.equal(data.rated,1);assert.equal(data.average,91);
  assert.equal(data.alerts.length,1);
  assert.equal(data.count,3);assert.equal(data.duration,7);
  assert.equal(B.trend(data,'score')[6].value,null);
  assert.equal(B.trend(data,'score')[6].alert,true);
  assert.equal(B.trend(data,'count')[6].value,2);
  assert.equal(B.reviewDay(d,today).items[0].score.value,100);
  assert.equal(B.reviewDay(d,today).alert.level,3);
  B.remove(d,today,'b_a');
  assert.equal(B.period(d,today,7).rated,2);
  assert.equal(B.period(d,today,7).alerts.length,0);
});

test('frequency and hard-stool feedback never infer unrecorded dates',()=>{
  const d=fresh();
  add(d,-5,row(1));add(d,-3,row(2));
  zero(d,-6);zero(d,-4);zero(d,-2);zero(d,0);
  let stats=B.reviewDay(d,today).stats;
  assert.equal(stats.coverage,6);assert.equal(stats.few,false);
  assert.doesNotMatch(B.tips(null,stats).join(''),/不足 3 次/);
  zero(d,-1);stats=B.reviewDay(d,today).stats;
  assert.equal(stats.few,true);
  assert.match(B.tips(null,stats).join(''),/不足 3 次/);
  add(d,0,row(3,{shape:'2',effort:'hard'}));
  add(d,-2,row(4,{shape:'1',effort:'hard'}));
  add(d,-1,row(5,{shape:'1'}));
  stats=B.reviewDay(d,today).stats;
  assert.equal(stats.few,false);assert.equal(stats.hard,3);assert.equal(stats.effort,2);
  assert.match(B.tips(row(6),stats).join(''),/膳食纤维/);
  const other=fresh();for(let i=-6;i<0;i++)zero(other,i);
  const loose=row(7,{shape:'7'});add(other,0,loose);
  assert.doesNotMatch(B.tips(loose,B.recent(other,today)).join(''),/偏硬/);
});

test('timing and discomfort suggestions cover both minutes and subjective changes',()=>{
  const stats=B.recent(fresh(),today);
  for(const [patch,re] of [[{minutes:11},/10 分钟/],[{effort:'hard'},/硬挤/],[{shape:'7'},/电解质/],
    [{pain:'medium'},/疼痛/],[{feeling:'left'},/呼吸/],[{feeling:'urge'},/急迫/],[{odor:'strong'},/气味/],
    [{color:'yellow'},/用药/]]){
    assert.match(B.tips(row(1,patch),stats).join(''),re);
  }
});
const watery=(id,time)=>row(id,{time,shape:'7'});
test('six loose stools across local midnight, exact cutoff, correction and backfill',()=>{
  const d=fresh();
  for(let i=0;i<5;i++)add(d,-1,watery(i,'23:0'+i));
  const next=watery(5,'08:10');
  assert.equal(B.preview(d,today,next).item.alert.level,2);
  add(d,0,next);
  assert.equal(B.recent(d,today).peak,6);
  assert.equal(B.reviewDay(d,today).items[0].score.value,null);
  assert.equal(B.preview(d,today,watery(4,'01:00'),at(-1)).item.alert.level,2);
  B.remove(d,at(-1),'b_1');
  assert.equal(B.preview(d,today,watery(4,'01:00'),at(-1)).item.alert,null);
  assert.equal(B.recent(d,today).peak,5);
  assert.match(B.tips(next,B.recent(d,today)).join(''),/多次稀便/);
  add(d,-1,watery('later','08:10'));
  assert.equal(B.recent(d,today).peak,5);
  add(d,-1,watery('late','08:11'));
  assert.equal(B.recent(d,today).peak,6);
  for(let i=0;i<5;i++)add(d,0,watery('x'+i,'12:3'+i));
  assert.equal(B.recent(d,today).loose,6);
  assert.equal(B.reviewDay(d,today).cluster.level,2);
  const other=fresh();
  for(const n of [-2,-1,0])add(other,n,watery('day'+n,'09:00'));
  assert.equal(B.recent(other,today).ongoing,true);
  assert.match(B.tips(next,B.recent(other,today)).join(''),/持续超过 2 天/);
  assert.equal(B.reviewDay(other,today).cluster,null);
});

test('24-hour window respects spring DST and stays distinct from a calendar day',()=>{
  const d=fresh();
  for(let i=0;i<5;i++)add(d,-2,watery(i,'23:40'));
  add(d,0,watery(6,'00:15'));
  const before=new Date(at(-2)+'T23:40:00'),after=new Date(today+'T00:15:00');
  assert.equal(B.recent(d,today).peak,after-before<86400000?6:1);
});

test('analytics include all events but keep gaps, duration bounds and category denominators explicit',()=>{
  const d=fresh();zero(d,-4);
  add(d,-7,row('outside'));add(d,-3,row(1,{minutes:0,shape:'1',time:'05:59',color:'light'}));
  add(d,-3,row(2,{minutes:121,shape:'6',time:'06:00'}));
  add(d,-2,row(3,{minutes:10,shape:'5',time:'12:00',amount:'one'}));
  add(d,0,{id:'b_4',time:'18:00',minutes:3});
  add(d,0,row(5,{time:'17:59',shape:'3',minutes:4}));
  const data=B.period(d,today,7);
  assert.equal(data.count,5);assert.equal(data.logged,4);assert.equal(data.absent,1);
  assert.equal(data.timed,3);assert.equal(data.duration,5.7);
  assert.equal(data.shaped,4);assert.equal(data.formed,1);
  assert.equal(data.hard,1);assert.equal(data.loose,1);
  const values=k=>B.trend(data,k).map(p=>p.value);
  assert.deepEqual(values('count'),[null,null,0,2,1,null,2]);
  assert.deepEqual(values('minutes'),[null,null,null,null,10,null,3.5]);
  assert.deepEqual(values('hard'),[null,null,null,1,0,null,0]);
  assert.deepEqual(values('loose'),[null,null,null,1,0,null,0]);
  assert.equal(B.distribution(data,'shape').known,4);
  assert.equal(B.distribution(data,'color').known,1);
  assert.equal(B.distribution(data,'amount').known,1);
  assert.deepEqual(B.distribution(data,'time').bins.map(r=>r.count),[1,1,2,1]);
  assert.equal(B.period(d,at(-7),7).count,1);
  for(const n of [7,30,90])assert.equal(B.trend(B.period(d,today,n),'count').length,n);
});

test('the suggested entry explicitly uses common examples, never writes until confirmed',()=>{
  const d=fresh(),before=JSON.stringify(d);
  const plan=B.draft(d,today,'08:10','last',{});
  assert.equal(plan.prior,null);
  assert.deepEqual(Object.keys(plan.values).sort(),[...B.fields].sort());
  assert.deepEqual(plan.values,{minutes:5,color:'brown',shape:'4',amount:'one',odor:'usual',
    effort:'easy',feeling:'clear',pain:'none',blood:'none',sign:'none'});
  assert.equal(B.comfort(plan.values).value,100);
  assert.deepEqual(plan.verify,[]);
  plan.values.shape='2';
  assert.equal(B.usual.shape,'4');
  assert.deepEqual(B.preset(d,today,'09:10','blank').values,{});
  assert.equal(JSON.stringify(d),before);
});

test('prefill is chronological, independent, crosses absence markers, preserves explicit zero and ignores future observations',()=>{
  const d=fresh();
  const old=row(1,{time:'18:45',minutes:0,shape:'2',pain:'mild',color:'yellow',odor:'strong',amount:'tiny',blood:'trace',sign:'none'});
  add(d,-3,old);zero(d,-2);zero(d,-1);
  add(d,0,row(2,{time:'17:10',minutes:50}));
  add(d,0,row(4,{time:'11:20',minutes:9,shape:'3'}));
  const before=JSON.stringify(d);
  const first=B.draft(d,today,'09:00','last',{});
  assert.equal(first.prior.date,at(-3));
  assert.equal(first.values.minutes,0);
  assert.equal(first.values.shape,'2');
  assert.equal(first.values.color,'yellow');
  assert.equal(first.values.odor,'strong');
  assert.equal(first.values.amount,'tiny');
  assert.equal(first.values.blood,'trace');
  assert.deepEqual(first.verify,['pain','blood']);
  assert.equal(B.comfort(first.values).value,null);
  assert.ok(!('id' in first.values)&&!('time' in first.values));
  first.values.minutes=79;first.prior.entry.minutes=16;
  assert.equal(JSON.stringify(d),before);
  const corrected=B.draft(d,today,'11:20','last',{color:'brown',minutes:0,pain:null});
  assert.equal(corrected.values.minutes,0);
  assert.equal(corrected.values.shape,'3');
  assert.ok(!('pain' in corrected.values));
  assert.equal(corrected.values.color,'brown');
  assert.deepEqual(corrected.verify,[]);
  assert.equal(B.preset(d,today,'17:11').values.minutes,50);
  assert.equal(B.preset(d,at(-3),'18:00').prior,null);
  assert.equal(B.preset(d,at(-3),'18:00').values.minutes,5);
  assert.equal(B.preset(d,at(-1),'18:00','usual').values.minutes,5);
  assert.equal(B.previous(d,today,'bad-time'),null);
  const some=B.draft(d,today,'09:10','last',{pain:'none',blood:null,amount:'one'});
  assert.deepEqual(some.verify,[]);
  assert.equal(some.values.minutes,0);
  assert.equal(some.values.amount,'one');
  const saved={...some.values,time:'09:10',id:'b_fresh'};
  add(d,0,saved);assert.equal(B.list(d,today).length,3);
  assert.equal(B.previous(d,today,'09:15').entry.id,'b_fresh');
  assert.deepEqual(B.find(d,at(-3),old.id),old);
  B.remove(d,today,'b_fresh');
  assert.equal(B.previous(d,today,'09:15').entry.id,old.id);
});
test('a partial record does not turn into invented history, common examples can be cleared',()=>{
  const d=fresh(),partial={time:'01:23',minutes:15,id:'b_single'};
  add(d,0,partial);
  const prior=B.draft(d,today,'02:00','last',{});
  assert.deepEqual(prior.carried,['minutes']);
  assert.equal(prior.values.minutes,15);
  assert.equal(prior.fallback.length,9);
  assert.equal(B.comfort(prior.values).value,95);
  const blank=B.draft(d,today,'02:00','blank',{shape:'2'});
  assert.deepEqual(blank.values,{shape:'2'});
  assert.equal(B.comfort(blank.values).value,null);
  assert.deepEqual(B.list(d,today),[partial]);
});
test('time cost starts after ten minutes, caps at fifteen points and never rewards speed or suppresses risk prompts',()=>{
  const d=fresh(),long=row(1,{minutes:16});add(d,0,long);
  const before=JSON.stringify(d);
  for(const [minutes,cost] of [[0,0],[1,0],[5,0],[10,0],[11,5],[15,5],[16,10],[20,10],[21,15],[120,15],[121,15]]){
    const record=row(2,{minutes});
    const score=B.comfort(record);
    assert.equal(score.base,100);
    assert.equal(score.cost,cost);
    assert.equal(score.value,100-cost);
    assert.equal(B.comfort({...record,shape:'1',effort:'hard',feeling:'urge',pain:'medium'}).value,18-cost);
    assert.equal(B.comfort({...record,blood:'visible'}).value,null);
    assert.equal(B.comfort({...record,feeling:'mixed'}).value,null);
  }
  assert.equal(B.comfort(row('old')).cost,null);
  const result=B.period(d,today,7);
  assert.equal(result.average,90);
  assert.equal(B.trend(result,'score').at(-1).value,90);
  assert.equal(result.long,1);assert.equal(result.withDuration,1);
  assert.equal(before,JSON.stringify(d));
  add(d,0,row(2,{minutes:0}));add(d,0,row(3));add(d,-1,row(4,{minutes:121}));
  const period=B.period(d,today,7);
  assert.equal(period.timed,1);assert.equal(period.withDuration,3);assert.equal(period.long,2);
  assert.equal(period.average,94);
});
