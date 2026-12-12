/* Repeatable at-home observations, with no age norms or composite fitness score. */
(function(root){
  'use strict';
  const C=typeof module==='undefined'?root.DayCore:require('./core.js');
  const sections=[
    ['上肢','pull','push','incline'],
    ['下肢与平衡','squat','chair30','heelRaise','balance'],
    ['臀部与核心','single','doubleBridge','plank','deadbug'],
    ['耐力','walk']
  ];
  const choices={
    pull:['正握引体','pull',['pull'],'正握固定杠，身体不摆动。下巴过杠后控制下放。只记完整次数，辅助引体请单独做训练记录。'],
    push:['标准俯卧撑','push',['push'],'支撑时从头到脚跟成直线，按同样深度下降后推起。腰开始下沉就结束。'],
    incline:['上斜俯卧撑','incline',['incline'],'双手撑在牢固台面，躯干保持一条线。每次用同一高度的台面，和标准俯卧撑分开比较。'],
    squat:['徒手深蹲','squat',['squat','squatHR'],'脚跟踩稳，膝盖随脚尖方向，按相同深度和节奏做。计完整次数，可另记最高心率。'],
    chair30:['30 秒坐站','stand',['chair30'],'稳固无轮椅子靠墙，双脚踩实，双臂交叉抱胸。30 秒内坐稳再站直，记完整站起数。需要手撑或站不稳就停。'],
    heelRaise:['扶稳提踵','heel',['heelRaise'],'手扶稳固台面，双脚一起慢慢提起脚跟，再控制落下。以相同幅度计数，避免弹起。'],
    balance:['单脚站立','balance',['balanceL','balanceR'],'睁眼面对墙，手指轻触墙面。抬起一脚，骨盆摆动、需要用力扶墙或脚落地即停。按支撑脚分左右，各最多 30 秒。'],
    single:['单腿臀桥','single',['bridgeL','bridgeR'],'按支撑脚分左右计数。脚跟靠近臀部，骨盆保持水平。腿后侧代偿、抽筋或不稳就停，可改双腿版。'],
    doubleBridge:['双腿臀桥','bridge',['doubleBridge'],'双脚踩稳，收臀抬髋到肩、髋、膝大致成直线，再控制下降。不要靠腰往上顶。'],
    plank:['平板支撑','plank',['plank','plankHR'],'肘在肩下，轻收腹并保持呼吸。记录能保持姿势的秒数，腰累或塌腰就停，不追求硬撑。'],
    deadbug:['死虫式','deadbug',['deadbug'],'仰卧屈髋屈膝，交替伸出对侧手脚，左右各做一次算一对。腰背开始拱起就结束。'],
    walk:['快走','walk',['walkMinutes','walkHR'],'选熟悉的平坦路线，尽量保持相近时长和体感。配速和心率可以选填，有运动截图可直接从步行记录导入。']
  };
  const usual=['pull','push','squat','single','plank','walk'];
  const kinds=Object.keys(choices);
  const values=kinds.flatMap(k=>choices[k][2]);
  const included=t=>kinds.filter(k=>choices[k][2].some(name=>t[name]!=null)||
    (k==='walk'&&!!(t.walkNote||t.pace||t.walkStart||t.wear))||(k==='squat'&&!!t.squatNote)||
    (k==='single'&&!!(t.bridgeNote||t.unstable))||(k==='plank'&&!!(t.plankNote||t.backTired)));
  function suggest(db,date){
    const t=C.baseline(db,date);
    const items=['push','squat',t.unstable?'doubleBridge':'single',t.backTired?'deadbug':'plank','walk'];
    if(t.push===0)items[0]='incline';
    if(t.pull!=null)items.unshift('pull');
    return {items,why:[t.unstable?'单腿臀桥曾不稳，先看双腿控制':'',t.backTired?'平板支撑曾腰累，先看死虫式控制':'',
      t.push===0?'标准俯卧撑尚未完成，可从上斜开始':''].filter(Boolean).join('。')};
  }
  function history(db,date,key){
    if(!values.includes(key))return [];
    return C.recordDays(db,date).reverse().map(day=>({day,value:db.days[day].test?.[key]})).filter(p=>p.value!=null);
  }
  function summary(t){
    return values.filter(k=>t[k]!=null).map(k=>C.testFields[k][0]+' '+t[k]+C.testFields[k][1]).join(' · ');
  }
  function fromPrevious(db,date){
    const previous=C.lastTest(db,C.shift(date,-1));
    return {date:previous.date,items:included(previous)};
  }
  const api={sections,choices,usual,kinds,values,included,suggest,history,summary,fromPrevious};
  if(typeof module!=='undefined')module.exports=api;else root.DayAssess=api;
})(globalThis);
