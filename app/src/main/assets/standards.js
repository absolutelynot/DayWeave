/* Published single-event references. No conversion between exercises, games or competitive ranks.
   Sources, editions, and the calculation of the two race means are documented in docs/growth.md. */
(function(root){
  'use strict';
  const C=typeof module==='undefined'?root.DayCore:require('./core.js');
  const bands=Array.from({length:8},(_,i)=>20+i*5);
  const label=age=>age+'–'+(age+4)+' 岁';
  const info={
    f:{name:'女',press:'跪卧撑',
      // Mean for 2020, then the lower bounds for 60, 75 and 85 points (2023 edition).
      grip:[[26.6,26.6,27,27.2,27.3,27,26,25.4],
        [23,23,23.4,23.6,23.8,23.4,22.5,21.9],[27,27,27.4,27.6,27.8,27.4,26.4,25.7],
        [30,29.9,30.3,30.5,30.6,30.2,29.2,28.5]],
      reps:[[18.6,18,18.2,18.3,18,17.6,16.4,15.3],
        [11,11,11,11,10,10,9,8],[19,18,18,18,18,17,16,14],[25,24,24,24,24,24,22,20]]},
    m:{name:'男',press:'俯卧撑',
      grip:[[43.5,44.4,44.7,44.1,43.8,43.1,41.9,40.2],
        [38.4,39.2,39.4,39,38.7,38.1,37,35.1],[44.3,45.2,45.5,45,44.6,43.9,42.7,40.9],
        [48.5,49.5,49.7,49.2,48.7,48,46.8,45]],
      reps:[[23.4,21.8,20.7,19.8,18.9,17.6,15.7,14],
        [15,14,13,13,12,11,9,8],[23,22,21,20,19,17,15,14],[30,28,27,26,24,23,20,18]]}
  };
  const lines=[60,75,85];
  function valid(r){
    return C.isObject(r)&&Object.keys(r).every(k=>['sex','band','grip','reps'].includes(k))&&
      ['f','m'].includes(r.sex)&&bands.includes(r.band)&&(r.grip!=null||r.reps!=null)&&
      (!C.has(r,'grip')||(Number.isFinite(r.grip)&&r.grip>0&&r.grip<=200&&Math.round(r.grip*10)/10===r.grip))&&
      (!C.has(r,'reps')||(Number.isInteger(r.reps)&&r.reps>=0&&r.reps<=1000));
  }
  function compare(r){
    const pos=bands.indexOf(r.band),sex=info[r.sex];
    if(!sex||pos<0)return [];
    return ['grip','reps'].map(key=>{
      const [mean,...marks]=sex[key].map(list=>list[pos]),value=r[key];
      const count=marks.filter(t=>value!=null&&value>=t).length;
      return {key,mean,marks,value,score:count?lines[count-1]:0,name:key==='grip'?'握力':sex.press,unit:key==='grip'?'kg':'次'};
    });
  }
  function suggested(db,date){
    for(const d of C.recordDays(db,date)){
      const {norm,measure}=db.days[d],r=measure?.report;
      // Suggest a comparison group only. Measurements never manufacture a fitness result.
      if(norm&&d.slice(0,4)===date.slice(0,4))return {sex:norm.sex,band:norm.band,from:'上次体测'};
      if(r?.age>=20&&r.age<60&&d.slice(0,4)===date.slice(0,4)&&['男','女'].includes(r.sex))
        return {sex:r.sex==='女'?'f':'m',band:Math.floor(r.age/5)*5,from:'体脂报告'};
    }
    return {sex:'',band:0,from:''};
  }
  // These markers illustrate the scale of one specific event. They never issue a sporting title.
  const landmarks=[
    [1,'初次训练','起点','先留下第一份记录，缺少数据时不判断强弱。'],
    [6,'普通成年人','同龄均值','看同年龄段的握力与规定动作，身高和体重不决定等级。'],
    [11,'规律训练者','个人进步','同一项目能重复做到比最初更好的成绩。'],
    [16,'业余专项选手','个人进步','能在不同月份重现进步，或者有多项能力在提升。'],
    [18,'三级运动员','专项标准','20:57.80','17:06.00'],
    [21,'二级运动员','专项标准','19:21.15','15:55.72'],
    [24,'一级运动员','专项标准','17:10.00','14:40.00'],
    [26,'运动健将','专项标准','16:00.00','14:10.00'],
    [28,'国际级运动健将','专项标准','15:30.00','13:31.40'],
    [29,'巴黎奥运决赛选手','完赛均值','14:44.93','13:22.97'],
    [30,'巴黎奥运冠军','夺冠成绩','14:28.56','13:13.66']
  ].map(([level,name,kind,detail,men])=>({level,name,kind,detail,men:men||''}));
  const api={bands,label,info,lines,valid,compare,suggested,landmarks};
  if(typeof module!=='undefined')module.exports=api;else root.DayStandards=api;
})(globalThis);
