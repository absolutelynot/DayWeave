'use strict';
const K=window.DayKitchen,N=window.DayNutrition;
const fnum=(v,places=0)=>{
  if(v==null)return '—';
  const k=10**places;
  return String(Math.round((v+Number.EPSILON*Math.abs(v))*k)/k);
};
const foodKey=(name,amount,goal)=>`<span class="f-macro f-${name}">
  <small>${N.labels[name]}</small><b>${amount==null?'—':fnum(amount,amount>0&&amount<1?1:0)}${goal!=null?`<em> / ${goal}</em>`:''}<em> g</em></b>
  ${goal?`<i><i style="width:${Math.min(100,(amount||0)*100/goal)}%"></i></i>`:''}</span>`;
const foodBars=(v,target)=>`<span class="f-bars">${N.macroKeys.map(k=>foodKey(k,v?.[k],target?.[k])).join('')}</span>`;
const foodTerms=(v,precision=0)=>N.macroKeys.map(k=>N.labels[k]+' '+fnum(v[k],precision)+' g').join(' · ');
const foodEnergy=(v)=>'约 '+fnum(v.kcal)+' 千卡';
const foodBreakdown=(plate,aim)=>`<div class="f-estimate">
  ${aim?`<div class="flex f-estimate-label"><b>这份 / 本餐参考</b><small>参考 ${aim.kcal} 千卡</small></div>`:''}
  ${foodBars(N.macros(plate),aim)}
  <small>整餐约 ${fnum(N.macros(plate,-1).kcal)}–${fnum(N.macros(plate,1).kcal)} 千卡 · 份量和油酱有浮动</small></div>`;
const foodGoalLabel=()=>{
  const target=N.target(db,dateNow);
  return target?target.goal+' · 约 '+target.kcal+' 千卡 / 天':N.cfg(db).profile?'请选择体重或记录晨重':'点选活动量和目标，估算碳水、蛋白质、脂肪';
};
const foodDigest=date=>{
  const v=N.dayTotals(db,date);
  return v.recorded.length?'已记份量 '+v.recorded.length+' 餐 · '+foodEnergy(v.total):v.missing?'已打卡 '+v.missing+' 餐 · 未记份量':'还没记录这一天的份量';
};
function foodStrip(date){
  const data=N.dayTotals(db,date),has=data.recorded.length>0;
  const target=date===dateNow?N.target(db,date):null;
  if(!target&&!has&&date!==dateNow)return '';
  if(!target&&!has)return button(`${badge('bowl','apricot',19)}<span class="row-text"><b>今日营养</b><small>${data.missing?data.missing+' 餐仅打卡 · 可补记份量':'点选餐食，查看碳水、蛋白质和脂肪'}</small></span>${arrow()}`,'foodDay',date,'card f-invite');
  const head=`<span class="flex"><b>${date===dateNow?'今日':'当日'}营养</b><span>
    ${has?('约 '+fnum(data.total.kcal)+(target?' / '+target.kcal:'')+' 千卡'):target?'约 '+target.kcal+' 千卡目标':'未记份量'}${arrow(15)}</span></span>`;
  return button(`${head}${foodBars(has?data.total:null,target)}
    ${data.missing?`<small>还有 ${data.missing} 餐仅打卡，未估算</small>`:''}`,'foodDay',date,'card f-strip');
}
function foodSection(){
  const records=N.history(db,dateNow,range),dated=records.filter(r=>r.recorded.length);
  return `${sub('饮食与营养',linkBtn('看今天','foodDay',dateNow))}
    <div class="card compact">
      ${row('bowl','餐食历史','近 '+range+' 天 · '+dated.length+' 天有份量记录 · '+dated.reduce((n,r)=>n+r.recorded.length,0)+' 餐','foodHistory','','apricot')}
      ${row('apple','每日营养目标',foodGoalLabel(),'foodGoal')}
      ${kitchenLinks()}
    </div>`;
}
function foodSelect(key,label,choices,active,placeholder='请选择'){
  const all=placeholder?[[null,placeholder],...choices]:choices;
  const options=all.map(([id,text])=>`<option value="${esc(id??'')}" ${id!=null&&String(active)===String(id)?'selected':''}>${esc(text)}</option>`).join('');
  return `<label class="field"><span>${label}</span><select class="f-select" name="${key}">${options}</select></label>`;
}
const foodOptions=(from,to,step,suffix,include=0)=>{
  const values=Array.from({length:Math.floor((to-from)/step)+1},(_,i)=>from+i*step);
  if(include&&include>=from&&include<=to&&!values.includes(include)){values.push(include);values.sort((a,b)=>a-b);}
  return values.map(v=>[v,v+' '+suffix]);
};
function foodReturn(refresh=false){
  const sheet=currentSheet();
  if(sheet?.foodLog)foodRefresh(refresh);
  else if(sheet?.foodDay)renderFoodDay();
  else if(sheet?.guideFood)drawDiningGuide();
}
function profileFields(person,current){
  const complete=person.sex&&person.height>=100&&person.age>=19;
  const label=complete?[(person.sex==='f'?'女':'男'),person.age+' 岁',person.height+' cm'].join(' · '):'选择身高、年龄和性别';
  const options=foodOptions(30,300,.5,'kg',person.fixed||current?.kg);
  return `<details class="f-person" ${complete?'':'open'}>
    <summary><b>${esc(label)}</b><span>调整</span></summary>
    <div class="f-selections">
      ${foodSelect('sex','公式性别',[['f','女'],['m','男']],person.sex)}
      ${foodSelect('age','年龄',foodOptions(19,110,1,'岁'),person.age)}
      ${foodSelect('height','身高',foodOptions(100,240,1,'cm',person.height),person.height)}
    </div>
    <small>资料可从本机 Fitdays 报告预填，请核对实际年龄。只用于成人能量估算。</small>
  </details>
  ${foodSelect('mass','体重来源',current?[['auto','自动 · '+current.kg+' kg · '+current.source],...options]:options,person.fixed||(current?'auto':''),current?'':'选择当前体重')}
  <p class="f-foot">自动优先最近一次晨重，缺少晨重时使用最近体重。也可以选择固定值。</p>`;
}
function goalFormValue(form){
  const data=new FormData(form),kg=data.get('mass');
  const u={sex:data.get('sex'),age:Number(data.get('age')),height:Number(data.get('height')),
    activity:data.get('activity'),goal:data.get('goal')};
  if(kg&&kg!=='auto')u.fixed=Number(kg);
  return u;
}
function foodGoal(){
  const person=N.defaults(db,dateNow),current=N.mass(db,dateNow,{}),configured=N.cfg(db).profile;
  const form=openSheet('每日营养目标',`
    <div class="flex f-meta"><small>${configured?'根据已确认的资料':'有体脂报告时会自动带入资料'}</small>${linkBtn('怎么算','foodExplain')}</div>
    ${profileFields(person,current)}
    <div class="control f-quad"><span>平时活动量</span>${chips('activity',Object.entries(N.activity),person.activity)}
      <small>按平常一整天选，包含通勤、工作和锻炼。坐着工作、偶尔短走可先选久坐为主。</small></div>
    <div class="control f-quad"><span>当前饮食目标</span>
      ${chips('goal',Object.entries(N.goals).map(([id,[name]])=>[id,name]),person.goal)}</div>
    <div class="f-preview" aria-live="polite"></div>
    <p class="caption">供一般健康、年满 19 岁的成人参考。孕哺期、进食障碍、肾脏疾病或需要特殊饮食时，请按专业建议安排，可以只记录食物。</p>
    ${submit('确认并使用',configured?button('关闭目标','foodOff','','secondary'):button('仅记饮食','back','','secondary'))}`,
    f=>{
      const profile=goalFormValue(f);
      if(!N.target(db,dateNow,profile))return toast('请补齐成人资料、体重和活动量');
      if(commit(d=>{N.ensure(d).profile=profile;},{close:true}))foodReturn(true);
    },'f-settings');
  const update=()=>{
    const v=N.target(db,dateNow,goalFormValue(form));
    $('.f-preview',form).innerHTML=v?`<div class="flex"><b>每天约 ${v.kcal} 千卡</b><small>维持能量估算</small></div>
      ${foodBars(v)}<small>${v.kg} kg × ${v.rate} g/kg${v.limited?'，按蛋白质供能范围调整':''} · 脂肪供能约 ${v.fat}%</small>`:
      '<small>点选上方资料和活动量后，可预览每天的参考份量。</small>';
  };
  form.onchange=update;update();
}
function foodPrefs(){
  const parent=currentSheet(),pref=N.preferences(db,parent?.foodLog?.t||parent?.guideFood?.t);
  const old=!!N.cfg(db).prefs;
  const form=openSheet('饮食偏好与份量',`
    <div class="control"><span>午晚餐想吃什么 · 可多选</span>
      <small>${old?'优先从你勾选的口味推荐。':'先从当前餐次或日程提示带入，可随时改。'}都不选就不限菜系。</small>
      ${chips('like',Object.entries(K.cuisines),pref.like,true)}</div>
    <div class="control"><span>辣度</span>${chips('heat',Object.entries(N.heat),pref.heat)}</div>
    <div class="control"><span>不推荐含这些食材的搭配</span>
      ${chips('avoid',Object.entries(K.exclusions),pref.avoid,true)}
      <small>只按示例配方筛选。店家用料、复合酱料和交叉接触情况无法判断，过敏请向商家核实。</small></div>
    <div class="control"><span>一拳熟米饭按多少克算</span>
      ${chips('rice',N.riceSizes.map(g=>[String(g),g+' g']),String(pref.rice))}
      <small class="f-fist"></small></div>
    <div class="f-pref-summary" aria-live="polite"></div>
    ${submit('保存偏好',old?button('跟随日程','foodReset','','secondary'):'')}`,f=>{
      const prefs=read();
      if(commit(d=>{N.ensure(d).prefs=prefs;},{close:true}))foodReturn(true);
    },'f-settings');
  const read=()=>({like:many(form,'like'),avoid:many(form,'avoid'),rice:Number(textValue(form,'rice')),heat:textValue(form,'heat')});
  const update=()=>{
    const prefs=read();
    const amount=N.foodValue({code:'rice',grams:prefs.rice});
    $('.f-fist',form).textContent='一拳约 '+fnum(amount.c)+' g 碳水。手的大小和装饭松紧有差别，可用秤校准一次。已记克数不会变。';
    const preview={...db,settings:{...db.settings,nutrition:{prefs}}},t={slot:'main'};
    const total=N.options(preview,t).length,full=N.options(preview,t,'',true).length;
    $('.f-pref-summary',form).textContent=total?'按当前偏好可推荐 '+total+' 套正餐，手选可看 '+full+' 套。':'没有符合条件的正餐。不会放宽回避条件，可改用自选食材。';
  };
  form.onchange=update;update();
}
function foodExplain(){
  const t=N.target(db,dateNow),rice=N.preferences(db).rice;
  openSheet('估算与份量说明',`
    <div class="reading"><b>一天的目标</b><p>使用 2023 年膳食营养素参考摄入量的成人预计能量需要量公式，按性别、年龄、身高、体重和平常活动量估算维持能量，四舍五入到 10 千卡。不额外加回单次运动消耗。</p>
      <p>这些都是起始参考量。目标改变三大营养素的分配，不自动制造热量缺口。请结合几周的体重趋势、食欲、恢复和目标调整。</p></div>
    <div class="f-rates">${Object.values(N.goals).map(([title,rate,fat])=>
      `<div><b>${title}</b><span>蛋白质 ${rate} g/kg</span><small>脂肪 ${fat}%</small></div>`).join('')}</div>
    <div class="reading"><p>蛋白质按体重估算，供能占比限制在 10%–25%。按每克蛋白质、碳水约 4 千卡，脂肪约 9 千卡分配剩余能量。早餐、午餐、晚餐、加餐用 25%、35%、30%、10% 做灵活参照，可根据作息调整实际进食。</p>
      ${t?`<p>目前按 ${t.kg} kg、${t.activity}、${t.goal} 估算，每天约 ${t.kcal} 千卡。${foodTerms(t)}。</p>`:''}
    </div>
    <div class="reading"><b>一拳、一掌是多少</b><p>一拳熟白米饭暂按 ${rice} g，约 ${fnum(N.foodValue({code:'rice',grams:rice}).c)} g 碳水。一掌熟肉按可食部分 80 g，一个鸡蛋按 50 g，一茶匙油按 5 g。手掌和食物有差异，点每一项可选克数。米饭、面条、肉类按熟重，燕麦按干重，水果按去皮去核可食部分。</p></div>
    <div class="reading"><b>为什么显示范围</b><p>按食材拆开估算。主食、肉、蔬果等按所选量上下浮动 15%，烹调油与调味类按上下 50%，给出整餐的粗略范围。实际值可能超出。品牌配方和包装数据优先，油脂较多的替换食材应单独调整。</p>
    <p>只统计已确认且有份量的餐。未打卡、待确认、已跳过或只记了文字的餐不会按零摄入计算。数值是已记录量，餐次不全时不能代表全天饮食。</p></div>
    <div class="reading"><b>使用范围</b><p>面向一般健康的 19 岁及以上成人。孕哺期、进食障碍、肾病或需要医学营养管理时，请遵循专业意见。对食物过敏时应向商家确认所有配料和交叉接触情况。</p>
      <p>资料参考 Health Canada 成人能量及宏量营养素参考表、NIH 运动营养资料、USDA FoodData Central、中国食物成分表。餐次比例和份量浮动为日循的估算约定。</p></div>
    ${button('知道了','back','','primary block')}`);
}
function foodBalance(data,target){
  const {recorded,total,low,high,missing}=data,any=recorded.length>0;
  const title=data.date===dateNow?'今日已记':'当天已记';
  const compare=any&&target?N.macroKeys.map(k=>{
    const diff=target[k]-Math.round(total[k]);
    return N.labels[k]+(diff>0?'还差约 '+diff+' g':diff<0?'高约 '+(-diff)+' g':'接近参考量');
  }).join('，'):'';
  return `<div class="f-daily">
    <div class="flex"><b>${title} ${recorded.length} 餐</b>${linkBtn('估算说明','foodExplain')}</div>
    <div class="f-kcal"><strong>${any?fnum(total.kcal):'—'}</strong> ${target?'/ '+target.kcal+' ':''}千卡</div>
    ${foodBars(any?total:null,target)}
    <small>${any?'估计范围 '+fnum(low.kcal)+'–'+fnum(high.kcal)+' 千卡':'点餐次，确认吃了什么和份量后再统计'}</small>
    ${missing?`<small>另有 ${missing} 餐只打卡，未计入。</small>`:''}
    ${compare?`<p>${compare}。<br>按已记录部分比较，无需为凑数补吃或跳餐。</p>`:''}
  </div>`;
}
function foodDay(date){
  if(!date)date=dateNow;
  openSheet(asDate(date)+' · 营养与餐食','',null,'f-diary');
  currentSheet().foodDay=date;
  renderFoodDay();
}
function renderFoodDay(){
  const {form,foodDay:date}=currentSheet(),today=date===dateNow;
  const data=N.dayTotals(db,date),target=today?N.target(db,date):null;
  const list=C.tasks(db,date).filter(t=>t.type==='meal');
  const advice=target?`<div class="f-plan-tags">${N.macroKeys.map(k=>`<span>${N.labels[k]} ${target[k]} g</span>`).join('')}</div>`:'';
  $('.body',form).innerHTML=`${foodBalance(data,target)}
    ${today?row('target','每日营养目标',foodGoalLabel(),'foodGoal','','mint')+advice:''}
    ${row('adjust','饮食偏好与份量','选喜欢的菜系、辣度、回避食材和拳头大小','foodPrefs','','apricot')}
    ${kitchenLinks()}
    ${sub('这一天吃什么',linkBtn('额外一餐','foodExtra',date))}
    ${list.map(t=>{
      const e=t.entry,info=e.plate?N.name(e.plate)+' · '+foodEnergy(N.macros(e.plate)):t.status==='done'?'已打卡 · 可补份量':t.status==='skip'?'已跳过':'选餐或记录份量';
      return row('bowl',t.time+' '+t.title+(e.plate&&t.status==='open'?' · 待确认':''),info,'foodDated',t.id,'apricot');
    }).join('')||empty('bowl','没有餐次安排','可点上方「额外一餐」补充记录。')}
    ${button('查看近期饮食','foodHistory','','secondary block')}`;
}
function foodHistory(){
  const days=N.history(db,dateNow,range);
  openSheet('饮食记录',`${segment([[7,'7 天'],[30,'30 天'],[90,'90 天']],range,'foodRange','wide')}
    <div class="f-history"></div>`);
  renderFoodHistory(days);
}
function renderFoodHistory(days){
  const known=days.filter(d=>d.recorded.length),total=known.reduce((n,d)=>n+d.recorded.length,0);
  $('.f-history',currentSheet().form).innerHTML=`<p class="caption">${known.length} 天有份量 · 共 ${total} 餐。只统计已确认的份量，漏记时是部分摄入量。</p>
    ${days.map(v=>button(`<span class="row-text"><b>${v.date} · ${v.recorded.length?v.recorded.length+' 餐有份量':'仅打卡'}</b>
      <small>${v.recorded.length?foodTerms(v.total):'点此补充餐食份量'}</small>
      ${v.missing?`<small>${v.missing} 餐未记份量</small>`:''}</span>
      ${v.recorded.length?`<strong>${fnum(v.total.kcal)}<small> 千卡</small></strong>`:''}${arrow(15)}`,
      'foodDay',v.date,'row f-history-line')).join('')||empty('bowl','还没有餐食记录','在首页点任意餐次即可开始。',button('看今天','foodDay',dateNow,'secondary'))}`;
}
Object.assign(actions,{
  foodGoal,foodPrefs,foodExplain,foodDay,foodHistory,
  foodDated(id){
    const date=currentSheet().foodDay;
    if(date!==day)goDate(date);
    openTask(currentTask(id));
  },
  foodExtra(date){if(day!==date)goDate(date);actions.separate('meal');},
  foodRange(v,_,el){
    for(const b of $$('button',el.parentElement))b.classList.toggle('on',b===el);
    renderFoodHistory(N.history(db,dateNow,Number(v)));
  },
  foodOff(){
    confirmAction('关闭每日目标？','移除营养计算资料。已记录的餐食、偏好和身体记录保留。',()=>{
      if(commit(d=>{delete N.ensure(d).profile;},{close:true}))foodReturn(true);
    },'关闭目标');
  },
  foodReset(){
    if(commit(d=>{delete N.ensure(d).prefs;},{close:true}))foodReturn(true);
  }
});
