/* Inline, offline illustrations. Shapes and tier marks remain distinct without colour. */
'use strict';
const GrowthArt=(()=>{
  const materials=[
    ['青铜','#914928','#d58c51','#ffd59c','#fff0d6'],
    ['翡翠','#105644','#289377','#86dfba','#e3fae6'],
    ['蓝晶','#214984','#3f87c4','#a2dcff','#e3f4fe'],
    ['紫晶','#61398d','#9263bb','#dbbbfc','#f3e7ff'],
    ['鎏金','#965414','#e6a134','#ffe07e','#fff5cd']
  ];
  const emblems={
    strength:'M36 6 64 16V36Q62 56 36 66 10 56 8 36V16Z',
    habit:'M36 5A31 31 0 1 1 36 67A31 31 0 1 1 36 5Z',
    mix:'M36 4 45 11 58 12 60 24 68 36 60 48 58 60 45 61 36 68 27 61 14 60 12 48 4 36 12 24 14 12 27 11Z',
    parts:'M36 4 57 13 67 36 57 58 36 68 15 58 5 36 15 13Z',
    moves:'M36 4 64 20V52L36 68 8 52V20Z',
    cardio:'M36 4Q51 13 62 10L66 36Q65 54 36 67 7 54 6 36L10 10Q21 13 36 4Z',
    test:'M36 5 61 11 67 36 61 61 36 67 11 61 5 36 11 11Z',
    trail:'M36 3 46 13 60 12 60 26 69 36 60 46 60 60 46 59 36 69 26 59 12 60 12 46 3 36 12 26 12 12 26 13Z'
  };
  const star='M0 -5 1.5 -1.6 5 -1.5 2.3 1 3.2 4.4 0 2.5 -3.2 4.4 -2.3 1 -5 -1.5 -1.5 -1.6Z';
  const gem=(x,y,scale)=>`<path transform="translate(${x} ${y}) scale(${scale})" d="${star}"/>`;
  function medal(m){
    const [,deep,tone,edge,glow]=m.earned?materials[m.tier]:['','#657971','#a0b2a9','#dce6df','#f2f6f1'];
    const path=emblems[m.group],outer=m.earned?'#fff9dc':'#f6f9f6';
    const ribbon=m.earned?['#20604d','#ad5429','#1c6384','#874c82','#c44828'][m.tier]:'#a0ada7';
    const left=m.tier*5;
    const move=m.move||(m.key==='triple'?'pull':m.part?['push','row','squat','press','curl','plank'][Moves.groups.indexOf(m.part)]:'');
    const symbol=move?window.poseMark(move):`<g transform="translate(24 24)">${I(m.icon,24,2.1)}</g>`;
    return `<svg class="gem-art" viewBox="0 0 72 81" fill="none" aria-hidden="true">
      <path d="M20 47 8 76 22 72 29 80 38 53 43 80 52 72 65 76 52 47" fill="${ribbon}"/>
      <path d="M23 48 12 73 16 72 27 50M49 48 61 73 57 72 45 50" fill="${outer}" opacity=".6"/>
      <path d="${path}" fill="${deep}" transform="translate(0 2.5)"/>
      <path d="${path}" fill="${tone}" stroke="${deep}" stroke-width="1.3" stroke-linejoin="round"/>
      <path d="${path}" fill="${edge}" stroke="${glow}" stroke-width="2" transform="translate(3.6 3.6) scale(.9)"/>
      <circle cx="36" cy="36" r="23.8" fill="${deep}" stroke="${glow}" stroke-width="1.5"/>
      <path d="M14 36a22 22 0 0 1 44 0q-26 -9 -44 1" fill="${tone}" opacity=".74"/>
      <g fill="${edge}">${Array.from({length:m.tier+1},(_,i)=>gem(36-left*.86+i*8.6,19+Math.abs(i-m.tier/2)*2,.75)).join('')}</g>
      <g color="${outer}">${symbol}</g>
      <path d="M22 54q14 7 28 0l-1 9-13 4-13-4Z" fill="${deep}" stroke="${glow}" stroke-width="1.4"/>
      <text x="36" y="63" font-size="8" font-weight="800" text-anchor="middle" fill="${outer}">${String(m.stage).padStart(2,'0')}</text>
      ${m.earned?`<path d="m13 8 2 6 6 2-6 2-2 6-2-6-6-2 6-2Z" fill="#fff9dd"/>
        <circle cx="56" cy="54" r="9" fill="#155643" stroke="${outer}" stroke-width="2"/>
        <path d="m52 54 3 3 5-6" stroke="white" stroke-width="2.3" stroke-linejoin="round" stroke-linecap="round"/>`:''}
    </svg>`;
  }
  function scene(area){
    const {art:id,base,mid,light}=area;
    const detail=[
      '<path d="m33 107 9-14h-5l9-16 9 16h-5l9 14zm98 5 12-19h-6l11-21 11 21h-5l12 19Z"/>',
      '<path d="M81 94q18-26 36 0h31q-47-50-96 0ZM65 78h68v3H65Z"/><path d="M138 95h32l-7 5h-18Z"/>',
      '<path d="m103 97 10-16 14-7 17 7 9 16Zm-35 8 6-10 11-6 11 6 6 10Z"/>',
      '<path d="m10 92 34-29 27 17 16-8 27 17 30-21 40 21v12H12Z"/>',
      '<path d="M118 93l4-40h15l4 40Zm-1-43 13-9 12 9ZM43 95h35l-6 6H51Z"/><path d="m60 65-13 28h13Zm3 3v25h12Z"/>',
      '<path d="m104 94 3-23h12v-8h16v8h12l5 24ZM112 74V54h4v3h4v-3h4v20ZM136 74V50h4v3h4v-3h4v24Z"/>',
      '<path d="M82 101 96 80l12 9 18-27 26 35ZM32 106 64 71l21 26Z"/>',
      '<path d="M88 89q8-18 31-17t25 9q18-6 30 11Z"/><path d="M70 55q9-5 15 2 7-10 17-8-9 2-17 13Z"/>',
      '<path d="M91 89Q119 41 151 84h-8q-10-35-35-1Z"/><circle cx="116" cy="61" r="4"/>',
      '<path d="m102 87 5-33h31l4 33h-9l-1-22h-19l-2 22Zm-10-38q17-4 30-13 16 11 32 13l-7 4h-48Z"/>'
    ];
    const peaks='<path d="M4 106 63 63 80 75 117 30 146 62 159 49 190 75V120H0Z"/>';
    const hills='<path d="M0 96Q32 51 72 65T140 65Q169 51 188 60V120H0Z"/>';
    return `<svg class="trail-scene" viewBox="0 0 180 120" fill="none" aria-hidden="true">
      <circle cx="117" cy="44" r="39" fill="${light}" opacity=".13"/>
      <circle cx="117" cy="44" r="29" fill="${light}"/>
      <g fill="${mid}">${[0,3,6].includes(id)?peaks:hills}</g>
      ${[0,3,6].includes(id)?'<path d="m96 56 21-26 22 25-15-8-4 6-5-9-9 12 1-8Z" fill="#fffce7"/>':''}
      <path d="M0 120V94Q59 68 87 87T180 76V123Z" fill="${base}" opacity=".52"/>
      <g fill="${base}">${detail[id]}</g>
      <path d="M39 120Q83 85 121 95T181 86V120Z" fill="${base}"/>
      <path d="M142 84Q157 91 118 97T74 121" stroke="${light}" stroke-width="2" stroke-linecap="round" stroke-dasharray="2 5"/>
      <g fill="${light}">${gem(63,32,1.4)}${gem(76,19,.65)}${gem(161,31,.85)}</g>
    </svg>`;
  }
  return {materials,medal,scene};
})();
