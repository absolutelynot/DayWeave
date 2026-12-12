/* An optional, local bowel diary. Empty array means the user explicitly recorded a day without a bowel movement.
   No field on a date means no observation. No derived scores or medical labels are persisted. */
(function(root){
  'use strict';
  const C=typeof module==='undefined'?root.DayCore:require('./core.js');
  const choices={
    shape:{1:'分散硬粒',2:'成条结块',3:'成条有裂纹',4:'光滑软条',5:'柔软小块',6:'松散糊状',7:'完全水样'},
    color:{brown:'棕褐',light:'黄褐',dark:'深棕',green:'绿色',yellow:'黄色',clay:'灰白 / 陶土',red:'鲜红 / 暗红',black:'黑色',tar:'黑黏柏油样'},
    odor:{little:'很淡',usual:'和平时一样',strong:'比平时重',sour:'偏酸',foul:'异常恶臭'},
    amount:{tiny:'不到半根',half:'约半根',one:'约 1 根',more:'约 1 根半',two:'约 2 根',large:'超过 2 根'},
    effort:{easy:'很顺畅',some:'稍用力',hard:'很费力'},
    feeling:{clear:'排得干净',mixed:'说不清',left:'有残留感',urge:'仍有急迫感'},
    pain:{none:'无痛',mild:'轻微疼痛',medium:'明显疼痛',severe:'剧烈疼痛'},
    blood:{none:'未见血',trace:'纸上有血',visible:'便中带血',heavy:'大量或持续出血'},
    sign:{none:'没有特别不适',sudden:'突发剧烈腹痛',faint:'晕厥或意识异常',gas:'腹胀且完全不排气',
      ongoing:'持续腹痛',dry:'明显口干尿少或头晕',vomit:'频繁呕吐',fever:'高热',days:'腹泻超过 2 天'}
  };
  const names={shape:'形状',color:'颜色',minutes:'时长',odor:'气味',amount:'大致量',effort:'用力程度',
    feeling:'排后感受',pain:'疼痛',blood:'血迹',sign:'伴随情况'};
  const fields=Object.keys(names);
  const swatch={brown:'#965833',light:'#C79550',dark:'#603B27',green:'#77813F',yellow:'#E5BB46',
    clay:'#D6D2C4',red:'#B64136',black:'#342D2B',tar:'#161B1D'};
  const title=(key,v)=>key==='minutes'?duration(v):choices[key]?.[v]||'未记录';
  // Zero and 121 stand for open ranges, both excluded from the mean duration.
  const duration=v=>v==null?'未记录':v===0?'不到 1 分钟':v===121?'超过 120 分钟':v+' 分钟';
  const byTime=(a,b)=>b.time.localeCompare(a.time)||b.id.localeCompare(a.id);
  const list=(d,date)=>C.dayData(d,date).bowel||[];
  const observed=(d,date)=>Array.isArray(C.dayData(d,date).bowel);
  const find=(d,date,id)=>list(d,date).find(v=>v.id===id);
  const formHard=v=>['1','2'].includes(v?.shape);
  const formLoose=v=>['6','7'].includes(v?.shape);
  const formed=v=>['3','4'].includes(v?.shape);
  const hasData=v=>fields.some(k=>v[k]!=null);
  const keys=new Set(['id','time',...fields]);
  function validRecord(v){
    return C.isObject(v)&&Object.keys(v).every(k=>keys.has(k))&&
      typeof v.id==='string'&&/^b_[a-zA-Z0-9_-]{1,36}$/.test(v.id)&&C.validTime(v.time)&&hasData(v)&&
      fields.every(k=>!C.has(v,k)||(k==='minutes'?Number.isInteger(v.minutes)&&v.minutes>=0&&v.minutes<=121:
        typeof v[k]==='string'&&C.has(choices[k],v[k])));
  }
  function validate(rows,ids=new Set()){
    if(!Array.isArray(rows)||rows.length>200)throw new Error('排便记录格式有误');
    for(const v of rows){
      if(!validRecord(v)||ids.has(v.id))throw new Error('排便记录的时间、选项或编号有误');
      ids.add(v.id);
    }
  }
  function dates(d,until='2199-12-31'){
    return Object.keys(d.days).filter(date=>date<=until&&observed(d,date)).sort().reverse();
  }
  // Suggestions are transient until the user confirms this event. Never reuse an id,
  // timestamp, absence marker or an observation from after the time being entered.
  const usual=Object.freeze({shape:'4',color:'brown',minutes:5,odor:'usual',amount:'one',
    effort:'easy',feeling:'clear',pain:'none',blood:'none',sign:'none'});
  function previous(d,date,time){
    if(!C.validDate(date)||!C.validTime(time))return null;
    for(const day of dates(d,date)){
      const entry=list(d,day).filter(v=>day!==date||v.time<=time).sort(byTime)[0];
      if(entry)return {date:day,entry:C.clone(entry)};
    }
    return null;
  }
  function preset(d,date,time,mode='last'){
    const prior=previous(d,date,time),values={},fallback=[];
    if(mode!=='blank')for(const k of fields){
      if(mode==='last'&&prior&&prior.entry[k]!=null)values[k]=prior.entry[k];
      else {values[k]=usual[k];fallback.push(k);}
    }
    return {prior,values,fallback};
  }
  // Keep per-field edits (including intentional empties) when correcting the clock.
  function draft(d,date,time,mode,overrides){
    const base=preset(d,date,time,mode);
    for(const k of fields)if(C.has(overrides,k)){
      if(overrides[k]==null)delete base.values[k];
      else base.values[k]=overrides[k];
    }
    const carried=fields.filter(k=>!C.has(overrides,k)&&mode==='last'&&base.prior?.entry[k]!=null);
    const verify=carried.filter(k=>signal({[k]:base.values[k]})||(k==='pain'&&base.values[k]!=='none'));
    return {...base,carried,verify};
  }
  function save(d,date,entry,source='',now=C.today(),clock=C.stamp()){
    if(!C.validDate(date)||!C.validTime(entry.time))throw new Error('请选择排便日期和开始时间');
    if(date>now||(date===now&&entry.time>clock))throw new Error('不能记录未来的排便，请核对时间');
    if(!hasData(entry))throw new Error('至少选一项观察结果再保存');
    if(!validRecord(entry))throw new Error('请核对记录中的选项');
    if(source&&!find(d,source,entry.id))throw new Error('原记录已经变更，请重新打开');
    if((!source||source!==date)&&dates(d).some(k=>k!==source&&find(d,k,entry.id)))throw new Error('这条记录已经保存');
    const rows=list(d,date).filter(v=>v.id!==entry.id).concat([C.clone(entry)]).sort(byTime);
    validate(rows);
    if(source&&source!==date)remove(d,source,entry.id);
    C.ensureDay(d,date).bowel=rows;
  }
  function remove(d,date,id){
    if(!find(d,date,id))throw new Error('找不到这条记录');
    const left=list(d,date).filter(v=>v.id!==id);
    if(left.length)d.days[date].bowel=left;
    else delete d.days[date].bowel;
  }
  function mark(d,date,marked,now=C.today()){
    if(!C.validDate(date)||date>now)throw new Error('请选择今天或过去的日期');
    if(list(d,date).length)throw new Error('这天已有排便记录，可单独修改记录');
    if(marked)C.ensureDay(d,date).bowel=[];
    else if(observed(d,date))delete d.days[date].bowel;
  }
  // Merge plan data by stable id, including entries whose date was corrected on this device.
  function mergePlan(current,next){
    const localIds=new Set();
    for(const date of dates(current))for(const row of list(current,date))localIds.add(row.id);
    for(const date of dates(next)){
      const incoming=list(next,date),keep=incoming.filter(r=>!localIds.has(r.id));
      if(keep.length!==incoming.length){
        if(keep.length)next.days[date].bowel=keep;else delete next.days[date].bowel;
      }
    }
    for(const date of dates(current)){
      const own=list(current,date),incoming=list(next,date);
      C.ensureDay(next,date).bowel=own.length?C.clone(own).concat(incoming).sort(byTime):[];
    }
  }
  const pointTable={
    shape:{1:5,2:15,3:35,4:35,5:28,6:15,7:5},
    effort:{easy:25,some:16,hard:3},
    feeling:{clear:20,left:8,urge:6},
    pain:{none:20,mild:12,medium:4,severe:0}
  };
  const maxima={shape:35,effort:25,feeling:20,pain:20};
  // A personal diary convention, not a clinical risk scale. No reward for rushing.
  // A missing duration leaves the original four-item result intact and labelled.
  function timeCost(minutes){
    return minutes==null?null:minutes<=10?0:minutes<=15?5:minutes<=20?10:15;
  }
  function comfort(entry){
    if(signal(entry))return {parts:[],missing:[],value:null};
    const parts=Object.entries(pointTable).map(([key,map])=>({key,points:map[entry[key]],max:maxima[key]}));
    const missing=parts.filter(v=>v.points==null).map(v=>names[v.key]);
    const base=missing.length?null:parts.reduce((n,item)=>n+item.points,0);
    const cost=timeCost(entry.minutes);
    return {parts,missing,base,cost,value:base==null?null:Math.max(0,base-(cost||0))};
  }
  const urgentNames={sudden:'突发剧烈腹痛',faint:'晕厥或意识异常',gas:'腹胀且完全无法排气',
    ongoing:'持续腹痛',dry:'可能有脱水表现',vomit:'频繁呕吐',fever:'高热',days:'腹泻超过 2 天'};
  const emergency=why=>({level:3,why,label:'立即急诊',message:'如果正在发生，请立即到急诊或拨打当地急救电话。不要等下一次记录，也不要自行驾车。'});
  const urgent=why=>({level:2,why,label:'立即联系医生',message:'如果正在发生，请立即联系医生或尽快到医院评估。出血量大、不断出血、晕厥、突发剧烈腹痛或黑黏柏油样便请直接急诊。'});
  // These are conservative prompts to seek care, not diagnostic criteria. See docs/bowel.md.
  function signal(v){
    if(v.blood==='heavy')return emergency('大量或持续出血');
    if(v.color==='tar')return emergency('黑黏柏油样便');
    if(['sudden','faint','gas'].includes(v.sign))return emergency(urgentNames[v.sign]);
    if(v.pain==='severe')return emergency('剧烈疼痛');
    if(['visible','trace'].includes(v.blood))return urgent(v.blood==='trace'?'纸上有血':'便中带血');
    if(['red','black'].includes(v.color))return urgent('红色或黑色可能与出血有关，不能仅凭食物或药物排除');
    if(v.color==='clay')return urgent('灰白或陶土样便需要及时评估');
    if(v.sign&&v.sign!=='none')return urgent(urgentNames[v.sign]);
    return null;
  }
  const minute=time=>Number(time.slice(0,2))*60+Number(time.slice(3));
  function recent(d,date,rows=list(d,date)){
    const last=C.shift(date,-1),prev=list(d,last),older=list(d,C.shift(date,-2));
    const loose=rows.filter(formLoose),previous=prev.filter(formLoose);
    // Use elapsed local time across midnight, including the spring-forward transition.
    const times=(day,items)=>items.map(v=>new Date(day+'T'+v.time+':00').getTime());
    const earlier=times(last,previous).concat(times(C.shift(date,-2),older.filter(formLoose)));
    const current=times(date,loose).sort((a,b)=>a-b);
    let peak=0;
    for(let i=0;i<current.length;i++){
      const cutoff=current[i]-86400000;
      peak=Math.max(peak,earlier.filter(t=>t>cutoff).length+current.slice(0,i+1).filter(t=>t>cutoff).length);
    }
    const week=C.span(C.shift(date,-6),7);
    const coverage=week.filter(t=>observed(d,t)||(t===date&&rows.length>0)).length;
    const weekRows=week.flatMap(t=>t===date?rows:list(d,t));
    return {loose:loose.length,peak,ongoing:!!(loose.length&&previous.length&&older.some(formLoose)),
      count:weekRows.length,coverage,hard:weekRows.filter(formHard).length,
      few:coverage===7&&weekRows.length<3,effort:weekRows.filter(v=>v.effort==='hard').length};
  }
  function strongest(notices){
    let top=null;
    for(const alert of notices)if(alert&&(!top||top.level<alert.level))top=alert;
    return top;
  }
  function reviewDay(d,date,rows=list(d,date)){
    const stats=recent(d,date,rows);
    const cluster=stats.peak>=6?urgent('24 小时内已记录至少 6 次稀糊或水样便'):
      stats.loose>=6?urgent('同一天已记录至少 6 次稀糊或水样便'):null;
    const items=rows.slice().sort(byTime).map(entry=>{
      const alert=strongest([signal(entry),cluster]);
      const score=alert?{value:null,parts:[],missing:[]}:comfort(entry);
      return {date,entry,alert,score};
    });
    const alert=strongest(items.map(item=>item.alert));
    return {date,items,stats,cluster,alert};
  }
  function preview(d,date,entry,source=''){
    if(source&&source!==date&&find(d,source,entry.id)){
      const copy={...d,days:{...d.days,[source]:{...d.days[source]}}};
      remove(copy,source,entry.id);
      d=copy;
    }
    const rows=list(d,date).filter(v=>v.id!==entry.id).concat(entry);
    const report=reviewDay(d,date,rows);
    return {report,item:report.items.find(r=>r.entry.id===entry.id)};
  }
  function tips(v,stats){
    const out=[];
    if(stats.ongoing)out.push('连续 3 天有稀糊或水样便。请核对起始时间，若腹泻持续超过 2 天，请立即联系医生。');
    if(stats.peak>=3||formLoose(v)){
      out.push((stats.peak>=3?'24 小时内多次稀便。':'便质偏稀。')+'注意补充水分和电解质。若腹泻超过 2 天、一天稀便达 6 次，或伴高热、明显口干尿少、头晕，请立即联系医生。');
    }
    if(stats.few||stats.hard>=3||formHard(v)||v?.effort==='hard'){
      if(!formLoose(v)&&stats.peak<3)out.push((stats.few?'近 7 天每天都有记录，总计不足 3 次。':stats.hard>=3?'近一周多次记录到偏硬便。':'')+
        '有便意时及时去，不要屏气硬挤。便质偏硬时可逐步增加膳食纤维，按身体情况补水，适当走动。');
      else if(stats.hard>0)out.push('这段时间既有偏硬也有偏稀的情况。记下饮食和用药变化，反复出现时请咨询医生。');
    }
    if(v?.pain==='medium'||v?.pain==='mild')out.push('记录到疼痛，避免用力，明显或反复疼痛请尽快就医。若痛得剧烈或突然加重，请立即急诊。');
    if(v?.minutes>10||v?.effort==='some'||v?.feeling==='left'||stats.effort>=2)
      out.push('放松呼吸，脚下垫稳固小凳，让膝盖略高于髋部。坐了约 10 分钟仍不顺利，先起来走走，等有便意再试。');
    if(v?.feeling==='urge')out.push('留意急迫感是否反复出现，记录它与用餐时间的关系。持续影响生活时咨询医生。');
    if(['foul','strong','sour'].includes(v?.odor))out.push('气味会受食物影响，单次变化不能判断疾病。若异常恶臭持续，或伴油腻难冲、体重意外下降，请就医。');
    if(['green','yellow'].includes(v?.color))out.push('可回顾近期食物、补充剂和用药。反复出现异常颜色或伴其他不适，请咨询医生。');
    if(!out.length)out.push(v?'可继续按需记录，留意和自己平时相比的变化。若排便习惯持续改变或有不适，请咨询医生。':
      '每天都排便并非打卡目标。漏记的日期保持空白，有便意时再去，不要为了记录而用力。');
    if(stats.few||stats.hard>=3||stats.effort>=2)out.push('若排便困难反复或自行调整后仍未改善，请带记录咨询医生。持续腹痛、呕吐、发热或便血要及时就医。');
    return out;
  }
  function mean(values,places=0){
    if(!values.length)return null;
    const m=values.reduce((sum,v)=>sum+v,0)/values.length;
    return Number(m.toFixed(places));
  }
  function period(d,until,length){
    const from=C.shift(until,1-length);
    const days=dates(d,until).filter(date=>date>=from).map(date=>reviewDay(d,date));
    const rows=days.flatMap(v=>v.items);
    const scores=days.filter(day=>!day.alert).flatMap(day=>day.items)
      .filter(r=>r.score.value!=null).map(r=>r.score.value);
    const known=rows.map(r=>r.entry).filter(v=>v.shape);
    const minutes=rows.map(r=>r.entry.minutes).filter(n=>n>0&&n<121);
    const count=rows.length;
    const alerts=days.filter(v=>v.alert);
    const urgentDay=alerts.slice().sort((a,b)=>b.alert.level-a.alert.level)[0];
    return {length,from,until,days,rows,count,alerts,urgentDay,logged:days.length,
      absent:days.filter(v=>!v.items.length).length,average:mean(scores),rated:scores.length,
      duration:mean(minutes,1),timed:minutes.length,shaped:known.length,
      withDuration:rows.filter(v=>v.entry.minutes!=null).length,
      long:rows.filter(v=>v.entry.minutes>10).length,
      hard:known.filter(formHard).length,loose:known.filter(formLoose).length,formed:known.filter(formed).length};
  }
  function trend(result,key){
    const indexed=new Map(result.days.map(day=>[day.date,day]));
    return C.span(result.from,result.length).map(date=>{
      const day=indexed.get(date);
      if(!day)return {date,value:null,observed:false};
      const items=day.items;
      let value=items.length;
      if(key==='score')value=day.alert?null:mean(items.filter(v=>v.score.value!=null).map(v=>v.score.value));
      if(key==='minutes')value=mean(items.map(v=>v.entry.minutes).filter(n=>n>0&&n<121),1);
      if(key==='hard'||key==='loose'){
        const shapes=items.map(v=>v.entry).filter(v=>v.shape);
        value=shapes.length?shapes.filter(key==='hard'?formHard:formLoose).length:null;
      }
      return {date,value,observed:true,alert:!!day.alert};
    });
  }
  const partsOfDay=['凌晨 0–5 时','上午 6–11 时','下午 12–17 时','晚上 18–23 时'];
  function distribution(result,key){
    const slots=key==='time'?Object.entries(partsOfDay):Object.entries(choices[key]);
    const counts=new Map(slots.map(([id])=>[id,0]));
    let known=0;
    for(const {entry} of result.rows){
      const id=key==='time'?String(Math.floor(minute(entry.time)/360)):entry[key];
      if(!counts.has(id))continue;
      counts.set(id,counts.get(id)+1);known++;
    }
    return {known,bins:slots.map(([id,label])=>({id,label,count:counts.get(id)}))};
  }
  const api={choices,names,fields,swatch,title,duration,byTime,list,observed,find,dates,hasData,validate,save,remove,mark,mergePlan,
    usual,previous,preset,draft,timeCost,formHard,formLoose,formed,comfort,signal,maxima,pointTable,recent,reviewDay,preview,tips,mean,period,trend,distribution};
  if(typeof module!=='undefined')module.exports=api;else root.DayBowel=api;
})(globalThis);
