'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const dir=path.join(__dirname,'..','app/src/main/assets');
const resource=name=>fs.readFileSync(path.join(dir,name),'utf8');

// Execute classic scripts in actual HTML order so an unresolved binding fails CI.
function launch(){
  const html=resource('index.html'),nodes={};
  let saved=null;
  const doc={
    querySelector(selector){
      if(!nodes[selector])nodes[selector]={innerHTML:'',addEventListener(){},scrollTop:0};
      return nodes[selector];
    },
    addEventListener(){}
  };
  const runtime=vm.createContext({
    document:doc,setInterval(){},addEventListener(){},
    localStorage:{getItem:()=>saved,setItem:(_,value)=>{saved=value;}}
  });
  vm.runInContext('globalThis.window=globalThis',runtime);
  for(const [,file] of html.matchAll(/<link rel="stylesheet" href="(.*?)"/g))assert.ok(resource(file));
  for(const [,file] of html.matchAll(/<script src="(.*?)"/g))
    vm.runInContext(resource(file),runtime,{filename:file});
  return code=>vm.runInContext(code,runtime);
}
test('boots offline and every page action has a loaded handler',()=>{
  const app=launch();
  assert.match(app('surface.innerHTML'),/今日|今天/);
  assert.equal(app('damaged'),false);
  const actions=app('Object.keys(actions)');
  for(const toggle of [true,false]){
    app('db.settings.dumbbell='+toggle);
    for(const page of ['home','plan','records','me']){
      const html=app('actions.tab("'+page+'");surface.innerHTML+nav.innerHTML');
      for(const [,act] of html.matchAll(/data-a="([a-zA-Z]+)"/g))
        assert.ok(actions.includes(act),'missing handler '+act+' in '+page);
      assert.doesNotMatch(html,/NaN|undefined|null/);
    }
  }
});
test('each library entry has two labelled drawings and valid primary regions',()=>{
  const app=launch();
  for(const id of app('[...Moves.ids,"walk"]')){
    const pose=app('poseArt("'+id+'",true)');
    assert.equal((pose.match(/<figcaption>/g)||[]).length,2,id);
    assert.doesNotMatch(pose,/undefined|NaN/);
    const regions=app('Moves.get("'+id+'").regions');
    for(const name of regions)assert.ok(app('muscleMap(["'+name+'"])').includes('#DF653D'),id+' region '+name);
    assert.ok(app('Moves.get("'+id+'").cue.length')>12);
    assert.ok(app('Moves.get("'+id+'").error.length')>10);
  }
});

test('diary renderer labels categories, keeps missing dates unknown and places urgent warnings first',()=>{
  const app=launch(),handlers=app('Object.keys(actions)');
  const render=code=>{
    const html=app(code);
    for(const [,act] of html.matchAll(/data-a="([a-zA-Z]+)"/g))assert.ok(handlers.includes(act),act);
    assert.doesNotMatch(html,/NaN|undefined|null/);
    return html;
  };
  const initial=render('actions.tab("records");surface.innerHTML');
  assert.match(initial,/排便日记/);
  assert.doesNotMatch(initial,/舒适度均值/);
  for(const key of app('Object.keys(B.choices)')){
    const html=render('bowelGroup("'+key+'",{})');
    assert.ok(html.includes('type="radio"'));
    assert.doesNotMatch(html,/checked|type="checkbox"/);
    if(key==='shape')assert.equal((html.match(/class="b-sketch"/g)||[]).length,7);
    if(key==='color')assert.equal((html.match(/class="b-dot"/g)||[]).length,9);
  }
  assert.match(render('bowelDuration(0)'),/value="0" checked/);
  assert.match(render('bowelDuration(21)'),/value="21" selected/);
  app('B.save(db,dateNow,{time:"00:00",id:"b_fake",shape:"4",pain:"none",effort:"easy",feeling:"clear",color:"tar"})');
  const detail=render('bowelScore(B.reviewDay(db,dateNow).items[0])');
  assert.match(detail,/立即急诊/);assert.doesNotMatch(detail,/b-result|b-total/);
  assert.match(render('recordsView()'),/需留意/);
  assert.match(render('homeView()'),/排便记录/);
  assert.match(render('historicRow(dateNow)'),/排便 1 次/);
  app('const diaryFixture=B.period(db,dateNow,7)');
  for(const key of ['count','score','minutes','hard','loose']){
    const plot=render('bowelPlot(diaryFixture,"'+key+'")');
    assert.equal((plot.match(/data-a="bowelDay"/g)||[]).length,7);
    assert.match(plot,/需留意/);
  }
  for(const key of app('[...Object.keys(B.choices),"time"]'))render('bowelDistribution(diaryFixture,"'+key+'")');
  assert.match(render('bowelHistoryRows(diaryFixture)'),/需留意/);
  assert.match(render('bowelSummary(diaryFixture,B.period(db,C.shift(dateNow,-7),7))'),/不计入舒适度/);
});

test('the home meal matches its detail, portion changes use buttons and previews do not count as eating',()=>{
  const app=launch(),handlers=app('Object.keys(actions)');
  const render=code=>{
    const html=app(code);
    assert.doesNotMatch(html,/NaN|undefined|null|<textarea|<input/);
    for(const [,act] of html.matchAll(/data-a="([a-zA-Z]+)"/g))assert.ok(handlers.includes(act),act);
    return html;
  };
  app('const lunch=C.tasks(db,dateNow).find(t=>t.id==="lunch"),draft=foodScene(lunch)');
  app('N.ensure(db).profile={sex:"m",age:36,height:175,activity:"light",goal:"shape",fixed:68}');
  const title=app('draft.offer=homeOffer(lunch,dateNow);draft.offer.recipe.name');
  assert.ok(app('mealIdea(lunch,dateNow)').includes(title));
  assert.ok(render('foodOffer(draft)').includes(title));
  assert.ok(render('homeView()').includes(title));
  app('draft.seen.push(draft.offer.recipe.id);foodRoll(draft)');
  assert.notEqual(title,app('draft.offer.recipe.name'));
  assert.match(render('foodNav(draft)'),/挑套餐.*选食材.*常吃/s);
  app('foodLoad(draft,N.plateOf(K.lookup.pepperPork),"套餐");draft.size=.75;draft.sauce=.5;draft.oil=.5;draft.changes.rice=125');
  assert.equal(app('foodDraft(draft).parts.find(p=>p.code==="rice").grams'),125);
  assert.equal(app('foodDraft(draft).parts.find(p=>p.code==="oil").grams'),5.7);
  const html=render('foodOptionsBlock(draft,foodDraft(draft))');
  assert.match(html,/烹调油/);assert.match(html,/酱汁/);assert.match(html,/这份 \/ 本餐参考/);
  app('draft.changes.pork=0');assert.equal(app('foodDraft(draft).dish'),'');
  app('foodOriginal(draft)');assert.equal(app('foodDraft(draft).dish'),'pepperPork');
  app('foodLoad(draft,{version:1,dish:"",parts:[{code:"rice",grams:100}]},"已选份量")');
  const quick=render('foodOptionsBlock(draft,foodDraft(draft))');
  assert.match(quick,/原量/);assert.match(quick,/半拳/);assert.match(quick,/foodBoost/);
  assert.equal(app('N.dayTotals(db,dateNow).logs.length'),0);
  app('N.ensure(db).prefs={like:[],avoid:[],heat:"none",rice:100};draft.filter="chuan";foodRoll(draft)');
  assert.match(render('foodOffer(draft)'),/没有匹配/);
  assert.match(render('foodStrip(dateNow)'),/蛋白质/);
});

test('copyable merchant phrases are short and never include diary notes or arbitrary input',()=>{
  const app=launch();
  assert.equal(app('Object.keys(foodSearchTerms).length'),30);
  for(const id of app('K.recipes.filter(r=>r.slot==="main").map(r=>r.id)')){
    const value=app('foodSearchTerms["'+id+'"]');
    assert.ok(value&&value.length>=3&&value.length<16,id);
    const markup=app('foodOrderNote(K.lookup["'+id+'"],"<img>")');
    assert.match(markup,/foodCopySearch/);
    assert.match(markup,/foodOrder/);
    assert.doesNotMatch(markup,/<img>/);
  }
  assert.doesNotMatch(app('foodOrderNote(K.lookup.morningSoy,"")'),/foodCopySearch/);
  assert.equal(app('orderText("不备注",[])'),'');
  assert.equal(app('orderText("微辣",["少油","不要葱","少油"])'),'麻烦微辣、少油、不要葱，谢谢！');
  assert.equal(app('orderText("私人备注",["少盐","未授权文本"])'),'麻烦少盐，谢谢！');
  assert.ok(app('orderText("不辣",foodRequests).length')<=100);
  assert.equal(app('fnum(25.9/2,1)'),'13');
  assert.equal(app('fnum(.45,1)'),'0.5');
});
