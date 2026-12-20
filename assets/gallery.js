const narrowWorks=matchMedia('(max-width:700px), (max-aspect-ratio:4/5)')
const mediumWorks=matchMedia('(max-width:990px)')
// Use the project ID so filtering and resizing never reshuffle the artwork.
function setWorkAngles(grid){
  const {seed,restAngle}=window.worksEffects||{}
  if(!restAngle)return
  const limit=restAngle*(narrowWorks.matches ? .56 : 1)
  for(const card of grid.children){
    let n=(seed+Number(card.dataset.project)*2654435761)>>>0
    function random(){
      n=(Math.imul(n,1664525)+1013904223)>>>0
      return n/4294967296
    }
    const signed=()=> (random()<.5?-1:1)*(.4+.6*random())
    card.style.setProperty('--pitch',signed()*limit*.72+'deg')
    card.style.setProperty('--yaw',signed()*limit+'deg')
    card.style.setProperty('--roll',signed()*limit*.38+'deg')
  }
}
async function focusWork(card,openWork){
  const grid=card.parentElement
  if(grid.classList.contains('centering'))return
  if(!window.worksEffects?.centerZoom||matchMedia('(prefers-reduced-motion:reduce)').matches)return openWork()
  const r=card.getBoundingClientRect()
  const scale=Math.min(2.2,innerWidth*.88/r.width,innerHeight*.8/r.height)
  const x=(innerWidth-r.width)/2-r.left,y=(innerHeight-r.height)/2-r.top
  const start=getComputedStyle(card).transform
  const base=start==='none'?'':start
  const hash=location.hash
  grid.classList.add('centering')
  card.classList.add('center-target')
  const zoom=card.animate([{transform:start},{transform:`translate(${x}px,${y}px) scale(${scale}) ${base}`}],
    {duration:480,easing:'cubic-bezier(.22,.72,.18,1)',fill:'forwards'})
  try{
    await zoom.finished
    if(card.isConnected&&location.hash===hash)openWork()
  }finally{
    zoom.cancel()
    card.classList.remove('center-target')
    grid.classList.remove('centering')
  }
}
function arrangeWorks(grid){
  const cards=Array.from(grid.children)
  const compact=narrowWorks.matches
  const rhythm=compact?[1,2,1,2,2]:mediumWorks.matches?[2,3,2,1]:[3,2,4,2,3]
  let state=window.worksEffects?.layoutSeed||0
  const randomized=state!==0
  const random=()=>{
    state=(Math.imul(1664525,state)+1013904223)>>>0
    return state/4294967296
  }
  if(randomized){
    for(let i=rhythm.length-1;i>0;i--){
      const j=Math.floor(random()*(i+1))
      ;[rhythm[i],rhythm[j]]=[rhythm[j],rhythm[i]]
    }
  }
  // Each tuple specifies the starting track, width, aspect ratio and vertical inset.
  const sets={
    1:[[[2,20,2.16,0]],[[4,20,2.1,0]]],
    2:[[[1,13,1.65,0],[16,9,1.1,5]],[[2,9,1.18,3],[13,12,1.56,0]]],
    3:[[[1,10,1.65,0],[12,5,.79,5],[18,7,1.27,1]],[[1,6,1.03,5],[8,9,1.45,0],[18,7,1.15,3]]],
    4:[[[1,5,.92,1],[7,6,1.34,6],[14,5,.86,0],[20,5,1.06,4]]]
  }
  let n=0,row=0
  while(n<cards.length){
    const left=cards.length-n
    let count=Math.min(left,rhythm[row%rhythm.length])
    if(!compact&&left===4&&count===3)count=randomized?2:1
    const layouts=sets[count]
    const specs=layouts[randomized?Math.floor(random()*layouts.length):(row%5>=3?1:0)%layouts.length]
    const flip=randomized&&random()<.5
    for(let i=0;i<count;i++){
      const card=cards[n++]
      // Vary the rhythm without changing the layout's random sequence.
      const phase=(Number(card.dataset.project)*.61803399+n*.37)%1
      card.style.setProperty('--phase',-phase)
      card.style.setProperty('--tempo',.86+.32*((n*.4142)%1))
      card.style.setProperty('--sway',n%2?1:-1)
      const slot=flip?count-1-i:i
      let [start,width,ratio,inset]=specs[slot]
      if(compact){
        if(count===1){start=row%3===0?1:2;width=row%3===0?24:22;ratio=1.5;inset=0}
        else {start=slot?14:1;width=slot?11:12;ratio=slot?.94:1.13;inset=slot?6:0}
      }
      if(flip)start=26-start-width
      if(randomized){
        ratio*=.89+random()*.22
        inset=count===1?0:Math.round(inset*.55+random()*3)
      }
      if(card.querySelector('.keyboard-cover'))ratio=16/9
      card.style.gridColumn=start+' / span '+width
      card.style.setProperty('--tracks',width)
      card.style.gridRow=row+1
      card.style.aspectRatio=ratio
      card.style.marginTop=inset+'cqw'
    }
    row++
  }
  setWorkAngles(grid)
}
for(const query of [narrowWorks,mediumWorks])query.addEventListener('change',()=>arrangeWorks(document.querySelector('#grid')))

addEventListener('DOMContentLoaded',()=>{
  const box=document.createElement('dialog')
  box.id='image-view'
  box.setAttribute('aria-label','作品大图')
  box.innerHTML=`<div class="image-stage"></div>
    <div class="image-controls">
      <button class="image-close" aria-label="关闭大图">×</button>
      <button class="image-prev" aria-label="上一张"><svg aria-hidden="true" viewBox="0 0 24 24"><path d="M15 5 8 12l7 7"/></svg></button>
      <button class="image-next" aria-label="下一张"><svg aria-hidden="true" viewBox="0 0 24 24"><path d="m9 5 7 7-7 7"/></svg></button>
      <span aria-live="polite"></span>
    </div>`
  document.body.append(box)
  const stage=box.querySelector('.image-stage')
  const controls=box.querySelector('.image-controls')
  const prev=box.querySelector('.image-prev'),next=box.querySelector('.image-next')
  const count=box.querySelector('span')
  let slides=[],index=0,start=null,zoomed=false
  // Pin the controls to the visible portion of the picture, including when zoomed.
  function positionControls(){
    const picture=stage.firstElementChild
    if(!box.open||!picture)return
    const r=picture.getBoundingClientRect()
    const left=Math.max(0,r.left),top=Math.max(0,r.top)
    const width=Math.min(stage.clientWidth,r.right)-left
    const height=Math.min(stage.clientHeight,r.bottom)-top
    controls.hidden=width<1||height<1
    Object.assign(controls.style,{left:left+'px',top:top+'px',width:width+'px',height:height+'px'})
  }
  const bounds=new ResizeObserver(positionControls)
  bounds.observe(stage)
  stage.addEventListener('scroll',positionControls,{passive:true})
  function resize(on,event){
    const picture=stage.firstElementChild
    const before=picture?.getBoundingClientRect()
    zoomed=on
    stage.classList.toggle('enlarged',on)
    if(on&&before?.width&&before.height){
      const after=picture.getBoundingClientRect()
      const x=event?.clientX??before.left+before.width/2
      const y=event?.clientY??before.top+before.height/2
      stage.scrollLeft+=after.left+(x-before.left)*after.width/before.width-x
      stage.scrollTop+=after.top+(y-before.top)*after.height/before.height-y
    }else stage.scrollTo(0,0)
    positionControls()
  }
  function display(i){
    index=(i+slides.length)%slides.length
    const item=slides[index]
    if(stage.firstElementChild)bounds.unobserve(stage.firstElementChild)
    stage.replaceChildren()
    controls.hidden=true
    resize(false)
    if(item.src){
      const image=new Image()
      image.alt=item.label
      image.decoding='async'
      image.onerror=()=>{if(item.preview&&image.src!==item.preview)image.src=item.preview}
      image.src=item.src
      stage.append(image)
    }else{
      const frame=document.createElement('div')
      frame.className='sprite-view'
      frame.style.backgroundImage='url(assets/web/'+item.sheet+'.webp)'
      frame.style.backgroundPosition=(item.id%3*50)+'% '+(Math.floor(item.id/3)*50)+'%'
      frame.setAttribute('role','img')
      frame.setAttribute('aria-label',item.label)
      stage.append(frame)
    }
    count.textContent=(index+1)+' / '+slides.length
    prev.hidden=next.hidden=count.hidden=slides.length<2
    bounds.observe(stage.firstElementChild)
    positionControls()
  }
  function openAt(items,i){
    slides=items
    display(i)
    box.showModal()
    positionControls()
  }
  function standard(){
    openAt(galleries[+detail.dataset.project],activeShot)
  }
  document.querySelector('#about-art').onclick=event=>{
    const img=event.currentTarget.querySelector('img')
    openAt([{src:img.src,label:img.alt}],0)
  }
  detail.addEventListener('click',event=>{
    const el=event.target.closest('#art,#original,#feature figure a')
    if(!el||event.defaultPrevented)return
    event.preventDefault()
    if(!el.closest('figure'))return standard()
    const items=new Map()
    for(const link of detail.querySelectorAll('#feature figure a')){
      const img=link.querySelector('img')
      if(img)items.set(link.href,{src:link.href,preview:img.src,label:img.alt})
    }
    openAt([...items.values()],[...items.keys()].indexOf(el.href))
  })
  document.querySelector('#art').onkeydown=e=>{
    if(e.key==='Enter'||e.key===' '){e.preventDefault();standard()}
  }
  prev.onclick=()=>display(index-1)
  next.onclick=()=>display(index+1)
  box.querySelector('.image-close').onclick=()=>box.close()
  box.onkeydown=e=>{
    if(e.key==='ArrowLeft'||e.key==='ArrowRight'){
      e.preventDefault()
      display(index+(e.key==='ArrowLeft'?-1:1))
    }
  }
  stage.onclick=e=>{if(e.target===stage)box.close();else resize(!zoomed,e)}
  stage.ontouchstart=e=>{start=!zoomed&&e.touches.length===1?e.touches[0]:null}
  stage.ontouchend=e=>{
    if(!start)return
    const dx=e.changedTouches[0].clientX-start.clientX,dy=e.changedTouches[0].clientY-start.clientY
    if(Math.abs(dx)>48&&Math.abs(dx)>1.4*Math.abs(dy)){e.preventDefault();display(index+(dx>0?-1:1))}
    start=null
  }
  box.onclose=()=>{
    if(stage.firstElementChild)bounds.unobserve(stage.firstElementChild)
    slides=[];stage.replaceChildren()
  }
})
