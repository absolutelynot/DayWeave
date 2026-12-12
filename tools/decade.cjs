'use strict';
// Deterministic synthetic data. No date, training setting or activity comes from a real profile.
const C=require('../app/src/main/assets/core.js');
const G=require('../app/src/main/assets/growth.js');
const M=require('../app/src/main/assets/moves.js');
const S=require('../app/src/main/assets/storage.js');
function tenYears(rate=3,withLife=false,progress=true){
  const start='2014-01-06',db=C.create(start);
  const N=require('../app/src/main/assets/nutrition.js'),K=require('../app/src/main/assets/foods.js');
  const plate=N.plateOf(K.lookup.eggNoodle);
  const ids=['squat','push','row','plank','curl','wallslide'];
  const entry=(kind,title,time)=>({kind,title,time,hint:'日常安排',status:'done',updated:time,slot:''});
  const workout=ids.map(id=>({id,unit:M.get(id).unit,goal:10,rest:90,targets:[10,10,10],
    feedback:'fine',reason:'延续上次练习的次数，保持动作稳定。',change:'hold',
    sets:[1,2,3].map(()=>({done:true,reps:10,...(M.get(id).db?{kg:3}:{})}))}));
  const stages=[0,1,2,3].map(step=>workout.map(ex=>{
    const n=10+step*(ex.unit==='秒'?5:1);
    return {...ex,goal:n,targets:[n,n,n],sets:ex.sets.map(s=>({...s,reps:n}))};
  }));
  for(let i=0;i<520*7;i++){
    const day=C.shift(start,i),weekday=i%7;
    if(weekday%2===0&&weekday/2<rate)
      C.writeEntry(db,day,'strength',{...entry('gym','居家力量','18:00'),workout:stages[!progress?0:i<84?0:i<182?1:i<364?2:3],feel:'fine'});
    if(!withLife)continue;
    if(weekday<5)C.writeEntry(db,day,'walk',{...entry('walk','晚间步行','19:00'),minutes:25,feel:'easy'});
    if(weekday===5)C.ensureDay(db,day).measure={period:'morning',weight:60};
    for(const k of ['breakfast','lunch','supper']){
      C.writeEntry(db,day,k,{...entry('meal','一餐','12:00'),plate,choice:N.name(plate),foods:N.groupNames(plate),note:'适量主食，蔬菜两份，记得喝水。'});
    }
    for(let s=1;s<=3;s++)C.writeEntry(db,day,'item'+s,entry('life','生活打卡','16:00'));
  }
  return {db,end:C.shift(start,520*7-1)};
}
if(require.main===module){
  const stable=tenYears(3,false,false);
  console.log('Fixed load and reps, no measurable progress',G.profile(stable.db,stable.end).level);
  for(const rate of [1,2,3]){
    for(const life of [false,true]){
      const {db,end}=tenYears(rate,life);
      const raw=JSON.stringify(db);
      S.validate(db);
      const start=performance.now(),p=G.profile(db,end),ms=Math.round(performance.now()-start);
      console.log({rate,life,bytes:Buffer.byteLength(raw),ms,xp:p.xp,level:p.level,awards:p.awards});
    }
  }
}
module.exports={tenYears};
