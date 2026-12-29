function escapeCopy(text=''){
 return String(text).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
}
// Files selected outside the local editor stay in memory until the site is saved.
const stagedModels=new Map()
let viewerReady
function ensureViewer(){
 if(customElements.get('model-viewer'))return Promise.resolve()
 return viewerReady??=new Promise((resolve,reject)=>{
   const script=document.createElement('script')
   script.src='assets/vendor/model-viewer-umd.min.js?v=183fx7'
   script.onload=resolve
   script.onerror=()=>{viewerReady=null;reject(Error('查看器载入失败'))}
   document.head.append(script)
 })
}
function offlineModel(asset){
 return new Promise((resolve,reject)=>{
   const script=document.createElement('script')
   script.src=asset+'.js'
   script.onload=()=>{resolve(window.localModelURL);script.remove()}
   script.onerror=()=>{script.remove();reject(Error('缺少离线模型'))}
   document.head.append(script)
 })
}
async function importProjectGLB(file){
 if(file.size<20||file.size>64*1024**2)throw Error('请选择 64 MB 以内的 GLB 文件。')
 const header=new DataView(await file.slice(0,12).arrayBuffer())
 if(header.getUint32(0,true)!==0x46546c67||header.getUint32(4,true)!==2||header.getUint32(8,true)!==file.size)throw Error('请选择有效的 GLB 2.0 模型。')
 if(location.origin==='http://127.0.0.1:8765'){
   const response=await fetch('/add-model',{method:'POST',headers:{'Content-Type':'model/gltf-binary'},body:file})
   if(!response.ok)throw Error('导入失败，请检查编辑启动器。')
   return response.text()
 }
 const path='assets/library/'+crypto.randomUUID()+'.glb'
 stagedModels.set(path,file)
 return path
}
async function writeStagedModels(folder,copy){
 const paths=new Set(Object.values(copy).map(item=>item.model).filter(path=>stagedModels.has(path)))
 if(!paths.size)return
 const library=await folder.getDirectoryHandle('library',{create:true})
 async function write(name,content){
   const handle=await library.getFileHandle(name,{create:true})
   const stream=await handle.createWritable()
   await stream.write(content)
   await stream.close()
 }
 for(const path of paths){
   const file=stagedModels.get(path),name=path.split('/').pop()
   const encoded=await new Promise((resolve,reject)=>{
     const reader=new FileReader()
     reader.onload=()=>resolve(reader.result.split(',')[1])
     reader.onerror=()=>reject(reader.error)
     reader.readAsDataURL(file)
   })
   await write(name,file)
   await write(name+'.js',"window.localModelURL=URL.createObjectURL(new Blob([Uint8Array.from(atob('"+encoded+"'),c=>c.charCodeAt(0))],{type:'model/gltf-binary'}));")
 }
}
function initPortfolioCopy(){
 const key='mika.copy.v1', fields=['title','en','note','story','bili','model']
 const source=projects.map(([title,,note],id)=>({
   title,note,modelSource:features.get(id)?.modelSource,bili:features.get(id)?.bili||'',model:features.get(id)?.model||'',en:features.get(id)?.en??caseData[id]?.[0]??'',story:features.get(id)?.story??stories[id]??''
 }))
 let drafts={}, published=window.siteDefaults.copy||window.portfolioCopy||{}
 try{drafts=JSON.parse(previewStore.getItem(key))||{}}catch{}
 function data(id,local=true){
   const value={...source[id]}
   for(const layer of [published,local?drafts:null]){
     const item=layer?.[id+1]
     for(const field of fields) if(typeof item?.[field]==='string')value[field]=item[field]
   }
   return value
 }
 function apply(id){
   const record=data(id)
   projects[id][0]=record.title
   projects[id][2]=record.note
   if(features.has(id))Object.assign(features.get(id),record)
   else{caseData[id][0]=record.en;stories[id]=record.story}
   document.querySelectorAll('button[data-project="'+id+'"] .caption').forEach(el=>{
     const note=el.querySelector('small')
     el.textContent=record.title
     if(note){note.textContent=record.note;el.append(note)}
   })
 }
 window.projectRecord=data
 window.pendingCopy=()=>drafts
 window.commitCopy=items=>{published=items;drafts={};try{previewStore.removeItem(key)}catch{}}
 ids.forEach(apply)
 addEventListener('DOMContentLoaded',()=>{
   const panel=$('#layout-panel'),open=document.createElement('button')
   window.openEditor=id=>start(id);
   open.id='edit-projects';open.textContent='编辑作品文字'
   panel.querySelector('p').before(open)
   const editor=document.createElement('dialog')
   editor.id='text-editor'
   editor.setAttribute('aria-labelledby','copy-title')
   editor.innerHTML=`
    <header><h2 id="copy-title">作品文字</h2><button aria-label="关闭">×</button></header>
    <label>选择作品<select id="project-select"></select></label>
    <div class="names"><label>项目名称<input name="title" maxlength="80"></label><label>英文标题<input name="en" maxlength="120"></label></div>
    <label>项目简介<textarea name="note" rows="3" placeholder="一句话介绍作品内容"></textarea></label>
    <label>项目介绍<textarea name="story" rows="6" placeholder="创作思路、制作过程或项目亮点，支持换行"></textarea></label>
    <label>B 站链接或 BV 号<input name="bili" placeholder="https://www.bilibili.com/video/BV…"></label>
    <label>3D 模型地址<input name="model" placeholder="assets/library/模型.glb 或 HTTPS 链接"></label>
    <label id="glb-picker" hidden>导入本地 GLB · 最大 64 MB<input type="file" accept=".glb"></label>
    <div class="copy-status" role="status"></div>
    <div class="copy-actions"><button id="undo-copy">撤销本作草稿</button><button id="view-copy">预览作品</button><button id="write-copy">保存修改</button></div>
    <small>${temporaryPreview?'刷新或关闭页面会放弃未保存的修改。':'草稿仅本机可见。'}保存后，布局、文字、链接和开屏设置都会写进工作版和最新检查版。</small>`
   document.body.append(editor)
   const select=editor.querySelector('select'),status=editor.querySelector('[role=status]')
   const controls=Object.fromEntries(fields.map(f=>[f,editor.querySelector('[name='+f+']')]))
   if(location.origin==='http://127.0.0.1:8765'){
     $('#glb-picker').hidden=false
     $('#glb-picker input').onchange=async e=>{
       const file=e.target.files[0]
       if(!file)return
       select.disabled=true
       $('#write-copy').disabled=true
       status.textContent='正在导入模型…'
       try{
         controls.model.value=await importProjectGLB(file)
         controls.model.dispatchEvent(new Event('input',{bubbles:true}))
         status.textContent='已导入模型，请预览后设为网站默认。'
       }catch{status.textContent='导入失败，请检查文件是否为 64 MB 以内的 GLB 2.0。'}
       finally{select.disabled=false;$('#write-copy').disabled=false;e.target.value=''}
     }
   }
   const editHere=document.createElement('button')
   editHere.className='edit-here';editHere.textContent='编辑文字'
   const options=new Map()
   for(const id of ids){
     const option=new Option('',id);select.add(option);options.set(id,option)
   }
   const describe=id=>options.get(id).textContent=(drafts[id+1]?'● ':'')+categories[projects[id][1]]+'　/　'+projects[id][0]
   window.addEventListener('defaults-saved',()=>ids.forEach(describe))
   function persist(){
     try{previewStore.setItem(key,JSON.stringify(drafts,(k,v)=>k==='model'&&stagedModels.has(v)?undefined:v))}
     catch{status.textContent='浏览器无法保存草稿，请直接设为网站默认。';return}
     summary()
   }
   function setMedia(id,field,value){
     const change={...drafts[id+1]}
     if(value===data(id,false)[field])delete change[field]
     else change[field]=value
     if(Object.keys(change).length)drafts[id+1]=change
     else delete drafts[id+1]
     apply(id);describe(id);persist()
   }
   window.setProjectText=(id,field,value)=>{
     setMedia(id,field,value)
     if(field==='title')document.title=value+' · 梦里见'
   }
   window.setProjectModel=(id,value)=>{
     const old=data(id).model
     setMedia(id,'model',value)
     if(old!==value&&!ids.some(i=>data(i).model===old))stagedModels.delete(old)
   }
   window.setProjectVideo=(id,value)=>{
     setMedia(id,'bili',value)
     renderProjectVideo(id)
   }
   function summary(){
     const n=Object.keys(drafts).length
     status.textContent=temporaryPreview?(n?n+' 个项目待保存':'当前为已保存的文案'):n?'已保存本机草稿 · '+n+' 个项目待写入':'当前为网站文案，修改后自动保存本机草稿。'
   }
   function fill(){
     const item=data(+select.value)
     const lab=!!features.get(+select.value)?.studio
     controls.model.parentElement.hidden=lab
     $('#glb-picker').hidden=lab||location.origin!=='http://127.0.0.1:8765'
     fields.forEach(f=>controls[f].value=item[f])
     summary()
   }
   function start(id){
     ids.forEach(describe)
     select.value=String(id)
     editor.dataset.editing=id
     fill()
     panel.hidden=true
     window.studioRefresh?.()
     editor.showModal()
     syncFilm()
   }
   open.onclick=()=>start(detail.open?+detail.dataset.project:Number(select.value))
   editHere.onclick=()=>start(+detail.dataset.project)
   select.onchange=fill
   for(const input of Object.values(controls))input.oninput=()=>{
     const id=+select.value, initial=data(id,false), changes={}
     for(const field of fields){
       const value=field==='title'?controls.title.value.trim()||initial.title:controls[field].value
       if(value!==initial[field])changes[field]=value
     }
     if(Object.keys(changes).length)drafts[id+1]=changes
     else delete drafts[id+1]
     apply(id);describe(id);persist()
   }
   controls.title.onblur=()=>{controls.title.value=data(+select.value).title}
   $('#undo-copy').onclick=()=>{
     const id=+select.value
     if(!drafts[id+1]||!confirm('撤销当前作品的本机修改，恢复网站文案？'))return
     delete drafts[id+1];apply(id);describe(id);persist();fill()
   }
   function preview(){
     const id=+select.value
     editor.dataset.preview='yes'
     editor.close()
     if(!editHere.isConnected)detail.querySelector('.case-bar span').replaceWith(editHere)
     show(ids,ids.indexOf(id))
   }
   $('#view-copy').onclick=preview
   editor.querySelector('header button').onclick=()=>editor.close()
   editor.onclose=()=>{
     if(detail.open){
       const id=+detail.dataset.project
       if(!editor.dataset.preview)show(ids,ids.indexOf(id),false)
     }
     delete editor.dataset.preview
     syncFilm()
   }
   detail.addEventListener('close',()=>{
     if(editHere.isConnected){
       const label=document.createElement('span');label.textContent='作品详情';editHere.replaceWith(label)
     }
   })
   $('#write-copy').onclick=async()=>{
     if(controls.bili.value.trim()&&!biliURL(controls.bili.value)){
       status.textContent='请填写 BV 号、B 站 HTTPS 视频地址或 b23.tv 短链接。';return
     }
     await window.saveDefaults(status)
     ids.forEach(describe)
   }
 })
}
function biliURL(value){
 const raw=(value||'').trim()
 if(/^BV[\da-zA-Z]{10}$/.test(raw))return 'https://www.bilibili.com/video/'+raw+'/'
 try{
   const u=new URL(raw.match(/https:\/\/[^\s]+/)?.[0]||raw)
   if(u.protocol!=='https:'||u.username||u.password)return ''
   if(u.hostname==='b23.tv' && u.pathname.length>1)return u.href
   if(['www.bilibili.com','bilibili.com','m.bilibili.com'].includes(u.hostname)&&u.pathname.startsWith('/video/'))return u.href
 }catch{}
 return ''
}
function renderProjectVideo(id){
 const slot=document.querySelector('#project-video')
 const work=projectRecord(id),url=biliURL(work.bili)
 slot.replaceChildren()
 const local=features.get(id)?.localVideo
 slot.classList.toggle('empty-video',!url&&!local)
 if(!url&&local){
   const clip=document.createElement('video')
   clip.controls=true
   clip.playsInline=true
   clip.preload='metadata'
   clip.onloadedmetadata=()=>{
     if(clip.videoHeight)clip.style.setProperty('--video-ratio',clip.videoWidth/clip.videoHeight)
   }
   clip.src=local
   clip.setAttribute('aria-label',work.title+' · 作品视频')
   slot.append(clip)
   return
 }
 if(!url){
   slot.textContent='视频位置 · 在调试面板填入 B 站链接或 BV 号'
   return
 }
 const source=new URL(url)
 const bv=source.pathname.match(/\/video\/(BV[\da-zA-Z]{10})(?:\/|$)/)?.[1]
 const page=Math.max(1,parseInt(source.searchParams.get('p'),10)||1)
 if(bv){
   const play=document.createElement('button')
   play.className='video-poster'
   play.setAttribute('aria-label','播放视频 · '+work.title)
   play.innerHTML=pic(id)+'<span>▶　播放视频</span>'
   play.onclick=()=>{
     const frame=document.createElement('iframe')
     frame.src='https://player.bilibili.com/player.html?bvid='+bv+'&page='+page+'&autoplay=1'
     frame.title=work.title+' · 哔哩哔哩'
     frame.allow='autoplay; fullscreen; picture-in-picture'
     frame.allowFullscreen=true
     play.replaceWith(frame)
   }
   slot.append(play)
 }
 const a=document.createElement('a')
 a.className='bili-link';a.href=url;a.target='_blank';a.rel='noopener noreferrer'
 a.textContent='在哔哩哔哩观看'
 slot.append(a)
}
function addProjectMedia(id){
 const work=projectRecord(id)
 const old=document.querySelector('#project-media model-viewer[data-local]')
 if(old)URL.revokeObjectURL(old.dataset.local)
 document.querySelector('#project-video')?.remove()
 document.querySelector('#project-media')?.remove()
 const media=document.createElement('div')
 media.id='project-media'
 const video=document.createElement('section')
 video.id='project-video'
 if(features.get(id)?.studio){
   const lab=document.createElement('section')
   lab.className='viewer material-studio'
   lab.setAttribute('aria-label','交互材质展厅')
   media.append(lab)
 }else if(work.model && /^(assets\/|https:\/\/|blob:)/i.test(work.model)){
   const wrap=document.createElement('section'),load=document.createElement('button')
   wrap.className='viewer';load.className='model-load';load.textContent='查看 3D 模型 · 拖动旋转 / 滚轮缩放'
   const sentinel=['assets/library/cloud_sentinel.glb','assets/library/1a7bdd26bbb4cb7ba7181ff5.glb'].includes(work.model)
   const stage=document.createElement('div')
   stage.className='model-stage'
   stage.append(load);wrap.append(stage);media.append(wrap)
   wrap.classList.add('sentinel-viewer')
   wrap.insertAdjacentHTML('afterbegin','<header><h3>3D 模型</h3><span>拖动旋转 · 滚轮或双指缩放</span></header>')
   if(sentinel){
     wrap.dataset.sentinel=''
     wrap.insertAdjacentHTML('beforeend','<small><a href="https://sketchfab.com/3d-models/cloud-sentinel-de46d2705b8d4c36b33247d7c2a6b306" target="_blank" rel="noopener">Cloud Sentinel</a> · <a href="https://sketchfab.com/Crysis007-94" target="_blank" rel="noopener">Osho</a> · <a href="https://creativecommons.org/licenses/by-nc/4.0/" target="_blank" rel="noopener">CC BY-NC 4.0</a> · 可选主体棚灯照明</small>')
   }
   if(work.modelSource?.startsWith('https://sketchfab.com/3d-models/')){
     const credit=document.createElement('small')
     const link=document.createElement('a')
     link.href=work.modelSource
     link.target='_blank'
     link.rel='noopener noreferrer'
     link.textContent=work.modelSource.endsWith('c9737a95ef1e4e72a85d87914544cee9')?'Bunny Robot · Sketchfab 原模型':'Sketchfab 原模型'
     const terrarium=work.modelSource.endsWith('bf9a19aae6914a2c866311887edc8b3e')
     if(terrarium)link.textContent='Terrarium Bots · N01516'
     credit.append(link)
     if(terrarium)credit.insertAdjacentHTML('beforeend',' · 概念设计 James McDonald · <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener noreferrer">CC BY 4.0</a> · 绑定、动画及材质改编')
     if(work.modelSource.endsWith('c9737a95ef1e4e72a85d87914544cee9'))credit.append(' · 动画改编与 GLB 导出测试')
     wrap.append(credit)
   }
   // Adapt only the robot body in memory. Keep ink and translucent smoke unlit.
   async function litSentinel(url){
     const response=await fetch(url)
     if(!response.ok)throw Error('模型读取失败')
     const file=await response.blob()
     const header=await file.slice(0,20).arrayBuffer()
     const fields=new DataView(header)
     const end=20+fields.getUint32(12,true)
     const gltf=JSON.parse(await file.slice(20,end).text())
     const body=gltf.materials.find(m=>m.name==='material')
     if(!body?.extensions?.KHR_materials_unlit)return url
     delete body.extensions.KHR_materials_unlit
     body.extensions.KHR_materials_emissive_strength.emissiveStrength=1
     body.pbrMetallicRoughness.roughnessFactor=0.55
     const json=new TextEncoder().encode(JSON.stringify(gltf))
     const pad=' '.repeat((4-json.length%4)%4)
     fields.setUint32(12,json.length+pad.length,true)
     fields.setUint32(8,file.size-end+20+json.length+pad.length,true)
     return URL.createObjectURL(new Blob([header,json,pad,file.slice(end)],{type:'model/gltf-binary'}))
   }
   load.onclick=async()=>{
     load.disabled=true;load.textContent='正在加载模型…'
     try{
       await ensureViewer()
       const mv=document.createElement('model-viewer')
       mv.setAttribute('camera-controls','')
       if(!matchMedia('(prefers-reduced-motion:reduce)').matches)mv.setAttribute('auto-rotate','')
       mv.setAttribute('interaction-prompt','none')
       mv.setAttribute('camera-orbit','335deg 75deg 105%')
       mv.setAttribute('rotation-per-second','12deg')
       mv.setAttribute('auto-rotate-delay','1600')
       mv.setAttribute('shadow-intensity','1');mv.setAttribute('alt',work.title)
       let src=work.model
       if(stagedModels.has(src)){
         src=URL.createObjectURL(stagedModels.get(src))
         mv.dataset.local=src
       }else if(location.protocol==='file:'&&/^assets\/library\/[a-z0-9_-]+\.glb$/i.test(src)){
         src=await offlineModel(src)
         mv.dataset.local=src
       }
       if(!stage.isConnected){if(mv.dataset.local)URL.revokeObjectURL(src);return}
       if(sentinel){
         const lit=await litSentinel(src)
         if(lit!==src){
           if(mv.dataset.local)URL.revokeObjectURL(src)
           mv.dataset.local=src=lit
         }
       }
       mv.addEventListener('error',()=>{
         if(mv.dataset.local)URL.revokeObjectURL(src)
         load.disabled=false;load.textContent='模型加载失败，点击重试';stage.replaceChildren(load)
       })
       mv.src=src;stage.replaceChildren(mv)
       window.applyModelView?.(wrap)
     }catch{
       load.textContent='模型无法打开，请使用「编辑网站.cmd」或检查地址';load.disabled=false
     }
   }
   if(!location.protocol.startsWith('http')||location.hostname==='127.0.0.1')queueMicrotask(()=>{if(stage.isConnected&&!wrap.classList.contains('part-off'))load.click()})
 }else{
   const empty=document.createElement('div')
   empty.className='viewer empty-model'
   empty.textContent='在调试面板选择 GLB 模型或填写模型地址'
   media.append(empty)
 }
 const anchor=document.querySelector('#feature .mq-film,#feature:not([hidden]) .library-heading,#feature:not([hidden]) .screen,#feature:not([hidden]) .profile,#feature:not([hidden]) .lead,.case-layout:not([hidden])')
 if(anchor)anchor.after(media)
 const intro=document.querySelector('#feature .screen .synopsis')
 if(intro)intro.after(video)
 else media.before(video)
 renderProjectVideo(id)
}
