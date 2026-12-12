'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const R=require('../app/src/main/assets/fitdays.js');
const S=require('../app/src/main/assets/storage.js');

// Synthetic OCR boxes only. No real report or account is used in this suite.
function report(scale=1,offsetX=0,offsetY=0) {
  const lines=[];
  function add(x,y,label,accent=false) {
    lines.push([(x-16)*scale+offsetX,(y-8)*scale+offsetY,
      (x+16)*scale+offsetX,(y+8)*scale+offsetY,String(label),accent]);
  }
  add(200,54,'人体成分分析报告');
  add(569,200,'占比体重（%）');add(845,1388,'其他指标');
  add(700,110,'身高：180cm');add(360,110,'年龄：41');add(140,110,'性别：男');
  add(1050,110,'测试时间：2024/2/29 07:08:23');
  const rows=[['体重',80,100],['脂肪量',16,20],['骨量',4,5],['蛋白量',12,15],
    ['含水量',48,60],['肌肉量',60,75],['骨骼肌',32,40]];
  rows.forEach(([name,mass,pct],i)=>{
    const y=236+i*35.6;
    add(70,y,name);add(380,y,mass+' (1.1–2.2)');add(570,y,pct);
  });
  add(990,231,'86100分');add(443,835,24.7);add(455,887,'20.0');
  add(1180,407,75);add(1180,439,'−5 kg');add(1180,471,'-6 kg');add(1180,503,'+1 kg');
  add(1000,821,'1079%');add(1190,1503,64);
  add(960,1000,'运动员型',true);
  for(const y of [1725,1757,1789])add(1200,y,'均衡');
  add(105,936,'节段脂肪分析');add(75,970,'2.2 kg');add(75,1005,'90.1%');
  add(333,970,'2.3 kg');add(333,1005,'91.4%');add(444,970,'3.7 kg');add(444,1005,'99.4%');
  add(95,1460,'生物电阻抗');add(259,1552,'438.2');add(374,1552,'428.1');add(609,1597,311);
  return {lines,width:1280*scale+2*offsetX,height:1810*scale+2*offsetY};
}

test('anchored Chinese tables work at different image sizes and with screenshot margins',()=>{
  for(const geometry of [[1,0,0],[.82,22,145],[1.65,0,85]]) {
    const read=R.read(report(...geometry));
    const m=read.measure,r=m.report;
    assert.deepEqual(read.issues,[]);
    assert.equal(read.date,'2024-02-29');assert.equal(m.time,'07:08:23');
    assert.equal(m.weight,80);assert.equal(m.fat,20);assert.equal(m.fatMass,16);
    assert.equal(m.waterPct,60);assert.equal(m.skeletal,32);assert.equal(m.muscle,60);
    assert.equal(m.bmi,24.7);assert.equal(m.score,86);
    assert.equal(r.height,180);assert.equal(r.age,41);assert.equal(r.sex,'男');
    assert.equal(r.weightAdjust,-5);assert.equal(r.muscleAdjust,1);assert.equal(r.obesity,107);
    assert.equal(r.fatArmL,2.2);assert.equal(r.fatArmRPct,91.4);assert.equal(r.muscleArmL,3.7);
    assert.equal(r.z20ArmR,438.2);assert.equal(r.z20ArmL,428.1);assert.equal(r.z100LegR,311);
    assert.equal(r.shape,'运动员型');assert.equal(r.balance,'均衡 / 均衡 / 均衡');
    S.validateMeasure({...m,period:'morning'});
  }
});

test('compact formats require labels and do not accept unrelated numbers',()=>{
  const labels=['体重：64,8 kg','体脂率 21.4％','骨骼肌量：26kg','BMI 22.1','测试时间2023-02-29 08:30','89','100.0'];
  const {measure:m,date,issues}=R.read({width:800,height:1000,lines:labels.map((s,i)=>[15,i*40,170,i*40+33,s])});
  assert.equal(m.weight,64.8);assert.equal(m.fat,21.4);assert.equal(m.skeletal,26);assert.equal(m.bmi,22.1);
  assert.equal(m.score,undefined);assert.equal(m.bone,undefined);
  assert.equal(date,'');assert.ok(issues.some(s=>s.includes('日期')));
  assert.ok(issues.some(s=>s.includes('完整表格')));
});

test('conflicting and out-of-range readings are flagged for review',()=>{
  const data=report();
  data.lines.find(b=>b[4]==='1079%')[4]='1429%';
  data.lines.find(b=>b[4]==='20.0')[4]='27.3';
  data.lines.find(b=>b[4]==='438.2')[4]='8899';
  const {issues,measure:m}=R.read(data);
  assert.equal(m.report.obesity,undefined);
  assert.equal(m.report.z20ArmR,undefined);
  assert.ok(issues.some(x=>x.includes('超出录入范围')));
  assert.ok(issues.some(x=>x.includes('两处读数不一致')));
  assert.ok(R.review({weight:90,lean:80,fatMass:20,fat:20,muscle:31,skeletal:35}).length>=3);
  assert.equal(R.read(null).found,0);
  assert.equal(R.read({width:100,height:100,lines:[]}).found,0);
});

test('report review editor exposes distinct numeric fields and never stores a measure without a period',()=>{
  const keys=R.groups.flatMap(g=>g[1]);
  assert.equal(keys.length,59);
  assert.equal(new Set(keys).size,keys.length);
  for(const key of keys)assert.ok(R.spec[key]);
  assert.throws(()=>S.validateMeasure(R.read(report()).measure));
});
