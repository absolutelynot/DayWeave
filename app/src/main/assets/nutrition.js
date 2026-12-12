/* Local meal planning. Only confirmed, portioned meals enter the daily sum.
   Food weights are grams of edible food. See docs/food.md for assumptions and limitations. */
(function(root){
  'use strict';
  const C=typeof module==='undefined'?root.DayCore:require('./core.js');
  const K=typeof module==='undefined'?root.DayKitchen:require('./foods.js');
  const market=typeof module==='undefined'?root.DayMarket:require('./market.js');
  const {foods,lookup,recipes,cuisines,exclusions}=K;
  const goals={
    steady:['均衡日常',1,30],shape:['力量塑形',1.5,30],muscle:['增肌训练',1.6,30],lean:['控脂保肌',1.4,27]
  };
  const activity={desk:'久坐为主',light:'日常走动较多',active:'经常运动或体力劳动',very:'高强度体力活动'};
  const heat={any:'都可以',mild:'微辣为主',none:'不吃辣'};
  const riceSizes=[80,100,125,150,175,200];
  const goalGuess=text=>/增肌/.test(text)?'muscle':/塑形|体态|线条|力量/.test(text)?'shape':/控脂|减脂/.test(text)?'lean':'steady';
  const kinds={breakfast:'早餐',lunch:'午餐',dinner:'晚餐',snack:'加餐'};
  const mealType=t=>t.slot==='breakfast'||t.slot==='snack'?t.slot:/晚餐|晚饭/.test(t.title)?'dinner':
    /午餐|午饭/.test(t.title)?'lunch':t.time>='15:00'?'dinner':'lunch';
  const ratio={breakfast:.25,lunch:.35,dinner:.30,snack:.10};
  const seasonings=['mayo','caesar','italian','teriyaki','ketchup','sauce','peanutSpread','vinegar','lemon'];
  const cfg=d=>d.settings.nutrition||{};
  const favorites=d=>cfg(d).stars||[];
  const ensure=d=>d.settings.nutrition||(d.settings.nutrition={});
  const near=(x,g)=>Math.round(x/g)*g;
  const bound=(x,min,max)=>Math.max(min,Math.min(x,max));
  const around=x=>Math.round(x*10)/10;
  const uniq=items=>[...new Set(items)];
  const recentDates=(d,date)=>Object.keys(d.days).filter(s=>s<=date).sort().reverse();
  function defaults(d,date){
    const days=recentDates(d,date);
    const find=k=>days.map(day=>d.days[day].measure?.report?.[k]).find(v=>v!=null);
    const sex=find('sex'),yr=find('age');
    return {sex:sex==='女'?'f':sex==='男'?'m':'',age:yr||0,height:find('height')||d.reference?.height||0,
      goal:goalGuess(d.settings.goal),activity:'',...cfg(d).profile};
  }
  function mass(d,date,person=cfg(d).profile){
    if(person?.fixed)return {kg:person.fixed,source:'手动选择'};
    let fallback=null;
    for(const day of recentDates(d,date)){
      const m=d.days[day].measure;
      if(!m?.weight)continue;
      const morning=m.period==='morning';
      const sample={kg:m.weight,source:day+(morning?' 晨重':' 体重'),date:day};
      if(morning)return sample;
      if(!fallback)fallback=sample;
    }
    return fallback;
  }
  // Adult equations for estimated energy requirement, 2023 DRI. Order is intercept, age, height, weight.
  const equations={
    m:{desk:[753.07,-10.83,6.50,14.10],light:[581.47,-10.83,8.30,14.94],
      active:[1004.82,-10.83,6.52,15.91],very:[-517.88,-10.83,15.61,19.11]},
    f:{desk:[584.90,-7.01,5.72,11.71],light:[575.77,-7.01,6.60,12.14],
      active:[710.25,-7.01,6.54,12.34],very:[511.83,-7.01,9.07,12.56]}
  };
  const inRange=(v,lo,hi)=>Number.isFinite(v)&&v>=lo&&v<=hi;
  const validProfile=u=>C.isObject(u)&&C.has(equations,u.sex)&&typeof u.sex==='string'&&
    Number.isInteger(u.age)&&inRange(u.age,19,110)&&inRange(u.height,100,240)&&
    typeof u.goal==='string'&&C.has(goals,u.goal)&&typeof u.activity==='string'&&C.has(activity,u.activity)&&
    (!C.has(u,'fixed')||inRange(u.fixed,30,300))&&Object.keys(u).every(k=>['sex','age','height','goal','activity','fixed'].includes(k));
  function estimate(u,kg){
    if(!validProfile(u)||!inRange(kg,30,300))return null;
    const [constant,age,height,weight]=equations[u.sex][u.activity];
    const energy=constant+age*u.age+height*u.height+weight*kg;
    if(!Number.isFinite(energy)||energy<=0)return null;
    const kcal=near(energy,10),[goal,rate,fat]=goals[u.goal];
    // Maintenance energy for all goals. The split is a planning convention, not a deficit or prescription.
    const calculated=rate*kg, protein=bound(calculated,kcal*.10/4,kcal*.25/4);
    const f=kcal*fat/900,c=(kcal*(1-fat/100)-protein*4)/4;
    return {goal,kg,kcal,c:Math.round(c),p:Math.round(protein),f:Math.round(f),fat,rate,
      limited:calculated!==protein,activity:activity[u.activity]};
  }
  function target(d,date,u=cfg(d).profile){
    if(!u)return null;
    const m=mass(d,date,u),amount=estimate(u,m?.kg);
    return amount?{...amount,source:m.source}:null;
  }
  const macroKeys=['c','p','f'];
  const labels={c:'碳水',p:'蛋白质',f:'脂肪',kcal:'热量'};
  const zero=()=>({c:0,p:0,f:0,kcal:0});
  function combine(values){
    const v=zero();
    for(const item of values)for(const k of macroKeys)v[k]+=item[k];
    v.kcal=4*(v.c+v.p)+9*v.f;
    return v;
  }
  function foodValue({code,grams}){
    const q=foods[code],k=grams/100;
    return combine([{c:q.c*k,p:q.p*k,f:q.f*k}]);
  }
  function macros(plate,scenario=0){
    return combine(plate.parts.map(item=>{
      const rate=foods[item.code].group==='extra' ? .5 : .15;
      return foodValue({...item,grams:item.grams*(1+scenario*rate)});
    }));
  }
  function spread(plate){
    return {low:macros(plate,-1),mid:macros(plate),high:macros(plate,1)};
  }
  function share(t,kind){
    if(!t)return null;
    return {kcal:near(t.kcal*ratio[kind],10),c:Math.round(t.c*ratio[kind]),
      p:Math.round(t.p*ratio[kind]),f:Math.round(t.f*ratio[kind])};
  }
  const portion=(code,prefs)=>['rice','brown'].includes(code)?prefs.rice:foods[code].unit;
  const step=(code,prefs)=>{
    const f=foods[code];
    if(['oil','mayo','italian','caesar','teriyaki','ketchup','sauce'].includes(code))return 5;
    if(f.group==='extra')return code==='broth'?50:1;
    return Math.max(1,around(portion(code,prefs)/2));
  };
  function serving(part,prefs){
    const {code,grams}=part,food=foods[code],unit=portion(code,prefs);
    const n=grams/unit;
    let value='';
    if(n>=.45&&n<=8&&Math.abs(n*2-Math.round(n*2))<.08){
      const q=Math.round(n*2)/2;
      value=q===1.5&&food.measure==='拳'?'1 拳半':(q===.5?'半':q+' ')+food.measure;
    }
    return {grams,unit,count:n,value,mass:grams+' g',text:value?value+' · '+grams+' g':grams+' g'};
  }
  const signals={chuan:/川|湘|麻辣/,home:/家常|小炒|快手/,rice:/盖饭|米饭|便当/,noodle:/米线|米粉|面条|粉面|汤面/,
    salad:/轻食|沙拉/,burger:/汉堡|三明治/,fish:/鱼|虾/,beans:/豆腐|豆制品/,soup:/汤羹|炖菜|煲汤/};
  function infer(text){
    return Object.entries(signals).filter(([,pattern])=>pattern.test(text||'')).map(([tag])=>tag);
  }
  function preferences(d,task){
    if(cfg(d).prefs)return cfg(d).prefs;
    const hints=d.routines.filter(r=>r.type==='meal'&&r.slot==='main').map(t=>t.hint).join(' ');
    const specific=infer(task?.hint);
    return {like:specific.length?specific:infer(hints),avoid:[],heat:'any',rice:100};
  }
  const ingredients=plate=>uniq(plate.parts.flatMap(part=>foods[part.code].avoid));
  const compatible=(plate,prefs)=>!ingredients(plate).some(id=>prefs.avoid.includes(id))&&
    !(prefs.heat==='none'&&lookup[plate.dish]?.spicy);
  const plateOf=recipe=>({version:1,dish:recipe.id,parts:C.clone(recipe.spec)});
  function options(d,t,filter='',manual=false){
    const pref=preferences(d,t),slot=t.slot||'main';
    const matches=recipes.filter(r=>r.slot===slot&&compatible(plateOf(r),pref)&&(!filter||r.tags.includes(filter)));
    if(filter||manual||slot!=='main'||!pref.like.length)return matches;
    const preferred=matches.filter(r=>r.tags.some(id=>pref.like.includes(id)));
    return preferred.length?preferred:matches;
  }
  const name=plate=>lookup[plate.dish]?.name||plate.parts.slice(0,3).map(p=>foods[p.code].name).join('、')+(plate.parts.length>3?'等':'');
  const groupNames=plate=>uniq(plate.parts.map(({code})=>{
    const group=foods[code].group;
    if(code==='soy')return '肉蛋豆';
    if(['almond','walnut','peanut','cola','coffee'].includes(code))return '';
    return {grain:'主食',meat:'肉蛋豆',veg:'蔬菜',fruit:'水果',drink:'奶类'}[group]||'';
  }).filter(Boolean));
  const marker=plate=>plate.parts.map(p=>p.code+':'+p.grams).sort().join('|');
  function meals(d,date){
    return Object.entries(C.entries(d,date)).filter(([,e])=>e.kind==='meal'&&e.status==='done')
      .map(([id,e])=>({id,e,date,plate:e.plate})).sort((a,b)=>a.e.time.localeCompare(b.e.time));
  }
  function dayTotals(d,date,except=''){
    const logs=meals(d,date).filter(r=>r.id!==except),recorded=logs.filter(r=>r.plate);
    const total=combine(recorded.map(r=>macros(r.plate)));
    const low=combine(recorded.map(r=>macros(r.plate,-1))),high=combine(recorded.map(r=>macros(r.plate,1)));
    return {date,logs,recorded,total,low,high,missing:logs.length-recorded.length};
  }
  function history(d,until,days){
    const from=C.shift(until,1-days);
    return recentDates(d,until).filter(s=>s>=from).map(day=>dayTotals(d,day)).filter(r=>r.logs.length);
  }
  function recent(d,date,t,limit=6){
    const pref=preferences(d,t),seen=new Set(),out=[];
    for(const day of recentDates(d,date)){
      for(const r of meals(d,day).reverse()){
        if(!r.plate||(day===date&&r.id===t.id)||!compatible(r.plate,pref))continue;
        if((r.e.slot||'main')!==(t.slot||'main'))continue;
        const tag=marker(r.plate);
        if(!seen.has(tag)){out.push(r);seen.add(tag);}
        if(out.length>=limit)return out;
      }
    }
    return out;
  }
  const adjust=(part,n)=>({...part,grams:bound(around(n),.1,3000)});
  function scale(plate,n){
    if(n===1)return C.clone(plate);
    return {...plate,parts:plate.parts.map(p=>adjust(p,p.grams*n))};
  }
  function season(plate,keys,n){
    if(n===1)return plate;
    return {...plate,parts:plate.parts.filter(p=>n>0||!keys.includes(p.code))
      .map(p=>keys.includes(p.code)?adjust(p,p.grams*n):p)};
  }
  const isSauce=code=>seasonings.includes(code);
  function setPart(plate,code,grams){
    if(!C.has(foods,code)||!Number.isFinite(grams)||grams<0||grams>3000)throw Error('请核对这份食物的重量');
    const parts=plate.parts,index=parts.findIndex(p=>p.code===code);
    if(index===-1&&grams>0&&parts.length>=32)throw Error('一餐最多记录 32 种食物');
    if(index>=0&&!grams)parts.splice(index,1);
    else if(index>=0)parts[index].grams=around(grams);
    else if(grams>0)parts.push({code,grams:around(grams)});
    if(plate.dish&&!parts.some(p=>lookup[plate.dish].spec.some(v=>v.code===p.code&&foods[p.code].group!=='extra')))plate.dish='';
    return plate;
  }
  // Only suggest modest changes to a generic serving. Past food is never automatically resized.
  function cook(recipe,goal,kind,prefs){
    let plate=plateOf(recipe);
    const baseline=macros(plate);
    if(goal){
      const want=share(goal,kind);
      const factor=bound(want.kcal/baseline.kcal,.85,1.15);
      const protein=bound(want.p/baseline.p,.9,1.25);
      plate.parts=plate.parts.map(part=>{
        const food=foods[part.code];
        const adjustable=['rice','brown','quinoa','noodle','wheat','pasta','soba','oats','potato','sweet','glass','millet'].includes(part.code);
        if(adjustable)return adjust(part,near(part.grams*factor,part.grams>=120?10:5));
        if(food.group==='meat'&&!['egg','patty','fried','mince'].includes(part.code))return adjust(part,near(part.grams*protein,10));
        return part;
      });
    }
    // Keep a usable half-fist scale without letting a changed fist calibration double a serving.
    plate.parts=plate.parts.map(p=>{
      if(!['rice','brown'].includes(p.code))return p;
      const raw=near(p.grams,prefs.rice/2);
      return Math.abs(raw-p.grams)<=p.grams*.16?adjust(p,raw):p;
    });
    return plate;
  }
  function suggest(d,date,t,filter='',seen=[],rng=Math.random){
    const kind=mealType(t),prefs=preferences(d,t),goal=target(d,date);
    const eligible=options(d,t,filter),last=seen[seen.length-1];
    if(!eligible.length)return null;
    let pool=eligible.filter(r=>!seen.includes(r.id));
    const fresh=!pool.length;
    if(fresh)pool=eligible.filter(r=>eligible.length===1||r.id!==last);
    const logged=dayTotals(d,date,t.id),recorded=logged.recorded;
    const same=new Set(recorded.map(r=>r.plate.dish));
    for(const [id,e] of Object.entries(C.entries(d,date)))if(id!==t.id&&e.status==='open'&&e.plate)same.add(e.plate.dish);
    const different=pool.filter(r=>!same.has(r.id));if(different.length)pool=different;
    const history=recent(d,date,t,10);
    const basket=pool.map(recipe=>{
      const plate=cook(recipe,goal,kind,prefs);
      const v=macros(plate);
      const adapted=goal?share(goal,kind):null;
      let weight=1;
      if(prefs.like.length&&recipe.tags.some(tag=>prefs.like.includes(tag)))weight*=1.6;
      if(prefs.heat==='mild'&&recipe.spicy)weight*=1.15;
      if(history.slice(0,2).some(r=>r.plate.dish===recipe.id))weight*=.28;
      if(history.slice(2).some(r=>r.plate.dish===recipe.id))weight*=1.15;
      if(adapted){
        const proteinGap=goal.p-logged.total.p;
        if(proteinGap>adapted.p&&v.p>=adapted.p*.9)weight*=1.4;
        if(logged.total.f>=goal.f*.7&&v.f<adapted.f)weight*=1.65;
        if(Math.abs(v.kcal-adapted.kcal)<adapted.kcal*.18)weight*=1.25;
      }
      return {recipe,plate,weight,eligible:eligible.length,fresh};
    });
    let draw=rng()*basket.reduce((sum,item)=>sum+item.weight,0);
    for(const item of basket){draw-=item.weight;if(draw<=0)return item;}
    return basket[basket.length-1];
  }
  // Optional, food-specific increments. Do not translate missing logs into a directive to eat.
  function smallChanges(plate,prefs,aim,dayGoal,logged){
    const suggestions=[];
    if(!aim||!dayGoal||!plate.parts.length||!compatible(plate,prefs))return suggestions;
    const sum=macros(plate);
    if(sum.kcal>=aim.kcal*1.1||logged.kcal+sum.kcal>=dayGoal.kcal)return suggestions;
    const grams=code=>plate.parts.find(v=>v.code===code)?.grams||0;
    const add=(code,qty,key)=>{
      if(!code||foods[code].avoid.some(id=>prefs.avoid.includes(id))||grams(code)+qty>3000||
        (!grams(code)&&plate.parts.length>=32))return;
      const piece={code,grams:qty},extra=foodValue(piece);
      if(extra[key]+sum[key]>aim[key]*1.2||extra[key]+sum[key]+logged[key]>dayGoal[key]||
        extra.kcal+sum.kcal+logged.kcal>dayGoal.kcal)return;
      suggestions.push({code,grams:around(grams(code)+qty),delta:piece,key,value:extra[key]});
    };
    if(sum.p<aim.p*.8){
      const present=plate.parts.find(part=>['chicken','beef','pork','thigh','shrimp','fish','salmon','tofu','egg','soft','tuna','edamame'].includes(part.code));
      const choices=present?[present.code]:['egg','edamame','tofu','chickpea'];
      const code=choices.find(k=>!foods[k].avoid.some(x=>prefs.avoid.includes(x)));
      if(code)add(code,code==='egg'?50:step(code,prefs),'p');
    }
    if(sum.c<aim.c*.78){
      const grain=plate.parts.find(part=>['rice','brown','quinoa','corn','sweet','potato','bread','noodle','wheat','soba'].includes(part.code));
      const code=grain?.code||'corn';
      add(code,code==='bread'?30:step(code,prefs),'c');
    }
    return suggestions;
  }
  function validatePlate(plate){
    if(!C.isObject(plate)||Object.keys(plate).some(k=>!['version','dish','parts'].includes(k))||plate.version!==1||
      typeof plate.dish!=='string'||(plate.dish!==''&&!C.has(lookup,plate.dish))||
      !Array.isArray(plate.parts)||!inRange(plate.parts.length,1,32))throw Error('餐食记录格式不正确');
    const used=new Set();
    for(const part of plate.parts){
      if(!C.isObject(part)||Object.keys(part).length!==2||typeof part.code!=='string'||!C.has(foods,part.code)||
        used.has(part.code)||!inRange(part.grams,.1,3000)||part.grams!==around(part.grams))throw Error('请核对食材和份量');
      used.add(part.code);
    }
  }
  function validateSettings(s){
    const selected=(values,group)=>Array.isArray(values)&&values.length===uniq(values).length&&
      values.every(v=>typeof v==='string'&&C.has(group,v));
    const bad=()=>{throw Error('请核对饮食偏好与营养目标');};
    if(!C.isObject(s)||Object.keys(s).some(k=>!['prefs','profile','stars','cart'].includes(k)))bad();
    if(s.profile!==undefined&&!validProfile(s.profile))bad();
    if(s.prefs!==undefined){
      const p=s.prefs;
      if(!C.isObject(p)||Object.keys(p).length!==4||!selected(p.like,cuisines)||!selected(p.avoid,exclusions)||
        !riceSizes.includes(p.rice)||typeof p.heat!=='string'||!C.has(heat,p.heat))bad();
    }
    if(s.cart!==undefined)market.validate(s.cart,validatePlate);
    if(s.stars!==undefined){
      if(!Array.isArray(s.stars)||s.stars.length>32)bad();
      s.stars.forEach(validatePlate);
      if(uniq(s.stars.map(marker)).length!==s.stars.length)bad();
    }
  }
  const api={goals,activity,heat,riceSizes,kinds,mealType,ratio,seasonings,isSauce,labels,macroKeys,cfg,ensure,favorites,
    defaults,mass,estimate,target,share,combine,foodValue,macros,spread,portion,step,serving,preferences,compatible,
    ingredients,plateOf,options,name,groupNames,marker,meals,dayTotals,history,recent,scale,season,setPart,cook,
    suggest,smallChanges,validatePlate,validateSettings};
  if(typeof module!=='undefined')module.exports=api;else root.DayNutrition=api;
})(globalThis);
