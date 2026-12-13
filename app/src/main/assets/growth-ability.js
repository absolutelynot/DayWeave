'use strict';
const GrowthAbility=(()=>{
  const S=window.DayStandards;
  function landmark(m){
    const body=m.men?`<div class="level-times"><span>女子 <b>${m.detail}</b></span><span>男子 <b>${m.men}</b></span></div>
      <small>场地 5,000 米 · 分:秒 · ${m.level<29?'体育总局 2026 标准':'巴黎 2024 奥运会'}</small>`:
      `<p>${m.detail}</p>`;
    return `<section class="level-reference"><header><b>${m.name}</b><small>${m.kind}</small></header>
      ${body}<small>现实参照 · 不代表本人竞技等级</small></section>`;
  }
  function realScale(){
    openSheet('现实参照',`<p class="intro">成长等级记录你自己的积累。以下人群标签只作参照，同一人的力量、速度和耐力也可能处在不同水平。</p>
      ${sub('日常与专项')}${S.landmarks.filter(m=>!m.men).map(m=>`<div class="scale-row"><b>Lv.${m.level} · ${m.name}</b>
        <p>${m.detail}</p></div>`).join('')}
      ${button('看同龄人的握力和规定动作均值'+arrow(15),'normBook','','secondary block')}
      ${sub('田径 · 场地 5,000 米')}
      <p class="caption">同一个项目下的现实成绩，单位为分:秒。不同项目之间不折算，手表上的步行、路跑成绩也不套用这个标准。</p>
      <table class="scale-table"><thead><tr><th>参照</th><th>女子</th><th>男子</th></tr></thead><tbody>
      ${S.landmarks.filter(m=>m.men).map(m=>`<tr><th><small>Lv.${m.level} · ${m.kind}</small><b>${m.name}</b></th>
        <td>${m.detail}</td><td>${m.men}</td></tr>`).join('')}</tbody></table>
      <p class="caption">专项标准为国家体育总局 2026 年 8 月版《田径运动员技术等级标准》电计成绩线。授予称号还需要符合比赛资格和管理办法。日循不授予称号。</p>
      <p class="caption">奥运数据取自世界田联公布的巴黎 2024 决赛成绩。均值按女子 16 人、男子 22 人的有效完赛时间计算。决赛名次和成绩受该场比赛影响。</p>`);
  }
  function reportCard(r){
    const extra=r.gains>=2?'已确认 · '+r.months+' 个月':r.gains?'再出现 1 天':'留作比较';
    const info=r.timed?'只记录时长可累计运动日。补充距离、速度或配速后能比较表现。':
      r.gains?`最近一次高于起点 · ${r.bestDate}<br>${r.better}`:'在相同条件下按自己的节奏练习。';
    return `<details class="skill-evidence"><summary><span><b>${r.name}</b><small>${r.source} · ${r.days} 天</small></span>
      <em class="${r.gains>=2?'verified':''}">${extra}</em></summary>
      <div class="ability-compare"><span><small>起点 · ${r.when}</small>${r.baseline}</span>
        <span><small>最近 · ${r.date}</small>${r.last}</span></div><p>${info}</p>
        ${r.source==='力量'?linkBtn('查看逐组记录','progressFor',r.id):''}</details>`;
  }
  function overview(p){
    const v=p.ability,goal=p.checks.find(c=>c.level>p.level);
    const latest=v.markers[0],hasRows=v.rows.length;
    const milestones=p.checks.map(c=>`<div class="gate-item"><b>Lv.${c.level}</b>
      <span>${c.title}<small>${c.progress}</small></span><em>${c.ok?'已满足':'待达成'}</em></div>`).join('');
    return `<section class="gate-box gate-feature">
      <b>${goal?'下一道能力关 · Lv.'+goal.level:'能力条件已全部达成'}</b>
      <p>${goal?goal.title:p.capped?'等级已满，动作表现和徽章继续累计。':'继续按自己的节奏练习，经验达到相应门槛后升级。'}</p>
      <small>${goal?(goal.ok?'条件已满足 · 还差 '+Math.max(0,G.required(goal.level)-p.xp)+' XP':goal.progress):'已确认进步 '+v.improved+' 项'} · 累计 ${p.xp} XP</small>
      ${p.blocked?'<small>经验已够，达标后自动晋级。多出的经验全部保留。</small>':''}</section>
      <details class="all-gates"><summary>全部能力关卡</summary>${milestones}</details>
      ${sub('我的实绩',tag(v.improved+' 项进步已确认','sand'))}
      <p class="caption">同项比第一次有提升，再有一天也超过起点，就算进步已确认。保持月数只统计有提升记录的不同自然月，可以间断。</p>
      ${hasRows?v.rows.slice(0,4).map(reportCard).join(''):hint('开始训练或记录一次步行，获得自己的比较起点。','flag')}
      ${hasRows>4?`<details><summary>其余 ${hasRows-4} 组记录</summary>${v.rows.slice(4).map(reportCard).join('')}</details>`:''}
      <details><summary>哪些成绩可以比较</summary>
        <p class="caption">力量要求同动作、同单位、同组数、稳定达标。按各组最少次数或秒数比较，负重不减时多 1 次或多 5 秒，或次数和时长不减时增加重量。哑铃需逐组有一致的实际重量。动作不稳或不适不作进步依据。</p>
        <p class="caption">居家测试和训练分开。左右分开测量时两边都要有，取较低一侧。只比较同一项目，尽量保持动作幅度、支撑高度等条件一致。</p>
        <p class="caption">步行、跑步、骑行和游泳各自比较，单次至少 1 分钟。时长相差不超过 20% 时均速提高至少 5%，或均速不降、时长增加至少 20%。两次都填了心率或感受时，平均心率增幅超过 5 次/分或感受更吃力的记录不作进步依据。拳击、其他有氧和只记时长的运动不判断提速。</p>
        <p class="caption">同一动作的多个组数或测试不能重复算多项。采用历史达成记录，休息不降级。以上是日循的游戏规则，不能用于判断当前身体状态或决定是否加量。</p>
      </details>
      ${sub('现实参照')}
      ${row('stats','国民体测对照',latest?latest.date+' · '+latest.tests.map(x=>x.name+' '+x.value+x.unit).join('，'):'可选 · 同龄均值与官方单项分数线','normBook')}
      ${row('flag','从普通成年人到奥运冠军','查看各关键等级标注的依据','realScale')}`;
  }
  function comparison(r){
    if(!r.sex||!r.band)return hint('选好性别和测试当天的年龄段，即可查看对应均值。','stats');
    const values=S.compare(r);
    return `<table class="scale-table norm-table"><thead><tr><th>对照项</th><th>握力 kg</th><th>${values[1].name} 次</th></tr></thead>
      <tbody><tr><th>同龄均值</th>${values.map(v=>`<td>${v.mean.toFixed(1)}</td>`).join('')}</tr>
      ${S.lines.map((line,i)=>`<tr><th>${line} 分线</th>${values.map(v=>`<td class="${v.score>=line?'hit':''}">${v.marks[i]}</td>`).join('')}</tr>`).join('')}
      <tr><th>实测</th>${values.map(v=>`<td>${v.value??'—'}<small>${v.value==null?'':v.score?'达 '+v.score+' 分线':'未到 60 分线'}</small></td>`).join('')}</tr>
      </tbody></table>`;
  }
  function normBook(){
    const dated=C.recordDays(db,dateNow).filter(d=>db.days[d].norm);
    const current=dateNow;
    const form=openSheet('国民体测对照','',f=>{
      const date=textValue(f,'normDate'),r=read(f);
      if(!C.validDate(date)||date>dateNow||date!==loaded)throw Error('先核对测试日期');
      if(!S.valid(r))throw Error('请核对年龄组、性别，并填写至少一项标准测定成绩');
      if(!checked(f,'normConfirm'))throw Error('请确认测定方法，同名训练不用重复录入');
      commit(d=>{C.ensureDay(d,date).norm=r;},{close:'all',reward:true,message:'体测对照已保存',undo:true});
    });
    let loaded='';
    function fill(date){
      const actual=db.days[date]?.norm,v=actual||S.suggested(db,date);
      loaded=date;
      $('.body',form).innerHTML=`<p class="intro">可以只查表。已有国民体质测定成绩时，再填写对应单项。</p>
        <div class="norm-chooser">
        ${input('normDate','测定日期',date,'date','min="1900-01-01" max="'+dateNow+'" required')}
        <label class="field"><span>测定时年龄段</span><select name="normBand"><option value="">选择年龄段</option>
          ${S.bands.map(b=>`<option value="${b}" ${b===v.band?'selected':''}>${S.label(b)}</option>`).join('')}</select></label></div>
        ${chips('normSex',[['f','女性 · 跪卧撑'],['m','男性 · 俯卧撑']],v.sex)}
        ${v.from?`<p class="caption">分组参考${v.from}，请按测定当天的情况核对。</p>`:''}
        <div class="norm-values"></div>
        <p class="caption">均值来自第五次国民体质监测（2020）。分线取自《国民体质测定标准（2023 年修订）》成人单项表 2-12、2-13、2-16、2-17，显示达到该分值的最低要求。仅比较单项，不换算综合评分。</p>
        ${sub(actual?'已记录成绩':'录入已有成绩',tag('可选'))}
        <div class="norm-chooser">
          ${numeric('grip',['握力','kg',.1,200],v.grip,'0.1')}
          <div class="norm-reps"></div>
        </div>
        <p class="caption">根据标准测定报告填写，未测留空。女性跪卧撑与标准俯卧撑、上斜俯卧撑分别记录。请勿将普通训练或手表估算代入。</p>
        ${toggle('normConfirm','已核对测定方法和分组',!!actual,'最高达到的单项分线可以满足部分能力关卡，不额外获得 XP。')}
        ${submit(actual?'保存修改':'保存体测成绩',actual?button('删除','normDelete',date,'secondary red'):'')}
        ${dated.length?sub('对照历史',button('记今天','normDay',dateNow,'link'))+dated.map(d=>{
          const r=db.days[d].norm;
          return button(`<b>${d}</b><small>${S.compare(r).filter(x=>x.value!=null).map(x=>x.name+' '+x.value+x.unit).join(' · ')}</small>${arrow()}`,'normDay',d,'norm-row');
        }).join(''):''}`;
      reps(v.sex,v.reps);
      update();form.scrollTop=0;
    }
    function reps(sex,value){
      $('.norm-reps',form).innerHTML=sex?numeric('reps',[S.info[sex].press,'次',0,1000],value,'1'):'';
    }
    function read(f){
      const r={sex:textValue(f,'normSex'),band:Number(textValue(f,'normBand'))};
      for(const k of ['grip','reps'])if(textValue(f,k))r[k]=Number(textValue(f,k));
      return r;
    }
    function update(){
      $('.norm-values',form).innerHTML=comparison(read(form));
    }
    form.addEventListener('change',e=>{
      const el=e.target;
      if(el.name==='normDate'){
        if(C.validDate(el.value)&&el.value<=dateNow)fill(el.value);
        return;
      }
      if(el.name==='normSex')reps(el.value);
      if(el.name!=='normConfirm')form.elements.normConfirm.checked=false;
      update();
    });
    form.addEventListener('input',e=>{
      if(['grip','reps'].includes(e.target.name)){
        form.elements.normConfirm.checked=false;update();
      }
    });
    currentSheet().normDay=fill;
    fill(current);
  }
  Object.assign(actions,{realScale,normBook,
    normDay:date=>currentSheet().normDay(date),
    normDelete:date=>confirmAction('删除体测对照？','仅移除 '+date+' 的标准化体测成绩，保留居家测试和训练。成长等级会重算。',
      ()=>commit(d=>{delete d.days[date].norm;},{close:'all',message:'已移除体测对照',undo:true}),'删除',true)
  });
  return {landmark,overview,comparison};
})();
