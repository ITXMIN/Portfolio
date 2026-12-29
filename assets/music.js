(() => {
  const tracks=window.portfolioMusic
  if(!tracks?.length)return
  const audio=new Audio()
  audio.preload='none'
  audio.loop=tracks.length===1
  const bar=document.createElement('div')
  bar.id='soundbar'
  bar.role='group'
  bar.setAttribute('aria-label','背景音乐')
  const icon=path=>'<svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor" aria-hidden="true"><path d="'+path+'"/></svg>'
  const play=icon('M6 3L21 12 6 21Z'),pause=icon('M5 4h5v16H5zM14 4h5v16h-5z')
  bar.innerHTML='<span aria-live="polite"></span><button aria-label="上一首">'+icon('M5 5h2v14H5zM19 5L8 12l11 7z')+'</button><button></button><button aria-label="下一首">'+icon('M17 5h2v14h-2zM5 5l11 7-11 7z')+'</button>'
  const [title,prev,toggle,next]=bar.children
  const controls=document.createElement('div')
  controls.className='track-controls'
  controls.append(title,prev,toggle,next)
  const disc=document.createElement('button')
  disc.className='vinyl'
  disc.setAttribute('aria-label','展开音乐播放器')
  bar.append(disc,controls)
  let compact=true,timer,drag,position,settings,blockClick=false
  const clamp=(x,min,max)=>Math.max(min,Math.min(max,x))
  function place(){
    if(!settings)return
    const s=settings.musicSize/100
    const w=document.documentElement.clientWidth,h=innerHeight
    const point=compact && settings.musicDrag!==false && position
    bar.toggleAttribute('data-placed',!!point)
    const left=point && point.x<.5
    bar.style.flexDirection=compact&&!left?'row-reverse':'row'
    bar.style.transformOrigin=left?'left bottom':'right bottom'
    bar.style.left=bar.style.right='auto'
    const edge=left?'left':'right'
    const offset=point?Math.max(6,(left?point.x:1-point.x)*w-25*s):Math.min(settings.musicRight,w*.1)
    bar.style[edge]=offset+'px'
    bar.style.maxWidth=Math.min(w*.74,(w-offset-6)/s)+'px'
    bar.style.bottom=point?'max('+clamp((1-point.y)*h-25*s,6,h-50*s-6)+'px,env(safe-area-inset-bottom))':'max('+settings.musicBottom+'px,env(safe-area-inset-bottom))'
  }
  window.resetDiscPosition=()=>{position=null;place()}
  window.addEventListener('resize',place)
  disc.onpointerdown=e=>{
    if(!e.isPrimary||e.button!==0||settings?.musicDrag===false)return
    const r=disc.getBoundingClientRect()
    drag={id:e.pointerId,x:e.clientX,y:e.clientY,cx:r.left+r.width/2,cy:r.top+r.height/2}
    blockClick=false
    disc.setPointerCapture(e.pointerId)
  }
  disc.onpointermove=e=>{
    if(drag?.id!==e.pointerId)return
    const dx=e.clientX-drag.x,dy=e.clientY-drag.y
    if(!drag.moved && Math.hypot(dx,dy)<6)return
    drag.moved=true
    expand(false)
    position={x:clamp((drag.cx+dx)/document.documentElement.clientWidth,0,1),y:clamp((drag.cy+dy)/innerHeight,0,1)}
    place()
  }
  disc.onlostpointercapture=disc.onpointercancel=disc.onpointerup=e=>{
    if(drag?.id!==e.pointerId)return
    blockClick=drag.moved
    drag=null
  }
  function expand(open){
    clearTimeout(timer)
    bar.classList.toggle('expanded',open||!compact)
    controls.inert=compact&&!open
    disc.setAttribute('aria-expanded',String(open||!compact))
  }
  function collapse(){
    clearTimeout(timer)
    timer=setTimeout(()=>{if(!bar.matches(':has(:focus-visible)'))expand(false)},550)
  }
  bar.onpointerenter=e=>{if(!drag&&e.pointerType==='mouse')expand(true)}
  bar.onpointerleave=e=>{if(e.pointerType==='mouse')collapse()}
  bar.onfocusin=()=>expand(true)
  bar.onfocusout=e=>{if(!bar.contains(e.relatedTarget)&&!bar.matches(':hover'))collapse()}
  disc.onclick=e=>{if(blockClick&&e.detail){blockClick=false;e.stopPropagation();return}expand(true)}
  document.addEventListener('pointerdown',e=>{if(!bar.contains(e.target))expand(false)},true)
  bar.addEventListener('click',e=>{
    if(e.pointerType==='touch'||e.pointerType==='pen'){clearTimeout(timer);timer=setTimeout(()=>expand(false),4500)}
  })
  const detail=document.querySelector('#detail')
  function mount(){(detail.open?detail:document.body).append(bar)}
  mount()
  new MutationObserver(mount).observe(detail,{attributes:true,attributeFilter:['open']})
  const preferred=tracks.findIndex(file=>file.startsWith('816_sonata_no_14_in_c_sharp_minor_moonlight_op_27_no_2_-_iii_presto-'))
  let index=Math.max(0,preferred),started=false,auto=false
  function render(){
    bar.classList.toggle('playing',!audio.paused)
    toggle.innerHTML=audio.paused?play:pause
    toggle.setAttribute('aria-label',audio.paused?'播放音乐':'暂停音乐')
  }
  function start(){
    started=true
    audio.play().catch(e=>{
      if(e.name==='NotSupportedError')title.textContent='无法播放'
      render()
    })
  }
  function choose(step){
    index=(index+tracks.length+step)%tracks.length
    const name=index===preferred?'贝多芬 - 月光奏鸣曲 · 第三乐章':tracks[index].replace(/\.[^.]+$/,'')
    title.title=name
    title.textContent=name.split(' - ').pop()
    audio.src='Portfolio/音乐/'+encodeURIComponent(tracks[index])
    render()
  }
  choose(0)
  prev.disabled=next.disabled=tracks.length===1
  prev.onclick=()=>{choose(-1);start()}
  next.onclick=audio.onended=()=>{choose(1);start()}
  toggle.onclick=()=>audio.paused?start():audio.pause()
  audio.onplay=audio.onpause=render
  document.addEventListener('click',e=>{
    if(auto&&!started&&!bar.hidden&&!e.target.closest('#soundbar,#layout-panel,video'))start()
  })
  window.configureMusic=o=>{
    compact=o.musicCollapse!==false
    bar.classList.toggle('compact',compact)
    expand(false)
    bar.hidden=!o.musicEnabled
    if(bar.hidden)audio.pause()
    auto=o.musicAuto
    audio.volume=o.musicVolume/100
    if(settings&&(settings.musicRight!==o.musicRight||settings.musicBottom!==o.musicBottom))position=null
    settings=o
    disc.style.touchAction=o.musicDrag===false?'auto':'none'
    disc.style.cursor=o.musicDrag===false?'pointer':'grab'
    disc.title=o.musicDrag===false?'展开音乐播放器':'拖动唱片调整位置，轻点展开'
    place()

    bar.style.transform='scale('+o.musicSize/100+')'
  }
})()
