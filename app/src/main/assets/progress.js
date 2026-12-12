'use strict';
const resultMarkup=r=>esc(P.label(r)).replace(/(\d) (kg|组|次(?:\/侧)?|秒(?:\/侧)?)/g,'$1&nbsp;$2');
function progressSection(){
  const history=P.history(db,dateNow);
  const recent=Object.entries(history).sort(([,a],[,b])=>b[b.length-1].date.localeCompare(a[a.length-1].date));
  const preview=recent.slice(0,3).map(([id,rows])=>{
    const m=Moves.get(id),last=rows[rows.length-1],first=rows[0];
    return button(`<div class="move-thumb">${poseArt(id)}</div>
      <div class="mini-history"><b>${m.name}</b><small>${esc(resultLine(last))}</small>
      ${rows.length>1?`<small>最初 · ${esc(P.label(first))}</small>`:''}</div>${arrow()}`,'progressFor',id,'recent-move');
  }).join('');
  return `${sub('动作进步',linkBtn('全部动作','progressIndex'))}
    <section class="card action-progress">
      ${preview||empty('dumbbell','记录第一次表现','测试或实际练习后，这里会显示每个动作的变化。')}
      <div class="overview-controls">${button(I('plus',16)+' 补记动作','logPicker',dateNow,'secondary grow')}
        ${button(I('play',16)+' 临时练','quickChoice','','primary grow')}</div>
      <p class="caption">汇总全部日期的实做组和测试，点动作查看趋势。</p>
    </section>`;
}
function progressFor(id){
  const m=Moves.get(id),rows=P.history(db,dateNow)[id]||[];
  const units=[...new Set(rows.map(r=>r.unit))];
  const load=m.db||rows.some(r=>r.maxKg>0);
  const current=rows.length?rows[rows.length-1].unit:m.unit;
  const pause=P.safety(db,id,rows,dateNow).blocked;
  const available=rows.filter(r=>r.finished||r.test);
  const first=available[0],last=available[available.length-1];
  const summary=(r,title)=>`<div><small>${title} · ${r.test?'测试':r.adHoc?'临时练':r.single?'补记':'训练'}</small>
      <b>${resultMarkup(r)}</b><small>${r.date}</small></div>`;
  openSheet(m.name+' · 进步',`
    <div class="flex">${muscleTags(id)}${linkBtn('看图解','helpEx',id)}</div>
    ${first?`<div class="comparison">${summary(first,'最初')}${first!==last?I('arrow',18)+summary(last,'最近'):
      '<span>再完成一次练习，就能对比前后表现。</span>'}</div>`:empty('chart','还没有完整记录','练完一次或补记以往表现后，就能查看变化。')}
    ${pause?row('wind','动作已暂缓','确认身体恢复后再轻量尝试','reviewPain',id,'sand'):upcomingMove(id)}
    <div class="overview-controls">${button('补记一次','singleLog',id,'secondary grow')}
      ${pause?'':button(I('play',16)+' 练这个动作','practiceOne',id,'primary grow')}</div>
    ${load?'<p class="caption">'+(m.db?'哑铃按单只含杆和卡扣的重量记录。':'负重仅指额外负重，不含体重。')+' 未填重量的组不计入重量趋势。</p>':''}
    ${rows.length?`<div id="performance-chart"></div>
      ${sub('逐次记录',tag(rows.length+' 条','mint'))}
      <div id="event-rows"></div>`:''}`);
  const view=currentSheet();
  view.progressId=id;
  view.chart={rows,units,unit:current,load,metric:'peak',limit:25};
  if(rows.length){paintProgress();paintTimeline();}
}
function paintTimeline(){
  const view=currentSheet(),{rows,limit}=view.chart;
  $('#event-rows',view.el).innerHTML=rows.slice(-limit).reverse().map(r=>{
    const title=r.test?'体能测试':!r.finished?'进行中':r.adHoc?'临时练':r.single?'补记':'日程训练';
    const label=r.feedback?P.levelName[r.feedback]:'';
    return button(`<div class="flex"><time>${r.date}</time>${tag(title,r.test?'lilac':'mint')+arrow(15)}</div>
        <b>${resultMarkup(r)}</b>
        ${r.test?'':`<span>${r.count} / ${r.planned} 组 · 合计 ${r.total} ${r.unit}${label?' · '+esc(label):''}</span>`}
        ${r.note?`<p>${esc(r.note)}</p>`:''}`,r.test?'datedTest':'eventDetails',r.date,'progress-event',r.ref||'');
  }).join('')+(limit<rows.length?button('较早记录','earlierProgress','','secondary block'):'');
}
function paintProgress(){
  const view=currentSheet(),{rows,units,unit,load,metric:key}=view.chart;
  const values=P.series(rows,unit,key);
  const opts=[['peak','单组最佳'],['total','当天总量']];
  if(load)opts.push(['maxKg','最高重量']);
  const display=key==='maxKg'?'kg':unit;
  const notes={peak:'每个日期取完成的最佳单组，含同单位测试。',total:'每天合计实际完成量，体能测试单列。',maxKg:'每天取完成组中最高的一档重量。'};
  const best=values.length?Math.max(...values.map(v=>v.value)):0;
  const diff=values.length>1?values[values.length-1].value-values[0].value:null;
  $('#performance-chart',view.el).innerHTML=`
    ${sub('能力趋势',units.length>1?segment(units.map(k=>[k,k]),unit,'progressUnit'):'')}
    ${segment(opts,key,'progressMetric','wide')}
    ${values.length?`<div class="chart-value"><strong>${formatted(best)}</strong><span>${display}</span><small>历史最高 · ${values.length} 天</small></div>
      ${lineGraph(values)}
      <div class="chart-footer"><span>最近 <b>${formatted(values[values.length-1].value)} ${display}</b></span>
      <span>首末变化 <b>${diff===null?'—':(diff>0?'+':'')+formatted(diff)+' '+display}</b></span></div>`:
      hint(key==='maxKg'?'完成训练时记录重量后，这里才会有数据。':'还没有符合条件的已结束训练。','chart')}
    <p class="caption">${notes[key]}${unit.endsWith('/侧')?'按每侧记录，双侧测试取较低值。':''}不同重量、姿势和测试条件会影响比较，具体看下方记录。</p>`;
}
function weightChips(ex){
  const w=P.availableWeights(db,ex.id);
  if(!Moves.get(ex.id).db||!w.length)return '';
  return `<div class="weight-picks">${w.map(n=>button(n+' kg','fillLoad',n,'mini-btn')).join('')}</div>`;
}
const loadSpec=id=>[Moves.get(id).db?'单只含杆':'额外负重','kg',0,300,id];
function singleLog(id,date){
  const d=C.validDate(date)&&date<=dateNow?date:currentSheet()?.pickState?.d||dateNow;
  const m=Moves.get(id), settings=coach.settings(db);
  const plan=P.suggest(db,d,settings,'quick',[id])[0],ex=P.makeExercise(plan);
  const timed=coach.timed(ex),side=coach.perSide(ex)?'/侧':'';
  const form=openSheet('补记 · '+m.name,`
    ${input('date','练习日期',d,'date','min="1900-01-01" max="'+dateNow+'" required')}
    ${hint('请核对实际完成量。首组填写后，可一键沿用到其他组。补记会纳入后续建议。','note')}
    ${chips('unit',[['次'+side,'按次数'],['秒'+side,'按秒数']],ex.unit)}
    <div class="single-sets"></div>
    <div class="flex">${button(I('plus',16)+' 加一组','logSet','add','inline')}
      ${button('沿用首组数据','logSet','repeat','inline')}
      ${button('减一组','logSet','remove','inline')}</div>
    <p class="caption">${m.db?'重量为单只含杆和卡扣。':'额外负重不含自身体重。'}${side?'左右不同取较低的一侧。':''}重量可留空。</p>
    <div class="control"><span>这个动作感觉如何</span>${chips('feedback',moveFeedback,'fine')}</div>
    ${area('note','训练笔记（选填）','','记录动作细节和感受')}
    ${submit('保存实做记录')}`,f=>{
    const date=textValue(f,'date'),unit=textValue(f,'unit');
    if(!C.validDate(date)||date>dateNow)throw new Error('请选择实际完成日期');
    const sets=$$('.logged-set',f).map((el,i)=>{
      const spec={['n'+i]:['实际完成',unit,1,3600],['w'+i]:loadSpec(id)};
      const data=readNumbers(f,spec),reps=data['n'+i],kg=data['w'+i];
      if(!reps)throw new Error('请填写第 '+(i+1)+' 组的完成量');
      return {reps,done:true,...(kg==null?{}:{kg})};
    });
    const act={id,unit,sets,goal:Math.min(...sets.map(s=>s.reps)),targets:sets.map(s=>s.reps),feedback:textValue(f,'feedback')};
    const entry={kind:'gym',title:'补记 · '+m.name,hint:'按实际完成量记录',time:C.stamp(),updated:C.stamp(),
      workout:[act],singleLog:true,note:textValue(f,'note'),status:'done'};
    commit(data=>C.writeEntry(data,date,C.uid(),entry),{close:'all',reward:true,message:'已记录 '+m.name+' · '+sets.length+' 组',undo:true});
  });
  const view=currentSheet();
  view.singleId=id;
  ex.sets.forEach(set=>appendLogSet(view,set));
  form.addEventListener('change',ev=>{
    if(ev.target.name==='unit'){
      for(const label of $$('.logged-set .field:first-of-type small',form))label.textContent=ev.target.value;
      for(const field of $$('.logged-set .field:first-of-type input',form))field.value='';
    }
  });
}
function appendLogSet(view,set){
  const id=view.singleId,i=$$('.logged-set',view.el).length;
  if(i>=12)return toast('一次最多记录 12 组');
  $('.single-sets',view.el).insertAdjacentHTML('beforeend',`<div class="logged-set">
      ${numeric('n'+i,['第 '+(i+1)+' 组',textValue(view.form,'unit'),1,3600],set.reps,'1')}
      ${numeric('w'+i,loadSpec(id),set.kg)}</div>`);
}
Object.assign(actions,{
  progressFor,progressIndex:()=>pickMoves('progress'),logPicker:d=>pickMoves('log',{d:C.validDate(d)?d:dateNow}),
  progressUnit(v){currentSheet().chart.unit=v;paintProgress();},
  progressMetric(v){currentSheet().chart.metric=v;paintProgress();},
  eventDetails(d,id){goDate(d);openTask(currentTask(id));},
  earlierProgress(){currentSheet().chart.limit+=25;paintTimeline();},
  practiceOne(id){pickMoves('quick',{ids:[id]});useSelection();},
  singleLog,
  fillLoad(v){currentSheet().form.elements.kg.value=v;},
  logSet(action){
    const v=currentSheet(),f=v.form,lines=$$('.logged-set',f),last=lines.length-1;
    if(action==='remove'){
      if(last>0)lines[last].remove();else toast('至少保留一组');
    } else if(action==='add')appendLogSet(v,{reps:textValue(f,'n'+last),kg:textValue(f,'w'+last)});
    else for(let i=1;i<lines.length;i++){
      f.elements['n'+i].value=textValue(f,'n0');f.elements['w'+i].value=textValue(f,'w0');
    }
  }
});
