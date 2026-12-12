'use strict';
const GrowthView=(()=>{
  const tabs=[['home','总览'],['path','等级路线'],['ability','能力'],['shelf','徽章册'],['points','经验']];
  const states=[['all','全部'],['near','快达成'],['lit','已点亮'],['dark','未点亮']];
  const A=GrowthArt;
  const pageSize=12;
  const active=()=>currentSheet().growth;
  const pins=()=>db.settings.medalPins||[];
  const groupName=key=>G.groups.find(g=>g[0]===key)[1];
  const stats=items=>`<div class="rank-stats">${items.map(([n,label])=>`<div><b>${n}</b><small>${label}</small></div>`).join('')}</div>`;
  const done=m=>m.earned?'已点亮':m.value+' / '+m.target+' '+m.unit;
  const bar=n=>`<div class="goal-bar"><i style="width:${n}%"></i></div>`;
  const tile=m=>button(`${A.medal(m)}<b>${m.name.includes(' · ')?m.name.replace(' · ','<em>')+'</em>':m.name}</b>${m.earned?`<time>${m.date}</time>`:
    `<span>${done(m)}</span>${bar(m.percent)}`}`,'medalOpen',m.id,'medal-tile'+(m.earned?' won':'')+(pins().includes(m.id)?' pinned':''),
    '',m.name+'，'+(m.earned?m.date+' 点亮':done(m))+'，查看条件');
  const grid=list=>`<div class="medal-shelf">${list.map(tile).join('')}</div>`;
  const compact=m=>button(`${A.medal(m)}
    <span><b>${m.name}</b><small>${m.earned?m.date+' 已点亮':m.desc===m.name?'还差 '+formatted(m.target-m.value)+' '+m.unit:m.desc}</small>${m.earned?'':bar(m.percent)}</span>
    <em>${m.earned?I('check',20):m.value+' / '+m.target}</em>${arrow(16)}`,'medalOpen',m.id,'goal-row');
  function next(p){
    if(p.capped)return button(`${I('flag',22)}<span><b>Lv.30 · 已达满级</b><small>经验、徽章和动作进步继续记录</small></span>${arrow()}`,'growthTab','ability','next-rank');
    const goal=p.goal&&!p.goal.ok?p.goal.title:'';
    const need=p.remaining?'差 '+p.remaining+' XP':'经验已够';
    return button(`${I('flag',21)}<span><b>下一关 · Lv.${p.level+1} ${p.nextName}</b>
      <small>${need} · ${goal||'查看后续等级'}</small></span>${arrow()}`,
      p.blocked?'growthTab':'trailAt',p.blocked?'ability':p.level+1,'next-rank');
  }
  function home(p){
    const recent=G.filter(p.medals,{status:'lit'}).slice(0,3);
    const chasing=pins().map(id=>p.medals.find(m=>m.id===id)).filter(Boolean);
    const near=G.filter(p.medals,{status:'near'}).filter(m=>!pins().includes(m.id)).slice(0,3);
    const first=['gym.1','full.1','walk.2'].map(id=>p.medals.find(m=>m.id===id));
    return `${rankPanel(p,true)}${next(p)}
      ${p.blocked?linkBtn('查看全部等级','growthTab','path'):''}
      ${chasing.length?sub('我的目标',tag(chasing.length+' / 3'))+chasing.map(compact).join(''):''}
      ${sub(recent.length?'最近点亮':'第一批徽章',linkBtn('徽章册 · '+p.awards+'/'+p.medals.length,'growthTab','shelf'))}
      ${grid(recent.length?recent:first)}
      ${near.length?sub('快达成了',linkBtn('全部进度','medalStatus','near'))+near.map(compact).join(''):''}
      ${!chasing.length?'<p class="caption">点开徽章，选「设为目标」，在这里追踪最想拿到的 3 枚。</p>':''}
      ${stats([[p.trained,'运动日'],[p.days,'力量日'],[p.cardioDays,'有氧日']])}
      ${row('chart','能力进步',p.ability.improved+' 项进步已确认 · 查看下一道能力关卡','growthTab','ability')}
      ${row('stats','经验明细','累计 '+p.xp+' XP · 查看等级规则','growthTab','points')}
      ${row('dumbbell','动作进步','练过 '+p.exercises+' 个达标动作','progressIndex','','lilac')}
      ${sub('身体状态',linkBtn('查看趋势','tab','records'))}
      ${bodyStatus(p)}<p class="caption">按晨起测量与上一有记录的周比较。体重或体脂的升降不影响等级。</p>`;
  }
  function points(p){
    return `${stats([[p.xp,'总经验'],[p.fullDays,'全组达标天数'],[p.bestDays,'突破天数']])}
      <div class="xp-summary">
        <b>本周 +${p.thisWeek} XP</b>
        <p>力量计分 ${Math.min(3,p.weekDays)} / 3 天　步行或有氧 ${Math.min(3,p.weekCardio)} / 3 天</p>
        <small>同类运动同日合并计分，超出后仍记录进步。按计划休息不会扣经验。</small>
      </div>
      <details open><summary>怎样获得经验</summary>
        <p class="intro">力量练习完成至少 1 组并保存 +20 XP。全组稳定达标再 +8，且重量或同重总量有新纪录再 +6。</p>
        <p class="intro">完成有时长的步行、跑步或其他有氧 +10 XP，含快走测试。不适的有氧不计。力量和有氧每周各计前 3 天。</p>
        <p class="intro">首次力量测试 +10 XP。每周首次晨起体重或体脂记录 +5 XP。修改、撤销或删除记录会重算，徽章不额外加分。</p>
      </details>
      <details open><summary>等级与计划难度</summary>
        <p class="intro">共 30 级，由 50 XP 起步，越往后升级需要的经验越多。Lv.2 需要一次运动，Lv.6、11、16、21、26 和 30 还看实绩。经验够了可等能力达标，溢出的经验会保留。满级累计需 52,000 XP。</p>
        <p class="intro">计划难度另分五级，取各动作难度均值。进阶动作、三组及以上、总量达到起步单组目标两倍或三倍半各加一级。成长升级不会自动加重，也不会改变休息日。</p>
      </details>
      ${sub('经验明细',tag('最近 30 笔'))}
      ${p.events.slice(0,30).map(e=>`<div class="xp-line"><time>${e.date}</time><span>${e.label}</span><b>+${e.xp} XP</b></div>`).join('')||
        hint('完成第一次力量测试，或按自己的节奏开始练习。','flag')}`;
  }
  const colors=region=>`style="--land:${region.base};--sky:${region.mid};--sun:${region.light}"`;
  const navPath=(start,p)=>`<div class="trail-tools">
    ${start>1?button(I('left',15)+' 上一段','trailAt',start-5):'<span>起点</span>'}
    ${button(I('target',16)+' 我的等级','trailAt',p.level,'locate')}
    ${start<26?button('下一段'+arrow(15),'trailAt',start+5):'<span>终点</span>'}
  </div>`;
  function path({p,stop}){
    const {start,rows,region}=G.visit(p,stop),here=p.start===start;
    const line=r=>{
      const note=r.left?'差 '+r.left+' XP':p.checks.some(c=>c.level<=r.level&&!c.ok)?'待达标':'经验已够';
      return button(`<i>${I(r.current?'flag':r.prior?'check':r.goal?'target':'lock',r.current?17:13,2.2)}</i>
        <span><b>Lv.${r.level}　${r.name}</b><small>累计 ${r.xp} XP</small>
        ${r.landmark?`<small class="real-label">参照 · ${r.landmark.name}</small>`:''}</span>
        <em>${r.current?'当前等级':r.prior?(r.date||'出发点'):note}</em>${arrow(14)}`,'levelDetail',r.level,
        'trail-row '+(r.prior?'passed':r.current?'here':r.level===stop&&!here?'focus':''));
    };
    const top=button(`<span class="trail-art" ${colors(region)}>${A.scene(region)}
      <small>第 ${region.id+1} 段 · 参照${G.placeAt(start).landmark.name}</small>
      <b>${region.name} · Lv.${start}–${start+4}</b>
      <span>预览全部 30 级 ${I('down',15)}</span></span>`,'trailMap','','trail-head','','预览全部 30 级');
    const behind=here?rows.filter(r=>r.prior):[];
    const nextRows=here&&p.level>start+1&&start<26?G.visit(p,start+5):null;
    return `${top}${navPath(start,p)}
      <div class="trail-list">
      ${behind.length?`<details class="earlier-levels"><summary>本阶段已走过的 ${behind.length} 级</summary>${behind.map(line).join('')}</details>`:''}
      ${rows.slice(behind.length).map(line).join('')}
      ${nextRows?`<div class="next-stop">${linkBtn('下一段 · '+nextRows.region.name,'trailAt',start+5)}</div>
        ${nextRows.rows.slice(0,2).map(line).join('')}`:''}</div>
      ${p.capped||p.blocked||!here?next(p):''}
      ${row('chart','现实参照怎么读','普通成年人、运动员和奥运决赛的单项数据','realScale')}
      <p class="caption">人群标注提供对照，不能据此认定个人体能水平或授予运动员称号。点等级查看经验与能力条件。</p>`;
  }
  function mapMarkup({p}){
    return `<p class="caption">每段 5 级。点任意一级查看升级条件。标记的人群只作现实参照。</p>
      ${G.regions.map(a=>`<section class="stage-map">
        <div class="map-region" ${colors(a)}>${A.scene(a)}<b>${a.name}</b><small>Lv.${a.start} – ${a.start+4}</small></div>
        ${G.visit(p,a.start).rows.map(r=>button(`<b>Lv.${r.level}</b><span>${r.name}${r.landmark?`<small>参照 · ${r.landmark.name}</small>`:''}</span>
        <em>${r.current?'当前':r.xp+' XP'}</em>${arrow(14)}`,'levelDetail',r.level,r.current?'here':r.prior?'passed':'')).join('')}</section>`).join('')}`;
  }
  function levelDetail(n){
    const {p}=active(),level=Number(n),place=G.placeAt(level),need=G.required(level);
    const condition=G.gate(level,p.ability),waiting=p.checks.find(c=>!c.ok&&c.level<=level);
    const prior=level<=p.level;
    const step=level===1?'<p>默认起点，无需预先测试。</p>':condition?`<p>${condition.title}</p><b>${condition.ok?'已满足':'待达成'} · ${condition.progress}</b>`:
      '<p>达到累计经验，且已通过前面的能力关卡。</p>';
    openSheet('等级详情',`<div class="trail-art" ${colors(place.region)}>${A.scene(place.region)}
      <small>${place.region.name} · 第 ${place.region.id+1} 阶段</small>
      <b>Lv.${level}　${place.name}</b><span>${prior?(p.arrivals[level]?p.arrivals[level]+' 达到':'起点'):'尚未达到'}</span></div>
      <div class="gate-box"><b>累计经验 · ${need} XP</b>${bar(need?Math.min(100,p.xp/need*100):100)}
      <small>已有 ${p.xp} XP · ${need>p.xp?'还差 '+(need-p.xp)+' XP':'经验已够'}</small></div>
      <div class="gate-box"><b>能力条件</b>${step}
      ${waiting&&waiting.level<level?`<p>还需先通过 Lv.${waiting.level} · ${waiting.title}</p>`:''}</div>
      ${place.landmark?GrowthAbility.landmark(place.landmark)+button('查看现实参照表'+arrow(15),'realScale','','link'):''}
      ${button('查看我的能力进步','levelAbility','','secondary block')}`);
  }
  function shelf(s){
    const {p,query,group,status,part}=s;
    if(s.fresh?.length)return `<div class="fresh-awards">
      <div class="shelf-head"><div><b>${s.fresh.length}</b> 枚新徽章</div>${linkBtn('全部已点亮','medalStatus','lit')}</div>
      <p class="caption">这次保存点亮的徽章，按首次达标日期展示。</p>
      ${s.fresh.length>pageSize?results({...s,p:{...p,medals:p.medals.filter(m=>s.fresh.includes(m.id))}}):
        grid(p.medals.filter(m=>s.fresh.includes(m.id)).sort((a,b)=>b.date.localeCompare(a.date)))}
      ${button('浏览完整徽章册','medalReset','','secondary block')}</div>`;
    const list=G.filter(p.medals,{group}),count=list.filter(m=>m.earned).length;
    const select=`<select name="medalGroup" aria-label="徽章分类"><option value="">全部分类</option>
      ${G.groups.map(([key,title])=>`<option value="${key}" ${group===key?'selected':''}>${title}</option>`).join('')}</select>`;
    return `<div class="shelf-head"><div><b>${count}</b> / ${list.length} 已点亮</div>${button('重置','medalReset')}${select}</div>
      <label class="medal-find">${I('search',18)}<input name="medalQuery" type="search" maxlength="48" aria-label="搜索徽章"
        placeholder="搜名称、动作或条件，如引体" value="${esc(query)}"></label>
      ${segment(states,status,'medalStatus','wide g-status')}
      ${group==='moves'?`<div class="medal-parts">${['',...Moves.groups].map(k=>button(k||'全部','medalPart',k,part===k?'on':'')).join('')}</div>`:''}
      <div class="medal-results">${results(s)}</div>`;
  }
  function results(s){
    const list=G.filter(s.p.medals,s);
    const pages=Math.ceil(list.length/pageSize);
    if(!pages)return `<div class="no-medals"><b>${s.status==='near'?'这里会显示已有进度的下一枚徽章':'没有符合条件的徽章'}</b>
      ${button('查看全部徽章','medalReset','','secondary block')}</div>`;
    const index=s.page,from=index*pageSize;
    const jump=`<select name="medalJump" aria-label="选择页码">${Array.from({length:pages},(_,i)=>
      `<option value="${i}" ${i===index?'selected':''}>${i+1}/${pages} 页</option>`).join('')}</select>`;
    const controls=top=>`<div class="shelf-nav">
      ${index?button(I('left',17)+' 上一页','medalPage',index-1):'<span>首页</span>'}
      <small aria-live="polite">共 ${list.length} 枚${top?jump:' · '+(index+1)+'/'+pages+' 页'}</small>
      ${index+1<pages?button('下一页'+arrow(17),'medalPage',index+1):'<span>末页</span>'}
    </div>`;
    return `${pages===1?`<p class="caption">共 ${list.length} 枚</p>`:controls(true)}
      ${grid(list.slice(from,from+pageSize))}${pages>1?controls(false):''}`;
  }
  function detail(p,m){
    const family=p.medals.filter(item=>item.key===m.key),pinned=pins().includes(m.id);
    const next=family[m.stage];
    const current=m.key==='triple'?m.value+' 次 × 3 组':m.value+' '+m.unit;
    const remaining=formatted(m.target-m.value);
    return `<div class="medal-face ${m.earned?'won':''}">
      <small>${groupName(m.group)} · ${A.materials[m.tier][0]} · 第 ${m.stage}/${m.count} 枚</small>
      ${A.medal(m)}<h2>${m.name}</h2>
      <b>${m.earned?m.date+' 点亮':'还差 '+remaining+' '+m.unit}</b>
      ${m.desc!==m.name?`<p>${m.desc}</p>`:''}
      ${bar(m.percent)}<small>目前 ${current}　·　目标 ${m.target} ${m.unit}</small>
    </div>
    <div class="medal-rule"><b>怎样点亮</b><p>${m.rule}</p>
      ${['strength','parts','mix'].includes(m.group)?'<small>稳定达标指按当次目标完成，未反馈不适或动作不稳。请按能力练习，休息日不扣进度。</small>':''}
    </div>
    ${button(I(pinned?'check':'flag',18)+(pinned?'已设为目标 · 取消':m.earned?'展示在总览':'设为目标')+'　'+pins().length+'/3',
      'medalPin',m.id,(pinned?'secondary':'primary')+' block')}
    ${m.move?button('查看'+m.title+'进步'+arrow(17),'progressFor',m.move,'secondary block'):''}
    ${m.key==='trail'?button('在等级路线中查看'+arrow(),'medalTrail',m.target,'secondary block'):''}
    ${next?button(`<span>下一枚 · ${next.name}</span>${arrow()}`,'medalStep',next.id,'medal-next'):''}
    ${sub('系列进度',tag(family.filter(f=>f.earned).length+' / '+family.length))}
    <div class="series-steps">${family.map(f=>button((f.earned?I('check',12):'')+f.target+f.unit,'medalStep',f.id,
      f.id===m.id?'chosen':f.earned?'lit':'','',f.name+' '+(f.earned?'已点亮':'未点亮'))).join('')}</div>`;
  }

  const tabBody=s=>s.tab==='home'?home(s.p):s.tab==='ability'?GrowthAbility.overview(s.p):s.tab==='points'?points(s.p):s.tab==='path'?path(s):shelf(s);
  function draw(s=active(),keep=false){
    const top=keep?s.form.scrollTop:0;
    $('.body',s.form).innerHTML=segment(tabs,s.tab,'growthTab','wide growth-tabs')+tabBody(s);
    s.form.scrollTop=top;
  }
  function show(tab='home',selection='all'){
    const [status,...fresh]=selection.split('|');
    const p=G.profile(db,dateNow);
    const form=openSheet('成长记录','',null,'growth-sheet');
    const s={tab:tabs.some(t=>t[0]===tab)?tab:'home',status:status||'all',fresh,form,p,stop:p.level,query:'',group:'',part:'',page:0};
    currentSheet().growth=s;
    form.addEventListener('input',e=>{
      if(e.target.name!=='medalQuery')return;
      s.query=e.target.value;s.page=0;
      $('.medal-results',form).innerHTML=results(s);
    });
    form.addEventListener('change',e=>{
      if(e.target.name==='medalJump'){change('page',Number(e.target.value));return;}
      if(e.target.name!=='medalGroup')return;
      s.group=e.target.value;s.part='';s.page=0;draw(s);
    });
    draw(s);
  }
  function change(key,value){
    const s=active();
    if(s.tab!=='shelf')Object.assign(s,{query:'',group:'',part:''});
    if(key!=='page')s.fresh=[];
    s.tab='shelf';s[key]=value;
    if(key!=='page')s.page=0;
    draw(s);
  }
  function showStop(v){
    const s=active();
    s.stop=Number(v);s.tab='path';draw(s);
  }
  function replaceMedal(id,keep=false){
    const {p}=active(),m=p.medals.find(x=>x.id===id),form=currentSheet().form;
    const y=keep?form.scrollTop:0;
    $('.body',form).innerHTML=detail(p,m);form.scrollTop=y;
  }
  function pin(id,replace){
    const latest=pins().filter(k=>k!==id&&k!==replace);
    if(!pins().includes(id))latest.push(id);
    if(latest.length>3){
      const {p}=active();
      openSheet('替换哪一个目标？',`<p class="intro">总览最多展示 3 枚。换下后，原有进度会保留。</p>
        ${pins().map(key=>{
          const m=p.medals.find(x=>x.id===key);
          return button(A.medal(m)+'<b>'+m.name+'</b>'+arrow(),'pinReplace',id,'goal-row',key);
        }).join('')}`);
      return;
    }
    if(!commit(d=>{
      if(latest.length)d.settings.medalPins=latest;
      else delete d.settings.medalPins;
    },{render:false}))return;
    active().dirty=true;
    replaceMedal(id,true);
    toast(pins().includes(id)?'已放在成长总览':'已从总览移除，进度保留');
  }
  Object.assign(actions,{
    levelBook:show,
    growthTab(tab){
      const s=active();
      if(tab==='path')s.stop=s.p.level;
      if(tab==='shelf'&&s.tab==='home')Object.assign(s,{status:'all',query:'',group:'',part:'',page:0});
      s.fresh=[];s.tab=tab;draw(s);
    },
    trailAt:showStop,
    trailMap(){
      const {p}=active();
      openSheet('全部 30 级',mapMarkup({p}),null,'trail-picker');
      currentSheet().growth={p,map:true};
    },
    levelDetail,
    levelAbility(){
      closeSheet();
      if(active().map)closeSheet();
      actions.growthTab('ability');
    },
    medalTrail(v){closeSheet();showStop(v);},
    medalOpen(id){
      const parent=active(),s={p:parent.p};
      openSheet('徽章详情','',null,'medal-sheet');
      currentSheet().growth=s;
      currentSheet().onClose=()=>{if(s.dirty)draw(parent,true);};
      replaceMedal(id);
    },
    medalStep:id=>replaceMedal(id),
    medalPin:id=>pin(id),
    pinReplace(id,old){closeSheet();pin(id,old);},
    medalStatus:v=>change('status',v),
    medalPage:v=>change('page',Number(v)),
    medalPart:v=>change('part',v),
    medalReset(){
      Object.assign(active(),{fresh:[],status:'all',query:'',group:'',part:'',page:0});
      draw();
    }
  });
  return {home,points,detail,path,results,shelf,mapMarkup};
})();
