'use strict';
function referenceSheet(){
  const r=db.reference||{}, specs={height:['身高','cm',70,260],weight:C.metrics.weight,fat:C.metrics.fat,muscle:['骨骼肌','kg',1,300]};
  openSheet('身体参考值',hint('这里用于存放日期不明或测量条件不同的旧报告。不会纳入趋势、称重打卡或训练强度计算。','scale','blue')+
    '<div class="two">'+Object.entries(specs).map(([k,s])=>numeric(k,s,r[k])).join('')+'</div>'+
    area('source','来源与备注',r.source,'可选，标注测量时间或仪器',240)+submit('保存',db.reference?button('移除','clearRef','','secondary red'):''),
    f=>{
      const values=readNumbers(f,specs);
      if(!Object.keys(values).length) throw new Error('请填入至少一个数值');
      commit(d=>{d.reference={...values,source:textValue(f,'source')};},{close:'all',message:'已保存参考值',undo:true});
    });
}
function remindersSheet() {
  const rules=db.routines.filter(r=>(!r.extra || db.settings.extraGym) && (!r.until || r.until>=dateNow));
  const allowed=native && native.notificationsAllowed();
  const on=db.settings.notifications;
  const form=openSheet('日程提醒',`
    ${toggle('notifications','启用本机提醒',on,'默认关闭，只提示查看日程，不显示测量内容')}
    ${!native?hint('请在 Android 应用中使用本机提醒。','bell'):!allowed?
      hint('开启后，请允许系统发送通知。若此前拒绝过，可在系统设置中打开。','bell','sand'):''}
    <h3>选择需要提醒的日程</h3>
    ${rules.map((r,i)=>toggle('n'+i,r.title,r.alert,r.time+' · '+repeatText(r))).join('')||'<p>还没有日程</p>'}
    ${hint('系统会安排未来 35 天的提醒，每次打开应用自动续排。省电限制可能使提醒延后，已打卡或跳过的事项不会再提醒。','info')}
    ${submit('保存提醒')}`,f=>{
      const enabled=checked(f,'notifications');
      if(enabled && !native)throw new Error('请在 Android 应用中启用提醒');
      const chosen=new Set(rules.filter((r,i)=>checked(f,'n'+i)).map(r=>r.id));
      if(enabled && !chosen.size)throw new Error('请选择至少一项日程');
      const saved=commit(d=>{
        d.settings.notifications=enabled;
        for(const r of d.routines)if(!r.extra || d.settings.extraGym) r.alert=chosen.has(r.id);
      },{close:'all',message:enabled?'已保存提醒安排':'已关闭提醒'});
      if(saved && enabled && native && !native.notificationsAllowed()) {
        pendingNotifications=true;native.requestNotifications();
      }
    });
  if(!native)form.elements.notifications.disabled=true;
}
function releaseSheet() {
  const repo=repoName();
  openSheet('版本与更新',`<div class="app-meta"><img width="54" height="54" alt="" src="mark.svg"><b>日循 ${esc(appVersion())}</b><small>${esc(repo)}</small></div>
    <p class="intro">前往 GitHub Releases，比较最新版本号。下载新版的正式 APK，直接覆盖安装，无需卸载。</p>
    ${hint('更新前建议导出备份。若系统提示签名冲突，请先核对下载来源和版本。调试版与正式版各自保存记录。','lock')}
    ${button('打开最新发布页 '+I('external',17),'openRelease','','primary block')}`);
}
function aboutSheet(){
  openSheet('使用说明与参考资料',`
    <div class="reading"><b>安排和打卡</b><p>点首页的日期切换日历，点圆圈快速完成饮食和生活事项。测量与运动点数字旁的「选」，可直接选常用值，或从上次记录微调。点数字框仍能手填，回到原表保存后生效。加号可补记当天没有安排的事项。</p></div>
    <div class="reading"><b>学习安排</b><p>在「计划 → 学习安排」选背单词、口语或阅读。可跟随已有日程、固定时间或随时做。点圆圈独立打卡，点名称可补充页数、课数或时长。「记录 → 学习记录」按项目汇总。</p></div>
    <div class="reading"><b>模板和周计划</b><p>「计划 → 调整计划」可设置每次时长、重点部位和自动调节。在「我的模板」创建、复制或编辑组合。选完动作可点一个推荐名称，也能自己命名。推荐模板可以另存后再修改。点「调整周计划」为每周各天选择时间和模板。只改一天时，点训练右侧的「更换」。</p></div>
    <div class="reading"><b>等级和经验</b><p>点「计划」顶部的等级卡查看经验、已获得的徽章和身体变化。计划难度随当前训练内容变动。成长等级由记录累计，改计划不会扣经验。身体数值的升降不会影响等级。</p></div>
    <div class="reading"><b>训练与休息</b><p>点「计划」查看图解和跟练设置。前一天练了力量，今天的力量日程会换成恢复。跟练时保持应用在前台。计次动作做完点确认，计时动作到点接入休息，退出跟练会暂停。可关闭提示音或振动。</p></div>
    <div class="reading"><b>临时练与自动调节</b><p>在「计划 → 临时练」选模板，或按肌肉、器械或关键词挑动作。选择后点「已选」调整顺序，再修改本次组数、时长和单只重量。每个动作可以单独评价。结束后在「记录 → 动作进步」查看实做组和测试。</p><p>训练建议在手机上根据历史计算，按稳定程度调整。点击「我的 → 哑铃配重与进阶」可点「添加档位」逐个确认单只重量，也可点选计算器中的组合、关闭自动调节或阅读具体规则。有不适请停止训练。</p></div>
    <div class="reading"><b>快走与有氧</b><p>打开今天的快走或有氧，修改计时目标后点「开始计时」。返回日程仍会保留倒计时，结束后核对实际时长，再打卡。后台或锁屏时系统可能延迟提示。</p></div>
    <div class="reading"><b>身体记录</b><p>点「＋」识别 Fitdays 的中文完整报告图，或手动填体重与围度。核对读数并选择测量时段。一天保存一组趋势数据。照片和报告图需单独导出。</p></div>
    <div class="reading"><b>体能与有氧运动</b><p>「＋ → 体能测试」可选项目或复测上次。点图解看动作标准。选平板、单脚站立或坐站可在前台计时。点「记录 → 体能测试」看单项变化。</p><p>「＋ → 记录运动」可识别华为运动健康的中文截图，也可手动记录步行、跑步、骑行、游泳、拳击和其他有氧。核对日期、运动类型和数值，骑行看均速，游泳按米和百米配速记。遇到同一次运动，点原记录合并。应用不保留运动截图或路线。点「记录 → 有氧运动」按项目看历史。</p></div>
    <div class="reading"><b>饮食目标与点餐</b><p>点首页的「今日营养」或「我的 → 每日营养目标」确认资料。打开任意餐次，可以换一道、点选份量、复用常吃或自己选食材。午晚餐能复制搜菜词和点选外卖备注。先选好后会在日程中待确认，吃完再确认实际份量。只打卡且没选份量的餐不会计入估算。</p><p>每餐的数值是近似值，实际以包装标签或店家信息为准。目标参考成人 DRI 能量估算，不能替代营养或医疗建议。食物数据参考 USDA FoodData Central 和中国食物成分表。</p></div>
    <div class="reading"><b>在家做饭</b><p>在「挑套餐」搜索菜名或食材，用空格组合关键词。也可以从饮食页进「在家做饭」。点「看做法」查看步骤，点「食材采购」选份数并合并到采购清单。只有确认吃了的个人份量计入营养。</p></div>
    <div class="reading"><b>排便记录</b><p>点「＋ → 记录排便」核对当前时间和沿用值。未记录过的项目显示常见示例，可点开清除。时长超过 10 分钟会影响舒适度，详情可看分项。点「记录 → 排便记录」查看变化和每次的建议。明确标记未排便才按零次显示，漏记留空。舒适度仅供自己对照。有明显不适请及时就医。</p></div>
    <div class="reading"><b>数据与隐私</b><p>日循不需要注册，没有网络权限。提醒由系统发出。JSON 备份以明文保存，包括排便和身体记录。由你选择保存位置，第三方云盘可能会同步文件。GitHub 更新在外部浏览器打开。</p></div>
    <div class="reading"><b>建议的适用范围</b><p>面向一般成年人的日常生活参考。次数、组数、阶段和进阶规则是起步示例。若有疾病、伤痛或特殊饮食需求，请咨询合适的专业人士。</p></div>
    <h3>可查阅的资料</h3>
    <ul class="sources"><li>中国营养学会《中国居民膳食指南（2022）》核心推荐</li><li>美国疾控中心 CDC · Adult Activity: An Overview / Measuring Physical Activity Intensity</li><li>Mayo Clinic · Strength training: Get stronger, leaner, healthier</li><li>NHS England · How to record your weight</li></ul>
    <ul class="sources"><li>ACSM · Resistance Training Guidelines 2026</li><li>ACSM · Progression Models in Resistance Training for Healthy Adults</li><li>ACE · Exercise Library</li></ul>
    <p class="caption">完整来源链接见项目 README。</p>`);
}
function previewImport(raw) {
  try {
    const source=S.decode(raw);
    const plan=source.format==='dayweave-plan';
    if(damaged && plan) throw new Error('请使用完整备份恢复，暂不导入计划');
    const next=S.prepareImport(db,source);
    const days=C.recordDays(source);
    const updatedWalk=plan&&days.some(date=>db.days[date]?.test&&!db.days[date].test.wear&&next.days[date]?.test?.wear);
    const msg=plan?'用文件中的计划替换默认作息，保留本机打卡和自建日程。同一天的已有记录优先。':
      '这会替换当前所有计划和记录。请先确认文件来源，必要时取消并导出当前备份。';
    openSheet(plan?'导入个人计划':'恢复备份',`
      <div class="reading"><b>${esc(source.settings.goal)}</b><p>开始于 ${source.settings.start} · ${source.routines.length} 条安排 · ${days.length} 天记录</p>
      ${days.length?'<p>最近记录 '+days[0]+'</p>':''}
      ${source.reference?'<p>含单独保存的身体参考值</p>':''}</div>
      ${updatedWalk?hint('同一时段的快走测试将更新为手表数据，保留原来的感受，不重复累计时长。','walk','blue'):''}
      ${hint(esc(msg)+'提醒默认关闭，可重新开启。','info',plan?'mint':'sand')}
      ${submit(plan?'导入计划':'确认恢复',button('取消','back','','secondary'))}`,
      ()=>{
        const undo=!damaged;
        if(commit(d=>{for(const k of Object.keys(d))delete d[k];Object.assign(d,next);},
          {recover:true,close:'all',message:plan?'已导入计划与测试记录':'已恢复备份',undo})) goDate(dateNow);
      });
  } catch(error) {toast(error.message||'无法读取备份');}
}
function startImport() {
  if(native) native.pickFile();
  else {$('#file').value=''; $('#file').click();}
}
function startExport(){
  confirmAction('导出本机数据','JSON 明文包含饮食资料、餐食、排便和测量数据，不含图片。照片与报告图请在「照片与对比」中单独导出。请保存在可信位置。',()=>{
    if(native) native.exportFile();
    else {
      const url=URL.createObjectURL(new Blob([JSON.stringify(db)],{type:'application/json'}));
      const a=document.createElement('a'); a.href=url; a.download='dayweave-'+dateNow+'.json';
      a.click();setTimeout(()=>URL.revokeObjectURL(url),2000);
    }
  },'选择保存位置');
}
Object.assign(actions,{
  reference:referenceSheet,
  clearRef(){commit(d=>{delete d.reference;},{close:'all',message:'已移除参考值',undo:true});},
  notices:remindersSheet,releases:releaseSheet,about:aboutSheet,
  openRelease(){const repo=repoName(); if(!C.validRepo(repo))return;
    if(native)native.releases(repo);
    else window.open('https://github.com/'+repo+'/releases/latest','_blank','noopener,noreferrer');},
  import:startImport,export:startExport
});
