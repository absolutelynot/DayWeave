'use strict';
const P=window.DayStrength, Moves=window.DayMoves;
const moveFeedback=[['easy','有余力'],['fine','适中'],['hard','吃力'],['form','不稳'],['pain','不适']];
const lineOf=(ex)=>P.setsText(ex.sets,ex.unit);
const planChange={rep:'加量',load:'加重',set:'加组',ease:'减量',hold:'保持',fixed:'固定',start:'起步'};
const settingFor=d=>d.settings.strength||(d.settings.strength={});
const nextTraining=()=>P.nextDate(db,dateNow)||dateNow;
const cueLine=(ex)=>ex.reason?`<div class="recommend ${ex.change==='ease'?'gentle':''}"><span>${planChange[ex.change]||'建议'}</span>${esc(ex.reason)}</div>`:'';
function weightSchedule(){
  const rules=db.routines.filter(r=>r.type==='weigh'&&r.from!==r.until&&(!r.until||r.until>=dateNow));
  const first=rules[0];
  const info=rules.length===1?repeatText(first)+' '+first.time+(first.days.length===1?' · 固定一次':''):
    rules.length?rules.length+' 项重复称重日程':'设置每周一次的固定时段';
  return row('scale','称重安排',info,'weighSchedule','','blue');
}
function weeklyWeigh() {
  const list=db.routines.filter(r=>r.type==='weigh'&&r.from!==r.until&&(!r.until||r.until>=dateNow));
  if(list.length>1)return openSheet('称重安排',hint('有多条称重安排。请选择要修改的一条，可移除多余日程。','calendar')+
    list.map(r=>button(esc(r.title)+' · '+repeatText(r)+' '+r.time+arrow(),'editRule',r.id,'row',r.from)).join(''));
  const r=list[0],from=r&&r.from>dateNow?r.from:dateNow;
  const weekly=r&&r.days.length===1&&(!r.every||r.every===1);
  openSheet('每周一次称重',
    hint('固定在一周的同一天，起床如厕后、早餐前用同一台秤称重。漏了一周也不需要补齐每一天。','scale','mint')+
    `<div class="control"><span>每周哪一天</span>${chips('weekday',C.weekdays.slice(1).concat('日').map((w,i)=>[String(i+1),'周'+w]),weekly?r.days:'6')}</div>`+
    input('time','固定时间',r?r.time:'08:00','time','required')+
    toggle('alert','当天提醒',r?r.alert:true,db.settings.notifications?'仅在选定的这天提醒':'还需在「我的 → 日程提醒」启用')+
    (r&&!weekly?hint('保存会将这条重复日程改为每周一次，保留已打卡记录。','info','sand'):'')+
    submit('保存每周安排',r?button('更多设置','editRule',r.id,'secondary',r.from):''),f=>{
      const item=r?{...r}:{id:C.uid(),title:'晨起称重',type:'weigh',hint:'如厕后、早餐前，用同一台秤记录'};
      Object.assign(item,{from,days:textValue(f,'weekday'),every:1,time:textValue(f,'time'),alert:checked(f,'alert')});
      commit(d=>C.revise(d,item.id,from,item),{close:'all',message:'已设为每'+repeatText(item)+' '+item.time,undo:true});
    });
}
function strengthOverview(){
  const day=nextTraining(),m=P.opts(db);
  const key=P.rotation(db,day),plan=DayCoach.plan(db,day),count=plan.length;
  const scheduled=C.tasks(db,day).some(t=>t.type==='gym'&&t.status==='open'&&!t.entry.adHoc);
  const kit=m.kit||'可调哑铃';
  const when=m.eta&&m.eta>dateNow?'预计 '+C.shortDay(m.eta)+' 到货':'收到哑铃后启用';
  return `${sub('力量训练清单',linkBtn('动作库 · '+Moves.ids.length+' 项','catalog'))}
    <section class="card training-overview">
    ${button(`<div class="overview-label">${I('dumbbell',18)}${scheduled?'下次 · '+asDate(day):'力量训练清单'}${tag(P.auto(db)?'自动调节':'固定目标','mint')}</div>
      <h2>${P.titles[key]}<small>${count} 个动作</small>${arrow(20)}</h2>
      <div class="move-strip">${plan.slice(0,3).map(ex=>poseArt(ex.id)).join('')}</div>`,
      'preview',day,'overview-open')}
      <div class="overview-controls">${button(I('play',17)+' 临时练','catalog','','primary grow')}
        ${button('调整清单','manageList',key,'secondary grow',day)}</div>
      ${row('adjust',db.settings.dumbbell?'哑铃配重与进阶':'开启哑铃训练',db.settings.dumbbell?
        ((m.weights||[]).length?'已确认 '+m.weights.length+' 个单只档位':'先记录单只实重，再自动沿用'):kit+' · '+when,'equipment','','lilac')}
    </section>`;
}
function exercisePreview(date,variant='') {
  const d=C.validDate(date)?date:nextTraining();
  const demo=!!variant&&!db.settings.dumbbell&&variant!=='home';
  const model=demo?{...db,settings:{...db.settings,dumbbell:true}}:db;
  const key=variant||P.rotation(model,d);
  const variants=db.settings.dumbbell?[['a',P.titles.a],['b',P.titles.b]]:
    [['home','自重'],['a','哑铃 A'],['b','哑铃 B']];
  if(key==='extra')variants.push(['extra','巩固']);
  const plans=P.suggest(model,d,DayCoach.settings(model),key);
  const exs=plans.filter(e=>!e.blocked).map(P.makeExercise);
  const blocked=plans.filter(e=>e.blocked);
  openSheet('力量训练清单',`
    ${segment(variants,key,'variant','wide')}
    <div class="flex plan-line"><b>${asDate(d)} · ${P.titles[key]}</b><span>${exs.length} 动作 · ${C.workoutCount(exs).total} 组</span></div>
    ${demo?hint('哑铃预览。到货确认后，A、B 两套训练会按力量日轮换。','dumbbell','lilac'):
      hint(P.auto(db)?'目标来自最近的实做记录。按部位分组，编号是跟练顺序。点图查看发力提示。':'已关闭自动调节。可在配重与进阶中重新开启。','info')}
    <div class="overview-controls">${button(demo?'确认器械':'调整清单',demo?'equipment':'manageList',key,'secondary grow',d)}
      ${button('动作库','catalog','','secondary grow')}</div>
    ${blocked.map(v=>row('wind',Moves.get(v.id).name+' · 暂缓',v.reason,'reviewPain',v.id,'sand')).join('')}
    ${filterBar()}<div id="preview-list"></div>
    ${!exs.length?hint('当前清单没有可练的动作，可以从动作库补充。','leaf'):''}
    ${button('跟练设置','coachSettings','','secondary block')}`);
  const view=currentSheet();
  view.viewPlan={key,d,demo};
  const paint=()=>{
    $('#preview-list',view.el).innerHTML=exs.length?byMuscle(view,exs.map(e=>e.id),id=>{
      const i=exs.findIndex(e=>e.id===id),ex=exs[i];
      return `<section class="preview-ex"><div class="flex"><b><em>${C.pad(i+1)}</em>${esc(Moves.get(ex.id).name)}</b>${button(I('chart',18),'progressFor',ex.id,'inline','','查看动作进步')}</div>
      ${muscleTags(ex.id)}<div class="target-text">${esc(lineOf(ex))}</div>
      ${cueLine(ex)}
      ${button(poseArt(ex.id),'helpEx',ex.id,'pose-link','','动作与发力说明')}
      <p>${esc(Moves.get(ex.id).cue)}</p></section>`;
    }):'';
  };
  wireSearch(view,paint);paint();
}
function equipmentSheet(){
  const m=P.opts(db),weights=m.weights||[], enabled=db.settings.dumbbell;
  const stats=[['total',['整套标称','kg',.1,1000]],['handle',['一根杆含卡扣','kg',.01,50]]];
  const form=openSheet('哑铃配重与进阶',`
    ${toggle('equipment','哑铃已到位',enabled,m.kit?m.kit+(m.eta&&!enabled?' · 预计 '+C.shortDay(m.eta)+' 到货':''):'开启后按力量日轮换 A、B 全身清单')}
    ${toggle('adaptive','自动调节训练量',P.auto(db),'按每个动作分别判断，可单独锁定目标')}
    ${hint('重量按一只哑铃计算，包含杆、卡扣和两侧配重片。整套标称重量不会作为动作负重。','dumbbell')}
    <h3>已确认的单只重量</h3>
    ${input('weights','可安全装出的档位 · kg',weights.join('，'),'text','maxlength="650" placeholder="例 2，2.5，3，4"')}
    <p class="caption">用逗号或空格分隔。双哑铃动作按两只合计不超过整套重量筛选。没有确认档位也能跟练，记录实重后可调节次数，不自动加重。</p>
    <details class="plate-calc"><summary>用杆和配重片计算档位</summary>
      <div class="two">${stats.map(([id,spec])=>numeric(id,spec,m[id])).join('')}</div>
      <p class="caption">填整套的片数，按两只哑铃共四端对称装配计算。先称单根空杆含两个卡扣，其他片型可直接填写上面的档位。</p>
      <div class="three">${[.5,1.25,2.5].map((w,i)=>numeric('plate'+i,[w+' kg','片',0,32],m.plates?.[i],'1')).join('')}</div>
      ${button('计算可选档位','calculatePlates','','secondary block')}
      <div id="plate-results"></div>
    </details>
    <details><summary>下次训练如何调整</summary>
    <p class="intro">优先沿用上次实做重量和每组表现。不同训练日连续两次达标且有余力，或连续三次稳定完成，会小幅增加次数、秒数或组数。每次最多上调两个动作。</p>
    <p class="intro">达到当前范围上限、完成三组且最近两次明确有余力时，才会考虑已确认的下一档。跨度超过 10% 就保持。初次重量由你试选。</p>
    <p class="intro">吃力、姿势不稳或中断较久会减量，不适则暂缓。自定义固定目标优先。以上为本地训练规则，可按实际情况手动调整。</p></details>
    ${submit('保存设置')}`,f=>{
      const active=checked(f,'equipment');
      const next={...m,auto:checked(f,'adaptive'),weights:parseWeights(textValue(f,'weights'))};
      const numbers=readNumbers(f,Object.fromEntries(stats));
      for(const k of ['total','handle'])if(numbers[k]!=null)next[k]=numbers[k];else delete next[k];
      next.plates=[0,1,2].map(i=>Number(textValue(f,'plate'+i)));
      if(next.total&&next.weights.some(v=>v>next.total))throw new Error('单只档位超过整套重量，请核对');
      if(next.handle&&next.weights.some(v=>v<next.handle))throw new Error('单只重量不能小于含卡扣的空杆');
      commit(d=>{d.settings.strength=next;d.settings.dumbbell=active;},{close:'all',message:active?'已启用哑铃训练 · A / B 轮换':'已保存训练设置',undo:true});
    });
  form.addEventListener('input',ev=>{
    if(ev.target.name==='handle'||ev.target.name==='total'||ev.target.name.startsWith('plate'))$('#plate-results',form).innerHTML='';
  });
}
function parseWeights(raw) {
  if(!raw)return [];
  const fields=raw.split(/[，、,；;\s]+/).filter(Boolean);
  if(fields.length>100 || fields.some(v=>!/^(\d+(\.\d{1,2})?|\.\d{1,2})$/.test(v)||Number(v)<=0||Number(v)>300))
    throw new Error('请填写 0.01–300 kg 的单只重量，用逗号分隔');
  return [...new Set(fields.map(Number))].sort((a,b)=>a-b);
}
function plateResults(){
  const f=currentSheet().form,grip=Number(textValue(f,'handle')),total=Number(textValue(f,'total'));
  const all=P.weightsForPair(grip,[0,1,2].map(i=>Number(textValue(f,'plate'+i))))
    .filter(p=>!total||p.kg*2<=total+.001);
  if(!all.length)throw new Error('请核对单根含卡扣重量、整套重量和片数');
  const saved=parseWeights(textValue(f,'weights'));
  $('#plate-results',f).innerHTML=hint('仅为数学组合。核对两侧空间、杆的额定承重与锁扣，再点选实际可用的档位。','info','sand')+
    all.map(({kg,parts})=>button(`<b>${kg} kg</b><small>${parts.length?'每端 '+parts.join(' + ')+' kg':'仅杆与卡扣'}</small>${I(saved.includes(kg)?'check':'plus',17)}`,'chooseWeight',kg,'weight-choice'+(saved.includes(kg)?' chosen':''))).join('');
}

function filterBar(){
  return `<div class="find-moves">
    <div class="find-input">${I('search',18)}<input name="moveQuery" type="search" autocomplete="off" enterkeyhint="search" aria-label="搜索动作或肌肉" placeholder="搜动作、肌肉或器械">${button('重置','clearSearch','','inline clear-find')}</div>
    <div class="parts">${['全部',...Moves.groups].map((label,i)=>button(label,'targetGroup',i?label:'',i?'':'on')).join('')}</div>
    ${segment([['','全部器械'],['无器械','无器械'],['有器械','有器械'],['哑铃','哑铃'],['单杠','单杠']],'','targetGear','wide gear')}
    </div>`;
}
function wireSearch(view,paint){
  const form=view.form;
  view.find={group:'',gear:'',paint};
  form.elements.moveQuery.addEventListener('input',()=>refreshResults(view));
  form.elements.moveQuery.addEventListener('keydown',e=>{
    if(e.key==='Enter'){e.preventDefault();e.target.blur();}
  });
}
function refreshResults(view){
  view.find.paint(view);
  const form=view.form,bar=$('.find-moves',form);
  const matches=$('#move-matches,#preview-list',form);
  const top=matches.getBoundingClientRect().top-form.getBoundingClientRect().top-bar.offsetHeight;
  if(top<0)form.scrollTop=Math.max(0,form.scrollTop+top);
}
function setFilter(key,v){
  const view=currentSheet(),find=view.find;
  find[key]=v;
  const action=key==='group'?'targetGroup':'targetGear';
  for(const b of $$('[data-a="'+action+'"]',view.el))b.classList.toggle('on',b.dataset.v===v);
  refreshResults(view);
}
function byMuscle(view,ids,display){
  const {group,gear}=view.find;
  const matches=Moves.filterIds(textValue(view.form,'moveQuery'),group,gear,ids);
  if(!matches.length)return empty('search','没有匹配的动作','换个关键词，或同时清空部位和器械条件。',button('清空筛选','clearSearch','','secondary'));
  return Moves.groups.map(name=>{
    const listed=matches.filter(id=>Moves.get(id).group===name);
    if(!listed.length)return '';
    return `<section class="catalog-group"><div class="group-label"><b>${name}</b><small>${listed.length}</small></div>${listed.map(display).join('')}</section>`;
  }).join('');
}
function resultLine(r){
  return (r.test?'测试':r.finished?'上次':'进行中')+' · '+P.label(r);
}
function moveResults(view){
  const {ids,mode,history,pains,d,session}=view.pickState;
  const recording=mode==='log',browsing=mode==='progress';
  const all=Moves.ids;
  const card=id=>{
    const m=Moves.get(id),rows=history[id]||[],last=rows[rows.length-1];
    const on=ids.includes(id),name=m.name;
    const noUse=mode==='list'&&!P.canUse(db,id);
    const blocked=P.safety(db,id,rows,d,pains).blocked;
    const locked=session?.workout.some(ex=>ex.id===id&&ex.sets.some(s=>s.done));
    const detail=browsing?'progressFor':recording?'singleLog':'helpEx';
    const plus=browsing||recording?button(arrow(20),detail,id,'catalog-check','','打开'+name):
      button(on?I(locked?'lock':'check',18):blocked?I('wind',18):I('plus',18),
        blocked&&!on?'reviewPain':'selectMove',id,'catalog-check'+(on?' selected':noUse||blocked?' inactive':''),'',(on?'移除':'选择')+name);
    return `<article class="move-line ${on?'marked':''}">
      ${button(poseArt(id),'helpEx',id,'move-thumb','','图解 · '+name)}
      <div class="move-main">
        ${button(`<b>${name}</b><span>${esc(m.primary)}</span>`,detail,id,'move-title')}
        <div class="move-meta">${tag(Moves.equipment(id),m.db?'lilac':'mint')}
          ${blocked&&!recording&&!browsing?button('暂缓 · 查看','reviewPain',id,'inline red'):
            !browsing&&!recording?button(last?'看进步':'历史','progressFor',id,'inline'):''}
        </div>
       </div>${plus}
       ${last?button(esc(resultLine(last)),'progressFor',id,'last-dose'):''}
    </article>`;
  };
  $('#move-matches',view.el).innerHTML=byMuscle(view,all,card);
  const footer=$('#pick-actions',view.el);
  if(!footer)return;
  const quick=mode==='quick',save=quick?'去跟练':mode==='list'?'保存清单':'调整本次';
  footer.innerHTML=button('已选 '+ids.length+' 项 '+I('down',15),'selectionOrder','','selected-count')+
    button(quick?I('play',17)+save:save,'useSelection','','primary grow');
}
function pickMoves(mode='quick',opt={}){
  const {key,d=dateNow,session}=opt;
  const ids=session?session.workout.map(e=>e.id):mode==='list'?P.template(db,d,key):opt.ids||[];
  const title={quick:'动作库 · 临时练',list:P.titles[key]+' · 调整清单',now:'调整本次动作',progress:'全部动作进步',log:'补记动作'}[mode];
  const interactive=mode!=='progress'&&mode!=='log';
  const help={
    quick:'点图了解动作，点 ＋ 选一项或多项。按历史带出目标，可在跟练前修改。只安排本次。',
    list:'点击 ＋ 加入或取消。点底部「已选」调整顺序。需启用对应器械才能加入周期清单。',
    now:'只修改本次，已经完成的组会保留。点「已选」可调整顺序。',
    progress:'点动作查看不同日期的表现。点插图学习发力。',
    log:'选择已练过的动作，填写实际完成的次数或时长和负重。'
  }[mode];
  openSheet(title,`
    ${filterBar()}
    <div class="choose-note">${esc(help)}</div>
    ${mode==='list'?button('恢复推荐顺序和动作','resetList','','inline'):''}
    <div id="move-matches"></div>
    ${interactive?'<div id="pick-actions"></div>':''}`,null,'catalog-sheet');
  const view=currentSheet();
  view.pickState={mode,key,d,session,ids,history:P.history(db,d),pains:P.discomfort(db,d)};
  wireSearch(view,moveResults);
  moveResults(view);
}
function openOrder(){
  const v=currentSheet(),p=v.pickState;
  if(!p.ids.length)return toast('先在动作右侧点 ＋');
  openSheet('本次顺序',`<p class="caption">按下面的顺序跟练，已打卡动作只能调整顺序。</p>
    <div class="order-list"></div>${button('选好了','back','','primary block')}`);
  currentSheet().owner=v;
  orderRows();
}
function orderRows(){
  const view=currentSheet(),{ids,session}=view.owner.pickState;
  $('.order-list',view.el).innerHTML=ids.map((id,i)=>{
    const locked=session?.workout.some(ex=>ex.id===id&&ex.sets.some(set=>set.done));
    return `<div class="order-item"><span>${C.pad(i+1)}</span><b>${Moves.get(id).name}</b>
     ${i?button(I('down',17),'moveOrder',i,'flip','-1','上移'):''}
     ${i<ids.length-1?button(I('down',17),'moveOrder',i,'','1','下移'):''}
     ${locked?I('lock',16):button(I('minus',17),'moveOrder',i,'red','0','移除')}</div>`;
  }).join('')||hint('清单为空，返回继续挑选。');
}
function selectId(id){
  const view=currentSheet(),p=view.pickState,idx=p.ids.indexOf(id);
  if(idx>=0) {
    if(p.session?.workout.some(ex=>ex.id===id&&ex.sets.some(s=>s.done)))return toast('已有实做记录，不能移除');
    p.ids.splice(idx,1);
  } else {
    if(p.mode==='list'&&!P.canUse(db,id))return toast('请先在「我的 → 目标与器械」启用'+Moves.equipment(id));
    if(p.ids.length>=16)return toast('一次最多安排 16 个动作');
    p.ids.push(id);
  }
  p.reset=false;
  moveResults(view);
}
function useSelection(){
  const view=currentSheet(),{ids,mode,key,d,session,reset}=view.pickState;
  if(!ids.length)return toast('请至少选择一个动作');
  if(mode==='list'){
    return commit(data=>{
      const settings=settingFor(data),lists=settings.lists||(settings.lists={});
      if(reset)delete lists[key];else lists[key]=ids.slice();
    },{close:'all',undo:true,message:reset?'已恢复推荐清单':'已保存 '+P.titles[key]+' · '+ids.length+' 个动作'});
  }
  const fresh=DayCoach.plan(db,d,null,mode==='quick'?'quick':P.rotation(db,d),ids);
  if(mode==='now'){
    const changed=ids.map(id=>session.workout.find(e=>e.id===id)||fresh.find(e=>e.id===id)).filter(Boolean);
    if(!changed.length)return toast('选择的动作暂缓，请先换一个动作');
    closeSheet();
    replaceExercises(session,changed);
    return;
  }
  if(!fresh.length)return toast('这些动作均已暂缓，请先换一个动作');
  const start=()=>{
    goDate(dateNow);
    gymSheet({type:'gym',id:C.uid(),title:fresh.length===1?'临时练 · '+Moves.get(fresh[0].id).name:'临时练 · '+fresh.length+' 个动作',
      time:C.stamp(),hint:'临时练 · 按实际完成量记录',entry:{adHoc:true},status:'open',archived:true,initial:fresh});
  };
  const gear=[...new Set(ids.filter(id=>!P.canUse(db,id)).map(Moves.equipment))];
  const recovery=C.needsRecovery(db,dateNow);
  if(gear.length||recovery){
    confirmAction('确认本次练习',
      (recovery?'昨天有力量训练或不适反馈，今天建议优先恢复。有不适请停止。':'')+
      (gear.length?'本次用到尚未启用的'+gear.join('、')+'，请先确认器械已就绪。仅用于本次练习。':''),
      start,'查看本次安排');
  }else start();
}
function reviewPain(id){
  const behind=currentSheet(),date=P.discomfort(db,dateNow)[id];
  confirmAction('暂缓 · '+Moves.get(id).name,
    (date?C.shortDay(date):'之前')+'记录过不适。仍有不适请继续休息，持续或反复不适时请咨询专业人士。确认恢复后再从轻量一组开始。',
    ()=>{
      if(!commit(d=>{
        const m=settingFor(d);(m.cleared||(m.cleared={}))[id]=dateNow;
      },{message:'已恢复轻量建议，如果不适请停下',undo:true}))return;
      if(behind?.pickState)moveResults(behind);
      else if(behind?.viewPlan){const {key,d}=behind.viewPlan;closeSheet();exercisePreview(d,key);}
      else if(behind?.session){
        if(!behind.session.t.entry.workout){
          const s=behind.session;s.workout.splice(0,s.workout.length,...DayCoach.plan(db,day));
        }
        redrawWorkout();
      }else if(behind?.progressId){closeSheet();progressFor(id);}
    },'已恢复，轻量试练');
}
Object.assign(actions,{
  helpEx:movementInfo,preview:exercisePreview,equipment:equipmentSheet,weighSchedule:weeklyWeigh,
  variant(key){const {d}=currentSheet().viewPlan;closeSheet();exercisePreview(d,key);},
  calculatePlates:plateResults,
  chooseWeight(v){
    const field=currentSheet().form.elements.weights,all=parseWeights(field.value),w=Number(v);
    field.value=(all.includes(w)?all.filter(n=>n!==w):[...all,w].sort((a,b)=>a-b)).join('，');
    plateResults();
  },
  catalog:()=>pickMoves(),
  manageList:(key,d)=>pickMoves('list',{key,d}),
  sessionList:()=>pickMoves('now',{session:currentSheet().session,d:day}),
  targetGroup:v=>setFilter('group',v),targetGear:v=>setFilter('gear',v),
  clearSearch(){
    const view=currentSheet();view.form.elements.moveQuery.value='';
    setFilter('group','');setFilter('gear','');
  },
  selectMove:selectId,selectionOrder:openOrder,useSelection,reviewPain,
  moveOrder(index,offset){
    const view=currentSheet(),p=view.owner.pickState,ids=p.ids,i=Number(index),dir=Number(offset);
    if(dir===0)ids.splice(i,1);
    else [ids[i],ids[i+dir]]=[ids[i+dir],ids[i]];
    p.reset=false;
    orderRows();moveResults(view.owner);
  },
  resetList(){
    const view=currentSheet(),p=view.pickState,model=C.clone(db);
    delete (P.opts(model).lists||{})[p.key];
    p.ids=P.template(model,p.d,p.key);p.reset=true;
    moveResults(view);toast('已选中推荐动作，保存后生效');
  }
});
