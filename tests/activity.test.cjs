'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const C=require('../app/src/main/assets/core.js'),S=require('../app/src/main/assets/storage.js');
const A=require('../app/src/main/assets/activity.js'),OCR=require('../app/src/main/assets/watch-ocr.js');
const date='2024-05-13',tomorrow=C.shift(date,1),fresh=()=>C.create(date);
const exercise=(patch={})=>({sport:'walk',source:'huawei',km:2.4,elapsed:1440,
  start:'08:32',hr:111,maxHR:134,pace:'10:00',speed:6,...patch});
function sheet(){
  const lines=[];
  const add=(x,y,w,h,text)=>lines.push([x,y,x+w,y+h,text]);
  const unit=(x,y,title,text)=>{
    add(x,y,145,33,title);add(x+5,y+51,184,45,text);
  };
  add(12,70,430,31,'example account');add(50,250,112,50,'99');add(370,315,285,42,'street name');
  add(75,850,205,112,'2.40.');add(290,900,70,40,'公里');add(576,905,241,39,'2024/05/13 08:32');
  unit(172,1070,'运动时间','00:24:00');unit(554,1070,'总消耗热量','123 千卡');
  unit(172,1270,'活动热量','98千卡');unit(554,1270,'平均配速','10′00″/公里');
  unit(172,1470,'平均速度','6.00公里/小时');unit(554,1470,'平均步频','132步/分钟');
  unit(172,1670,'平均步幅','76厘米');unit(554,1670,'步数','3,168步');
  unit(172,1870,'平均心率','111次/分钟');unit(554,1870,'训练负荷','9低负荷');
  unit(172,2070,'累计爬升','4.3米');
  unit(199,2390,'平均心率','111');unit(611,2390,'最大心率','134');
  add(121,2580,75,20,'180');add(120,2750,72,22,'110');
  unit(185,3100,'降低','8');unit(590,3100,'开始/结束','115/91');
  unit(210,3370,'最大攝氧量','38毫升/公斤/分钟');unit(210,3560,'恢复时间','3小吋');
  unit(201,3800,'平均配速','10\'00"');unit(580,3800,'最快配速（实时）','6\'25"');
  unit(181,3980,'平均步频','132');unit(568,3980,'最大步频','150');
  unit(181,4200,'最低海拔','-2.5');unit(568,4200,'最高海拔','6.9');
  unit(580,4510,'最快配速（/公里）','9148"');add(656,4730,123,36,'9\'48"');
  add(410,4990,92,31,'燃脂');add(697,4991,100,30,'16分钟');add(416,5080,90,32,'热身');add(689,5080,110,29,'8分钟');
  return {width:960,height:5333,lines:lines.reverse()};
}
test('tall Huawei cards are parsed geometrically even when OCR streams the two columns out of order',()=>{
  const r=OCR.extract(sheet());
  assert.deepEqual(r,{date,start:'08:32',km:2.4,elapsed:1440,hr:111,maxHR:134,speed:6,steps:3168,
    cadence:132,maxCadence:150,stride:76,activeKcal:98,totalKcal:123,load:9,ascent:4.3,
    low:-2.5,high:6.9,vo2:38,recoveryDrop:8,recoveryStart:115,recoveryEnd:91,restHours:3,
    pace:'10:00',peak:'6:25',lap:'9:48',zone1:8,zone2:16});
  assert.equal(A.issues(r),'');assert.ok(!JSON.stringify(r).includes('account'));
});
test('a crop does not invent distance, type or peak HR, mix up energy types or use numbers on a chart',()=>{
  const s=sheet();s.lines=s.lines.filter(row=>row[1]>1000&&row[1]<2350&&row[4]!=='平均速度');
  const p=OCR.extract(s);
  for(const k of ['date','start','km','sport','speed','maxHR','vo2','lap','peak'])assert.equal(p[k],undefined,k);
  assert.deepEqual([p.elapsed,p.steps,p.hr,p.pace,p.activeKcal,p.totalKcal],[1440,3168,111,'10:00',98,123]);
  assert.deepEqual(OCR.extract({width:900,height:1600,lines:[[0,0,100,20,'错误的图片'],[5,80,50,40,'400']]}),{});
  assert.deepEqual(OCR.extract({}),{});assert.equal(OCR.time('00:61:75'),undefined);
  assert.equal(OCR.pace('965'),undefined);
  assert.equal(OCR.extract({...sheet(),lines:sheet().lines.filter(r=>r[1]!==4730)}).lap,undefined);
});
test('running labels and in-line metrics work, time and distance can supply optional estimates',()=>{
  const raw={width:700,height:1000,lines:[[21,10,135,30,'户外跑步'],[45,66,270,91,'5.00 公里'],[20,167,340,195,'运动时长 30:00'],
    [280,166,530,195,'平均心率 155次/分钟'],[300,280,597,314,'最高心率：175']]};
  assert.deepEqual(OCR.extract(raw),{sport:'run',km:5,elapsed:1800,hr:155,maxHR:175});
  assert.deepEqual(A.estimate(OCR.extract(raw)),{speed:10,pace:'6:00'});
  assert.deepEqual(A.estimate(exercise()),{});assert.ok(A.issues(exercise({speed:26})));
});
test('an approximate timed test can gain watch precision without double counting or replacing feedback',()=>{
  const db=fresh(),data=exercise({elapsed:1454});
  db.days[date]={test:{push:9,walkMinutes:24,walkStart:'08:30',pace:'10:00',walkHR:115,walkNote:'kept',notes:'base'}};
  const {matches}=A.destinations(db,date,data);
  assert.equal(matches[0].rank,3);assert.equal(matches[0].id,'@test');
  A.save(db,date,data,'@test');A.save(db,date,data,'@test');
  const freshDb=S.decode(JSON.stringify(db)),t=freshDb.days[date].test;
  assert.deepEqual([t.walkHR,t.walkStart,t.walkNote,t.push,t.notes],[111,'08:32','kept',9,'base']);
  assert.equal(A.list(freshDb,date).length,1);assert.equal(C.stats(freshDb,date,date).minutes,24);
  A.remove(freshDb,date,'@test');S.validate(freshDb);
  assert.deepEqual(freshDb.days[date].test,{push:9,notes:'base'});
});
test('history separates walks and runs, looks up similar durations and preserves multiple readings a day',()=>{
  const db=fresh(),base=exercise();
  const id=A.save(db,date,base,'walk',{note:'ok',feel:'fine'});
  const same=A.destinations(db,date,base).matches[0];
  assert.equal(same.id,id);assert.equal(same.rank,4);
  A.save(db,date,base,id);
  A.save(db,tomorrow,exercise({sport:'run',start:'07:20'}),'');
  A.save(db,tomorrow,exercise({elapsed:240,start:'08:05',km:.4}),'');
  A.save(db,tomorrow,exercise({start:'18:05',hr:109}),'');
  S.validate(db);
  const all=A.list(db,tomorrow),walk=all.filter(r=>r.data.sport==='walk');
  assert.equal(all.length,4);assert.equal(A.comparable(all).id,id);
  assert.deepEqual(A.series(walk,'hr'),[{day:date,value:111},{day:tomorrow,value:109}]);
  assert.equal(A.series(walk,'pace').length,2);assert.equal(A.list(db,tomorrow,1).length,3);
  assert.equal(C.entries(db,date)[id].note,'ok');
  assert.equal(A.likeness(base,exercise({start:'10:45'})),0);
  assert.equal(A.likeness(base,exercise({sport:'run'})),0);
});
test('plan can refine an existing test, keeping local feedback and independent entries',()=>{
  const plan=fresh(),db=fresh();plan.format='dayweave-plan';
  db.days[date]={test:{walkMinutes:24,walkStart:'08:30',pace:'10:00',walkHR:108,notes:'local',walkNote:'my note',pull:1}};
  plan.days[date]={test:{walkMinutes:24,walkStart:'08:32',push:6}};
  A.save(plan,date,exercise(),'@test');
  const next=S.prepareImport(db,plan),t=next.days[date].test;
  assert.equal(t.wear.hr,111);assert.equal(t.walkNote,'my note');assert.equal(t.pull,1);assert.equal(t.notes,'local');
  assert.equal(A.list(next,date).length,1);assert.equal(db.days[date].test.walkHR,108);
  const existing=fresh();A.save(existing,date,exercise(),'');
  const other=S.prepareImport(existing,plan);
  assert.equal(A.list(other,date).length,1);assert.equal(other.days[date].test.push,6);
  db.days[date].test.walkStart='12:35';assert.equal(S.prepareImport(db,plan).days[date].test.wear,undefined);
});
test('backup only accepts whitelisted numeric fields and consistent time, type and averages',()=>{
  const db=fresh();const id=A.save(db,date,exercise());
  const e=C.entries(db,date)[id];
  for(const patch of [{map:'route'},{source:'other'},{notes:'private'},{sport:'run'},{elapsed:0},{hr:120},{pace:'9:80'},{steps:13.1},{km:NaN},{low:-501}])
    assert.throws(()=>S.validateEntry({...e,wear:{...e.wear,...patch}}));
  assert.throws(()=>S.validateEntry({...e,minutes:e.minutes+1}));
  assert.equal(A.timeText(4098),'1:08:18');assert.equal(A.minutes({elapsed:21}),1);
});
