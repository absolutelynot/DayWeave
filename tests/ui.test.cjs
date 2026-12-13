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

test('bowel option sheets never share the compact history dropdown layout',()=>{
  const app=launch();
  const history=app('bowelDistribution(B.period(db,dateNow,7),"shape")');
  const dropdown=history.match(/<select class="([^"]+)"/)[1];
  const choices=app(`
    sheets.push({form:{elements:{date:{value:dateNow},time:{value:"08:00"}}},
      bowel:{edits:B.usual},source:dateNow});
    openSheet=(title,html,save,style)=>{
      const form={};
      sheets.push({title,html,style,form});
      return form;
    };
    B.fields.map(key=>{
      bowelPick(key);
      return {key,...sheets.pop()};
    });
  `);
  assert.equal(choices.length,10);
  for(const {key,html,style} of choices){
    assert.ok(html.includes('data-part="'+key+'"'));
    assert.ok(!style.split(/\s+/).includes(dropdown),key+' inherits the fixed dropdown height');
  }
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
  assert.equal(app('Object.keys(foodSearchTerms).length'),70);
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

test('number pickers preserve manual input, decimal precision, signs, limits and minute formatting',()=>{
  const app=launch();
  const markup=app('numeric("sets",["组数","组",1,12],3,"1")');
  assert.match(markup,/type="number"/);assert.match(markup,/data-a="pickQuantity"/);
  assert.match(markup,/min="1" max="12" step="1"/);
  const tape=app('tapeBlock(C.tapeKeys,{waist:75.15})');
  assert.equal((tape.match(/data-a="pickQuantity"/g)||[]).length,10);
  assert.match(tape,/value="75.15"/);
  assert.match(app('paceField("配速","8:03")'),/type="text".*value="8:03"/);
  assert.equal(app('quantityValue("0:00",true)'),null);
  assert.equal(app('quantityValue("15:60",true)'),null);
  for(const val of [1,60,605,1212,3599]){
    assert.equal(app('quantityValue(quantityString('+val+',true),true)'),val);
  }
  assert.equal(app('quantityValue("9：03",true)'),543);
  assert.equal(app('quantityValue("",false)'),null);
  assert.equal(app('quantityValue("0",false)'),0);
  assert.equal(app('quantityValue("-1.25",false)'),-1.25);
  app('const decimals={min:-300,max:300,unit:"kg",negative:true,value:-1.25}');
  const controls=app('quantityControls(decimals)');
  assert.match(controls,/value="-1" selected/);assert.match(controls,/value="25" selected/);
  assert.equal(app('quantityDelta(decimals,0.1,0.05)'),.15);
  assert.equal(app('quantityDelta(decimals,-300,-0.1)'),null);
  assert.equal(app('quantityDelta(decimals,null,0.1)'),null);
  assert.equal(app('quantityDelta(decimals,300,0.1)'),null);
  assert.equal(app('quantityValid({min:0,max:10,whole:true},2.5)'),false);
  assert.equal(app('quantityValid({min:0,max:10,whole:true},0)'),true);
  assert.equal(app('quantityValid(decimals,NaN)'),false);
});
test('picker ranges include all supported measurement and exercise bounds with short option lists',()=>{
  const app=launch();
  for(const [name,[title,unit,min,max]] of Object.entries(app('({...C.metrics,...C.reportDetails,...C.testFields})'))){
    for(const value of [min,max]){
      const model={title,unit,min,max,negative:value<0,time:unit==='秒',value,whole:['次','次/分','分钟','秒'].includes(unit)};
      const html=app('quantityControls('+JSON.stringify(model)+')');
      assert.doesNotMatch(html,/undefined|NaN|null/,name);
      const selected=Array.from(html.matchAll(/value="(-?\d+)" selected/g),m=>Number(m[1]));
      const n=model.time?Math.floor(value/60):Math.floor(Math.abs(value));
      assert.ok(selected.includes(n),name+' '+value);
      if(model.time)assert.equal(selected[1],value%60);
      if(!model.whole)assert.equal(selected.at(-1),Math.round((Math.abs(value)-n)*100));
      assert.ok((html.match(/<option/g)||[]).length<=320,name);
    }
  }
});
test('past values are explicit references that never pull from the same day, a future date or a skipped walk',()=>{
  const app=launch();
  app('db.days={"2024-06-01":{measure:{weight:62.25,waist:75.5},test:{pull:0,walkMinutes:8,pace:"9:01"}},"2024-06-02":{measure:{weight:63},entries:{w:{kind:"walk",status:"skip",time:"10:00",minutes:22}}},"2024-06-03":{measure:{weight:64,waist:74}}}');
  const find=(kind,key)=>app('previousQuantity(db,{kind:"'+kind+'",date:"2024-06-03"},"'+key+'")');
  assert.equal(find('measure','weight').value,63);
  assert.equal(find('measure','waist').value,75.5);
  assert.equal(find('test','pull').value,0);
  assert.equal(find('walk','minutes').value,8);
  assert.equal(find('walk','pace').value,'9:01');
  assert.equal(find('aerobic','minutes'),null);
  assert.equal(find('measure','belly'),null);
  app('db.days["2024-06-02"].entries.w.status="done"');
  assert.equal(find('walk','minutes').value,22);
  assert.equal(app('previousQuantity(db,null,"weight")'),null);
  assert.equal(app('previousQuantity(db,{kind:"measure",date:"2024-06-01"},"weight")'),null);
});

test('presets follow live units, bounds and the usable equipment for each movement',()=>{
  const app=launch();
  const choices=props=>Array.from(app('quantityChoices('+JSON.stringify({
    min:1,max:3600,title:'完成量',unit:'次',...props
  })+')'));
  assert.ok(choices({unit:'次/侧'}).includes(12));
  assert.ok(!choices({unit:'次/侧'}).includes(0));
  assert.ok(choices({unit:'次',min:0}).includes(0));
  assert.deepEqual(choices({unit:'组',max:3}),[1,2,3]);
  assert.ok(choices({unit:'秒/侧'}).includes(45));
  assert.deepEqual(choices({unit:'秒',name:'prep',min:0,max:15}),[0,3,5,10,15]);
  assert.deepEqual(choices({unit:'秒',title:'组间休息',min:0,max:65}),[0,15,30,45,60]);
  assert.deepEqual(choices({unit:'次/分'}),[]);
  assert.deepEqual(choices({name:'weight',unit:'kg'}),[]);
  const bells={unit:'kg',move:'floor',min:0,max:300};
  assert.deepEqual(choices(bells),[]);
  app('db.settings.strength={weights:[1.25,2.5,3.75,5,6.25,7.5],total:10}');
  assert.deepEqual(choices(bells),[1.25,2.5,3.75,5]);
  assert.deepEqual(choices({...bells,move:'row'}),[1.25,2.5,3.75,5,6.25,7.5]);
  assert.deepEqual(choices({...bells,move:'push'}),[]);
  assert.deepEqual(Array.from(app('parseWeights("3.75，2.5，2.5，1.25")')),[1.25,2.5,3.75]);
  assert.throws(()=>app('parseWeights("0.005")'));
});
test('one-tap template names reflect muscle groups and avoid existing titles, including copies',()=>{
  const app=launch();
  app('const draft={id:"example",ids:["push","floor"]}');
  const names=Array.from(app('proposedNames(draft)'));
  assert.equal(names[0],'胸-模板'+1);
  assert.equal(new Set(names).size,names.length);
  app('db.settings.program={templates:proposedNames(draft).map((name,i)=>({name,id:"p_"+i}))}');
  const fresh=Array.from(app('proposedNames(draft)'));
  assert.ok(fresh.every(n=>!names.includes(n)));
  assert.equal(app('proposedNames({...draft,id:"p_0"})[0]'),names[0]);
  for(const id of app('Moves.ids')){
    const list=app('proposedNames({id:"new",ids:["'+id+'"]})');
    assert.ok(list.every(s=>s.length>=1&&s.length<=28&&!s.includes('undefined')));
  }
  assert.match(app('proposedNames({id:"n",ids:["row","squat","push"]})[0]'),/综合/);
});
test('selecting a quantity only updates its active parent, leaving the record and other fields alone',()=>{
  const app=launch();
  app('const events=[], form={}, field={form,isConnected:true,value:"3",dispatchEvent:e=>events.push(e.type)};globalThis.Event=class {constructor(type){this.type=type}};sheets.push({form,el:{hidden:true}},{el:{remove(){}}});const model={field,whole:true,min:1,max:12}');
  assert.throws(()=>app('useQuantity(model,13)'));
  assert.equal(app('field.value'),'3');
  app('useQuantity(model,4)');
  assert.equal(app('field.value'),'4');
  assert.equal(app('sheets.length'),1);
  assert.deepEqual(Array.from(app('events')),['input','change']);
  assert.equal(app('C.recordDays(db).length'),0);
  assert.throws(()=>app('useQuantity(model,5)'));
  app('sheets.push({el:{remove(){}}});useQuantity(model,null)');
  assert.equal(app('field.value'),'');
  assert.equal(app('C.recordDays(db).length'),0);
});
test('growth routes, large medal catalogue and material stages render offline with bounded grids',()=>{
  const app=launch();
  app('const view=GrowthView, p=G.profile(db,dateNow), s={p,stop:1,page:0,group:"",part:"",status:"all",query:""}');
  const handlers=app('Object.keys(actions)');
  const render=code=>{
    const html=app(code);
    assert.doesNotMatch(html,/NaN|undefined|null/);
    for(const [,key] of html.matchAll(/data-a="(.*?)"/g))assert.ok(handlers.includes(key),'missing '+key);
    return html;
  };
  assert.match(render('view.home(p)'),/第一批徽章/);
  assert.match(render('view.points(p)'),/每周/);
  const map=render('view.mapMarkup({p})');
  assert.equal((map.match(/data-a="levelDetail"/g)||[]).length,30);
  assert.match(map,/运动健将/);
  assert.match(render('view.path({...s,stop:30})'),/Lv.30/);
  assert.match(render('GrowthAbility.overview(p)'),/能力关卡/);
  assert.match(render('GrowthAbility.comparison({sex:"f",band:25,reps:14})'),/跪卧撑/);
  const shelf=render('view.shelf(s)');
  assert.equal((shelf.match(/class="medal-tile/g)||[]).length,12);
  assert.ok(shelf.indexOf('初次出发')<shelf.indexOf('全组达标'));
  assert.match(shelf,/稳扎稳打/);assert.match(shelf,/medalJump/);
  assert.match(render('view.shelf({...s,query:"<img>"})'),/&lt;img&gt;/);
  assert.match(render('view.detail(p,p.medals.find(m=>m.id==="triple.10"))'),/引体三乘十/);
  assert.match(render('view.detail(p,p.medals.find(m=>m.id==="gym.12"))'),/下一枚 · 力量足迹 · 20/);
  assert.equal(app('Moves.ids.filter(id=>window.poseMark(id).includes("pose-symbol")).length'),28);
  for(let i=0;i<6;i++)assert.match(render('GrowthArt.scene(G.regions['+i+'])'),/trail-scene/);
});
test('the training toast distinguishes a new medal without XP from an unchanged save and an upgrade',()=>{
  const app=launch();
  app('const originDate="2024-06-03", endDate=C.shift(originDate,6);dateNow=endDate;const train=(d,n)=>C.writeEntry(d,C.shift(originDate,n),"gym",{kind:"gym",title:"训练",hint:"",time:"16:00",status:"done",workout:[{id:"push",goal:5,unit:"次",sets:[{done:true,reps:5}]}]});const a=C.create(originDate),b=C.clone(a);train(b,0);const c=C.clone(b);train(c,1);const d=C.clone(c);train(d,3);const e=C.clone(d);train(e,6)');
  assert.match(app('rewardSummary(a,b,"完成").text'),/点亮 2 枚/);
  assert.equal(app('rewardSummary(b,c,"完成").text.includes("升级到 Lv.2")'),true);
  assert.equal(app('rewardSummary(d,e,"完成").tab'),'shelf');
  assert.deepEqual(Array.from(app('rewardSummary(d,e,"完成").ids')),['move-push.4']);
  assert.equal(app('GrowthView.shelf({p:G.profile(e,dateNow),fresh:["move-push.4"]}).includes("初次出发")'),false);
  assert.doesNotMatch(app('rewardSummary(d,e,"完成").text'),/XP/);
  assert.equal(app('rewardSummary(e,C.clone(e),"完成").text'),'完成');
});

// Supply only the form controls needed by the two sheets. Use the actual submit callbacks,
// OCR parser, storage validation, task calculation and diary writes.
function measurementApp(){
  const app=launch();
  app(String.raw`
    const today=dateNow,yesterday=C.shift(today,-1);
    db=C.create(yesterday);
    db.routines.find(r=>r.type==='weigh').days='1234567';
    db.routines.push({id:'tape',type:'tape',title:'围度',time:'07:35',hint:'',days:'1234567',from:yesterday,alert:false});
    const value=(v='')=>({value:v,validity:{},addEventListener(name,fn){this[name]=fn;}});
    openSheet=(title,html,save)=>{
      const elements={},nodes={};
      for(const [attrs,key] of html.matchAll(/<(?:input|textarea)\b[^>]*\bname="(\w+)"[^>]*>/g)){
        if(attrs.includes('type="radio"')&&!attrs.includes('checked'))continue;
        elements[key]=value(attrs.match(/\bvalue="([^"]*)"/)?.[1]||'');
      }
      const form={elements,addEventListener(){},reportValidity:()=>true,querySelector:s=>{
        if(s==='.bottom-actions')return null;
        return nodes[s]??={};
      }};
      sheets.push({form,submit:()=>save(form),title,el:{remove(){}}});
      return form;
    };
    closeSheet=()=>sheets.pop();
    toast=()=>{};
    const fields=()=>currentSheet().form.elements;
    const fill=(key,v)=>{const field=fields()[key];field.value=String(v);field.input?.();field.change?.();};
    const saveTop=()=>currentSheet().submit();
    const shown=()=>currentSheet().form.querySelector('#merge-note').innerHTML;
    const saved=(d=today)=>C.dayData(S.decode(localStorage.getItem(STASH)),d).measure;
    const scan=(d=today)=>reportSheet({id:'',ocr:{width:800,height:1300,
      lines:[[10,20,150,40,'测试时间 '+d+' 07:10'],[10,60,150,85,'体重 65.4kg'],[10,120,150,140,'体脂率 22%']]}});
    const status=id=>currentTask(id).status;
  `);
  return app;
}
test('same-day report commits the live tape and note exactly once with both check-ins',()=>{
  const app=measurementApp();
  app('openTask(currentTask("tape"));C.tapeKeys.forEach((k,i)=>fill(k,60.25+i));fill("note","<a>");scan()');
  assert.match(app('shown()'),/10 项围度和备注/);
  assert.match(app('shown()'),/&lt;a&gt;/);
  assert.equal(app('C.recordDays(db).length'),0);
  app('saveTop()');
  assert.equal(app('sheets.length'),0);
  assert.ok(app('C.tapeKeys.every((k,i)=>saved()[k]===60.25+i)'));
  assert.equal(app('saved().weight'),65.4);
  assert.equal(app('saved().fat'),22);
  assert.equal(app('saved().note'),'<a>');
  assert.equal(app('saved().report.source'),'Fitdays');
  assert.ok(app('status("weight")==="done"&&status("tape")==="done"'));
  app('openTask(currentTask("tape"));fill("waist",71.5);fill("hips","");fill("note","更新");actions.reportEdit(today);fill("fat",21);saveTop()');
  assert.ok(app('saved().waist===71.5&&saved().hips==null&&saved().note==="更新"&&saved().fat===21'));
});
test('changing the report date keeps both days separate and returns to the pending form',()=>{
  const app=measurementApp();
  app('saveMeasure(db,yesterday,{period:"other",waist:84,note:"旧"});measureSheet(today);fill("belly",79);fill("muscle",43);fill("note","新");scan()');
  assert.equal(app('Number(fields().muscle.value)'),43);
  app('fill("date",yesterday)');
  assert.match(app('shown()'),/返回原表/);
  assert.equal(app('fields().muscle.value'),'');
  app('saveTop()');
  assert.ok(app('saved(yesterday).waist===84&&saved(yesterday).note==="旧"&&saved(yesterday).weight===65.4'));
  assert.ok(app('saved(yesterday).belly==null&&saved(yesterday).muscle==null&&saved()==null'));
  assert.ok(app('status("tape")==="open"&&fields().belly.value==="79"&&fields().note.value==="新"'));
  app('saveTop()');
  assert.ok(app('saved().belly===79&&saved().muscle===43&&saved().weight==null&&saved().note==="新"'));
});
test('cancel, corrected report dates, explicitly skipped tasks and standalone scans respect their scope',()=>{
  const app=measurementApp();
  app('for(const id of ["weight","tape"])C.writeEntry(db,today,id,C.entryFor(currentTask(id),{status:"skip"}));openTask(currentTask("tape"));fill("waist",70);scan();closeSheet()');
  assert.ok(app('fields().waist.value==="70"&&!db.days[today].measure&&status("tape")==="skip"'));
  app('scan(yesterday);fill("date",today);saveTop()');
  assert.ok(app('saved().waist===70&&!saved(yesterday)&&status("tape")==="done"&&status("weight")==="skip"'));
  app('scan();fill("weight",66);saveTop()');
  assert.equal(app('saved().weight'),65.4);
  app('saveTop()');
  assert.ok(app('saved().weight===66&&saved().waist===70'));
});
test('a report alone leaves the tape task open for a second step without losing the report',()=>{
  const app=measurementApp();
  app('openTask(currentTask("tape"));scan();saveTop()');
  assert.ok(app('status("tape")==="open"&&status("weight")==="done"&&currentSheet().title==="围度"'));
  app('fill("hips",92.5);saveTop()');
  assert.ok(app('saved().hips===92.5&&saved().weight===65.4&&saved().report.source==="Fitdays"&&status("tape")==="done"'));
});
