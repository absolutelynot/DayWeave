'use strict';
// Keep a normal editable field. The adjacent picker changes the form, never the diary itself.
function quantityField(name,spec,value,step,style=''){
  const [title,unit,min,max,move]=spec;
  const pace=style==='pace',tape=style==='tape';
  const numericAttrs=`type="number" min="${min}" max="${max}" step="${step}" inputmode="${step==='1'?'numeric':'decimal'}"`;
  const paceAttrs='type="text" maxlength="5"';
  const caption=`<span class="q-title">${esc(title)} <small>${esc(unit)}</small></span>`;
  return `<div class="field q-field ${tape?'q-tape':''}" data-title="${esc(title)}" data-move="${esc(move||'')}">
    ${caption}
    <div class="q-rail">
      <input name="${esc(name)}" ${pace?paceAttrs:numericAttrs} aria-label="${esc(title+' '+unit)}" placeholder="${pace?'分:秒':'—'}" value="${esc(value??'')}">
      ${tape?'<span class="q-cm">cm</span>':''}
      ${button('选'+I('down',13),'pickQuantity',name,'q-open',pace?'pace':'','点选'+title)}
    </div></div>`;
}
const paceField=(label,value)=>quantityField('pace',[label,'分/公里'],value,'1','pace');
const quantityValue=(v,pace)=>{
  if(v==null||v==='')return null;
  if(!pace)return Number.isFinite(Number(v))?Number(v):null;
  const raw=String(v).replace('：',':');
  if(!C.validPace(raw))return null;
  const [m,s]=raw.split(':').map(Number);return 60*m+s;
};
const quantityString=(n,pace)=>n==null?'':pace?Math.floor(n/60)+':'+C.pad(n%60):String(n);
const quantityValid=(m,n)=>Number.isFinite(n)&&n>=m.min&&n<=m.max&&(!m.whole||Number.isInteger(n));
function previousQuantity(d,context,name){
  if(!context)return null;
  const {kind,date}=context;
  const prior=C.recordDays(d,C.shift(date,-1));
  for(const dt of prior){
    const past=d.days[dt];
    let record=['measure','test'].includes(kind)?past[kind]:
      Object.values(past.entries||{}).filter(e=>e.status==='done'&&e.kind===kind&&e[name]!=null&&e[name]!=='')
      .sort((a,b)=>b.time.localeCompare(a.time))[0];
    if(!record&&kind==='walk'&&past.test){
      const key={minutes:'walkMinutes',hr:'walkHR',pace:'pace'}[name];
      if(key)record={[name]:past.test[key]};
    }
    const v=record?.[name];
    if(v!=null&&v!=='')return {date:dt,value:v,period:record.period};
  }
  return null;
}
function quantityChoices(m){
  if(m.pace)return [];
  if(m.move&&Moves.get(m.move)?.db)return P.availableWeights(db,m.move).filter(n=>quantityValid(m,n));
  const unit=m.unit.split('/')[0],rest=/休息/.test(m.title);
  const list=unit==='组'?[1,2,3,4,5,6,7,8,9,10,11,12]:
    m.name==='km'?[.5,1,1.5,2,3,4,5,6,8,10,15,20]:
    m.name==='meters'?[25,50,100,200,400,500,750,800,1000,1500,2000,3000]:
    m.name==='tail'?[0,5,10,15,20,25,30,35,40,45,50,55]:
    m.unit==='次/分'?[]:
    ['次','对'].includes(unit)?[0,1,2,3,4,5,6,8,10,12,15,20]:
    unit==='秒'?m.name==='prep'?[0,3,5,10,15,20,25,30]:
      rest?[0,15,30,45,60,75,90,120,150,180,240,300]:
      [10,15,20,25,30,40,45,60,75,90,105,120]:
    unit==='分钟'?[5,10,12,15,20,25,30,35,40,45,60,90]:
    ['个','页'].includes(unit)?[1,2,5,10,15,20,25,30,40,50,80,100]:
    ['课','节'].includes(unit)?[1,2,3,4,5,6,8,10]:
    unit==='片'?[0,2,4,6,8,10,12,16]:
    m.name==='total'?[5,10,15,20,25,30,40,50]:[];
  return list.filter(n=>quantityValid(m,n));
}
function quantitySteps(m){
  if(m.name==='steps')return [100,1];
  if(m.whole)return m.pace?[10,1]:[5,1];
  if(m.name==='km')return [.1,.01];
  if(m.name==='weight')return [.1,.05];
  if(m.move||m.name==='handle'||m.name==='weights')return [.5,.25];
  if(m.unit==='cm')return [.5,.1];
  if(m.max<=5)return [.1,.01];
  return [1,.1];
}
const quantityDelta=(m,n,delta)=>{
  if(n==null)return null;
  const next=Math.round((n+delta)*100)/100;
  return quantityValid(m,next)?next:null;
};
function quantityModel(field,pace,context){
  const wrapper=field.closest('.q-field'),{title,move}=wrapper.dataset;
  const unit=$('.q-title small',wrapper).textContent;
  const m={name:field.name,field,pace,title,unit,move,whole:pace||field.step==='1',
    min:pace?1:Number(field.min),max:pace?3599:Number(field.max)};
  m.time=pace||(unit.startsWith('秒')&&m.max>=60);
  const v=quantityValue(field.value,pace);
  m.value=quantityValid(m,v)?v:null;
  const placeholder=quantityValue(field.placeholder,pace);
  if(m.value==null&&quantityValid(m,placeholder))m.placeholder=placeholder;
  const last=previousQuantity(db,context,field.name);
  const old=last&&quantityValue(last.value,pace);
  if(last&&quantityValid(m,old))m.last={...last,number:old};
  m.negative=m.value<0;
  if(move)m.block=0;
  return m;
}
function useQuantity(m,value){
  if(value!=null&&!quantityValid(m,value))throw Error('请检查范围和单位');
  const {field}=m;
  if(!field.isConnected||field.form!==sheets[sheets.length-2]?.form)throw Error('请返回原页面重新选择');
  const text=m.append?m.append(value):quantityString(value,m.pace);
  closeSheet();
  field.value=text;
  field.dispatchEvent(new Event('input',{bubbles:true}));
  field.dispatchEvent(new Event('change',{bubbles:true}));
}
function quantitySelect(key,label,choices,current,empty=''){
  const options=(empty?`<option value="" ${current==null?'selected':''}>${empty}</option>`:'')+
    choices.map(([v,text])=>`<option value="${v}" ${current===v?'selected':''}>${text}</option>`).join('');
  return `<label><span>${label}</span><select name="${key}">${options}</select></label>`;
}
function quantityIntervals(min,max,text=String){
  return Array.from({length:max-min+1},(_,i)=>[i+min,text(i+min)]);
}
function quantityControls(m){
  const v=m.value!=null?Math.abs(m.value):null;
  // Split step counts into pairs of digits instead of a list with thousands of options.
  if(m.name==='steps'){
    return quantitySelect('tensThousands','万',quantityIntervals(0,Math.floor(m.max/10000)),Math.floor((v||0)/10000))+
      quantitySelect('hundreds','千百位',quantityIntervals(0,99,C.pad),Math.floor((v||0)/100)%100)+
      quantitySelect('units','十个位',quantityIntervals(0,99,C.pad),(v||0)%100);
  }
  if(m.time){
    const mm=v==null?null:Math.floor(v/60),ss=v==null?null:v%60;
    return quantitySelect('minutes','分',quantityIntervals(0,Math.floor(m.max/60)),mm,'选分钟')+
      quantitySelect('seconds','秒',quantityIntervals(0,59,C.pad),ss,'选秒数');
  }
  const n=v==null?null:Math.floor(v);
  const frac=v==null?null:Math.round((v-n)*100);
  const from=Math.floor(Math.max(m.min,0)),to=m.negative?Math.abs(m.min):m.max;
  let start=from,end=to,prefix='';
  if(m.min<0)prefix+=quantitySelect('sign','符号',[[1,'＋'],[-1,'－']],m.negative?-1:1);
  if(to-from>160){
    const span=to>500?100:10;
    const block=n==null?m.block:Math.floor(n/span);
    const ranges=quantityIntervals(Math.floor(from/span),Math.floor(to/span),i=>{
      const low=Math.max(from,i*span),high=Math.min(to,(i+1)*span-1);
      return low===high?String(low):low+'–'+high;
    });
    prefix+=quantitySelect('block','范围',ranges,block,'选区间');
    if(block==null)return prefix;
    start=Math.max(from,block*span);end=Math.min(to,(block+1)*span-1);
  }
  prefix+=quantitySelect('number','整数',quantityIntervals(start,end),n,'选数字');
  if(!m.whole)prefix+=quantitySelect('fraction','小数',quantityIntervals(0,99,q=>'.'+C.pad(q)),frac??0);
  return prefix;
}
function updateQuantity(field){
  const {quantity:m,form}=currentSheet(),key=field.name;
  const get=k=>form.elements[k]?.value||'';
  if(m.name==='steps'){
    m.value=Number(get('tensThousands'))*10000+Number(get('hundreds'))*100+Number(get('units'));
  }else if(key==='block'){
    m.block=field.value===''?null:Number(field.value);m.value=null;
  }else if(key==='sign'){
    m.negative=field.value==='-1';
    if(m.value!=null)m.value=(m.negative?-1:1)*Math.abs(m.value);
  }else if(m.time){
    const mins=get('minutes'),seconds=get('seconds');
    m.value=mins===''&&seconds===''?null:Number(mins)*60+Number(seconds);
  }else{
    const n=get('number');
    if(n===''){
      m.value=null;
      if(key==='fraction')return;
    }else m.value=(m.negative?-1:1)*((100*Number(n)+Number(get('fraction')))/100);
  }
  drawQuantity();
}
function drawQuantity(){
  const {form,quantity:m}=currentSheet();
  const current=m.value,ready=quantityValid(m,current);
  const [big,small]=quantitySteps(m),unit=m.unit;
  const view=quantityString(current,m.pace)||'—';
  const invalid=current!=null&&!ready;
  const offsets=[-big,-small,small,big];
  const hintText=m.name==='steps'?'例如 12 345 步，依次选 1、23、45。':m.pace?(m.name==='swimPace'?'按每百米用时选择分和秒':'按每公里用时选择分和秒'):m.time?'选分和秒，填入后按秒记录':
    m.last?'也可以点「以此微调」，再用加减号调整。':'选好数值后填入原表。';
  $('.q-display',form).innerHTML=`<div class="q-value"><strong>${view}</strong> ${esc(unit)}</div>
    <div class="q-changes">${offsets.map(delta=>{
      const label=(delta>0?'＋':'－')+Math.abs(delta)+(m.pace?' 秒':'');
      const next=quantityDelta(m,current,delta);
      return next!=null?button(label,'qDelta',delta):`<button type="button" disabled>${label}</button>`;
    }).join('')}</div>`;
  $('.q-selects',form).innerHTML=quantityControls(m);
  $('.q-info',form).textContent=invalid?(m.pace?'配速需在 0:01 到 59:59 之间':'可选 '+m.min+'–'+m.max+' '+unit):hintText;
  $('.q-info',form).classList.toggle('q-invalid',invalid);
  const ok=$('button[type="submit"]',form);
  ok.disabled=!ready;
  ok.textContent=ready?(m.append?'添加 ':'填入 ')+view+' '+unit:'请选择数值';
  for(const chip of $$('.q-presets button',form))chip.classList.toggle('chosen',Number(chip.dataset.v)===m.value);
}
function pickQuantity(name,kind,el){
  const parent=currentSheet(),field=$('input',el.closest('.q-rail'));
  if(!field||field.disabled||field.name!==name||field.form!==parent.form)return;
  showQuantity(quantityModel(field,kind==='pace',parent.quantityContext));
}
function showQuantity(m){
  const {unit,last,field}=m;
  const options=quantityChoices(m),weight=m.move&&Moves.get(m.move)?.db;
  const prior=last?(last.date+(last.period==='morning'?' 晨起':last.period==='other'?' 其他时段':'')+' · '+quantityString(last.number,m.pace)+' '+unit):'';
  const title=m.title+(!m.pace&&unit?' · '+unit:'');
  const label=weight?'已确认的单只重量':'常用值';
  const note=m.append?'请先核实单只哑铃含杆和卡扣的重量，再添加实际能安全使用的档位。':weight?'只选实际使用或已核实的单只重量，含杆和卡扣。其他数值也可选择或在原表手填。':'';
  const form=openSheet(title,`
    ${last?`<div class="q-last"><span><small>上次记录</small><b>${esc(prior)}</b></span>${button('以此微调','qBase',last.number,'mini-btn')}</div>`:''}
    ${m.placeholder!=null?button('以默认 '+m.placeholder+' '+esc(unit)+' 微调','qBase',m.placeholder,'inline'):''}
    <div class="q-display" aria-live="polite"></div>
    <div class="q-selects"></div>
    <p class="q-info"></p>
    ${options.length?`<div class="q-common"><div class="flex"><b>${label}</b><small>点一下填入</small></div>
      <div class="q-presets">${options.map(n=>button(String(n),'qUse',n,n===m.value?'chosen':'')).join('')}</div></div>`:''}
    ${note?`<p class="caption">${note}</p>`:''}
    ${submit('填入',field.value&&!m.append?button('清空','qClear','','secondary'):button('取消','back','','secondary'))}`,
    ()=>useQuantity(m,m.value),'q-dialog');
  currentSheet().quantity=m;
  form.onchange=ev=>updateQuantity(ev.target);
  drawQuantity();
}
Object.assign(actions,{
  pickQuantity,
  qUse(v){useQuantity(currentSheet().quantity,Number(v));},
  qClear(){useQuantity(currentSheet().quantity,null);},
  qBase(v){
    const {quantity:m}=currentSheet();
    m.value=Number(v);m.negative=m.value<0;drawQuantity();
  },
  qDelta(v){
    const {quantity:m}=currentSheet(),n=quantityDelta(m,m.value,Number(v));
    if(n!=null){m.value=n;m.negative=n<0;drawQuantity();}
  }
});
