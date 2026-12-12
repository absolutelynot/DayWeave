'use strict';
function resume() {
  const fresh=C.today();
  if(fresh!==dateNow) {
    if(!sheets.length && day===dateNow) day=fresh;
    dateNow=fresh; reminderCache='';
  }
  if(native && pendingNotifications && native.notificationsAllowed()){
    pendingNotifications=false;reminderCache='';toast('系统通知已开启');
  }
  if(!sheets.length)render(true);
  updateSchedule();
}
window.dayBack=()=>{
  if(sheets.length){closeSheet();return true;}
  if(page!=='home'||day!==dateNow||filter!=='all'){goDate(dateNow);return true;}
  return false;
};
window.dayEvent=(event,data)=>{
  if(handleMediaEvent(event,data))return;
  if(event==='resume')resume();
  if(event==='today' && !sheets.length)goDate(C.today());
  if(event==='import')previewImport(data||native.takeImport());
  if(event==='export')toast('备份已保存，请妥善保管');
  if(event==='error')toast(data);
  if(event==='permission'){
    pendingNotifications=false;reminderCache='';updateSchedule();
    toast(data==='yes'?'提醒已开启':'系统未授权，可在设置中开启通知');
    render(true);
  }
};
document.addEventListener('click',ev=>{
  if(ev.target===layer){closeSheet();return;}
  const el=ev.target.closest('[data-a]');
  if(!el||el.disabled)return;
  const action=actions[el.dataset.a];
  if(!action)return;
  try {action(el.dataset.v,el.dataset.k,el);}
  catch(error){toast(error.message||'操作失败');}
});
document.addEventListener('keydown',event=>{
  if(event.key==='Escape'){event.preventDefault();window.dayBack();}
});
$('#file').addEventListener('change',async event=>{
  const file=event.target.files[0];
  if(!file)return;
  if(file.size>S.LIMIT){toast('请选择 32 MB 以内的文件');return;}
  try {previewImport(await file.text());}catch(_){toast('文件读取失败');}
});
let swipe=null;
surface.addEventListener('touchstart',ev=>{
  swipe=ev.target.closest('.week') && ev.touches.length===1?[ev.touches[0].clientX,ev.touches[0].clientY]:null;
},{passive:true});
surface.addEventListener('touchend',ev=>{
  if(!swipe)return;
  const dx=ev.changedTouches[0].clientX-swipe[0],dy=ev.changedTouches[0].clientY-swipe[1]; swipe=null;
  if(Math.abs(dx)>55 && Math.abs(dy)<32)goDate(C.shift(day,dx<0?7:-7));
},{passive:true});
document.addEventListener('visibilitychange',()=>{if(!document.hidden)resume();});
window.addEventListener('error',()=>{
  if($('#boot')) $('#boot').textContent='无法打开，请更新 Android 系统 WebView 后重试。';
});
function start(){
  db=C.create(dateNow);
  try {
    const raw=native?native.read():localStorage.getItem(STASH);
    if(raw) {
      const saved=S.decode(raw);
      if(saved.format!=='dayweave')throw new Error('不是本地记录');
      db=saved;
    } else persist(db);
  } catch(_) {damaged=true;}
  render();updateSchedule();
  let lastStamp=C.stamp();
  setInterval(()=>{
    if(document.hidden)return;
    if(currentSheet() && currentSheet().session)drawTimer();
    if(currentSheet() && currentSheet().training)tickGuide();
    if(currentSheet() && currentSheet().cardio)drawCardio();
    if(lastStamp!==C.stamp()){
      lastStamp=C.stamp();
      if(C.today()!==dateNow)resume();
      else if(!sheets.length && day===dateNow && page==='home')render(true);
    }
  },250);
}
start();
