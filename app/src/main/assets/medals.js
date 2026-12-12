/* Rules are immutable. Progress and first unlock dates come from records, never from counters on disk. */
(function(root){
  'use strict';
  const M=typeof module==='undefined'?root.DayMoves:require('./moves.js');
  const groups=[
    ['strength','力量训练','dumbbell'],['habit','日积月累','calendar'],['mix','组合挑战','target'],
    ['parts','部位专精','user'],['moves','动作图鉴','flag'],['cardio','步行与有氧','walk'],
    ['test','体能观察','stats'],['trail','等级之旅','flag']
  ];
  const families=[];
  const series=(key,group,title,icon,unit,targets,rule,names={},extra={})=>{
    families.push({key,group,title,icon,unit,targets,rule,names,...extra});
  };
  const days=[3,7,15,30,50,75,100,150,200,300,500,750,1000,1500,2000];
  const weeks=[2,4,8,13,20,26,39,52,78,104,156,208,260,312,365,416,468,520,650,780,1040];
  const skills=[3,7,12,20,30,50,75,100,150,200,300,500,750,1000];
  const practice=[5,10,20,30,50,75,100,150,200,300,500,750,1000];
  series('gym','strength','力量足迹','flag','天',[1,3,5,8,12,20,30,40,50,75,100,125,150,200,250,300,365,400,500,600,700,800,900,1000,1200,1500,1800,2000,2500,3000],
    '完成力量练习并记录至少一组。同日多练只算一天。',{1:'初次出发',3:'三次启程',5:'五日小成',8:'渐入节奏',12:'稳扎稳打',30:'三十而立',50:'半百足迹',100:'百日筑基',365:'日积成岁',1000:'千日不辍',3000:'三千里程'});
  series('full','strength','稳定发挥','target','天',[1,...days],
    '当天完成的力量清单里，每组都达到目标，没有跳过、动作不稳或不适反馈。',{1:'全组达标',3:'渐入佳境',50:'从容不迫',100:'百炼成钢',1000:'千锤百炼'});
  series('pb','strength','个人突破','chart','天',[1,2,3,5,8,12,20,30,40,50,75,100,150,200,250,300,400,500],
    '全组稳定达标时，同一动作、同一单位比以往同重总量更高，或在原有负重基础上提高重量。按天计。',{1:'突破自我',2:'更进一步',5:'再上台阶',12:'拾级而上',50:'攀登者',100:'精益求精'});
  series('sets','strength','积少成多','dumbbell','组',[30,60,100,150,200,300,500,800,1000,1500,2000,3000,5000,7500,10000,15000,20000,25000,30000,40000,50000],
    '只累计稳定达标动作的实做组数，不含体测。分左右的动作按一组计。',{30:'水滴石穿',100:'百组成就',1000:'千组之路',10000:'万组如一'});
  series('body','strength','徒手时光','user','天',days,'当天至少一项无器械动作稳定达标。',{3:'随地开练',30:'徒手达人'});
  series('db','strength','哑铃伙伴','dumbbell','天',[1,...days],'当天至少一项哑铃动作稳定达标且每组都记录了实际重量。',{1:'初握哑铃',7:'渐有分量',100:'百日铁友'});
  series('repeat','strength','熟能生巧','repeat','天',practice,'稳定达标的动作中，有一项在更早的日期也曾稳定达标。每天最多计一次。',{5:'温故知新'});
  series('singleLog','strength','自主练习','edit','天',practice,'用临时跟练或单动作记录，完成至少一个稳定达标的动作。',{5:'自由练习生'});
  series('diverse','strength','探索动作','search','种',[5,8,12,16,20,24,M.ids.length],
    '累计稳定达标的不同力量动作。不同重量或次数仍算同一动作。',{5:'打开动作库',8:'触类旁通',12:'多面手',16:'融会贯通',20:'博采众长',24:'动作收藏家',[M.ids.length]:'全图鉴'});
  series('groups','parts','部位探索','dumbbell','个',[4,5,6],'不同主练部位各完成至少一个稳定达标的动作。可以分开练。',{4:'四方探索',5:'五路并进',6:'全面发展'});
  series('runWeeks','habit','连续力量周','repeat','周',[2,3,4,6,8,12,16,20,26,39,52],
    '历史最长连续力量周。每周至少一天，周一开始。中断不影响已获得的徽章。',{2:'周周见',3:'三周之约',4:'四周同行',12:'一季相伴',26:'半年相伴',52:'全年同行'});
  series('active','habit','运动日历','sun','天',[3,7,14,21,30,50,75,100,150,200,250,300,365,500,750,1000,1200,1500,1800,2000,2500,3000,3650,4000,5000],
    '累计有力量训练或有时长的步行、有氧记录的天数。同一天只算一次，无需连续。',{7:'七日足迹',21:'习惯萌芽',365:'攒满一年',1000:'千日旅人',3650:'十年光阴'});
  series('weeks','habit','运动周历','calendar','周',weeks,'有运动记录的不同自然周，中断后回来继续累积。',{2:'下周再见',13:'一季足迹',52:'五十二周',260:'五年同行',520:'十年常青',1040:'二十年之约'});
  series('two','habit','每周两练','plan','周',weeks,'一周里在至少两个不同日子练力量。累计符合的周数，不要求连续。',{2:'双日之约',26:'双练成习',52:'从容有序',520:'岁月见证'});
  series('months','habit','月月留印','moon','月',[2,3,6,9,12,15,18,21,24,30,36,42,48,54,60,72,84,96,108,120,144,180,240],
    '累计有运动记录的不同自然月。休息不会清空进度。',{2:'跨月之约',3:'一季时光',6:'半载相随',12:'十二月令',24:'两轮春夏',60:'五载同行',120:'十年一剑',240:'廿载风华'});
  series('season','habit','四季轮转','leaf','季',[2,4,6,8,10,12,16,20,24,28,32,36,40,44,48,52,56,60,80],
    '累计有运动记录的不同季度。每年 1、4、7、10 月开启新的一季。',{4:'四季皆宜',20:'二十季',40:'四十季如一'});
  series('return','habit','再出发','wind','次',[1],'中间至少 7 天没有运动记录，之后重新记录了运动。',{1:'欢迎回来'});
  for(const [key,title,icon,months] of [
    ['spring','春日踏青','leaf','3–5'],['summer','盛夏微风','sun','6–8'],
    ['autumn','秋日收获','apple','9–11'],['winter','冬日暖阳','moon','12、1、2']
  ])series(key,'habit',title,icon,'天',[5,15,30,50,75,100,150,200,300,400,500,750,1000],months+' 月的运动日，逐年累积。',{5:title});
  for(const [i,group] of M.groups.entries()){
    const title=['胸有成竹','背部有力','下盘稳固','肩上风景','双臂有力','稳住核心'][i];
    series('part'+i,'parts',group+'训练','user','天',skills,'主练部位为'+group+'的动作稳定达标。一天最多计一次。',{3:title},{part:group});
  }
  const moves={
    pull:'引体向上',row:'单臂划船',prone:'俯卧提拉',push:'标准俯卧撑',incline:'上斜俯卧撑',squat:'徒手深蹲',bridge:'双腿臀桥',
    lateral:'侧平举',plank:'平板支撑',goblet:'杯式深蹲',hinge:'哑铃硬拉',floor:'地板卧推',press:'哑铃推举',curl:'哑铃弯举',
    hammer:'锤式弯举',kickback:'臂屈伸',fly:'反向飞鸟',lunge:'负重弓步',calf:'哑铃提踵',march:'负重踏步',
    deadbug:'死虫式',bird:'鸟狗式',single:'单腿臀桥',wallslide:'面墙滑臂',closewall:'墙面俯卧撑',hipfold:'徒手髋折叠',
    backstep:'徒手弓步',heel:'徒手提踵'
  };
  for(const id of M.ids){
    const m=M.get(id),short=moves[id]||m.name;
    series('move-'+id,'moves',short,id==='pull'?'flag':m.db?'dumbbell':m.unit.startsWith('秒')?'timer':'user','天',
      [2,4,7,12,20,30,50,75,100,150,200,300,500,750,1000],
      m.name+'的所有组都达到当次目标，且未反馈动作不稳或不适。同一天只计一次。',{},
      {move:id,part:m.group,equipment:M.equipment(id),full:m.name});
  }
  for(const [key,title,parts,icon] of [
    ['opposing','推拉平衡',['胸部','背部'],'repeat'],['base','稳固根基',['臀腿','核心'],'target'],
    ['upper','上肢协作',['胸部','背部','肩部','手臂'],'dumbbell'],['whole','全身协作',M.groups,'user']
  ])series(key,'mix',title,icon,'周',[2,4,8,13,20,26,39,52,78,104,156,208,260,364,520],
    '在一周内覆盖'+parts.join('、')+'，各有稳定达标的动作。可以分开完成，按周累计。',{2:title});
  series('hybrid','mix','动静有序','heart','周',weeks,'一周内既有稳定达标的力量动作，又有记录时长的步行或有氧。可以分开完成。',{2:'刚柔并济',52:'双线同行'});
  series('both','mix','灵活切换','adjust','周',weeks,'在同一周分别完成无器械动作与有重量记录的哑铃动作，均稳定达标。',{2:'徒手与铁'});
  series('range','mix','动作万花筒','flag','种',[3,5,8,10,12,15,18,20,24,28],'有多少不同动作分别在至少 10 天稳定达标。',{3:'三项拿手',10:'十项全能'});
  series('triple','mix','三组引体','flag','次',[1,2,3,4,5,6,7,8,9,10,12,15],
    '同一次正握引体向上稳定达标，至少三组分别完成目标次数。取历史第三高组的次数。只按当前能力练习。',{1:'三组起步',3:'引体三乘三',5:'引体三乘五',10:'引体三乘十'});
  series('cardio','cardio','有氧伙伴','heart','天',days,'完成并记录时长的步行、跑步或其他有氧，按天累计。',{3:'轻松起步',50:'有氧常客'});
  series('walk','cardio','步步生风','walk','天',[2,...days],'完成步行并记录时长。同日多次步行合计一天。',{2:'一起散步',15:'走走停停',100:'百日漫步'});
  series('run','cardio','跑步旅程','wind','天',[1,...days],'在记录运动中选择跑步，有实际时长。一天只计一次。',{1:'第一跑',30:'跑者足迹'});
  series('hours','cardio','时光累积','clock','小时',[1,2,5,10,15,20,30,50,75,100,150,200,250,300,400,500,600,750,1000,1250,1500,2000,2500,3000,4000,5000],
    '累计完成的步行和有氧时长。按实际秒数加总，计满一小时再显示。',{1:'第一个小时',100:'百小时旅人',1000:'千小时旅人'},{scale:3600});
  for(const sport of ['walk','run']){
    const label=sport==='walk'?'步行':'跑步';
    series(sport+'Km','cardio',label+'里程',sport==='walk'?'walk':'wind','公里',
      [5,10,20,30,42,50,75,100,150,200,300,500,750,1000,1250,1500,2000,2500,3000,4000,5000,6000,7500,10000,12500,15000,20000,25000,30000],
      '只累计有实际距离的'+label+'，可分多天完成，不从配速推算。',{42:label+'长旅',100:label+'百公里',1000:label+'千公里',10000:label+'万公里'},{scale:1000});
  }
  series('test','test','体能足迹','stats','月',[2,3,4,6,9,12,18,24,30,36,42,48,60,72,84,96,108,120,180,240],
    '在不同月份留下至少一项体能测试实测结果。无需冲击极限。',{2:'再次相见',12:'十二份答卷'});
  series('review','test','回看变化','chart','项',[1,2,3,4,5,6,8,10,12],
    '同一测试项目在不同月份都留下过实测结果。累计这样的项目数，无需提高成绩。',{1:'回望起点',6:'六项回顾',12:'全项回顾'});
  series('trail','trail','成长之路','flag','级',Array.from({length:29},(_,i)=>i+2),
    '经验和对应阶段的能力条件都满足时点亮。徽章本身不额外增加经验。',
    {2:'初次升级',5:'小有成就',6:'踏实起步',10:'渐行渐稳',11:'跨过门槛',16:'专项进阶',21:'经得起时间',26:'登上高峰',30:'巅峰纪念'});
  series('confirmed','trail','进步项目','stats','项',[1,2,3,4,5,7,10,15,20,25],
    '同一项目比起点进步，在不同的两天做到。用「能力进步」查看每项的比较条件。',{1:'实力见证',3:'三项精进',10:'一专多能'});
  series('maintained','trail','保持进步','repeat','月',[2,3,4,6,9,12,18,24,30,36,48,60,120],
    '同一项目高于起点的自然月数，取所有可比项目中的最大值。不需要连续，也不要求反复刷新最好成绩。',{2:'站稳脚跟',6:'根深叶茂',12:'长久实力',120:'十年积淀'});
  const byKey=new Map(families.map(f=>[f.key,f]));
  const catalogue=families.flatMap(f=>f.targets.map((target,i)=>{
    const suffix=f.key==='triple'?target+' 次 × 3 组':target+' '+f.unit;
    const name=f.names[target]||f.title+' · '+suffix;
    const desc=f.key==='triple'?'至少 3 组，每组 '+target+' 次':f.title+' · '+suffix;
    return {id:f.key+'.'+target,key:f.key,group:f.group,name,desc,target,icon:f.icon,unit:f.unit,stage:i+1,
      count:f.targets.length,tier:Math.floor(i*5/f.targets.length),title:f.title,rule:f.rule,
      search:[name,desc,f.part,f.full,f.equipment,f.rule].join(' ').toLowerCase(),move:f.move||'',part:f.part||''};
  }));
  const originals=['gym.1','full.1','pb.1','runWeeks.2','groups.6','gym.12'];
  // Give first-time visitors a cross-section, then alternate series within each stage.
  const order=m=>originals.includes(m.id)?originals.indexOf(m.id):100+m.stage;
  function counter(){
    const totals=new Map(),unlocks=new Map(),cursor=new Map();
    function add(key,date,delta=1,max=false){
      const f=byKey.get(key),old=totals.get(key)||0;
      const raw=max?Math.max(old,delta):old+delta;
      if(raw<=old)return;
      totals.set(key,raw);
      let i=cursor.get(key)||0;
      while(i<f.targets.length&&raw>=f.targets[i]*(f.scale||1)){
        unlocks.set(key+'.'+f.targets[i],date);i++;
      }
      cursor.set(key,i);
    }
    function result(){
      return catalogue.map(m=>{
        const f=byKey.get(m.key),count=totals.get(m.key)||0;
        const value=f.scale===1000?Math.floor(count/10)/100:Math.floor(count/(f.scale||1));
        const date=unlocks.get(m.id)||'';
        return {...m,value,date,earned:!!date,front:m.stage===(cursor.get(m.key)||0)+1,
          percent:date?100:Math.min(99,Math.floor(100*count/((f.scale||1)*m.target)))};
      });
    }
    return {add,max:(key,date,n)=>add(key,date,n,true),result};
  }
  const newest=(a,b)=>b.date.localeCompare(a.date)||b.tier-a.tier;
  const closest=(a,b)=>b.percent-a.percent||a.target-a.value-(b.target-b.value);
  function filter(medals,{group='',status='all',query='',part=''}={}){
    const terms=query.trim().toLowerCase().split(/\s+/);
    const selected=medals.filter(m=>(!group||m.group===group)&&(!part||m.part===part)&&
      terms.every(q=>m.search.includes(q))&&(
        status==='lit'?m.earned:status==='dark'?!m.earned:status==='near'?m.front&&m.percent>0:true));
    if(status==='all')selected.sort((a,b)=>order(a)-order(b));
    if(status==='lit')selected.sort(newest);
    if(status==='near')selected.sort(closest);
    if(status==='dark')selected.sort((a,b)=>Number(b.front)-Number(a.front)||b.percent-a.percent);
    return selected;
  }
  const api={groups,families,counter,catalogue,filter};
  if(typeof module!=='undefined')module.exports=api;else root.DayMedals=api;
})(globalThis);
