/* Paired, original vector instruction plates. Coordinates represent body landmarks. */
(function(){
  'use strict';
  const ink='#23423C', hair='#243932', skin='#D98D5F', farSkin='#BC724C', topColor='#ED8050',
    legColor='#206653', legShade='#144C44', sand='#EEC576';
  const line=(a,b,w,c)=>`<path d="M${a}L${b}" stroke="${c}" stroke-width="${w}" stroke-linecap="round"/>`;
  const dot=(a,r,c)=>`<circle cx="${a[0]}" cy="${a[1]}" r="${r}" fill="${c}"/>`;
  const group=(x,y,rot,body)=>`<g transform="translate(${x} ${y}) rotate(${rot})">${body}</g>`;
  function limb(a,b,w1,w2,color){
    const len=Math.hypot(b[0]-a[0],b[1]-a[1]),angle=Math.atan2(b[1]-a[1],b[0]-a[0])*180/Math.PI;
    return group(...a,angle,`<path d="M0 -${w1} Q${len*.45} -${w1*1.07} ${len} -${w2}a${w2} ${w2} 0 0 1 0 ${w2*2} Q${len*.5} ${w1} 0 ${w1}a${w1} ${w1} 0 0 1 0 -${w1*2}" fill="${color}"/>`);
  }
  function shoe(a,rotation=0,dark=false){
    return group(...a,rotation,`<path d="M-4-2h8q2 3 10 4 5 1 4 5H-4Z" fill="${dark?'#37504D':'#203D39'}"/><path d="M-4 6h22v2H-4Z" fill="#FBF5DD"/><path d="m5 1 2 2m1-1 2 2" stroke="#F9CB71" stroke-width="1.4"/>`);
  }
  function leg(hip,knee,ankle,rotation=0,far=false){
    const c=far?legShade:legColor;
    return limb(hip,knee,8,5.3,c)+limb(knee,ankle,5.25,3.2,c)+shoe(ankle,rotation,far);
  }
  function arm(shoulder,elbow,palm,far=false){
    const color=far?farSkin:skin;
    const sleeve=[shoulder[0]+(elbow[0]-shoulder[0])*.36,shoulder[1]+(elbow[1]-shoulder[1])*.36];
    return limb(shoulder,elbow,4.7,3.7,color)+limb(elbow,palm,3.7,2.5,color)+dot(palm,3.8,color)+
      limb(shoulder,sleeve,5.6,5.1,far?'#CA6940':'#F99A57');
  }
  function torso(s,h,front=false){
    const len=Math.hypot(h[0]-s[0],h[1]-s[1]),angle=Math.atan2(h[1]-s[1],h[0]-s[0])*180/Math.PI-90;
    const w=front?13:9;
    return group(...s,angle,`<path d="M-${w} 0Q0 -10 ${w} 0C${w+4} 13 6 ${len-16} 10 ${len-1}Q0 ${len+4} -10 ${len-1}C-7 ${len-14} -${w+1} 12 -${w} 0Z" fill="${topColor}"/>
      <path d="M-${w} 0Q-4 15-5 ${len-2}L-10 ${len-1}C-6 ${len-16}-${w+1} 12-${w} 0Z" fill="#CE5F39" opacity=".7"/>
      <path d="M-10 ${len-5}q10 2 20 0v6q-10 3-20 0Z" fill="${legShade}"/>`);
  }
  function head(s,p,angle=0,front=false,back=false){
    const face=front?`<path d="M-4-1h1m6 0h1m-6 4q2 1 4 0" stroke="${hair}" stroke-linecap="round"/>`:
      `<path d="m6-2 3 3-3 1" fill="${skin}"/><circle cx="4.5" cy="-1.8" r=".85" fill="${hair}"/>`;
    return line(s,p,7,skin)+group(...p,angle,dot([-7,-7],5,hair)+dot([0,-1],8.6,hair)+
      (back?'':`<ellipse cx="0" cy="0" rx="7.1" ry="8.7" fill="${skin}"/>${face}
      <path d="M-7 5Q-12-8-2-10Q6-11 8-4Q2-4-2-7L-4-3-7-1Z" fill="${hair}"/>
      <circle cx="-6" r="2" fill="${skin}"/>`));
  }
  function dumbbell(p,angle=0){
    return group(...p,angle,line([-8,0],[8,0],3,ink)+
      line([-8,-4],[-8,4],5,ink)+line([8,-4],[8,4],5,ink)+dot([0,0],2.9,skin));
  }
  function arrow(a,b){
    const angle=Math.atan2(b[1]-a[1],b[0]-a[0])*180/Math.PI;
    return line(a,b,2.4,'#318C6C')+group(...b,angle,'<path d="m-5-4 5 4-5 4" fill="none" stroke="#318C6C" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>');
  }
  const base=()=>'<ellipse cx="88" cy="135" rx="73" ry="3" fill="#CEE4D3"/>';
  const mat=()=>'<path d="M11 132h154l6 4H5Z" fill="#8CC6A7"/>';
  const bench=(x,y)=>line([x+3,y],[x+3,133],5,'#779F8F')+line([163,y],[163,133],5,'#779F8F')+
    line([x,y],[168,y],8,'#55957D');
  function curls(up,neutral=false) {
    const s=[82,34],h=[81,70],el=[83,58],p=up?[101,38]:[92,82],offset=([x,y])=>[x+12,y-3];
    const bell=(a)=>neutral?dumbbell(a,up?-46:48):dot(a,7,ink)+dot(a,2.5,sand);
    return base()+leg([85,69],[92,98],[95,124],0,true)+arm(offset(s),offset(el),offset(p),true)+bell(offset(p))+
      leg(h,[78,99],[75,127])+torso(s,h)+head(s,[85,19])+arm(s,el,p)+bell(p)+
      (up?arrow([116,75],[121,49]):'');
  }
  const frame={
    wallslide(high){
      const s=high?[91,44]:[80,44],h=high?[83,79]:[77,80];
      const p=high?[116,8]:[116,38],e=high?[101,25]:[98,58];
      return base()+line([120,5],[120,132],5,'#93B9A9')+
        leg([h[0]+4,h[1]],[90,101],[93,123],0,true)+leg(h,[74,102],[73,127])+
        torso(s,h)+head(s,[s[0]+2,29],3)+arm(s,e,p)+
        (high?arrow([134,47],[134,17]):'');
    },
    closewall(low){
      const s=low?[108,53]:[83,39],h=low?[86,81]:[72,74],p=[128,47];
      return base()+line([132,7],[132,132],5,'#93B9A9')+
        leg(h,low?[71,103]:[64,101],[54,127])+torso(s,h)+
        head(s,low?[118,42]:[88,24],low?35:17)+arm(s,low?[119,71]:[105,44],p)+
        line(p,[128,40],4,skin)+(low?arrow([88,20],[107,25]):'');
    },
    hipfold(low){
      const s=low?[100,53]:[85,34],h=low?[63,70]:[85,70],k=low?[90,97]:[85,98];
      return base()+leg([h[0]+6,68],[k[0]+8,k[1]-2],[91,124],0,true)+
        leg(h,k,[82,127])+torso(s,h)+head(s,low?[114,48]:[88,19],low?50:0)+
        arm(s,low?[76,49]:[70,51],[h[0]+3,h[1]-2])+(low?arrow([63,48],[38,48]):'');
    },
    backstep(low){return this.lunge(low,false);},
    heel(up){return this.calf(up,false);},
    curl(up){return curls(up);},
    hammer(up){return curls(up,true);},
    goblet(low) {
      const s=low?[80,68]:[82,34],h=low?[56,98]:[82,70],k=low?[91,97]:[83,99];
      const p=[s[0]+16,s[1]+5],e=[s[0]+11,s[1]+22];
      return base()+leg([h[0]+5,h[1]-3],[k[0]+7,k[1]-4],[92,124],0,true)+
        leg(h,k,[82,127])+torso(s,h)+head(s,low?[88,54]:[84,19],low?15:0)+
        arm(s,e,p)+dumbbell(p,75)+(low?arrow([48,60],[36,85]):'');
    },
    hinge(low) {
      const s=low?[100,53]:[85,34],h=low?[63,70]:[85,70],k=low?[90,97]:[85,98],p=low?[103,99]:[89,80];
      return base()+leg([h[0]+6,68],[k[0]+8,k[1]-2],[91,124],0,true)+
        arm([s[0]+7,s[1]-2],[p[0]+10,p[1]-26],[p[0]+10,p[1]-4],true)+dumbbell([p[0]+10,p[1]-4])+
        leg(h,k,[82,127])+torso(s,h)+head(s,low?[114,48]:[88,19],low?50:0)+arm(s,[s[0]+2,s[1]+22],p)+
        dumbbell(p)+(low?arrow([63,48],[38,48]):'');
    },
    floor(high) {
      const s=[52,121],h=[91,123],p=high?[55,69]:[69,97],e=high?[54,94]:[68,123];
      return base()+mat()+leg(h,[122,91],[144,122],0,true)+leg(h,[115,92],[133,125])+
        arm([s[0]-4,117],[e[0]-10,e[1]-3],[p[0]-9,p[1]-5],true)+dumbbell([p[0]-9,p[1]-4],0)+
        torso(s,h)+head(s,[32,121],-90)+arm(s,e,p)+dot(p,7,ink)+dot(p,2.4,sand)+
        (high?arrow([86,96],[86,67]):'');
    },
    press(high) {
      const s=[88,51],h=[88,83];
      let fig=base()+leg([82,81],[76,104],[74,127],0,true)+leg([95,81],[100,104],[103,127])+
        torso(s,h,true)+head(s,[88,36],0,true);
      for(const dir of [-1,1]) {
        const hand=[88+dir*(high?15:34),high?8:34];
        fig+=arm([88+dir*12,51],[88+dir*(high?15:34),high?29:55],hand)+dumbbell(hand);
        if(high)fig+=arrow([88+dir*38,39],[88+dir*38,16]);
      }
      return fig;
    },
    kickback(out){
      const h=[68,74],s=[109,61],hand=out?[61,74]:[84,91];
      return base()+bench(124,98)+leg([73,73],[93,95],[99,125],0,true)+
        arm([119,58],[132,77],[149,91],true)+leg(h,[75,101],[62,127])+
        torso(s,h)+head(s,[125,60],65)+arm(s,[85,67],hand)+dumbbell(hand,10)+
        (out?arrow([65,92],[42,84]):'');
    },
    fly(out){
      const s=[88,53],h=[88,72];
      let fig=base()+leg([82,72],[74,98],[72,127],0,true)+leg([94,72],[102,98],[106,127])+
        torso(s,h,true)+head(s,[88,46],0,false,true);
      for(const dir of [-1,1]){
        const p=[88+dir*(out?57:10),out?61:95];
        fig+=arm([88+dir*12,54],[88+dir*(out?36:18),out?54:75],p)+dumbbell(p,out?5:85);
        if(out)fig+=arrow([88+dir*32,91],[88+dir*51,75]);
      }
      return fig;
    },
    lunge(low,loaded=true){
      const s=low?[91,57]:[87,34],h=low?[86,93]:[86,70],p=[s[0]+4,s[1]+43];
      return base()+leg([h[0]-4,h[1]],low?[61,122]:[79,97],low?[32,118]:[74,125],low?64:0,true)+
        (loaded?arm([s[0]+7,s[1]],[p[0]+9,p[1]-24],[p[0]+9,p[1]-3],true)+dumbbell([p[0]+9,p[1]-4]):'')+
        leg(h,low?[118,93]:[97,98],low?[117,127]:[99,127])+torso(s,h)+head(s,[s[0]+3,s[1]-15])+
        (loaded?arm(s,[s[0],s[1]+22],p)+dumbbell(p):arm(s,[s[0]-12,s[1]+19],h))+(low?arrow([62,84],[35,94]):'');
    },
    calf(up,loaded=true){
      const y=up?7:0,s=[77,34-y],h=[78,70-y],p=[74,78-y];
      return base()+bench(108,65)+leg([87,70-y],[88,97-y],[89,127-y],up?28:0,true)+
        arm([84,34-y],[99,53-y],[119,59],true)+leg(h,[75,98-y],[73,127-y],up?28:0)+
        torso(s,h)+head(s,[81,20-y])+arm(s,[73,57-y],p)+(loaded?dumbbell(p):'')+
        (up?arrow([52,124],[52,103]):'');
    },
    march(step){
      const s=[88,35],h=[88,71],p=[65,79];
      return base()+leg([82,71],[78,99],[77,127],0,true)+leg([94,71],step?[114,81]:[98,99],step?[112,105]:[101,127])+
        torso(s,h,true)+head(s,[88,20],0,true)+arm([76,35],[68,56],p)+dumbbell(p,5)+
        arm([100,35],[107,58],step?[111,38]:[113,78])+(step?arrow([139,116],[139,91]):'');
    },
    bird(extend){
      const s=[104,81],h=[66,82];
      return base()+mat()+leg([66,79],extend?[40,77]:[70,105],extend?[16,77]:[43,110],extend?161:146,true)+
        arm([104,78],extend?[127,77]:[111,102],extend?[153,75]:[113,125],true)+leg(h,[65,121],[30,124],-18)+
        torso(s,h)+head(s,[119,84],92)+arm(s,[103,105],[105,129])+line([104,129],[116,129],5,skin)+
        (extend?arrow([45,58],[21,58])+arrow([129,58],[154,58]):'');
    },
    deadbug(extend){
      const s=[62,119],h=[100,121];
      return base()+mat()+leg(h,[97,86],[126,86],-85,true)+arm([68,117],[68,91],[68,69],true)+
        leg(h,extend?[129,110]:[104,92],extend?[157,103]:[136,92],-80)+torso(s,h)+head(s,[43,118],-90)+
        arm(s,extend?[39,108]:[56,94],extend?[17,101]:[56,72])+
        (extend?arrow([38,77],[16,88])+arrow([141,76],[162,87]):'');
    },
    stand(up){
      const h=up?[90,70]:[59,93],s=up?[91,34]:[67,58],k=up?[90,98]:[92,93];
      return base()+line([27,58],[27,132],5,'#61857F')+line([64,103],[64,132],5,'#61857F')+
        line([26,103],[70,103],7,'#7BA39B')+line([26,58],[26,83],7,'#7BA39B')+
        leg([h[0]+5,h[1]-2],[k[0]+7,k[1]-2],[97,124],0,true)+leg(h,k,[89,127])+
        torso(s,h)+head(s,[s[0]+4,s[1]-15],up?0:7)+arm(s,[s[0]+16,s[1]+15],[s[0]+4,s[1]+2])+
        (up?arrow([62,81],[69,50]):'');
    },
    balance(up){
      const h=[80,70],s=[80,34];
      return base()+line([135,12],[135,132],5,'#83A9A0')+
        leg([86,70],[87,99],[87,126],0,true)+leg(h,up?[102,88]:[77,99],up?[89,111]:[76,127])+
        torso(s,h)+head(s,[83,20])+arm(s,[107,36],[129,33])+(up?arrow([113,111],[116,94]):'');
    },
    squat(lower){
      const h=lower?[56,99]:[83,69],k=lower?[92,98]:[84,99],s=lower?[79,69]:[82,33];
      return base()+leg([h[0]+3,h[1]-3],[k[0]+5,k[1]-3],[91,125],0,true)+
        arm(s,lower?[103,68]:[102,49],lower?[122,67]:[109,33],true)+leg(h,k,[83,127])+
        torso(s,h)+head(s,lower?[87,56]:[84,19],lower?17:1)+arm(s,lower?[100,71]:[99,51],lower?[122,70]:[107,33])+
        (lower?arrow([48,65],[36,89]):'');
    },
    push(low){
      const s=low?[140,101]:[117,76],h=low?[100,110]:[81,91],p=low?[157,101]:[134,73],k=low?[67,116]:[54,104];
      const palm=[118,129];
      return base()+mat()+arm([s[0]-3,s[1]],low?[113,105]:[109,100],[110,126],true)+
        leg([h[0]+1,h[1]-3],[k[0]-1,k[1]-3],[30,116],64,true)+leg(h,k,[26,118],64)+
        torso(s,h)+head(s,p,low?82:63)+arm(s,low?[116,103]:[117,103],palm)+line(palm,[128,130],5,skin)+
        (low?arrow([122,68],[122,88]):'');
    },
    incline(low){
      const s=low?[145,61]:[114,35],h=low?[109,79]:[87,63],p=low?[160,54]:[128,25];
      return base()+bench(117,88)+leg(h,low?[79,100]:[66,92],low?[49,119]:[42,119],48)+
        torso(s,h)+head(s,p,low?54:40)+arm(s,low?[120,64]:[123,58],[125,80])+
        line([125,80],[136,81],5,skin)+(low?arrow([146,22],[151,40]):'');
    },
    plank(on){
      const s=[115,95],h=on?[79,104]:[78,87],p=[131,96];
      return base()+mat()+leg(h,on?[48,112]:[62,125],on?[19,118]:[30,119],on?74:90)+
        torso(s,h)+head(s,p,80)+arm(s,[117,125],[143,127])+line([143,127],[151,129],5,skin)+
        (on?'<path d="M18 107 116 82" stroke="#429472" stroke-dasharray="4 3" stroke-width="1.8"/>':arrow([38,96],[38,112]));
    },
    bridge(high,one=false){
      const s=[37,123],h=high?[80,101]:[80,123],k=high?[117,83]:[109,91],a=[126,125];
      const raised=one?leg(h,high?[78,58]:[77,81],high?[112,57]:[110,82],-80,true):
        leg(h,[k[0]+6,k[1]-3],[134,122],0,true);
      return base()+mat()+raised+leg(h,k,a)+torso(s,h)+head(s,[19,122],-87)+arm(s,[56,129],[80,129])+
        (high?arrow([56,96],[56,72]):'');
    },
    single(on){return this.bridge(on,true);},
    row(pulled){
      const h=[62,73],s=[102,60],hand=pulled?[79,70]:[102,104];
      return base()+bench(121,98)+leg([67,72],[91,92],[98,125],0,true)+
        arm([111,57],[126,76],[141,91],true)+leg(h,[69,101],[54,127])+
        torso(s,h)+head(s,[119,60],65)+arm(s,pulled?[77,46]:[102,82],hand)+
        dumbbell(hand,8)+(pulled?arrow([55,50],[44,28]):arrow([88,105],[78,86]));
    },
    lateral(lift){
      const s=[88,36],h=[88,72];
      let fig=base()+leg([82,72],[79,101],[77,127],0,true)+leg([94,72],[97,101],[101,127])+
        torso(s,h,true)+head(s,[88,20],0,true);
      for(const dir of [-1,1]){
        const palm=[88+dir*(lift?57:21),lift?40:79], elbow=[88+dir*(lift?34:19),lift?38:57];
        fig+=arm([88+dir*12,36],elbow,palm)+dumbbell(palm,lift?0:85);
        if(lift)fig+=arrow([88+dir*35,76],[88+dir*48,55]);
      }
      return fig;
    },
    pull(high){
      const y=high?32:68,h=[88,y+32],s=[88,y];
      let fig=line([23,28],[153,28],5,ink)+line([25,4],[25,28],4,ink)+line([151,4],[151,28],4,ink);
      for(const dir of [-1,1]){
        fig+=leg([88+dir*4,h[1]],[88+dir*6,h[1]+22],[88-dir*4,h[1]+(high?46:33)],35,dir<0);
        fig+=arm([88+dir*11,y],[88+dir*(high?32:20),high?52:48],[88+dir*26,28]);
      }
      return fig+torso(s,h,true)+head(s,[88,y-15],0,true)+(high?arrow([42,73],[42,44]):'');
    },
    prone(active){
      const y=active?35:32;
      let fig='<rect x="18" y="4" width="140" height="135" rx="10" fill="#D9EDE3"/>';
      for(const dir of [-1,1]){
        const x=88+dir*14;
        fig+=leg([88+dir*5,72],[88+dir*7,98],[88+dir*10,124],dir===1?65:115,dir<0);
        fig+=arm([x,y],[88+dir*34,y+(active?14:6)],[88+dir*47,y-(active?6:15)]);
      }
      fig+=torso([88,y],[88,72],true)+head([88,y],[88,18],0,false,true);
      if(active)fig+=arrow([50,62],[70,57])+arrow([126,62],[106,57]);
      return fig;
    },
    walk(step){
      const s=[88,32],h=[84,69];
      const swing=step?1:-1;
      return base()+leg(h,[84-12*swing,99],[84-28*swing,123],step?42:0,true)+
        arm(s,[88+13*swing,52],[106+14*swing,45],true)+leg(h,[84+12*swing,99],[84+28*swing,123],step?0:42)+
        torso(s,h)+head(s,[91,17],4)+arm(s,[88-13*swing,52],[106-14*swing,45])+arrow([134,47],[155,47]);
    }
  };
  const captions={
    wallslide:['双手触墙','向上滑动'],closewall:['双手推墙','屈肘靠近'],
    hipfold:['双手扶髋','向后送髋'],backstep:['站稳准备','后撤屈膝'],heel:['轻扶台面','脚跟抬起'],
    goblet:['胸前握稳','坐髋下蹲'],hinge:['双膝微屈','向后送髋'],floor:['仰卧屈肘','胸前上推'],
    press:['肩侧准备','向上推举'],curl:['掌心朝前','屈肘弯举'],hammer:['掌心相对','拇指朝上'],
    kickback:['上臂固定','向后伸肘'],fly:['俯身垂臂','向侧展开'],lunge:['站立持铃','向后撤步'],
    calf:['单手扶稳','脚跟抬起'],march:['单侧持铃','轮流抬脚'],bird:['四点跪姿','对侧伸展'],
    deadbug:['仰卧屈膝','对侧放低'],
    stand:['双脚平踩坐稳','起身站直'],balance:['手指轻触墙面','缓慢抬起一脚'],
    squat:['双脚站稳','屈髋下蹲'],push:['直臂起始','整体下落'],incline:['手撑稳固台面','缓慢靠近'],
    plank:['双膝着地准备','伸腿保持直线'],bridge:['屈膝仰卧','臀部抬起'],
    single:['单腿悬空','抬髋保持平稳'],row:['扶稳自然下垂','向髋部拉'],
    lateral:['双手自然下垂','两侧抬起'],pull:['双手正握','向上拉起'],
    prone:['俯视 · 俯卧屈肘','轻收肩胛'],walk:['放松摆臂','自然迈步']
  };
  // Compact, single-colour versions reuse the movement illustrations on achievement medals.
  window.poseMark=id=>{
    const horizontal=['push','plank','bridge','floor','bird','deadbug'].includes(id);
    return `<svg class="pose-symbol" x="17" y="22" width="38" height="29" viewBox="${horizontal?'4 49 168 96':'10 0 156 139'}">${frame[id](1)}</svg>`;
  };
  window.poseArt=(id,large=false)=>{
    if(!captions[id])return '';
    const layout=['push','plank','bridge','floor','bird','deadbug'].includes(id)?'0 44 176 97':'0 0 176 142';
    return `<figure class="pose ${large?'large':''}" aria-label="${captions[id].join('，')}">
      ${[0,1].map(i=>`<div class="pose-frame"><svg viewBox="${layout}" role="img" aria-label="${captions[id][i]}" fill="none">${frame[id](i)}</svg><figcaption>${captions[id][i]}</figcaption></div>`).join('')}
      <span class="pose-go">${window.icon('arrow',17,2)}</span></figure>`;
  };
})();
