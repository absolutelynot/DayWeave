/* Time is stored to the second. The existing daily totals continue using rounded minutes. */
(function(root){
  'use strict';
  const C=typeof module==='undefined'?root.DayCore:require('./core.js');
  const sports={walk:'步行',run:'跑步',cycle:'骑行',swim:'游泳',boxing:'拳击',other:'其他有氧'};
  const kindOf=sport=>sport==='walk'?'walk':'aerobic';
  // A cycling cadence is not a step count. Keep swimming metres and splits
  // distinct from kilometres and running pace, including when changing a draft.
  const land=['km','speed','ascent','low','high'];
  const foot=[...land,'steps','stride','cadence','maxCadence','pace','peak','lap'];
  const specific={walk:foot,run:foot,cycle:[...land,'maxSpeed','rpm'],swim:['meters','swimPace','laps','swolf'],boxing:[],other:[]};
  const restricted=new Set(Object.values(specific).flat());
  const supports=(sport,key)=>!restricted.has(key)||(C.has(specific,sport)&&specific[sport].includes(key));
  const numbers={
    km:['运动距离','公里',.001,500],hr:['平均心率','次/分',25,260],maxHR:['最大心率','次/分',25,260],
    speed:['平均速度','公里/小时',.01,80],steps:['步数','步',1,300000],cadence:['平均步频','步/分',1,300],
    maxCadence:['最大步频','步/分',1,400],stride:['平均步幅','厘米',5,400],
    maxSpeed:['最高速度','公里/小时',.01,180],rpm:['平均踏频','转/分',1,300],
    meters:['游泳距离','米',1,100000],laps:['趟数','趟',1,5000],swolf:['平均 SWOLF','',1,999],
    activeKcal:['活动热量','千卡',0,60000],totalKcal:['总消耗热量','千卡',0,60000],load:['训练负荷','',0,5000],
    ascent:['累计爬升','米',0,20000],low:['最低海拔','米',-500,9000],high:['最高海拔','米',-500,9000],
    recoveryDrop:['恢复心率降低','次/分',0,220],recoveryStart:['恢复开始','次/分',25,260],recoveryEnd:['恢复结束','次/分',25,260],
    vo2:['最大摄氧量','mL/kg/min',1,120],restHours:['恢复时间','小时',0,300],
    zone1:['热身','分钟',0,1440],zone2:['燃脂','分钟',0,1440],zone3:['有氧耐力','分钟',0,1440],
    zone4:['无氧耐力','分钟',0,1440],zone5:['极限','分钟',0,1440]
  };
  const decimal=['km','speed','ascent','low','high','vo2','stride','restHours','maxSpeed','meters'];
  const paces={pace:'平均配速',peak:'实时最快配速',lap:'最快整公里配速',swimPace:'百米配速'};
  const paceUnit=key=>key==='swimPace'?'分/100 米':'分/公里';
  const paceSeconds=s=>C.validPace(s)?Number(s.split(':')[0])*60+Number(s.split(':')[1]):undefined;
  const paceText=sec=>Math.floor(sec/60)+':'+C.pad(sec%60);
  const timeText=sec=>(sec>=3600?Math.floor(sec/3600)+':'+C.pad(Math.floor(sec/60)%60):Math.floor(sec/60))+':'+C.pad(sec%60);
  const minutes=w=>Math.max(1,Math.round(w.elapsed/60));
  function accept(k,v){
    if(k==='sport')return typeof v==='string'&&C.has(sports,v);
    if(k==='source')return ['huawei','manual'].includes(v);
    if(k==='start')return C.validTime(v);
    if(k==='elapsed')return Number.isInteger(v)&&v>0&&v<=86400;
    if(C.has(paces,k))return C.validPace(v);
    if(!C.has(numbers,k))return false;
    const [,,min,max]=numbers[k];
    return Number.isFinite(v)&&v>=min&&v<=max&&(decimal.includes(k)||Number.isInteger(v));
  }
  function issues(w){
    if(w.maxHR<w.hr)return '最大心率小于平均心率';
    if(w.maxSpeed<w.speed)return '最高速度小于平均速度';
    if(w.maxCadence<w.cadence)return '最大步频小于平均步频';
    if(w.high<w.low)return '最高海拔低于最低海拔';
    if(w.totalKcal<w.activeKcal)return '总消耗小于活动热量';
    if(w.peak&&w.pace&&paceSeconds(w.peak)>paceSeconds(w.pace)+2)return '实时最快配速比平均配速慢';
    if(w.meters&&w.swimPace&&w.elapsed){
      const s=w.elapsed*100/w.meters;
      if(Math.abs(s-paceSeconds(w.swimPace))>Math.max(10,s*.1))return '游泳距离、时长和百米配速不太吻合';
    }
    if(w.km&&w.elapsed){
      const s=w.elapsed/w.km;
      if(w.pace&&Math.abs(s-paceSeconds(w.pace))>Math.max(15,s*.09))return '距离、时长和平均配速不太吻合';
      if(w.speed&&Math.abs(3600/s-w.speed)>Math.max(.3,w.speed*.1))return '距离、时长和平均速度不太吻合';
    }
    return '';
  }
  function validate(w,owner,test=false){
    if(!C.isObject(w)||!accept('sport',w.sport)||!accept('source',w.source)||!accept('elapsed',w.elapsed)||
      !Object.keys(w).every(k=>supports(w.sport,k)&&accept(k,w[k])))throw Error('请核对运动类型、时长和手表数据');
    if(owner){
      if((test?(w.sport!=='walk'||owner.walkStart!==w.start):owner.kind!==kindOf(w.sport))||
         owner[test?'walkMinutes':'minutes']!==minutes(w)||owner[test?'walkHR':'hr']!==w.hr||owner.pace!==w.pace)
        throw Error('运动数据与原记录不一致');
    }
    return w;
  }
  function estimate(w){
    if(!w.elapsed)return {};
    if(w.sport==='swim'){
      const s=Math.round(w.elapsed*100/w.meters);
      return !w.swimPace&&s>0&&s<3600?{swimPace:paceText(s)}:{};
    }
    if(!w.km||!supports(w.sport,'km'))return {};
    const seconds=Math.round(w.elapsed/w.km),speed=Math.round(w.km*360000/w.elapsed)/100;
    const out={};
    if(supports(w.sport,'pace')&&!w.pace&&seconds>0&&seconds<3600)out.pace=paceText(seconds);
    if(!w.speed&&accept('speed',speed))out.speed=speed;
    return out;
  }
  function list(db,end,length){
    const from=length?C.shift(end,1-length):'1900-01-01';
    const out=[];
    for(const date of C.recordDays(db,end)){
      if(date<from)break;
      const d=db.days[date],t=d.test;
      if(t?.walkMinutes){
        const data=t.wear||{sport:'walk',elapsed:t.walkMinutes*60,hr:t.walkHR,pace:t.pace,start:t.walkStart};
        out.push({date,id:'@test',name:'体能测试 · 快走',data,note:t.walkNote||'',test:true});
      }
      for(const [id,e] of Object.entries(d.entries||{})){
        if(e.status!=='done'||!e.minutes||!['walk','aerobic'].includes(e.kind))continue;
        const data=e.wear||{sport:e.kind==='walk'?'walk':'other',elapsed:e.minutes*60,hr:e.hr,pace:e.pace,start:e.time};
        out.push({date,id,name:e.title,data,note:e.note||'',feel:e.feel||'',test:false});
      }
    }
    return out.sort((a,b)=>b.date.localeCompare(a.date)||(b.data.start||'').localeCompare(a.data.start||''));
  }
  const ticks=t=>Number(t.slice(0,2))*60+Number(t.slice(3));
  function likeness(a,b){
    if(a.sport!==b.sport)return 0;
    const dt=a.start&&b.start?Math.abs(ticks(a.start)-ticks(b.start)):null;
    if(dt!=null&&dt>15)return 0;
    const similar=Math.abs(a.elapsed-b.elapsed)<=Math.max(65,b.elapsed*.04);
    const pace=a.sport==='swim'?'swimPace':'pace';
    const samePace=a[pace]&&b[pace]&&Math.abs(paceSeconds(a[pace])-paceSeconds(b[pace]))<=5;
    const sameDistance=(a.km&&b.km&&Math.abs(a.km-b.km)<.025)||(a.meters&&a.meters===b.meters);
    if(dt===0&&similar)return 4;
    if((dt!=null&&dt<=5&&similar)||(similar&&(samePace||sameDistance)))return 3;
    if((dt!=null&&dt<=10)||similar)return 2;
    return 0;
  }
  function destinations(db,date,w){
    const kind=kindOf(w.sport);
    const matches=list(db,date,1).filter(r=>r.data.sport===w.sport).map(r=>({...r,rank:likeness(w,r.data)}))
      .sort((a,b)=>b.rank-a.rank);
    const open=C.tasks(db,date).filter(t=>t.type===kind&&t.status==='open'&&!t.entry.activity&&!t.entry.wear&&
      !t.entry.minutes&&!(t.archived&&!t.entry.kind));
    return {matches,open};
  }
  function save(db,date,w,id,extra={}){
    if(!C.validDate(date))throw Error('请检查运动日期');
    validate(w);
    const kind=kindOf(w.sport);
    if(id==='@test'){
      const t=db.days[date]?.test;
      if(kind!=='walk'||!t?.walkMinutes)throw Error('未找到当天的步行测试');
      t.walkMinutes=minutes(w);t.wear=C.clone(w);
      for(const [key,v] of [['walkHR',w.hr],['pace',w.pace],['walkStart',w.start],['walkNote',extra.note]]){
        if(v!=null&&v!=='')t[key]=v;
        else if(key!=='walkNote'||extra.note!=null)delete t[key];
      }
      return id;
    }
    let task;
    if(id){
      task=C.tasks(db,date).find(t=>t.id===id);
      if(!task||task.type!==kind||task.entry.activity||(task.entry.wear&&task.entry.wear.sport!==w.sport))
        throw Error('无法写入这项运动，请检查类型和计时状态');
    }else{
      id=C.uid();
      task={id,type:kind,title:sports[w.sport],time:w.start||C.stamp(),hint:'',entry:{}};
    }
    const entry=C.entryFor(task,{status:'done',minutes:minutes(w),updated:C.stamp(),wear:C.clone(w)});
    if(task.archived&&w.start)entry.time=w.start;
    for(const [key,v] of [['hr',w.hr],['pace',w.pace],['note',extra.note],['feel',extra.feel]]){
      if(v!=null&&v!=='')entry[key]=v;
      else if(['hr','pace'].includes(key)||v==='')delete entry[key];
    }
    C.writeEntry(db,date,id,entry);return id;
  }
  function remove(db,date,id){
    if(id!=='@test'){
      const e=db.days[date]?.entries?.[id];
      if(e&&['walk','aerobic'].includes(e.kind)&&!e.activity)C.writeEntry(db,date,id,null);
      return;
    }
    const t=db.days[date]?.test;
    if(!t)return;
    for(const k of ['wear','walkStart','walkMinutes','walkHR','walkNote','pace'])delete t[k];
    if(!Object.keys(C.testFields).some(k=>k!=='interval'&&t[k]!=null))delete db.days[date].test;
  }
  function mergeWalk(db,date,local,plan){
    const t=plan.test,w=t?.wear;
    if(!w||local.test?.wear)return;
    // Never convert an unrelated outing or a strength-only local test to this one.
    const rows=list(db,date,1);
    if(local.test){
      const test=rows.find(r=>r.test);
      if(!test||likeness(w,test.data)<3||rows.some(r=>!r.test&&likeness(w,r.data)>=3))return;
      save(db,date,w,'@test');
    }else if(rows.some(r=>!r.test&&likeness(w,r.data)>=3)){
      remove(db,date,'@test');
    }
  }
  function comparable(records,index=0){
    const r=records[index];if(!r)return;
    const a=r.data;
    if(a.sport==='other')return;
    return records.slice(index+1).find(q=>q.data.sport===a.sport&&
      Math.abs(q.data.elapsed-a.elapsed)<=a.elapsed*.2&&['pace','swimPace','hr','speed'].some(k=>q.data[k]&&a[k]));
  }
  function series(records,key){
    const days=new Map();
    for(const {date:day,data:w} of records){
      if(days.has(day))continue;
      const value=C.has(paces,key)?paceSeconds(w[key]):key==='elapsed'?w.elapsed/60:w[key];
      if(Number.isFinite(value))days.set(day,{day,value});
    }
    return [...days.values()].sort((a,b)=>a.day.localeCompare(b.day));
  }
  const api={sports,numbers,decimal,paces,paceUnit,supports,accept,validate,issues,estimate,paceSeconds,paceText,timeText,minutes,list,
    likeness,destinations,save,remove,mergeWalk,comparable,series};
  if(typeof module!=='undefined')module.exports=api;else root.DayActivity=api;
})(globalThis);
