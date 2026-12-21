(() => {
  const panel=document.querySelector('#layout-panel')
  const grid=document.querySelector('#grid')
  const fibers=document.querySelector('.ghost-fibers')
  const squares=document.querySelector('.shape-grid')
  const storage='mika.works.effects.v1'
  const drawer=document.createElement('details')
  drawer.id='works-effects'
  drawer.innerHTML='<summary>作品分类动效</summary>'
  panel.querySelector('p').before(drawer)
  const inputs=[]
  function field(name,title,value,spec,group=drawer){
    const label=document.createElement('label')
    label.textContent=title
    const input=document.createElement(spec && !Array.isArray(spec)?'select':'input')
    input.name=name
    label.append(input)
    if(Array.isArray(spec)){
      input.type='range'
      ;[input.min,input.max,input.step]=spec
      label.append(document.createElement('output'))
    }else if(spec){
      for(const [id,text] of Object.entries(spec))input.add(new Option(text,id))
    }else input.type=typeof value==='boolean'?'checkbox':'color'
    inputs.push({input,value})
    group.append(label)
  }
  const randomSeed=()=>Math.floor(Math.random()*4294967296)
  let seed=0,layoutSeed=0
  field('randomLayout','打开随机',true)
  const mix=document.createElement('button')
  mix.textContent='随机排版'
  mix.style.width='100%'
  mix.onclick=()=>{layoutSeed=randomSeed();seed=randomSeed();apply(true)}
  drawer.append(mix)
  field('hoverZoom','悬停放大',6,[0,12,1])
  field('spacing','卡片间距',75,[0,100,1])
  field('centerZoom','点击居中放大',true)
  const music=document.createElement('details')
  music.id='music-settings'
  music.innerHTML='<summary>背景音乐</summary>'
  drawer.after(music)
  field('musicEnabled','显示播放器',true,null,music)
  field('musicCollapse','自动收成唱片',true,null,music)
  field('musicDrag','允许拖动唱片',true,null,music)
  const resetDisc=document.createElement('button')
  resetDisc.type='button'
  resetDisc.textContent='重置唱片位置'
  resetDisc.onclick=()=>window.resetDiscPosition?.()
  music.append(resetDisc)
  field('musicAuto','首次互动播放',true,null,music)
  field('musicVolume','音乐音量',22,[0,100,1],music)
  field('musicSize','播放器大小',100,[75,120,1],music)
  field('musicRight','右侧距离',24,[0,100,1],music)
  field('musicBottom','底部距离',24,[0,120,1],music)
  const mediaSettings=document.createElement('details')
  mediaSettings.id='media-settings'
  mediaSettings.innerHTML='<summary>视频与摄影排版</summary>'
  music.after(mediaSettings)
  field('videoHeight','视频最大高度',76,[40,100,1],mediaSettings)
  field('photoGap','照片间距',22,[0,60,1],mediaSettings)
  field('restAngle','初始倾斜',7,[0,12,1])
  const shuffle=document.createElement('button')
  shuffle.textContent='随机换一组角度'
  shuffle.id='shuffle-angles'
  drawer.append(shuffle)
  shuffle.onclick=()=>{seed=Math.floor(Math.random()*1e6);apply(true)}
  field('tilt','鼠标倾斜',11,[0,14,1])
  field('drift','漂浮幅度',8,[0,16,1])
  field('period','漂浮周期',7,[3,15,.5])
  field('mode','背景','fibers',{fibers:'光纤 · GhostFibers',grid:'透视网格',off:'关闭'})
  field('aboutShade','介绍遮罩',35,[0,100,1])
  field('glowColor','光纤颜色','#8b5cf6')
  field('fiberStyle','线条样式','dots',{dots:'点状',dashes:'短线',lines:'连续线'})
  field('brightness','亮度',1,[0,2,.05])
  field('glow','辉光',.8,[0,2,.05])
  field('layers','层数',3,[1,3,1])
  field('threads','每层线数',72,[6,180,1])
  field('twist','扭转',1.2,[0,4,.1])
  field('depthOfField','景深',.85,[0,2,.05])
  field('speed','速度',.5,[0,2,.05])
  field('scale','缩放',1,[.3,3,.1])
  field('rotation','旋转',18,[-180,180,1])
  field('hoverEffect','悬停效果','focus',{focus:'聚焦',part:'分开',none:'无'})
  field('mouseInteraction','鼠标互动',true)
  field('paused','暂停动画',false)
  const actions=document.createElement('div')
  actions.className='panel-actions'
  actions.innerHTML='<button>重置动效</button><button>查看作品区</button>'
  drawer.append(actions)
  actions.firstChild.onclick=()=>load(window.siteDefaults.worksEffects,true)
  actions.lastChild.onclick=()=>document.querySelector('#works').scrollIntoView()
  let update, near=false, gridLoaded=false
  function apply(save){
    const options={seed,layoutSeed}
    for(const {input} of inputs){
      const key=input.name
      const value=options[key]=input.type==='range'?input.valueAsNumber:input.type==='checkbox'?input.checked:input.value
      if(input.parentNode.parentNode===mediaSettings){
        input.nextSibling.value=value+(key==='videoHeight'?'%':'px')
        continue
      }
      if(key.startsWith('music')){
        if(input.type==='range')input.nextSibling.value=value+(['musicRight','musicBottom'].includes(key)?'px':'%')
        continue
      }
      if(input.type==='range')input.nextSibling.value=value+({hoverZoom:'%',spacing:'%',restAngle:'°',tilt:'°',rotation:'°',drift:'px',period:'s',aboutShade:'%'}[key]||'')
      input.parentNode.hidden=key==='aboutShade'?options.mode==='off':!['mode','tilt','restAngle','randomLayout','spacing','hoverZoom','centerZoom','drift','period'].includes(key)&&options.mode!=='fibers'
    }
    const rearrange=window.worksEffects?.layoutSeed!==layoutSeed
    window.worksEffects=options
    window.configureMusic?.(options)
    document.documentElement.style.setProperty('--video-height',options.videoHeight+'svh')
    document.documentElement.style.setProperty('--photo-gap',options.photoGap+'px')
    document.querySelector('#about').style.setProperty('--about-shade',options.aboutShade/100)
    grid.classList.toggle('floating',options.drift>0)
    grid.style.setProperty('--drift',options.drift+'px')
    grid.style.setProperty('--period',options.period+'s')
    grid.style.setProperty('--hover-scale',1+options.hoverZoom/100)
    grid.style.setProperty('--spread',options.spacing/100)
    grid.classList.toggle('angled',options.restAngle>0)
    shuffle.disabled=!options.restAngle
    if(rearrange)arrangeWorks(grid)
    else setWorkAngles(grid)
    if(save)try{previewStore.setItem(storage,JSON.stringify(options))}catch{}
    grid.classList.toggle('tiltable',options.tilt>0)
    fibers.hidden=options.mode!=='fibers'
    squares.hidden=options.mode!=='grid'
    if(!squares.hidden && !gridLoaded){
      gridLoaded=true
      const script=document.createElement('script')
      script.src='assets/shape-grid.js'
      document.head.append(script)
    }
    if(near && !fibers.hidden){
      if(update)update(options)
      else {
        update=window.mountGhostFibers(fibers,options)
        if(!update){
          fibers.classList.add('static-fibers')
          update=()=>{}
        }
      }
      fibers.style.setProperty('--fiber-color',options.glowColor)
    }
  }
  function load(data,save){
    const random=data?.randomLayout!==false
    seed=random?randomSeed():Number(data?.seed)||0
    layoutSeed=random?randomSeed():Number(data?.layoutSeed)||0
    for(const {input,value} of inputs){
      const raw=data?.[input.name]??value
      if(input.type==='checkbox')input.checked=raw
      else {input.value=raw;if(input.value==='')input.value=value}
    }
    apply(save)
  }
  let saved
  try{saved=JSON.parse(previewStore.getItem(storage))}catch{}
  load(saved||window.siteDefaults.worksEffects,false)
  mediaSettings.oninput=music.oninput=drawer.oninput=()=>apply(true)
  music.ontoggle=()=>{if(music.open)music.scrollIntoView({block:'nearest'})}
  drawer.ontoggle=()=>{
    if(drawer.open){
      panel.style.top=Math.max(8,Math.min(panel.offsetTop,innerHeight-panel.offsetHeight-12))+'px'
      panel.scrollTop+=drawer.getBoundingClientRect().top-panel.getBoundingClientRect().top-8
    }
  }
  const observer=new IntersectionObserver(([entry])=>{
    near=entry.isIntersecting
    if(near)apply(false)
  })
  observer.observe(document.querySelector('.grid-backdrop'))
  const motion=matchMedia('(hover:hover) and (prefers-reduced-motion:no-preference)')
  grid.addEventListener('pointermove',e=>{
    const card=e.target.closest('.tile')
    if(!card||!motion.matches||!window.worksEffects.tilt||e.pointerType==='touch'||card.classList.contains('part-picked'))return
    tiltCard(card,e,window.worksEffects.tilt)
  },{passive:true})
  window.addEventListener('defaults-saved',()=>{try{previewStore.removeItem(storage)}catch{}})
})()
