'use strict';
// Count a walk from a deadline and explicitly ask before adding any exercise minutes.
function armCardio(timer) {
  if(!signals)return;
  const cfg=coach.settings(db);
  signals.arm('cardio',timer?.end||0,cfg.sound,cfg.vibrate);
}
function drawCardio() {
  const {form,cardio:s}=currentSheet(), box=$('#cardio-clock',form), a=s.timer;
  const seconds=a?coach.remaining(a,Date.now()):0;
  const phase=!a?'idle':!seconds?'finished':a.paused?'paused':'active';
  if(box.dataset.mode!==phase) {
    box.dataset.mode=phase;
    if(!a) {
      box.innerHTML=`<div class="cardio-start">${numeric('aim',['计时目标','分钟',1,300],s.minutes,'1')}
        ${button(I('play',18)+' 开始计时','runCardio','start','primary')}</div>
        <p class="caption">可直接计时，也可手动填写下方记录。</p>`;
      return;
    }
    const ended=phase==='finished';
    box.innerHTML=`<div class="guide-clock"><strong></strong>
      <small>${ended?'已到目标，请核对实际时长':(a.paused?'已暂停':'剩余时间')+' · 目标 '+(a.duration/60)+' 分钟'}</small></div>
      <div class="guide-buttons">
        ${ended?'':button(I(a.paused?'play':'pause',17)+(a.paused?'继续':'暂停'),'runCardio',a.paused?'resume':'pause','secondary')}
        ${button(ended?'填入 '+(a.duration/60)+' 分钟':'结束计时并填入时长','runCardio','finish','primary grow')}
      </div><p class="caption">按整分钟填入，保存打卡后才计入统计。可返回日程，计时会保留。</p>`;
  }
  if(!a)return;
  const output=$('strong',box), value=clockText(seconds);
  if(output.textContent!==value)output.textContent=value;
}
actions.runCardio=action=>{
  const {cardio:s,form}=currentSheet();
  const now=Date.now(), a=s.timer;
  let next,elapsed;
  if(action==='start') {
    if(a)return;
    next=coach.activity(Number(textValue(form,'aim')),now);
  } else {
    if(!a)return;
    if(action==='pause')next=coach.pause(a,now);
    else if(action==='resume')next=coach.resume(a,now);
    else if(action==='finish')elapsed=coach.elapsedMinutes(a,now);
    else return;
  }
  const patch={activity:next,status:'open',note:textValue(form,'note'),feel:textValue(form,'feel')};
  const actual=Number(textValue(form,'minutes'));
  if(elapsed)patch.minutes=elapsed;
  else if(Number.isInteger(actual)&&actual>0&&actual<=1440)patch.minutes=actual;
  if(!record(s.task,patch,{render:true}))return;
  s.task=currentTask(s.task.id);
  s.timer=next;
  if(next)s.minutes=next.duration/60;
  armCardio(next);
  drawCardio();
  if(action==='finish') {
    if(elapsed)form.elements.minutes.value=elapsed;
    toast(elapsed?'已填入 '+elapsed+' 分钟，请核对并打卡':'计时不足一分钟，未填入时长');
    form.elements.minutes.scrollIntoView({block:'center'});
  }
};
