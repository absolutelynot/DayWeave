/* Local, deterministic weekly planning. Calendar rules store references, saved sessions store their own exercise snapshots. */
(function(root){
  'use strict';
  const C=typeof module==='undefined'?root.DayCore:require('./core.js');
  const P=typeof module==='undefined'?root.DayStrength:require('./strength.js');
  const M=typeof module==='undefined'?root.DayMoves:require('./moves.js');
  const prefs=d=>d.settings.program||{};
  const setup=d=>d.settings.program||(d.settings.program={});
  const library=d=>prefs(d).templates||[];
  const lookup=(d,key)=>library(d).find(item=>item.id===key);
  const regular=r=>r.type==='gym'&&!r.extra&&r.until!==r.from&&(!r.every||r.every===1);
  const suggested=['flowA','flowB','focus','light'];
  const choices=['auto',...suggested,...Object.keys(P.titles)];
  const config=d=>d.settings.coach||{rest:90,custom:{}};
  const normalizeName=s=>s.trim().replace(/\s+/g,' ').toLowerCase();
  const weekdays=[1,2,3,4,5,6,7];
  const kitName=d=>d.settings.dumbbell?(d.settings.bar?'哑铃、单杠与自重':'哑铃与自重'):d.settings.bar?'单杠与自重':'自重';
  function preferences(d){
    const p=prefs(d);
    let minutes=p.minutes;
    if(!minutes){
      const r=d.routines.find(regular);
      const match=r?.hint.match(/(\d{1,2})\s*(?:[–\-~至到—]\s*(\d{1,2}))?\s*分钟/);
      minutes=match?Math.round((Number(match[1])+Number(match[2]||match[1]))/2):35;
    }
    const targets=[['背部',/背|体态|引体/],['肩部',/肩/],['核心',/核心|腹|腰/],['胸部',/胸|俯卧撑/],['手臂',/上臂|手臂|二头|三头/],['臀腿',/臀|腿|下肢/]];
    const focus=p.focus||targets.filter(([,re])=>re.test(d.settings.goal)).map(([group])=>group).slice(0,3);
    return {minutes:C.bound(minutes,10,90),focus,slow:!!p.slow};
  }
  function nextWeekday(day,w){
    return C.shift(day,(w-C.weekday(day)+7)%7);
  }
  function calendar(d,from){
    const sample=d.routines.find(r=>regular(r)&&(!r.until||r.until>=from));
    return weekdays.map(w=>{
      const date=nextWeekday(from,w),rules=C.routinesFor(d,date).filter(regular);
      const r=rules[0];
      return {w,date,enabled:!!r,time:(r||sample)?.time||'20:30',key:r?.template||'auto',
        id:r?.id||'',count:rules.length,alert:r?r.alert!==false:sample?!!sample.alert:true};
    });
  }
  function saveCalendar(d,from,slots){
    if(!C.validDate(from)||slots.length!==7||new Set(slots.map(s=>s.w)).size!==7)throw new Error('请核对七天的安排');
    const current=calendar(d,from),change=new Map();
    const fresh=[];
    for(const s of slots){
      const existing=current.find(t=>t.w===s.w);
      if(!existing||!C.validTime(s.time)||(!choices.includes(s.key)&&!lookup(d,s.key)))throw new Error('训练时间或模板有误');
      if(s.enabled===existing.enabled&&(!s.enabled||(s.key===existing.key&&s.time===existing.time&&s.alert===existing.alert)))continue;
      const r=d.routines.find(r=>regular(r)&&r.id===existing.id&&C.matches(r,existing.date));
      if(r){
        if(!change.has(r))change.set(r,[]);
        change.get(r).push(s);
      }else if(s.enabled)fresh.push(s);
    }
    // Split only the selected weekdays, preserving original ids for started sessions and unrelated rules.
    for(const [r,changed] of change){
      const effective=r.from>from?r.from:from,previousEnd=r.until;
      const children=r.days.split('').map(num=>{
        const s=changed.find(c=>String(c.w)===num);
        if(s&&!s.enabled)return null;
        const copy={...r,from:effective,days:num};
        if(s){copy.time=s.time;copy.template=s.key;copy.alert=s.alert;}
        if(copy.until&&nextWeekday(effective,Number(num))>copy.until)return null;
        return copy;
      }).filter(Boolean);
      if(r.from<effective)r.until=C.shift(effective,-1);
      else d.routines.splice(d.routines.indexOf(r),1);
      const prefer=children.find(c=>c.days===String(C.weekday(from)))||children[0];
      for(const item of children){
        if(item!==prefer)item.id=C.uid();
        d.routines.push(item);
      }
      // A future one-time swap follows its weekday even if that weekday has just acquired a new id.
      for(const [date,record] of Object.entries(d.days)){
        if(date<effective||!record.swaps?.[r.id]||!r.days.includes(String(C.weekday(date)))||
           (previousEnd&&date>previousEnd))continue;
        const child=children.find(c=>C.matches(c,date));
        if(child?.id===r.id)continue;
        if(child)record.swaps[child.id]=record.swaps[r.id];
        delete record.swaps[r.id];
        if(!Object.keys(record.swaps).length)delete record.swaps;
      }
    }
    for(const s of fresh){
      d.routines.push({id:C.uid(),from,type:'gym',title:'力量训练',time:s.time,days:String(s.w),
        hint:'按周计划练习',template:s.key,alert:s.alert});
    }
    if(change.size||fresh.length)setup(d).managed=true;
  }
  // A deliberate starting dose takes effect once. Changing a name, order or rest time
  // must not reset the streak or suppress more recent feedback.
  function markStarts(d,day,item,previous){
    if(!item.base)return;
    for(const [id,p] of Object.entries(item.base)){
      const prior=previous?.base?.[id];
      const natural=M.get(id).unit.startsWith('秒')?'time':'count';
      const dose=['sets','goal','kg'];
      if(p.fixed||(!dose.some(k=>p[k]!=null)&&(p.mode||natural)===natural))continue;
      if(prior&&!prior.fixed&&dose.every(k=>prior[k]===p[k])&&(p.mode||natural)===(prior.mode||natural)){
        if(prior.since)p.since=prior.since;
        if(prior.after)p.after=prior.after;
        continue;
      }
      p.since=day;
      const earlier=Object.entries(C.entries(d,day)).filter(([,e])=>e.kind==='gym'&&e.status==='done'&&
        e.workout?.some(ex=>ex.id===id&&ex.sets.some(s=>s.done&&!s.skip)));
      if(earlier.length)p.after=earlier[earlier.length-1][0];else delete p.after;
    }
  }
  function putTemplate(d,template,day){
    const item=C.clone(template);
    item.name=item.name.trim();
    if(!item.name||item.name.length>28)throw new Error('模板名称需填写 1–28 个字');
    const list=library(d).slice();
    if(list.some(t=>t.id!==item.id&&normalizeName(t.name)===normalizeName(item.name)))throw new Error('这个模板名已在使用，请换一个');
    const index=list.findIndex(t=>t.id===item.id);
    if(day)markStarts(d,day,item,list[index]);
    if(index<0){
      if(list.length>=80)throw new Error('最多保存 80 份自定义模板');
      list.push(item);
    }else list[index]=item;
    setup(d).templates=list;
  }
  function removeTemplate(d,id){
    setup(d).templates=library(d).filter(t=>t.id!==id);
    for(const r of d.routines)if(r.template===id)delete r.template;
    for(const item of Object.values(d.days)){
      if(!item.swaps)continue;
      for(const key of Object.keys(item.swaps))if(item.swaps[key]===id)delete item.swaps[key];
      if(!Object.keys(item.swaps).length)delete item.swaps;
    }
  }
  function setSwap(d,date,taskId,key){
    const t=C.tasks(d,date).find(r=>r.id===taskId);
    if(key&&!choices.includes(key)&&!lookup(d,key))throw new Error('没有找到这份模板');
    if(!t||t.entry.workout||t.status!=='open'||t.archived||!C.routinesFor(d,date).some(r=>r.type==='gym'&&r.id===taskId))
      throw new Error('本次训练已经开始或已更改，请调整之后的安排');
    const item=C.ensureDay(d,date);
    if(!item.swaps)item.swaps={};
    if(key) item.swaps[taskId]=key;else delete item.swaps[taskId];
    if(!Object.keys(item.swaps).length)delete item.swaps;
  }
  function autoKey(d,day,t){
    if(t?.extra)return 'extra';
    const prior=P.rotation(d,day);
    if(P.opts(d).lists?.[prior])return prior;
    const list=C.span(C.monday(day),7).filter(date=>C.routinesFor(d,date).some(regular));
    const n=list.indexOf(day);
    if(n>=2)return 'light';
    if(list.length===1)return C.trainingWeek(d,day)%2?'flowA':'flowB';
    return n===1?'flowB':'flowA';
  }
  function assigned(d,day,t){
    if(!t)return 'auto';
    return C.dayData(d,day).swaps?.[t.id]||t.template||(t.extra?'extra':'auto');
  }
  function title(d,key){
    const focus=preferences(d).focus;
    const names={auto:'按目标推荐',flowA:'全身 A · 推与蹲',flowB:'全身 B · 拉与髋',
      focus:(focus.length?focus.join('、'):'全身')+'专项',light:'轻量巩固',...P.titles};
    return lookup(d,key)?.name||names[key]||names.auto;
  }
  function estimatedSeconds(items){
    if(!items.length)return 0;
    let sec=300,rest=0;
    for(const ex of items){
      for(const set of ex.sets){
        const side=ex.unit.endsWith('/侧');
        const time=ex.unit.startsWith('秒')?1:3;
        sec+=set.reps*time*(side?2:1)+(side?5:0);
        rest=ex.rest??90;sec+=rest;
      }
    }
    return sec-rest+Math.max(0,items.length-1)*20;
  }
  const estimate=items=>Math.ceil(estimatedSeconds(items)/60);
  function intensity(items){
    if(!items.length)return 0;
    const points=items.map(ex=>{
      const m=M.get(ex.id),time=ex.unit.startsWith('秒');
      const base=time===m.unit.startsWith('秒')?m.start:time?20:8;
      const done=ex.sets.reduce((n,s)=>n+s.reps,0),count=ex.sets.length;
      return Math.min(5,1+Number(m.difficulty==='进阶')+Number(done>=base*2)+Number(count>=3)+Number(done>=base*3.5));
    });
    return C.bound(Math.round(points.reduce((n,p)=>n+p,0)/points.length),1,5);
  }
  function brief(exercises){
    return {groups:[...new Set(exercises.map(e=>M.get(e.id).group))],minutes:estimate(exercises),
      sets:C.workoutCount(exercises).total,difficulty:intensity(exercises)};
  }
  // Pick safe candidates first. A and B alternate emphasis, the focus session puts requested regions first.
  function candidates(d,day,key){
    const t=C.baseline(d,day),load=d.settings.dumbbell,profile=preferences(d);
    const model={...d,settings:{...d.settings,dumbbell:false,strength:{...P.opts(d),lists:{}}}};
    const initial=P.template(model,day,'home');
    const has=id=>initial.includes(id);
    const choices={
      '背部':[has('pull')?'pull':'',load?'row':'prone','prone'],
      '胸部':[load&&t.push!==0?'floor':'',has('push')?'push':'incline', 'incline'],
      '肩部':[load?'lateral':'wallslide','wallslide'],
      '臀腿':[has('squat')&&load?'goblet':'',has('squat')?'squat':'',has('bridge')?'bridge':'',
        has('bridge')&&!t.unstable&&!t.backTired?(load?'hinge':'hipfold'):'','heel'],
      '手臂':[load?'curl':'closewall',load?'hammer':'','closewall'],
      '核心':[has('plank')?'plank':'','deadbug','bird']
    };
    const unique=list=>[...new Set(list.filter(id=>id&&P.canUse(d,id)))];
    const groups=Object.fromEntries(M.groups.map(g=>[g,unique(choices[g])]));
    const push=has('push')?'push':'incline',pull=has('pull')?'pull':'',horizontal=load?'row':'prone';
    const hip=has('bridge')?(t.backTired||t.unstable?'bridge':load?'hinge':'hipfold'):'';
    const focus=profile.focus.length?profile.focus:['背部','胸部','臀腿','核心'];
    const arm=groups['手臂'][0],shoulder=groups['肩部'][0],core=groups['核心'][0],leg=groups['臀腿'][0];
    const prioritized=focus.map(name=>{
      if(key==='flowB'&&name==='核心')return 'deadbug';
      if(key==='flowB'&&name==='臀腿')return hip||leg;
      if(key==='flowB'&&name==='胸部')return push;
      if(key==='flowB'&&name==='背部')return horizontal;
      if(key==='flowB'&&name==='肩部')return 'wallslide';
      return groups[name][0];
    });
    if(key==='focus'){
      const extra=focus.map(name=>groups[name][1]).filter(id=>id&&!(t.unstable&&id==='hipfold'));
      return unique([...prioritized,...extra]);
    }
    if(key==='light')return unique(['wallslide','bird','prone','heel','deadbug']);
    const a=[pull,leg,groups['胸部'][0],horizontal,shoulder,has('bridge')?'bridge':'',core,arm];
    const b=[pull,hip,push,horizontal,has('squat')?'squat':'',arm,'deadbug','wallslide'];
    const order=key==='flowA'?a:b;
    const top=profile.focus.length?prioritized:[];
    return unique([...top,...order,...groups['核心'],...groups['背部']]);
  }
  function customConfig(d,record){
    const cfg=config(d);
    if(!record?.base)return cfg;
    const custom={...cfg.custom};
    for(const [id,values] of Object.entries(record.base)){
      const old=custom[id]||{};
      // Keep an explicit global lock in effect even when switching templates.
      if(old.fixed??(old.goal!=null||old.kg!=null||old.sets!=null))continue;
      custom[id]={...old,...values,fixed:!!values.fixed};
    }
    return {...cfg,custom};
  }
  function compose(d,day,requested='auto',options={}){
    const key=requested==='auto'?autoKey(d,day,options.task):requested;
    const item=lookup(d,key),rec=suggested.includes(key),pref=preferences(d);
    const ids=item?item.ids:rec?candidates(d,day,key):P.template(d,day,key);
    const cfg=customConfig(d,item);
    const missing=ids.filter(id=>!P.canUse(d,id));
    const enabled=options.all?ids:ids.filter(id=>!missing.includes(id));
    const limited=key==='light'||key==='extra';
    const plans=P.suggest(d,day,cfg,limited?'extra':key,enabled);
    const blocked=plans.filter(p=>p.blocked);
    const available=plans.filter(p=>!p.blocked);
    const selected=[];
    const cap=key==='focus'?6:key==='light'?4:pref.minutes>=50?8:7;
    const limit=limited?Math.min(pref.minutes,20):pref.minutes;
    for(const plan of available){
      if(rec&&selected.length>=cap)break;
      const ex=P.makeExercise(plan);
      if(!rec||estimate([...selected,ex])<=limit)selected.push(ex);
    }
    if(rec&&!selected.length&&available.length){
      const shortest=available.map(P.makeExercise).sort((a,b)=>estimate([a])-estimate([b]))[0];
      selected.push(shortest);
    }
    if(rec&&key!=='focus'&&key!=='light'){
      // Keep the major lifts ahead of accessories while preserving focus selection for short sessions.
      const sequence=key==='flowA'?['pull','goblet','squat','floor','push','incline','row','prone','bridge']:
        ['pull','hinge','hipfold','bridge','push','incline','row','prone','squat'];
      const order=ex=>sequence.includes(ex.id)?sequence.indexOf(ex.id):M.get(ex.id).group==='核心'?100:80;
      selected.sort((a,b)=>order(a)-order(b));
    }
    const stats=brief(selected);
    return {key,requested,id:item?.id,title:title(d,key),ids:ids.slice(),exs:selected,
      missing,blocked,...stats,limit,recommended:rec,focus:pref.focus,over:stats.minutes>limit,kit:kitName(d)};
  }
  function session(d,day,t){
    if(t?.entry?.workout){
      const exs=C.clone(t.entry.workout);
      return {title:t.entry.title,exs,ids:exs.map(e=>e.id),snapshot:true,blocked:[],missing:[],...brief(exs)};
    }
    return compose(d,day,assigned(d,day,t),{task:t});
  }
  function week(d,from){
    return C.span(C.monday(from),7).map(date=>{
      const active=C.routinesFor(d,date);
      const tasks=C.tasks(d,date).filter(t=>['gym','rest','walk','aerobic'].includes(t.type));
      const sessions=tasks.filter(t=>t.type==='gym'||(t.type==='rest'&&active.some(r=>r.id===t.id&&r.type==='gym')))
        .map(t=>{
          const rule=active.find(r=>r.id===t.id);
          return {date,t,rule,recovery:t.type==='rest',info:session(d,date,t)};
        });
      return {date,tasks,sessions};
    });
  }
  function nextForMove(d,from,id){
    for(const date of C.span(from,14)){
      if(!C.routinesFor(d,date).some(r=>r.type==='gym'))continue;
      for(const t of C.tasks(d,date)){
        if(t.type!=='gym'||t.status!=='open'||t.entry.workout||t.archived)continue;
        const info=session(d,date,t);
        const ex=info.exs.find(e=>e.id===id);
        if(ex)return {date,ex,title:info.title};
      }
    }
    return null;
  }
  function next(d,from){
    const date=P.nextDate(d,from);
    if(!date)return null;
    const t=C.tasks(d,date).find(t=>t.type==='gym'&&t.status==='open'&&!t.entry.adHoc&&!t.entry.singleLog);
    return t?{date,t,info:session(d,date,t)}:null;
  }
  const api={prefs,setup,library,lookup,regular,suggested,choices,normalizeName,preferences,nextWeekday,calendar,saveCalendar,
    putTemplate,removeTemplate,setSwap,autoKey,assigned,title,estimate,intensity,brief,candidates,compose,session,week,next,nextForMove,
    customConfig,kitName};
  if(typeof module!=='undefined')module.exports=api;else root.DayProgram=api;
})(globalThis);
