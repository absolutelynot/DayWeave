'use strict';
function render(keep=false) {
  const before=keep ? surface.scrollTop : 0;
  if(damaged) {
    nav.innerHTML='';
    surface.innerHTML=empty('lock','本地记录暂时无法读取','已停止写入，保留原文件。请从自己的备份中恢复。',button('选择备份','import','','primary'));
    return;
  }
  const pages=[['home','今天','today'],['plan','计划','plan'],['add','添加','plus'],['records','记录','stats'],['me','我的','user']];
  nav.innerHTML=pages.map(([id,title,icon])=>id==='add' ?
    button(I(icon,27,2.2),'add','','nav-add','','添加记录或日程') :
    button(I(icon,23,id===page?2.25:1.8)+'<span>'+title+'</span>','tab',id,'nav-item'+(id===page?' selected':''))).join('');
  surface.innerHTML='<div class="page '+page+'">'+({home:homeView,plan:planView,records:recordsView,me:meView}[page])()+'</div>';
  surface.scrollTop=before;
}
function viewHeading(title,action='',subtitle='') {
  return `<header class="page-top"><div><h1>${title}</h1>${subtitle?'<p>'+esc(subtitle)+'</p>':''}</div><div class="tools">${action}</div></header>`;
}
function weekStrip(selected) {
  const marks=new Set(C.recordDays(db));
  return `<div class="week" aria-label="选择日期">${C.span(C.monday(selected),7).map(d=>{
    const label=C.weekdays[C.weekday(d)%7];
    const classes='day'+(d===selected?' chosen':'')+(d===dateNow?' current':'')+(marks.has(d)?' marked':'');
    return button(`<small>${d===dateNow?'今':label}</small><b>${Number(d.slice(8))}</b><i></i>`,'pickDay',d,classes,'',asDate(d));
  }).join('')}</div>`;
}
function taskBadge(task,size=22) {
  const [,name,tone]=C.types[task.type];
  const specific={breakfast:'cup',snack:'apple'}[task.slot] ||
    (/狗狗|遛狗/.test(task.title)?'paws':(/睡前|睡觉/.test(task.title)?'moon':''));
  return badge(specific||name,specific==='moon'?'lilac':specific==='apple'?'rose':tone,size);
}
function taskSummary(t){
  const e=t.entry;
  if(t.status==='skip') return e.note||'已跳过，不计入进度';
  if(t.type==='study')return studySummary(t);
  if(e.activity) {
    const left=DayCoach.remaining(e.activity,Date.now());
    return (left===0?'计时到点，确认实际时长':(e.activity.paused?'已暂停':'计时中')+' · 目标 '+(e.activity.duration/60)+' 分钟');
  }
  if(e.workout){
    const n=C.workoutCount(e.workout);
    return n.done+' / '+n.total+' 组'+(e.note?' · '+e.note:(n.done<n.total && t.status==='open'?' · 继续练习':''));
  }
  if(t.type==='gym'){
    const info=W.session(db,day,t);
    return info.title+' · '+chipInfo(info);
  }
  if(t.type==='weigh' && C.dayData(db,day).measure && C.dayData(db,day).measure.weight)
    return C.dayData(db,day).measure.weight+' kg · 已记录';
  if(e.plate)return (t.status==='done'?'已记 · ':'待确认 · ')+N.name(e.plate)+' · 约 '+Math.round(N.macros(e.plate).kcal)+' 千卡';
  if(t.type==='meal'&&!e.note&&!e.choice&&page==='home'&&day===dateNow){
    const idea=mealIdea(t,day);if(idea)return idea;
  }
  if(e.wear){
    const sport=Act.sports[e.wear.sport];
    return (t.type==='aerobic'&&!t.title.includes(sport)?sport+' · ':'')+watchBrief(e.wear);
  }
  if(e.minutes) return e.minutes+' 分钟'+(e.pace?' · '+e.pace+' / 公里':'')+(e.hr?' · '+e.hr+' 次/分':'');
  return [e.choice,e.note].filter(Boolean).join(' · ') || (e.foods||[]).join('、') || t.hint || C.types[t.type][0];
}
function taskRow(t,next) {
  const done=t.status==='done', skipped=t.status==='skip';
  const label=(done?'撤销打卡':skipped?'取消跳过':'完成')+' '+t.title;
  return `<div class="task ${t.status} ${next?'next':''}">
    ${button(taskBadge(t)+`<span class="task-info"><span class="task-top"><b>${esc(t.title)}</b><time>${esc(studyHeader(t))}</time></span>
      <span class="summary">${esc(taskSummary(t))}</span></span>`,'task',t.id,'task-body')}
    ${day>dateNow ? symbol('right','task','查看安排',t.id,'future') :
      button(`<span class="check">${done?I('check',17,2.6):skipped?I('minus',15):''}</span>`,'tick',t.id,'tick','',label)}
  </div>`;
}
function homeView() {
  const list=C.tasks(db,day), summary=C.count(list), now=day===dateNow, future=day>dateNow;
  const next=C.nextTask(list,now?C.stamp():'00:00');
  const label=future?'当天计划':now?'今日进度':'当天进度';
  const data=C.dayData(db,day);
  const mainDate=button(`<img src="mark.svg" alt="" width="31" height="31"><span>${C.shortDay(day)}</span>${I('down',16,2.4)}<small>${C.weekName(day)}</small>`,'calendar','','date-trigger','','选择日期，当前为'+asDate(day));
  const tools=(now?'':button('今天','now','','pill'))+symbol('calendar','calendar','日历')+
    symbol('bell','notices','提醒设置','',db.settings.notifications?'lit':'');
  const nextText=next?(next.free?'随时':future?'首项':now && next.time>=C.stamp()?'接下来':'待完成')+' · '+next.title :
     list.length ? (summary.done?'计划已收尾':'今天留白') : '添加安排';
  const cards=(filter==='open'?list.filter(t=>t.status==='open'):list);
  return `<header class="home-top">${mainDate}<div class="tools">${tools}</div></header>
    ${weekStrip(day)}
    <section class="hero">
      <span class="hero-label">${label}</span>
      <div class="score">${future?`<strong>${list.length}</strong><span> 项安排</span>`:`<strong>${summary.done}</strong><span> / ${summary.total} 项</span>`}</div>
      <div class="progress" role="progressbar" aria-label="已完成" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${summary.pct}"><i style="width:${summary.pct}%"></i></div>
      ${button(`<span>${esc(nextText)}</span>${arrow(14)}`,next?'task':list.length?'memo':'add',next?next.id:'','next-action')}
    </section>
    ${future?'':foodStrip(day)}
    ${data.test?`<div class="card compact test-teaser">${row('target','体能测试','查看数据与动作反馈','test','','lilac')}</div>`:''}
    ${sub(now?'今日日程':future?'日程预览':'当日日程',future?linkBtn('添加安排','newTask'):segment([['all','全部'],['open','待完成']],filter,'filter'))}
    <div class="task-list">${studyGroup(cards,now&&next?.id) ||
      (list.length ? empty('check','暂时没有待办','可以回看已完成和跳过的安排。',button('查看全部','filter','all','secondary')) :
        empty('calendar',day<db.settings.start?'这天还没有日程':'给这天留点空间','可以单独记录一次活动，或添加一项安排。',button('添加','add','','secondary')))}</div>
    ${summary.skipped?`<p class="caption">跳过 ${summary.skipped} 项，未计入进度</p>`:''}
    ${future?'':`<div class="card compact footer-note">${bowelDateRow(day)}${row('note','这一天的感受',data.memo||'写点什么，留给之后的自己','memo','','sand')}</div>`}
    `;
}
function planView(){
  const rules=db.routines.filter(r=>!r.extra && (!r.until || r.until>=dateNow) && r.from!==r.until)
    .sort((a,b)=>a.time.localeCompare(b.time));
  return viewHeading('我的计划',button(I('adjust',17)+' 调整计划','planPrefs','','inline'))+
   `${trainingBoard()}
    <div class="card compact guide-links">${weightSchedule()}
      ${row('bowl','点餐灵感','按偏好选午晚餐，调整份量和每日营养目标','food','','apricot')}
      ${row('book','学习安排','随时阅读，或把背单词和口语放到同一项日程下','studySetup','','blue')}
      ${row('timer','跟练设置','组数、次数或时长、休息与倒计时提醒','coachSettings')}</div>
    ${sub('重复日程',linkBtn('添加','newRoutine'))}
    <div class="card compact routine-list">${rules.map(r=>button(taskBadge(r,20)+
      `<span class="row-text"><b>${esc(r.title)}</b><small>${repeatText(r)}${r.type==='gym'&&r.template?' · '+esc(W.title(db,r.template)):''}${r.from>dateNow?' · '+C.shortDay(r.from)+'起':''}</small></span><time>${esc(studyHeader(r))}</time>${arrow()}`,'editRule',r.id,'row',r.from)).join('') ||
       empty('repeat','还没有重复日程','点击添加，设定每周重复的任务。')}</div>
    <p class="caption">单次安排请在「今天」中点选对应日期查看。</p>`;
}
function lineGraph(points,formatTick=n=>formatted(n,1)) {
  if(!points.length) return empty('stats','这段时间还没有记录','添加一次测量，开始观察变化。',button('记录测量','measureNow','','secondary'));
  const from=points[0].day,until=points[points.length-1].day;
  const values=points.map(p=>p.value), hi=Math.max(...values),lo=Math.min(...values);
  const margin=Math.max(0.5,(hi-lo)*0.18);
  const min=lo-margin, max=hi+margin;
  const days=Math.max(1,C.distance(until,from));
  const pos=points.map(p=>[points.length===1?173:43+260*C.distance(p.day,from)/days,10+105*(max-p.value)/(max-min)]);
  const pointsText=pos.map(p=>p.join(',')).join(' ');
  return `<svg class="trend" viewBox="0 0 312 141" aria-label="实测值趋势" role="img">
    <defs><linearGradient id="fill" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#5EAF89" stop-opacity=".25"/><stop offset="1" stop-color="#5EAF89" stop-opacity="0"/></linearGradient></defs>
    ${[0,.5,1].map(t=>`<text x="0" y="${14+t*105}">${formatTick(max-(max-min)*t)}</text><path d="M42 ${10+t*105}H304" stroke="#E5EAE3" stroke-dasharray="4 4"/>`).join('')}
    <polygon fill="url(#fill)" points="${pos[0][0]},115 ${pointsText} ${pos[pos.length-1][0]},115"/>
    <polyline fill="none" stroke="#187258" stroke-width="2.4" stroke-linejoin="round" points="${pointsText}"/>
    ${pos.map(([x,y])=>`<circle cx="${x}" cy="${y}" r="${pos.length>40?2:3.7}" fill="white" stroke="#187258" stroke-width="2"/>`).join('')}
    ${pos.map(([x],i)=>{const left=i?(x+pos[i-1][0])/2:32;const right=i<pos.length-1?(x+pos[i+1][0])/2:312;
      return `<rect x="${left}" y="0" width="${right-left}" height="120" fill="transparent" ${attrs('history',points[i].day)}/>`;}).join('')}
    ${points.length===1?`<text x="173" y="137" text-anchor="middle">${from.slice(5).replace('-','/')}</text>`:
      `<text x="42" y="137">${from.slice(5).replace('-','/')}</text>
       <text x="303" y="137" text-anchor="end">${until.slice(5).replace('-','/')}</text>`}
  </svg>`;
}
function historicRow(d) {
  const data=db.days[d], m=data.measure||{}, list=C.tasks(db,d), done=C.count(list).done;
  const parts=[data.test?'体能测试':'',m.weight?m.weight+' kg':data.measure?'围度与体脂':'',
    done?'完成 '+done+' 项':'',data.bowel?bowelCount(data.bowel):'',data.memo||''].filter(Boolean);
  return button(`<span class="history-date">${d.slice(5).replace('-','/')}<small>${C.weekName(d)}</small></span><span class="row-text"><b>${esc(parts.join(' · ')||'查看当天安排')}</b><small>${esc(list.filter(t=>t.status==='done').map(t=>t.title).join('、')||d)}</small></span>${arrow()}`,'history',d,'row');
}
function recordsView() {
  const days=C.recordDays(db,dateNow);
  const from=C.shift(dateNow,1-range), stats=C.stats(db,from,dateNow);
  const points=C.series(db,metric,from,dateNow,morning && metric==='weight');
  const current=points[points.length-1], delta=points.length>1?current.value-points[0].value:null;
  const [name,unit]=C.metrics[metric];
  const avg=points.length ? formatted(points.reduce((n,p)=>n+p.value,0)/points.length,2) : '—';
  return viewHeading('记录',symbol('calendar','calendar','查看日历'))+
   `${segment([[7,'近 7 天'],[30,'近 30 天'],[90,'近 90 天']],range,'range','wide')}
    <div class="card summary-card">${[[stats.days,'记录天数'],[stats.mealsDone,'饮食打卡'],[stats.minutes,'有氧分钟'],[stats.gym,'力量训练']].map(([v,l])=>`<div><b>${v}</b><small>${l}</small></div>`).join('')}</div>
    ${sub('身体变化',linkBtn('记一笔','measureNow'))}
    <div class="card chart-card">
      <div class="flex">${button(esc(name)+I('down',16),'metricPicker','','choice-btn')}
        ${metric==='weight'?segment([[1,'晨重'],[0,'全部']],morning?1:0,'morning'):''}</div>
      ${points.length?`<div class="chart-value"><strong>${formatted(current.value)}</strong><span>${unit}</span><small>${C.shortDay(current.day)} · 最近一次</small></div>`:''}
      ${lineGraph(points)}
      ${points.length?`<div class="chart-footer"><span>${points.length} 次均值 <b>${avg} ${unit}</b></span><span>首末变化 <b>${delta===null?'—':(delta>0?'+':'')+formatted(delta)+' '+(unit==='%'?'百分点':unit)}</b></span></div>
      ${linkBtn('查看 '+points.length+' 次实测值','points')}`:''}
    </div>
    <div class="card compact guide-links">
      ${row('scan','Fitdays 报告',days.find(d=>db.days[d].measure && db.days[d].measure.report)?'最近一次 · '+days.find(d=>db.days[d].measure && db.days[d].measure.report):'从报告图导入体重和身体成分','reportList','','blue')}
      ${row('photos','照片与对比','同角度并排或滑动查看','album')}
      ${row('target','体能测试',days.find(d=>db.days[d].test)?'最近一次 · '+days.find(d=>db.days[d].test):'选测 12 个项目，查看单项变化','tests','','lilac')}</div>
    ${activitySection()}
    ${foodSection()}
    ${bowelSection()}
    ${progressSection()}
    ${studySection()}
    ${sub('打卡历史',linkBtn('按日期查看','calendar'))}
    <div class="card compact">${days.slice(0,10).map(historicRow).join('') ||
      empty('calendar','从第一次打卡开始','完成日程或添加测量后，就能在这里回看。')}</div>
    ${days.length>10?button('查看更多','allHistory','10','text-button block'):''}
    <p class="caption">有氧分钟来自有时长的快走、有氧和测试记录。跳过的事项不计入完成数。</p>`;
}
function meView() {
  const s=db.settings;
  const equipment=[s.bar?'单杠':'',s.dumbbell?'哑铃':'','自重'].filter(Boolean).join('、');
  return viewHeading('我的')+`<section class="card personal"><img width="52" height="52" alt="" src="mark.svg">
      <div><h2>日循</h2><p>${esc(s.goal)}</p></div>${symbol('edit','profile','编辑目标')}</section>
    ${sub('日程与训练')}
    <div class="card compact">
    ${row('target','目标与器械',equipment,'profile')}
    ${row('bowl','每日营养目标',foodGoalLabel(),'foodGoal','','apricot')}
    ${row('apple','饮食偏好与份量','口味、回避食材、每拳米饭的大小','foodPrefs')}
    ${row('dumbbell','哑铃配重与进阶',(P.auto(db)?'自动调节已开启':'自动调节已关闭')+' · 档位与计算','equipment','','lilac')}
    ${row('timer','跟练设置','训练量、组间休息、声音与振动','coachSettings')}
    ${row('bell','日程提醒',s.notifications?(native && !native.notificationsAllowed()?'请打开系统通知权限':'已开启'):'未开启','notices','','sand')}
    ${row('scale','身体参考值',db.reference?'单独保存，不计入趋势':'可选，填写以前的测量结果','reference','','blue')}
    </div>
    ${sub('本机数据')}
    <div class="card compact">
      ${row('download','导入计划或备份','从本机选择日循 JSON 文件','import','','mint')}
      ${row('upload','导出数据备份','保存日程、测量和文字记录，不含图片','export','','blue')}
      ${row('photos','照片与报告图','对比、导出或恢复单独的图片包','album','','lilac')}
    </div>
    ${hint('打卡数据留在这台设备。卸载或换机前请导出备份，备份是含私人数据的明文文件。','lock')}
    ${sub('关于应用')}
    <div class="card compact">
    ${row('repeat','版本与更新','日循 '+appVersion()+' · GitHub Releases','releases','','lilac')}
    ${row('info','使用说明与参考资料','饮食、运动、称重与数据说明','about','','sand')}
    </div>`;
}
function openCalendar(month) {
  calendarMonth=month||day.slice(0,7)+'-01';
  const first=C.monday(calendarMonth);
  const dates=C.span(first,42), seen=new Set(C.recordDays(db));
  const content=`<div class="month-title">${symbol('left','month','上个月','-1')}<b>${calendarMonth.slice(0,4)} 年 ${Number(calendarMonth.slice(5,7))} 月</b>${symbol('right','month','下个月','1')}</div>
    <div class="month">${[1,2,3,4,5,6,0].map(n=>'<span>'+C.weekdays[n]+'</span>').join('')}
      ${dates.map(d=>button(Number(d.slice(8))+'<i></i>','pickDay',d,
      'month-day'+(d.slice(0,7)!==calendarMonth.slice(0,7)?' outside':'')+(d===dateNow?' current':'')+
      (d===day?' chosen':'')+(seen.has(d)?' marked':''),'',d)).join('')}</div>
    <div class="flex"><small>圆点表示这天有记录</small>${button('回到今天','now','','secondary')}</div>`;
  openSheet('选择日期',content);
}
function showHistory(date) {
  const data=db.days[date];
  const m=data.measure||{};
  const parts=Object.entries(C.metrics).filter(([k])=>m[k]!=null).map(([k,[n,u]])=>n+' '+m[k]+' '+u);
  openSheet(date+' '+C.weekName(date),`<div class="card compact">
    ${N.meals(db,date).length?row('bowl','饮食回顾',foodDigest(date),'foodDay',date,'apricot'):''}
    ${bowelDateRow(date)}
    ${data.test?row('target','体能测试','查看测试和体感','datedTest',date,'lilac'):''}
    ${m.report?row('scan','Fitdays 报告',m.time||date,'reportEdit',date,'blue'):''}
    ${data.measure?row('scale',m.period==='morning'?'早晨测量':'其他时段测量',parts.slice(0,5).join(' · '),'datedMeasure',date,'blue'):''}
    ${C.tasks(db,date).filter(t=>t.entry.kind).map(t=>row(C.types[t.type][1],t.title,taskSummary(t),'datedTask',t.id,C.types[t.type][2],`<small>${t.status==='skip'?'跳过':t.status==='done'?'完成':'进行中'}</small>`)).join('')}
    </div>
    ${parts.length?hint(esc(parts.filter((_,i)=>i<6).join(' · '))+(m.note?'<br>'+esc(m.note):''),'scale'):''}
    ${data.memo?hint(esc(data.memo),'note'):''}
    ${button('查看当天日程','pickDay',date,'primary block')}`);
  currentSheet().date=date;
}
Object.assign(actions,{
  reportList(){
    const dates=C.recordDays(db,dateNow).filter(d=>db.days[d].measure && db.days[d].measure.report);
    openSheet('Fitdays 报告',button(I('scan',20)+' 从报告图识别','image','report','scan-report')+
      hint('建议选择完整的中文人体成分分析长图。也可以在系统分享菜单中选日循。所有识别均在本机完成。','lock')+
      dates.map(d=>{const m=db.days[d].measure;
        return row('note',d+' '+(m.time||''),[m.weight?m.weight+' kg':'',m.fat?'体脂 '+m.fat+'%':'',m.skeletal?'骨骼肌 '+m.skeletal+' kg':''].filter(Boolean).join(' · '),'reportEdit',d,'blue');
      }).join(''));
  },
  calendar:()=>openCalendar(),
  month(v){const d=C.parse(calendarMonth); d.setMonth(d.getMonth()+Number(v)); if(!C.validDate(C.iso(d)))return; closeSheet(); openCalendar(C.iso(d));},
  range(v){range=Number(v);render(true);},
  morning(v){morning=v==='1';render(true);},
  metricPicker(){openSheet('选择指标',Object.entries(C.metrics).map(([k,[title,unit]])=>row('stats',title,unit,'metric',k,'blue',metric===k?I('check'):arrow())).join(''));},
  metric(v){metric=v;closeAll();render(true);},
  points(){
    const values=C.series(db,metric,C.shift(dateNow,1-range),dateNow,morning && metric==='weight');
    openSheet(C.metrics[metric][0]+' · 近 '+range+' 天',values.reverse().map(p=>row('scale',p.value+' '+C.metrics[metric][1],
      p.day+(db.days[p.day].measure.period==='morning'?' · 晨起':' · 其他时段'),'datedMeasure',p.day,'blue')).join(''));
  },
  history:showHistory,
  allHistory(v){const days=C.recordDays(db,dateNow), off=Number(v); if(sheets.length)closeSheet();
    openSheet('打卡历史',days.slice(off,off+30).map(historicRow).join('')+(days.length>off+30?button('继续查看','allHistory',off+30,'secondary block'):''));},
  datedTask(id){const d=currentSheet().date;goDate(d);openTask(currentTask(id));},
  datedTest(d){goDate(d);openTest(d);},
  datedMeasure(d){goDate(d);measureSheet(d);},
  measureNow(){day=dateNow;measureSheet(day);}
});
