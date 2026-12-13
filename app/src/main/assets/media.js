'use strict';
const vault=window.NativeMedia;
const photoTypes={front:'正面',side:'侧面',back:'背面',other:'其他',report:'体测报告'};
const photoKeys=Object.entries(photoTypes).filter(([k])=>k!=='report');
const activePhotos=(kind='all')=>vault?JSON.parse(vault.list()).filter(it=>kind==='all'||it.kind===kind)
  .sort((a,b)=>b.date.localeCompare(a.date)):[];
const picture=(id,small=false)=>'/'+(small?'thumb':'media')+'/'+encodeURIComponent(id);
let photoFilter='all',photoLimit=24,photoDate=null,compareIds=[],mediaPending=false;
function mediaAction(kind) {
  if(!vault){toast('请在 Android 应用中使用照片或报告');return;}
  if(mediaPending){toast('图片还在处理，请稍候');return;}
  if(kind==='report'&&currentSheet()?.measurement&&!currentSheet().form.reportValidity())return;
  photoDate=page==='home' && day<=dateNow?day:dateNow;
  vault.choose(kind);
}
function handleMediaEvent(event,data) {
  switch(event) {
    case 'shared':
      openSheet('收到一张图片',row('scan','识别 Fitdays 报告','在本机提取数据，核对后再保存','acceptImage','report','blue')+
        row('walk','识别华为运动截图','仅提取运动数据，不保存原图和路线','acceptImage','watch','blue')+
        row('photos','添加体态照','选择角度，保存在本机','acceptImage','photo'));
      currentSheet().onClose=()=>vault.acceptShared('cancel');
      break;
    case 'mediaBusy':
      mediaPending=true;
      notices.innerHTML=`<div class="toast"><i class="spinner"></i>${esc(data)}</div>`;
      clearTimeout(toastTimer);undoState=null;
      break;
    case 'watch':
      mediaPending=false;notices.innerHTML='';
      try{watchReview(JSON.parse(data));}catch(_){toast('请选华为运动健康记录截图，或手动记录');}
      break;
    case 'photo':
    case 'report': {
      mediaPending=false;notices.innerHTML='';
      const payload=JSON.parse(data);
      if(event==='photo')photoForm(payload.id);
      else reportSheet(payload);
      break;
    }
    case 'mediaError':case 'mediaSuccess':
      mediaPending=false;toast(data);
      if(currentSheet() && currentSheet().album)refreshAlbum();
      else render(true);
      break;
    default:return false;
  }
  return true;
}
function imagePreview(id) {
  if(!vault)return;
  const form=openSheet('图片预览',`<div class="zoom">
    <img alt="所选图片" src="${picture(id)}" draggable="false"></div>
    <label class="range-row"><span>原图</span><input id="zoom" type="range" min="100" max="330" step="10" value="100" aria-label="放大"><span>放大</span></label>
    <p class="caption">滑动下方滑块放大，再拖动查看细节。</p>`);
  $('#zoom',form).oninput=e=>{$('.zoom img',form).style.width=e.target.value+'%';};
}
function photoForm(id) {
  const options=photoKeys;
  const form=openSheet('添加体态照',`
    <div class="photo-stage"><img alt="新照片预览" src="${picture(id)}"></div>
    ${input('date','拍摄日期',photoDate||dateNow,'date','min="1900-01-01" max="'+dateNow+'" required')}
    <div class="control"><span>拍摄角度</span>${chips('kind',options,photoFilter==='all'||photoFilter==='report'?'front':photoFilter)}</div>
    ${hint('建议穿相近衣服，固定光线、机位和站姿。照片存放在日循私有目录，不写入系统相册。','lock')}
    ${submit('保存照片')}`,f=>{
      const d=textValue(f,'date'),kind=textValue(f,'kind');
      if(!C.validDate(d)||d>dateNow)throw new Error('请检查拍摄日期');
      const saved=vault.keep(id,d,kind);
      if(!saved)throw new Error('保存失败，请检查存储空间');
      closeAll();render(true);
      photoFilter=kind;albumSheet();toast('照片已保存在本机');
    });
  currentSheet().onClose=()=>vault.discard(id);
  return form;
}
function photoGrid(list) {
  return `<div class="photos">${list.map(it=>button(`<img loading="lazy" src="${picture(it.id,true)}" alt="${it.date} ${photoTypes[it.kind]}">
    <span>${photoTypes[it.kind]}</span><small>${it.date}</small>`,'picture',it.id,'photo-tile')).join('')}</div>`;
}
function albumSheet(){
  const list=activePhotos(photoFilter);
  const canCompare=activePhotos().filter(x=>x.kind!=='report').length>=2;
  openSheet('照片与报告',`<div class="album-actions">
    ${button(I('camera',19)+' 拍照','image','camera','secondary grow')}
    ${button(I('photos',19)+' 从相册选','image','photo','primary grow')}</div>
    <div class="album-tabs">${[['all','全部'],...Object.entries(photoTypes)].map(([k,label])=>
      button(label,'photoFilter',k,'album-tab'+(photoFilter===k?' checked':''))).join('')}</div>
    ${canCompare?button(I('photos',18)+' 对比两次变化','compare','','compare-btn'):''}
    ${list.length?photoGrid(list.slice(0,photoLimit)):empty('photos',photoFilter==='report'?'没有报告图片':'暂时没有照片',
       photoFilter==='report'?'识别报告时可以一并保留图片。':'每隔几周拍一张，选择相同角度看变化。',
       photoFilter==='report'?button('识别报告','image','report','secondary'):'')}
    ${list.length>photoLimit?button('显示更多','morePhotos','','secondary block'):''}
    ${hint('照片与报告图可单独备份。卸载应用会清掉本机副本，备份文件请妥善保管。','lock')}
    ${row('upload','导出图片包','包含私有照片和报告图，ZIP 未加密','mediaBackup','export','sand')}
    ${row('download','恢复图片包','仅添加新图片，不覆盖已有照片','mediaBackup','import','blue')}`);
  currentSheet().album=true;
}
function refreshAlbum(){
  if(currentSheet() && currentSheet().album)closeSheet();
  albumSheet();
}
function savedImage(id) {
  const it=activePhotos().find(p=>p.id===id);
  if(!it)return;
  const others=activePhotos().filter(p=>p.kind!=='report' && p.id!==id);
  openSheet(it.date+' · '+photoTypes[it.kind],`
    ${button('<img alt="私有图片" src="'+picture(id)+'">','previewImage',id,'saved-picture')}
    <div class="flex">${button('放大查看','previewImage',id,'inline')}
    ${button('删除此图','deleteImage',id,'inline red')}</div>
    ${it.kind!=='report' && others.length?button('与另一张对比','compare',id,'primary block'):''}
    ${it.kind==='report' && C.dayData(db,it.date).measure ? button('查看当天测量','datedMeasure',it.date,'primary block'):''}
    ${it.kind==='report'?hint('图片与数值分别保存，删除图片不会删除已录入的数值。','info'):''}`);
}
function compareSheet(startId) {
  const all=activePhotos().filter(it=>it.kind!=='report');
  if(all.length<2)return;
  const last=all.find(p=>p.id===startId)||all.find(p=>p.kind===photoFilter)||all[0];
  const peers=all.filter(p=>p.kind===last.kind && p.id!==last.id);
  const first=peers[peers.length-1]||all.find(p=>p.id!==last.id);
  compareIds=[first.id,last.id];
  const form=openSheet('前后对比',`<div id="compare-pickers"></div>
    <div id="compare-image"></div>
    <p class="caption">可点日期更换照片。滑动分界线对照同一角度，或切换并排查看。</p>`);
  currentSheet().comparison={form,side:true};paintCompare();
}
function paintCompare() {
  const {form,side}=currentSheet().comparison;
  const all=activePhotos();
  const pair=compareIds.map(id=>all.find(p=>p.id===id));
  $('#compare-pickers',form).innerHTML=`<div class="compare-pair">${pair.map((it,i)=>
    button(`<span>${it.date}<small>${photoTypes[it.kind]}</small></span>${I('down',14)}`,'reselect',i,'compare-choice')).join('')}</div>`;
  $('#compare-image',form).innerHTML=segment([['side','并排'],['slide','滑动']],side?'side':'slide','compareStyle','wide')+
    (side?`<div class="compare-pair">${pair.map(it=>`<img alt="${it.date}" src="${picture(it.id)}">`).join('')}</div>`:
    `<div class="wipe"><img alt="后一张" src="${picture(pair[1].id)}"><img class="wipe-top" alt="前一张" src="${picture(pair[0].id)}">
      <div class="wipe-line"></div><input aria-label="对比分界线" type="range" min="0" max="100" value="50"></div>`);
  const slider=$('.wipe input',form);
  if(slider) slider.oninput=()=>$('.wipe',form).style.setProperty('--split',slider.value+'%');
}
Object.assign(actions,{
  image:mediaAction,previewImage:imagePreview,
  photoAdd(){openSheet('添加体态照',row('camera','现在拍摄','调用系统相机','image','camera')+row('photos','从相册选择','只读取选中的照片','image','photo','blue')+row('stats','查看照片与对比','按日期和角度选择','album','','lilac'));},
  acceptImage(kind){currentSheet().onClose=null;closeSheet();photoDate=dateNow;vault.acceptShared(kind);},
  album(){photoFilter='all';photoLimit=24;albumSheet();},
  photoFilter(v){photoFilter=v;photoLimit=24;refreshAlbum();},
  morePhotos(){photoLimit+=24;refreshAlbum();},
  picture:savedImage,
  deleteImage(id){confirmAction('删除日循里的这张图片？','应用中的图片副本会永久移除。已记录的数值与原相册文件不受影响。',()=>{
    if(!vault.discard(id))return toast('图片删除失败');
    closeSheet();refreshAlbum();render(true);toast('已从日循移除');
  },'确认删除',true);},
  compare:compareSheet,
  reselect(idx){
    const options=activePhotos().filter(p=>p.kind!=='report' && p.id!==compareIds[1-Number(idx)]);
    openSheet('选择对比照片','<div class="photos">'+options.map(it=>button(`<img loading="lazy" src="${picture(it.id,true)}" alt="${it.date}"><span>${photoTypes[it.kind]}</span><small>${it.date}</small>`,'compareChoice',it.id,'photo-tile',idx)).join('')+'</div>');
  },
  compareChoice(id,idx){compareIds[Number(idx)]=id;closeSheet();paintCompare();},
  compareStyle(v){currentSheet().comparison.side=v==='side';paintCompare();},
  mediaBackup(kind){
    if(kind==='export' && !activePhotos().length)return toast('没有可导出的图片');
    confirmAction(kind==='export'?'导出全部照片和报告图？':'从日循图片包恢复？',
      kind==='export'?'图片包是未加密的 ZIP 文件，请保存到受信任的位置。':'只选择自己从日循导出的 ZIP 文件。按文件名跳过已有图片，导入新图片后可单独删除。',
      ()=>mediaAction(kind),'选择文件');
  }
});
