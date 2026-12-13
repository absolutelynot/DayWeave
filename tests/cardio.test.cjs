'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const assets='../app/src/main/assets/';
const C=require(assets+'core.js'),S=require(assets+'storage.js'),A=require(assets+'activity.js');
const OCR=require(assets+'watch-ocr.js'),G=require(assets+'growth.js'),F=require(assets+'ability.js');
const day='2025-02-02',fresh=()=>C.create(day);
const ride={sport:'cycle',source:'huawei',elapsed:1320,start:'08:10',km:5.5,speed:15,hr:124};
const pool={sport:'swim',source:'huawei',elapsed:1320,meters:1000,swimPace:'2:12',hr:130};
function extract(...labels){
  const lines=labels.map((s,i)=>[28,40+71*i,436,78+71*i,s]);
  return OCR.extract({width:720,height:1200,lines:lines.reverse()});
}
test('Huawei cycling cards read ride metrics, ignore walking labels and keep time and speed separate',()=>{
  const r=extract('户外骑行','5.50 公里','2025/02/02 08:10','运动时间 00:22:00','平均速度 15.0 公里/小时',
    '最大速度 23.5 km/h','平均踏频 78 转/分','平均心率 124 次/分钟','累计爬升 11.2 米','步数 600','平均配速 4:00');
  assert.deepEqual(r,{date:day,start:'08:10',sport:'cycle',elapsed:1320,km:5.5,speed:15,maxSpeed:23.5,rpm:78,hr:124,ascent:11.2});
  assert.deepEqual(A.estimate({...ride,speed:undefined}),{speed:15});
  assert.equal(A.issues(ride),'');assert.ok(A.issues({...ride,maxSpeed:9}));
  assert.deepEqual(extract('室内骑行','运动时长 21:45','平均心率 120'),{sport:'cycle',elapsed:1305,hr:120});
  assert.equal(extract('运动时间 22:00','平均速度 15km/h').sport,undefined);
  const cropped={width:720,height:400,lines:[[12,20,153,54,'累计爬升'],[187,20,300,54,'45米'],[12,141,340,181,'运动时间 20:00']]};
  assert.equal(OCR.extract(cropped).meters,undefined);
  const ambiguous={width:720,height:400,lines:[[12,15,153,45,'自由训练'],[12,100,320,138,'平均速度 15km/h'],[12,170,336,210,'运动时间 20:00']]};
  assert.equal(OCR.extract(ambiguous).speed,undefined);
  assert.equal(OCR.extract(ambiguous,{draft:true}).speed,15);
});
test('swimming uses metres and time per 100 metres for both Huawei formats, including split units',()=>{
  const r=extract('泳池游泳','1,000米','运动时长 22分00秒','平均配速 2′12″/100米','平均心率 130','平均SWOLF 43','趟数 40');
  assert.deepEqual(r,{sport:'swim',meters:1000,elapsed:1320,swimPace:'2:12',hr:130,swolf:43,laps:40});
  assert.deepEqual(extract('开放水域游泳','1.00 km','运动时长 00:22:00','百米配速 02:12'),{sport:'swim',meters:1000,elapsed:1320,swimPace:'2:12'});
  const split={width:800,height:950,lines:[[30,10,130,40,'游泳'],[30,100,180,180,'500'],[185,134,220,180,'米'],
    [42,272,162,300,'游泳时间'],[40,325,170,359,'00:11:00'],[426,272,590,300,'平均配速'],[425,325,635,359,'2:12/100米']]};
  assert.deepEqual(OCR.extract(split),{sport:'swim',meters:500,elapsed:660,swimPace:'2:12'});
  assert.deepEqual(A.estimate({sport:'swim',meters:500,elapsed:660}),{swimPace:'2:12'});
  assert.equal(A.issues(pool),'');assert.ok(A.issues({...pool,swimPace:'3:20'}));
  assert.deepEqual(A.series([{date:day,data:pool}],'swimPace'),[{day,value:132}]);
  assert.equal(A.paceUnit('swimPace'),'分/100 米');
});
test('boxing and other cardio accept duration-only sessions, with no distance or pace',()=>{
  const r=extract('拳击','00:20:13','总消耗热量 173 千卡','平均心率 122','最大心率 157','步数 200','平均速度 3');
  assert.deepEqual(r,{sport:'boxing',elapsed:1213,totalKcal:173,hr:122,maxHR:157});
  assert.deepEqual(extract('自由训练','运动时间 00:20:00'),{sport:'other',elapsed:1200});
  const db=fresh();
  for(const sport of ['boxing','other']){
    const data={sport,elapsed:1200,source:'manual'};
    A.save(db,day,data,'',{note:'test'});
    assert.deepEqual(A.estimate(data),{});
    assert.throws(()=>A.validate({...data,km:4}));
    assert.equal(F.aerobic(data,20,'aerobic'),undefined);
  }
  assert.equal(C.stats(S.decode(JSON.stringify(db)),day,day).minutes,40);
  assert.equal(A.comparable([{data:{sport:'other',hr:115,elapsed:600}},{data:{sport:'other',hr:114,elapsed:600}}]),undefined);
});
test('common Chinese OCR substitutions and cropped timer-only cards remain usable',()=>{
  assert.deepEqual(extract('泳池游泳','运动时间','00:20:00','趟教','16趟','总消耗热量','180干卡'),
    {sport:'swim',elapsed:1200,laps:16,totalKcal:180});
  assert.deepEqual(extract('运动时长 00:22:20'),{elapsed:1340});
  assert.deepEqual(extract('好的天气','运动时长'),{});
});
test('commutes stay separate, matching a duplicate or attaching to a planned aerobic task counts once',()=>{
  const db=fresh(),open=A.destinations(db,day,ride).open;
  assert.ok(open.some(t=>t.id==='cardio')&&open.every(t=>t.type==='aerobic'));
  A.save(db,day,ride,'cardio',{note:'first leg'});
  assert.equal(A.destinations(db,day,ride).matches[0].rank,4);
  assert.equal(A.destinations(db,day,ride).open.length,0);
  A.save(db,day,{...ride,rpm:74},'cardio');
  const back={...ride,start:'18:20',hr:115};
  assert.equal(A.destinations(db,day,back).matches[0].rank,0);
  const id=A.save(db,day,back);
  assert.equal(A.destinations(db,day,pool).matches.length,0);
  assert.throws(()=>A.save(db,day,pool,id));
  assert.throws(()=>A.save(db,day,ride,'walk'));
  assert.throws(()=>A.save(db,day,ride,'@test'));
  const poolId=A.save(db,day,pool);
  const restored=S.decode(JSON.stringify(db)),rows=A.list(restored,day,1);
  assert.equal(rows.length,3);assert.equal(A.comparable(rows).note,'first leg');
  assert.equal(C.stats(restored,day,day).minutes,66);
  const profile=G.profile(restored,day),value=id=>profile.medals.find(v=>v.id===id).value;
  assert.equal(profile.weekCardio,1);assert.equal(value('hours.1'),1);
  assert.equal(value('walkKm.5'),0);assert.equal(value('runKm.5'),0);
  A.remove(restored,day,poolId);assert.equal(C.stats(restored,day,day).minutes,44);
});
test('cycle and swim speed are assessed by sport, unsupported or mismatched backup fields fail closed',()=>{
  const bike=F.aerobic(ride,22,'aerobic'),swim=F.aerobic(pool,22,'aerobic');
  assert.equal(bike.name,'骑行');assert.equal(swim.name,'游泳');assert.notEqual(bike.key,swim.key);
  assert.equal(bike.speed,15);assert.equal(swim.speed,360/132);
  assert.equal(F.aerobic({...pool,meters:undefined},22,'aerobic').speed,swim.speed);
  for(const patch of [{steps:10},{swimPace:'2:12'},{pace:'4:00'},{rpm:900},{sport:'toString'},{sport:'swim'},{route:'map'}])
    assert.throws(()=>A.validate({...ride,...patch}));
  assert.throws(()=>A.validate({...pool,pace:'2:12'}));
  assert.throws(()=>A.validate({...pool,km:1}));
  const db=fresh();
  C.writeEntry(db,day,'legacy',{status:'done',kind:'aerobic',title:'有氧运动',minutes:20,hint:'',time:'08:20'});
  const r=A.list(db,day)[0];
  assert.equal(r.data.sport,'other');assert.equal(r.data.elapsed,1200);
  assert.equal(A.destinations(db,day,ride).matches.length,0);
  A.save(db,day,ride,r.id);assert.equal(A.list(db,day).length,1);assert.equal(A.list(db,day)[0].data.sport,'cycle');
  S.validate(db);
});
