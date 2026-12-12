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
