/* Parse only Huawei workout measurements. No arbitrary OCR text survives this call. */
(function(root){
  'use strict';
  const C=typeof module==='undefined'?root.DayCore:require('./core.js');
  const A=typeof module==='undefined'?root.DayActivity:require('./activity.js');
  const norm=text=>String(text).normalize('NFKC').replace(/[\s|丨•·]/g,'')
    .replace(/[′’‘´\x60]/g,"'").replace(/[″“”]/g,'"').replace(/氧|氣|氯/g,'氧')
    .replace(/攝/g,'摄').replace(/吋/g,'时').replace(/カ/g,'力').replace(/配遠/g,'配速')
    .replace(/[干幹]卡/g,'千卡').replace(/趟教/g,'趟数');
  const scalar=s=>{
    const m=s.replace(/,(?=\d{3}(?:\D|$))/g,'').match(/^(-?\d+(?:\.\d+)?)(?:\.|$|次|米|毫|厘|千|公|小|步|转|趟|低|中|高|分|bpm|kg|km|kcal|rpm|m[lL]?|cm|\/)/i);
    return m?Number(m[1]):undefined;
  };
  function time(s){
    const words=s.match(/^(?:(\d{1,2})小时)?(?:(\d{1,3})分(?:钟)?)?(?:(\d{1,2})秒)?$/);
    if(words&&s&&Number(words[3]||0)<60)return (Number(words[1]||0)*60+Number(words[2]||0))*60+Number(words[3]||0);
    const match=s.match(/^(?:(\d{1,2}):)?([0-5]?\d):([0-5]\d)$/);
    return match?(+(match[1]||0)*60+Number(match[2]))*60+Number(match[3]):undefined;
  }
  function pace(s){
    const match=s.match(/^(\d{1,2})[':分](\d{1,2})(?:["秒]|''|$|\/)/);
    if(!match)return;
    const result=Number(match[1])+':'+C.pad(Number(match[2]));
    if(C.validPace(result))return result;
  }
  const distanceUnit=/^(公里|千米|km|米|m)$/i;
  const metricUnit=/^(米|m)$/i;
  const titles={
    walk:/^(?:户外|室内)?(?:步行|健走|快走)$/,
    run:/^(?:户外|室内|越野)?(?:跑步|慢跑)$/,
    cycle:/^(?:户外|室内|公路|山地|自由)?(?:骑行|骑车|自行车|单车|动感单车)$/,
    swim:/^(?:泳池|水池|室内|户外|开放水域|公开水域|自由)?游泳$/,
    boxing:/^(?:自由|有氧|健身|搏击|体感)?拳击(?:训练)?$|^搏击操$/,
    other:/^(?:其他有氧|有氧训练|自由训练|有氧运动|椭圆机|跳绳|划船机)$/
  };
  function distance(s){
    const m=s.replace(/,(?=\d{3})/g,'').match(/^(\d{1,6}(?:\.\d{1,3})?)\.?(公里|千米|km|米|m)?$/i);
    if(m)return {n:Number(m[1]),unit:m[2]};
  }
  function extract(source,{draft=false}={}){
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
    // Crops can contain only a workout timer. Otherwise require a title or multiple metrics.
    const metrics=rows.filter(r=>/运动时间|运动时长|运动用时|总时长|骑行时间|游泳时间|训练时间|训练时长|距离|里程|总消耗|平均心率|最大心率|最高心率|平均速度|平均骑速|平均时速|平均步频|平均踏频|平均配速|百米配速|趟数|SWOLF|步数|累计爬升|活动热量|训练负荷|最大摄氧量/i.test(r.s));
    if(!metrics.length)return {};
    const first=metrics[0],top=first.t;
    const header=rows.filter(r=>r.y<top+width*.1&&r.y>top-width*.96);
    const types=Object.entries(titles).filter(([,pattern])=>rows.some(r=>r.y<top+width*.1&&pattern.test(r.s)));
    if(types.length===1)out.sport=types[0][0];
    if(!types.length){
      if(rows.some(r=>/SWOLF|百米配速|\/100(?:米|m)|泳池长度/i.test(r.s)))out.sport='swim';
      else if(rows.some(r=>/^(?:平均踏频|骑行时间|骑行距离)/.test(r.s)))out.sport='cycle';
    }
    if(metrics.length<2&&!out.sport&&!/^(?:运动时间|运动时长|运动用时|训练时间|训练时长)/.test(first.s))return {};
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
    }
    const picks=[];
    for(const a of header){
      // Heading values sit above the metrics. A value next to "累计爬升"
      // and small map scale labels in metres are not travelled distance.
      if(a.y>=top)continue;
      const exact=distance(a.s);
      if(exact?.unit&&(!metricUnit.test(exact.unit)||a.h>=first.h))picks.push({...exact,h:a.h});
      if(distanceUnit.test(a.s)){
        for(const b of header){
          const part=distance(b.s);
          if(!part||part.unit||b.l>=a.l||b.r<a.l-width*.22||b.r>a.l+width*.11||
              b.b<a.t-b.h*.55||b.t>a.b||b.h<a.h*.9)continue;
          if(!metricUnit.test(a.s)||b.h>=first.h)picks.push({n:part.n,unit:a.s,h:b.h});
        }
      }
    }
    const dist=value(/^(?:运动|骑行|游泳|总)?(?:距离|里程)/,distance)??picks.sort((a,b)=>b.h-a.h)[0];
    if(dist){
      const inMeters=dist.unit?metricUnit.test(dist.unit):out.sport==='swim';
      if(out.sport==='swim'||(!out.sport&&inMeters))add('meters',inMeters?dist.n:Math.round(dist.n*1e6)/1000);
      else add('km',inMeters?dist.n/1000:dist.n);
    }
    add('elapsed',value(/^(?:运动时间|运动时长|运动用时|骑行时间|游泳时间|训练时间|训练时长|总时长|用时)/,time));
    if(!out.elapsed){
      const clock=header.find(r=>/^\d{1,2}:\d\d:\d\d$/.test(r.s)&&r.h>=first.h);
      if(clock)add('elapsed',time(clock.s));
    }
    const pairs={
      hr:/^(?:平均心率|均心率)/,maxHR:/^(?:最大|最高)心率/,speed:/^平均(?:速度|骑速|时速)/,steps:/^(?:总)?步数/,
      maxSpeed:/^(?:最大|最高|最快)(?:速度|时速|骑速)/,rpm:/^平均踏频/,laps:/^(?:游泳|总)?趟数/,swolf:/^平均SWOLF/i,
      cadence:/^平均步频/,maxCadence:/^(?:最大|最高)步频/,stride:/^(?:平均步幅|平均步长)/,
      activeKcal:/^活动(?:消耗)?热量/,totalKcal:/^总(?:消耗热量|消耗|热量)/,
      load:/^训练负荷/,ascent:/^累计爬升/,low:/^最低海拔/,high:/^最高海拔/,
      vo2:/^(?:最大摄氧量|VO2max)/i,recoveryDrop:/^(?:降低|心率下降)/
    };
    for(const [k,label] of Object.entries(pairs))add(k,value(label));
    add('restHours',value(/^恢复时间/,s=>/^(\d+)(?:小时|h)$/i.test(s)?scalar(s.replace(/h$/i,'小时')):undefined));
    const per100=value(/^(?:(?:平均)?百米配速|平均配速\(\/?100(?:米|m)\))/i,pace);
    const avg=value(/^平均配速(?:\(\/公里\))?/,pace);
    if(out.sport==='swim'||per100)add('swimPace',per100??avg);
    else add('pace',avg);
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
    // Keep candidate numbers available while the user corrects a misread title.
    if(!draft&&out.sport)for(const key of Object.keys(out))if(!A.supports(out.sport,key))delete out[key];
    return out;
  }
  const api={extract,pace,time};
  if(typeof module!=='undefined')module.exports=api;else root.DayWatchOCR=api;
})(globalThis);
