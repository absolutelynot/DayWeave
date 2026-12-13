'use strict';
const tapeNotes={
  waist:'最下方肋骨和髋骨上缘的中点，正常呼气后水平绕一圈。',
  belly:'软尺放在肚脐高度，放松腹部，水平测量。',
  hips:'双脚并拢，软尺绕过臀部最突出的位置。',
  left:'左臂自然下垂，量肩峰和肘尖中点处的上臂围。',
  right:'右臂放松下垂，与左侧取相同位置。',
  chest:'自然呼吸，沿胸部最丰满处水平测量，每次条件一致。',
  thighL:'站立放松，左大腿根部下方最粗处水平绕一圈。',
  thighR:'右腿与左腿在相同高度测量，双脚均匀承重。',
  calfL:'自然站立，左小腿最粗处水平绕一圈。',
  calfR:'自然站立，右小腿最粗处水平绕一圈。'
};
function tapeBlock(keys,m) {
  return keys.map(k=>`<div class="tape-field">
    <div><b>${C.metrics[k][0]}</b><p>${tapeNotes[k]}</p></div>
    ${quantityField(k,C.metrics[k],m[k],'.01','tape')}</div>`).join('');
}
function measureHelp(){
  openSheet('围度测量方法',hint('固定时段和位置。软尺贴合皮肤但不要勒紧，不吸肚子。建议每四周复测一次。','ruler')+
    C.tapeKeys.map(k=>`<div class="reading"><b>${C.metrics[k][0]}</b><p>${tapeNotes[k]}</p></div>`).join(''));
}
function saveMeasure(d,date,result,t) {
  S.validateMeasure(result);
  C.ensureDay(d,date).measure=result;
  for(const item of C.tasks(d,date)) {
    if(!['weigh','tape'].includes(item.type))continue;
    const valid=item.type==='weigh'?result.weight:C.tapeKeys.some(k=>result[k]);
    if(valid && (item.status!=='skip' || (t && t.id===item.id)))
      C.writeEntry(d,date,item.id,C.entryFor(item,{status:'done',updated:C.stamp()}));
    else if(!valid && item.status==='done') C.writeEntry(d,date,item.id,null);
  }
}
function formPeriod(value) {
  return '<div class="control">'+chips('period',[['morning','晨起测量'],['other','其他时段']],value)+'</div>';
}
function measureValues(form){
  return {...readNumbers(form,C.metrics),period:textValue(form,'period'),note:textValue(form,'note')};
}
function revealInvalidField(event){
  const box=event.target.closest('details');
  if(box)box.open=true;
}
function measureSheet(date,t=null) {
  if(date>dateNow)return;
  const m=C.dayData(db,date).measure||{}, tape=t && t.type==='tape';
  const hasExtra=C.tapeKeys.slice(5).some(k=>m[k]);
  const oldReport=m.report;
  const morningDefault=date===dateNow && C.stamp()<'12:00'?'morning':'other';
  const fields=`<div class="two">${['weight','fat'].map(k=>numeric(k,C.metrics[k],m[k])).join('')}</div>`;
  const tapeBody=`<div class="flex"><h3>围度</h3>${linkBtn('测量方法','measureHelp')}</div>
    <p class="caption">软尺贴合皮肤，不勒紧。每次在同一位置测量。</p>
    ${tapeBlock(C.tapeKeys.slice(0,5),m)}
    <details ${hasExtra?'open':''}><summary>胸围、大腿和小腿</summary>${tapeBlock(C.tapeKeys.slice(5),m)}</details>`;
  const values=Object.keys(C.metrics).filter(k=>!['weight','fat',...C.tapeKeys].includes(k));
  const form=openSheet(t?t.title:'身体测量',`
    <div class="flex form-date"><b>${date} · ${C.weekName(date)}</b>${t?'':linkBtn('换日期','measureDate',date)}</div>
    ${formPeriod(m.period || morningDefault)}
    ${tape?tapeBody:''}
    ${oldReport?row('note','查看或修改 Fitdays 报告',m.time||date,'reportEdit',date,'blue'):''}
    ${button(I('scan',19)+' 从 Fitdays 报告图识别','image','report','scan-report')}
    <p class="caption">同一台秤、同一时段，建议晨起如厕后、早餐前测量。体脂秤读数仅作参考。</p>
    ${fields}
    ${tape?'':tapeBody}
    <details><summary>更多身体成分</summary>
      <div class="two">${values.map(k=>numeric(k,C.metrics[k],m[k])).join('')}</div>
    </details>
    ${area('note','备注（选填）',m.note,'测量条件或当天情况')}
    ${m.period?button('删除当天测量','deleteMeasure',date,'inline red'):''}
    ${t?taskFoot(t,'保存并打卡'):submit('保存测量')}`,f=>{
      const result=measureValues(f);
      if(oldReport)result.report=oldReport;
      if(m.time)result.time=m.time;
      if(t && t.type==='weigh' && !result.weight)throw new Error('称重打卡需要填写体重');
      if(t && t.type==='tape' && !C.tapeKeys.some(k=>result[k])) throw new Error('请至少填写一项围度');
      S.validateMeasure(result);
      commit(d=>saveMeasure(d,date,result,t),{close:'all',reward:true,message:'已保存 '+C.shortDay(date)+' 的测量',undo:true});
    });
  currentSheet().quantityContext={date,kind:'measure'};
  // Keep the draft on its own sheet. Cancelling the report must not write to the diary.
  currentSheet().measurement=()=>({date,task:t,values:measureValues(form)});
  form.addEventListener('invalid',revealInvalidField,true);
  form.elements.weight.step='0.01';
  const quick=$('.bottom-actions',form);
  if(quick)quick.classList.add('sticky-actions');
}
function reportFields(m) {
  const R=window.FitReport;
  return R.groups.map(([label,keys],i)=>{
    const rows=keys.map(k=>numeric(k,R.spec[k],C.has(C.metrics,k)?m[k]:m.report[k])).join('');
    if(!i)return `<div class="two important-values">${rows}</div>`;
    return `<details class="report-group"><summary>${label}<small>${keys.filter(k=>(m[k]??m.report[k])!=null).length} / ${keys.length}</small></summary>
      ${i===3?hint('以下为秤的参考值，保留原报告正负号，不会设置为你的目标。','info','sand'):''}
      <div class="two">${rows}</div>
      ${i===3?`<div class="two">${input('sex','报告性别',m.report.sex,'text','maxlength="12"')+input('shape','报告体型',m.report.shape,'text','maxlength="30"')}</div>
      ${input('balance','均衡评估 · 上肢 / 下肢 / 上下肢',m.report.balance,'text','maxlength="64"')}`:''}</details>`;
  }).join('');
}
function reportContext(draft,dest) {
  const existing=C.dayData(db,dest).measure||{};
  const same=draft?.date===dest;
  const source=same?draft.values:existing;
  const tape={};
  for(const key of C.tapeKeys)if(source[key]!=null)tape[key]=source[key];
  return {existing,tape,note:source.note,task:same?draft.task:null,returnToDraft:!!draft&&!same};
}
function reportSummary({existing,tape,note,returnToDraft},draft,isNew){
  const lines=[];
  if(returnToDraft)lines.push(hint('报告日期与 '+draft.date+' 的测量不同。仅保存报告当天的数据，随后返回原表继续填写。','calendar','sand'));
  const rows=Object.entries(tape).map(([key,v])=>C.metrics[key][0]+' '+v+' cm');
  const include=[rows.length&&rows.length+' 项围度',note&&'备注'].filter(Boolean);
  if(include.length){
    lines.push('<details><summary>将一并保存 '+include.join('和')+'</summary>'+
      (rows.length?'<p class="caption">'+rows.join(' · ')+'</p>':'')+
      (note?'<p class="caption">备注 · '+esc(note)+'</p>':'')+'</details>');
  }
  if(isNew&&Object.keys(existing).some(k=>C.has(C.metrics,k)&&!C.tapeKeys.includes(k)))
    lines.push(hint('当天已有身体成分记录，请核对后再替换。','info','sand'));
  return lines.join('');
}
// Only offer newly typed measurements that OCR did not supply. Corrections on the review page win.
function reportSupplements(form,draft,read){
  if(!draft||!read)return ()=>{};
  const saved=C.dayData(db,draft.date).measure||{};
  const fields=Object.keys(C.metrics).filter(k=>form.elements[k]&&draft.values[k]!=null&&
    draft.values[k]!==saved[k]&&read.measure[k]==null);
  const pending=new Set(fields);
  for(const key of fields)form.elements[key].addEventListener('input',()=>pending.delete(key));
  return dest=>{
    for(const key of pending)form.elements[key].value=dest===draft.date?draft.values[key]:'';
  };
}
function reportSheet(payload,date) {
  const parent=currentSheet();
  if(parent?.measurement&&!parent.form.reportValidity()){
    if(payload)vault.discard(payload.id);
    return;
  }
  const draft=parent?.measurement?.();
  const isNew=Boolean(payload);
  const read=isNew?window.FitReport.read(payload.ocr):null;
  const detected=read && read.date;
  date=date||(detected&&detected<=dateNow?detected:draft?.date||photoDate||dateNow);
  const saved=C.dayData(db,date).measure;
  const editingDraft=!isNew&&draft?.date===date;
  const m=editingDraft?{...draft.values,report:saved.report,time:saved.time}:read?.measure||saved;
  const id=isNew?payload.id:(activePhotos('report').find(p=>p.date===date)||{}).id;
  const fallback=draft?.date===date?draft.values.period:'other';
  const period=m.period||(m.time?(m.time<'12:00'?'morning':'other'):fallback);
  const info=isNew?read.issues:[];
  if(isNew && detected>dateNow)info.push('图片日期晚于今天，请校正');
  const summary=isNew?(read.found?'已读出 '+read.found+' 个数值':'未识别到数值，可对照图片手填'):'Fitdays · '+date;
  const form=openSheet(isNew?'核对 Fitdays 报告':'Fitdays 报告',`
    <div class="report-title">${id?button('<img alt="报告缩略图" src="'+picture(id,true)+'">','previewImage',id,'report-mini'):badge('scan','blue',24)}
    <div><b>${summary}</b><p>${isNew?'确认日期、时段与读数，再保存。':'可修改数值和时段。'}${id?'点缩略图查看原图。':''}</p></div></div>
    ${info.length?hint(esc(info.join('。')),'info','sand'):''}
    <div class="two">${input('date','测试日期',date,'date','required min="1900-01-01" max="'+dateNow+'"'+(isNew?'':' readonly'))}
    ${input('time','时间（可选）',m.time,'text','maxlength="8" placeholder="时:分:秒"')}</div>
    ${formPeriod(period)}
    <div id="merge-note"></div>
    ${reportFields(m)}
    ${isNew?toggle('keep','在日循中保留报告图',true,'报告图包含个人信息，存入本机私有目录'):''}
    <p class="caption">同一天保留一组趋势数据。图片与数值分开备份。</p>
    <div class="sticky-actions bottom-actions">${id?button('对照图片','previewImage',id,'secondary'):''}<button class="primary grow" type="submit">确认保存</button></div>`,
    f=>{
      const dest=textValue(f,'date'), time=textValue(f,'time').replace(/：/g,':');
      if(!C.validDate(dest)||dest>dateNow)throw new Error('请核对测试日期');
      if(time&&!/^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/.test(time))throw new Error('请按 时:分 或 时:分:秒 填写时间');
      const {existing,tape,note,task,returnToDraft}=reportContext(draft,dest);
      const values=readNumbers(f,C.metrics), details=readNumbers(f,C.reportDetails);
      if(!Object.keys(values).length)throw new Error('请至少填写一项实测指标');
      const result={period:textValue(f,'period'),...values,...tape,report:{source:'Fitdays',...details}};
      if(note)result.note=note;
      if(time)result.time=time;
      copyTextFields(result.report,f,['shape','sex','balance']);
      S.validateMeasure(result);
      const review=window.FitReport.review(result);
      const replacement=isNew && Object.keys(existing).some(k=>C.has(C.metrics,k)&&!C.tapeKeys.includes(k));
      const save=()=>{
        const keep=isNew && checked(f,'keep');
        const pictureId=keep?vault.keep(id,dest,'report'):'';
        if(keep && !pictureId)return toast('报告图保存失败，可取消保留图片后重试');
        const count=Object.keys(tape).length;
        const more=count?'和 '+count+' 项围度':'';
        const message='已保存 '+C.shortDay(dest)+' 的报告'+more+(returnToDraft?'，原测量表尚未提交':'');
        const ok=commit(next=>saveMeasure(next,dest,result,task),{close:returnToDraft?'one':'all',reward:true,message});
        if(!ok||returnToDraft)return;
        if(page==='home'){day=dest;render(true);}
        else if(page==='records'){metric=values.weight?'weight':Object.keys(values)[0];morning=result.period==='morning';render(true);}
        if((task?.type==='tape'&&!count)||(task?.type==='weigh'&&!result.weight)){
          measureSheet(dest,C.tasks(db,dest).find(item=>item.id===task.id));
          toast(task.type==='tape'?'已保存报告，填写围度后即可打卡':'已保存报告，补填体重后即可打卡');
        }
      };
      if(review.length || replacement)confirmAction('请再核对一次',
        (review.length?'这些数值可能不一致，请复核'+review.join('、')+'。':'')+
        (replacement?'将替换 '+dest+' 已记录的身体成分，按核对页保存围度与备注。':''),save,'核对后保存');
      else save();
    });
  if(isNew)currentSheet().onClose=()=>vault.discard(id);
  const supplement=reportSupplements(form,draft,read);
  const update=()=>{
    const dest=textValue(form,'date');
    supplement(dest);
    const context=reportContext(draft,dest);
    $('#merge-note',form).innerHTML=reportSummary(context,draft,isNew);
    $('button[type="submit"]',form).textContent=Object.keys(context.tape).length?'保存报告和围度':'确认保存';
  };
  form.elements.date.addEventListener('change',update);update();
  form.addEventListener('invalid',revealInvalidField,true);
}
actions.reportEdit=d=>reportSheet(null,d);
