/* Off-line menu search and the shopping list. Keep shopping yields OUT of nutrition.
   These ratios are planning estimates, not measurements or brand-specific claims. */
(function(root){
  'use strict';
  const K=typeof module==='undefined'?root.DayKitchen:require('./foods.js');
  const guides=typeof module==='undefined'?root.DayRecipes:require('./cookbook.js');
  const {foods}=K;
  const sections={veg:'蔬果',meat:'肉蛋水产',bean:'豆制品',grain:'米面主食',dairy:'乳饮与坚果',extra:'调味与汤底'};
  const aliases=[['西红柿','番茄'],['土豆','马铃薯'],['西兰花','西蓝花'],['炒鸡蛋','炒蛋'],['鲜虾','虾'],['虾仁','虾'],
    ['手撕包菜','卷心菜'],['包菜','卷心菜'],['金枪鱼','吞拿鱼'],['牛柳','牛肉'],['鸡胸肉','鸡胸'],['米粉','米线'],
    ['螺丝粉','螺蛳粉'],['柳州螺蛳粉','螺蛳粉'],['脆皮螺蛳粉','锅烧螺蛳粉'],['锅烧肉螺蛳粉','锅烧螺蛳粉'],
    ['蕃茄','番茄'],['米饭','饭'],['小青菜','青菜'],['红薯','番薯'],['肉沫','肉末'],['优格','酸奶'],['奇异果','猕猴桃']];
  const norm=s=>aliases.reduce((s,[key,v])=>s.split(key).join(v),String(s||'').normalize('NFKC').toLowerCase());
  const split=s=>norm(s).split(/[\s,，、+&/·，。|]+/).filter(Boolean);
  const pantry=new Map();
  function index(dish){
    if(pantry.has(dish.id))return pantry.get(dish.id);
    const title=norm(dish.name);
    const terms=dish.spec.flatMap(v=>{
      const f=foods[v.code];
      return [norm(f.name).replace(/^熟(?=.{2})/,''),...split(f.alias)];
    });
    for(const tag of dish.tags)terms.push(norm(K.cuisines[tag]||({breakfast:'早餐',snack:'加餐'})[tag]));
    terms.push(norm(guides[dish.id]?.gear));
    const blob=[title,...terms].join(' ');
    const hints=[...new Set(terms.concat(['鸡肉','牛肉','猪肉','番茄','豆腐','虾','豆芽','三明治','汉堡','饭','面','米线','卷饼','沙拉','菠菜','瘦肉'])
      .filter(t=>t&&blob.includes(t)))].sort((a,b)=>b.length-a.length);
    const info={title,blob,hints};pantry.set(dish.id,info);return info;
  }
  function matches(record,term){
    if(record.title.includes(term))return 3;
    if(term.includes('炒蛋')&&record.hints.includes('鸡蛋'))term=term.replace('炒蛋','鸡蛋');
    if(record.blob.includes(term))return 2;
    // Accept common compact ingredient queries such as “番茄鸡蛋” as well as separate words.
    let rest=term;
    for(const hint of record.hints)rest=rest.split(hint).join(' ');
    return rest!==term&&!rest.replace(/[\s炒配拌炖和加]/g,'')?1:0;
  }
  function search(eligible,query='',maxMinutes=0,preferred=[]){
    const words=split(String(query).slice(0,48)),like=new Set(preferred);
    const found=[];
    for(const dish of eligible){
      if(maxMinutes&&!(guides[dish.id]?.minutes<=maxMinutes))continue;
      const grades=words.map(w=>matches(index(dish),w));
      if(grades.includes(0))continue;
      found.push({dish,rank:grades.reduce((sum,n)=>sum+n,0)*2+(like.has(dish.id)?1:0)});
    }
    return found.sort((a,b)=>b.rank-a.rank).map(row=>row.dish);
  }
  function ingredients(candidates,query){
    const words=split(query);
    return candidates.filter(f=>{
      const text=norm(f.name+' '+f.alias);
      return words.every(w=>text.includes(w));
    }).sort((a,b)=>Number(norm(b.name).includes(norm(query)))-Number(norm(a.name).includes(norm(query))));
  }
  function namedDishes(eligible,query){
    const words=split(query);
    return words.join('').length<2?[]:eligible.filter(r=>words.every(w=>index(r).title.includes(w)));
  }
  // [what to buy, typical raw/dry grams per logged gram, shopping note]
  const supply={
    rice:['大米',.4,'家里常吃的米即可，先查米缸。熟饭按约 2.5 倍生米估算。'],
    brown:['糙米',.4,'买小包装方便保鲜，浸泡和水量按包装说明。'],
    noodle:['干米线',.42,'看配料是否以大米为主。鲜湿米线按包装份量另估。'],
    wheat:['干鸡蛋面',.43,'选原味干面，留意鸡蛋和小麦配料。'],
    soba:['干荞麦面',.45,'看荞麦粉比例，常混有小麦粉。'],
    pasta:['干意面',.45,'短管和直条都可以。按包装说明调整干熟比例。'],
    quinoa:['干藜麦',.35,'看包装是否需要淘洗。煮后重量会随加水量变化。'],
    potato:['土豆',1.15,'挑表皮完整、结实的，避开发绿或发芽的。'],
    sweet:['红薯',1.2,'选大小接近、表皮完整的，便于一次烤熟。'],
    oats:['原味燕麦片',1,'冷拌选标明可直接食用的即食麦片，煮粥可选大片。'],
    corn:['玉米粒',1,'按去芯后净重，冷冻纯玉米粒分次取用很方便。'],
    bread:['全麦吐司',1,'比对配料表和每片克数，选能在保质期内吃完的包装。'],
    bun:['汉堡面包',1,'买切好的原味汉堡胚，按每个约 70 克估算。'],
    wrap:['小麦卷饼',1,'原味薄饼即可，核对每张重量和加热要求。'],
    millet:['小米',.35,'记录粥时按其中的熟小米估算，煮粥额外加的水不算粮食。'],
    glass:['干绿豆粉丝',1,'按干重取量，先看袋上浸泡和烹煮说明。'],
    fries:['冷冻薯条',1.1,'选有明确烤箱做法的产品，按包装加热。'],
    chicken:['去皮鸡胸肉',1.33,'选原切、未腌制的去皮肉，按份分装冷藏或冷冻。'],
    thigh:['去骨去皮鸡腿肉',1.33,'优先选去骨净肉。带骨购买时另留骨重。'],
    skin:['带皮去骨鸡腿',1.33,'按留皮净肉估算，不含骨重。'],
    fried:['裹粉鸡排',1.12,'选有明确烤制说明的产品，生制、熟制要看清。'],
    patty:['牛肉饼',1.3,'选配料清楚的牛肉饼，核对每块净重和脂肪含量。'],
    beef:['瘦牛肉',1.33,'炒牛肉选里脊或嫩肩，汤面用薄切原味牛肉片。'],
    pork:['猪里脊',1.3,'选瘦肉，炒菜可让店家切丝或切片。'],
    crispyPork:['熟锅烧肉',1,'选熟食柜的脆皮烧肉，酱汁另装。以带脂烤猪肋肉的可食部分估算，肥瘦差异会影响结果。'],
    friedBean:['炸腐竹',1,'选即食炸腐竹，按泡汤前的份量记。营养值借用炸豆腐，实际吸油量会有差别。'],
    sourShoot:['酸笋',1,'按沥干重购买，可选带汤料的螺蛳粉配料包。营养值用熟竹笋近似，未估算盐分。'],
    mince:['猪肉末',1.3,'看肥瘦比例，尽量按当餐份量购买或分装。'],
    salmon:['三文鱼净肉',1.2,'选去刺鱼排，核对冷链和包装，做熟食。'],
    fish:['白肉鱼净片',1.2,'选去骨鱼片，留意细刺。冷冻产品看去冰后的净重。'],
    shrimp:['去壳虾仁',1.22,'选原味去壳净虾仁。冷冻虾仁留意冰衣和解冻后净重。'],
    tuna:['水浸金枪鱼',1,'按鱼肉沥干后的重量核对罐头标签。'],
    egg:['鸡蛋',1,'挑蛋壳完整无裂纹的。按每颗可食部分约 50 克，整颗向上取整。'],
    tofu:['老豆腐',1,'煎炒选质地紧实的北豆腐。按沥去包装水后的净重算。'],
    soft:['嫩豆腐',1,'蒸蛋、煮汤选南豆腐。选包装完整、在保质期内的产品。'],
    edamame:['去壳毛豆仁',1,'买去壳鲜毛豆或冷冻毛豆仁，吃前煮透。'],
    chickpea:['熟鹰嘴豆',1,'选即食熟豆或罐装，按沥去液体后的重量。干豆需另算。'],
    greens:['小青菜',1.45,'上海青、小白菜或菜心均可。炒后缩水，选挺实的小棵。'],
    cabbage:['大白菜',1.2,'叶片紧实、无腐烂。按去根和老叶后的量留余量。'],
    spinach:['菠菜',1.6,'焯熟后缩水明显。选叶片舒展、根部新鲜的小把。'],
    mushroom:['鲜蘑菇',1.4,'选干爽、无黏液的鲜口蘑或香菇。'],
    shiitake:['鲜香菇',1.1,'选菌盖厚实、表面干爽的鲜菇。干香菇需另换算。'],
    broccoli:['西兰花',1.25,'选花球紧实、切口新鲜的。去掉老茎后再分小朵。'],
    cauliflower:['花菜',1.25,'选花球紧实无霉斑的。花菜梗削去老皮也可用。'],
    sprouts:['绿豆芽',1.2,'绿豆芽细长，适合炒肉丝、炒米粉。买当天用量，冷藏并彻底煮熟。'],
    soySprouts:['黄豆芽',1.2,'黄豆芽豆瓣较大，适合煮汤或焖菜。挑新鲜的，豆瓣也要熟透。'],
    pumpkin:['南瓜净肉',1.12,'按去皮去瓤的净肉估算，小份切块方便。'],
    peas:['去壳青豌豆',1,'鲜豌豆或冷冻青豆都可以，选不带酱汁的。'],
    winter:['冬瓜',1.3,'挑切面饱满、瓜肉紧实的，带皮瓤买时多留一点。'],
    luffa:['丝瓜',1.2,'选嫩而有弹性的，削皮后再切。遇明显苦味请丢弃。'],
    lotus:['莲藕',1.12,'炒菜买脆藕，挑藕节完整、无异味的。'],
    asparagus:['芦笋',1.2,'挑笋尖紧实、粗细相近的，留去老根的份量。'],
    tomato:['番茄',1.05,'炖煮选自然成熟、多汁的，凉拌可选稍硬的。'],
    pepper:['青椒',1.12,'不想吃辣可选甜椒。按去蒂去籽后的量估算。'],
    lettuce:['生菜',1.18,'选叶片挺实的小棵，生吃前逐叶用流动清水洗净。'],
    avo:['牛油果',1.45,'当天吃选轻按微软的，留出去皮去核的重量。'],
    banana:['香蕉',1.5,'带皮重量比果肉高，选成熟度略有差别的方便分天吃。'],
    mango:['芒果',1.5,'按去核去皮果肉记录。'],
    pineapple:['菠萝',1.65,'整果需去皮去芯。买净果肉按原可食克数。'],
    orange:['橙子',1.4,'留出去皮的重量，果肉按实际食用量记。'],
    greek:['原味高蛋白酸奶',1,'对比每 100 克蛋白质和糖的标注，选原味冷藏小杯。'],
    yogurt:['原味全脂酸奶',1,'留意每杯净重、糖和冷藏要求。'],
    soy:['无糖豆浆',1,'优先选标明可直接饮用的成品，不用生豆浆代替。'],
    lemon:['柠檬汁',1,'可选纯柠檬汁，也可以用鲜柠檬现挤。'],
    oil:['烹调油',1,'先查家中存量，用量按一平茶匙约 5 克估计。'],
    broth:['清鸡汤',1,'可用家中现成清汤，购买时查看含盐量和复合配料。'],
    coffee:['黑咖啡',1,'按冲好后的饮料量计算，非咖啡粉重量。']
  };
  const basketKey=code=>({mungRaw:'sprouts',soyRaw:'soySprouts'})[code]||code;
  function info(code){
    const id=basketKey(code),food=foods[id];
    let group=food.group;
    if(['tofu','soft','edamame','chickpea','soy','friedBean'].includes(id))group='bean';
    if(group==='drink'||['walnut','peanut','almond'].includes(id))group='dairy';
    if(group==='fruit')group='veg';
    const fallback={
      veg:'选新鲜、没有腐坏的。买菜量预留了少量去皮、择洗损耗。',
      dairy:'按包装标注的净含量挑选，注意配料、保存温度和保质期。',
      extra:'先查厨房现有调味料。按配方用量备齐即可，留意复合调料的配料表。'
    };
    const [name,ratio,note]=supply[id]||[food.name,group==='veg'?1.1:1,fallback[group]];
    return {id,name,ratio:code===id?ratio:1,group,note};
  }
  function quantity(id,grams){
    if(id==='egg')return Math.ceil(grams/50)+' 个';
    const n=grams<1?Math.ceil(grams*10)/10:grams<50||foods[id].group==='extra'?Math.ceil(grams):Math.ceil(grams/5)*5;
    return (n>=1000?Number((n/1000).toFixed(3))+' kg':n+' g');
  }
  function combine(plates){
    const map=new Map();
    for(const {plate,n} of plates)for(const {code,grams} of plate.parts){
      const item=info(code);
      if(!map.has(item.id))map.set(item.id,{...item,total:0,lines:0});
      const row=map.get(item.id);
      row.total+=Math.round(grams*n*item.ratio*1000);
      row.lines++;
    }
    return [...map.values()].map(({total,...row})=>({...row,grams:total/1000,buy:quantity(row.id,total/1000)}));
  }
  const cart=d=>d.settings.nutrition?.cart||{plates:[],done:[]};
  const key=plate=>plate.dish+'|'+plate.parts.map(p=>p.code+':'+p.grams).sort().join('|');
  function validate(cart,validatePlate){
    const bad=()=>{throw new Error('请检查采购清单的搭配、份数和勾选项');};
    if(!cart||typeof cart!=='object'||Array.isArray(cart)||Object.keys(cart).length!==2||
      !Array.isArray(cart.plates)||!Array.isArray(cart.done)||cart.plates.length>40||cart.done.length>Object.keys(foods).length)bad();
    const seen=new Set();
    for(const row of cart.plates){
      if(!row||typeof row!=='object'||Array.isArray(row)||Object.keys(row).length!==2||
        !Number.isInteger(row.n)||row.n<1||row.n>20)bad();
      validatePlate(row.plate);
      const k=key(row.plate);if(seen.has(k))bad();seen.add(k);
    }
    const present=new Set(combine(cart.plates).map(v=>v.id));
    if(new Set(cart.done).size!==cart.done.length||cart.done.some(id=>typeof id!=='string'||!present.has(id)))bad();
  }
  function change(d,edit){
    const old=cart(d),plates=JSON.parse(JSON.stringify(old.plates));
    edit(plates);
    const before=new Map(combine(old.plates).map(v=>[v.id,v.grams]));
    const done=combine(plates).filter(v=>old.done.includes(v.id)&&v.grams<=before.get(v.id)).map(v=>v.id);
    const data=d.settings.nutrition||(d.settings.nutrition={});
    if(!plates.length)delete data.cart;
    else data.cart={plates,done};
  }
  function add(d,plate,n=1){
    if(!plate?.parts?.length||!Number.isInteger(n)||n<1||n>20)throw Error('请选择有效的食材和份数');
    change(d,plates=>{
      const match=plates.find(v=>key(v.plate)===key(plate));
      if(match){
        if(match.n+n>20)throw Error('同一搭配最多 20 份，请先核对已选的数量');
        match.n+=n;
      }else{
        if(plates.length>=40)throw Error('清单已满 40 套，请先移除不需要的搭配');
        plates.push({plate:JSON.parse(JSON.stringify(plate)),n});
      }
    });
  }
  function resize(d,index,n){
    change(d,plates=>{
      if(!Number.isInteger(index)||!plates[index]||!Number.isInteger(n)||n<0||n>20)throw Error('每种搭配可选 1–20 份');
      if(n===0)plates.splice(index,1);else plates[index].n=n;
    });
  }
  function check(d,id){
    const data=cart(d);
    if(!combine(data.plates).some(v=>v.id===id))throw Error('清单已变化，请重新打开');
    if(data.done.includes(id))data.done=data.done.filter(v=>v!==id);else data.done.push(id);
  }
  function listText(d){
    const {plates,done}=cart(d),remaining=combine(plates).filter(v=>!done.includes(v.id));
    const lines=[];
    for(const [group,label] of Object.entries(sections)){
      const rows=remaining.filter(v=>v.group===group);
      if(rows.length)lines.push('【'+label+'】',...rows.map(v=>'□ '+v.name+'　约 '+v.buy));
    }
    return lines.join('\n');
  }
  const api={guides,sections,search,ingredients,namedDishes,info,combine,cart,key,validate,change,add,resize,check,listText};
  if(typeof module!=='undefined')module.exports=api;else root.DayMarket=api;
})(globalThis);
