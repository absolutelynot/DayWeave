'use strict';
function repeatText(r) {
  if(r.until===r.from)return C.shortDay(r.from);
  const days={'1234567':'每天','12345':'工作日','67':'周末'}[r.days] ||
    '周'+r.days.split('').map(n=>C.weekdays[n%7]).join('、');
  return (r.every>1?'每 '+r.every+' 周 · ':'')+days;
}
function quickAdd() {
  if(page!=='home') day=dateNow;
  openSheet('添加 · '+C.shortDay(day),`<div class="compact">
    ${row('calendar','添加日程','安排一天或重复执行','newTask')}
    ${day<=dateNow?row('scan','识别 Fitdays 报告','选择完整报告图，核对后保存','image','report','blue')+
      row('scale','体重与围度','体重、体脂率、腰腹围等','measure','','blue')+
      row('bowel','记录排便','时间、形状、颜色和排便感受','bowelAdd',day,'sand')+
      row('camera','添加体态照','拍照或从相册选，按角度对比','photoAdd','','mint')+
      row('bowl','记录饮食','补记一餐或一次加餐','quickLog','meal','apricot')+
      (day===dateNow?row('dumbbell','临时练','使用模板或自选动作，跟练并记录','quickChoice','','lilac'):row('dumbbell','补记动作','按组记录次数、时长或重量','logPicker',day,'lilac'))+
      row('walk','记录运动','快走、有氧或力量训练','quickSport')+
      row('target','体能测试','引体、俯卧撑、深蹲、臀桥、平板、快走','test','','lilac')+
      row('note','当天感受','记录睡眠、精力或其他感受','memo','','sand'):''}</div>`);
}
function templateEditor(old,recurring=false) {
  const fresh=!old;
  const date=old? (old.from>dateNow||old.from===old.until ?old.from:dateNow) : page==='home'?day:dateNow;
  const r=old || {id:C.uid(),title:'',type:'life',time:C.stamp(),days:'1234567',hint:'',from:date,alert:false};
  const weekly=old?r.from!==r.until:recurring;
  const types=Object.entries(C.types).filter(([k])=>k!=='rest').map(([k,t])=>[k,t[0]]);
  const form=openSheet(old?'编辑日程':'添加日程',`
    <div class="control"><span>类别</span>${chips('type',types,r.type)}</div>
    ${input('title','名称',r.title,'text','maxlength="36" required placeholder="例如，晚饭后散步"')}
    <div class="two">${input('time','时间',r.time,'time','required')}
    ${input('start',weekly?'开始日期':'日期',date,'date',old?'readonly':'required min="1900-01-01" max="2199-12-31"')}</div>
    ${input('hint','备注或提示',r.hint,'text','maxlength="160" placeholder="选填"')}
    <div class="control" id="slots"><span>饮食建议</span>${chips('slot',[['breakfast','早餐'],['main','正餐'],['snack','加餐']],r.slot||'main')}</div>
    <label class="field" id="slots-gym"><span>训练模板</span>
      <select name="gymTemplate">${templateOptions(r.template||(r.extra?'extra':'auto'))}</select></label>
    <div id="aerobic-time">${numeric('duration',['计划时长','分钟',1,300],r.minutes||20,'1')}</div>
    ${old?'':toggle('recurring','按周重复',weekly,'可选择星期和间隔')}
    <div class="control" id="days-of-week"><span>重复日期</span>
      ${chips('days',[1,2,3,4,5,6,7].map(n=>[String(n),C.weekdays[n%7]]),r.days.split(''),true)}
      ${chips('every',[['1','每周'],['2','每两周'],['4','每四周']],String(r.every||1))}</div>
    ${toggle('alert','到点提醒',r.alert,db.settings.notifications?'由系统安排，可能稍有延迟':'还需在「我的」中开启日程提醒')}
    ${old && weekly?hint('本次修改从 '+C.shortDay(date)+' 起生效。已打卡的内容保留原记录。','calendar'):''}
    ${submit('保存日程',old?button('移除','removeRule',r.id,'secondary red',date):'')}`, f=>{
      const repeat=old?weekly:checked(f,'recurring');
      const from=textValue(f,'start'), type=textValue(f,'type');
      const days=repeat?many(f,'days').join(''):String(C.weekday(from));
      if(!C.validDate(from) || (repeat && fresh && from<dateNow)) throw new Error('重复日程请从今天或未来开始');
      if(!days) throw new Error('请至少选择一天');
      const rule={id:r.id,time:textValue(f,'time'),title:textValue(f,'title'),type,
        hint:textValue(f,'hint'),days,from,slot:type==='meal'?textValue(f,'slot'):'',alert:checked(f,'alert')};
      if(!rule.title) throw new Error('请填写名称');
      if(repeat) rule.every=Number(textValue(f,'every'));
      else rule.until=from;
      if(type==='aerobic') rule.minutes=Number(textValue(f,'duration'));
      if(type==='gym'){
        rule.template=textValue(f,'gymTemplate');
        if(r.extra)rule.extra=true;
      }
      S.validateRule(rule);
      const saved=commit(data=>{
        if(old) C.revise(data,r.id,from,rule); else data.routines.push(rule);
        if(repeat&&(type==='gym'||r.type==='gym'))W.setup(data).managed=true;
      },{close:'all',message:'已保存日程',undo:true});
      if(saved && (!repeat || (page==='home' && fresh))) goDate(from);
    });
  const sync=()=>{
    $('#slots-gym',form).hidden=textValue(form,'type')!=='gym';
    form.elements.gymTemplate.disabled=$('#slots-gym',form).hidden;
    $('#slots',form).hidden=textValue(form,'type')!=='meal';
    $('#aerobic-time',form).hidden=textValue(form,'type')!=='aerobic';
    form.elements.duration.disabled=$('#aerobic-time',form).hidden;
    $('#days-of-week',form).hidden=old?!weekly:!checked(form,'recurring');
    if(!old) form.elements.start.min=checked(form,'recurring')?dateNow:'1900-01-01';
  };
  form.addEventListener('change',sync); sync();
}

function profileSheet() {
  const s=db.settings;
  const hasExtra=db.routines.some(r=>r.extra && (!r.until || r.until>=dateNow));
  openSheet('目标与器械',`${input('goal','我的目标',s.goal,'text','maxlength="48" required')}
    ${input('start','训练周期起点',s.start,'date','min="1900-01-01" max="2199-12-31" required')}
    <p class="caption">起点用于计算训练周数，不移动已有日程。</p>
    ${toggle('bar','有单杠',s.bar,'正握引体测试达到 2 次后安排单次练习')}
    ${toggle('dumbbell','哑铃已到位',s.dumbbell,'切换到哑铃与自重的 A、B 轮换清单。配重在「我的」单独设置')}
    ${toggle('extraGym','恢复良好后增加一天力量',s.extraGym,'从第 3 周起可加周四，前一天练过力量会改为恢复')}
    ${hint('前两周以练稳为主。对动作没把握或仍有不适时，先休息，必要时请专业人士现场指导。','leaf')}
    ${submit('保存设置')}`,form=>{
      const start=textValue(form,'start'),goal=textValue(form,'goal');
      if(!C.validDate(start)||!goal)throw new Error('请填写目标并选择起点');
      commit(d=>{
        Object.assign(d.settings,{start,goal,bar:checked(form,'bar'),dumbbell:checked(form,'dumbbell'),extraGym:checked(form,'extraGym')});
        if(d.settings.extraGym && !hasExtra) d.routines.push({id:C.uid(),type:'gym',title:'加练力量',
          hint:'恢复良好再加一天',time:'20:30',days:'4',from:dateNow,extra:true,alert:true});
      },{close:'all',message:'已更新目标与器械',undo:true});
    });
}
function foodGuide() {
  const mealBlock=(group,title)=>`<h3>${title}</h3>${C.meals[group].map(([n,t])=>`<div class="reading"><b>${esc(n)}</b><p>${esc(t)}</p></div>`).join('')}`;
  openSheet('点餐与加餐',`${hint('挑一份主食、一份蔬菜，再配鱼禽肉蛋或豆制品。外卖肉少时可加蛋或豆腐。','bowl','apricot')}
    ${mealBlock('main','午餐与晚餐')+mealBlock('breakfast','早餐')+mealBlock('snack','下午加餐')}
    <p class="caption">按食欲、过敏情况和个人饮食限制调整。食材可替换，记录不要求估算热量。</p>`);
}
function trainingGuide() {
  const t=C.baseline(db,dateNow), w=C.walkTarget(db,dateNow);
  const header=t.date?'参考 '+C.shortDay(t.date)+' 测试和之后的运动反馈':'可先记录一次体能测试，调整起步难度';
  openSheet('训练建议',`${hint(esc(header),'target')}
    <div class="reading"><b>快走从 ${w} 分钟开始</b><p>先慢走热身。能说话但不太能唱歌，可作为中等强度的参考。速度、心率记下来即可，不用追数值。</p>
    <p>连续三次达到安排时长并反馈轻松，下次加 2 分钟，最多到 30 分钟。觉得吃力时缩短。</p></div>
    <div class="reading"><b>第 1–2 周 · 恢复节奏</b><p>每周两次非连续力量练习。先热身 5–10 分钟，做动作时能稳定呼吸、保留余力。组间可休息 1–2 分钟，没缓过来就多休息。</p></div>
    ${t.unstable||t.backTired?hint((t.unstable?'单腿动作还不稳，先练双腿臀桥。':'')+(t.backTired?'平板换成短组，腰累或动作走样就停。':''),'wind','sand'):''}
    <div class="reading"><b>第 3–6 周 · 巩固动作</b><p>同一动作在多个训练日稳定达标，清单会小幅加次或加组。吃力或姿势不稳，先减量。建议重复练习时保持相同条件。恢复良好可在「目标与器械」开启周四加练。</p></div>
    <div class="reading"><b>第 7–12 周 · 逐步进阶</b><p>结合记录，先提高动作质量和稳定性，再考虑增加负重。每四周可用同样的方法复测围度和动作，避免反复力竭。</p></div>
    <div class="reading"><b>有氧与休息</b><p>工作间隙快走，休息日也可以选体感游戏。状态允许再逐步靠近每周 150 分钟中等强度活动。记录的有氧总时长不等于达标时长。</p></div>
    ${hint('出现疼痛、眩晕或明显异常不适就停下。持续不适请咨询专业人士。','info','sand')}
    ${button('查看力量动作','preview','','primary block')}`);
}
Object.assign(actions,{
  newTask:()=>templateEditor(null,false),newRoutine:()=>templateEditor(null,true),
  editRule(id,from){const r=db.routines.find(x=>x.id===id && x.from===from); if(r)templateEditor(r);},
  removeRule(id,from){confirmAction('移除这项日程？','从选定日期起停止安排，已保存的打卡会保留。',()=>{
    commit(d=>{
      if(d.routines.some(r=>W.regular(r)&&r.id===id&&C.active(r,from)))W.setup(d).managed=true;
      C.revise(d,id,from,null);
    },{close:'all',message:'已移除日程',undo:true});
  },'移除',true);},
  profile:profileSheet,food:foodGuide,guide:trainingGuide,
  quickSport(){openSheet('记录运动',(day===dateNow?row('play','临时练','套用模板或自选动作，带入上次的训练数据','quickChoice'):'')+
    row('note','补记单个动作','实际完成的组数、次数或负重','logPicker',day,'lilac')+
    row('walk','快走','时长、配速和心率','quickLog','walk')+
    row('heart','其他有氧','骑车、跑步或体感游戏等','quickLog','aerobic')+row('dumbbell','力量训练','自重或哑铃练习','quickLog','gym','lilac'));},
  quickLog(type){
    if(!canLog())return;
    const options=C.tasks(db,day).filter(t=>t.status==='open'&&t.type===type);
    if(options.length) {
      openSheet('选择记录方式',options.map(t=>row(C.types[type][1],t.title,t.time,'task',t.id,C.types[type][2])).join('')+
        row('plus','另外记录一次','保留已有的日程','separate',type));
    } else actions.separate(type);
  },
  separate(type) {
    const task={type,id:C.uid(),title:{walk:'快走',meal:'额外一餐',aerobic:'有氧运动',gym:'力量训练'}[type],time:C.stamp(),
      hint:'',slot:type==='meal'?'main':'',entry:{},status:'open',archived:true};
    openTask(task);
  }
});
