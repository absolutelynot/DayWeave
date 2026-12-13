'use strict';
// Only a public search phrase or the short phrases selected in this sheet can be copied.
const foodSearchTerms={
  pepperPork:'青椒肉丝饭',celeryBeef:'芹菜牛肉盖饭',farmPork:'小炒肉套餐',kungChicken:'宫保鸡丁饭',
  mapo:'麻婆豆腐饭',pickleFish:'酸菜鱼饭',tomatoEgg:'番茄炒蛋饭',pepperChicken:'彩椒鸡丁饭',
  tofuBowl:'家常豆腐饭',tofuEgg:'番茄鸡蛋豆腐饭',shrimpEgg:'虾仁滑蛋饭',fishRice:'清蒸鱼套餐',
  chickenRice:'照烧鸡腿饭',braised:'香菇焖鸡饭',beefRice:'洋葱牛肉饭',salmonRice:'三文鱼杂粮饭',
  noodles:'番茄牛肉米线',chickenNoodle:'菌菇鸡丝米线',spicyNoodle:'肉丝米粉',eggNoodle:'番茄鸡蛋面',
  luosifen:'锅烧螺蛳粉',
  sobaTofu:'荞麦面轻食',shrimpPasta:'番茄虾仁意面',caesarBowl:'凯撒鸡胸沙拉',shrimpSalad:'鲜虾藜麦碗',
  veganSalad:'豆腐南瓜轻食',eggSalad:'金枪鱼沙拉',cheeseburger:'芝士牛肉堡',chickenBurger:'烤鸡腿堡',
  crispy:'香酥鸡排堡',tunaToast:'金枪鱼三明治',
  sproutPork:'豆芽炒肉丝饭',sproutEgg:'醋溜豆芽炒蛋饭',soySproutBeef:'黄豆芽牛肉饭',sproutGlass:'黄豆芽肉末粉丝煲',
  melonSoup:'冬瓜虾仁豆腐汤',radishSoup:'萝卜牛肉汤',luffaEgg:'丝瓜炒蛋饭',zucchiniEgg:'西葫芦炒蛋饭',
  auberginePork:'肉末蒸茄子饭',tomatoBeef:'番茄土豆牛肉饭',garlicBeef:'黑椒芦笋牛柳饭',cauliPork:'干锅花菜肉片饭',
  cabbageChicken:'包菜鸡片饭',lotusChicken:'莲藕炒鸡丁饭',spinachChicken:'菠菜鸡丝拌饭',riceShrimp:'虾仁蛋炒饭',
  pineChicken:'菠萝鸡肉炒饭',gingerFish:'姜葱蒸鱼饭',minceTofu:'肉末豆腐蒸蛋饭',pumpkinTofu:'南瓜豆腐煲',
  peanutChicken:'花生酱鸡丝荞麦面',beefNoodle:'青菜牛肉面',vegPorkNoodle:'茄子肉酱面',beefSprout:'豆芽牛肉炒米粉',
  tofuSoup:'菌菇豆腐粉丝汤',shrimpNoodle:'鲜虾丝瓜面',fishNoodle:'番茄鱼片米线',beefPasta:'番茄牛肉意面',
  shrimpFried:'西兰花炒虾仁饭',chickpeaSalad:'鹰嘴豆鸡胸沙拉',quinoaBeef:'黑椒牛肉藜麦碗',potatoChicken:'鸡肉土豆沙拉',
  salmonSoba:'三文鱼荞麦面',avocadoEgg:'牛油果鸡蛋卷饼',chickenWrap:'鸡肉蔬菜卷',beefWrap:'黑椒牛肉卷',
  salmonToast:'三文鱼三明治',eggBurger:'双蛋芝士堡',spicyShrimp:'香辣虾仁藕片饭',tomatoPork:'番茄肉片白菜饭'
};
const foodRequests=['少油','少盐','少糖','酱汁另放','饭菜分装','汤面分装','不要香菜','不要葱','不用餐具'];
const foodSpice=['不备注','不辣','微辣','中辣'];
function foodOrderNote(recipe,text){
  const tools=recipe.slot==='main'?`<div class="f-order-tools">
    ${button('复制搜菜词','foodCopySearch',recipe.id,'','', '复制搜菜词 '+foodSearchTerms[recipe.id])}
    ${button('选点单备注'+arrow(14),'foodOrder',recipe.id)}</div>`:'';
  return `<div class="f-order">${esc(text)}${tools}</div>`;
}
function orderText(spice,choices){
  const parts=foodRequests.filter(item=>choices.includes(item));
  if(foodSpice.slice(1).includes(spice))parts.unshift(spice);
  return parts.length?'麻烦'+parts.join('、')+'，谢谢！':'';
}
function orderCopy(text){
  if(!text)return toast('请先选择一句备注');
  const result=native?.copyOrder?.(text);
  if(result===1)toast('已复制 · '+text);
  else if(result!==2)toast('无法自动复制，可以长按文字手动复制');
}
function foodOrder(id){
  const r=K.lookup[id],parent=currentSheet(),s=parent.foodLog||parent.guideFood;
  const prefs=N.preferences(db,s.t);
  const p=s.base?foodDraft(s):s.offer.plate;
  const has=code=>p.parts.some(i=>i.code===code);
  const defaults=[];
  if(has('oil')&&(s.oil===.5||r.note.includes('少油')))defaults.push('少油');
  if(r.note.includes('少糖'))defaults.push('少糖');
  if(p.parts.some(i=>N.isSauce(i.code))&&(s.sauce===.5||/另放|酱汁分开|豉油分开/.test(r.note)))defaults.push('酱汁另放');
  if(has('rice')||has('brown'))defaults.push('饭菜分装');
  if(has('broth'))defaults.push('汤面分装');
  const spice=prefs.heat==='none'?'不辣':(r.spicy&&prefs.heat==='mild'?'微辣':'不备注');
  const form=openSheet('点单备注',`<div class="flex f-copy-key"><div><small>外卖搜这个</small><b>${esc(foodSearchTerms[id])}</b></div>
      ${button('复制搜菜词','foodCopySearch',id,'mini-btn')}</div>
    <div class="control"><span>辣度</span>${chips('spice',foodSpice.map(v=>[v,v]),spice)}</div>
    <div class="control"><span>告诉商家 · 可多选</span>${chips('request',foodRequests.map(v=>[v,v]),defaults,true)}</div>
    <div class="f-order-text"></div>
    <p class="caption">只复制上面这句话，需自行粘贴到外卖平台。请向店家核实用料，收到餐后按实际份量记录。这里的备注不会自动修改饮食记录。</p>
    ${submit('复制备注',button('返回','back','','secondary'))}`,()=>orderCopy(read()),'f-order-sheet');
  const read=()=>orderText(textValue(form,'spice'),many(form,'request'));
  const draw=()=>{
    const value=read();
    $('.f-order-text',form).textContent=value||'选一句或多句，预览要发给商家的话';
    $('button[type="submit"]',form).disabled=!value;
  };
  form.onchange=draw;draw();
}
Object.assign(actions,{foodOrder,foodCopySearch(id){if(C.has(foodSearchTerms,id))orderCopy(foodSearchTerms[id]);}});
