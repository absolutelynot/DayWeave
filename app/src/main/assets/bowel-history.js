'use strict';
function bowelSection(){
  const current=B.period(db,dateNow,range);
  const recent=current.days[0],last=recent?.items[0];
  const history=recent||B.dates(db,dateNow)[0];
  const summary=recent?'近 '+range+' 天有 '+current.logged+' 天记录 · 共 '+current.count+' 次':
    history?'本段时间没有记录 · 最近 '+history:'按次记录，查看舒适度和历史变化';
  const detail=last?[C.shortDay(last.date),last.entry.time,last.entry.shape?last.entry.shape+' 型':'',
    last.score.value!=null?'舒适度 '+last.score.value:''].filter(Boolean).join(' · '):
    recent?C.shortDay(recent.date)+' · 未排便':'';
  return `${sub('排便记录',linkBtn('记一笔','bowelAdd',dateNow))}
    <div class="card compact">
      ${row('bowel',history?'趋势与历史':'排便日记',summary,'bowelOverview','','sand')}
      ${current.alerts.length?row('info','有 '+current.alerts.length+' 天记录需留意','查看具体日期和就医提示','bowelOverview','','rose'):
        recent?row('clock','最近记录',detail,'bowelDay',recent.date):''}
    </div>`;
}
function bowelLine(item){
  const {date,entry:v,score,alert}=item;
  const icon=v.shape?bowelSketch(v.shape):I('bowel',20);
  const brief=[v.shape?v.shape+' 型 · '+B.title('shape',v.shape):'',v.color?B.title('color',v.color):'',
    v.minutes!=null?B.duration(v.minutes):''].filter(Boolean);
  if(!brief.length)for(const k of ['effort','feeling','pain','amount','odor','blood','sign'])if(v[k])brief.push(B.title(k,v[k]));
  const time=`<b>${v.time}${v.effort?'<small>'+B.title('effort',v.effort)+'</small>':''}</b>`;
  const value=alert?'<strong class="b-warn-text">需留意</strong>':score.value!=null?
    `<strong>${score.value}<small> 分</small></strong>`:'<small>未评分</small>';
  return button(`<span class="b-ico">${icon}</span><span class="row-text">${time}<small>${esc(brief.join(' · '))}</small></span>${value}${arrow(15)}`,
    'bowelDetail',date,'row b-line',v.id);
}
function bowelDay(date){
  const report=B.reviewDay(db,date),observed=B.observed(db,date),count=report.items.length;
  const desc=count?'共 '+count+' 次':observed?'已标记当天未排便':'当天未记录';
  const mark=observed?button('撤销未排便标记','bowelUnmark',date,'text-button'):button('这天未排便','bowelNone',date,'text-button');
  openSheet(date+' '+C.weekName(date),`
    <div class="flex"><b>${desc}</b>${button(I('plus',17)+'记一笔','bowelAdd',date,'mini-btn')}</div>
    ${bowelWarning(report.alert)}
    ${count?report.items.map(bowelLine).join(''):`<p class="caption">${observed?'这一天按零次显示。补记排便会替代这个标记。':'没有记录的日子保留为空白，不按零次统计。'}</p>${mark}`}
    ${!count&&observed?bowelNotes(null,report.stats):''}
    ${count&&!report.alert?'<p class="caption">点选任意一次，回看详情、建议或修改记录。</p>':''}
    ${button(date===dateNow?'查看排便趋势':'查看截至当天的趋势','bowelOverview',date,'secondary block')}
  `);
}
function bowelArchive(v){
  const offset=Number(v)||0,days=B.dates(db,dateNow),step=20;
  if(currentSheet()?.archive)closeSheet();
  openSheet('全部排便历史',`
    <div class="flex"><small>已记录 ${days.length} 天</small>${linkBtn('补记','bowelAdd',dateNow)}</div>
    ${days.slice(offset,offset+step).map(date=>{
      const report=B.reviewDay(db,date),rows=report.items;
      return row(report.alert?'info':'bowel',date+' '+C.weekName(date),rows.length?rows.length+' 次 · '+rows.slice(0,3).map(v=>v.entry.time).join(' / ')+(rows.length>3?' …':'')+(report.alert?' · 需留意':''):'未排便',
        'bowelDay',date,report.alert?'rose':'sand');
    }).join('')}
    <div class="flex">
      ${offset>0?button('较近的记录','bowelArchive',String(offset-step),'secondary'):'<span></span>'}
      ${offset+step<days.length?button('较早的记录','bowelArchive',String(offset+step),'secondary'):''}
    </div>`);
  currentSheet().archive=true;
}
const bowelMetrics={count:'次数',score:'舒适度',minutes:'时长',hard:'偏硬',loose:'偏稀'};
function bowelPlot(period,metric){
  const points=B.trend(period,metric);
  const max=metric==='score'?100:Math.max(1,...points.map(p=>p.value||0));
  const unit=metric==='score'?'分':metric==='minutes'?'分钟':'次';
  const explain={
    count:'0 表示已标记未排便，横线表示没记录。',
    score:'按当天已评分记录取平均。已记时长按新规则调整，未记时长只算四项。横线表示没有可计分的记录。',
    minutes:'每天的平均分钟数，仅计算明确的 1–120 分钟。',
    hard:'每天记录的 1–2 型次数。横线表示未记录形状。',
    loose:'每天记录的 6–7 型次数。横线表示未记录形状。'
  };
  const columns=points.map(({date,value,alert})=>{
    const text=value==null?'—':String(value),height=value?Math.max(4,value*100/max):0;
    const label=date+' '+(value==null?'无数据':text+unit)+(alert?'，有需留意的记录':'');
    const col=`<b>${text}</b><i class="b-track"><i style="height:${height}%"></i></i>
      <small>${Number(date.slice(5,7))}/${Number(date.slice(8))}</small>`;
    return button(col,'bowelDay',date,'b-col'+(alert?' warn':'')+(value===null?' missing':''),'',label);
  }).join('');
  return `${segment(Object.entries(bowelMetrics),metric,'bowelMetric','wide b-tabs')}
    <div class="b-plot" aria-label="每日${bowelMetrics[metric]}，单位${unit}">${columns}</div>
    <p class="caption">${explain[metric]}${period.length>7?'左右滑动，':''}点日期查看或补记。</p>`;
}
function bowelDistribution(data,group){
  const {known,bins}=B.distribution(data,group);
  const slots={shape:'形状',time:'开始时段',color:'颜色',odor:'气味',amount:'大致量',effort:'用力程度',feeling:'排后感受',pain:'疼痛',blood:'血迹',sign:'伴随情况'};
  const picker=`<select class="b-select" name="group" aria-label="选择统计项目">${Object.entries(slots).map(([k,l])=>
    `<option value="${k}" ${k===group?'selected':''}>${l}</option>`).join('')}</select>`;
  const lines=bins.filter(b=>b.count||group==='shape'||group==='time').map(({label,id,count})=>{
    const labelText=group==='shape'?id+' 型 · '+label:label;
    const graphic=group==='shape'?bowelSketch(id):group==='color'?bowelDot(id):'';
    return `<div class="b-bin"><span>${graphic}${labelText}</span>
      <i><i style="width:${known?100*count/known:0}%"></i></i><b>${count} 次</b></div>`;
  }).join('');
  return `<div class="flex"><b>观察分布</b>${picker}</div>
    ${known?`<div class="b-bins b-by-${group}">${lines}</div>`:''}
    <p class="caption">${known?'已记录 '+known+' 次，另有 '+(data.count-known)+' 次未填此项。':'这些天还没有记录这项内容。'}</p>`;
}
function bowelSummary(data,before){
  const details=[[data.count,'排便次数',data.logged+' 天有记录'],[data.average,'舒适度均值',data.rated+' 次计分'],[data.duration,'平均分钟',data.timed+' 次计时']];
  const delta=(a,b,unit)=>{
    if(a==null||b==null)return '—';
    const n=Number((a-b).toFixed(1));return (n>0?'+':'')+n+unit;
  };
  const compare=data.logged&&before.logged?`<p class="b-compare">前 ${data.length} 天有 ${before.logged} 天记录，共 ${before.count} 次。与之相比，舒适度 ${delta(data.average,before.average,' 分')}，时长 ${delta(data.duration,before.duration,' 分钟')}。</p>`:
    `<p class="b-compare">前 ${data.length} 天${before.logged?'有 '+before.logged+' 天记录':'暂无记录'}，有足够数据后显示对比。</p>`;
  return `<div class="b-stats">${details.map(([n,key,caption])=>`<div><small>${key}</small><b>${n==null?'—':n}</b><small>${caption}</small></div>`).join('')}</div>
    ${data.alerts.length?'<p class="b-exclude">有就医提示的日期不计入舒适度趋势和均值。</p>':''}
    ${data.withDuration?`<p class="b-compare">记录了时长的 ${data.withDuration} 次中，${data.long} 次超过 10 分钟。</p>`:''}
    ${compare}<p class="caption">已标记未排便 ${data.absent} 天 · 未记录 ${data.length-data.logged} 天。均值只含有效样本，记录不全会影响比较。</p>`;
}
function bowelHistoryRows(data){
  return data.days.slice(0,5).map(day=>`<div class="b-history">
    ${button(`<span>${day.date}　${C.weekName(day.date)}</span><span>${day.items.length?day.items.length+' 次':'未排便'}${arrow(14)}</span>`,'bowelDay',day.date,'b-date-link')}
    ${day.items.slice(0,3).map(bowelLine).join('')}
    ${day.items.length>3?linkBtn('当天全部 '+day.items.length+' 次','bowelDay',day.date):''}
  </div>`).join('');
}
function bowelSpan(){
  const {form,diary}=currentSheet(),{length,until,metric,group}=diary;
  const data=B.period(db,until,length),before=B.period(db,C.shift(data.from,-1),length);
  const history=B.dates(db,dateNow);
  const current=until===dateNow;
  diary.data=data;
  const earlier=history.length&&history[history.length-1]<data.from;
  const recent=history.length?linkBtn('全部历史','bowelArchive'):'';
  const step=(n,label)=>button(I(n<0?'left':'right',18),'bowelStep',n,'b-step','',label);
  const dateLink=`<div class="flex b-window">${earlier?step(-1,'上一段时间'):'<span></span>'}
    <span>${data.from} 至 ${data.until}</span>${current?'<span></span>':step(1,'下一段时间')}</div>`;
  const add=button(I('plus',17)+'记一笔','bowelAdd',until,'mini-btn');
  const none=B.observed(db,until)?'':button((current?'今天':C.shortDay(until))+'未排便','bowelNone',until,'text-button');
  const heads=`<div class="b-head"><div>${add}${none}</div>${current?recent:linkBtn('回到今天','bowelToday')}</div>
    ${segment([[7,'7 天'],[30,'30 天'],[90,'90 天']],length,'bowelRange','wide')}
    ${dateLink}`;
  const safety=data.alerts.length?`<div class="b-priority"><div class="flex"><b>${I('info',17)}有 ${data.alerts.length} 天需留意</b>${linkBtn('查看记录','bowelAlerts')}</div>
      <p>${data.urgentDay.date} · ${esc(data.urgentDay.alert.why)}。${esc(data.urgentDay.alert.message)}</p></div>`:'';
  const latest=data.days[0],item=latest?.items[0];
  const facts=data.count?`<div class="b-distribution">${bowelDistribution(data,group)}</div>`:'';
  const suggestions=latest&&!latest.alert?`<p class="b-advice"><b>${C.shortDay(latest.date)}${item?' '+item.entry.time:' 未排便'} · 记录提示</b>
    ${esc(B.tips(item?.entry,latest.stats)[0])}</p>`:'';
  $('.body',form).innerHTML=heads+(data.logged?`${safety}${bowelSummary(data,before)}
    <div class="b-trend">${bowelPlot(data,metric)}</div>
    ${safety?'':suggestions}
    ${facts}
    ${sub('这段时间的记录',recent)}
    ${bowelHistoryRows(data)}
    ${data.days.length>5?button('查看全部历史','bowelArchive','','secondary block'):''}`:
    empty('bowel',history.length?'这段时间未记录':'随手记下排便情况','一次一条，随时补充。形状、用力程度、排后感受和疼痛都选好，就能回看当次舒适度。',button('记录一次','bowelAdd',until,'primary')))+
    `<div class="flex"><small>成人日常记录，无法诊断疾病</small>${linkBtn('记录说明','bowelHelp')}</div>`;
  form.scrollTop=0;
  const plot=$('.b-plot',form);
  if(plot)plot.scrollLeft=plot.scrollWidth;
}
function bowelOverview(date){
  const until=C.validDate(date)&&date<dateNow?date:dateNow;
  const prev=sheets.find(v=>v.diary);
  if(prev){
    while(currentSheet()!==prev)closeSheet();
    if(prev.diary.until!==until){prev.diary.until=until;bowelSpan();}
    return;
  }
  const form=openSheet('排便趋势与历史','',null,'b-diary');
  currentSheet().diary={length:Number(range),until,metric:'count',group:'shape'};
  form.onchange=ev=>{
    if(ev.target.name!=='group')return;
    const diary=currentSheet().diary;
    diary.group=ev.target.value;
    $('.b-distribution',form).innerHTML=bowelDistribution(diary.data,diary.group);
  };
  bowelSpan();
}
Object.assign(actions,{
  bowelOverview,bowelArchive,bowelDay,
  bowelRange(v){
    const state=currentSheet().diary;
    state.length=Number(v);bowelSpan();
  },
  bowelToday(){currentSheet().diary.until=dateNow;bowelSpan();},
  bowelStep(v){
    const state=currentSheet().diary;
    state.until=C.shift(state.until,Number(v)*state.length);
    if(state.until>dateNow)state.until=dateNow;
    bowelSpan();
  },
  bowelMetric(v){
    const {diary,form}=currentSheet();
    diary.metric=v;
    const left=$('.b-plot',form).scrollLeft;
    $('.b-trend',form).innerHTML=bowelPlot(diary.data,v);
    $('.b-plot',form).scrollLeft=left;
  },
  bowelAlerts(){
    const {alerts}=currentSheet().diary.data;
    openSheet('需留意的记录',alerts.map(day=>`${bowelWarning(day.alert,day.date+' · ')}
      ${linkBtn('查看当天记录','bowelDay',day.date)}`).join(''));
  }
});
