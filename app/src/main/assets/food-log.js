'use strict';
// Meal drafts live on the sheet. Rerolling, previewing or changing preferences cannot mark a meal eaten.
function foodChoices(items,value,action,cls=''){
  return `<div class="f-pills ${cls}">${items.map(([id,title])=>button(esc(title),action,id,
    String(value)===String(id)?'on':'')).join('')}</div>`;
}
const foodBlank=()=>({version:1,dish:'',parts:[]});
function foodScene(t){
  return {t,kind:N.mealType(t),filter:'',seen:[],offer:null,base:null,changes:{},size:1,oil:1,sauce:1};
}
// An idea is stable while the same daily plan is on screen. Only "先选好" writes to the diary.
const foodIdeas=new WeakMap();
function homeOffer(t,date){
  let map=foodIdeas.get(db);
  if(!map||map.date!==date){
    map={date,byTask:new Map()};
    foodIdeas.set(db,map);
  }
  if(!map.byTask.has(t.id)){
    const others=Array.from(map.byTask.values()).filter(Boolean).map(item=>item.recipe.id);
    map.byTask.set(t.id,N.suggest(db,date,t,'',others));
  }
  return map.byTask.get(t.id);
}
function mealIdea(t,date){
  if(date!==dateNow||(t.slot&&t.slot!=='main')||t.archived||t.status!=='open'||t.entry.plate)return '';
  const offer=homeOffer(t,date);
  return offer?'试试 '+offer.recipe.name+' · 点开可换':'按偏好自选食材';
}
function foodRoll(state,reset=false){
  if(reset){state.seen=[];state.filter='';}
  const next=N.suggest(db,state.date||day,state.t,state.filter,state.seen);
  if(next){
    if(next.fresh)state.seen=[];
    state.seen.push(next.recipe.id);
  }
  state.offer=next;
}
function foodLoad(state,base,source=''){
  state.source=source;
  state.base=C.clone(base);
  foodOriginal(state);
}
function foodOriginal(state){
  state.changes={};state.size=state.oil=state.sauce=1;
}
function foodDraft(state){
  if(!state.base)return foodBlank();
  let p=N.scale(state.base,state.size);
  p=N.season(N.season(p,['oil'],state.oil),N.seasonings,state.sauce);
  for(const [code,g] of Object.entries(state.changes))N.setPart(p,code,g);
  // A changed main ingredient should not be presented as the original dish.
  if(p.dish&&K.lookup[p.dish].spec.some(part=>['grain','meat'].includes(K.foods[part.code].group)&&
    !p.parts.some(v=>v.code===part.code)))p.dish='';
  return p;
}
const portionHint=(plate,pref,count=4)=>plate.parts.filter(p=>K.foods[p.code].group!=='extra').slice(0,count)
  .map(p=>{const v=N.serving(p,pref);return K.foods[p.code].name+' '+(v.value||v.mass);}).join(' · ');
function foodOffer(state,guide=false){
  const allowed=state.t.slot==='main'&&Object.entries(K.cuisines);
  const chooser=allowed?`<div class="f-scroll">${foodChoices([['','按偏好'],...allowed],state.filter,'foodCuisine')}</div>`:'';
  const next=state.offer;
  if(!next)return chooser+empty('bowl','没有匹配的搭配','保留你的回避条件，可以换一种菜系或自己挑选食材。',
    button('调整偏好','foodPrefs','','secondary'));
  const {recipe:r,plate,eligible}=next,pref=N.preferences(db,state.t),v=N.macros(plate);
  const note=r.spicy&&pref.heat==='mild'&&!r.note.includes('微辣')?'请商家做微辣。':'';
  const label=guide?'查看与记录':'选这份';
  return chooser+`<section class="f-offer">
    <div class="flex f-eyebrow"><span>${I('bowl',18)}${N.kinds[state.kind]}灵感</span>
      ${eligible>1?button(I('repeat',15)+'换一道','foodRoll','','f-roll'):'<small>当前有 1 套匹配</small>'}</div>
    <h2>${esc(r.name)}</h2>
    <p>${esc(portionHint(plate,pref,6))}</p>
    ${foodOrderNote(r,note+r.note)}
    ${recipeLink(plate)}
    <div class="f-offer-bottom"><span><b>${foodEnergy(v)}</b><small>份量浮动约 ${fnum(N.macros(plate,-1).kcal)}–${fnum(N.macros(plate,1).kcal)} 千卡</small></span>
      ${button(label+arrow(15),'foodUse','','primary')}</div>
    <div class="f-recipe-macros">${foodTerms(v)}</div>
  </section>`;
}
function foodNav(state){
  const recent=N.recent(db,day,state.t,1)[0],pref=N.preferences(db,state.t);
  const menu=button(I('plan',17)+'挑套餐','foodMenu','','f-nav-action');
  const own=button(I('plus',18)+'选食材','foodPicker','','f-nav-action');
  const saved=button(I('heart',17)+'常吃','foodSaved','','f-nav-action');
  return `<div class="f-nav">${menu}${own}${saved}</div>
    ${recent&&!state.base?button(`<span class="row-text"><b>沿用上次 · ${esc(N.name(recent.plate))}</b><small>${esc(portionHint(recent.plate,pref,2))} · ${foodEnergy(N.macros(recent.plate))}</small></span>${arrow(16)}`,'foodLast','','row f-last'):''}`;
}
function foodPieces(plate,pref){
  return plate.parts.map(({code,grams})=>{
    const food=K.foods[code],qty=N.serving({code,grams},pref);
    const amount=N.foodValue({code,grams});
    return `<div class="f-line">
      ${button(`<span class="row-text"><b>${esc(food.name)}</b><small>${foodTerms(amount,1)}</small></span>`,'foodPart',code,'f-line-name')}
      ${mealStepper(code,qty)}
    </div>`;
  }).join('');
}
function foodFineTune(state,plate){
  const goal=day===dateNow?N.target(db,day):null;
  const guide=N.share(goal,state.kind),pref=N.preferences(db,state.t);
  const logged=N.dayTotals(db,day,state.t.id).total;
  state.ideas=N.smallChanges(plate,pref,guide,goal,logged).filter(v=>!C.has(state.changes,v.code));
  if(!state.ideas.length)return '';
  return `<div class="f-bites"><small>如果还饿，可以选加</small>${state.ideas.map((item,i)=>{
    const qty=N.serving(item.delta,pref);
    const label=K.foods[item.code].name+' '+(qty.value||qty.mass);
    return button(`${I('plus',15)}<span>${esc(label)}</span><b>${N.labels[item.key]} +${fnum(item.value,1)} g</b>`,'foodBoost',i);
  }).join('')}</div>`;
}
function foodOptionsBlock(state,plate){
  const hasOil=state.base.parts.some(p=>p.code==='oil');
  const hasSauce=state.base.parts.some(p=>N.isSauce(p.code));
  const set=Object.keys(state.changes).length;
  const stored=['已记份量','常吃','上次','已选份量'].includes(state.source);
  const title=plate.parts.length?N.name(plate):'选择实际吃过的食物';
  const favorite=N.favorites(db).some(p=>N.marker(p)===N.marker(plate));
  const alerts=!N.compatible(plate,N.preferences(db,state.t));
  const factors=[[.75,'小份'],[1,stored?'原量':'常规'],[1.25,'大份']];
  const note=plate.dish?K.lookup[plate.dish].note:'';
  const changed=k=>C.has(state.changes,k);
  const oil=plate.parts.filter(p=>p.code==='oil').reduce((n,p)=>n+p.grams,0);
  const sauce=plate.parts.filter(p=>N.isSauce(p.code)).reduce((n,p)=>n+p.grams,0);
  return `<div class="flex f-name">
      <h2>${esc(title)}</h2>
      ${plate.parts.length?button(I('heart',17)+(favorite?'已存':'常吃'),'foodStar','',favorite?'mini-btn f-loved':'mini-btn'):''}
    </div>
    ${alerts?hint('含有你目前回避的食材或辣度。请核对后再记录。','info','apricot'):''}
    ${note&&!alerts?foodOrderNote(K.lookup[plate.dish],note):''}
    ${alerts?'':recipeLink(plate)}
    ${state.base.parts.length?`<div class="f-adjust">
      <div><b>整餐份量</b>${foodChoices(factors,state.size,'foodSize')}</div>
      ${hasOil?`<div><b>烹调油<small>${fnum(oil,1)} g</small></b>${foodChoices([[0,'不加'],[.5,stored?'减半':'少油'],[1,stored?'原量':'正常'],[1.5,'加量']],changed('oil')?'':state.oil,'foodOil')}</div>`:''}
      ${hasSauce?`<div><b>酱汁<small>${fnum(sauce,1)} g</small></b>${foodChoices([[0,'不用'],[.5,'一半'],[1,stored?'原量':'全用'],[1.5,'加量']],N.seasonings.some(changed)?'':state.sauce,'foodSauce')}</div>`:''}
    </div>`:''}
    ${set?`<div class="flex f-edited"><small>单独调整的食材保留所选克数</small>${button('还原份量','foodOriginal','','text-button')}</div>`:''}
    ${plate.parts.length?foodBreakdown(plate,day===dateNow?N.share(N.target(db,day),state.kind):null)+foodFineTune(state,plate):''}
    <div class="flex f-components"><b>这份吃了什么</b>${button(I('plus',16)+'加食材','foodPicker','','mini-btn')}</div>
    <small>点份量选半拳、几掌或克数，点食材可移除。</small>
    ${foodPieces(plate,N.preferences(db,state.t))}
    ${state.base.dish?'<div class="f-foot">套餐示例已含配方内油酱，食材本身和已炸制的脂肪不会被「不加油」扣除。</div>':''}
    <div class="flex">${button('重选搭配','foodReselect','','text-button')+linkBtn('估算说明','foodExplain')}</div>`;
}
function foodTargetStrip(state,plate){
  const goal=day===dateNow?N.target(db,day):null;
  const target=N.share(goal,state.kind);
  if(!target)return day===dateNow?button(I('target',17)+' 算每日目标和这餐份量'+arrow(15),'foodGoal','','f-unset'):'';
  const data=N.dayTotals(db,day,state.t.id);
  const v=plate.parts.length?N.macros(plate):null;
  const sum=v?N.combine([data.total,v]):data.total;
  const diff=goal.p-sum.p;
  const oil=plate.parts.filter(p=>p.code==='oil'||N.isSauce(p.code)).map(N.foodValue);
  const fat=oil.length?N.combine(oil).f:0;
  const tips=[];
  if(fat>=5)tips.push('本餐油酱约含 '+fnum(fat)+' g 脂肪。');
  if(v&&v.p<target.p*.65&&diff>8&&sum.kcal<goal.kcal&&!state.ideas?.some(i=>i.key==='p'))tips.push('蛋白质低于本餐参考，可按食欲和偏好选择食材。');
  const totals=v||data.recorded.length?`<details class="f-balance"><summary>${v?'连同这份':'今天已记'}约 ${fnum(sum.kcal)} / ${goal.kcal} 千卡 · 看全天</summary>
    ${foodBars(sum,goal)}<p class="f-foot">只含已确认的份量${v?'和当前这一份':''}，不含待确认或只打卡的其他餐。不要按差值强行补吃或跳餐。</p></details>`:'';
  return `<div class="f-guidance">
    <div class="flex"><b>${N.kinds[state.kind]}参考 · 约 ${target.kcal} 千卡</b>${linkBtn('目标','foodGoal')}</div>
    <small>${foodTerms(target)}</small>
    ${tips.length?`<p>${tips.join('')}</p>`:''}
    ${totals}</div>`;
}
function foodBrief(state){
  const {t,quickTags,note,legacy}=state;
  return `<details class="f-note" ${!state.base&&legacy?'open':''}>
    <summary>简单打卡或写备注 ${note?'· 有备注':''}</summary>
    ${legacy?`<p class="caption">原搭配 · ${esc(legacy)}</p>`:''}
    ${!state.base?`<div class="control"><span>吃了哪些 · 可多选</span>
      ${chips('foods',['主食','蔬菜','肉蛋豆','奶类','水果'].map(x=>[x,x]),quickTags,true)}</div>`:''}
    ${area('note','备注（选填）',note,'可以留空')}
  </details>
  <div class="flex f-minor">${t.archived?'':button(t.status==='skip'?'取消跳过':t.status==='done'?'撤销打卡':'跳过这餐','skip',t.id,'text-button')}
    ${taskActions(t)}</div>`;
}
function foodRefresh(renew=false){
  const {form,foodLog:s}=currentSheet(),{t}=s;
  if(!s.base&&renew&&!s.t.archived&&s.t.slot==='main'&&day===dateNow){
    s.offer=homeOffer(s.t,day);s.filter='';s.seen=s.offer?[s.offer.recipe.id]:[];
  } else if(!s.base&&(renew||(!s.offer&&!s.filter)))foodRoll(s,true);
  const plate=foodDraft(s),present=plate.parts.length>0;
  const before=form.scrollTop;
  const newExtra=t.archived&&!t.entry.kind;
  const casePicker=newExtra?foodChoices(Object.entries(N.kinds),s.kind,'foodKind','f-kind'):'';
  const help=t.status==='done'&&!t.entry.plate?'<p class="f-notice">这餐之前只打了卡。选好实际吃过的份量，再保存修改。</p>':'';
  const sticky=present?`<div><b>${foodEnergy(N.macros(plate))}</b>
      ${day===dateNow&&t.status!=='done'&&!newExtra?button('先选好，稍后确认','foodPending','','text-button'):'<small>按实际份量确认</small>'}</div>
      <button type="submit" class="primary">${t.status==='done'?'保存修改':'确认吃了'}</button>`:
    `<small>${t.entry.plate?'可重选搭配或返回原记录':'未选份量，仅完成打卡'}</small>
      <button type="submit" class="secondary">${t.entry.plate?'移除份量':'仅打卡'}</button>`;
  $('.body',form).innerHTML=`<div class="flex f-top">
      <small>${asDate(day)} · ${t.time}</small>${linkBtn('饮食偏好','foodPrefs')}</div>${casePicker}${help}
    ${s.base?foodOptionsBlock(s,plate):foodOffer(s)}
    ${!s.base?foodNav(s):''}
    ${foodTargetStrip(s,plate)}
    ${s.base?foodNav(s):''}
    ${foodBrief(s)}
    <div class="f-save">${sticky}</div>`;
  form.scrollTop=before;
}
function foodSubmit(status){
  const s=currentSheet().foodLog,t=s.t,plate=foodDraft(s);
  const has=plate.parts.length>0;
  if(status==='open'&&!has)return toast('请先选一份餐食');
  const choice=has?N.name(plate):s.legacy||'';
  const patch={status,plate:has?plate:undefined,foods:has?N.groupNames(plate):s.quickTags,
    choice,note:s.note,slot:t.slot||'main'};
  const save=()=>record(t,patch,{...defaultFinish,message:status==='open'?'已选好 · 吃完再确认':has?'已记录这餐 · '+foodEnergy(N.macros(plate)):'已打卡 · 未估算份量'});
  if(!has&&t.entry.plate)confirmAction('改为只打卡？','会移除这餐的食材和份量，不再计入当日营养统计。备注继续保留。',save,'确认移除',true);
  else save();
}
function mealSheet(task,initial){
  const t=C.clone(task),e=t.entry;
  const form=openSheet(t.title,'',()=>foodSubmit('done'),'f-log');
  const s=currentSheet().foodLog=Object.assign(foodScene(t),{quickTags:e.foods||[],note:e.note||'',legacy:e.plate?'':e.choice||''});
  if(initial)foodLoad(s,initial,'推荐');
  else if(e.plate)foodLoad(s,e.plate,t.status==='done'?'已记份量':'已选份量');
  form.oninput=ev=>{if(ev.target.name==='note')s.note=ev.target.value;};
  form.onchange=ev=>{
    if(ev.target.name==='foods')s.quickTags=many(form,'foods');
    if(ev.target.name==='note')s.note=ev.target.value;
  };
  foodRefresh(true);
}
function foodGuide(){
  const current=C.stamp()<'14:00'?'lunch':'dinner';
  openSheet('点餐灵感','',null,'f-guide');
  startDiningGuide(current);
}
function startDiningGuide(kind){
  const t=C.tasks(db,dateNow).find(t=>t.type==='meal'&&N.mealType(t)===kind);
  const subject=t&&t.status==='open'&&!t.entry.plate?t:
    {type:'meal',id:C.uid(),title:'额外'+N.kinds[kind],hint:t?.hint||'',slot:'main',
      time:kind==='lunch'?'12:00':'18:30',status:'open',archived:true,entry:{}};
  const state=currentSheet().guideFood=foodScene(subject);
  state.date=dateNow;state.kind=kind;
  if(!subject.archived){
    state.offer=homeOffer(subject,dateNow);
    state.seen=state.offer?[state.offer.recipe.id]:[];
    drawDiningGuide(false);
  }else drawDiningGuide(true);
}
function drawDiningGuide(renew=true){
  const {form,guideFood:s}=currentSheet();
  if(renew)foodRoll(s,true);
  $('.body',form).innerHTML=`<div class="flex f-top">${segment([['lunch','午餐'],['dinner','晚餐']],s.kind,'foodGuideKind')+linkBtn('饮食偏好','foodPrefs')}</div>
    ${button(I('search',16)+'搜索套餐与做法','foodMenu','','secondary block k-launch')}
    ${foodOffer(s,true)}
    ${kitchenLinks()}
    <div class="f-guide-note">
      ${s.t.archived?'当前没有空白餐次。选择后可以另记一餐，不会覆盖已有记录。':'选择后核对份量，点「先选好」可暂存，吃完再确认。'}
      食物过敏时请先核实实际配料。</div>
    ${row('target','每日营养目标',foodGoalLabel(),'foodGoal')}
    ${row('bowl','今天吃了什么',foodDigest(dateNow),'foodDay',dateNow,'apricot')}
    ${row('info','估算与份量说明','拳、掌、茶匙与油酱估算','foodExplain')}`;
}
function foodUsePlate(plate,source){
  const {form,foodLog:s}=currentSheet();
  foodLoad(s,plate,source);
  foodRefresh();form.scrollTop=0;
}
function foodChange(update){
  const {foodLog:state,guideFood:guide}=currentSheet();
  const s=state||guide;
  update(s);
  if(guide)drawDiningGuide(false);else foodRefresh();
}
Object.assign(actions,{
  food:foodGuide,foodGuideKind:startDiningGuide,
  foodKind(v){
    const s=currentSheet().foodLog;
    const choose=()=>{
      s.kind=v;s.t.slot=['lunch','dinner'].includes(v)?'main':v;
      s.t.title='额外'+N.kinds[v];s.base=null;foodRefresh(true);
    };
    if(foodDraft(s).parts.length&&s.kind!==v)confirmAction('切换餐次？','切换后将重新推荐，当前这份未保存的选择会移除。',choose,'切换');
    else if(s.kind!==v)choose();
  },
  foodRoll(){foodChange(s=>foodRoll(s));},
  foodCuisine(v){foodChange(s=>{s.filter=v;s.seen=[];foodRoll(s);});},
  foodUse(){
    const {foodLog:s,guideFood:g}=currentSheet();
    if(s)foodUsePlate(s.offer.plate,'推荐');
    else if(g){day=dateNow;mealSheet(g.t,g.offer.plate);}
  },
  foodSize(v){foodChange(s=>{s.size=Number(v);});},
  foodOil(v){foodChange(s=>{delete s.changes.oil;s.oil=Number(v);});},
  foodSauce(v){foodChange(s=>{for(const k of N.seasonings)delete s.changes[k];s.sauce=Number(v);});},
  foodBoost(v){
    const action=currentSheet().foodLog.ideas[Number(v)];
    if(action)foodPartChange(action.code,action.grams);
  },
  foodOriginal(){foodChange(foodOriginal);},
  foodReselect(){const {foodLog:s,form}=currentSheet();s.base=null;foodRefresh();form.scrollTop=0;},
  foodLast(){
    const t=currentSheet().foodLog.t,latest=N.recent(db,day,t,1)[0];
    if(latest)foodUsePlate(latest.plate,'上次');
  },
  foodPending:()=>foodSubmit('open')
});
