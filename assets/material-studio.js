// The gallery owns the URL and project order. A sample change only moves the camera.
window.mountMaterialStudio=function(root,work,{environment,setLight,rateLabel}){
 const {samples,raw}=work.studio
 const defaults={edition:'full',start:'0',env:'umbrella',fineRender:true,frameRate:'240',treeOpen:false,
   channel:'final',wire:false,wireType:'tri',wireColor:'#c0ff35',singleSide:false,uvScale:1,
   tone:'aces',rotationHDR:0,intensityHDR:1,metalBoost:1,surfaceBoost:1,exposure:1,keyLight:2.4,
   shadow:1,softness:1,groundMode:'auto',bloom:false,dof:false,focusOffset:0,dofStrength:1,
   bloomStrength:.55,bloomThreshold:.7,bloomRadius:1.5}
 root.innerHTML=`
   <div class="lab-bar">
     <select data-lab="edition" aria-label="模型版本"><option value="full">直出 · 含 AO 和无光照</option><option value="raw">直出 · 原工程</option></select>
     <div><button data-lab="prev">上一个</button><button data-lab="next">下一个</button><button data-lab="glass">透射对照</button><button data-lab="home">全景</button></div>
   </div>
   <div class="lab-body">
     <div class="lab-main">
       <div class="model-stage"><div data-lab="busy" role="status">正在载入展厅…</div><button data-lab="full">全屏</button></div>
       <div data-lab="spec" aria-live="polite"></div>
       <div class="lab-grid"></div>
     </div>
     <aside>
       <div class="lab-bar lab-tabs"><button data-lab="lights">灯光与效果</button><button data-lab="tree">场景结构</button></div>
       <div class="lab-lighting">
       <label>环境<select data-lab="env"><option value="umbrella">白伞棚灯</option><option value="workshop">画室</option><option value="neutral">中性光</option></select></label>
       <label>色调映射<select data-lab="tone"><option value="aces">ACES</option><option value="linear">线性</option><option value="agx">AgX</option><option value="auto">中性</option></select></label>
       ${rateLabel}
       <div class="lab-sliders"></div><div class="lab-checks"></div>
       <button data-lab="reset">复位</button>
       <small data-lab="stats"></small>
       </div>
       <div class="scene-tree" hidden></div>
     </aside>
   </div>
   <div class="lab-end"><span data-lab="notice"></span><div><a data-lab="manual" target="_blank" rel="noopener">C4D 导出手册</a><a data-lab="download" download>下载当前 GLB</a></div></div>`
 const at=name=>root.querySelector('[data-lab="'+name+'"]')
 const stage=root.querySelector('.model-stage'), grid=root.querySelector('.lab-grid')
 const rate=root.querySelector('aside [name=frameRate]')
 rate.onchange=()=>change({frameRate:rate.value})
 function panel(tree){
   root.querySelector('.lab-lighting').hidden=tree
   root.querySelector('.scene-tree').hidden=!tree
   at('lights').setAttribute('aria-pressed',String(!tree))
   at('tree').setAttribute('aria-pressed',String(tree))
   root.querySelector('aside').scrollTop=0
 }
 at('tree').onclick=()=>panel(true)
 at('lights').onclick=()=>panel(false)
 const manual=window.portfolioDocuments?.find(d=>d.name==='3D 查看器支持与 GLB 导出规范')
 if(manual)at('manual').href=manual.src+(location.protocol==='file:'?'':'?v='+manual.hash)
 else at('manual').remove()
 let mv,config,view={},selected=0,comparison=false
 const fields={}
 for(const [name,title,max,step=0.05] of [
   ['rotationHDR','旋转 HDR',360,1],['intensityHDR','环境光',4],['exposure','曝光',3],['keyLight','主光强度',5],
   ['metalBoost','金属反射',2],['surfaceBoost','材质补光',2],['shadow','阴影强度',2],['softness','柔和度',1],
   ['fineRender','精细渲染'],['bloom','辉光'],['dof','景深']]){
   const row=document.createElement('label'), input=document.createElement('input')
   row.textContent=title
   input.name=name
   if(max){
     Object.assign(input,{type:'range',min:0,max,step})
     row.append(input,document.createElement('output'))
     root.querySelector('.lab-sliders').append(row)
   }else{
     input.type='checkbox'
     row.prepend(input)
     root.querySelector('.lab-checks').append(row)
   }
   fields[name]=input
   input.oninput=()=>change({[name]:max?input.valueAsNumber:input.checked})
 }
 function change(delta={}){
   Object.assign(view,delta)
   for(const [name,f] of Object.entries(fields)){
     if(f.type==='checkbox')f.checked=view[name]
     else{f.value=view[name];f.nextElementSibling.value=name==='rotationHDR'?f.value+'°':Number(f.value).toFixed(2)}
   }
   at('tone').value=view.tone
   at('env').value=view.env
   rate.value=view.frameRate
   if(!mv)return
   if(mv.dataset.lighting!==view.env)environment(mv,view.env)
   if(!mv.loaded)return
   setLight(mv,view)
   mv.exposure=view.exposure
   window.applyLook(mv,view,change)
   mv.shadowIntensity=mv.portfolioGround?.contact?view.shadow:0
 }
 for(const key of ['tone','env'])at(key).onchange=e=>change({[key]:e.target.value})
 at('reset').onclick=()=>change({...defaults,...config,edition:view.edition})
 const notes={
  6:'粗糙度由贴图控制。',13:'薄壁透射，留意后方的色条。',14:'实体厚度 38 cm，衰减距离 29 cm。',
  15:'观察色条经过磨砂表面后的模糊。',16:'色散比例 0.85，阿贝数 20。',18:'膜厚贴图约 314 至 796 nm。',
  20:'清漆法线单独控制涂层反射。',21:'Alpha 混合，可与 13 号对照。',22:'二值遮罩的裁切阈值为 0.5。',23:'开启辉光查看亮部扩散。'}
 const labels={specular_weight:'高光',specular_ior:'IOR',transmission_weight:'透射',specular_roughness_anisotropy:'各向异性',fuzz_weight:'绒毛',fuzz_roughness:'绒毛粗糙度',coat_weight:'清漆',coat_roughness:'清漆粗糙度',thin_film_weight:'薄膜',thin_film_ior:'薄膜 IOR',geometry_opacity:'不透明度',emission_luminance:'发光亮度'}
 const title=s=>s.id===19?(view.edition==='raw'?'法线纹理':'法线与遮蔽'):s.id===20?'碳纤维清漆':s.id===24&&view.edition==='raw'?'受光图案':s.title
 const number=n=>String(n).padStart(2,'0')
 for(const s of samples){
   const btn=document.createElement('button')
   btn.innerHTML='<span>'+number(s.id)+'</span><i></i><span></span>'
   btn.querySelector('i').style.background='rgb('+s.params.base_color.map(c=>Math.round(Math.sqrt(c)*255)).join(',')+')'
   btn.onclick=()=>{focus(s.id);if(stage.getBoundingClientRect().top<0)stage.scrollIntoView({block:'start'})}
   grid.append(btn)
 }
 let manualCamera=false
 function camera(){
   if(!mv?.loaded||!mv.clientWidth||!mv.clientHeight)return
   const s=samples[selected-1], aspect=mv.clientWidth/mv.clientHeight
   const pos=s?s.center.map((v,i)=>v*(i===2?-.01:.01)):[0,.48,0]
   const fov=mv.getFieldOfView()||29
   const radius=(s?Math.max(.29,.27/aspect):Math.max(1.12,1.83/aspect))/Math.tan(fov*Math.PI/360)+(s?0:.55)
   mv.cameraTarget=pos.join('m ')+'m'
   mv.cameraOrbit=comparison?'-70deg 78deg '+Math.max(2.65,1.85/aspect)+'m':'0deg '+(s?79:69)+'deg '+radius+'m'
 }
 function focus(n,compare=false){
   manualCamera=false
   selected=samples[n-1]?n:0
   comparison=compare
   const s=samples[selected-1]
   for(const [i,btn] of Array.from(grid.children).entries())btn.setAttribute('aria-pressed',String(i+1===selected))
   at('glass').setAttribute('aria-pressed',String(compare))
   at('home').setAttribute('aria-pressed',String(!selected))
   const head=document.createElement('strong'), sub=document.createElement('div')
   head.textContent='展厅全景 · 24 个样本'
   sub.textContent='点选球体或编号，拖动旋转，滚轮或双指缩放。'
   if(s){
     const p=s.params
     let values=['金属度 '+p.base_metalness,'粗糙度 '+(n===6?'贴图':p.specular_roughness)]
     for(const [k,label] of Object.entries(labels))if(k in p)values.push(label+' '+p[k])
     head.textContent=compare?'透射对照 · 13 号清玻璃与 14 号绿玻璃':number(n)+'　'+title(s)
     sub.textContent=compare?'在最终渲染下，透过左侧清玻璃观察后方绿玻璃的轮廓。':'源材质 · '+values.join('　')+'　'+(notes[n]||'')
   }
   at('spec').replaceChildren(head,sub)
   camera()
 }
 at('prev').onclick=()=>focus(selected>1?selected-1:24)
 at('next').onclick=()=>focus(selected%24+1)
 at('glass').onclick=()=>{change({channel:'final',wire:false});focus(14,true)}
 at('home').onclick=()=>focus(0)
 root.onkeydown=e=>{
   if(e.key==='Escape'&&root.classList.contains('lab-fit')){
     e.preventDefault();e.stopPropagation();at('full').click();return
   }
   if(e.target.matches('input,select,model-viewer'))return
   const key={ArrowLeft:'prev',ArrowRight:'next',Home:'home'}[e.key]
   if(key){e.preventDefault();at(key).click()}
 }
 function fullLabel(){
   at('full').textContent=root.classList.contains('lab-fit')||document.fullscreenElement===root?'退出':'全屏'
 }
 at('full').onclick=async()=>{
   if(document.fullscreenElement===root)await document.exitFullscreen()
   else if(root.classList.contains('lab-fit'))root.classList.remove('lab-fit')
   else try{await root.requestFullscreen()}catch{root.classList.add('lab-fit')}
   fullLabel()
 }
 root.onfullscreenchange=fullLabel
 const resize=new ResizeObserver(()=>{if(!manualCamera)camera()})
 resize.observe(stage)
 const cleanup=new MutationObserver(()=>{
   if(root.isConnected)return
   resize.disconnect()
   cleanup.disconnect()
 })
 cleanup.observe(document.body,{subtree:true,childList:true})
 async function load(edition){
   if(mv?.dataset.local)URL.revokeObjectURL(mv.dataset.local)
   mv?.remove()
   stage.querySelector('.look-inspector')?.remove()
   const el=mv=document.createElement('model-viewer')
   for(const [k,v] of Object.entries({'camera-controls':'','disable-tap':'','interaction-prompt':'none',
       'min-camera-orbit':'auto auto 0.01m','max-camera-orbit':'auto auto 60m','field-of-view':'29deg',
       'tone-mapping':'aces',alt:'四排展台上的 24 颗 OpenPBR 材质球'}))el.setAttribute(k,v)
   stage.prepend(el)
   const isRaw=edition==='raw', file=isRaw?raw:work.model
   at('edition').value=edition
   at('download').href=file
   at('download').download=isRaw?'OpenPBR.glb':'Material_Studio.glb'
   at('notice').textContent=isRaw?'原工程 · 19 号未指定 AO，24 号随灯光变化。':'19 号使用独立 AO 贴图，24 号为无光照图案。'
   at('stats').textContent=''
   at('busy').hidden=false
   at('busy').textContent='正在载入展厅…'
   view={...defaults,...config,edition}
   samples.forEach((s,i)=>grid.children[i].lastElementChild.textContent=title(s))
   focus(selected,comparison)
   const active=()=>el===mv&&root.isConnected
   function failed(){
     if(!active())return
     const retry=document.createElement('button')
     retry.textContent='模型载入失败，点此重试'
     retry.onclick=()=>load(edition)
     at('busy').replaceChildren(retry)
     at('busy').hidden=false
   }
   let start
   el.onpointerdown=e=>{start=[e.clientX,e.clientY];manualCamera=true}
   // Accumulate distance in log space. Keep the lens and orbit target fixed
   // and let the viewer's time-based damper interpolate on each display tick.
   el.addEventListener('wheel',e=>{
     if(!active()||!el.loaded||!e.deltaY)return
     const c=el[Object.getOwnPropertySymbols(el).find(k=>k.description==='controls')]
     if(!c?.goalSpherical||!c.setOrbit)return
     e.preventDefault()
     e.stopPropagation()
     manualCamera=true
     const dy=e.deltaY*(e.deltaMode===1?16:e.deltaMode===2?el.clientHeight:1)
     const delta=Math.max(-.36,Math.min(.36,dy*(e.ctrlKey ? .006 : .00135)))
     if(c.radiusDamper.velocity*delta<0)c.radiusDamper.velocity=0
     c.setOrbit(undefined,undefined,c.goalSpherical.radius*Math.exp(delta))
   },{capture:true,passive:false})
   el.onclick=e=>{
     if(!start||!el.loaded||Math.hypot(e.clientX-start[0],e.clientY-start[1])>5)return
     const m=el.materialFromPoint(e.clientX,e.clientY)
     const s=samples.find(s=>s.name===m?.name)
     if(s)focus(s.id)
   }
   el.addEventListener('error',failed)
   el.addEventListener('environment-change',()=>{if(active()&&el.loaded)setLight(el,view)})
   el.addEventListener('load',()=>{
     if(!active())return
     const controls=el[Object.getOwnPropertySymbols(el).find(k=>k.description==='controls')]
     if(controls?.radiusDamper){
       const damper=controls.radiusDamper, step=damper.update
       // Use the current distance for the settling threshold, not the 60 m
       // safety limit. Otherwise the final part of close-up zoom snaps.
       damper.update=function(r,goal,dt){return step.call(this,r,goal,dt,Math.max(.01,goal))}
       damper.setDecayTime(62)
     }
     change()
     camera()
     el.jumpCameraToGoal()
     at('busy').hidden=true
     at('stats').textContent='可用通道 '+stage.querySelectorAll('[data-pass]:not(:disabled)').length+' / '+window.lookModes.length+'　·　次表面散射不支持'
   },{once:true})
   try{
     await ensureViewer()
     if(!active())return
     change()
     const offline=location.protocol==='file:'
     const src=offline?await offlineModel(file):file
     if(!active()){if(offline)URL.revokeObjectURL(src);return}
     if(offline)el.dataset.local=src
     el.src=src
   }catch{failed()}
 }
 at('edition').onchange=e=>load(e.target.value)
 root.configure=options=>{
   const old=config
   config={...defaults,...options}
   if(old?.treeOpen!==config.treeOpen)panel(!!config.treeOpen)
   if(old?.start!==config.start)focus(config.start==='glass'?14:Number(config.start),config.start==='glass')
   if(old?.edition!==config.edition)load(config.edition)
   else if(old.env!==config.env||old.fineRender!==config.fineRender||old.frameRate!==config.frameRate)
     change({env:config.env,fineRender:config.fineRender,frameRate:config.frameRate})
 }
}
