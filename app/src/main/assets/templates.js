'use strict';
function planTile(key,detailed=false){
  const info=W.compose(db,dateNow,key),custom=W.lookup(db,key);
  const shown=info.exs[0]?.id||info.ids[0];
  const detail=info.missing.length?info.ids.length+' 项 · '+info.missing.length+' 项需器械':
    info.exs.length?info.exs.length+' 动作 · 约 '+info.minutes+' 分钟':'检查暂缓动作';
  const subtitle=info.groups.length?info.groups.slice(0,4).join(' · '):'查看模板';
  const tags=info.difficulty?'Lv.'+info.difficulty:'';
  return `<div class="template-item">
    ${button(`<span class="move-thumb">${shown?poseArt(shown):badge('plan')}</span>
       <span class="template-title"><b>${esc(info.title)}</b>
       <small>${esc(detail)}${tags?' · '+tags:''}</small>
       ${detailed?`<small>${esc(subtitle)}</small>`:''}</span>
       ${!detailed?arrow(15):''}`,'templateDetails',key,'open-template')}
       ${detailed?button(I('play',16),'runTemplate',key,'play-template','','临时练 '+info.title):''}
     </div>`;
}
function templateShelf(prefs){
  const saved=W.library(db);
  const mine=templateTab==='mine';
  const list=mine?saved.slice().reverse().map(t=>t.id):['flowA','flowB','focus'];
  return `${sub('训练模板',linkBtn('全部模板','allTemplates',templateTab))}
    <div class="card template-shelf">
      ${segment([['suggest','为你推荐'],['mine','我的模板 '+saved.length]],templateTab,'showShelf','wide')}
      ${!mine?`<p class="caption">根据当前器械、测试与实绩，优先安排${focusNames(prefs)}。</p>`:''}
      ${list.length?list.slice(0,3).map(key=>planTile(key)).join(''):
        '<p class="caption">保存常练的动作组合，以后可直接排进一周或临时练。</p>'}
      ${button(I('plus',17)+' 新建模板','createTemplate','','inline block')}
    </div>`;
}
function allTemplates(tab='mine',intent=''){
  const list=W.library(db),legacy=Object.keys(P.opts(db).lists||{}).filter(k=>P.opts(db).lists[k]);
  const mine=tab==='mine';
  openSheet(intent==='quick'?'选择临时练模板':'训练模板',`
    ${intent==='quick'?button(I('plus',18)+' 自选动作','catalog','','primary block'):''}
    ${segment([['mine','我的模板 '+list.length],['suggest','为你推荐']],tab,'templateTab','wide template-tabs')}
    ${mine?`<div class="flex"><b>我的组合</b>${button(I('plus',15)+' 新建模板','createTemplate','','inline')}</div>
      ${list.length>4?`<div class="find-input">${I('search',17)}<input type="search" name="templateQuery" placeholder="搜索模板、动作或部位" aria-label="搜索模板"></div>`:''}
      <div id="my-plans"></div>
      ${legacy.length?sub('以前调整的清单')+legacy.map(k=>planTile(k,true)).join(''):''}`:
      `${row('adjust','训练偏好',W.preferences(db).minutes+' 分钟 · '+focusNames(W.preferences(db)),'planPrefs')}
       ${W.suggested.map(k=>planTile(k,true)).join('')}
       <p class="caption">推荐会跟着目标、器械和近期实绩变化。把推荐清单另存为自己的模板，可固定动作组合。</p>`}
    <p class="caption">点模板查看组数和发力要点，点右侧播放键可临时练，进入清单后可以再调整。</p>`);
  const view=currentSheet();view.tplShelf={tab,intent};
  if(!mine)return;
  const paint=()=>{
    const q=textValue(view.form,'templateQuery').toLowerCase();
    if(q!==view.lastQuery)view.templateLimit=12;
    view.lastQuery=q;
    const found=list.filter(t=>t.name.toLowerCase().includes(q)||Moves.filterIds(q,'','',t.ids).length);
    $('#my-plans',view.form).innerHTML=found.length?found.slice().reverse().slice(0,view.templateLimit).map(t=>planTile(t.id,true)).join('')+
        (found.length>view.templateLimit?button('再看更多模板','moreTemplates','','secondary block'):''):
      q?empty('search','没有匹配的模板','试试名称、动作名或肌肉名'):
        empty('plan','保存第一份模板','新建一份动作组合，或把推荐模板另存下来。',button('从推荐中选','templateTab','suggest','secondary'));
  };
  view.form.elements.templateQuery?.addEventListener('input',paint);view.paintTemplates=paint;paint();
}
function defaultPreset(exs){
  const base={};
  for(const ex of exs){
    const kg=P.uniformWeight(ex);
    const item={sets:ex.sets.length,mode:coach.timed(ex)?'time':'count',goal:Math.min(...ex.sets.map(s=>s.reps)),fixed:false};
    if(kg>0)item.kg=kg;
    if(ex.rest!=null)item.rest=ex.rest;
    base[ex.id]=item;
  }
  return base;
}
function dosePanel(id,current){
  const m=Moves.get(id),v=current||{},time=v.mode?v.mode==='time':m.unit.startsWith('秒');
  const unit=(time?'秒':'次')+(m.unit.endsWith('/侧')?'/侧':'');
  return `<details class="tpl-dose" data-dose="${id}">
    <summary>${m.name}<small class="preset-summary"></small></summary>
    <div class="caption">点「选」选择数值，留空跟随推荐。${m.db?'重量为单只含杆。':''}</div>
    ${chips('style_'+id,[['count','计次'],['time','计时']],time?'time':'count')}
    <div class="two">
     ${numeric('sets_'+id,['组数','组',1,12],v.sets,'1')}
     <div class="tpl-goal">${numeric('goal_'+id,['每组',unit,1,3600],v.goal,'1')}</div>
     ${numeric('kg_'+id,loadSpec(id),v.kg)}
     ${numeric('rest_'+id,['组间休息','秒',0,900],v.rest,'1')}
    </div>
    ${toggle('lock_'+id,'固定此动作的目标',v.fixed,'关闭后，先用新起点，再随实绩和感受调整')}
    </details>`;
}
function readDraft(view){
  const {draft}=view,base={},form=view.form;
  for(const id of draft.ids){
    const p={};
    const m=Moves.get(id),mode=textValue(form,'style_'+id);
    for(const name of ['sets','goal','kg','rest']){
      const field=form.elements[name+'_'+id];
      if(!field.validity.valid){field.closest('details').open=true;field.reportValidity();throw new Error('请检查'+m.name+'的输入');}
      if(field.value!=='')p[name]=Number(field.value);
    }
    if(checked(form,'lock_'+id)){
      p.fixed=true;
      p.sets=p.sets||Number(form.elements['sets_'+id].placeholder);
      p.goal=p.goal||Number(form.elements['goal_'+id].placeholder);
    }
    if(Object.keys(p).length||mode!==(m.unit.startsWith('秒')?'time':'count')){
      p.mode=mode;base[id]=p;
    }
  }
  return {...draft,name:textValue(form,'templateName'),base};
}
function proposedNames(item){
  const groups=item.ids.map(id=>Moves.get(id).group.replace(/部$/,''));
  const ranked=Array.from(new Set(groups)).sort((a,b)=>groups.filter(k=>k===b).length-groups.filter(k=>k===a).length);
  const first=Moves.get(item.ids[0]),name=ranked.length===1?ranked[0]:ranked.length===2?ranked.join('和'):'综合';
  const gear=Array.from(new Set(item.ids.map(Moves.equipment)));
  const kind=gear.length===1?(gear[0]==='无器械'?'自重':gear[0]):'';
  const title=ranked.length===1?first.group:name;
  const used=W.library(db).filter(t=>t.id!==item.id).map(t=>t.name.trim().replace(/\s+/g,' '));
  function next(title,start){
    let i=start;
    while(used.includes(title+(i||'')))i++;
    return title+(i||'');
  }
  return [...new Set([next(name+'-模板',1),next(kind+title+'训练',0),next(first.name+(item.ids.length>1?'组合':''),0)])];
}
actions.quickName=name=>{
  const {form}=currentSheet(),field=form.elements.templateName;
  field.value=name;
  field.dispatchEvent(new Event('input',{bubbles:true}));
};
function templateForm(item,option={}){
  const draft=C.clone(item),copy=option.copy,edit=!!W.lookup(db,draft.id);
  if(!draft.ids.length)return toast('请先选动作');
  if(draft.ids.length>16)return toast('模板最多支持 16 个动作');
  const suggested=P.suggest(db,dateNow,coach.settings(db),'quick',draft.ids).map(P.makeExercise);
  const fromWorkout=option.session;
  const form=openSheet(edit?'编辑模板':copy?'复制模板':'保存训练模板',`
    ${input('templateName','模板名称',draft.name,'text','required maxlength="28" autocomplete="off" placeholder="例如 胸-模板1"')}
    <div class="quick-names" aria-label="模板名称建议">${proposedNames(draft).map(n=>button(esc(n),'quickName',n,draft.name===n?'on':'')).join('')}</div>
    <div class="flex"><b>动作顺序 · ${draft.ids.length} 项</b>${button(I('edit',16)+' 编辑动作','draftMoves','','inline')}</div>
    <div class="draft-list">${draft.ids.map((id,i)=>`<span><em>${i+1}</em>${Moves.get(id).name}</span>`).join('')}</div>
    <p class="caption">留空跟随历史。新填的组数、次数、时长和负重先作为起点，之后自动调节。全局锁定优先。</p>
    ${option.savedSession?hint('已带入本次组数、休息和单组起点。各组不同取最小次数，混合重量留空。','note'):''}
    ${draft.ids.map(id=>dosePanel(id,draft.base?.[id])).join('')}
    ${submit(edit?'保存修改':'保存模板')}`,f=>{
      const view=currentSheet(),value=readDraft(view);
      if(!value.name)throw new Error('请填写模板名称');
      const saved=commit(data=>W.putTemplate(data,value,dateNow),{undo:true,message:'已保存「'+value.name+'」',render:false});
      if(!saved)return;
      templateTab='mine';closeSheet();
      if(fromWorkout){redrawWorkout();render(true);return;}
      if(option.fromPicker&&currentSheet()?.pickState){
        currentSheet().pickState.savedId=value.id;
        render(true);return;
      }
      closeAll();render(true);showPlan(dateNow,value.id);
    });
  const v=currentSheet();v.draft=draft;v.tplOptions=option;
  form.elements.templateName.addEventListener('input',()=>{
    for(const option of $$('.quick-names button',form))option.classList.toggle('on',option.dataset.v===form.elements.templateName.value);
  });
  const paintDose=box=>{
    const id=box.dataset.dose,initial=suggested[draft.ids.indexOf(id)];
    const time=textValue(form,'style_'+id)==='time';
    const same=time===coach.timed(initial),unit=(time?'秒':'次')+(Moves.get(id).unit.endsWith('/侧')?'/侧':'');
    const sets=textValue(form,'sets_'+id)||initial.sets.length;
    const reps=textValue(form,'goal_'+id)||(same?initial.goal:time?20:8);
    const kg=textValue(form,'kg_'+id),locked=checked(form,'lock_'+id);
    $('.preset-summary',box).textContent=(locked?'固定 ':'')+(kg?kg+' kg · ':'')+sets+' 组 × '+reps+' '+unit;
    form.elements['sets_'+id].placeholder=initial.sets.length;
    form.elements['goal_'+id].placeholder=same?initial.goal:time?20:8;
    form.elements['rest_'+id].placeholder=initial.rest??coach.settings(db).rest;
  };
  $$('.tpl-dose',form).forEach(paintDose);
  form.addEventListener('input',e=>{
    const box=e.target.closest('.tpl-dose');if(box)paintDose(box);
  });
  form.addEventListener('change',e=>{
    const key=e.target.name;
    const box=e.target.closest('.tpl-dose');if(box)paintDose(box);
    if(!key?.startsWith('style_'))return;
    const id=key.slice(6),time=e.target.value==='time';
    const line=e.target.closest('.tpl-dose');
    $('.tpl-goal small',line).textContent=(time?'秒':'次')+(Moves.get(id).unit.endsWith('/侧')?'/侧':'');
    form.elements['goal_'+id].value='';paintDose(line);
  });
  form.addEventListener('invalid',ev=>{const panel=ev.target.closest('details');if(panel)panel.open=true;},true);
}
function designSelected(p){
  const owner=p.origin;
  if(owner){
    const draft=owner.draft,opts=owner.tplOptions;
    const data={...draft,ids:p.ids.slice()};
    closeSheet();closeSheet();templateForm(data,opts);
  }else templateForm({id:'p_'+C.uid(),name:'',ids:p.ids.slice()});
}
function runTemplate(key){
  const result=W.compose(db,dateNow,key,{all:true});
  if(!result.exs.length)return toast('没有可练的动作，先检查器械或不适记录');
  const missing=result.missing.filter(id=>result.exs.some(ex=>ex.id===id));
  const need=[...new Set(missing.map(Moves.equipment))];
  const pause=C.needsRecovery(db,dateNow),warning=result.blocked.length>0;
  const start=()=>{
    goDate(dateNow);
    gymSheet({id:C.uid(),type:'gym',title:'临时练 · '+result.title,time:C.stamp(),entry:{adHoc:true},status:'open',
      hint:'套用模板 · 仅本次',archived:true,initial:result.exs});
  };
  if(need.length||pause||warning){
    const text=(pause?'昨天练过力量或记录过不适，今天建议优先恢复。':'')+
      (warning?'本次已排除暂缓的动作。':'')+(need.length?'使用'+need.join('、')+'前请确认器械已到位。本次选择不会改动长期器械设置。':'');
    confirmAction('核对本次训练',text,start,'进入本次清单');
  }else start();
}
Object.assign(actions,{
  showShelf(tab){templateTab=tab;render(true);},
  allTemplates:tab=>allTemplates(tab||'mine'),
  templateTab(tab){const {intent}=currentSheet().tplShelf;closeSheet();allTemplates(tab,intent);},
  quickChoice:()=>W.library(db).length||Object.keys(P.opts(db).lists||{}).length?allTemplates('mine','quick'):pickMoves(),
  runTemplate,
  moreTemplates(){const view=currentSheet();view.templateLimit+=12;view.paintTemplates();},
  createTemplate:()=>pickMoves('design'),
  editMyTemplate(id){const item=W.lookup(db,id);if(item)templateForm(item);},
  copyTemplate(id){
    const item=W.lookup(db,id);
    if(item)templateForm({...item,id:'p_'+C.uid(),name:item.name.slice(0,23)+' 副本'},{copy:true});
  },
  deleteTemplate(id){
    const item=W.lookup(db,id);if(!item)return;
    confirmAction('删除「'+item.name+'」？','引用它的后续日程会改回原安排或按目标推荐。已开始训练和历史实绩保留。',()=>{
      if(commit(data=>W.removeTemplate(data,id),{close:'all',message:'已移除模板',undo:true}))allTemplates('mine');
    },'删除模板',true);
  },
  saveShown(){
    const info=currentSheet().viewPlan.info;
    templateForm({id:'p_'+C.uid(),name:info.title.slice(0,28),ids:info.exs.map(e=>e.id)});
  },
  draftMoves(){
    const owner=currentSheet();
    owner.draft=readDraft(owner);
    pickMoves('design',{ids:owner.draft.ids.slice(),origin:owner});
  },
  savePick(){
    const p=currentSheet().pickState;
    if(!p.ids.length)return toast('先选至少一个动作');
    const saved=W.lookup(db,p.savedId);
    templateForm({...saved,id:saved?.id||'p_'+C.uid(),name:saved?.name||'',ids:p.ids.slice()},{fromPicker:true});
  },
  saveWorkout(){
    const session=currentSheet().session,exs=session.workout;
    templateForm({id:'p_'+C.uid(),name:'',ids:exs.map(e=>e.id),base:defaultPreset(exs)},{session,savedSession:true});
  }
});
