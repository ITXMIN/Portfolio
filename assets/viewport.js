// The animation loop advances controls and animation time on every browser
// tick. Gate only actual WebGL draws, carrying fractional frame time forward.
window.portfolioViewport=function(mv,scene,invalidate){
  const root=mv.closest('.viewer')
  const panel=root?.querySelector('.scene-tree')
  if(!panel)return
  const lab=root.classList.contains('material-studio')
  const monitor=document.createElement('div')
  monitor.className='viewer-monitor'
  monitor.innerHTML=`<span class="hdr-loading" role="status">HDR 加载中</span>
    <button type="button" class="hdr-retry">HDR 未加载 · 重试</button>
    <div class="view-stats" hidden>
      <div><strong></strong><span></span></div>
      <div><span></span><span></span></div>
    </div>`
  monitor.querySelector('button').onclick=()=>mv.retryEnvironment?.()
  const stats=monitor.querySelector('.view-stats')
  const [fps,size,calls,triangles]=stats.querySelectorAll('strong,span')
  mv.parentElement.append(monitor)
  // Sample the model's main render, including its glass passes. The scene
  // callback runs before optional fullscreen effects reset renderer.info.
  const previous=scene.onAfterRender
  const viewport=new window.ModelViewerElement.portfolioThree.Vector4()
  const number=new Intl.NumberFormat('en-US')
  let frames=0,since=0,last=0,idleTimer,qualityTimer,adaptive=false
  let drawCount=0,triangleCount=0
  function publish(){
    size.textContent=viewport.z+' × '+viewport.w
    calls.textContent='绘制 '+number.format(drawCount)
    triangles.textContent='三角形 '+number.format(triangleCount)
  }
  function idle(){
    if(performance.now()-last<500){
      idleTimer=setTimeout(idle,510-(performance.now()-last))
      return
    }
    idleTimer=0
    fps.textContent='静止'
    publish()
    frames=since=0
  }
  function after(renderer,world,camera,...rest){
    previous.call(this,renderer,world,camera,...rest)
    if(stats.hidden||camera!==scene.camera||world.overrideMaterial)return
    const now=performance.now()
    last=now
    renderer.getCurrentViewport(viewport)
    drawCount=renderer.info.render.calls
    triangleCount=renderer.info.render.triangles
    if(!idleTimer)idleTimer=setTimeout(idle,520)
    const dt=now-since
    if(since)frames++
    if(since && dt<350)return
    fps.textContent=since?Math.round(1000*frames/dt)+' FPS':'采样中'
    frames=0
    since=now
    publish()
  }
  scene.onAfterRender=after
  function fullQuality(){
    clearTimeout(qualityTimer)
    if(!scene.portfolioInteracting)return
    delete scene.portfolioInteracting
    scene.queueRender()
  }
  function motion(){
    if(!adaptive)return
    scene.portfolioInteracting=true
    clearTimeout(qualityTimer)
    qualityTimer=setTimeout(fullQuality,220)
  }
  // Only user input gets the optional resolution reduction. Animation,
  // turntable rotation, focus presets and a stationary pointer stay sharp.
  function drag(e){if(e.buttons)motion()}
  mv.addEventListener('pointermove',drag,{passive:true,capture:true})
  const ctl=mv[Object.getOwnPropertySymbols(mv).find(k=>k.description==='controls')]
  const damper=ctl?.radiusDamper, step=damper?.update
  if(step){
    // Time-based damping stays consistent across refresh rates. A shorter
    // angular response keeps rotation close to the cursor, even at 60 Hz.
    ctl.thetaDamper.setDecayTime(30)
    ctl.phiDamper.setDecayTime(30)
    damper.setDecayTime(48)
    damper.update=function(r,goal,dt){return step.call(this,r,goal,dt,Math.max(.00001,goal))}
  }
  function wheel(e){
    if(!mv.loaded||!mv.cameraControls||mv.disableZoom||!e.deltaY||!damper||!ctl.goalSpherical)return
    e.preventDefault()
    e.stopPropagation()
    motion()
    const dy=e.deltaY*(e.deltaMode===1?16:e.deltaMode===2?mv.clientHeight:1)
    const delta=Math.max(-.36,Math.min(.36,dy*(e.ctrlKey ? .006 : .00135)))
    const r=ctl.spherical.radius, goal=ctl.goalSpherical.radius
    // Reversing the wheel cancels the unfinished distance immediately.
    if((goal-r)*delta<0 || damper.velocity*delta<0){
      damper.velocity=0
      ctl.setOrbit(undefined,undefined,r)
    }
    ctl.changeSource='user-interaction'
    if(lab)ctl.setOrbit(undefined,undefined,ctl.goalSpherical.radius*Math.exp(delta))
    else ctl.userAdjustOrbit(0,0,delta)
    ctl.dispatchEvent({type:'user-interaction'})
  }
  mv.addEventListener('wheel',wheel,{capture:true,passive:false})
  let interval=0,next=0
  function frame(time){
    if(time+.45<next)return false
    if(time-next>=interval)next=time
    next+=interval
    return true
  }
  scene.portfolioFrame=frame
  panel.innerHTML=`
    <div class="scene-head"><strong>场景结构</strong><span></span><button type="button" data-action="restore">还原</button></div>
    <div class="scene-filter"><input type="search" placeholder="筛选名称…" aria-label="筛选场景名称">
      <button type="button" data-action="show">全显</button><button type="button" data-action="hide">全隐</button></div>
    <div class="scene-list" role="group" aria-label="模型节点"></div>
    <small class="scene-empty" hidden>未找到匹配的节点</small>`
  const list=panel.querySelector('.scene-list'), count=panel.querySelector('.scene-head span')
  const search=panel.querySelector('input'), empty=panel.querySelector('.scene-empty')
  const nodes=[]
  const eye='<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M1.7 10Q10-2 18.3 10Q10 22 1.7 10Z"/><circle cx="10" cy="10" r="2.6"/><path d="M3 3L17 17"/></svg>'
  function visit(obj,parent,depth){
    if(scene.bakedShadows?.has(obj))return
    const name=obj.name||obj.material?.name||obj.type+' '+(nodes.length+1)
    const type=obj.isSkinnedMesh?'SKIN':obj.isMesh?'MESH':obj.isBone?'BONE':obj.type
    const row=document.createElement('div')
    row.className='scene-row'
    row.style.setProperty('--indent',Math.min(depth,6)*11+'px')
    row.innerHTML='<button type="button" class="scene-fold">›</button><button type="button" class="scene-eye">'+eye+'<span></span><small></small></button>'
    const [fold,button]=row.children
    button.querySelector('span').textContent=name
    button.querySelector('small').textContent=type
    const item={obj,parent,name,row,fold,button,original:obj.visible,collapsed:false,index:nodes.length}
    nodes.push(item)
    list.append(row)
    for(const child of obj.children)visit(child,item,depth+1)
    item.end=nodes.length
    if(item.end===item.index+1)fold.hidden=true
    fold.onclick=()=>{item.collapsed=!item.collapsed;refresh()}
    button.onclick=()=>{
      const show=!item.visible
      if(show){
        reveal(item)
        if(item.end>item.index+1 && !nodes.slice(item.index+1,item.end).some(n=>n.obj.visible))
          for(let i=item.index+1;i<item.end;i++)nodes[i].obj.visible=true
      }else obj.visible=false
      for(const n of nodes)n.row.classList.toggle('current',n===item)
      changed()
    }
  }
  function reveal(item){for(let n=item;n;n=n.parent)n.obj.visible=true}
  for(const child of scene.model.children)visit(child,null,0)
  function refresh(){
    const term=search.value.trim().toLowerCase()
    let matches=0
    for(const n of nodes){
      const {obj,name,parent,row,button,fold}=n
      n.visible=obj.visible&&(!parent||parent.visible)
      n.match=!term||name.toLowerCase().includes(term)
      if(n.match)matches++
      row.hidden=term?!n.match:!!(parent&&(parent.collapsed||parent.row.hidden))
      fold.disabled=!!term
      fold.setAttribute('aria-expanded',String(!n.collapsed))
      fold.setAttribute('aria-label',(n.collapsed?'展开 ':'折叠 ')+name)
      button.setAttribute('aria-pressed',String(n.visible))
      button.title=(n.visible?'隐藏 ':'显示 ')+name
      button.setAttribute('aria-label',button.title)
    }
    count.textContent=term?matches+' / '+nodes.length:nodes.length
    empty.hidden=!!matches
    for(const b of panel.querySelectorAll('.scene-filter button')){
      b.disabled=!matches
      b.title=(b.dataset.action==='show'?'显示':'隐藏')+(term?'匹配项及子节点':'全部节点')
    }
  }
  function changed(){
    refresh()
    if(scene.shadow)scene.shadow.needsUpdate=true
    invalidate()
    scene.queueRender()
  }
  for(const b of panel.querySelectorAll('[data-action]'))b.onclick=()=>{
    const action=b.dataset.action
    if(action==='restore'){
      search.value=''
      for(const n of nodes){n.obj.visible=n.original;n.collapsed=false;n.row.classList.remove('current')}
    }else{
      const show=action==='show'
      for(let i=0;i<nodes.length;){
        const item=nodes[i]
        if(!item.match){i++;continue}
        if(show)reveal(item)
        while(i<item.end)nodes[i++].obj.visible=show
      }
    }
    changed()
  }
  search.oninput=refresh
  panel.onkeydown=e=>{if(e.key!=='Escape')e.stopPropagation()}
  refresh()
  return {
    update(v){
      adaptive=!!v.adaptiveQuality
      if(!adaptive)fullQuality()
      if(stats.hidden!==!v.showStats){
        stats.hidden=!v.showStats
        since=frames=0
        clearTimeout(idleTimer)
        idleTimer=0
        scene.queueRender()
      }
      const hz=[60,90,120,144,165,240].includes(+v.frameRate)?+v.frameRate:240
      if(interval!==1000/hz){interval=1000/hz;next=0}
    },
    dispose(){
      mv.removeEventListener('wheel',wheel,true)
      mv.removeEventListener('pointermove',drag,true)
      if(step)damper.update=step
      clearTimeout(idleTimer)
      clearTimeout(qualityTimer)
      delete scene.portfolioInteracting
      if(scene.onAfterRender===after)scene.onAfterRender=previous
      monitor.remove()
      if(scene.portfolioFrame===frame)delete scene.portfolioFrame
      for(const n of nodes)n.obj.visible=n.original
      if(panel.contains(list))panel.replaceChildren()
    }
  }
}
