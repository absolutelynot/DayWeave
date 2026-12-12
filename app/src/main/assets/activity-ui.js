'use strict';
const Act=window.DayActivity;
const watchMore=[
  ['步数与步频',['steps','stride','cadence','maxCadence']],
  ['热量与负荷',['activeKcal','totalKcal','load','vo2']],
  ['最快配速与海拔',['peak','lap','ascent','low','high']],
  ['心率恢复与恢复时间',['recoveryDrop','restHours','recoveryStart','recoveryEnd']],
  ['心率区间',['zone1','zone2','zone3','zone4','zone5']]
];
const watchNames={pace:['平均配速','分/公里'],elapsed:['时长','分钟'],...Act.numbers};
const watchMetrics=['pace','hr','km','elapsed','speed','cadence','steps','maxHR','vo2'];
function watchBrief(w){
  return [w.km?w.km+' 公里':'',Act.timeText(w.elapsed),w.pace?w.pace+' /公里':'',w.hr?'心率 '+w.hr:''].filter(Boolean).join(' · ');
}
function watchScan(){
  if(!vault)return toast('请在安卓应用中选择截图');
  mediaAction('watch');
}
function watchReview(source){
  const data=window.DayWatchOCR.extract(source);
  if(!Object.keys(data).length){
    openSheet('没有读到运动数据',hint('请选择华为运动健康的中文运动详情或分享长图，保留公里数、运动时间、配速等标签。可裁掉地图和账号。','scan')+
      button('重新选图','watchScan','','primary block')+button('改用手动记录','activityManual','','secondary block w-gap'));
    return;
  }
  const date=data.date||photoDate||dateNow,foundDate=!!data.date;
  delete data.date;
  activityForm({date,data:{...data,source:'huawei'},foundDate});
}
function watchField(k,w){
  if(C.has(Act.paces,k))return quantityField(k,[Act.paces[k],'分/公里'],w[k],'1','pace');
  return numeric(k,Act.numbers[k],w[k],Act.decimal.includes(k)?'any':'1');
}
const watchSize={duration:['运动时长','分钟',0,1440],tail:['余秒','秒',0,59]};
function watchInput(form,source){
  const date=textValue(form,'date'),sport=textValue(form,'sport');
  if(!C.validDate(date)||date>dateNow)throw Error('请核对运动日期，不能晚于今天');
  if(!C.has(Act.sports,sport))throw Error('请先选步行或跑步');
  const {duration=0,tail=0}=readNumbers(form,watchSize),elapsed=duration*60+tail;
  if(!Act.accept('elapsed',elapsed))throw Error('请填写实际运动时长，最多 24 小时');
  const w={sport,source,elapsed,...readNumbers(form,Act.numbers)};
  const start=textValue(form,'start');if(start)w.start=start;
  for(const k of Object.keys(Act.paces)){
    const v=textValue(form,k).replace('：',':');
    if(v&&!C.validPace(v))throw Error('请按 分:秒 填写'+Act.paces[k]);
    if(v)w[k]=v;
  }
  return {w:Act.validate(w),date};
}
function activityForm({date,data:w={},id='',note='',feel='',foundDate=true}){
  const editing=!!id,test=id==='@test',scan=w.source==='huawei';
  const title=editing?'编辑'+Act.sports[w.sport]:scan?'核对运动截图':'记录步行或跑步';
  const form=openSheet(title,`
    ${scan?`<div class="w-source">${I('scan',20)}<span><b>华为运动健康</b><small>${editing?'已保存核对后的数据':'原图不留存，请核对时间和数值'}</small></span></div>`:''}
    ${scan&&!foundDate?hint('没有读到运动日期，暂用所选日期，请核对。','calendar','sand'):''}
    <div class="control"><span>${editing?'运动类型':w.sport?'确认运动类型':'选择运动类型'}</span>
      ${editing?tag(Act.sports[w.sport]):chips('sport',Object.entries(Act.sports),w.sport||'')}
      ${editing?`<input type="hidden" name="sport" value="${w.sport}">`:''}</div>
    <div class="two">${input('date','日期',date,'date','required max="'+dateNow+'" min="1900-01-01"'+(editing?' readonly':''))}
    ${input('start','开始时间',w.start||'','time')}</div>
    <div class="two">${numeric('duration',watchSize.duration,w.elapsed?Math.floor(w.elapsed/60):'','1')}
    ${numeric('tail',watchSize.tail,w.elapsed?w.elapsed%60:0,'1')}</div>
    <div class="two">${['km','pace','hr','maxHR','speed'].map(k=>watchField(k,w)).join('')}</div>
    <div class="w-check" aria-live="polite"></div>
    <div class="w-details">
    ${watchMore.map(([label,keys])=>{
      const filled=keys.filter(k=>w[k]!=null);
      return `<details class="a-feedback"><summary>${label}<small>${filled.length?filled.length+' 项':'选填'}</small></summary>
        <div class="two">${keys.map(k=>watchField(k,w)).join('')}</div>
        ${keys.includes('recoveryDrop')?'<p class="caption">「降低」按手表显示单独记录，不用开始和结束心率相减。</p>':''}
        ${keys.includes('peak')?'<p class="caption">实时最快和最快整公里表示不同的统计范围。两项都与平均配速分开保存。</p>':''}
      </details>`;
    }).join('')}</div>
    ${test?'':`<div class="control"><span>体感（选填）</span>${chips('feel',[['','未填'],...feelings],feel)}</div>`}
    ${area('note','感受与备注（选填）',note,'例如，坡度、天气、呼吸和疲劳感')}
    <p class="caption">时长必填，其余数据可留空。手表数据只作对比，不据此自动加量。日统计按分钟计。</p>
    ${submit(editing?'保存修改':'确认记录',editing?button('删除','activityDelete',id,'secondary red',date):'')}`,f=>{
      const {date:d,w:data}=watchInput(f,scan?'huawei':'manual');
      const extra={note:textValue(f,'note'),feel:textValue(f,'feel')};
      if(!editing){if(!extra.note)delete extra.note;if(!extra.feel)delete extra.feel;}
      const proceed=()=>editing?saveActivity(d,data,id,extra):chooseDestination(d,data,extra);
      const issue=Act.issues(data);
      if(issue)confirmAction('再核对一下',issue+'。请检查单位和截图，确定按这些数值保存吗？',proceed,'仍然使用');
      else proceed();
    },'w-form');
  const refresh=()=>{
    const box=$('.w-check',form);box.innerHTML='';
    try{
      const {w:data,date:d}=watchInput(form,w.source||'manual');
      const guess=Act.estimate(data),issue=Act.issues(data);
      if(issue)box.innerHTML=hint(issue+'，请核对。','info','sand');
      if(Object.keys(guess).length){
        box.innerHTML+=button('按时长和距离填入 '+[guess.pace&&'配速 '+guess.pace,guess.speed&&guess.speed+' km/h'].filter(Boolean).join(' · '),'activityEstimate','','inline');
      }
      if(!editing){
        const {matches}=Act.destinations(db,d,data),r=matches.find(row=>row.rank>=2);
        if(r)box.innerHTML+=hint('当天有相似记录「'+esc(r.name)+'」。确认后可以合并，不重复累计。','calendar','blue');
      }
    }catch(_){/* Draft can be incomplete. */}
  };
  form.addEventListener('change',refresh);form.addEventListener('input',refresh);refresh();
}
function saveActivity(date,data,id,extra){
  const ok=commit(d=>Act.save(d,date,data,id,extra),{close:'all',reward:true,message:id==='@test'?'已更新原步行测试，保留其他项目':
    '已保存'+Act.sports[data.sport]+' · '+Act.timeText(data.elapsed),undo:true});
  if(ok&&page==='home'&&date!==day)goDate(date);
}
function chooseDestination(date,w,extra){
  const {matches,open}=Act.destinations(db,date,w);
  if(!matches.length&&!open.length){saveActivity(date,w,'',extra);return;}
  const locked=matches.some(t=>t.rank===4);
  openSheet(locked?'同一时间已有记录':'记到哪里',`<div class="w-card"><b>${date} · ${Act.sports[w.sport]} ${w.start||''}</b><p>${watchBrief(w)}</p></div>
    ${matches.length?`<h3>更新已有记录</h3><p class="caption">合并后只计一次。补全手表数据，保留已有的备注和其他测试。</p>
        ${matches.map(r=>row(r.test?'target':'walk',(r.rank>=3?'可能同一次 · ':'')+r.name,(r.data.start||'')+' '+watchBrief(r.data),'activityApply',r.id,r.test?'lilac':'blue')).join('')}`:''}
    ${!locked&&open.length?`<h3>完成待打卡的日程</h3>${open.map(t=>row('calendar',t.title,t.time,'activityApply',t.id)).join('')}`:''}
    ${locked?hint('起始时间和时长一致。请选择原记录，或返回核对时间。','info'):
      row('plus','单独记一条','确实是另一次运动时使用','activityApply','','sand')}`);
  currentSheet().destination={date,w,extra,matches};
}
function applyActivity(id){
  const {date,w,extra,matches}=currentSheet().destination;
  const match=matches.find(r=>r.id===id);
  if(!match)return saveActivity(date,w,id,extra);
  const copy={...match.data,...w};
  for(const k of Object.keys(copy))if(copy[k]==null)delete copy[k];
  if(match.data.source==='huawei')copy.source='huawei';
  const patch={...extra};
  if(match.note&&patch.note&&match.note!==patch.note){
    const joined=match.note+'\n'+patch.note;
    if(joined.length>500)return toast('合并后的备注超过 500 字，请返回精简');
    patch.note=joined;
  }
  const problem=Act.issues(copy);
  const proceed=()=>saveActivity(date,copy,id,patch);
  if(problem||match.rank<3)confirmAction('确认合并',problem?problem+'。请核对是否是同一次运动。':'两条记录略有不同，确定更新已有运动吗？',proceed,'合并');
  else proceed();
}
function watchCompare(records,i=0){
  const a=records[i]?.data,other=Act.comparable(records,i);
  if(!other)return '<p class="caption">积累同类且时长相近的记录后，可对照配速和平均心率。</p>';
  const b=other.data,change=[];
  if(a.pace&&b.pace){
    const diff=Act.paceSeconds(a.pace)-Act.paceSeconds(b.pace);
    change.push(diff?'每公里'+(diff>0?'慢':'快')+' '+Math.abs(diff)+' 秒':'平均配速相同');
  }else if(a.speed&&b.speed){
    const diff=a.speed-b.speed;
    change.push('平均速度'+(diff?(diff>0?'高':'低')+' '+formatted(Math.abs(diff))+' km/h':'相同'));
  }
  if(a.hr&&b.hr)change.push('平均心率'+(a.hr===b.hr?'相同':(a.hr>b.hr?'高':'低')+' '+Math.abs(a.hr-b.hr)+' 次/分'));
  return `<div class="w-compare"><small>对比 ${other.date} ${b.start||''} · ${Act.timeText(b.elapsed)}</small>
    <b>${change.join('，')}</b><small>同类运动，时长相差不超过 20%。路线和体感也会影响结果。</small></div>`;
}
function watchSummary(r){
  const w=r.data,stats=[['时长',Act.timeText(w.elapsed)],['平均配速',w.pace||'—'],['平均心率',w.hr||'—']];
  return `<div class="w-card"><div class="flex"><b>${r.date} · ${Act.sports[w.sport]} ${w.start||''}</b>
    ${tag(w.source==='huawei'?'华为截图':r.test?'体能测试':'手动记录')}</div>
    ${w.km?`<div class="w-dist"><strong>${w.km}</strong> 公里</div>`:''}
    <div class="w-stats">${stats.map(([name,v])=>`<span><small>${name}</small><b>${v}</b></span>`).join('')}</div>
    </div>`;
}
function activitySection(){
  const records=Act.list(db,dateNow,range);
  return `${sub('步行与跑步',linkBtn('记录运动','activityHub'))}<div class="card compact">
    ${row('walk',records.length?'近 '+range+' 天 · '+records.length+' 次运动':'步行与跑步记录',records.length?
      '最近 · '+Act.sports[records[0].data.sport]+' '+watchBrief(records[0].data):'导入华为截图或手动记录，比较配速和心率','activityHistory','','blue')}</div>`;
}
function activityHub(){
  openSheet('步行与跑步',row('scan','识别华为运动截图','选华为运动健康长图或数据卡片','watchScan','','blue')+
    row('walk','手动记录','选步行或跑步，填时长就能保存','activityManual')+
    row('stats','记录与对比','分开看两种运动的配速、心率和距离','activityHistory','','lilac')+
    hint('也可在相册中把截图分享给日循。请保留中文指标和数字，可裁掉地图与账号。截图只在本机识别，不保存原图。','lock'));
}
function watchHistory(sport='',days=range,key='',show=30){
  const rows=Act.list(db,dateNow,days);
  if(!sport)sport=rows[0]?.data.sport||'walk';
  const list=rows.filter(r=>r.data.sport===sport);
  const choices=watchMetrics.filter(k=>list.some(r=>r.data[k]!=null));
  if(!choices.includes(key))key=choices[0];
  const points=Act.series(list,key);
  const latest=list[0],unit=watchNames[key]?.[1];
  const format=v=>key==='pace'?Act.paceText(Math.max(0,Math.round(v))):formatted(v,1);
  const form=openSheet('步行与跑步',`<div class="flex w-mode">${segment(Object.entries(Act.sports),sport,'activitySport')}
    ${linkBtn('加一条','activityHub')}</div>
    ${segment([[7,'7 天'],[30,'30 天'],[90,'90 天'],[0,'全部']],days,'activityDays','wide')}
    ${latest?`<div class="w-summary">${watchSummary(latest)}${watchCompare(list)}</div>
      <label class="field"><span>变化趋势</span><select name="watchKey" aria-label="变化趋势">
        ${choices.map(k=>`<option value="${k}" ${key===k?'selected':''}>${watchNames[k][0]} · ${watchNames[k][1]}</option>`).join('')}</select></label>
      ${lineGraph(points,format)}
      <p class="caption">曲线每天取最后一次填过的值（${unit}）。下方保留每次运动。</p>
      <h3>全部 ${list.length} 次${Act.sports[sport]}</h3>
      ${list.slice(0,show).map(r=>button(badge('walk','blue',18)+'<span class="row-text"><b>'+r.date+' '+(r.data.start||'')+
        (r.test?' · 体能测试':'')+'</b><small>'+watchBrief(r.data)+'</small></span>'+arrow(),'activityDetails',r.id,'row',r.date)).join('')}
      ${list.length>show?button('继续查看','activityMore','','secondary block'):''}`:
      empty('walk','还没有这段时间的'+Act.sports[sport]+'记录','选择更长的时间范围，或添加运动。',button('手动记录','activityManual',sport,'primary'))}
      ${button(I('scan',18)+' 识别华为运动截图','watchScan','','scan-report')}`,null,'w-history');
  currentSheet().watchView={sport,days,key,show};
  form.onchange=()=>redrawActivity({key:textValue(form,'watchKey')});
}
function redrawActivity(change){
  const {sport,days,key,show}={...currentSheet().watchView,...change};closeSheet();watchHistory(sport,days,key,show);
}
function watchDetails(id,date){
  const list=Act.list(db,dateNow),i=list.findIndex(r=>r.id===id&&r.date===date),r=list[i];
  if(!r)return toast('没有找到这条记录');
  const w=r.data;
  const groups=[['速度与心率',['speed','maxHR']],...watchMore];
  const details=groups.map(([label,keys])=>{
    const present=keys.filter(k=>w[k]!=null);if(!present.length)return '';
    return `<section class="w-lines"><h3>${label}</h3>${present.map(k=>`<div><span>${Act.paces[k]||Act.numbers[k][0]}</span>
       <b>${w[k]} ${Act.paces[k]?'分/公里':Act.numbers[k][1]}</b></div>`).join('')}</section>`;
  }).join('');
  openSheet(Act.sports[w.sport]+'详情',watchSummary(r)+watchCompare(list,i)+
    (r.test?hint('这次运动记在体能测试里，有氧时间只计一次。','target','lilac'):'')+
    (r.note||r.feel?`<div class="w-notes">${esc([feelings.find(([k])=>k===r.feel)?.[1],r.note].filter(Boolean).join(' · '))}</div>`:'')+
    details+`<div class="bottom-actions">${button('编辑数据','activityEdit',id,'secondary grow',date)}
    ${button('查看当天','pickDay',date,'primary grow')}</div>`);
}
Object.assign(actions,{
  activityHub,watchScan,
  activityHistory(){watchHistory();},
  activitySport(sport){redrawActivity({sport,show:30});},
  activityDays(n){redrawActivity({days:Number(n),show:30});},
  activityMore(){redrawActivity({show:currentSheet().watchView.show+50});},
  activityDetails:watchDetails,
  activityManual(sport){
    const date=page==='home'&&day<=dateNow?day:dateNow;
    activityForm({date,data:{source:'manual',sport:sport||'walk',start:date===dateNow?C.stamp():''}});
  },
  activityEstimate(){
    const f=currentSheet().form,{w}=watchInput(f,'manual');
    for(const [k,v] of Object.entries(Act.estimate(w)))f.elements[k].value=v;
    f.dispatchEvent(new Event('change'));
  },
  activityApply:applyActivity,
  activityEdit(id,date){
    const r=Act.list(db,date,1).find(v=>v.id===id);
    if(r)activityForm(r);
  },
  activityDelete(id,date){
    confirmAction('删除这次运动？',id==='@test'?'只删除步行部分及其感受，其他测试项目会保留。':'只删除这条运动记录。已安排的日程将恢复待打卡。',()=>
      commit(d=>Act.remove(d,date,id),{close:'all',undo:true,message:'已删除运动记录'}),'删除',true);
  }
});
