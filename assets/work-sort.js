/* Project order lives in parts so it follows the existing draft and save flow. */
window.installWorkOrder=function({parts,commit}){
 const button=document.querySelector('#sort-work')
 const modal=document.createElement('dialog')
 modal.id='work-sort'
 modal.setAttribute('aria-labelledby','sort-title')
 modal.innerHTML=`
  <header><div><strong id="sort-title">重新排序</strong><small></small></div><button aria-label="关闭" data-close>×</button></header>
  <p>拖动左侧手柄，或用右侧按钮上下移动。电脑和手机共用顺序。</p>
  <div class="sort-list"></div>
  <footer><button data-reset>恢复原顺序</button><button data-close>取消</button><button data-apply>确定</button></footer>`
 document.body.append(modal)
 const list=modal.querySelector('.sort-list')
 const originals=new Map()
 const feature=document.querySelector('#feature'),standard=document.querySelector('.case-layout')
 let current,editing,drag,frame,active
 // Omit the assets/ prefix: the release builder treats asset URLs in defaults as files to publish.
 const pictureId=src=>'pic:'+String(src).replace(/^assets\//,'')
 const imageKey=fig=>fig.querySelector('a')?.getAttribute('href')||fig.querySelector('img')?.getAttribute('src')
 const keyFor=id=>'order:work'+id
 const visible=item=>!item.el?.matches('.empty-video,#project-media:has(.empty-model),.motion-intro:has(.story:empty)')
 function sorted(items,keys){
   if(!Array.isArray(keys))return items.slice()
   const rank=new Map(keys.map((k,i)=>[k,i]))
   return items.slice().sort((a,b)=>(rank.get(a.key)??Infinity)-(rank.get(b.key)??Infinity))
 }
 function photoItems(figures){
   const seen=new Map()
   return figures.map((el,i)=>{
     const src=imageKey(el),n=seen.get(src)||0
     seen.set(src,n+1)
     return {key:pictureId(src)+':'+n,el,src:el.querySelector('img').getAttribute('src'),label:'图片 '+(i+1),photo:true}
   })
 }
 function prepare(){
   const id=+detail.dataset.project, product=feature.hidden
   const video=document.querySelector('#project-video'),model=document.querySelector('#project-media')
   const original=[],config=parts[keyFor(id)]||{}
   const group=(key,el,label)=>original.push({key,el,label})
   const media=el=>group(el===video?'video':'model',el,el===video?'视频':'3D 模型')
   // Keep the part editor's identifiers independent of the visual order.
   feature.querySelectorAll('figure').forEach((el,i)=>el.dataset.originalIndex=i)
   feature.querySelectorAll('[data-mq],h3,figcaption').forEach((el,i)=>el.dataset.originalCaption=i)
   if(product){
     if(!originals.has(id))originals.set(id,galleries[id].slice())
     group('intro',standard,'作品标题与说明')
     originals.get(id).forEach((shot,i)=>original.push({key:pictureId(shot.src||i),shot,photo:true,src:shot.thumb||shot.src,label:shot.label||'图片 '+(i+1)}))
     media(video);media(model)
   }else{
     const counts=new Map()
     for(const el of [...feature.children]){
       if(el===video||el===model){media(el);continue}
       if(el.matches('.album,.photo-series,.strip')){
         original.push(...photoItems([...el.querySelectorAll('figure')]))
         continue
       }
       const type=el.classList[0]||el.tagName, index=counts.get(type)||0
       counts.set(type,index+1)
       const label=(el.matches('.mq-scenes')?'场景展示':el.querySelector('h2,h3')?.textContent)||({ 'mq-scenes':'场景展示','mq-goods':'周边展示','mq-profile':'角色介绍' }[type]||'图文组合')
       group(type+index,el,label)
       const figs=[...el.querySelectorAll('figure')]
       if(figs.length>1)original.at(-1).children=photoItems(figs)
     }
   }
   current={id,original,product,video,model}
   const rows=sorted(original,config.order)
   if(product){
     const shots=rows.filter(r=>r.photo)
     const sequence=shots.map(r=>r.shot)
     if(sequence.some((s,i)=>s!==galleries[id][i])){
       galleries[id]=sequence
       gallery(id,projects[id][0])
     }
   }
   if(!config.order?.length)return
   for(const r of rows){
     if(!r.children||!config.groups?.[r.key])continue
     const slots=r.children.map(c=>{const slot=document.createComment('photo');c.el.replaceWith(slot);return slot})
     sorted(r.children,config.groups[r.key]).forEach((c,i)=>slots[i].replaceWith(c.el))
   }
   if(product){
     // Keep the normal slider when the text and images are still together.
     const used=rows.filter(visible),start=used.findIndex(r=>r.key==='intro')
     const contiguous=used.slice(start+1,start+1+galleries[id].length).filter(r=>r.photo).length===galleries[id].length
     if(contiguous){
       const end=standard.parentNode.querySelector('.case-foot')
       for(const r of rows)if(!r.photo)end.before(r.el)
       return
     }
     standard.classList.add('sort-intro')
     feature.hidden=false
     feature.className='library'
     for(const r of rows.filter(r=>r.photo)){
       const fig=document.createElement('figure'),a=document.createElement('a'),img=new Image()
       img.loading='lazy';img.alt=r.label;img.src=a.href=r.shot.src
       a.append(img);fig.append(a);r.el=fig
       fig.dataset.originalIndex=originals.get(id).indexOf(r.shot)
     }
   }
   const album=feature.querySelector('.album,.photo-series,.strip')
   const layout=album?.className||'album'
   const capacities=[...feature.querySelectorAll('.photo-row')].map(row=>row.children.length)
   album?.remove()
   let grid,row,line=0
   for(const item of rows){
     if(!item.photo){
       if(item.el===standard){
         // Leave the persistent product layout outside the disposable feature.
         const block=document.createElement('div')
         block.className='sort-copy'
         block.append(standard.lastElementChild)
         feature.append(block)
         standard.hidden=true
       }else feature.append(item.el)
       if(visible(item))grid=null
       continue
     }
     if(!grid){
       grid=document.createElement('div');grid.className=layout+' sorted-grid'
       feature.append(grid);row=null
     }
     if(capacities.length){
       if(!row||row.children.length>=capacities[line-1]){
         row=document.createElement('div');row.className='photo-row';grid.append(row);line++
         if(!capacities[line-1])capacities.push(2)
       }
       row.append(item.el)
     }else grid.append(item.el)
   }
 }
 window.prepareWorkOrder=prepare
 window.restoreWorkShell=()=>{
   const copy=feature.querySelector('.sort-copy')
   if(copy)standard.append(...copy.children)
   standard.classList.remove('sort-intro')
 }
 function open(){
   if(!current||!detail.open||modal.open)return
   const {id,original}=current
   const config=parts[keyFor(id)]||{}
   editing=sorted(original.filter(visible),config.order).map(r=>({...r,children:r.children&&sorted(r.children,config.groups?.[r.key])}))
   for(const r of editing){
     if(r.key==='video')r.label=r.el.querySelector('video')?'本地视频':'B 站视频'
     if(r.key==='model'||r.key==='video')r.src=features.get(id)?.smallCover||features.get(id)?.cover
   }
   modal.querySelector('small').textContent=projects[id][0]
   active=editing.find(r=>r.el?.matches('.part-picked')||r.el?.querySelector('.part-picked'))
   draw()
   modal.showModal()
   list.scrollTop=0
   if(active)list.children[editing.indexOf(active)]?.querySelector('.sort-row').scrollIntoView({block:'nearest'})
 }
 button.onclick=open
 const shortcut=document.createElement('button')
 shortcut.id='sort-shortcut'
 shortcut.type='button'
 shortcut.textContent='☰'
 shortcut.title='重新排序'
 shortcut.setAttribute('aria-label','从选中部件打开排序')
 shortcut.hidden=true
 shortcut.onclick=open
 detail.append(shortcut)
 function locate(){
   const picked=detail.querySelector('.part-picked')
   const box=picked?.getBoundingClientRect()
   shortcut.hidden=!detail.open||!box||!box.width||box.bottom<24||box.top>innerHeight-12||
     document.querySelector('#layout-panel').hidden||!!picked.closest('.case-foot,.empty-video,.empty-model')
   if(shortcut.hidden)return
   shortcut.style.left=Math.max(6,box.left-41)+'px'
   shortcut.style.top=Math.min(innerHeight-40,Math.max(8,box.top+3))+'px'
 }
 window.positionSortButton=locate
 detail.addEventListener('scroll',locate,{passive:true})
 window.addEventListener('resize',locate)
 new ResizeObserver(locate).observe(detail.querySelector('.case-wrap'))
 const make=(tag,cls,text)=>{
   const el=document.createElement(tag);el.className=cls
   if(text!=null)el.textContent=text
   return el
 }
 function draw(){
   list.replaceChildren()
   function render(items,parent){
     for(const item of items){
       const li=make('div','sort-unit'),row=make('div','sort-row')
       li.append(row);parent.append(li)
       if(item===active)row.classList.add('selected')
       const handle=make('button','sort-grip','☰')
       handle.setAttribute('aria-label','拖动排序 '+item.label)
       const preview=make('div','sort-preview')
       const src=item.src||item.el?.querySelector('figure img')?.getAttribute('src')
       if(src){const img=new Image();img.alt='';img.src=src;preview.append(img)}
       else preview.textContent=item.key==='model'?'3D':item.key==='video'?'▶':'T'
       const label=make('div','sort-label',item.label)
       if(item.key==='model'||item.key==='video')label.prepend(make('span','sort-badge',item.key==='model'?'◇':'▶'))
       row.append(handle,preview,label)
       if(item.children){
         const sub=make('div','sort-sub'),toggle=make('button','sort-group')
         function unfold(on){item.open=on;sub.hidden=!on;toggle.textContent=on?'收起':item.children.length+' 张 ▾';toggle.setAttribute('aria-expanded',String(on))}
         toggle.onclick=()=>unfold(!item.open)
         unfold(item.open);row.append(toggle);li.append(sub);render(item.children,sub)
       }
       function move(to){
         const from=items.indexOf(item)
         if(from===to||to<0||to>=items.length)return
         items.splice(from,1);items.splice(to,0,item)
         const target=parent.children[to]
         if(to>from)target.after(li);else target.before(li)
       }
       for(const step of [-1,1]){
         const arrow=make('button','sort-step',step<0?'↑':'↓')
         arrow.setAttribute('aria-label',(step<0?'上移 ':'下移 ')+item.label)
         arrow.onclick=()=>{move(items.indexOf(item)+step);arrow.focus({preventScroll:true});row.scrollIntoView({block:'nearest'})}
         row.append(arrow)
       }
       handle.onkeydown=e=>{
         if(!['ArrowDown','ArrowUp'].includes(e.key))return
         e.preventDefault();move(items.indexOf(item)+(e.key==='ArrowUp'?-1:1));handle.focus();row.scrollIntoView({block:'nearest'})
       }
       handle.onpointerdown=e=>{
         if(e.button||drag)return
         e.preventDefault()
         const box=row.getBoundingClientRect()
         const ghost=row.cloneNode(true)
         ghost.classList.add('sort-ghost')
         Object.assign(ghost.style,{left:box.left+'px',width:box.width+'px',top:box.top+'px'})
         modal.append(ghost);li.classList.add('moving')
         list.setPointerCapture(e.pointerId)
         drag={id:e.pointerId,li,ghost,y:e.clientY,dy:e.clientY-box.top,move,parent}
         frame=requestAnimationFrame(tick)
       }
     }
   }
   render(editing,list)
 }
 function tick(){
   if(!drag)return
   const {ghost,y,dy,parent,li,move}=drag
   ghost.style.top=y-dy+'px'
   const b=list.getBoundingClientRect()
   list.scrollTop+=y<b.top+42?-11:y>b.bottom-42?11:0
   let to=0
   for(const child of parent.children){
     if(child===li)continue
     const r=child.getBoundingClientRect()
     if(y>r.top+r.height/2)to++
   }
   move(to)
   frame=requestAnimationFrame(tick)
 }
 list.onpointermove=e=>{if(drag?.id===e.pointerId)drag.y=e.clientY}
 function stop(){
   if(!drag)return
   cancelAnimationFrame(frame);drag.ghost.remove();drag.li.classList.remove('moving');drag=null
 }
 list.onpointerup=list.onpointercancel=list.onlostpointercapture=stop
 modal.onclose=stop
 modal.querySelectorAll('[data-close]').forEach(b=>b.onclick=()=>modal.close())
 modal.querySelector('[data-reset]').onclick=()=>{
   editing=current.original.filter(visible).map(r=>({...r,children:r.children?.slice()}))
   for(const r of editing)if(r.key==='video')r.label=r.el.querySelector('video')?'本地视频':'B 站视频'
   draw();list.scrollTop=0
 }
 modal.querySelector('[data-apply]').onclick=()=>{
   if(!detail.open||current.id!==+detail.dataset.project)return modal.close()
   const order=editing.map(r=>r.key),groups={}
   for(const r of editing)if(r.children&&r.children.some((x,i)=>x!==current.original.find(o=>o.key===r.key).children[i]))groups[r.key]=r.children.map(c=>c.key)
   const natural=current.original.filter(visible).map(r=>r.key)
   const reset=!Object.keys(groups).length&&order.join('|')===natural.join('|')
   const scroll=detail.scrollTop
   commit(keyFor(current.id),reset?{}:{order,groups})
   modal.close();routeDetail();detail.scrollTop=scroll
 }
 if(detail.open)prepare()
}
