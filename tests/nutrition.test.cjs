'use strict';
const assert=require('node:assert/strict'),test=require('node:test');
const C=require('../app/src/main/assets/core.js'),S=require('../app/src/main/assets/storage.js');
const N=require('../app/src/main/assets/nutrition.js'),K=require('../app/src/main/assets/foods.js');
const G=require('../app/src/main/assets/growth.js');
const date='2024-07-09',on=n=>C.shift(date,n);
const create=()=>C.create(on(-100));
const profile={sex:'f',height:164,age:31,activity:'light',goal:'shape'};
const pref={like:[],avoid:[],heat:'any',rice:100};
const close=(a,b)=>assert.ok(Math.abs(a-b)<.00001,a+' != '+b);
const plate=id=>N.plateOf(K.lookup[id]);
const food=(code,grams)=>({version:1,dish:'',parts:[{code,grams}]});
const step=(d,id,day=date)=>C.tasks(d,day).find(t=>t.id===id);
function add(d,day,id,p,status='done'){
  const t=step(d,id,day)||{id,type:'meal',slot:'main',time:'13:00',title:'额外一餐',hint:'',entry:{}};
  const patch={status};
  if(p)Object.assign(patch,{plate:p,choice:N.name(p),foods:N.groupNames(p)});
  C.writeEntry(d,day,id,C.entryFor(t,patch));
}
test('legacy meals, missing records, open and skipped plates are distinct from confirmed intake',()=>{
  const d=create();
  assert.equal(N.target(d,date),null);
  assert.equal(N.history(d,date,30).length,0);
  const prior=G.profile(d,date);
  add(d,date,'breakfast');
  C.entries(d,date).breakfast.choice='中式早餐';
  add(d,date,'lunch',plate('cheeseburger'),'open');add(d,date,'supper',plate('eggNoodle'),'skip');
  const restored=S.decode(JSON.stringify(d));
  assert.deepEqual(restored,d);
  const data=N.dayTotals(restored,date);
  assert.equal(data.recorded.length,0);assert.equal(data.missing,1);assert.equal(data.total.kcal,0);
  add(d,date,'lunch',plate('cheeseburger'));
  assert.equal(N.dayTotals(d,date).recorded.length,1);
  add(d,date,'lunch',plate('shrimpEgg'));
  assert.equal(N.dayTotals(d,date).recorded.length,1);
  assert.equal(N.dayTotals(d,date,'lunch').recorded.length,0);
  assert.deepEqual(N.dayTotals(d,date).total,N.macros(plate('shrimpEgg')));
  assert.deepEqual(G.profile(d,date),prior);
});
test('all portions reference a single edible food and all 100 combinations include valid ingredients',()=>{
  assert.equal(K.recipes.length,100);
  assert.equal(K.recipes.filter(r=>r.slot==='main').length,70);
  assert.equal(Object.keys(K.foods).length,104);
  assert.equal(Object.keys(K.lookup).length,K.recipes.length);
  for(const f of Object.values(K.foods)){
    assert.ok(K.groups[f.group]);assert.ok(f.unit>0);
    if(f.id!=='rice')assert.equal(typeof f.source,'number');
    for(const key of N.macroKeys)assert.ok(f[key]>=0&&f[key]<=100);
    for(const id of f.avoid)assert.ok(K.exclusions[id]);
    const single=food(f.id,f.unit);N.validatePlate(single);
    assert.equal(N.serving(single.parts[0],pref).count,1);
    assert.ok(N.step(f.id,pref)>0);
  }
  for(const r of K.recipes){
    const v=plate(r.id);N.validatePlate(v);
    assert.equal(N.name(v),r.name);assert.ok(r.note.length>6);
    for(const tag of r.tags)assert.ok(K.cuisines[tag]||['breakfast','snack'].includes(tag));
    const {low,mid,high}=N.spread(v);assert.ok(low.kcal<mid.kcal&&mid.kcal<high.kcal);
    for(const goal of Object.keys(N.goals))for(const rice of N.riceSizes)
      N.validatePlate(N.cook(r,N.estimate({...profile,goal},61),r.slot==='main'?'dinner':r.slot,{...pref,rice}));
  }
});
test('adult EER uses the correct coefficient row and rounded macro estimates fit the maintenance budget',()=>{
  const expected={
    f:[584.9-7.01*31+5.72*164+11.71*60,575.77-7.01*31+6.6*164+12.14*60,
      710.25-7.01*31+6.54*164+12.34*60,511.83-7.01*31+9.07*164+12.56*60],
    m:[753.07-10.83*31+6.5*164+14.1*60,581.47-10.83*31+8.3*164+14.94*60,
      1004.82-10.83*31+6.52*164+15.91*60,-517.88-10.83*31+15.61*164+19.11*60]
  };
  for(const sex of ['m','f'])for(const [i,activity] of Object.keys(N.activity).entries()){
    for(const goal of Object.keys(N.goals)){
      const t=N.estimate({...profile,goal,sex,activity},60);
      assert.equal(t.kcal,10*Math.round(expected[sex][i]/10));
      assert.ok(Math.abs(4*t.c+4*t.p+9*t.f-t.kcal)<9);
      assert.ok(t.c>0&&t.f>0&&t.p>0);
      assert.equal(t.goal,N.goals[goal][0]);
      assert.ok(Math.abs(t.f*9/t.kcal-N.goals[goal][2]/100)<.01);
      for(const kind of Object.keys(N.kinds)){
        assert.equal(N.share(t,kind).p,Math.round(t.p*N.ratio[kind]));
      }
    }
  }
  assert.equal(N.estimate(profile,60).p,90);
  assert.equal(N.estimate({...profile,age:18},60),null);
  assert.equal(N.estimate({...profile,activity:''},60),null);
  assert.equal(N.estimate(profile,undefined),null);
  assert.equal(N.estimate(profile,NaN),null);
  assert.ok(N.estimate({...profile,goal:'steady',activity:'very'},40).limited);
  close(Object.values(N.ratio).reduce((a,b)=>a+b),1);
});

test('Fitdays fills editable demographics, fixed weights override automatic morning selection and future measurements do not leak',()=>{
  const d=create();
  d.settings.goal='力量与体态';
  d.reference={height:161,weight:72,source:'reference'};
  assert.equal(N.mass(d,date),null);
  const report={source:'Fitdays',age:31,sex:'女',height:164};
  d.days[on(-5)]={measure:{weight:61.25,period:'other',report}};
  assert.equal(N.mass(d,date).kg,61.25);
  const u=N.defaults(d,date);
  assert.deepEqual(u,{...profile,activity:''});
  assert.equal(N.target(d,date),null);
  assert.equal(N.target(d,date,u),null);
  d.days[on(-2)]={measure:{weight:60.5,period:'morning'}};
  d.days[date]={measure:{weight:64.5,period:'other'}};
  d.days[on(1)]={measure:{weight:59.5,period:'morning'}};
  N.ensure(d).profile=profile;
  assert.equal(N.target(d,date).kg,60.5);
  assert.equal(N.target(d,on(1)).kg,59.5);
  assert.equal(N.target(d,date,{...profile,fixed:62}).kg,62);
  assert.equal(N.target(d,date).kg,60.5);
  const p=plate('shrimpEgg');add(d,date,'lunch',p);
  const was=N.dayTotals(d,date).total;
  d.days[date].measure={weight:62,period:'morning'};
  assert.equal(N.target(d,date).kg,62);
  assert.deepEqual(N.dayTotals(d,date).total,was);
  assert.deepEqual(S.decode(JSON.stringify(d)),d);
});

test('half, one and one-and-a-half fists, exact weights and small steps retain the chosen precision',()=>{
  const rice=food('rice',100);
  close(N.macros(rice).c,25.9);close(N.macros(rice).p,2.6);close(N.macros(rice).f,.3);
  close(N.macros(N.scale(rice,1.5)).c,38.85);
  close(N.macros(N.scale(rice,.5)).c,12.95);
  assert.equal(N.serving({code:'rice',grams:150},pref).value,'1 拳半');
  const custom={...pref,rice:125};
  assert.equal(N.serving({code:'rice',grams:62.5},custom).value,'半拳');
  assert.equal(N.portion('rice',custom),125);
  assert.equal(N.step('rice',custom),62.5);
  assert.equal(N.portion('chicken',pref),80);
  const original=food('rice',62.5);
  assert.deepEqual(N.scale(original,1),original);
  N.setPart(original,'rice',93.5);
  N.setPart(original,'oil',5);N.setPart(original,'oil',7.5);
  close(N.macros(original).f,7.5+.935*.3);
  N.setPart(original,'rice',0);
  assert.equal(original.parts.length,1);
  assert.throws(()=>N.setPart(original,'x',1));assert.throws(()=>N.setPart(original,'oil',-1));
  assert.equal(N.macros(rice).c,25.9);
});

test('mixed plates account for each component once, with independent cooking oil and sauces',()=>{
  const salad=plate('caesarBowl'),burger=plate('cheeseburger'),stir=plate('pepperPork');
  const half=N.season(salad,N.seasonings,.5);
  close(N.macros(salad).f-N.macros(half).f,15*.5785);
  assert.equal(salad.parts.find(p=>p.code==='caesar').grams,30);
  const dry=N.season(burger,N.seasonings,0);
  assert.ok(N.macros(dry).f>15);
  assert.ok(dry.parts.some(p=>p.code==='patty'));
  assert.ok(dry.parts.some(p=>p.code==='cheese'));
  assert.ok(dry.parts.some(p=>p.code==='bun'));
  assert.ok(!dry.parts.some(p=>p.code==='mayo'||p.code==='ketchup'));
  const light=N.season(stir,['oil'],.5);
  close(N.macros(stir).f-N.macros(light).f,7.5);
  close(N.macros(stir).kcal-N.macros(light).kcal,67.5);
  close(N.macros(N.season(stir,['oil'],0)).p,N.macros(stir).p);
  const greasy=N.season(stir,['oil'],1.5);
  close(N.macros(greasy).f-N.macros(stir).f,7.5);
  const fried=plate('crispy');
  close(N.macros(fried).f,N.macros(N.season(fried,['oil'],0)).f);
  // Round each ingredient to 0.1 g, including fractional oil and starch.
  const small=N.scale(stir,.75);
  assert.equal(small.parts.find(p=>p.code==='oil').grams,11.3);
  assert.equal(small.parts.find(p=>p.code==='starch').grams,3.8);
  assert.ok(Math.abs(N.macros(small).kcal-.75*N.macros(stir).kcal)<1);
  const oil=N.spread(food('oil',10));close(oil.low.kcal,45);close(oil.high.kcal,135);
  const base=N.spread(food('egg',50));
  close(base.low.kcal,base.mid.kcal*.85);close(base.high.kcal,base.mid.kcal*1.15);
  assert.deepEqual(N.groupNames(salad).sort(),['肉蛋豆','蔬菜','主食','奶类'].sort());
});

test('selection prioritizes current preferences, avoids known ingredients, respects heat and recent meals',()=>{
  const d=create(),t=step(d,'lunch');
  t.hint='想吃米粉';
  assert.deepEqual(N.preferences(d,t).like,['noodle']);
  N.ensure(d).prefs={...pref,like:['salad'],avoid:['fish','shrimp','egg','nuts'],heat:'none'};
  const pool=N.options(d,t);
  assert.ok(pool.length>0);
  for(const r of pool){
    assert.ok(r.tags.includes('salad'));assert.equal(r.spicy,false);
    assert.ok(N.compatible(plate(r.id),d.settings.nutrition.prefs));
  }
  assert.equal(N.compatible(plate('caesarBowl'),d.settings.nutrition.prefs),false);
  assert.equal(N.suggest(d,date,t,'chuan'),null);
  d.settings.nutrition.prefs={...pref,avoid:Object.keys(K.exclusions)};
  assert.equal(N.suggest(d,date,t),null);
  d.settings.nutrition.prefs={...pref,like:['burger']};
  const choices=N.options(d,t);
  const allSeen=[];
  for(let i=0;i<choices.length;i++){
    const pick=N.suggest(d,date,t,'',allSeen,()=>.27);
    assert.ok(pick.recipe.tags.includes('burger'));
    assert.ok(!allSeen.includes(pick.recipe.id));allSeen.push(pick.recipe.id);
  }
  const refreshed=N.suggest(d,date,t,'',allSeen,()=>.95);
  assert.equal(refreshed.fresh,true);
  assert.notEqual(refreshed.recipe.id,allSeen.at(-1));
  const pending=plate(allSeen[0]);
  for(const status of ['open','done']){
    add(d,date,'lunch',pending,status);
    for(const draw of [0,.2,.7,.999])assert.notEqual(N.suggest(d,date,step(d,'supper'),'',[],()=>draw).recipe.id,pending.dish);
  }
  assert.equal(N.suggest(d,date,step(d,'breakfast')).recipe.slot,'breakfast');
  assert.equal(N.suggest(d,date,step(d,'snack')).recipe.slot,'snack');
});

test('personalized portions scale within limits and calibrated fist sizes never reinterpret saved grams',()=>{
  const d=create(),t=step(d,'supper'),r=K.lookup.pepperPork;
  const initial=JSON.stringify(r);
  const first=N.cook(r,N.estimate(profile,47),'dinner',pref);
  const second=N.cook(r,N.estimate({...profile,sex:'m',activity:'active'},88),'lunch',pref);
  assert.ok(N.macros(first).p<N.macros(second).p);
  assert.ok(N.macros(first).kcal<N.macros(second).kcal);
  assert.equal(initial,JSON.stringify(r));
  add(d,date,t.id,first);
  const prior=N.dayTotals(d,date).total;
  N.ensure(d).prefs={...pref,rice:200};
  assert.deepEqual(N.dayTotals(d,date).total,prior);
  assert.equal(N.mealType(t),'dinner');assert.equal(N.mealType(step(d,'lunch')),'lunch');
  assert.equal(N.mealType(step(d,'snack')),'snack');assert.equal(N.mealType(step(d,'breakfast')),'breakfast');
});
test('history and reuse keep custom grams, remove duplicate portions and respect preferences',()=>{
  const d=create(),p=plate('pepperPork');
  N.setPart(p,'rice',125);
  N.setPart(p,'egg',50);
  add(d,on(-7),'lunch',p);
  add(d,on(-3),'lunch',p);add(d,on(-2),'lunch',p);
  add(d,on(-1),'lunch',plate('shrimpPasta'),'open');
  add(d,on(-1),'snack',plate('fruitNuts'));
  add(d,date,'supper',plate('chickenRice'));
  add(d,date,'extra1',plate('veganSalad'));
  const t=step(d,'supper'),rows=N.recent(d,date,t);
  assert.equal(rows.length,2);
  assert.equal(rows[0].plate.dish,'veganSalad');
  assert.equal(rows[1].date,on(-2));assert.equal(rows[1].plate.parts[0].grams,125);
  assert.equal(N.history(d,date,7).length,4);assert.equal(N.history(d,date,30).length,5);
  assert.equal(N.dayTotals(d,date).logs.length,2);
  N.ensure(d).prefs={...pref,avoid:['pork']};
  assert.equal(N.recent(d,date,t).length,1);
  assert.ok(N.marker(p)===N.marker({...p,parts:p.parts.slice().reverse()}));
});
test('day plan import preserves local favorites, goals and portions, including cross-feature backup',()=>{
  const d=create(),plan=create();
  plan.format='dayweave-plan';
  plan.settings.nutrition={prefs:{...pref,like:['home']}};
  add(plan,date,'lunch',plate('shrimpEgg'));
  d.settings.nutrition={profile:{...profile,fixed:65},prefs:{...pref,like:['noodle'],heat:'none'},stars:[plate('morningOats')]};
  add(d,date,'lunch',plate('sobaTofu'));
  d.days[date].bowel=[{id:'b_sample',time:'06:15',shape:'3'}];
  const backup=S.decode(JSON.stringify(d));
  assert.deepEqual(backup,d);
  const merged=S.prepareImport(d,plan);
  assert.deepEqual(merged.settings.nutrition,d.settings.nutrition);
  assert.deepEqual(merged.days[date],d.days[date]);
  assert.equal(N.name(N.favorites(merged)[0]),K.lookup.morningOats.name);
  N.setPart(N.favorites(merged)[0],'milk',0);
  assert.equal(N.favorites(d)[0].parts.length,3);
  assert.deepEqual(S.prepareImport(merged,backup),d);
  assert.equal(N.cfg(S.prepareImport(d,create())).profile,undefined);
});
test('invalid nutrition data cannot inject foods or count non-meal entries as nutrition',()=>{
  const entry=food('rice',120);
  for(const bad of [null,1,{},[],{...entry,dish:'unknown'},{...entry,dish:'toString'},{...entry,version:2},
    {...entry,parts:[]},{...entry,parts:[...entry.parts,...entry.parts]},{...entry,kcal:123},
    food('bad',10),food('toString',50),food('rice',0),food('rice',-1),food('rice',3001),food('rice',.001),
    food('rice','10'),{...entry,parts:[null]},{...entry,parts:[{code:'rice',grams:5,p:10}]}]){
    const d=create();add(d,date,'lunch',entry);d.days[date].entries.lunch.plate=bad;
    assert.throws(()=>S.decode(JSON.stringify(d)));
  }
  const nonMeal=create();add(nonMeal,date,'walk',entry);assert.throws(()=>S.validate(nonMeal));
  for(const bad of [null,[],1,{profile:null},{profile:{...profile,activity:'missing'}},{profile:{...profile,age:18}},
    {profile:{...profile,sex:'<svg>'}},{profile:{...profile,fixed:'60'}},{profile:{...profile,height:400}},
    {profile:{...profile,surplus:50}},{prefs:{...pref,like:['x']}},{prefs:{...pref,avoid:['fish','fish']}},
    {prefs:{...pref,heat:'spicy'}},{prefs:{...pref,rice:500}},{stars:{}},{stars:[entry,entry]},
    {stars:[food('new',150)]},{secret:'no'}]){
    const d=create();d.settings.nutrition=bad;
    assert.throws(()=>S.decode(JSON.stringify(d)),JSON.stringify(bad));
  }
});

test('optional additions respect meal and daily totals, portion calibration and exclusions',()=>{
  const goal=N.estimate(profile,60),aim=N.share(goal,'lunch');
  const small=food('rice',100),zero=N.combine([]);
  const suggestions=(prefs=pref,logged=zero)=>N.smallChanges(small,prefs,aim,goal,logged);
  const [egg,rice]=suggestions();
  assert.equal(egg.code,'egg');assert.equal(egg.grams,50);assert.equal(egg.key,'p');
  assert.equal(rice.code,'rice');assert.equal(rice.grams,150);assert.equal(rice.key,'c');
  close(rice.value,25.9/2);close(egg.value,N.foodValue(egg.delta).p);
  assert.equal(suggestions({...pref,rice:125})[1].grams,162.5);
  assert.equal(suggestions({...pref,avoid:['egg']})[0].code,'edamame');
  assert.equal(suggestions({...pref,avoid:['egg','soy']})[0].code,'chickpea');
  assert.deepEqual(suggestions(pref,goal),[]);
  assert.deepEqual(suggestions(pref,{...zero,kcal:goal.kcal-N.macros(small).kcal-1}),[]);
  assert.deepEqual(suggestions(pref,{...zero,p:goal.p,c:goal.c}),[]);
  assert.deepEqual(N.smallChanges(small,pref,null,null,zero),[]);
  assert.deepEqual(N.smallChanges(plate('pepperPork'),{...pref,avoid:['pork']},aim,goal,zero),[]);
  assert.deepEqual(N.smallChanges(food('rice',800),pref,aim,goal,zero),[]);
  assert.deepEqual(small,food('rice',100));
  for(const recipe of K.recipes){
    const served=N.scale(plate(recipe.id),.4);
    for(const suggestion of N.smallChanges(served,pref,aim,goal,zero)){
      const adjusted=N.setPart(C.clone(served),suggestion.code,suggestion.grams);
      N.validatePlate(adjusted);
      close(N.macros(adjusted)[suggestion.key]-N.macros(served)[suggestion.key],suggestion.value);
    }
  }
});
