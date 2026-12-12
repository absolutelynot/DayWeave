'use strict';
function planPreferences(){
  const p=W.preferences(db);
  const form=openSheet('训练偏好',`
    <div class="profile-blurb">${badge('target')}<div><b>${esc(db.settings.goal)}</b>
    <small>${W.kitName(db)} · 每周 ${W.calendar(db,dateNow).filter(s=>s.enabled).length} 个常规力量日</small></div></div>
    ${numeric('minutes',['每次希望练多久','分钟',10,90],p.minutes,'1')}
    <div class="quick-times">${[15,25,35,45,60].map(n=>button(n+' 分钟','targetMinutes',n,'quick-seconds')).join('')}</div>
    <div class="control"><span>希望优先练哪里 · 最多 3 项</span>
    ${chips('priorities',Moves.groups.map(g=>[g,g]),p.focus,true)}
    <small>不选则按全身均衡推荐。优先部位会先安排，同时尽量保留推、拉、下肢与核心练习。</small></div>
    ${toggle('autoDose','自动调节训练量',P.auto(db),'根据每个动作完成情况和感受小幅调整，固定目标除外')}
    ${toggle('slow','多练一天再进阶',p.slow,'每个动作多等 1 个稳定训练日，引体等进阶动作本身也会多等 1 天')}
    <div id="expect-preview"></div>
    <p class="caption">估时包含 5 分钟热身、动作与休息。推荐随目标更新，自存模板的动作和已开始的训练保持原样。日程时间请在周计划调整。</p>
    ${submit('保存偏好')}`,f=>{
      const value=readPreferences(f);
      commit(d=>{
        Object.assign(W.setup(d),value);
        settingFor(d).auto=checked(f,'autoDose');
      },{close:'all',message:'已更新推荐训练',undo:true});
    });
  form.elements.minutes.required=true;
  const refresh=()=>{
    const target=$('#expect-preview',form);
    try{
      const prefs=readPreferences(form);
      const sample={...db,settings:{...db.settings,program:{...W.prefs(db),...prefs},
        strength:{...P.opts(db),auto:checked(form,'autoDose')}}};
      const when=nextTraining();
      target.innerHTML=`<h3>推荐预览</h3>`+['flowA','flowB','focus'].map(k=>{
        const info=W.compose(sample,when,k);
        return `<div class="preview-compact"><div><b>${esc(info.title)}</b><small>约 ${info.minutes} 分钟</small></div>
           <span>${esc(moveNames(info.exs)||'当前暂无可练动作')}</span></div>`;
      }).join('');
    }catch(e){target.innerHTML=hint(esc(e.message),'info','sand');}
  };
  currentSheet().refreshPrefs=refresh;refresh();
  form.addEventListener('input',e=>{
    if(e.target.name==='priorities'&&many(form,'priorities').length>3){
      e.target.checked=false;toast('最多选择 3 个重点部位');
    }
    refresh();
  });
}
function readPreferences(form){
  const minutes=Number(textValue(form,'minutes')),focus=many(form,'priorities');
  if(!Number.isInteger(minutes)||minutes<10||minutes>90)throw new Error('每次时长可设为 10–90 分钟的整数');
  if(focus.length>3)throw new Error('最多选择 3 个部位');
  return {minutes,focus,slow:checked(form,'slow')};
}
function templateOptions(selected,allowDefault=false){
  const item=(k,label)=>`<option value="${esc(k)}"${k===selected?' selected':''}>${esc(label)}</option>`;
  const list=W.library(db);
  const legacy=Object.keys(P.titles).filter(k=>P.opts(db).lists?.[k]||selected===k);
  return (allowDefault?item('','沿用周计划'):'')+item('auto','按目标推荐')+
    (list.length?'<optgroup label="我的模板">'+list.map(t=>item(t.id,t.name)).join('')+'</optgroup>':'')+
    '<optgroup label="推荐模板">'+W.suggested.map(k=>item(k,W.title(db,k))).join('')+'</optgroup>'+
    (legacy.length?'<optgroup label="原清单">'+legacy.map(k=>item(k,P.titles[k])).join('')+'</optgroup>':'');
}
function weekEditor(pick=''){
  const original=W.calendar(db,dateNow),taskName=pick?W.title(db,pick):'';
  const form=openSheet('每周训练计划',`
    ${pick?hint('选中想安排的星期，点「用这份」放入「'+esc(taskName)+'」。','plan','mint'):
      hint('选训练日，设时间和模板。保存后从今天起按周重复，每个训练日都可以不一样。','repeat')}
    <div id="calendar-draft"></div>
    <div id="plan-notes"></div>
    <p class="caption">已开练的内容、单次日程、隔周日程和额外加练都保留。前一天有力量记录或不适时，今天的力量日会改为恢复。通知总开关在「我的」。</p>
    ${submit('保存周计划')}`,f=>{
       const slots=readWeekDraft(f,original);
       if(pick&&!slots.some(s=>s.enabled&&s.key===pick))throw new Error('先选一个训练日，点「用这份」安排模板');
       const apply=()=>{
         if(commit(data=>W.saveCalendar(data,dateNow,slots),{close:'all',message:'每周训练计划已更新',undo:true})){
           weekShift=0;page='plan';render(true);
         }
       };
       if(!slots.some(s=>s.enabled)&&original.some(s=>s.enabled))confirmAction('暂停每周力量计划？','这会取消下次起的常规力量日程，已保存的训练记录保留。',apply,'暂停周计划');
       else apply();
    });
  $('#calendar-draft',form).innerHTML=original.map(s=>{
    const w=s.w,label='周'+C.weekdays[w%7];
    return `<div class="weekday-editor" data-weekday="${w}">
      <div class="weekday-label">${toggle('enabled'+w,label,s.enabled)}
        <small class="weekday-state"></small>
        ${pick?button('用这份','useOnDay',w,'mini-btn'):''}</div>
      <div class="weekday-fields">
        <div class="weekday-config"><input type="time" aria-label="${label}训练时间" name="time${w}" value="${s.time}" required>
          <select name="key${w}" aria-label="${label}选择模板">${templateOptions(s.key)}</select></div>
        <div class="slot-foot"><span class="slot-info"></span>
          <label class="alert-flag"><input name="alert${w}" type="checkbox" ${s.alert?'checked':''}>提醒</label></div>
        ${s.count>1?'<small>同日的其他周期力量日程保留，可在重复日程中单独修改。</small>':''}
      </div>
    </div>`;
  }).join('');
  const view=currentSheet();view.weekModel={original,pick};
  form.addEventListener('change',()=>drawWeekDraft(view));drawWeekDraft(view);
}
function readWeekDraft(f,original){
  return original.map(s=>({...s,enabled:checked(f,'enabled'+s.w),
    key:textValue(f,'key'+s.w),alert:checked(f,'alert'+s.w),
    time:checked(f,'enabled'+s.w)?textValue(f,'time'+s.w):s.time}));
}
function drawWeekDraft(view){
  const {original,pick}=view.weekModel,f=view.form;
  const slots=readWeekDraft(f,original),selected=slots.filter(s=>s.enabled);
  const demo=C.clone(db);
  if(slots.every(s=>C.validTime(s.time)))W.saveCalendar(demo,dateNow,slots);
  for(const s of slots){
    const el=$('[data-weekday="'+s.w+'"]',f),fields=$('.weekday-fields',el);
    fields.hidden=!s.enabled;
    el.classList.toggle('assigned',s.enabled);
    for(const input of $$('input,select',fields))input.disabled=!s.enabled;
    $('.weekday-state',el).textContent=s.enabled?'每周':'休息或有氧';
    const add=$('[data-a="useOnDay"]',el);
    if(add)add.textContent=s.enabled&&s.key===pick?'已安排':'用这份';
    if(!s.enabled)continue;
    const info=W.compose(demo,s.date,s.key);
    $('.slot-info',el).textContent=(s.key==='auto'?info.title+' · ':'')+
      (info.missing.length?'有未启用的器械':info.exs.length?'约 '+info.minutes+' 分钟 · Lv.'+info.difficulty:'暂无可练动作');
  }
  const adjacent=selected.some(s=>selected.some(other=>other.w===s.w%7+1));
  const extras=selected.some(s=>C.routinesFor(db,s.date).some(r=>r.type==='gym'&&!W.regular(r)));
  $('#plan-notes',f).innerHTML=`<div class="week-note">每周 ${selected.length} 个常规力量日 · 循环安排</div>`+
    (adjacent?hint('有连续的力量日，建议留出恢复间隔。前一天已练，下一天会优先安排恢复。','wind','sand'):'')+
    (extras?hint('同一天另有加练、单次或隔周日程，建议先核对，避免重复。','info','sand'):'');
}
function swapDay(d,id){
  const t=C.tasks(db,d).find(t=>t.id===id);
  if(!t||d<dateNow||t.entry.workout)return toast('只能更换还没开始的训练');
  const old=C.dayData(db,d).swaps?.[id]||'';
  const form=openSheet('只换这次',`
    <p class="intro">${asDate(d)} · ${t.time}，后面的周计划保持不变。</p>
    <label class="field"><span>这次练什么</span><select name="oneDay">${templateOptions(old,true)}</select></label>
    <div id="once-preview"></div>
    ${submit('保存当天安排')}`,f=>{
      const key=textValue(f,'oneDay');
      commit(data=>W.setSwap(data,d,id,key),{close:'all',message:key?'已更换当天模板':'已恢复当天周计划',undo:true});
    });
  const paint=()=>{
    const key=textValue(form,'oneDay')||t.template||(t.extra?'extra':'auto');
    const info=W.compose(db,d,key,{task:t});
    $('#once-preview',form).innerHTML=`<div class="preview-compact">
      <div><b>${esc(info.title)}</b><small>Lv.${info.difficulty}</small></div><span>${chipInfo(info)}</span>
      <span>${esc(moveNames(info.exs))}</span></div>`+
      (info.missing.length?hint('部分动作需要尚未启用的器械。','info','sand'):'');
  };
  form.addEventListener('change',paint);paint();
}
Object.assign(actions,{
  planPrefs:planPreferences,
  targetMinutes(v){const view=currentSheet();view.form.elements.minutes.value=v;view.refreshPrefs();},
  editWeek:()=>weekEditor(),
  assignTemplate:id=>weekEditor(id),
  useOnDay(w){
    const view=currentSheet(),f=view.form;
    f.elements['enabled'+w].checked=true;f.elements['key'+w].value=view.weekModel.pick;drawWeekDraft(view);
  },
  swapDay
});
