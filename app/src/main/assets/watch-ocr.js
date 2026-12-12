/* Parse only Huawei workout measurements. No arbitrary OCR text survives this call. */
(function(root){
  'use strict';
  const C=typeof module==='undefined'?root.DayCore:require('./core.js');
  const A=typeof module==='undefined'?root.DayActivity:require('./activity.js');
  const norm=text=>String(text).normalize('NFKC').replace(/[\s|丨•·]/g,'')
    .replace(/[′’‘´\x60]/g,"'").replace(/[″“”]/g,'"').replace(/氧|氣|氯/g,'氧')
    .replace(/攝/g,'摄').replace(/吋/g,'时').replace(/カ/g,'力').replace(/配遠/g,'配速').replace(/幹卡/g,'千卡');
  const scalar=s=>{
    const m=s.replace(/,(?=\d{3}(?:\D|$))/g,'').match(/^(-?\d+(?:\.\d+)?)(?:\.|$|次|米|毫|厘|千|公|小|步|低|中|高|分|bpm|kg|km|kcal|m[lL]?|cm|\/)/i);
    return m?Number(m[1]):undefined;
  };
  function time(s){
    const match=s.match(/^(?:(\d{1,2}):)?([0-5]?\d):([0-5]\d)$/);
    return match?(+(match[1]||0)*60+Number(match[2]))*60+Number(match[3]):undefined;
  }
  function pace(s){
    const match=s.match(/^(\d{1,2})[':分](\d{1,2})(?:["秒]|''|$|\/)/);
    if(!match)return;
    const result=Number(match[1])+':'+C.pad(Number(match[2]));
    if(C.validPace(result))return result;
  }
  const kmUnit=/^(公里|千米|km)$/i;
  function extract(source){
    const width=Number(source?.width),height=Number(source?.height);
    if(!(width>0&&height>0&&Array.isArray(source.lines)))return {};
    const rows=[];
    for(const row of source.lines.slice(0,2200)){
      if(!Array.isArray(row)||row.length<5)continue;
      const [l,t,r,b,text]=row;
      if(![l,t,r,b].every(Number.isFinite)||b<=t||r<=l||typeof text!=='string')continue;
      const s=norm(text.slice(0,96));if(!s)continue;
      rows.push({l,t,r,b,s,raw:text.slice(0,96).normalize('NFKC'),x:(l+r)/2,y:(t+b)/2,h:b-t,w:r-l});
    }
    rows.sort((a,b)=>a.y-b.y||a.x-b.x);
    const out={};
    function add(k,v){
      if(v!=null&&out[k]==null&&A.accept(k,v))out[k]=v;
    }
    // Labels normally sit just above a value, in one of two columns. Some models return
    // label+value as one line, or put the value on the right on narrow cards.
    function value(label,read=scalar,side=false){
      for(const a of rows){
        const match=a.s.match(label);if(!match)continue;
        const inline=a.s.slice(match.index+match[0].length).replace(/^[:=]/,'');
        if(inline){const v=read(inline);if(v!=null)return v;continue;}
        const nearby=[];
        for(const b of rows){
          const dy=b.y-a.y,dx=Math.min(Math.abs(b.l-a.l),Math.abs(b.x-a.x));
          const below=dy>.43*a.h&&dy<Math.min(width*.22,a.h*3.95)&&dx<Math.max(width*.088,a.h*1.4)&&b.h>=a.h*.59;
          const right=b.l>=a.r-a.h*.1&&b.l-a.r<width*(side ? .52 : .18)&&Math.abs(dy)<Math.max(a.h,b.h)*.55;
          if(!below&&!right)continue;
          const v=read(b.s);
          if(v==null)continue;
          nearby.push({v,d:right?(side?0:2.9*a.h):dy+dx*.6+(side?3*a.h:0)});
        }
        if(nearby.length)return nearby.sort((a,b)=>a.d-b.d)[0].v;
      }
    }
    // Require multiple recognizable labels before looking for a date, distance or chart.
    const metrics=rows.filter(r=>/运动时间|运动时长|距离|总消耗|平均心率|最大心率|最高心率|平均速度|平均步频|平均配速|步数|累计爬升|活动热量|最大摄氧量/.test(r.s));
    if(metrics.length<2)return {};
    const first=metrics[0],top=first.t;
    const header=rows.filter(r=>r.y<top+width*.1&&r.y>top-width*.96);
    for(const r of header){
      const m=r.raw.match(/(20\d\d)\s*[-/.年]\s*(\d{1,2})\s*[-/.月]\s*(\d{1,2})日?\s*(\d{1,2}:[0-5]\d)?/);
      if(m){
        const date=m[1]+'-'+C.pad(Number(m[2]))+'-'+C.pad(Number(m[3]));
        if(C.validDate(date))out.date=date;
        const start=m[4]?.padStart(5,'0');
        if(start&&C.validTime(start))out.start=start;
        else {
          const hh=header.find(q=>Math.abs(q.y-r.y)<r.h&&q.l>r.l&&C.validTime(q.s));
          if(hh)out.start=hh.s;
        }
      }
      if(/^(?:户外|室内)?(?:步行|健走|快走)$/.test(r.s))out.sport='walk';
      if(/^(?:户外|室内|越野)?(?:跑步|慢跑)$/.test(r.s))out.sport='run';
    }
    let distance;
    const picks=[];
    for(const a of header){
      const exact=a.s.match(/^(\d{1,3}(?:\.\d{1,3})?)\.?(?:公里|千米|km)$/i);
      if(exact)picks.push({n:Number(exact[1]),h:a.h});
      if(kmUnit.test(a.s)){
        for(const b of header){
          if(!/^\d{1,3}(?:\.\d{1,3})?\.?$/.test(b.s)||b.l>=a.l||b.r<a.l-width*.22||b.r>a.l+width*.11||
              b.b<a.t-b.h*.55||b.t>a.b||b.h<a.h*.9)continue;
          picks.push({n:parseFloat(b.s),h:b.h});
        }
      }
    }
    if(picks.length)distance=picks.sort((a,b)=>b.h-a.h)[0].n;
    add('km',distance??value(/^(?:运动|总)?(?:距离|里程)/));
    add('elapsed',value(/^(?:运动时间|运动时长|运动用时|总时长|用时)/,time));
    const pairs={
      hr:/^(?:平均心率|均心率)/,maxHR:/^(?:最大|最高)心率/,speed:/^平均速度/,steps:/^(?:总)?步数/,
      cadence:/^平均步频/,maxCadence:/^(?:最大|最高)步频/,stride:/^(?:平均步幅|平均步长)/,
      activeKcal:/^活动(?:消耗)?热量/,totalKcal:/^总(?:消耗热量|消耗|热量)/,
      load:/^训练负荷/,ascent:/^累计爬升/,low:/^最低海拔/,high:/^最高海拔/,
      vo2:/^(?:最大摄氧量|VO2max)/i,recoveryDrop:/^(?:降低|心率下降)/
    };
    for(const [k,label] of Object.entries(pairs))add(k,value(label));
    add('restHours',value(/^恢复时间/,s=>/^(\d+)(?:小时|h)$/i.test(s)?scalar(s.replace(/h$/i,'小时')):undefined));
    add('pace',value(/^平均配速(?:\(\/公里\))?/,pace));
    add('peak',value(/^最快配速\(实时\)/,pace));
    add('lap',value(/^最快配速\(\/?公里\)/,pace));
    // Only complete kilometre rows can disambiguate a poorly recognized best split.
    const split=rows.find(r=>/^最快配速\(\/?公里\)$/.test(r.s));
    if(split&&!out.lap){
      const noisy=value(/^最快配速\(\/?公里\)/,s=>{
        const m=s.match(/^(\d{1,2})[1lI](\d\d)"$/);
        return m?pace(m[1]+"'"+m[2]+'"'):undefined;
      });
      if(noisy&&rows.some(r=>r.y>split.b+split.h*3.4&&r.x>width*.53&&r.h>=split.h*.64&&pace(r.s)===noisy))
        add('lap',noisy);
      const full=rows.filter(r=>r.y>split.b+split.h*3.4&&r.x>width*.53&&r.h>=split.h*.64&&
        rows.some(n=>/^[1-9]\d?$/.test(n.s)&&n.x<width*.29&&Math.abs(n.y-r.y)<r.h*.6))
        .map(r=>pace(r.s)).filter(Boolean).sort((a,b)=>A.paceSeconds(a)-A.paceSeconds(b));
      if(full.length&&(!out.km||full.length>=Math.floor(out.km)))add('lap',full[0]);
    }
    const ends=value(/^开始\/结束/,s=>s.match(/^(\d{2,3})\/(\d{2,3})$/)||undefined);
    if(ends){add('recoveryStart',Number(ends[1]));add('recoveryEnd',Number(ends[2]));}
    for(const [key,label] of Object.entries({zone5:/^极限/,zone4:/^无氧耐力/,zone3:/^有氧耐力/,zone2:/^燃脂/,zone1:/^热身/}))
      add(key,value(label,s=>/^\d+分钟$/.test(s)?scalar(s):undefined,true));
    return out;
  }
  const api={extract,pace,time};
  if(typeof module!=='undefined')module.exports=api;else root.DayWatchOCR=api;
})(globalThis);
