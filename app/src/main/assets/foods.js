/* Version 1 of the local portion table. Keep nutrition values stable for historic plates.
   Per 100 g edible weight, in grams of carbohydrate / protein / fat. See docs/food.md.
   FDC IDs refer to USDA FoodData Central SR Legacy. Rice is a cooked rice reference from China. */
(function(root){
  'use strict';
  const rows=[
    ["rice","白米饭","grain",100,"拳",25.9,2.6,0.3,0,"米饭 白饭 大米 熟饭",""],
    ["brown","糙米饭","grain",100,"拳",23.51,2.32,0.83,168875,"杂粮饭 粗粮",""],
    ["noodle","熟米线","grain",200,"碗",24.01,1.79,0.2,168914,"米粉 河粉 粉面",""],
    ["wheat","熟鸡蛋面","grain",200,"碗",25.16,4.54,2.07,168926,"面条 汤面 小麦","wheat egg"],
    ["soba","熟荞麦面","grain",200,"碗",21.44,5.06,0.1,168907,"荞麦面 凉面","wheat"],
    ["pasta","熟意面","grain",180,"碗",30.86,5.8,0.93,168928,"意大利面","wheat"],
    ["bread","全麦吐司","grain",30,"片",42.71,12.45,3.5,172688,"面包 三明治","wheat"],
    ["bun","汉堡面包","grain",70,"个",50.12,9.77,3.91,172796,"汉堡胚","wheat"],
    ["potato","水煮土豆","grain",150,"个",20.13,1.87,0.1,170438,"马铃薯",""],
    ["sweet","烤红薯","grain",150,"根",20.71,2.01,0.15,168483,"番薯",""],
    ["oats","原味燕麦片","grain",40,"份",67.7,13.15,6.52,173904,"干麦片 早餐","wheat"],
    ["corn","熟玉米粒","grain",100,"份",20.98,3.41,1.5,169999,"玉米棒",""],
    ["quinoa","熟藜麦","grain",100,"拳",21.3,4.4,1.92,168917,"轻食 谷物",""],
    ["fries","薯条","grain",80,"份",41.44,3.43,14.73,170698,"炸土豆 快餐",""],
    ["chicken","熟鸡胸肉","meat",80,"掌",0,31.02,3.57,171477,"鸡丝 鸡柳 鸡丁","bird"],
    ["thigh","去皮鸡腿肉","meat",80,"掌",0,24.76,8.15,172388,"鸡块 鸡丁","bird"],
    ["skin","带皮鸡腿肉","meat",80,"掌",0,23.26,14.71,173625,"烤鸡 鸡腿","bird"],
    ["fried","裹粉炸鸡肉","meat",80,"掌",1.64,31.84,8.87,171476,"炸鸡 炸鸡排","bird wheat"],
    ["patty","熟牛肉饼","meat",90,"块",0,25.21,10.68,171793,"汉堡 牛排","beef"],
    ["beef","熟瘦牛肉","meat",80,"掌",0.73,28.26,7.23,172170,"牛柳 牛肉片 牛排","beef"],
    ["pork","熟瘦猪肉","meat",80,"掌",0,26.17,3.51,168250,"肉丝 里脊","pork"],
    ["salmon","三文鱼","meat",80,"掌",0,25.44,8.13,171998,"鲑鱼","fish"],
    ["fish","白肉鱼片","meat",80,"掌",0,26.15,2.65,175177,"罗非鱼 鱼排 鱼肉","fish"],
    ["shrimp","熟虾仁","meat",80,"掌",1.52,22.78,1.7,171971,"虾 海鲜","shrimp"],
    ["tuna","水浸金枪鱼","meat",80,"份",0,19.44,0.96,173709,"吞拿鱼","fish"],
    ["egg","鸡蛋","meat",50,"个",1.12,12.58,10.61,173424,"煮蛋 炒蛋 荷包蛋","egg"],
    ["tofu","老豆腐","meat",100,"块",2.78,17.27,8.72,172475,"北豆腐 高蛋白豆腐","soy"],
    ["soft","嫩豆腐","meat",150,"块",1.18,7.17,3.69,172449,"南豆腐","soy"],
    ["edamame","熟毛豆仁","meat",75,"份",8.91,11.91,5.2,168411,"黄豆 毛豆","soy"],
    ["chickpea","熟鹰嘴豆","meat",75,"份",27.42,8.86,2.59,173757,"豆类",""],
    ["greens","熟小青菜","veg",100,"份",1.78,1.56,0.16,168517,"小白菜 时蔬 菜心 上海青 油菜",""],
    ["cabbage","熟大白菜","veg",100,"份",2.41,1.5,0.17,169980,"白菜",""],
    ["pepper","青椒","veg",100,"份",4.64,0.86,0.17,170427,"辣椒 甜椒",""],
    ["celery","芹菜","veg",100,"份",2.97,0.69,0.17,169988,"西芹",""],
    ["broccoli","熟西兰花","veg",100,"份",7.18,2.38,0.41,169967,"花椰菜",""],
    ["mushroom","熟蘑菇","veg",100,"份",5.29,2.17,0.47,168537,"口蘑 菌菇",""],
    ["lettuce","生菜","veg",75,"份",3.29,1.23,0.3,169247,"沙拉 蔬菜",""],
    ["tomato","番茄","veg",100,"个",3.89,0.88,0.2,170457,"西红柿",""],
    ["cucumber","黄瓜","veg",100,"份",3.63,0.65,0.11,168409,"青瓜",""],
    ["carrot","胡萝卜","veg",75,"份",9.58,0.93,0.24,170393,"红萝卜",""],
    ["onion","洋葱","veg",50,"份",9.34,1.1,0.1,170000,"配菜",""],
    ["pumpkin","熟南瓜","veg",120,"份",4.9,0.72,0.07,168449,"南瓜泥",""],
    ["apple","苹果","fruit",150,"个",13.81,0.26,0.17,171688,"水果",""],
    ["banana","香蕉","fruit",100,"根",22.84,1.09,0.33,173944,"水果",""],
    ["berry","蓝莓","fruit",80,"份",14.49,0.74,0.33,171711,"水果",""],
    ["orange","橙子","fruit",130,"个",11.75,0.94,0.12,169097,"柑橘 水果",""],
    ["grapes","葡萄","fruit",100,"份",18.1,0.72,0.16,174683,"提子",""],
    ["mango","芒果","fruit",100,"份",14.98,0.82,0.38,169910,"水果",""],
    ["avo","牛油果","fruit",120,"个",8.53,2,14.66,171705,"鳄梨",""],
    ["almond","杏仁","fruit",15,"小把",21.55,21.15,49.93,170567,"坚果 巴旦木","nuts"],
    ["walnut","核桃仁","fruit",15,"小把",13.71,15.23,65.21,170187,"坚果","nuts"],
    ["peanut","烤花生","fruit",15,"小把",21.26,24.35,49.66,173806,"坚果 花生米","nuts"],
    ["greek","原味高蛋白酸奶","drink",150,"杯",3.94,9.95,1.92,170903,"低脂 希腊酸奶 奶","milk"],
    ["yogurt","原味全脂酸奶","drink",150,"杯",4.66,3.47,3.25,171284,"酸奶 奶","milk"],
    ["milk","低脂牛奶","drink",250,"杯",4.8,3.3,1.98,171267,"鲜奶 牛乳","milk"],
    ["soy","无糖豆浆","drink",250,"杯",3.85,2.62,0.85,173768,"豆乳 豆奶","soy"],
    ["cheese","芝士片","drink",20,"片",2.13,24.25,33.82,170899,"奶酪 切达","milk"],
    ["cola","含糖可乐","drink",330,"罐",10.58,0,0,174851,"汽水 饮料",""],
    ["oil","烹调油","extra",5,"茶匙",0,0,100,171413,"食用油 辣油 炒菜油",""],
    ["mayo","蛋黄酱","extra",15,"汤匙",0.57,0.96,74.85,171009,"沙拉酱 美乃滋","egg"],
    ["caesar","凯撒酱","extra",15,"汤匙",3.3,2.17,57.85,169055,"沙拉酱","egg fish milk"],
    ["italian","油醋汁","extra",15,"汤匙",12.12,0.41,21.12,171019,"意式沙拉酱",""],
    ["teriyaki","照烧汁","extra",15,"汤匙",15.56,5.93,0.02,171167,"甜咸酱汁","soy wheat"],
    ["ketchup","番茄酱","extra",15,"汤匙",27.4,1.04,0.1,168556,"番茄沙司",""],
    ["sauce","酱油","extra",10,"份",5.59,9.05,0.3,172473,"生抽","soy wheat"],
    ["sugar","白糖","extra",5,"茶匙",99.98,0,0,169655,"糖浆 调糖 添加糖",""],
    ["starch","干淀粉","extra",5,"份",91.27,0.26,0.05,169698,"勾芡 生粉",""],
    ["broth","清鸡汤","extra",150,"碗",0.38,1.36,0,172888,"米线汤底 面汤","bird"]
  ];
  const foods=Object.fromEntries(rows.map(([id,name,group,unit,measure,c,p,f,source,alias,no])=>
    [id,{id,name,group,unit,measure,c,p,f,source,alias,avoid:no?no.split(' '):[]}]));
  const groups={grain:'主食',meat:'肉蛋豆',veg:'蔬菜',fruit:'水果坚果',drink:'奶与饮料',extra:'油和酱料'};
  const cuisines={chuan:'川湘菜',home:'家常小炒',rice:'盖饭',noodle:'粉面米线',salad:'轻食沙拉',burger:'汉堡三明治',fish:'鱼虾',beans:'豆制品'};
  const exclusions={pork:'猪肉',beef:'牛肉',bird:'禽肉',fish:'鱼类',shrimp:'虾',egg:'蛋类',milk:'乳制品',soy:'大豆',nuts:'花生坚果',wheat:'小麦'};
  // A composition is a generic example, not a restaurant's label. Oil and sauces are counted once.
  const recipes=[];
  function dish(id,name,cuisine,parts,note,spicy=false){
    const spec=parts.split(' ').map(pair=>{
      const [code,grams]=pair.split(':');
      return {code,grams:Number(grams)};
    });
    const slot=['breakfast','snack'].includes(cuisine)?cuisine:'main';
    const tags=cuisine.split(' '),has=code=>spec.some(p=>p.code===code);
    if(has('tofu')||has('soft')||has('edamame'))tags.push('beans');
    if(has('fish')||has('salmon')||has('shrimp')||has('tuna'))tags.push('fish');
    recipes.push({id,name,spec,slot,note,spicy,tags:[...new Set(tags)]});
  }
  dish('pepperPork','青椒肉丝饭配小青菜','chuan home rice','rice:200 pork:80 pepper:100 greens:100 starch:5 oil:15 sauce:10','肉丝选瘦肉，青椒微辣，米饭分装，另配一份青菜。',true);
  dish('celeryBeef','芹菜牛肉盖饭','chuan rice','rice:200 beef:80 celery:120 pepper:40 greens:100 starch:5 oil:15 sauce:10','牛肉和芹菜现炒，少放辣油，附青菜，饭菜分盒。',true);
  dish('farmPork','小炒肉配蒜蓉菜心','chuan home','rice:200 pork:80 pepper:100 greens:150 oil:15 sauce:10','小炒肉用瘦肉，菜心少油，米饭另装。这份估算只适用于瘦肉。',true);
  dish('kungChicken','宫保鸡丁配西兰花饭','chuan rice','rice:180 thigh:90 peanut:15 cucumber:60 carrot:40 broccoli:100 sugar:6 starch:5 oil:12 sauce:10','鸡丁少糖少油，另加西兰花。含花生，芡汁别全拌饭。',true);
  dish('mapo','麻婆豆腐配青菜饭','chuan home','rice:200 soft:180 beef:45 greens:150 oil:12 starch:5 sauce:10','豆腐配少量牛肉末，少放红油，配一份青菜和白饭。',true);
  dish('pickleFish','酸菜鱼片饭配时蔬','chuan rice','rice:200 fish:120 cabbage:100 greens:100 oil:15 starch:5 sauce:10','鱼片和汤分装，少红油，配青菜、白饭。按吃鱼和配菜估，不含整碗汤。',true);
  dish('tomatoEgg','番茄炒蛋配清炒时蔬','home','rice:200 egg:100 tomato:180 greens:120 oil:12 sugar:4','番茄炒蛋用两颗蛋，糖少放，加一份时蔬和米饭。');
  dish('pepperChicken','彩椒鸡丁配糙米饭','home rice','brown:200 chicken:80 pepper:100 mushroom:60 broccoli:80 oil:12 sauce:10 starch:5','彩椒和蘑菇炒鸡丁，配西兰花。没有糙米可换白饭。');
  dish('tofuBowl','家常豆腐蘑菇饭','home rice','rice:200 tofu:100 mushroom:100 greens:100 carrot:50 oil:10 sauce:10 starch:5','豆腐选不油炸的，蘑菇青菜一起炒，少芡汁。');
  dish('tofuEgg','番茄鸡蛋烩豆腐饭','home','rice:180 soft:150 tomato:150 egg:50 greens:100 oil:10','一份番茄鸡蛋烩豆腐，加一碟绿叶菜和米饭。');
  dish('shrimpEgg','虾仁滑蛋配白饭','home rice','rice:200 shrimp:80 egg:100 greens:150 oil:10 starch:5','滑蛋配虾仁，附白灼青菜，米饭单独装。');
  dish('fishRice','清蒸鱼片配青菜饭','rice home','rice:200 fish:120 greens:150 mushroom:80 oil:10 sauce:10','清蒸鱼去骨，配时蔬和菇类，豉油分开装。');
  dish('chickenRice','照烧鸡腿饭配西兰花','rice','rice:200 thigh:100 broccoli:100 carrot:50 greens:75 teriyaki:30 oil:5','鸡腿去皮，照烧汁另放，加一份西兰花。');
  dish('braised','香菇焖鸡盖饭','rice home','rice:200 thigh:100 mushroom:100 greens:100 oil:10 sauce:10 starch:5','鸡腿去皮，香菇焖鸡，另加青菜，卤汁少浇。');
  dish('beefRice','洋葱牛肉温蛋饭','rice','rice:200 beef:80 onion:60 egg:50 broccoli:100 teriyaki:20 oil:8','牛肉配洋葱和一颗熟蛋，加青菜，酱汁分装。');
  dish('salmonRice','煎三文鱼杂粮碗','rice salad','brown:180 salmon:90 edamame:50 cucumber:80 lettuce:75 oil:5 sauce:10','三文鱼煎熟，配杂粮饭、毛豆、黄瓜和生菜，酱汁另放。');
  dish('noodles','番茄牛肉米线','noodle','noodle:250 beef:80 tomato:120 greens:100 broth:150 oil:5','番茄汤底，牛肉片配一份青菜。汤分装，按喝小半碗估。');
  dish('chickenNoodle','菌菇鸡丝米线','noodle','noodle:250 chicken:80 mushroom:75 greens:120 broth:150 oil:5','清汤米线加鸡丝、菌菇和青菜，辣油另放。');
  dish('spicyNoodle','微辣肉丝米粉','noodle chuan','noodle:250 pork:80 pepper:60 egg:50 greens:100 broth:150 oil:10','肉丝米粉加一颗蛋和青菜，辣油分开，按喝小半碗汤估。',true);
  dish('eggNoodle','番茄鸡蛋汤面','noodle home','wheat:220 egg:100 tomato:150 greens:100 oil:8','番茄汤面配两颗蛋，另加一份绿叶菜，少油。');
  dish('sobaTofu','荞麦面配豆腐毛豆','noodle salad','soba:220 tofu:80 edamame:50 cucumber:100 carrot:50 italian:25','荞麦面拌豆腐和毛豆，黄瓜胡萝卜切丝，油醋汁另放。');
  dish('shrimpPasta','番茄虾仁意面','noodle','pasta:180 shrimp:100 tomato:150 mushroom:80 broccoli:100 oil:10','选番茄底，搭配虾仁、蘑菇、西兰花，不用奶油汁。');
  dish('caesarBowl','凯撒鸡胸全麦沙拉','salad','chicken:80 lettuce:100 tomato:80 corn:100 bread:60 cheese:15 caesar:30','鸡胸、生菜、番茄、玉米配两片全麦面包，芝士和凯撒酱另放。');
  dish('shrimpSalad','鲜虾牛油果藜麦碗','salad','quinoa:160 shrimp:90 avo:60 lettuce:75 cucumber:80 corn:60 italian:25','熟虾配藜麦、玉米、半个牛油果和蔬菜，油醋汁另放。');
  dish('veganSalad','鹰嘴豆豆腐南瓜碗','salad','brown:120 chickpea:75 tofu:80 pumpkin:100 lettuce:75 cucumber:60 italian:20','糙米配鹰嘴豆、豆腐和烤南瓜，选蔬菜油醋汁。');
  dish('eggSalad','鸡蛋土豆金枪鱼沙拉','salad','potato:180 tuna:80 egg:50 lettuce:75 tomato:100 corn:60 mayo:20','水浸金枪鱼配熟蛋和土豆，生菜番茄打底，蛋黄酱另装。');
  dish('cheeseburger','单层芝士牛肉堡配蔬菜','burger','bun:75 patty:90 cheese:20 lettuce:75 tomato:60 onion:20 mayo:15 ketchup:10','单层牛肉堡一只，芝士一片，另配无酱小沙拉。薯条和饮料按实另加。');
  dish('chickenBurger','烤鸡腿堡配玉米杯','burger','bun:70 thigh:90 lettuce:40 tomato:40 mayo:15 corn:80','烤鸡腿堡选去皮鸡腿，配小杯玉米粒，蛋黄酱另放。');
  dish('crispy','香酥鸡排堡配小薯','burger','bun:70 fried:100 lettuce:35 mayo:15 fries:80','一只鸡排堡配小份薯条，含炸制油和蛋黄酱。饮料另选。');
  dish('tunaToast','金枪鱼鸡蛋全麦三明治','burger','bread:90 tuna:70 egg:50 lettuce:50 tomato:60 mayo:15 apple:100','全麦面包夹金枪鱼、鸡蛋和蔬菜，另配苹果，酱汁分开。');
  dish('morningOats','牛奶燕麦配双蛋','breakfast','oats:40 milk:250 egg:100','原味燕麦配低脂牛奶，再加两颗水煮蛋。');
  dish('morningBread','鸡蛋蔬菜三明治','breakfast','bread:60 egg:50 lettuce:30 tomato:50 cheese:20 milk:200','两片全麦面包夹鸡蛋、芝士和番茄，配牛奶。');
  dish('morningSoy','红薯豆浆配鸡蛋','breakfast','sweet:150 soy:250 egg:50','一根中等烤红薯、一杯无糖豆浆和一颗鸡蛋。');
  dish('morningFruit','酸奶蓝莓燕麦碗','breakfast','greek:180 oats:40 berry:80 walnut:15','原味高蛋白酸奶加燕麦、蓝莓和核桃仁。');
  dish('morningVeg','玉米毛豆配豆浆','breakfast','corn:150 edamame:75 soy:250 apple:100','玉米、熟毛豆和苹果，配无糖豆浆。');
  dish('morningSimple','麦片配两颗蛋','breakfast','oats:45 egg:100','一份原味麦片，两颗鸡蛋。含糖或强化麦片可按包装调整。');
  dish('morningDairy','全麦吐司配香蕉牛奶','breakfast','bread:60 banana:100 milk:250','两片全麦吐司配一根香蕉和一杯牛奶。');
  dish('appleYogurt','苹果配高蛋白酸奶','snack','apple:150 greek:120','一个苹果配一小杯原味高蛋白酸奶。');
  dish('fruitNuts','橙子配杏仁','snack','orange:130 almond:15','一个橙子和一小把原味杏仁。');
  dish('soyFruit','无糖豆浆配香蕉','snack','soy:250 banana:100','小杯无糖豆浆，配一根香蕉。');
  dish('plainYogurt','蓝莓原味酸奶','snack','yogurt:150 berry:80','一杯无糖原味全脂酸奶加一小份蓝莓。');
  dish('fruitMix','苹果和葡萄','snack','apple:100 grapes:80','半个大苹果和一小份葡萄。');
  dish('eggCorn','玉米配鸡蛋','snack','corn:80 egg:50','小份玉米粒配一颗水煮蛋。');
  const lookup=Object.fromEntries(recipes.map(v=>[v.id,v]));
  const api={foods,groups,cuisines,exclusions,recipes,lookup};
  if(typeof module!=='undefined')module.exports=api;else root.DayKitchen=api;
})(globalThis);
