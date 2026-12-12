'use strict';
// One person's portions are kept separate from the number of portions being prepared.
const Market=window.DayMarket;
const recipeLink=plate=>plate?.parts?.length?`<div class="k-entry">
  ${plate.dish?button(I('book',17)+'看做法 · '+Market.guides[plate.dish].minutes+' 分钟','kRecipe'):''}
  ${button(I('basket',17)+'食材采购','kBuy')}
</div>`:'';
const kitchenLinks=()=>`<div class="k-entry k-home">
  ${button(I('book',17)+'在家做饭','foodBook')}
  ${button(I('basket',17)+'采购清单','marketList')}
</div>`;
const marketBuyingNote=code=>`<p class="k-buyer"><b>选购建议</b> ${esc(Market.info(code).note)}${['mungRaw','soyRaw'].includes(code)?' 生重用于下锅前称量，豆芽请彻底煮熟后再吃。':''}</p>`;
function recipeSource(parent,id){
  if(parent.menu)return foodMenuPlate(parent.menu,id);
  if(parent.recipe)return parent.recipe.plate;
  const scene=parent.foodLog||parent.guideFood;
  return scene.base?foodDraft(scene):scene.offer.plate;
}
function recipeToToday(plate){
  const slot=K.lookup[plate.dish].slot;
  const targets=(slot==='main'?['lunch','dinner']:[slot]).map(kind=>{
    const free=C.tasks(db,dateNow).find(t=>t.type==='meal'&&N.mealType(t)===kind&&t.status==='open'&&!t.entry.plate&&!t.archived);
    const subject=free||{id:C.uid(),type:'meal',title:'额外'+N.kinds[kind],hint:'',time:C.stamp(),slot,status:'open',archived:true,entry:{}};
    return {kind,subject,free:!!free};
  });
  openSheet('用作今天的一餐',`<p class="intro">只带入一人份。打开餐食后，还可以调整实际份量。不会覆盖已经选好或吃过的餐食。</p>
    ${targets.map(({kind,subject,free},i)=>row('bowl',N.kinds[kind],free?subject.time+' · '+subject.title:'另记一餐','kToday',i,'apricot')).join('')}`);
  currentSheet().recipeToday={targets,plate};
}
function recipeSafety(plate){
  const has=(...ids)=>plate.parts.some(p=>ids.includes(p.code));
  const notes=['先洗蔬果，切生肉和即食食材的刀板要分开。处理生肉后洗净双手。'];
  if(has('sprouts','soySprouts','mungRaw','soyRaw'))notes.push('豆芽一定要彻底加热，不能只冲洗或短暂烫一下。');
  if(has('egg'))notes.push('鸡蛋煮到蛋白和蛋黄完全凝固。');
  if(has('chicken','skin','thigh','fried'))notes.push('鸡肉最厚处中心至少 74°C。');
  if(has('mince','patty','pork','beef'))notes.push('肉片、肉末充分加热。牛猪肉馅和肉饼中心至少 71°C。');
  if(has('salmon','fish'))notes.push('鱼肉中心至少 63°C，注意挑刺。');
  if(has('shrimp'))notes.push('虾仁煮到内部不透明、肉质紧实。');
  if(has('rice','brown'))notes.push('炒饭可用新煮的饭。剩饭要迅速冷却冷藏，食用前彻底热透，只复热一次。');
  return notes.join('');
}
function recipeOpen(id,buy=false){
  const parent=currentSheet(),plate=recipeSource(parent,id);
  if(!plate?.parts.length)return toast('请先选择食材');
  const guide=Market.guides[plate.dish];
  openSheet(guide?'做法与采购':'食材采购','',null,'k-cook');
  currentSheet().recipe={plate:C.clone(plate),guide,n:1,buy:buy||!guide,parent};
  drawRecipe(true);
}
function recipeSteps(plate,guide,n){
  const items=plate.parts.map(p=>{
    const f=K.foods[p.code],v=fnum(p.grams*n,1);
    const unit=['egg','bread','cheese','bun','wrap','oil','honey'].includes(p.code)?' · 约 '+fnum(p.grams*n/f.unit,1)+' '+f.measure:'';
    return `<div><span>${esc(f.name)}</span><b>${v} g${unit}</b></div>`;
  }).join('');
  const base=K.lookup[plate.dish].spec;
  const changed=base.length!==plate.parts.length||base.some(p=>!plate.parts.some(v=>v.code===p.code));
  return `<div class="k-dose">${items}</div>
    <p class="caption">饭、面和肉类按熟重，干粉丝和燕麦按干重。上表用量随份数变，做饭前看「买什么」估算生重。${changed?'配方已调整，下面是原做法，请跳过已移除的食材或油酱。':''}</p>
    <h3>下厨步骤</h3>
    <ol class="k-steps">${guide.steps.map((line,i)=>`<li><span>${i+1}</span><p>${esc(line)}</p></li>`).join('')}</ol>
    <details class="k-more"><summary>备餐与做熟提示</summary><p>${recipeSafety(plate)}</p></details>
    <p class="caption">用时按一份、已有熟米饭等主食估计，不含腌制、解冻和提前泡发。做法是家用示例，包装说明优先。</p>`;
}
function marketRows(rows,done){
  return Object.entries(Market.sections).map(([group,label])=>{
    const list=rows.filter(v=>v.group===group);
    if(!list.length)return '';
    return `<section class="k-section"><h3>${label}<small>${list.length} 项</small></h3>
      ${list.map(v=>{
        const have=done?.includes(v.id);
        const control=done?`<button type="button" ${attrs('kCheck',v.id)} role="checkbox" aria-checked="${!!have}" aria-label="已备好${esc(v.name)}" class="k-check"><span>${have?I('check',15):''}</span></button>`:'';
        return `<div class="k-product ${have?'ready':''}">${control}<details data-id="${v.id}">
          <summary><span>${esc(v.name)}${v.lines>1?`<small>共 ${v.lines} 项</small>`:''}</span><b>约 ${v.buy}</b>${I('down',16)}</summary>
          <p>${esc(v.note)}</p></details></div>`;
      }).join('')}</section>`;
  }).join('');
}
function drawRecipe(reset=false){
  const {form,recipe:r}=currentSheet(),{plate,guide,n,buy,parent}=r;
  const prior=form.scrollTop,rows=Market.combine([{plate,n}]);
  const exists=Market.cart(db).plates.find(v=>Market.key(v.plate)===Market.key(plate));
  const text=exists?'再加 '+n+' 份':'加入采购清单';
  const pick=parent.menu||parent.guideFood||parent.foodLog&&!parent.foodLog.base;
  const meal=pick?button(parent.menu?.book?'选餐记录':'选这份','kUse','','secondary'):button('看清单','marketList','','secondary');
  const intro=`<div class="k-intro">
    <div class="flex"><span>${I('book',16)}${guide?guide.gear+' · 约 '+guide.minutes+' 分钟':'自选搭配'}</span>${linkBtn('清单','marketList')}</div>
    <h2>${esc(N.name(plate))}</h2>
    <small>一人份约 ${foodEnergy(N.macros(plate))} · ${foodTerms(N.macros(plate))}</small>
  </div>`;
  $('.body',form).innerHTML=`${intro}
    <div class="flex k-serves"><b>准备几份</b>${foodChoices([[1,'1'],[2,'2'],[3,'3'],[4,'4'],[6,'6']],n,'kServes')}</div>
    ${guide?segment([['steps','做法'],['buy','买什么']],buy?'buy':'steps','kRecipeTab','wide'):''}
    ${buy?`<p class="caption">以下是 ${n} 份的估算采购量。点食材看选购建议。家里有的油和调料不用再买。</p>
      ${marketRows(rows)}
      <p class="caption">米面按干重，肉和虾按去骨去壳的生净重。生熟重量比例会受品种和烹饪方法影响，先核对厨房存量和包装。</p>`:recipeSteps(plate,guide,n)}
    <div class="k-fixed">${exists?`<small>清单已有 ${exists.n} 份，继续添加会合并。</small>`:''}
      <div>${meal}${button(I('basket',17)+text,'kAdd','','primary grow')}</div>
    </div>`;
  form.scrollTop=reset?0:prior;
}
function kitchenCommit(edit){
  const cache=foodIdeas.get(db);
  if(!commit(edit,{render:false}))return false;
  if(cache)foodIdeas.set(db,cache);
  return true;
}
function marketList(){
  const open=sheets.find(s=>s.market);
  if(open){
    while(currentSheet()!==open)closeSheet();
    drawList();return;
  }
  openSheet('采购清单','',null,'k-list');
  const sheet=currentSheet();
  sheet.market={pending:false};
  sheet.onClose=()=>{if(currentSheet()?.recipe)drawRecipe();};
  drawList();
}
function drawList(keep=false){
  const {form,market}=currentSheet(),{plates,done}=Market.cart(db);
  const content=$('.body',form),scroll=form.scrollTop;
  const expanded=$$('details[open]',content).map(el=>el.dataset.id);
  if(!plates.length){
    content.innerHTML=empty('basket','清单里还没有食材','从套餐的「采购」或一餐的「食材采购」加入。重复的食材会合并，家里已有的可以直接打勾。',button('去选菜','foodBook','','primary'));
    return;
  }
  const all=Market.combine(plates),remaining=all.length-done.length;
  const shown=market.pending?all.filter(i=>!done.includes(i.id)):all;
  const dishes=plates.map(({plate,n},i)=>{
    const warn=!N.compatible(plate,N.preferences(db))?' · 当前回避':'';
    return `<div class="k-source">
      <b>${esc(N.name(plate))}<small>${warn}</small></b>
      ${button(I('minus',14),'kResize',i,'','-1','少一份')}<span>${n} 份</span>${button(I('plus',14),'kResize',i,'','1','多一份')}
      ${button(I('trash',15),'kRemove',i,'b-delete','','移除该搭配')}
    </div>`;
  }).join('');
  const conflicts=plates.some(v=>!N.compatible(v.plate,N.preferences(db)));
  content.innerHTML=`<div class="k-intro">
    <div class="flex"><span>${I('basket',17)}还要买 ${remaining} 项</span>${button('再选菜'+I('plus',14),'foodBook','','text-button')}</div>
    <div class="k-track"><i style="width:${done.length/all.length*100}%"></i></div>
    <small>已备好 ${done.length} / ${all.length} 项 · 点方框勾选，点食材看怎么挑</small>
  </div>
  <details class="k-more k-batch" data-id="batch"><summary>${plates.length} 套 · ${plates.reduce((a,v)=>a+v.n,0)} 份 · 管理搭配与份数</summary>${dishes}
    <p>增加份数后，用量变多的食材会取消打勾。已保存的饮食记录不受影响。</p></details>
  ${conflicts?hint('有搭配含现在回避的食材或辣度，请在「管理搭配与份数」中核对。','info','apricot'):''}
  ${segment([['all','全部食材'],['pending','只看待买']],market.pending?'pending':'all','kPending','wide')}
  ${marketRows(shown,done)||empty('basket','这次都备好了','切换到「全部食材」可以重新勾选。')}
  <p class="caption">同类食材合计后取整，采购量是估计值。买肉按去骨生重，米面按干重。清单仅保存在本机，不会代为下单。</p>
  <div class="k-fixed"><div>
    ${button('清空清单','kEmpty','','secondary b-delete')}
    ${remaining?button('复制待买清单','kCopy','','primary grow'):button('完成','back','','primary grow')}
  </div></div>`;
  for(const d of $$('details',content))if(expanded.includes(d.dataset.id))d.open=true;
  form.scrollTop=keep?scroll:0;
}
function kitchenResize(index,delta){
  const batch=Market.cart(db).plates[index];
  if(!batch)return;
  const n=delta?batch.n+delta:0;
  const save=()=>{if(kitchenCommit(d=>Market.resize(d,index,n)))drawList(true);};
  if(n===0)confirmAction('移除这个搭配？',N.name(batch.plate)+' 的份量会从采购清单扣除。',save,'移除',true);
  else save();
}
function copyShopping(){
  const text=Market.listText(db);
  if(!text)return toast('已全部备好');
  const result=native?.copyShopping?.(text);
  if(result===1)toast('已复制待买食材和数量');
  else if(result!==2)openSheet('待买清单',`<p class="caption">可以长按下面的文字复制。</p><pre class="k-text">${esc(text)}</pre>`);
}
Object.assign(actions,{
  kRecipe:id=>recipeOpen(id),kBuy:id=>recipeOpen(id,true),marketList,
  kServes(n){currentSheet().recipe.n=Number(n);drawRecipe();},
  kRecipeTab(v){currentSheet().recipe.buy=v==='buy';drawRecipe(true);},
  kUse(){
    const {plate,parent}=currentSheet().recipe;
    if(parent.menu?.book)return recipeToToday(plate);
    closeSheet();
    if(parent.menu)useMenuPlate(plate,parent.menu);
    else actions.foodUse();
  },
  kToday(v){
    const {targets,plate}=currentSheet().recipeToday;
    const target=targets[Number(v)];
    if(!target)return;
    closeAll();day=dateNow;page='home';render(false);
    mealSheet(target.subject,plate);
    const log=currentSheet().foodLog;
    if(log.kind!==target.kind){log.kind=target.kind;foodRefresh();}
  },
  kAdd(){
    const {plate,n}=currentSheet().recipe;
    if(kitchenCommit(d=>Market.add(d,plate,n))){marketList();toast('已加入 '+n+' 份 · 相同食材已合并');}
  },
  kPending(v){currentSheet().market.pending=v==='pending';drawList(true);},
  kCheck(id){if(kitchenCommit(d=>Market.check(d,id)))drawList(true);},
  kResize:(v,k)=>kitchenResize(Number(v),Number(k)),kRemove:v=>kitchenResize(Number(v),0),
  kEmpty(){
    confirmAction('清空采购清单？','只移除这次清单的搭配和勾选状态。常吃组合和饮食记录会保留。',()=>{
      if(kitchenCommit(d=>{delete N.ensure(d).cart;}))drawList();
    },'清空',true);
  },
  kCopy:copyShopping
});
