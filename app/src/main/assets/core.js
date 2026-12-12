/* DayWeave's calendar and planner are independent from the UI and Android. */
(function (root) {
  'use strict';
  const weekdays = ['日', '一', '二', '三', '四', '五', '六'];
  const types = {
    meal: ['饮食', 'bowl', 'apricot'], walk: ['快走', 'walk', 'mint'],
    gym: ['力量', 'dumbbell', 'lilac'], aerobic: ['有氧', 'heart', 'mint'],
    weigh: ['称重', 'scale', 'blue'], tape: ['围度', 'ruler', 'blue'],
    life: ['生活', 'leaf', 'sand'], rest: ['恢复', 'wind', 'mint']
  };
  const metrics = {
    weight: ['体重', 'kg', 15, 450], fat: ['体脂率', '%', 1, 90],
    waist: ['腰围', 'cm', 20, 300], belly: ['腹围', 'cm', 20, 300],
    hips: ['臀围', 'cm', 20, 300], left: ['左上臂围', 'cm', 5, 140], right: ['右上臂围', 'cm', 5, 140],
    chest:['胸围','cm',20,300], thighL:['左大腿围','cm',10,200], thighR:['右大腿围','cm',10,200],
    calfL:['左小腿围','cm',8,160],calfR:['右小腿围','cm',8,160],
    skeletal:['骨骼肌','kg',0.1,200], muscle:['肌肉量','kg',0.1,300], bmi:['BMI','kg/m²',5,120],
    fatMass:['脂肪量','kg',0.1,350], water:['含水量','kg',1,350], waterPct:['水分率','%',1,99],
    bone:['骨量','kg',0.1,30], bonePct:['骨量占比','%',0.1,50], protein:['蛋白量','kg',0.1,100],
    proteinPct:['蛋白占比','%',0.1,80], musclePct:['肌肉占比','%',1,100], skeletalPct:['骨骼肌占比','%',1,100],
    visceral:['内脏脂肪等级','级',0,100], bmr:['基础代谢','kcal',200,9000],
    lean:['去脂体重','kg',1,400],subfat:['皮下脂肪','%',0,90],
    asmi:['ASMI','kg/m²',0.1,50], bodyAge:['身体年龄','岁',1,150], whr:['腰臀比','',0.1,3],
    score:['身体评分','分',0,200]
  };
  const tapeKeys=['waist','belly','hips','left','right','chest','thighL','thighR','calfL','calfR'];
  const reportDetails={
    height:['身高','cm',70,260],age:['报告年龄','岁',1,150],targetWeight:['秤上目标体重','kg',15,450],
    weightAdjust:['体重控制','kg',-300,300],fatAdjust:['脂肪控制','kg',-300,300],
    muscleAdjust:['肌肉控制','kg',-300,300],obesity:['肥胖度','%',20,500]
  };
  const segments=[['ArmL','左臂'],['ArmR','右臂'],['Trunk','躯干'],['LegL','左腿'],['LegR','右腿']];
  for(const [id,label] of segments){
    for(const [name,kind] of [['fat','脂肪'],['muscle','肌肉']]){
      reportDetails[name+id]=[label+kind,'kg',0,250];
      reportDetails[name+id+'Pct']=[label+kind+'比值','%',0,2000];
    }
    for(const freq of [20,100])reportDetails['z'+freq+id]=[label+' '+freq+' kHz','Ω',0.1,5000];
  }
  const testFields = {
    pull: ['正握引体向上', '次', 0, 300], push: ['标准俯卧撑', '次', 0, 1000],
    squat: ['徒手深蹲', '次', 0, 1000], squatHR: ['深蹲最高心率', '次/分', 25, 260],
    bridgeL: ['左腿单腿臀桥', '次', 0, 500], bridgeR: ['右腿单腿臀桥', '次', 0, 500],
    plank: ['平板支撑', '秒', 0, 7200], plankHR: ['平板最高心率', '次/分', 25, 260],
    interval: ['项目间休息', '秒', 0, 3600],
    walkMinutes: ['快走时长', '分钟', 1, 1440], walkHR: ['快走参考心率', '次/分', 25, 260]
  };
  const meals = {
    breakfast: [
      ['燕麦鸡蛋', '燕麦配鸡蛋，按食量加牛奶或无糖豆浆。'],
      ['全麦三明治', '全麦面包夹鸡蛋和番茄，配一杯奶。'],
      ['中式早餐', '小包子配豆浆和一份清爽小菜。']
    ],
    snack: [
      ['水果酸奶', '一份新鲜水果加一小杯原味酸奶，按饥饿感调整。'],
      ['水果坚果', '苹果、梨或橘子搭配少量原味坚果。'],
      ['豆乳', '无糖豆浆配水果，不饿也可跳过加餐。']
    ],
    main: [
      ['川湘菜', '青椒肉丝或芹菜牛肉，配时蔬和米饭。备注少油少盐，少拌汤汁。'],
      ['粉面米线', '加一份青菜，再配鸡蛋、豆腐或瘦肉。汤和辣油按口味少放。'],
      ['轻食', '鸡肉、鱼虾或豆腐配杂粮饭和蔬菜，酱汁单放。'],
      ['盖饭', '优先选有蔬菜的鸡腿饭或鱼肉饭，肉少可加蛋或豆腐。'],
      ['快手家常', '番茄炒蛋、焯青菜和米饭，或者现成主食配豆腐和蔬菜。']
    ]
  };
  const pad = n => String(n).padStart(2, '0');
  const iso = d => [d.getFullYear(), pad(d.getMonth()+1), pad(d.getDate())].join('-');
  const today = () => iso(new Date());
  const parse = s => new Date(s + 'T12:00:00');
  const validDate = s => typeof s === 'string' && /^(19|20|21)\d\d-\d\d-\d\d$/.test(s) && iso(parse(s)) === s;
  const validTime = s => typeof s === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(s);
  const validPace = s => typeof s === 'string' && /^([0-5]?\d):[0-5]\d$/.test(s) && !/^0+:00$/.test(s);
  const shift = (day, steps) => { const d = parse(day); d.setDate(d.getDate()+steps); return iso(d); };
  const distance = (day, base) => Math.round((Date.parse(day)-Date.parse(base)) / 86400000);
  const weekday = day => parse(day).getDay() || 7;
  const monday = day => shift(day, 1-weekday(day));
  const span = (day, count) => Array.from({length:count}, (_,i) => shift(day,i));
  const shortDay = day => Number(day.slice(5,7))+'月'+Number(day.slice(8))+'日';
  const weekName = day => '周' + weekdays[weekday(day)%7];
  const stamp = () => { const now = new Date(); return pad(now.getHours())+':'+pad(now.getMinutes()); };
  const uid = () => 'r'+Date.now().toString(36)+Math.random().toString(36).slice(2,8);
  const clone = value => JSON.parse(JSON.stringify(value));
  const has = (obj, key) => Object.prototype.hasOwnProperty.call(obj,key);
  const bound = (x,min,max) => Math.max(min,Math.min(max,x));
  const isObject = x => x !== null && typeof x === 'object' && !Array.isArray(x);
  const validRepo = r => typeof r === 'string' && /^[A-Za-z0-9][A-Za-z0-9-]{0,38}\/[A-Za-z0-9_][A-Za-z0-9_.-]{0,99}$/.test(r);

  function create(start = today()) {
    const routines = [
      ['weight','weigh','07:30','6','晨起称重','早餐前，用同一台秤记录'],
      ['breakfast','meal','08:00','1234567','早餐','燕麦、鸡蛋和牛奶','breakfast'],
      ['lunch','meal','12:00','1234567','午餐','主食搭配蔬菜和鱼、肉或豆腐','main'],
      ['snack','meal','16:00','1234567','下午加餐','水果和原味酸奶，按需选择','snack'],
      ['walk','walk','18:00','12345','傍晚快走','先慢走热身，按体感调整'],
      ['supper','meal','18:40','1234567','晚餐','蔬菜、主食配一份蛋白质','main'],
      ['strength','gym','20:30','26','居家力量','全身练习，动作稳定优先'],
      ['cardio','aerobic','17:00','7','轻松有氧','散步、骑车或体感游戏，自选一种'],
      ['bed','life','22:50','1234567','睡前放松','手机放远，给自己一点安静时间']
    ].map(([id,type,time,days,title,hint,slot]) =>
      ({id,type,time,days,title,hint,slot:slot||'',from:start,alert:['walk','strength','weight'].includes(id)}));
    return {format:'dayweave',version:1,
      settings:{start,goal:'规律生活，提升力量',bar:false,dumbbell:false,notifications:false,extraGym:false},
      routines,days:{}};
  }

  function dayData(db,day) { return db.days[day] || {}; }
  function entries(db,day) { return dayData(db,day).entries || {}; }
  function ensureDay(db,day) {
    if (!db.days[day]) db.days[day] = {};
    const data = db.days[day];
    if (!data.entries) data.entries = {};
    return data;
  }
  function writeEntry(db,day,id,value) {
    const d = ensureDay(db, day);
    if (value) d.entries[id] = value;
    else delete d.entries[id];
  }
  function recordDays(db,through = '2199-12-31') {
    return Object.keys(db.days).filter(day => {
      const d = db.days[day];
      return day <= through && (d.measure || d.test || d.memo || Object.keys(d.entries||{}).length);
    }).sort().reverse();
  }
  function lastTest(db,day) {
    const date = Object.keys(db.days).filter(d => d <= day && db.days[d].test).sort().pop();
    return date ? {date, ...db.days[date].test} : {};
  }
  // An isolated walk measurement should not erase the most recent strength assessment.
  function baseline(db,day) {
    const t={};
    for(const date of Object.keys(db.days).filter(d=>d<=day && db.days[d].test).sort()) {
      const data=db.days[date].test;
      for (const key of Object.keys(testFields)) if(data[key]!=null) t[key]=data[key];
      if(data.walkMinutes!=null) t.walkDate=date;
      if(data.unstable || data.bridgeL!=null || data.bridgeR!=null) t.unstable=Boolean(data.unstable);
      if(data.backTired || data.plank!=null) t.backTired=Boolean(data.backTired);
      if(['pull','push','squat','bridgeL','bridgeR','plank'].some(k=>data[k]!=null)) t.strengthDate=date;
      t.date=date;
    }
    return t;
  }
  function trainingWeek(db,day) {
    return Math.max(1,Math.floor(distance(day,db.settings.start)/7)+1);
  }
  function phase(db,day) {
    const week = trainingWeek(db,day);
    return week <= 2 ? ['适应期','动作做稳，先找回节奏'] :
      week <= 6 ? ['巩固期','动作稳定后，再逐步增加次数'] :
      week <= 12 ? ['进阶期','保持动作质量，逐项小幅进阶'] :
      ['维持期','回顾记录，按恢复情况调整'];
  }

  function active(rule,day) {
    return rule.from <= day && (!rule.until || day <= rule.until);
  }
  function matches(rule, day) {
    return active(rule,day) && rule.days.includes(String(weekday(day))) &&
      (!rule.every || Math.floor(distance(monday(day),monday(rule.from))/7)%rule.every === 0);
  }
  // Changes have an effective date. The previous version remains available in history.
  function revise(db, id, from, replacement) {
    const old = db.routines.find(r => r.id === id && active(r,from));
    if (old && old.from < from) old.until = shift(from,-1);
    db.routines = db.routines.filter(r => r.id !== id || r.from < from);
    if (replacement) db.routines.push({...replacement,id,from});
  }

  function wasStrength(d) {
    return Boolean(d.test && ['pull','push','squat','plank','bridgeL','bridgeR'].some(k => d.test[k] > 0)) ||
      Object.values(d.entries||{}).some(e => e.kind === 'gym' && (e.status === 'done' ||
        (e.workout && e.workout.some(ex => ex.sets.some(s=>s.done)))));
  }
  function needsRecovery(db,day) {
    const prev = dayData(db,shift(day,-1));
    return wasStrength(prev) || Object.values(prev.entries||{}).some(e => e.feel === 'pain');
  }
  function walkTarget(db,day) {
    const test = baseline(db,day);
    let min = bound(test.walkMinutes || 12,5,20);
    const past = Object.keys(db.days).filter(d => d < day && d >= (test.walkDate||db.settings.start)).sort();
    let easy = 0;
    for (const date of past) {
      for (const e of Object.values(entries(db,date))) {
        if (e.kind !== 'walk' || e.status !== 'done' || !e.minutes) continue;
        if (e.feel === 'pain' || e.feel === 'hard') {
          min = Math.max(5,Math.min(min,e.minutes)-3);
          easy = 0;
        } else if (e.feel === 'easy' && e.minutes >= min) {
          if (++easy === 3) { min = Math.min(30,min+2); easy = 0; }
        } else easy=0;
      }
    }
    return min;
  }
  function routinesFor(db, day) {
    return db.routines.filter(r => matches(r,day) &&
      (!r.extra || (db.settings.extraGym && trainingWeek(db,day)>=3)));
  }
  function tasks(db,day) {
    const saved = entries(db,day);
    const rules = routinesFor(db,day);
    const recovery = needsRecovery(db,day);
    // A completed one-off remains visible if its recurring plan has since changed.
    for (const [id,e] of Object.entries(saved)) {
      if (!rules.some(r=>r.id===id) && e.title) {
        rules.push({id,type:e.kind,time:e.time,title:e.title,hint:e.hint||'',slot:e.slot||'',archived:true});
      }
    }
    return rules.map(r => {
      const e = saved[r.id] || {};
      let type = r.type, title = r.title, hint = r.hint;
      if (type === 'gym' && recovery && !e.workout && !e.status) {
        type = 'rest'; title='主动恢复'; hint='昨天练过力量，今天休息或散步';
      }
      if (type === 'walk') hint = walkTarget(db,day)+' 分钟'+(hint?' · '+hint:'');
      if (type === 'gym') hint = (db.settings.dumbbell ? '哑铃与自重' : '自重练习')+' · 约 30 分钟';
      if (type === 'aerobic') hint = (r.minutes||20)+' 分钟'+(hint?' · '+hint:'');
      if (e.title) {
        type=e.kind; title=e.title; hint=e.hint||hint;
      }
      return {...r, type, title, hint, time:e.time||r.time, entry:e, status:e.status||'open'};
    }).sort((a,b)=>a.time.localeCompare(b.time) || a.id.localeCompare(b.id));
  }
  function entryFor(task, patch) {
    const {id,type,title,hint,time,slot,entry} = task;
    return {kind:type,title,hint,time,slot:slot||'',status:'open',...entry,...patch};
  }
  function count(list) {
    const done=list.filter(t=>t.status==='done').length;
    const skipped=list.filter(t=>t.status==='skip').length;
    const total=list.length-skipped;
    return {done, skipped, total, open:total-done, pct:total?Math.round(done*100/total):0};
  }
  function nextTask(list, time) {
    const open = list.filter(t=>t.status==='open');
    return open.find(t=>t.time>=time) || open[0];
  }
  function reminders(db,first=today(),n=35) {
    if (!db.settings.notifications) return [];
    const times = new Set();
    for (const day of span(first,n)) {
      const saved = entries(db,day);
      for (const r of routinesFor(db,day)) {
        if (r.alert && (!saved[r.id] || saved[r.id].status === 'open') &&
          !(r.type==='gym' && needsRecovery(db,day))) times.add(day+'T'+r.time);
      }
    }
    return Array.from(times).sort();
  }

  const descriptions = {
    pull:['正握引体向上','先确认单杠牢固。肩胛下沉，不蹬腿；做不到标准动作可用脚辅助，或跳过。'],
    row:['单臂哑铃划船','一手扶稳，躯干保持稳定。手肘向髋部拉，两侧各做一组再勾选。'],
    prone:['俯卧 W 提拉','俯卧，双臂呈 W 形，轻收肩胛。额头朝下，不抬头、不弓腰。'],
    push:['标准俯卧撑','收紧腹部，胸口和髋部一起升降。动作变形时改成扶稳桌面的上斜俯卧撑。'],
    incline:['上斜俯卧撑','手撑牢固台面或墙面，身体成直线。量力控制角度。'],
    squat:['徒手深蹲','全脚掌贴地，膝盖朝向脚尖，在舒服的幅度内起落。'],
    bridge:['双腿臀桥','双脚踩稳，脚跟靠近臀部。轻收腹，抬髋时保持骨盆水平，不靠腰后仰。腿后侧抽紧就停。'],
    lateral:['轻哑铃侧平举','从很轻的重量开始，屈肘微提，手臂不超过肩高，避免耸肩。'],
    plank:['短组平板支撑','肘在肩下，保持呼吸和腰背稳定。腰累、塌腰或不适就提前结束，也可改成跪姿。']
  };
  function exercise(db,day) {
    const t=baseline(db,day);
    const week=trainingWeek(db,day);
    const result=[];
    function add(id,n,goal,unit='次') {
      result.push({id,unit,goal,sets:Array.from({length:n},()=>({done:false,reps:goal}))});
    }
    if (db.settings.bar && t.pull>=2) add('pull',2,bound(Math.floor(t.pull/2),1,5));
    if (db.settings.dumbbell) add('row',2,8,'次/侧');
    else add('prone',2,8);
    if (t.push>=6) add('push',2,bound(Math.floor(t.push/2),3,10));
    else add('incline',2,6);
    if(t.squat!==0) add('squat',2,bound(Math.floor((t.squat==null?12:t.squat)/2),1,12));
    if(t.bridgeL!==0 && t.bridgeR!==0) add('bridge',2,t.unstable?6:8);
    if (db.settings.dumbbell) add('lateral',2,8);
    if(t.plank!==0) add('plank',2,bound(Math.floor((t.plank==null?45:t.plank)/3),1,t.backTired?20:30),'秒');
    // Never add load automatically. One small progression requires explicit "easy" feedback.
    if (week>2) {
      const previous = Object.keys(db.days).filter(d => d<day && (!t.strengthDate || d>=t.strengthDate)).sort().reverse()
        .flatMap(d=>Object.values(entries(db,d))).find(e=>e.kind==='gym' && e.status==='done' && e.workout);
      if (previous && ['easy','fine'].includes(previous.feel)) {
        let advanced=false;
        for(const ex of result) {
          if(!['row','prone','push','incline','squat'].includes(ex.id)) continue;
          const old=previous.workout.find(e=>e.id===ex.id);
          if(!old || old.unit!==ex.unit || !old.sets.every(s=>s.done && s.reps>=ex.goal)) continue;
          const cap = Math.min(ex.goal+3,12);
          const previousMin=Math.min(...old.sets.map(s=>s.reps));
          ex.goal=Math.min(cap,previousMin);
          if(!advanced && previous.feel==='easy' && ex.goal<cap &&
                previous.workout.every(m=>m.sets.every(s=>s.done))) {
            ex.goal++; advanced=true;
          }
          ex.sets.forEach(s=>{s.reps=ex.goal;});
        }
      }
    }
    return result;
  }
  function workoutCount(workout) {
    const all = workout.flatMap(e=>e.sets);
    return {done:all.filter(s=>s.done).length,total:all.length};
  }
  function series(db,key,from,until,morning=false) {
    return Object.keys(db.days).sort().filter(day=>day>=from && day<=until)
      .map(day=>[day,db.days[day].measure]).filter(([,m])=>m && typeof m[key]==='number' && (!morning || m.period==='morning'))
      .map(([day,m])=>({day,value:m[key]}));
  }
  function stats(db,from,until) {
    let done = 0, total = 0, mealsDone = 0, minutes = 0, gym = 0, days = 0;
    for (let day=from; day<=until; day=shift(day,1)) {
      const list = tasks(db,day);
      const summary = count(list);
      done+=summary.done; total+=summary.total;
      const d=dayData(db,day);
      if(summary.done || d.measure || d.test || d.memo) days++;
      if (d.test && d.test.walkMinutes) minutes+=d.test.walkMinutes;
      for(const t of list) {
        if(t.status!=='done') continue;
        if(t.type==='meal') mealsDone++;
        if(['walk','aerobic'].includes(t.type)) minutes+=t.entry.minutes||0;
        if(t.type==='gym') gym++;
      }
    }
    return {done,total,mealsDone,minutes,gym,days};
  }
  const api = {weekdays,types,metrics,tapeKeys,reportDetails,segments,testFields,meals,pad,iso,today,parse,validDate,validTime,validPace,
    shift,distance,weekday,monday,span,shortDay,weekName,stamp,uid,clone,has,bound,isObject,validRepo,
    create,dayData,entries,ensureDay,writeEntry,recordDays,lastTest,baseline,trainingWeek,phase,active,matches,
    revise,needsRecovery,walkTarget,routinesFor,tasks,entryFor,count,nextTask,reminders,
    descriptions,exercise,workoutCount,series,stats};
  if (typeof module !== 'undefined') module.exports=api;
  else root.DayCore=api;
})(globalThis);
