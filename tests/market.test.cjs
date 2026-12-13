'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const C=require('../app/src/main/assets/core.js');
const S=require('../app/src/main/assets/storage.js');
const K=require('../app/src/main/assets/foods.js');
const N=require('../app/src/main/assets/nutrition.js');
const M=require('../app/src/main/assets/market.js');
const date='2024-07-25',fresh=()=>C.create(date),plate=id=>N.plateOf(K.lookup[id]);
const all=t=>M.search(K.recipes,t).map(v=>v.id);
test('crispy pork noodles are findable from both pickers, editable and subject to exclusions',()=>{
  const db=fresh(),meal={slot:'main',title:'晚餐'},options=()=>N.options(db,meal,'',true);
  for(const query of ['锅烧螺蛳粉','螺蛳粉','螺丝粉','锅烧','柳州螺蛳粉','锅烧 螺丝粉']){
    assert.equal(M.search(options(),query)[0].id,'luosifen');
    assert.equal(M.namedDishes(options(),query)[0].id,'luosifen');
  }
  const mealPlate=plate('luosifen'),macros=N.macros(mealPlate);
  N.setPart(mealPlate,'oil',0);
  assert.equal(Math.round(macros.kcal-N.macros(mealPlate).kcal),90);
  assert.ok(M.combine([{plate:mealPlate,n:1}]).some(item=>item.name==='熟锅烧肉'));
  assert.equal(M.ingredients(Object.values(K.foods),'锅烧')[0].id,'crispyPork');
  for(const avoid of [['pork'],['nuts'],['soy'],[]]){
    N.ensure(db).prefs={like:['noodle'],avoid,heat:avoid.length?'any':'none',rice:100};
    assert.equal(M.namedDishes(options(),'螺蛳粉').length,0);
  }
});
test('catalogue matches every published dish with a complete cooking guide and a purchasing tip',()=>{
  assert.deepEqual([K.recipes.filter(r=>r.slot==='breakfast').length,K.recipes.filter(r=>r.slot==='snack').length],[16,14]);
  assert.equal(new Set(K.recipes.map(v=>v.name)).size,K.recipes.length);
  assert.equal(Object.keys(M.guides).length,K.recipes.length);
  for(const food of Object.values(K.foods)){
    const x=M.info(food.id);
    assert.ok(x.name&&x.note?.length>=6&&x.ratio>0&&M.sections[x.group],food.id);
  }
  for(const item of K.recipes){
    const guide=M.guides[item.id];
    assert.ok(guide.gear&&guide.minutes>0&&guide.steps.length===3&&guide.steps.every(s=>s.length>6),item.id);
    assert.ok(all(item.name).includes(item.id));
    const list=M.combine([{plate:plate(item.id),n:2}]);
    assert.ok(list.length>0&&list.every(v=>v.grams>0&&v.buy&&!v.buy.includes('NaN')));
  }
});
test('dish and ingredient search accepts Chinese synonyms, mixed separators, combined terms and cooking time',()=>{
  assert.equal(all('西红柿炒鸡蛋')[0],'tomatoEgg');
  assert.ok(all('  西红柿 + 鸡蛋').includes('tomatoEgg'));
  assert.ok(all('豆芽').includes('sproutPork'));
  assert.ok(all('豆芽').includes('soySproutBeef'));
  assert.ok(!all('绿豆芽').includes('soySproutBeef'));
  assert.deepEqual(all('牛肉 豆芽').sort(),['beefSprout','soySproutBeef']);
  assert.deepEqual(all('冬瓜　豆腐'),['melonSoup']);
  assert.ok(all('米粉').includes('beefSprout'));
  assert.ok(all('番茄鸡蛋').includes('tomatoEgg'));
  assert.deepEqual(all('不存在的菜名'),[]);
  assert.deepEqual(all('<img onerror=>'),[]);
  const quick=M.search(K.recipes,'豆芽',15);
  assert.ok(quick.some(v=>v.id==='sproutEgg')&&quick.every(v=>M.guides[v.id].minutes<=15));
  assert.deepEqual(M.ingredients(Object.values(K.foods),'豆芽').map(f=>f.id).sort(),['mungRaw','soyRaw','soySprouts','sprouts']);
  assert.ok(K.foods.soySprouts.avoid.includes('soy')&&K.foods.soyRaw.avoid.includes('soy'));
  assert.ok(!K.foods.sprouts.avoid.includes('soy'));
  const d=fresh();N.ensure(d).prefs={like:['rice'],avoid:['pork','soy'],heat:'none',rice:100};
  const eligible=N.options(d,{slot:'main'},'',true);
  const list=M.search(eligible,'豆芽');
  assert.deepEqual(list.map(v=>v.id),['sproutEgg']);
  assert.ok(M.search(eligible,'').every(r=>N.compatible(plate(r.id),d.settings.nutrition.prefs)));
});
test('merges dry and fresh estimates across plates without confusing raw quantities with cooked foods or dietary intake',()=>{
  const d=fresh(),p=plate('sproutPork');
  M.add(d,p,2);
  M.check(d,'sprouts');M.check(d,'pork');
  const amount=key=>M.combine(M.cart(d).plates).find(i=>i.id===key).grams;
  assert.equal(amount('rice'),160);assert.equal(amount('sprouts'),384);
  assert.ok(!M.listText(d).includes('绿豆芽'));
  p.parts[0].grams=260;assert.equal(amount('rice'),160);
  M.add(d,plate('sproutEgg'));
  assert.equal(amount('sprouts'),588);
  assert.deepEqual(M.cart(d).done,['pork']);
  assert.match(M.listText(d),/绿豆芽/);
  M.add(d,{version:1,dish:'',parts:[{code:'mungRaw',grams:12},{code:'soyRaw',grams:125}]});
  assert.equal(amount('sprouts'),600);assert.equal(amount('soySprouts'),125);
  assert.equal(N.dayTotals(d,date).recorded.length,0);
  assert.deepEqual(C.recordDays(d),[]);
  const again=S.decode(JSON.stringify(d));
  assert.deepEqual(M.cart(again),M.cart(d));
  M.add(d,plate('sproutPork'));
  assert.equal(M.cart(d).plates.length,3);
  assert.equal(M.cart(d).plates[0].n,3);
  assert.deepEqual(M.cart(d).done,[]);
  M.check(d,'rice');M.resize(d,0,1);assert.deepEqual(M.cart(d).done,['rice']);
  M.resize(d,0,0);M.resize(d,0,0);M.resize(d,0,0);
  assert.deepEqual(M.cart(d),{plates:[],done:[]});assert.equal(M.listText(d),'');
});
test('shopping queue is validated, checks never refer to missing food and order limits cannot leak into a backup',()=>{
  const d=fresh(),p=plate('sproutEgg');
  M.add(d,p,20);assert.throws(()=>M.add(d,p));assert.throws(()=>M.resize(d,0,-1));
  assert.throws(()=>M.check(d,'salmon'));
  assert.throws(()=>M.add(d,p,.25));
  for(const bad of [null,{},[],{plates:[],done:['rice']},{plates:[{plate:p,n:1}],done:['rice','rice']},
    {plates:[{plate:p,n:1},{plate:p,n:1}],done:[]},{plates:[{plate:p,n:21}],done:[]},
    {plates:[{plate:{},n:2}],done:[]},{plates:[{plate:p,n:1}],done:[],url:'data:'}]){
    const copy=C.clone(d);copy.settings.nutrition.cart=bad;
    assert.throws(()=>S.validate(copy));
  }
  assert.doesNotThrow(()=>S.validate(d));
  assert.deepEqual(M.cart(fresh()),{plates:[],done:[]});
});
