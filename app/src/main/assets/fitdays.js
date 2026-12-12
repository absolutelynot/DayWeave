/* Read the exported Chinese Fitdays report. No values come from a bundled example. */
(function(root){
  'use strict';
  const C=typeof module==='undefined'?root.DayCore:require('./core.js');
  const groups=[
    ['主要指标',['weight','fat','skeletal','muscle','bmi','score']],
    ['身体成分',['fatMass','bone','bonePct','protein','proteinPct','water','waterPct','musclePct','skeletalPct']],
    ['其他指标',['visceral','bmr','lean','subfat','asmi','bodyAge','whr']],
    ['报告参考值',['height','age','targetWeight','weightAdjust','fatAdjust','muscleAdjust','obesity']],
    ['节段脂肪',C.segments.flatMap(([id])=>['fat'+id,'fat'+id+'Pct'])],
    ['节段肌肉',C.segments.flatMap(([id])=>['muscle'+id,'muscle'+id+'Pct'])],
    ['生物电阻抗',[20,100].flatMap(f=>C.segments.map(([id])=>'z'+f+id))]
  ];
  const spec={...C.metrics,...C.reportDetails};
  const normalized=s=>String(s).normalize('NFKC').replace(/\s+/g,'').replace(/[|丨]/g,'')
    .replace(/休/g,'体').replace(/肌内/g,'肌肉').replace(/級/g,'级').replace(/[−–—]/g,'-')
    .replace(/(\d),(\d)/g,'$1.$2').replace(/\.{2,}/g,'.');
  const numeric=text=>{const m=String(text||'').match(/[+-]?\d+(?:\.\d+)?/);return m?Number(m[0]):undefined;};
  const median=values=>{const a=values.slice().sort((a,b)=>a-b);return a.length?a[Math.floor(a.length/2)]:null;};
  function review(m) {
    const alerts=[];
    const check=(a,b,delta,message)=>{
      if(Number.isFinite(a)&&Number.isFinite(b)&&Math.abs(a-b)>delta)alerts.push(message);
    };
    const r=m.report||{};
    check(m.fatMass/m.weight*100,m.fat,1,'脂肪量或体脂率');
    check(m.weight-m.fatMass,m.lean,.7,'去脂体重');
    check(m.weight/Math.pow(r.height/100,2),m.bmi,.7,'身高、体重或 BMI');
    for(const k of ['muscle','skeletal','bone','protein','water']) {
      check(m[k]/m.weight*100,m[k+'Pct'],1.2,spec[k][0]+'或其占比');
    }
    if(m.skeletal>m.muscle) alerts.push('骨骼肌和肌肉量');
    return alerts;
  }
  function read(data) {
    const info={measure:{report:{source:'Fitdays'}},date:'',found:0,issues:[]};
    const m=info.measure, report=m.report, rejected=new Set();
    if(!data || !data.width || !data.height || !Array.isArray(data.lines))return info;
    const items=data.lines.map(([l,t,r,b,s,accent])=>({
      x:(l+r)/2,y:(t+b)/2,left:l,right:r,h:b-t,s:normalized(s),accent
    }));
    const full=items.map(o=>o.s).join('\n');
    const set=(key,value)=>{
      if(!Number.isFinite(value))return;
      const [, ,min,max]=spec[key],target=C.has(C.metrics,key)?m:report;
      if(value<min || value>max){rejected.add(key);return;}
      if(target[key]==null) {target[key]=value;info.found++;}
      rejected.delete(key);
    };
    const dt=full.match(/(20\d\d)[年./-](\d\d?)[月./-](\d\d?)(?:日)?(?:\s*(\d{1,2}):(\d{2})(?::(\d{2}))?)?/);
    if(dt){
      const d=dt[1]+'-'+C.pad(dt[2])+'-'+C.pad(dt[3]);
      if(C.validDate(d)) info.date=d;
      if(dt[4] && C.validTime(C.pad(dt[4])+':'+dt[5])) m.time=C.pad(dt[4])+':'+dt[5]+(dt[6]&&Number(dt[6])<60?':'+dt[6]:'');
    }
    const head=(re)=>{const a=full.match(re);return a?a[1]:'';};
    set('height',numeric(head(/身高:?(\d{2,3}(?:\.\d+)?)cm/i)));
    set('age',numeric(head(/(?:^|\n|性别:?[男女])年龄:?(\d{1,3})/)));
    const sex=head(/性别:?([男女])/);if(sex)report.sex=sex;
    const table=[
      ['体重','weight',''],['脂肪量','fatMass','fat'],['骨量','bone','bonePct'],
      ['蛋白量','protein','proteinPct'],['含水量','water','waterPct'],
      ['肌肉量','muscle','musclePct'],['骨骼肌','skeletal','skeletalPct']
    ];
    const labels=table.map(([key])=>items.find(r=>r.s===key&&r.left<data.width*.4));
    const anchors=labels.map((v,i)=>v?{x:v.left,y:v.y,ref:236+35.6*i}:null).filter(Boolean);
    let sx=data.width/1280,sy=data.height/1810,ox=0,oy=0;
    // The label baseline and table header allow extra borders from phone screenshots.
    const weightHeader=items.find(r=>/占比体重|占体重/.test(r.s));
    const other=items.find(r=>r.s==='其他指标');
    if(anchors.length>=3) {
      const left=median(anchors.map(p=>p.x));
      const step=(anchors[anchors.length-1].y-anchors[0].y)/(anchors[anchors.length-1].ref-anchors[0].ref);
      if(weightHeader) sx=(weightHeader.x-left)/(569-54);
      else if(other) sx=(other.left-left)/(829-54);
      if(!Number.isFinite(sx)||sx<=0)sx=data.width/1280;
      ox=left-54*sx;
      sy=(other && other.y>anchors[0].y)?(other.y-anchors[0].y)/(1388-anchors[0].ref):step;
      if(sy<=0 || sy/sx<.75 || sy/sx>1.3)sy=sx;
      oy=median(anchors.map(p=>p.y-sy*p.ref));
    }
    const rows=items.map(p=>({...p,x:(p.x-ox)/sx,y:(p.y-oy)/sy,left:(p.left-ox)/sx}));
    const nearby=(x1,x2,y,dy=12,pattern=/[0-9]/)=>rows.filter(p=>p.x>=x1 && p.x<x2 &&
      Math.abs(p.y-y)<=dy && pattern.test(p.s)).sort((a,b)=>Math.abs(a.y-y)-Math.abs(b.y-y) || a.x-b.x);
    const pick=(x1,x2,y,dy=12,pattern)=>{const p=nearby(x1,x2,y,dy,pattern)[0];return p?p.s:'';};
    const match=(key,re)=>{const text=head(re); if(text)set(key,Number(text));};
    // Only use fixed table coordinates after the layout is identified.
    const fitTable=anchors.length>=3 && /人体成分|测量值|肌肉脂肪分析|身体评分|[Ff]itdays/.test(full);
    if(fitTable){
      table.forEach(([,mass,pct],i)=>{
        const y=labels[i]?(labels[i].y-oy)/sy:236+35.6*i;
        const content=nearby(225,500,y,12).sort((a,b)=>a.x-b.x);
        if(content.length) set(mass,numeric(content[0].s.split('(')[0]));
        if(pct) set(pct,numeric(pick(505,645,y)));
      });
      const score=pick(800,1170,234,26);
      const scoreMatch=score.match(/^(\d{1,3}(?:\.\d+)?)[/／]?100(?:分)?$/);
      if(scoreMatch)set('score',Number(scoreMatch[1]));
      else if(/^\d{1,3}(\.\d+)?$/.test(score))set('score',Number(score));
      const refs=[['targetWeight',407],['weightAdjust',439],['fatAdjust',471],['muscleAdjust',503],
        ['visceral',1441],['bmr',1472],['lean',1503],['subfat',1537],['asmi',1567],['bodyAge',1601],['whr',1634]];
      for(const [key,y] of refs) set(key,numeric(pick(1080,1275,y)));
      for(const [k,y] of [['weight',594],['skeletal',647],['fatMass',700],['bmi',835],['fat',887]]) {
        const value=numeric(pick(220,783,y,7,/^\d+(\.\d+)?$/));
        if(value!=null && m[k]!=null && Math.abs(m[k]-value)>.11) info.issues.push(spec[k][0]+'两处读数不一致');
        if(m[k]==null)set(k,value);
      }
      set('bmi',numeric(pick(830,1250,620,13,/^\d+(\.\d+)?$/)));
      set('fat',numeric(pick(830,1250,720,13,/^\d+(\.\d+)?$/)));
      const ratio=pick(830,1250,821,14);
      let val=numeric(ratio);
      // A percent symbol can be misread as an extra 9. Require an independent cross-check.
      if(/^\d{2,3}9%$/.test(ratio) && val>500 && Math.abs(Math.trunc(val/10)-m.weight/report.targetWeight*100)<1.2)
        val=Math.trunc(val/10);
      set('obesity',val);
      if(/节段脂肪|肌肉均衡/.test(full)){
        const segmentRows=[[75,970],[333,970],[75,1072],[75,1201],[333,1201]];
        C.segments.forEach(([id],i)=>{
          const [x,y]=segmentRows[i];
          for(const [field,offset] of [['fat',0],['muscle',369]]){
            const cx=x+offset;
            set(field+id,numeric(pick(cx-70,cx+70,y,14,/^\d+(\.\d+)?(kg|kq|k9)?$/i)));
            set(field+id+'Pct',numeric(pick(cx-70,cx+70,y+35,15,/^\d+(\.\d+)?%?\.?$/)));
          }
        });
      }
      if(/电阻抗|kHz/i.test(full)){
        const regions=['ArmR','ArmL','Trunk','LegR','LegL'];
        regions.forEach((part,i)=>{
          const x=[259,374,490,609,724][i];
          for(const [f,y] of [[20,1552],[100,1597]])set('z'+f+part,numeric(pick(x-47,x+47,y,16)));
        });
      }
      const highlighted=rows.filter(a=>a.x>855 && a.y>935 && a.y<1300 && a.accent && /[\u4e00-\u9fff]/.test(a.s));
      if(highlighted.length)report.shape=highlighted.sort((a,b)=>a.y-b.y).map(a=>a.s).join('').slice(0,40);
      const balance=[1725,1757,1789].map(y=>pick(1080,1275,y,13,/均|失衡|不足/).replace(/^均[衝衛衡]$/,'均衡'));
      if(balance.every(Boolean))report.balance=balance.join(' / ').slice(0,64);
    }
    // Compact reports may contain a single metric and its unit on one line.
    match('weight',/(?:^|\n)体重[:=]?(\d{2,3}(?:\.\d+)?)kg/i);
    match('fat',/(?:^|\n)(?:体脂率|身体脂肪率)[:=]?(\d+(?:\.\d+)?)%/);
    match('skeletal',/(?:^|\n)骨骼肌(?:量)?[:=]?(\d+(?:\.\d+)?)kg/i);
    match('muscle',/(?:^|\n)肌肉量[:=]?(\d+(?:\.\d+)?)kg/i);
    match('bmi',/(?:^|\n)BMI[:=]?(\d+(?:\.\d+)?)(?:\n|$)/i);
    for(const k of rejected)info.issues.push(spec[k][0]+'超出录入范围，已留空');
    if(!info.date)info.issues.push('请核对测试日期');
    if(m.weight==null || m.fat==null)info.issues.push('体重或体脂率未识别，请手填');
    if(!fitTable)info.issues.push('未识别到完整表格，请对照原图');
    info.issues.push(...review(m).map(k=>k+'请复核'));
    return info;
  }
  const api={groups,spec,read,review};
  if(typeof module!=='undefined')module.exports=api;else root.FitReport=api;
})(globalThis);
