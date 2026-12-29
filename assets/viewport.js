// The animation loop advances controls and animation time on every browser
// tick. Gate only actual WebGL draws, carrying fractional frame time forward.
window.portfolioViewport=function(mv,scene,invalidate){
  const root=mv.closest('.viewer')
  const panel=root?.querySelector('.scene-tree')
  if(!panel)return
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
      const hz=[60,90,120,144,165,240].includes(+v.frameRate)?+v.frameRate:240
      if(interval!==1000/hz){interval=1000/hz;next=0}
    },
    dispose(){
      if(scene.portfolioFrame===frame)delete scene.portfolioFrame
      for(const n of nodes)n.obj.visible=n.original
      if(panel.contains(list))panel.replaceChildren()
    }
  }
}
