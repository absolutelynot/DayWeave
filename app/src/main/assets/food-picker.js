'use strict';
// A picker has a working copy. Backing out does not change the caller's plate.
// Keep the search input in place so Android can finish composing Chinese text.
function foodChooseMenu(book=false){
  const parent=currentSheet(),state=book?null:(parent?.foodLog||parent?.guideFood);
  const t=state?.t||{slot:'main',title:'午餐',hint:''},kind=state?.kind||'lunch';
  const form=openSheet(book?'在家做饭':'挑一份'+N.kinds[kind],`
    <div class="k-search">
      <label class="f-search">${I('search',19)}<input name="query" type="search" placeholder="搜菜名、食材或别称" maxlength="40" aria-label="查找套餐" enterkeyhint="search"></label>
      ${button(I('basket',18)+'清单','marketList','','k-link','','查看采购清单')}
    </div>
    <div class="k-filters"></div><div class="k-results"></div>`,f=>f.elements.query.blur(),'f-menu');
  const sheet=currentSheet();
  sheet.menu={t,kind,book,group:'',query:'',fast:false,date:book||parent?.guideFood?dateNow:day};
  form.oninput=ev=>{
    if(ev.target.name==='query'){sheet.menu.query=ev.target.value.trim();showFoodMenu();}
  };
  showFoodMenu();
}
function foodMenuPlate(menu,id){
  const r=K.lookup[id];
  if(!r||r.slot!==(menu.t.slot||'main')||!N.compatible(N.plateOf(r),menu.prefs))throw Error('搭配或饮食偏好已变化，请重新选择');
  return N.cook(r,menu.date===dateNow?N.target(db,menu.date):null,menu.kind,menu.prefs);
}
function menuMatches(menu){
  const {t,group,fast,query}=menu;
  return Market.search(N.options(db,t,group,true),query,fast?15:0,N.options(db,t).map(r=>r.id));
}
function menuLine(r,menu){
  const p=foodMenuPlate(menu,r.id),v=N.macros(p),guide=Market.guides[r.id];
  const detail=menu.book?'kRecipe':'foodMenuUse';
  return `<div class="k-menu-line">
    ${button(`<span class="row-text"><b>${esc(r.name)}</b><small>${esc(portionHint(p,menu.prefs,3))}</small>
        <small>${foodTerms(v)}</small></span><span class="f-menu-energy">${fnum(v.kcal)}<small>千卡</small></span>`,detail,r.id,'row f-menu-row','',''+(menu.book?'查看做法':'选这份')+' '+r.name)}
    <div class="k-menu-links">
      ${button(I('clock',15)+guide.minutes+' 分钟 · '+guide.gear+' · 看做法'+arrow(13),'kRecipe',r.id,'k-action')}
      ${button(I('basket',16)+'采购','kBuy',r.id,'k-action','','为'+r.name+'备菜')}
    </div></div>`;
}
function showFoodMenu(){
  const {form,menu}=currentSheet(),{t,group,book,fast,query}=menu;
  menu.prefs=N.preferences(db,t);
  const all=menuMatches(menu),main=(t.slot||'main')==='main';
  const filters=$('.k-filters',form),x=$('.k-cuisine',filters)?.scrollLeft||0;
  const quick=main?['豆芽','鸡胸肉','番茄','虾仁','豆腐','牛肉']:t.slot==='breakfast'?['鸡蛋','燕麦','牛奶','豆浆']:['酸奶','水果','坚果','鸡蛋'];
  filters.innerHTML=`${book?segment([['breakfast','早餐'],['main','午晚餐'],['snack','加餐']],t.slot,'kSlot','wide'):''}
    ${main?`<div class="f-scroll k-cuisine">${foodChoices([['','全部'],...Object.entries(K.cuisines)],group,'foodGroup')}</div>`:''}
    <div class="f-scroll"><div class="f-pills k-quick">
      ${button(I('clock',14)+'15 分钟内','kFast','',fast?'on':'')}
      ${quick.map(q=>button(q,'kQuery',q,q===query?'on':'')).join('')}
    </div></div>`;
  if(main&&x)$('.k-cuisine',filters).scrollLeft=x;
  const reset=group||fast||query?button('清除筛选','kReset','','text-button'):'';
  $('.k-results',form).innerHTML=`<div class="flex k-count"><small role="status">${all.length} 套 · ${menu.prefs.avoid.length||menu.prefs.heat==='none'?'已应用回避条件':'偏好优先'} · ${book?'点菜名看做法':'点菜名选餐'}</small>${reset}</div>
    ${all.map(r=>menuLine(r,menu)).join('')||empty('bowl','没有匹配的搭配','试试减少关键词或切换分类。饮食偏好里的忌口仍然有效。',button('查看本类全部','kReset','','secondary'))}`;
  form.scrollTop=0;
}
function menuQuery(v,reset=false){
  const {menu,form}=currentSheet();
  if(reset){menu.group='';menu.fast=false;}
  menu.query=v;form.elements.query.value=v;form.elements.query.blur();
  showFoodMenu();
}
function useMenuPlate(plate,menu){
  if(menu.book)return recipeToToday(plate);
  closeSheet();
  if(currentSheet().guideFood){day=dateNow;mealSheet(currentSheet().guideFood.t,plate);}
  else foodUsePlate(plate,'套餐');
}
function foodFavorite(){
  const plate=foodDraft(currentSheet().foodLog),id=N.marker(plate);
  if(!plate.parts.length)return;
  const starred=N.favorites(db).some(p=>N.marker(p)===id);
  if(commit(d=>{
    const data=N.ensure(d),stars=data.stars||[];
    if(starred)data.stars=stars.filter(p=>N.marker(p)!==id);
    else{
      if(stars.length>=32)throw Error('常吃已存满 32 份，请先移除一份');
      data.stars=[C.clone(plate),...stars];
    }
  },{message:starred?'已从常吃移除':'已存为常吃 · 保留当前份量'}))foodRefresh();
}
function foodSaved(){
  const {t}=currentSheet().foodLog;
  openSheet('常吃与最近记录','',null,'f-saved');
  currentSheet().savedFor=t;
  renderSaved();
}
function renderSaved(){
  const sheet=currentSheet(),{form,savedFor:t}=sheet,pref=N.preferences(db,t);
  const stars=N.favorites(db),logs=N.recent(db,day,t,12);
  sheet.choices=stars.concat(logs.map(v=>v.plate));
  const render=(plate,i,date)=>{
    const allowed=N.compatible(plate,pref),label=allowed?N.name(plate):N.name(plate)+' · 当前回避';
    const detail=(date?date+' · ':'')+foodEnergy(N.macros(plate));
    return `<div class="f-saved-line">
      ${button(`<span class="row-text"><b>${esc(label)}</b><small>${esc(portionHint(plate,pref,3))}</small><small>${detail}</small></span>${arrow(17)}`,'foodReuse',i,'row')}
      ${!date?symbol('x','foodForget','移除常吃组合',i,'muted'):''}
    </div>`;
  };
  $('.body',form).innerHTML=`<b>我的常吃 · ${stars.length} / 32</b>
    ${stars.map((p,i)=>render(p,i)).join('')||'<p class="caption">选好吃的内容，点名称旁的爱心，就能把这份组合和份量一起保存。</p>'}
    <h3>最近吃过的同类餐食</h3>
    ${logs.map((v,i)=>render(v.plate,i+stars.length,v.date)).join('')||'<p class="caption">暂无符合当前偏好的同类记录。记录一次份量后就可复用。</p>'}`;
}
function probeFoods(){
  const s=currentSheet().foodLog,plate=foodDraft(s),pref=N.preferences(db,s.t);
  openSheet('自选食材',`<label class="f-search">${I('search',19)}<input name="query" type="search" placeholder="可选搜菜名、食材或别称" maxlength="40" aria-label="查找食材"></label>
    <div class="f-picker-main"></div>`,null,'f-pick');
  const sheet=currentSheet();
  sheet.picker={plate,pref,group:'common',query:'',t:s.t};
  sheet.form.oninput=ev=>{
    if(ev.target.name==='query'){sheet.picker.query=ev.target.value.trim().toLowerCase();renderFoods();}
  };
  renderFoods();
}
function mealStepper(code,qty){
  const food=K.foods[code];
  return `<div class="f-counter">
    ${button(I('minus',15),'foodStep',code,'','-1','减少'+food.name)}
    ${button(`<b>${qty.value||qty.mass}</b>${qty.value?'<small>'+qty.mass+'</small>':''}`,'foodPart',code,'f-qty','','调整'+food.name)}
    ${button(I('plus',15),'foodStep',code,'','1','增加'+food.name)}
  </div>`;
}
function renderFoods(){
  const {form,picker}=currentSheet(),{plate,pref,group,query}=picker;
  const quick=['rice','greens','egg','chicken','pork','beef','tofu','sprouts','soySprouts','milk','oats','apple','greek','oil'];
  const permitted=food=>!food.avoid.some(v=>pref.avoid.includes(v));
  const all=Object.values(K.foods),available=all.filter(permitted);
  const list=query?Market.ingredients(available,query):
    group==='common'?quick.map(k=>K.foods[k]).filter(permitted):available.filter(f=>f.group===group);
  const dishes=query?Market.namedDishes(N.options(db,picker.t,'',true),query).slice(0,4):[];
  const before=form.scrollTop,totals=N.macros(plate);
  $('.f-picker-main',form).innerHTML=`${foodChoices([['common','常用'],...Object.entries(K.groups)],query?'':group,'foodCategory','f-menu-groups')}
    <p class="caption">轻点「＋」加一份，再点按半份增减。点名称可直接选克数。${pref.avoid.length?'已隐藏回避食材。':''}</p>
    ${dishes.map(r=>plate.dish===r.id?row('bowl',r.name,'已选 · 回到这餐调整份量','foodPickDone','','sand'):
      row('bowl',r.name,'加入一份套餐 · 约 '+fnum(N.macros(N.plateOf(r)).kcal)+' 千卡，可逐项调整','foodPickDish',r.id,'sand')).join('')}
    ${list.map(food=>{
      const code=food.id,item=plate.parts.find(p=>p.code===code),unit=N.portion(code,pref);
      const p=item||{code,grams:unit},qty=N.serving(p,pref);
      return `<div class="f-line">
        ${button(`<span class="row-text"><b>${food.name}<em>${item?'已选':qty.text}</em></b><small>${foodTerms(N.foodValue(p),1)}</small></span>`,'foodPart',code,'f-line-name')}
        ${item?mealStepper(code,qty):button(I('plus',18),'foodStep',code,'f-add','1','加一份'+food.name)}
      </div>`;
    }).join('')||(dishes.length?'':'<p class="caption">没有匹配的食物，请切换类别或检查饮食偏好。</p>')}
    <div class="f-save"><div><b>已选 ${plate.parts.length} 项</b><small>${foodEnergy(totals)}</small></div>
      ${button('回到这餐','foodPickDone','','primary')}</div>`;
  form.scrollTop=before;
}
function foodPartValue(sheet,code){
  const state=sheet.foodLog,plate=state?foodDraft(state):sheet.picker.plate;
  const pref=state?N.preferences(db,state.t):sheet.picker.pref;
  const part=plate.parts.find(p=>p.code===code);
  return {plate,pref,grams:part?.grams||0,unit:N.portion(code,pref)};
}
function foodPartChange(code,grams){
  const sheet=currentSheet(),{plate}=foodPartValue(sheet,code);
  N.setPart(plate,code,grams);
  if(sheet.picker)renderFoods();
  else{
    sheet.foodLog.changes[code]=grams;
    foodRefresh();
  }
}
function foodPart(code){
  const {pref,grams,unit}=foodPartValue(currentSheet(),code),food=K.foods[code];
  const weights=foodOptions(1,20,1,'g').concat(foodOptions(25,500,5,'g'),foodOptions(525,1500,25,'g'),foodOptions(1600,3000,100,'g'));
  const initial=grams||unit;
  if(!weights.some(([v])=>v===initial)){
    weights.push([initial,initial+' g']);weights.sort((a,b)=>a[0]-b[0]);
  }
  const form=openSheet(food.name+' · 份量',`<div class="f-part-main"></div>
    ${foodSelect('grams','按克数选择',weights,initial,'')}
    <div class="f-part-result"></div>
    ${marketBuyingNote(code)}
    <p class="caption">份量为估计的可食部分。手的大小、装得松紧和水分会影响结果。数据参考${food.source?' USDA FoodData Central · '+food.source:'中国食物成分表 · 蒸米饭均值'}。</p>
    ${submit('用这个份量',grams?button('移除','foodDrop','','secondary b-delete'):'')}`,f=>{
      const value=Number(f.elements.grams.value);
      closeSheet();foodPartChange(code,value);
    },'f-part');
  currentSheet().part={code,unit,pref};
  form.onchange=renderAmount;
  renderAmount();
}
function renderAmount(){
  const {form,part:{code,unit,pref}}=currentSheet(),grams=Number(form.elements.grams.value);
  const single=N.foodValue({code,grams:unit}),food=K.foods[code],qty=N.serving({code,grams},pref);
  const list=[.25,.5,1,1.5,2,3].map(k=>[Math.round(k*unit*10)/10,(k===.25?'¼':k===.5?'半':k+' ')+food.measure]);
  $('.f-part-main',form).innerHTML=`<div class="f-portion-tip">
    <b>1 ${food.measure}约 ${unit} g</b><p>${foodTerms(single,1)}</p>
  </div>${foodChoices(list,grams,'foodAmount','f-portion-grid')}`;
  $('.f-part-result',form).innerHTML=`<div class="f-preview"><div class="flex"><b>${qty.text}</b><b>${foodEnergy(N.foodValue({code,grams}))}</b></div>
    ${foodBars(N.foodValue({code,grams}))}</div>`;
}
Object.assign(actions,{
  foodMenu:()=>foodChooseMenu(),foodBook:()=>foodChooseMenu(true),foodPicker:probeFoods,foodPart,foodStar:foodFavorite,foodSaved,
  foodGroup(v){currentSheet().menu.group=v;showFoodMenu();},
  foodMenuUse(v){
    const {menu}=currentSheet();
    useMenuPlate(foodMenuPlate(menu,v),menu);
  },
  kSlot(v){
    const {menu}=currentSheet();
    menu.kind=v==='main'?'lunch':v;
    menu.t={slot:v,title:N.kinds[menu.kind],hint:''};
    menu.group='';showFoodMenu();
  },
  kFast(){const {menu}=currentSheet();menu.fast=!menu.fast;showFoodMenu();},
  kQuery(v){menuQuery(currentSheet().menu.query===v?'':v);},
  kReset:()=>menuQuery('',true),
  foodReuse(v){
    const {choices,savedFor}=currentSheet(),plate=choices[Number(v)];
    if(!N.compatible(plate,N.preferences(db,savedFor)))return toast('这份组合含当前回避的食材，已保留但不带入');
    closeSheet();foodUsePlate(plate,'常吃');
  },
  foodForget(v){
    const marker=N.marker(currentSheet().choices[Number(v)]);
    confirmAction('从常吃中移除？','只移除这个快捷选项，已经记过的餐食保留。',()=>{
      if(commit(d=>{N.ensure(d).stars=N.favorites(d).filter(p=>N.marker(p)!==marker);}))renderSaved();
    },'移除',true);
  },
  foodCategory(v){
    const {form,picker}=currentSheet();form.elements.query.value='';picker.query='';picker.group=v;renderFoods();form.scrollTop=0;
  },
  foodPickDish(id){
    const {picker}=currentSheet(),r=N.options(db,picker.t,'',true).find(d=>d.id===id);
    if(!r)return toast('请核对当前餐次和饮食偏好');
    const next=N.plateOf(r);
    if(picker.plate.dish===id)return toast('已选过这份套餐，可回到这餐调整份量');
    // Add to a copy so a size limit or cancelling never drops chosen sides.
    for(const {code,grams} of picker.plate.parts){
      const base=next.parts.find(p=>p.code===code);
      N.setPart(next,code,grams+(base?.grams||0));
    }
    if(picker.plate.dish)next.dish='';
    closeSheet();foodUsePlate(next,'已选份量');
  },
  foodPickDone(){
    const {plate}=currentSheet().picker;
    closeSheet();
    if(plate.parts.length)foodUsePlate(plate,'已选份量');
    else {currentSheet().foodLog.base=null;foodRefresh();}
  },
  foodStep(code,direction){
    const {grams,unit,pref}=foodPartValue(currentSheet(),code);
    if(!grams&&Number(direction)<0)return;
    const g=!grams?unit:Math.max(0,Math.round((grams+Number(direction)*N.step(code,pref))*10)/10);
    foodPartChange(code,g);
  },
  foodAmount(v){
    const select=currentSheet().form.elements.grams;
    if(!Array.from(select.options).some(o=>o.value===v))select.add(new Option(v+' g',v));
    select.value=v;renderAmount();
  },
  foodDrop(){
    const {code}=currentSheet().part;closeSheet();foodPartChange(code,0);
  }
});
