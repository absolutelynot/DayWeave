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
