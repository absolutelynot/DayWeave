'use strict';
const W=window.DayProgram,G=window.DayGrowth;
let weekShift=0,templateTab='suggest';
const workoutFeel=[['easy','轻松'],['fine','一般'],['hard','吃力'],['pain','不适']];
const scoreName=n=>['暂无','轻量','基础','巩固','挑战','进阶'][n];
const focusNames=p=>p.focus.length?p.focus.join('、'):'全身均衡';
const chipInfo=info=>info.exs.length?info.exs.length+' 动作 · '+info.sets+' 组 · 约 '+info.minutes+' 分钟':'暂无可练动作';
const moveNames=exs=>exs.map(e=>Moves.get(e.id).name).join('、');
function rankArt(){
  return `<svg class="rank-art" viewBox="0 0 178 114" fill="none" aria-hidden="true">
   <circle cx="115" cy="55" r="40" fill="#F4D97B" opacity=".19"/>
   <circle cx="115" cy="55" r="32" fill="#FBDD87"/>
   <path d="M4 91 33 57 50 71 76 40 105 76 140 46 180 90V115H4" fill="#72B39A"/>
   <path d="M52 70 76 40 91 58 82 55 78 61 73 54 67 62 65 57" fill="#DEF1D9"/>
   <path d="M0 110 45 78 76 94 117 51 140 79 151 68 180 94V115H0" fill="#419076"/>
   <path d="m88 81 29-30 18 23-13-7-5 6-6-9-8 11-2-4" fill="#D9F0D6"/>
   <path d="M114 55V23" stroke="#FFF8D8" stroke-width="2.2" stroke-linecap="round"/>
   <path d="M115 24Q124 19 131 24T146 23L142 32 146 39Q139 44 130 39T115 39Z" fill="#FF9260"/>
   <path d="M3 115Q20 89 42 95T96 92Q139 70 181 82V115Z" fill="#246A57"/>
   <path d="M45 116Q46 103 81 100T104 82Q101 77 116 69" stroke="#FAD99B" stroke-width="2.4" stroke-linecap="round" stroke-dasharray="3 5"/>
   <g fill="#FFF0B5"><circle cx="80" cy="100" r="3.5"/><circle cx="105" cy="87" r="3"/>
    <path d="m67 13 2 7 7 2-7 2-2 7-2-7-7-2 7-2Z"/><circle cx="87" cy="11" r="1.6"/>
    <path d="m153 46 1.6 5.5L160 53l-5.4 1.5L153 60l-1.5-5.5L146 53l5.5-1.5Z"/></g>
   <path d="M31 110V88h-7l10-16 10 16h-6v23m107 3V88h-7l10-18 10 18h-7v26m6 0V97h-5l8-14 8 14h-5v17" fill="#134F43"/>
  </svg>`;
}
function rankMark(level){
  return `<svg viewBox="0 0 52 59" class="rank-mark" role="img" aria-label="成长等级 ${level}">
   <path d="M26 2 49 11V29Q47 46 26 57 5 46 3 29V11Z" fill="#F8D783" stroke="#FFEDB2" stroke-width="1.8"/>
   <path d="m26 7 18 7v15Q43 42 26 51 9 42 8 29V14Z" fill="#205E50"/>
   <path d="m26 10 1.6 4.5 4.5.1-3.6 2.9 1.3 4.1-3.8-2.5-3.8 2.5 1.3-4.1-3.6-2.9 4.5-.1Z" fill="#FFE59B"/>
   <text x="26" y="40" text-anchor="middle" font-size="${level>=1000?10:level>=100?13:21}" font-weight="800" fill="#FFF4D3">${level}</text></svg>`;
}
function rankPanel(p,details=false){
  const score=p.capped?'满级 · 继续积累':p.blocked?'经验已够 · 查看能力条件':'差 '+p.remaining+' XP · '+p.nextName;
  const inner=`${p.region.id?`<div class="rank-land">${GrowthArt.scene(p.region)}</div>`:rankArt()}<div class="rank-head">${rankMark(p.level)}<div><small>成长等级 · Lv.${p.level} / 30</small>
    <strong>${p.name}${details?'':arrow(16)}</strong></div></div>
    <div class="rank-score"><b>${p.capped?p.xp:p.current+' / '+p.next} XP</b><span>${score}</span></div>
    <div class="rank-rail"><i style="width:${p.percent}%"></i></div>
    <div class="rank-totals"><span>本周 +${p.thisWeek} XP</span><span>训练 ${p.days} 天</span><span>${I('flag',14)} 徽章 ${p.awards}/${p.medals.length}</span></div>`;
  const style=`style="--land:${p.region.base};--sky:${p.region.mid}"`;
  if(details)return `<div class="rank-panel" ${style}>${inner}</div>`;
  return `<div class="rank-card" ${style}>${button(inner,'levelBook','','rank-panel','','查看等级、经验和徽章')}
    <div class="rank-shortcuts">${button(I('flag',15)+' 等级路线'+arrow(14),'levelBook','path')}
      ${button(I('target',15)+' 徽章册'+arrow(14),'levelBook','shelf')}</div></div>`;
}
function bodyStatus(p){
  const stat=(label,data,unit)=>`<div><small>${label}${data?' · '+C.shortDay(data.day):''}</small>
    <b>${data?formatted(data.value)+' '+unit:'未记录'}</b><span>${data?.delta!=null?
      '较上次 '+(data.delta>0?'+':'')+formatted(data.delta)+(unit==='%'?' 个百分点':' kg'):'等待下一周测量'}</span></div>`;
  return `<div class="rank-physical">${stat('晨重',p.body.weight,'kg')}${stat('晨起体脂率',p.body.fat,'%')}</div>`;
}
function weekRunItem(row,next=false){
  const {date,t,info,recovery}=row;
  const frozen=t.entry.workout,skip=t.status==='skip';
  const status=recovery?'恢复':skip?'跳过':t.status==='done'?'完成':frozen?'继续':date===dateNow?'今天':date<dateNow?'未练':next?'下次':'';
  const label=recovery?'主动恢复':info.title;
  const nativeSession=t.entry.adHoc||t.entry.singleLog;
  return `<div class="week-session">
     ${button(`<div class="week-stamp"><b>${C.weekName(date)}</b><small>${t.time}</small></div>
     <div class="ws-label"><div><b>${esc(label)}</b>${status?tag(status,status==='恢复'||skip?'sand':'mint'):''}</div>
      <small>${recovery?'原定 '+esc(info.title)+' · 可轻松活动':frozen?C.workoutCount(info.exs).done+' / '+info.sets+' 组 · 已保存清单':
        nativeSession?'自主练习':chipInfo(info)}</small></div>`,'weekSession',date,'week-primary',t.id)}
     ${!frozen&&!skip&&!recovery&&!nativeSession&&date>=dateNow?
        button('更换','swapDay',date,'swap-link',t.id,'仅更换当天模板'):button(arrow(),'weekSession',date,'swap-link',t.id,'查看详情')}
  </div>`;
}
function trainingBoard(){
  const prefs=W.preferences(db),p=G.profile(db,dateNow);
  const wk=W.week(db,C.shift(dateNow,weekShift*7)),next=W.next(db,dateNow);
  const sessions=wk.flatMap(x=>x.sessions);
  const planned=sessions.filter(x=>!x.recovery&&!x.t.entry.adHoc&&!x.t.entry.singleLog&&x.t.status!=='skip');
  const total=planned.length,completed=planned.filter(x=>x.t.status==='done').length;
  const training=planned.flatMap(x=>x.info.exs);
  const level=W.intensity(total||weekShift?training:next?.info.exs||[]);
  const title=weekShift===0?'本周训练':weekShift===1?'下周训练':weekShift===-1?'上周训练':'周计划';
  const strip=wk.map(({date,tasks,sessions})=>{
    const r=sessions.find(s=>s.t.status==='done')||sessions[0];
    const other=tasks.find(t=>t.type==='aerobic')||tasks[0];
    const has=r||other,done=(r?.t||other)?.status==='done';
    const name=done?'check':r?.recovery?'wind':r?'dumbbell':other?C.types[other.type][1]:'minus';
    const cls=done?'won':r&&!r.recovery?'work':'';
    return button(`<span>${C.weekdays[C.weekday(date)%7]}</span><b>${Number(date.slice(-2))}</b><i>${I(name,has?16:12)}</i>`,
      'pickDay',date,'week-cell '+cls+(date===dateNow?' current':''),'',asDate(date)+' '+tasks.map(t=>t.title).join(' '));
  }).join('');
  const extra=weekShift===0&&next&&!sessions.some(s=>s.date===next.date&&s.t.id===next.t.id);
  return `${rankPanel(p)}
   ${button(`${I('adjust',18)}<b>${prefs.minutes} 分钟</b><span>${esc(focusNames(prefs))}</span>${arrow(15)}`,'planPrefs','','goal-brief','','修改训练目标和时间')}
   ${sub(title,linkBtn('调整周计划','editWeek'))}
   <div class="card week-board">
    <div class="week-head">${button(I('left',18),'shiftTrainingWeek','-1','week-arrow','','上一周')}
      ${button(C.shortDay(wk[0].date)+' – '+C.shortDay(wk[6].date)+(weekShift?' · 回本周':''),'shiftTrainingWeek','0','week-date')}
      ${button(I('right',18),'shiftTrainingWeek','1','week-arrow','','下一周')}</div>
    <div class="week-track">${strip}</div>
    <div class="week-meta"><span>${total?'计划完成 <b>'+completed+' / '+total+'</b>':sessions.some(s=>s.recovery)?'按恢复状态调整':'本周无固定力量课'}</span>${level?
      button(`${extra&&!total?'下次':'计划'}难度 <b>Lv.${level} · ${scoreName(level)}</b>${I('info',14)}`,'levelBook','points','grade'):'恢复与活动'}</div>
    ${sessions.map(s=>weekRunItem(s)).join('')}
    ${!sessions.length&&!extra?`<p class="caption">这周没有安排力量训练，可用「调整周计划」选训练日。</p>`:''}
    ${extra?`<div class="future-line">下一次 · ${C.shortDay(next.date)}</div>${weekRunItem(next,true)}`:''}
    <div class="board-buttons">${button(I('plan',17)+' 我的模板','allTemplates','mine','secondary grow')+
      button(I('play',17)+' 临时练','quickChoice','','primary grow')}</div>
   </div>
   ${templateShelf(prefs)}
   <div class="card compact guide-links">
    ${row('dumbbell','动作库','按部位和器械查找 '+Moves.ids.length+' 个动作','catalog','','lilac')}
    ${row('adjust',db.settings.dumbbell?'哑铃配重与进阶':'开启哑铃训练',gearSummary(),'equipment','','mint')}
    ${row('target','目标与器械',W.kitName(db)+' · 第 '+C.trainingWeek(db,dateNow)+' 周 · '+C.phase(db,dateNow)[0],'profile')}
    ${row('leaf','训练建议','动作、快走与恢复','guide')}</div>`;
}
function gearSummary(){
  const m=P.opts(db);
  if(db.settings.dumbbell)return m.weights?.length?'已确认 '+m.weights.length+' 个单只档位':'记录单只含杆重量，确认可用档位';
  return (m.kit||'可调哑铃')+' · '+(m.eta&&m.eta>dateNow?'预计 '+C.shortDay(m.eta)+' 到货':'收到后启用');
}
function rewardSummary(before,after,message){
  const a=G.profile(before,dateNow),b=G.profile(after,dateNow),diff=b.xp-a.xp;
  const known=new Set(a.medals.filter(m=>m.earned).map(m=>m.id));
  const medals=b.medals.filter(m=>m.earned&&!known.has(m.id));
  if(!medals.length&&diff<=0)return {text:message};
  const parts=[];
  if(b.level>a.level)parts.push('升级到 Lv.'+b.level+' '+b.name);
  if(diff>0)parts.push('+'+diff+' XP');
  if(medals.length)parts.push(medals.length===1?'点亮「'+medals[0].name+'」':'点亮 '+medals.length+' 枚徽章');
  else if(b.level===a.level)parts.push(b.capped?'满级后继续积累':b.blocked?'经验已够，查看能力条件':'离升级还差 '+b.remaining+' XP');
  return {text:parts.join(' · '),tab:medals.length?'shelf':b.level>a.level||b.blocked?'path':'',ids:medals.map(m=>m.id)};
}

function showPlan(date,key,taskId=''){
  const d=C.validDate(date)?date:dateNow;
  const t=taskId?C.tasks(db,d).find(x=>x.id===taskId):null;
  const info=t?W.session(db,d,t):W.compose(db,d,key||'auto');
  const model=W.lookup(db,info.key),moves=info.exs;
  const isPaused=t?.type==='rest',today=t&&d===dateNow;
  const missing=info.missing.map(id=>Moves.get(id).name);
  const eligible=!!(t&&!t.entry.workout&&t.status==='open'&&d>=dateNow&&!isPaused);
  openSheet(t?'训练安排':'模板详情',`
    <div class="plan-detail-head"><div class="flex">
      <small>${t?asDate(d)+' · '+t.time:model?'我的模板':info.recommended?'推荐模板':'训练清单'}</small>
      ${tag(info.difficulty?'难度 Lv.'+info.difficulty+' · '+scoreName(info.difficulty):'暂无可练动作','mint')}</div>
      <h2>${esc(info.title)}</h2>
      <p>${esc(chipInfo(info))}</p><div class="detail-parts">${info.groups.map(g=>tag(g)).join('')}</div>
    </div>
    ${isPaused?hint('昨天有力量练习或不适反馈，今天安排恢复。下方仅供了解原计划。','wind','sand'):''}
    ${info.recommended?hint('按'+esc(focusNames(W.preferences(db)))+'、'+info.limit+' 分钟与'+esc(info.kit)+'挑选。组数和负重参考你的测试、近期表现与感受。','target'):''}
    ${info.over?hint('按当前休息与目标估算，超过预期时长。可减少动作或调整训练时间。','clock','sand'):''}
    ${missing.length?hint('器械未启用，已排除'+esc(missing.join('、'))+'。请在「目标与器械」确认后再练。','dumbbell','sand'):''}
    ${info.blocked.map(v=>row('wind',Moves.get(v.id).name+' · 暂缓',v.reason,'reviewPain',v.id,'sand')).join('')}
    ${!t&&model?`<div class="board-buttons">${button('编辑模板','editMyTemplate',model.id,'secondary grow')+button('复制','copyTemplate',model.id,'secondary')+button('删除','deleteTemplate',model.id,'inline red')}</div>`:
        !info.snapshot&&moves.length?button(I('plus',16)+' 另存为我的模板','saveShown','','inline block'):''}
    <div class="board-buttons">
      ${eligible?button('只换这次','swapDay',d,'secondary grow',taskId):!t?button('排进每周','assignTemplate',info.key,'secondary grow'):''}
      ${isPaused?button('查看恢复日','pickDay',d,'primary grow'):today&&moves.length?
        button(I('play',17)+' 进入训练','goWorkout',d,'primary grow',taskId):
        t?button('调整周计划','editWeek','','primary grow'):
        moves.length?button(I('play',17)+' 现在练','runTemplate',info.key,'primary grow'):button('启用器械','profile','','primary grow')}
    </div>
    ${moves.length?`<div class="flex template-head"><b>按跟练顺序</b>${linkBtn('跟练设置','coachSettings')}</div>
     <div class="sequence-list">${moves.map((e,i)=>button(`<em>${C.pad(i+1)}</em><span>${Moves.get(e.id).name}</span><b>${esc(lineOf(e))}</b>${arrow(14)}`,'helpEx',e.id,'sequence-row')).join('')}</div>
     <p class="caption">时长包含预估热身、动作和组间休息。每次开练前按最新记录刷新目标。</p>
     ${sub('按部位查看图解')}
     ${filterBar()}<div id="preview-list"></div>`:hint('目前没有可练动作。可以切换模板或检查器械和恢复情况。','leaf')}
    ${!t&&['a','b','home','extra'].includes(info.key)?button('调整原清单','manageList',info.key,'secondary block',d):''}`);
  const v=currentSheet();
  v.viewPlan={d,key:info.key,info,taskId};
  if(!moves.length)return;
  const paint=()=>{
    $('#preview-list',v.el).innerHTML=byMuscle(v,moves.map(ex=>ex.id),id=>{
      const ex=moves.find(e=>e.id===id);
      return `<section class="preview-ex"><div class="flex"><b>${Moves.get(id).name}</b>${linkBtn('进步','progressFor',id)}</div>
        ${muscleTags(id)}<div class="target-text">${esc(lineOf(ex))}</div>${cueLine(ex)}
        ${button(poseArt(id),'helpEx',id,'pose-link','','查看动作说明')}
        <p>${esc(Moves.get(id).cue)}</p></section>`;
    });
  };
  wireSearch(v,paint);paint();
}
function upcomingMove(id){
  const next=W.nextForMove(db,C.shift(dateNow,1),id);
  const plan=next?next.ex:P.suggest(db,C.shift(dateNow,1),coach.settings(db),'quick',[id])[0];
  if(plan.blocked)return '';
  const ex=next?next.ex:P.makeExercise(plan),limits=P.threshold(db,id);
  return `<div class="next-dose"><small>${next?'下次计划 · '+asDate(next.date)+' · '+esc(next.title):'下次自主练习'} · ${planChange[plan.change]||'保持'}</small>
    <b>${esc(lineOf(ex))}</b><p>${esc(plan.reason)}</p>
    ${P.auto(db)&&!['fixed','ease'].includes(plan.change)?`<p>同样的训练量，轻松时至少 ${limits.easy} 天，一般时 ${limits.fine} 天再考虑进阶。</p>`:''}</div>`;
}
Object.assign(actions,{
  shiftTrainingWeek(v){weekShift=v==='0'?0:C.bound(weekShift+Number(v),-52,52);render(true);},
  weekSession(d,id){
    const t=C.tasks(db,d).find(x=>x.id===id);
    if(!t)return toast('该日程已更改');
    if(t.entry.workout||t.status==='skip'){goDate(d);openTask(currentTask(id));return;}
    showPlan(d,'auto',id);
  },
  goWorkout(d,id){goDate(d);openTask(currentTask(id));},
  preview(d,id){
    const next=C.validDate(d)?null:W.next(db,dateNow);
    showPlan(next?.date||d||dateNow,'auto',id||next?.t.id);
  },
  templateDetails:(key,d)=>showPlan(C.validDate(d)?d:dateNow,key)
});
