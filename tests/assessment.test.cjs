'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const C=require('../app/src/main/assets/core.js'),S=require('../app/src/main/assets/storage.js');
const A=require('../app/src/main/assets/assessment.js');
const day='2024-04-29',tomorrow=C.shift(day,1);
test('every result has one matching protocol, old results remain available with no invented tests',()=>{
  assert.equal(A.kinds.length,12);
  assert.equal(new Set(A.values).size,A.values.length);
  assert.deepEqual([...A.values,'interval'].sort(),Object.keys(C.testFields).sort());
  for(const id of A.kinds){
    const [,pose,keys,rules]=A.choices[id];
    assert.ok(pose&&rules.length>10);
    const t={[keys[0]]:C.testFields[keys[0]][2]};
    S.validateTest(t);
    assert.deepEqual(A.included(t),[id]);
  }
  const db=C.create(day);db.days[day]={test:{plank:30,bridgeR:6,backTired:true,unstable:true,pull:0,walkMinutes:14}};
  const {items}=A.suggest(db,tomorrow);
  assert.ok(items.includes('doubleBridge')&&items.includes('deadbug')&&!items.includes('single')&&!items.includes('plank'));
  assert.deepEqual(A.fromPrevious(db,tomorrow).items.sort(),['pull','single','plank','walk'].sort());
});
test('a new test and an unrelated retest preserve the original strength performance, flags and history',()=>{
  const db=C.create(day);db.days[day]={test:{pull:0,push:6,plank:20,backTired:true}};
  db.days[tomorrow]={test:{chair30:8,deadbug:3,balanceL:9,balanceR:25}};
  const last=C.shift(tomorrow,3);db.days[last]={test:{pull:1,chair30:9}};
  const restored=S.decode(JSON.stringify(db));
  assert.deepEqual(A.history(restored,last,'pull').map(p=>p.value),[0,1]);
  assert.deepEqual(A.history(restored,last,'chair30').map(p=>p.value),[8,9]);
  assert.equal(C.baseline(restored,last).plank,20);assert.ok(C.baseline(restored,last).backTired);
  assert.throws(()=>S.validateTest({balanceL:31}));assert.throws(()=>S.validateTest({chair30:.5}));
  assert.deepEqual(A.history(restored,last,'interval'),[]);
  assert.equal(A.history(restored,day,'pull').length,1);
});
