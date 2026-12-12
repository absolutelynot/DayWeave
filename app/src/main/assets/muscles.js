// Original schematic front/back landmarks. Colors identify broad training areas, not EMG measurements.
function muscleMap(regions){
  const active=region=>regions.includes(region);
  const region=(key,path)=>`<path d="${path}" fill="${active(key)?'#DF653D':'#B8D3C9'}" stroke="#FBFCF8" stroke-width=".6"/>`;
  const person=(x,back)=>{
    const side=`<path d="M0 7C-7 7-9 18-4 24L-4 29Q-18 31-20 38L-26 57-33 77Q-36 86-31 85L-24 74-16 57-12 48-10 65-14 82Q-16 94-10 112L-11 126-8 145-14 152Q-8 154-3 151L-2 129-3 119-1 100 0 88Z" fill="#DDEAE3"/>
      ${region(back?'rearDelts':'shoulders','M-12 32Q-21 31-21 46L-14 43Q-11 39-12 32Z')}
      ${region(back?'triceps':'biceps','M-14 44-21 47-24 58Q-21 62-18 56Z')}
      ${region('forearms','M-24 58Q-27 60-30 76L-27 76-19 60Z')}
      ${back?
        region('upperBack','M-4 26-12 32-11 42 0 57 0 29Z')+
        region('lats','M-12 44-9 64-1 72-1 58Z')+
        region('glutes','M-1 72Q-12 63-14 84Q-7 91-1 85Z')+
        region('hamstrings','M-14 86Q-13 110-8 112L-4 110-2 87Q-7 92-14 86Z')+
        region('calves','M-8 115Q-13 119-8 139L-5 135Q-2 124-4 115Z'):
        region('chest','M-1 34Q-7 32-11 34L-14 44Q-6 49-1 45Z')+
        region('serratus','M-13 46-12 54-6 57-6 49Z')+
        region('side','M-12 54-10 65-6 70-6 57Z')+
        region('abs','M-1 48-6 49-5 68-1 73Z')+
        region('quads','M-13 77Q-17 88-10 109L-6 112-4 109-1 85Z')+
        region('shin','M-9 118-4 116-4 138-7 143Z')}
      `;
    return `<g transform="translate(${x} 0)">${side}<g transform="scale(-1 1)">${side}</g>
      <path d="M-7 14Q-6 4 1 7 9 7 7 16L6 20Q5 ${back?25:17} -7 14" fill="#6F9285"/>
      <text x="0" y="166" font-size="10" text-anchor="middle" fill="#5a7c6f">${back?'背面':'正面'}</text></g>`;
  };
  return `<svg viewBox="0 0 160 171" role="img" aria-label="橙色标明主要发力部位">${person(39,false)}${person(120,true)}</svg>`;
}
function muscleTags(id) {
  const m=DayMoves.get(id);
  return button(`<i></i>主练 · ${esc(m.primary)}${I('right',14)}`,'helpEx',id,'focus-tag');
}
function movementInfo(id){
  const m=DayMoves.get(id);
  if(!m)return;
  const behind=currentSheet();
  if(behind && behind.training && !behind.training.guide.paused)pauseGuide();
  const equip=m.db?(m.db===1?'单只哑铃':'一对哑铃'):id==='pull'?'单杠':'自重';
  openSheet(m.name,`
    <div class="focus-tags">${tag(equip,'mint')}${tag(m.group,'lilac')}${tag(m.difficulty,'sand')}</div>
    ${poseArt(id,true)}
    <div class="muscle-map">${muscleMap(m.regions)}
      <div><small><i></i>主练部位</small><b>${esc(m.primary)}</b><small>辅助发力</small><p>${esc(m.other)}</p></div></div>
    <div class="lesson"><b>${I('target',18)} 怎样发力</b><p>${esc(m.cue)}</p></div>
    <div class="lesson avoid"><b>${I('info',18)} 留意这些动作</b><p>${esc(m.error)}</p></div>
    ${m.db?hint('配重片两侧对称，卡扣固定好再练。记录单只重量，含杆和卡扣。','dumbbell'):''}
    ${m.unit.endsWith('/侧')?hint('每侧各自达到目标再算一组。两侧有差异时按较少的一侧记录，可在笔记中补充。','info'):''}
    <p class="caption">橙色区域表示大致位置。保持自然呼吸。有痛感请停下，持续不适请咨询专业人士。</p>
    ${button(behind&&behind.training?'回到跟练 · 已暂停':'知道了','back','','primary block')}`);
}
