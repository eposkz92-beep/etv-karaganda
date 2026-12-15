const yearsInArchive=[...new Set(photoAlbums.map(a=>a.date.slice(0,4)))];
const viewer=$('photoViewer'),feedAlbums=$('albumFeed');
let currentAlbum,frameNo=0;
const monthWords='января февраля марта апреля мая июня июля августа сентября октября ноября декабря'.split(' ');
const monthNames='Январь Февраль Март Апрель Май Июнь Июль Август Сентябрь Октябрь Ноябрь Декабрь'.split(' ');
function albumDate(a){
 const [year,month,day]=a.date.split('-');
 return day?Number(day)+' '+monthWords[month-1]+' '+year:month?monthNames[month-1]+' '+year:year;
}
function plural(n,forms){return n+' '+forms[(n%100>=11&&n%100<=14)?2:n%10===1?0:n%10>=2&&n%10<=4?1:2]}
function summary(list){
 return plural(list.length,['альбом','альбома','альбомов'])+' · '+plural(list.reduce((sum,a)=>sum+a.pics.length,0),['снимок','снимка','снимков']);
}
function albumCard(a,wide=false){
 const links=a.vk.map((url,i)=>{
  const label='Альбом ВК'+(a.vk.length>1?' '+(i+1):'');
  return '<a href="'+esc(url)+'" target="_blank" rel="noopener noreferrer" aria-label="'+label+' · '+esc(a.title)+' · '+albumDate(a)+'">'+label+'</a>';
 }).join('');
 return '<article class="album"><span class="frame"><img loading="lazy" decoding="async" alt="" src="gallery/'+a.cover+'-cover.webp">'+(wide===true&&a.pics.length>=3?(a.id==='n1'?['n1-5','n1-6']:a.pics.filter(k=>k!==a.cover).slice(-2)).map(k=>'<img loading="lazy" decoding="async" alt="" src="gallery/'+k+'.webp">').join(''):'')+'<span class="qty">'+a.pics.length+' фото</span></span><time datetime="'+a.date+'">'+albumDate(a)+'</time><div class="albumFooter"><button class="albumOpen" data-album="'+a.id+'" aria-label="'+esc(a.title)+', '+albumDate(a)+'"><strong>'+esc(a.title)+'</strong></button><div class="albumLinks">'+links+'</div></div></article>';
}
function showArchive(changed=false){
 if(changed)saveView('photos',{year:$('timelineYear').value,query:$('albumSearch').value,order:$('order').value})
 const year=$('timelineYear').value,query=clean($('albumSearch').value);
 const list=photoAlbums.filter(a=>a.date.startsWith(year)&&clean(a.title+' '+albumDate(a)).includes(query));
 if($('order').value==='old')list.reverse();
 $('albumCount').textContent=summary(list);
 if(!list.length){
  feedAlbums.innerHTML='<div class="empty">Подходящих альбомов нет. Измените год или запрос.</div>'
  return
 }
 const groups=new Map()
 for(const album of list){
  const year=album.date.slice(0,4)
  if(!groups.has(year))groups.set(year,[])
  groups.get(year).push(album)
 }
 reconcileRows(feedAlbums,[...groups.keys()],y=>y,y=>'<section class="era"><h2>'+esc(y)+'</h2><div class="albumGrid"></div></section>')
 for(const section of feedAlbums.children){
  const rows=groups.get(section.dataset.rowKey),wide=rows.length===1
  reconcileRows(section.querySelector('.albumGrid'),rows,a=>a.id+'-'+(wide&&a.pics.length>=3),a=>albumCard(a,wide))
 }
}
$('timelineYear').innerHTML='<option value="">Все годы</option>'+yearsInArchive.map(y=>'<option>'+y+'</option>').join('');
function restorePhotos(data){
 $('timelineYear').value='';$('order').value='new'
 restoreOption('timelineYear',data.year)
 restoreOption('order',data.order)
 $('albumSearch').value=typeof data.query==='string'?data.query:''
 showArchive()
}
restorePhotos(readView('photos'))
for(const id of ['timelineYear','albumSearch','order'])$(id).oninput=()=>showArchive(true);
$('clearAlbums').onclick=()=>{$('timelineYear').value='';$('albumSearch').value='';$('order').value='new';showArchive(true)};
$('previewAlbums').innerHTML=['n2','n9','v22'].map(id=>albumCard(photoAlbums.find(a=>a.id===id))).join('');
$('previewCount').textContent=summary(photoAlbums);
function picture(index,animate=allowMotion()){
 const a=currentAlbum,n=a.pics.length;
 frameNo=(index+n)%n;
 const key=a.pics[frameNo],img=new Image();
 if(animate)img.className='photoReveal'
 img.alt=a.title+', '+albumDate(a)+', снимок '+(frameNo+1);
 img.src='gallery/'+key+'.webp';img.draggable=false;
 $('photoStage').replaceChildren(img);
 $('position').textContent=(frameNo+1)+' / '+n;
 viewer.querySelectorAll('.turn').forEach(b=>b.disabled=n<2);
 const next=new Image();next.src='gallery/'+a.pics[(frameNo+1)%n]+'.webp';
}
function openAlbum(id){
 currentAlbum=photoAlbums.find(a=>a.id===id);if(!currentAlbum)return;
 $('albumName').textContent=currentAlbum.title;
 $('albumWhen').textContent=albumDate(currentAlbum);
 viewer.classList.toggle('motionOpen',allowMotion());picture(0,false);viewer.showModal();document.body.style.overflow='hidden';
}
document.addEventListener('click',event=>{
 if(event.target.closest('a'))return;
 const target=event.target.closest('.album')?.querySelector('[data-album]');if(target)openAlbum(target.dataset.album)
});
viewer.onclose=()=>{document.body.style.overflow='';$('photoStage').replaceChildren()};
viewer.onkeydown=e=>{if(e.key==='ArrowRight'||e.key==='ArrowLeft'){e.preventDefault();picture(frameNo+(e.key==='ArrowRight'?1:-1),false)}};
let touch;
viewer.addEventListener('touchstart',e=>{touch=e.touches[0]},{passive:true});
viewer.addEventListener('touchend',e=>{if(!touch)return;const dx=e.changedTouches[0].clientX-touch.clientX,dy=e.changedTouches[0].clientY-touch.clientY;if(Math.abs(dx)>50&&Math.abs(dx)>Math.abs(dy)*1.4)picture(frameNo+(dx<0?1:-1));touch=null},{passive:true});
$('photoPrev').onclick=()=>picture(frameNo-1);$('photoNext').onclick=()=>picture(frameNo+1);
const menuButton=$('menuToggle'),mainNav=$('mainNav')
function menuToggle(open){
 mainNav.classList.toggle('expanded',open)
 menuButton.setAttribute('aria-expanded',String(open))
 if(open)mainNav.querySelector('a').focus({preventScroll:true})
}
menuButton.onclick=()=>menuToggle(!mainNav.classList.contains('expanded'))
document.addEventListener('click',event=>{
 if(!event.target.closest('#menuToggle'))menuToggle(false)
})
document.addEventListener('focusin',event=>{
 if(event.target!==menuButton&&!mainNav.contains(event.target))menuToggle(false)
})
document.addEventListener('keydown',event=>{
 if(event.key==='Escape'&&mainNav.classList.contains('expanded')){
  menuToggle(false);menuButton.focus({preventScroll:true})
 }
})
matchMedia('(max-width:940px)').addEventListener('change',()=>menuToggle(false))
