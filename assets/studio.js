(() => {
 const panel=$('#layout-panel'),root=document.documentElement
 panel.querySelector('header strong').firstChild.nodeValue='网站调试'
 const local=temporaryPreview
 const key='mika.parts.v1'
 let changes={},selected='',nodes=new Map()
 try{changes=JSON.parse(previewStore.getItem(key))||{}}catch{}
 const parts={...siteDefaults.parts,...changes}
 const bio=$('.about-bio'),second=bio.cloneNode(false)
 const paragraphs=bio.textContent.split(/\n\s*\n/)
 second.classList.add('about-second')
 bio.textContent=paragraphs.shift()
 second.textContent=paragraphs.join('\n\n')
 bio.after(second)
 for(const prefix of ['d:site:','m:site:']){
   const first=prefix+'about-text',next=prefix+'about-second'
   if(parts[first]?.text?.includes("\n\n")&&!parts[next]){
     const [intro,...rest]=parts[first].text.split(/\n\s*\n/)
     parts[first]={...parts[first],text:intro}
     parts[next]={...parts[first],text:rest.join('\n\n')}
   }
 }
 for(const id of Object.keys(parts)){
   if(!/^[dm]:site:(about|title$|line2$|subtitle$)/.test(id)||parts[id].text==null)continue
   const other=(id.startsWith('d:')?'m:':'d:')+id.slice(2)
   if(parts[other]?.text==null)parts[other]={...parts[other],text:parts[id].text}
 }
 const studio=document.createElement('section')
 studio.id='page-tools'
 studio.innerHTML=`
  <button id="save-defaults">保存修改</button>
  <button id="sync-works" style="width:100%;margin-top:6px">保存并同步作品</button>
  <small role="status"></small>
  <button id="pick-mode" aria-pressed="true" style="width:100%;margin:6px 0">点选编辑 · 开启</button>
  <small>点击页面部件编辑，按住 Alt 点击可正常浏览。</small>
  <button id="edit-about" style="width:100%;margin-top:6px">编辑「关于我」文字</button>
  <button id="sort-work" hidden>☰　作品内容排序</button>
  <button id="choose-video" hidden>添加视频</button>
  <button id="choose-model" hidden>＋ 添加模型</button>
  <details><summary>页面部件</summary>
    <select aria-label="选择页面部件" id="part-list"></select>
    <div id="about-quick" hidden></div>
    <textarea rows="3" id="part-text" aria-label="部件文字"></textarea>
    <label id="flow-label" hidden><input type="checkbox" id="flow-mode"> 自动排版</label>
    <div id="lab-fields" hidden>
      <small>展厅初始设置按宽窄屏保存。展台内的临时对照不会改动其他模型。</small>
      <label>默认版本<select name="edition"><option value="full">含 AO 和无光照</option><option value="raw">原工程</option></select></label>
      <label>起始镜头<select name="start"><option value="0">全景</option><option value="glass">透射对照</option></select></label>
      <label>环境光<select name="env"><option value="umbrella">白伞棚灯</option><option value="workshop">画室</option><option value="neutral">中性光</option></select></label>
      <label><input type="checkbox" name="fineRender"> 精细渲染</label>
      <label><input type="checkbox" name="adaptiveQuality"> 交互时动态画质</label>
      <label><input type="checkbox" name="showStats"> 性能面板</label>
      <label><input type="checkbox" name="treeOpen"> 默认打开场景结构</label>
    </div>
    <div id="model-source" hidden>
      <input id="model-file" type="file" accept=".glb,model/gltf-binary" hidden>
      <button id="import-model">选择本地 GLB</button>
      <small id="model-tip" role="status"></small>
      <input type="text" id="model-path" aria-label="3D 模型地址" placeholder="assets/library/模型.glb 或 HTTPS 链接">
      <div class="panel-actions"><button id="apply-model">应用地址</button><button id="remove-model">移除模型</button></div>
    </div>
    <div id="model-fields" hidden>
      <small>灯光、背景和通道设置全站共用，动作与镜头按作品设置。</small>
      <label>灯光预设<select name="lighting"><option value="umbrella">Studio White Umbrella · 白伞棚灯</option><option value="workshop">Artist Workshop · 画室</option><option value="neutral">中性环境光</option><option value="soft">明亮柔光</option><option value="contrast">高反差</option></select></label>
      <label>旋转 HDR<input type="range" name="rotationHDR" min="0" max="360" step="1"><output></output></label>
      <label>光照强度<input type="range" name="intensityHDR" min="0" max="4" step="0.05"><output></output></label>
      <label>曝光<input type="range" name="exposure" min="0.1" max="3" step="0.05"><output></output></label>
      <label>投影方式<select name="groundMode"><option value="auto">自动识别地面</option><option value="mesh">模型内投影</option><option value="base">仅底部阴影</option></select></label>
      <label title="只增强金属区域的反射。调至 0 使用原始环境反射。">金属反射<input type="range" name="metalBoost" min="0" max="2" step="0.05"><output></output></label>
      <label title="调节非金属表面的柔光、玻璃和清漆高光">材质补光<input type="range" name="surfaceBoost" min="0" max="2" step="0.05"><output></output></label>
      <label>主光强度<input type="range" name="keyLight" min="0" max="5" step="0.05"><output></output></label>
      <label>阴影强度<input type="range" name="shadow" min="0" max="2" step="0.05"><output></output></label>
      <label>柔和度<input type="range" name="softness" min="0" max="1" step="0.05"><output></output></label>
      <label hidden class="body-mode">原版配色<input type="checkbox" name="originalBody"></label>
      <label>精细渲染<input type="checkbox" name="fineRender"></label>
      <label title="仅在手动旋转、平移或缩放时降低绘制分辨率，停下后恢复">交互时动态画质<input type="checkbox" name="adaptiveQuality"></label>
      <label title="查看实际绘制帧率、分辨率、绘制次数和三角形数">性能面板<input type="checkbox" name="showStats"></label>
      <label>默认打开场景结构<input type="checkbox" name="treeOpen"></label>
      <label>景深<input type="checkbox" name="dof"></label>
      <label>焦点偏移<input type="range" name="focusOffset" min="-100" max="100" step="1"><output></output></label>
      <label>虚化强度<input type="range" name="dofStrength" min="0" max="3" step="0.05"><output></output></label>
      <label>辉光<input type="checkbox" name="bloom"></label>
      <label>辉光强度<input type="range" name="bloomStrength" min="0" max="3" step="0.05"><output></output></label>
      <label>亮度阈值<input type="range" name="bloomThreshold" min="0" max="2" step="0.05"><output></output></label>
      <label>扩散半径<input type="range" name="bloomRadius" min="0" max="4" step="0.1"><output></output></label>
      <label hidden id="clip-setting">播放动画<input type="checkbox" name="playClip"></label>
      <label hidden id="timeline-setting">显示时间线<input type="checkbox" name="showTimeline"></label>
      <label hidden id="clip-choice">动画片段<select name="clip"></select></label>
      <label>自动旋转<input type="checkbox" name="spin"></label>
      <label>初始角度<input type="range" name="angle" min="0" max="359"><output></output></label>
      <label>初始距离<input type="number" name="distance" step="any" min="0" required><span>%</span></label>
      <label>色调映射<select name="tone"><option value="aces">ACES · 默认</option><option value="linear">LookDev · 线性</option><option value="auto">中性 · 保留高光</option><option value="agx">AgX · 柔和高光</option></select></label>
      <label>显示通道<select name="channel">${window.lookGroups.map(([group,items])=>items.length?'<optgroup label="'+group+'">'+items.map(([k,v,,param,,approx])=>'<option value="'+k+'">'+v+(approx?' ≈':'')+(param?' · '+param:'')+'</option>').join('')+'</optgroup>':'').join('')}</select></label>
      <label>UV 棋盘缩放<input type="range" name="uvScale" min="0.1" max="4" step="0.05"><output></output></label>
      <label>叠加线框<input type="checkbox" name="wire"></label>
      <label>线框拓扑<select name="wireType"><option value="tri">三角面</option><option value="quad">四边面预览</option></select></label>
      <label>线框色<input type="color" name="wireColor"></label>
      <label>单面显示<input type="checkbox" name="singleSide"></label>
      <label>背景色<input type="color" name="backdrop"></label>
    </div>
    <div id="about-fields" hidden>
      <select id="about-image" aria-label="关于我主图"></select>
      <label>取景位置<input id="about-focus" type="range" min="0" max="100"><output></output></label>
    </div>
    <div id="video-fields" hidden>
      <label for="video-url">B 站链接或 BV 号</label>
      <input id="video-url" type="text" placeholder="粘贴视频链接或 BV 号" autocomplete="off">
      <small id="video-tip"></small>
      <button id="remove-video">移除视频</button>
    </div>
    <div class="axis">${['大小 %','水平 px','垂直 px'].map((name,i)=>`<label>${name}<input type="number" data-axis="${['size','x','y'][i]}" min="${i?-2400:20}" max="${i?2400:220}"></label>`).join('')}</div>
    <div id="format-tools" hidden>
      <div class="align-row" role="group" aria-label="水平对齐">
        <button data-align="left">左对齐</button><button data-align="center">居中</button><button data-align="right">右对齐</button>
      </div>
      <div id="type-tools">
        <div class="type-grid">
          <label>字体<select data-style="font"><option value="">原字体</option><option value="sans">微软雅黑</option><option value="serif">宋体</option><option value="kai">楷体</option><option value="arial">Arial</option><option value="times">Times</option><option value="mono">等宽</option></select></label>
          <label>字重<select data-style="weight"><option value="">原字重</option><option value="300">细体</option><option value="400">常规</option><option value="500">中等</option><option value="600">半粗</option><option value="700">粗体</option><option value="900">特粗</option></select></label>
          <label>字号 px<input type="number" data-style="fontSize" min="8" max="300" placeholder="默认"></label>
          <label>文字颜色<input type="color" data-style="color"></label>
          <label>行距（倍）<input type="number" data-style="leading" min=".7" max="4" step=".1" placeholder="默认"></label>
          <label>字距 px<input type="number" data-style="tracking" min="-15" max="60" step=".5" placeholder="默认"></label>
        </div>
      </div>
      <label id="media-width">视频宽度 %<input type="number" data-style="width" min="25" max="100" placeholder="100"></label>
      <button id="reset-format">还原排版</button>
    </div>
    <div class="panel-actions"><button id="part-toggle"></button><button id="part-reset">恢复部件</button></div>
    <small>自动排版时，下方内容随尺寸移动。关闭后可拖动定位。${local?'未保存的调整仅在当前页面生效。':'修改自动存为草稿。'}</small>
  </details>
  <details id="viewer-settings"><summary>大图查看器</summary>
    <label>按钮大小<input name="size" type="range" min="32" max="54"><output></output></label>
    <label>边距<input name="edge" type="range" min="4" max="36"><output></output></label>
    <label>显示序号<input name="count" type="checkbox"></label>
    <button type="button">重置查看器</button>
  </details>`
 panel.querySelector('header').after(studio)
 const status=studio.querySelector('[role=status]'),list=$('#part-list'),text=$('#part-text'),drawer=studio.querySelector('details')
 const initial=new WeakMap()
 const viewerSettings=$('#viewer-settings')
 const viewerKey=()=> (bounds.matches?'m:':'d:')+'image-view'
 function configureViewer(config){
   const {size=42,edge=18,count=true}=config||{}
   for(const [name,value] of Object.entries({size,edge})){
     const input=viewerSettings.querySelector('[name='+name+']')
     input.value=value
     input.nextElementSibling.value=input.value+'px'
     root.style.setProperty('--viewer-'+name,input.value+'px')
   }
   viewerSettings.querySelector('[name=count]').checked=count
   $('#image-view')?.classList.toggle('no-count',!count)
 }
 viewerSettings.oninput=()=>{
   const [size,edge,count]=viewerSettings.querySelectorAll('input')
   const config={size:size.valueAsNumber,edge:edge.valueAsNumber,count:count.checked}
   parts[viewerKey()]=changes[viewerKey()]=config
   configureViewer(config)
   try{previewStore.setItem(key,JSON.stringify(changes))}catch{}
   status.textContent=local?'临时预览 · 尚未保存':'本机草稿 · 尚未写入网站'
 }
 viewerSettings.querySelector('button').onclick=()=>{
   configureViewer(siteDefaults.parts?.[viewerKey()])
   viewerSettings.oninput()
 }
 addEventListener('DOMContentLoaded',()=>{
   const refreshViewer=()=>configureViewer(parts[viewerKey()])
   bounds.addEventListener('change',refreshViewer)
   refreshViewer()
 })
 const aboutImage=$('#about-image'),aboutFocus=$('#about-focus')
 const artOptions=new Map()
 artOptions.set('assets/motion/0.jpg','雾谷行者')
 if(window.aboutPhoto)artOptions.set(window.aboutPhoto,'关于我 · 文件夹主图')
 for(const [id,work] of features){if(!ids.includes(id))continue
   const images=work.images||work.labels.map((_,i)=>work.key==='motion'&&i===0?'assets/motion/0.jpg':'assets/web/'+work.key+i+'.webp')
   images.forEach((src,i)=>artOptions.set(src,work.title+' · '+(work.labels?.[i]||i+1)))
 }
 keyboardImages.forEach(item=>artOptions.set(item.src,'罗技键盘 · '+item.label))
 for(const [url,label] of artOptions)aboutImage.add(new Option(label,url))
 aboutImage.onchange=()=>{change({image:aboutImage.value,focus:null});focusPart()}
 aboutFocus.oninput=()=>{change({focus:+aboutFocus.value});aboutFocus.nextElementSibling.value=aboutFocus.value+'%'}
 const aboutSrc=c=>artOptions.has(c.image)?c.image:window.aboutPhoto||'assets/motion/0.jpg'
 const cropPosition=c=>c.focus??(aboutSrc(c)==='assets/motion/0.jpg'?63:50)
 const fonts={sans:'"Microsoft YaHei",sans-serif',serif:'SimSun,STSong,serif',kai:'KaiTi,STKaiti,serif',arial:'Arial,sans-serif',times:'"Times New Roman",serif',mono:'Consolas,monospace'}
 const styleInputs=Array.from(studio.querySelectorAll('[data-style]'))
 const alignButtons=Array.from(studio.querySelectorAll('[data-align]'))
 const typeTarget=el=>el.querySelector('.caption')||el.querySelector('.game-art + strong')||el
 function format(el,c){
   const target=typeTarget(el)
   if(!c.format && !target.hasAttribute('data-formatted'))return
   const fmt=c.format||{}
   target.toggleAttribute('data-formatted',!!c.format)
   if(fmt.align)target.dataset.alignment=fmt.align
   else delete target.dataset.alignment
   if(el.id==='project-video'){
     el.style.width=fmt.width?fmt.width+'%':''
     return
   }
   Object.assign(target.style,{
     textAlign:fmt.align||'',fontFamily:fonts[fmt.font]||'',fontWeight:fmt.weight||'',
     fontSize:fmt.fontSize?fmt.fontSize+'px':'',color:fmt.color||'',
     lineHeight:fmt.leading||'',letterSpacing:fmt.tracking!=null?fmt.tracking+'px':''
   })
 }
 function setFormat(delta){
   const format={...state(selected).format,...delta}
   change({format})
   alignButtons.forEach(b=>b.setAttribute('aria-pressed',b.dataset.align===format.align))
 }
 alignButtons.forEach(b=>b.onclick=()=>setFormat({align:b.dataset.align}))
 $('#reset-format').onclick=()=>{change({format:null});focusPart()}
 function fitPanel(){
   if(panel.hidden)return
   panel.style.top=Math.max(8,Math.min(panel.offsetTop,innerHeight-panel.offsetHeight-12))+'px'
 }
 const videoInput=$('#video-url'),chooseVideo=$('#choose-video')
 function videoHint(){
   const raw=videoInput.value.trim(),url=biliURL(raw)
   $('#video-tip').textContent=!raw?'未填链接时，访客看不到视频占位。':!url?'请输入有效的 B 站视频地址或 BV 号。':url.includes('/video/BV')?'点击作品封面可播放。链接已存为草稿，保存默认后生效。':'当前链接跳转到 B 站。需要页内播放时请填写 BV 号。'
   $('#remove-video').disabled=!raw
   chooseVideo.textContent=projectRecord(+detail.dataset.project).bili?'编辑视频':'＋ 添加视频'
 }
 chooseVideo.onclick=()=>{
   drawer.open=true
   selected=[...nodes.keys()].find(k=>k.endsWith(':video'))
   focusPart()
   videoInput.focus({preventScroll:true})
   nodes.get(selected)?.el.scrollIntoView({block:'nearest'})
 }
 videoInput.oninput=()=>{
   const raw=videoInput.value.trim()
   if(!raw||biliURL(raw)){
     setProjectVideo(+detail.dataset.project,raw)
     if(raw&&state(selected).off){change({off:false});$('#part-toggle').textContent='隐藏部件'}
     status.textContent='视频草稿已更新 · 尚未写入网站'
   }
   videoHint()
 }
 $('#remove-video').onclick=()=>{videoInput.value='';videoInput.oninput()}
 const bounds=matchMedia('(max-width:700px), (max-aspect-ratio:4/5)')
 let count=0,stamp=0
 document.addEventListener('click',e=>{
   if(!e.target.closest('#detail .case-bar span,#arcade header strong,#documents header strong'))return
   const now=performance.now()
   count=now-stamp<900?count+1:1
   stamp=now
   if(count===5){count=0;toggleLayout();drawer.open=true}
 })
 function state(id){return parts[id]||{}}
 const modelFields=$('#model-fields')
 const modelButton=$('#choose-model'),modelFile=$('#model-file'),modelPath=$('#model-path'),modelTip=$('#model-tip')
 const presets={
   umbrella:{exposure:1,shadow:1,softness:1},
   workshop:{exposure:1,shadow:1,softness:1},
   neutral:{exposure:1,shadow:1,softness:1},
   soft:{exposure:1.35,shadow:.45,softness:1},
   contrast:{exposure:.9,shadow:1.45,softness:.25}
 }
 const hdrZero=70
 const defaultTone='aces'
 const rateLabel='<label title="视窗帧率上限，实际帧率取决于屏幕和 GPU">视窗上限<select name="frameRate">'+[240,165,144,120,90,60].map(rate=>'<option value="'+rate+'">'+rate+' Hz</option>').join('')+'</select></label>'
 for(const id of ['#model-fields','#lab-fields'])$(id).insertAdjacentHTML('beforeend',rateLabel)
 const fxDefaults={frameRate:'240',fineRender:true,adaptiveQuality:false,showStats:false,dof:false,focusOffset:0,dofStrength:1,bloom:false,bloomStrength:.55,bloomThreshold:.7,bloomRadius:1.5}
 const modelKeys=['playClip','clip','focusOffset','originalBody','groundMode','treeOpen']
 const viewerKeys=[...Object.keys(fxDefaults).filter(k=>k!=='focusOffset'),'rotationHDR','intensityHDR','metalBoost','surfaceBoost','relativeHDR','exposure','keyLight','shadow','softness','lighting','backdrop','tone','channel','uvScale','wire','wireType','wireColor','singleSide','spin','showTimeline']
 let viewerPreview={}

 function modelConfig(c){
   const v={...fxDefaults,treeOpen:false,metalBoost:1,surfaceBoost:1,groundMode:'auto',keyLight:2.4,originalBody:true,spin:true,angle:335,distance:105,backdrop:'#767676',tone:defaultTone,channel:'final',uvScale:1,wire:false,wireType:'tri',wireColor:'#c0ff35',singleSide:false,lighting:'umbrella',rotationHDR:0,intensityHDR:1,...presets.umbrella,...c.modelView}
   // Older saved angles were absolute, including explicit 0°.
   if(c.modelView?.rotationHDR!=null&&!v.relativeHDR)v.rotationHDR=(v.rotationHDR-hdrZero+360)%360
   v.relativeHDR=true
   Object.assign(v,parts.viewerDefaults,viewerPreview)
   if(v.channel==='wire'){v.channel='final';v.wire=true}
   return v
 }
 modelButton.onclick=()=>{
   drawer.open=true
   selected=[...nodes.keys()].find(k=>k.endsWith(':model'))
   focusPart()
   nodes.get(selected)?.el.scrollIntoView({block:'center'})
   const settings=labFields.hidden?$('#model-source'):labFields
   settings.scrollIntoView({block:'nearest'})
 }
 function updateModelSource(id,value){
   setProjectModel(id,value)
   if(detail.open&&+detail.dataset.project===id){
     const top=detail.scrollTop
     routeDetail()
     detail.scrollTop=top
     refresh()
     if(value&&state(selected).off){change({off:false});focusPart()}
     nodes.get(selected)?.el.scrollIntoView({block:'center'})
   }
   status.textContent=value?'模型已更新 · 请预览后设为网站默认':'已移除模型引用 · 未删除文件'
 }
 $('#import-model').onclick=()=>modelFile.click()
 modelFile.onchange=async()=>{
   const file=modelFile.files[0]
   if(!file)return
   const id=+detail.dataset.project
   modelFile.value=''
   $('#import-model').disabled=$('#save-defaults').disabled=true
   modelTip.textContent='正在导入模型…'
   try{updateModelSource(id,await importProjectGLB(file))}
   catch(e){modelTip.textContent=e.message}
   finally{$('#import-model').disabled=$('#save-defaults').disabled=false}
 }
 $('#apply-model').onclick=()=>{
   const value=modelPath.value.trim()
   if(!/^(assets\/[^?#]+\.glb|https:\/\/[^\s]+)$/i.test(value)||value.includes('../')){
     modelTip.textContent='请填网站内的 GLB 路径或 HTTPS 模型直链。';return
   }
   updateModelSource(+detail.dataset.project,value)
 }
 $('#remove-model').onclick=()=>updateModelSource(+detail.dataset.project,'')
 const hdrEnvironments={
   umbrella:{src:'assets/studio-umbrella.hdr',offline:'umbrellaHDR'},
   workshop:{src:'assets/artist-workshop.hdr',offline:'workshopHDR'}
 }
 function offlineEnvironment(env){
   env.ready??=new Promise((resolve,reject)=>{
     const script=document.createElement('script')
     script.src=env.src+'.js'
     script.onload=()=>{
       script.remove()
       const url=window[env.offline]
       if(url)resolve(url)
       else reject(Error('离线环境图无效 '+env.src))
     }
     script.onerror=()=>{script.remove();reject(Error('无法读取离线环境图 '+env.src))}
     document.head.append(script)
   }).catch(error=>{env.ready=null;throw error})
   return env.ready
 }
 function environment(mv,lighting){
   mv.dataset.lighting=lighting
   const request=mv.hdrRequest=(mv.hdrRequest||0)+1
   const active=()=>mv.isConnected && mv.hdrRequest===request
   const env=hdrEnvironments[lighting]
   delete mv.dataset.hdr
   delete mv.retryEnvironment
   if(!env){
     mv.setAttribute('environment-image',lighting==='contrast'?'legacy':'neutral')
     return
   }
   // Cold starts show the model under neutral light. On a switch retain
   // the previous light until the replacement has actually been decoded.
   if(!mv.loaded)mv.setAttribute('environment-image','neutral')
   mv.dataset.hdr='loading'
   async function start(){
     if(!active())return
     try{
       const url=location.protocol==='file:'?await offlineEnvironment(env):env.src
       if(!active())return
       // Preload through the viewer's own promise/texture cache. Switching
       // edition or lighting cannot let a slower request win the race.
       await window.ModelViewerElement.portfolioThree.preloadHDR(mv,url)
       if(!active())return
       mv.setAttribute('environment-image',url)
       delete mv.dataset.hdr
     }catch(error){
       if(!active())return
       console.warn('HDR 未载入，保留预览光照',error)
       mv.retryEnvironment=()=>environment(mv,lighting)
       mv.dataset.hdr='failed'
     }
   }
   if(mv.loaded)start()
   else mv.addEventListener('load',()=>requestAnimationFrame(start),{once:true})
 }
 // The bundled model-viewer exposes its Three.js scene via a symbol.
 // Isolate this adapter and guard it when replacing the viewer library.
 function setLight(mv,v){
   const symbol=Object.getOwnPropertySymbols(mv).find(k=>k.description==='scene')
   const scene=mv[symbol]
   if(!scene?.environmentRotation||!scene.queueRender)return false
   // The turntable rotates the model, not the camera. Keep the HDR fixed in model space.
   if(!mv.syncHDR){
     const before=scene.onBeforeRender
     mv.syncHDR=()=>{scene.environmentRotation.y=mv.hdrOffset+(scene.yaw||0)}
     scene.onBeforeRender=function(...args){before?.apply(this,args);mv.syncHDR()}
   }
   mv.hdrOffset=((Number(v.rotationHDR)+hdrZero)%360)*Math.PI/180
   mv.syncHDR()
   scene.environmentIntensity=v.intensityHDR
   scene.queueRender()
   return true
 }
 const lightNames=['rotationHDR','intensityHDR','metalBoost','surfaceBoost','exposure','tone','groundMode','keyLight','shadow','softness']
 const units={focusOffset:'%',uvScale:'×',rotationHDR:'°',intensityHDR:'×',metalBoost:'×',surfaceBoost:'×',angle:'°',distance:'%'}
 function lightValue(input){
   return (input.step==='0.05'?Number(input.value).toFixed(2):input.value)+(units[input.name]||'')
 }
 function changeLight(el,delta){
   const entry=[...nodes].find(([,v])=>v.el===el)
   if(!entry)return
   const initial=modelConfigFor(el)
   const canOverlay=name=>['final','raw','clay','surface'].includes(name)
   if(delta.dofStrength!=null||delta.focusOffset!=null)delta.dof??=true
   if(delta.bloomStrength!=null||delta.bloomThreshold!=null||delta.bloomRadius!=null)delta.bloom??=true
   if(delta.uvScale!=null)delta.channel='uv'
   if(delta.channel&&!canOverlay(delta.channel))delta.wire=false
   if(delta.wireType||delta.wireColor)delta.wire=true
   if(delta.wire&&!canOverlay(delta.channel||initial.channel))delta.channel='clay'
   const common=viewerKeys.some(k=>k in delta)
   const id=entry[0],view={...modelConfig(state(id)),...el.previewLight,...delta}
   if(local||!panel.hidden){
     if(common){
       parts.viewerDefaults=changes.viewerDefaults=Object.fromEntries(viewerKeys.map(k=>[k,view[k]]))
       viewerPreview={}
     }
     delete el.previewLight
     parts[id]=changes[id]={...state(id),modelView:view}
     const other=(id[0]==='d'?'m':'d')+id.slice(1)
     const shared=Object.fromEntries([...viewerKeys,...modelKeys].map(k=>[k,view[k]]))
     parts[other]=changes[other]={...state(other),modelView:{...state(other).modelView,...shared}}
     try{previewStore.setItem(key,JSON.stringify(changes))}catch{}
     status.textContent=local?'查看器预览 · 点「保存修改」写入网站':'查看器预览 · 尚未写入网站'
   }else{
     const own={...el.previewLight}
     for(const [k,value] of Object.entries(delta)){
       if(viewerKeys.includes(k))viewerPreview[k]=value
       else own[k]=value
     }
     el.previewLight=own
   }
   configureModel(el,state(id),true)
   if(selected===id)modelInputs(state(id))
 }
 function bindTimeline(mv){
   const bar=document.createElement('div')
   bar.className='clip-time'
   bar.innerHTML='<span></span><input type="range" min="0" max="10000" step="1" aria-label="动画时间线"><span></span>'
   mv.after(bar)
   const [now,slider,total]=bar.children
   let frame=0,dragging=false,resume=false
   function clock(t){
     const cs=Math.round(t*100)
     return Math.floor(cs/6000)+':'+String(Math.floor(cs/100)%60).padStart(2,'0')+'.'+String(cs%100).padStart(2,'0')
   }
   function draw(){
     cancelAnimationFrame(frame)
     if(!bar.isConnected||bar.hidden)return
     const duration=mv.duration||0
     const time=mv.currentTime||0
     slider.disabled=!duration
     if(!dragging)slider.value=duration?time/duration*10000:0
     const label=clock(time),end=clock(duration)
     if(now.textContent!==label){
       now.textContent=label
       slider.setAttribute('aria-valuetext',label+' / '+end)
     }
     if(total.textContent!==end)total.textContent=end
     if(!mv.paused&&!dragging&&mv.modelIsVisible!==false)frame=requestAnimationFrame(draw)
   }
   slider.onpointerdown=e=>{
     if(!e.isPrimary||e.button!==0)return
     dragging=true
     resume=!mv.paused
     slider.setPointerCapture(e.pointerId)
     mv.pause()
   }
   slider.oninput=()=>{
     mv.currentTime=slider.valueAsNumber/10000*mv.duration
     draw()
   }
   slider.onlostpointercapture=()=>{
     if(!dragging)return
     dragging=false
     if(resume)mv.play()
     draw()
   }
   for(const event of ['play','pause','model-visibility'])mv.addEventListener(event,draw)
   return visible=>{bar.hidden=!visible;draw()}
 }
 function syncClips(el,view){
   const mv=el.querySelector('model-viewer')
   const clips=mv?.availableAnimations||[]
   const box=el.querySelector('.light-tools')
   if(!box)return
   const play=el.querySelector('.clip-play')
   play.hidden=!clips.length
   const active=view.playClip??!matchMedia('(prefers-reduced-motion:reduce)').matches
   const name=clips.includes(view.clip)?view.clip:clips[0]
   const fill=select=>{
     if(select.dataset.names!==JSON.stringify(clips)){
       select.replaceChildren(...clips.map(n=>new Option(n,n)))
       select.dataset.names=JSON.stringify(clips)
     }
     select.value=name||''
   }
   const list=el.querySelector('.clip-list')
   list.parentElement.hidden=clips.length<2
   list.title=name||''
   fill(list)
   if(nodes.get(selected)?.el===el){
     $('#clip-setting').hidden=!clips.length
     $('#timeline-setting').hidden=!clips.length
     $('#clip-choice').hidden=clips.length<2
     fill(modelFields.querySelector('[name=clip]'))
   }
   if(!clips.length)return
   if(mv.animationName!==name){
     mv.animationName=name
     mv.currentTime=0
   }
   if(active&&mv.paused)mv.play()
   if(!active&&!mv.paused)mv.pause()
   mv.refreshTimeline??=bindTimeline(mv)
   mv.refreshTimeline(view.showTimeline!==false)
   const destination=view.showTimeline===false?box.querySelector('.viewer-rail'):el.querySelector('.clip-time')
   if(play.parentElement!==destination){
     if(view.showTimeline===false)destination.querySelector('.bg-picker').before(play,list.parentElement)
     else destination.prepend(play,list.parentElement)
   }
   const action=active?'暂停':'播放'
   play.title=action+'动画'
   play.setAttribute('aria-label',play.title)
   play.dataset.playing=String(active)
   play.textContent=view.showTimeline===false?action:''
   play.onclick=()=>changeLight(el,{playClip:mv.paused})
   list.onchange=()=>changeLight(el,{clip:list.value,playClip:true})
 }
 function lightTools(el,view){
   let box=el.querySelector('.light-tools')
   if(!box){
     box=document.createElement('div')
     box.className='light-tools'
     box.innerHTML='<button type="button" class="light-toggle" aria-expanded="false">灯光</button><div class="light-sheet" hidden><div class="light-bar"><button type="button">复位</button></div></div>'
     const [toggle,reset]=box.querySelectorAll('button')
     const sheet=box.querySelector('.light-sheet')
     const stage=el.querySelector('.model-stage')
     const rail=document.createElement('div')
     rail.className='viewer-rail'
     rail.innerHTML='<button type="button" class="expand-view">全屏</button><button type="button" aria-label="放大">＋</button><button type="button" aria-label="缩小">−</button><button type="button" class="camera-home" title="恢复初始镜头">归位</button><button type="button" class="clip-play" hidden></button><label class="bg-picker">背景<input type="color" name="backdrop" aria-label="模型背景色"></label>'
     const [full,plus,minus]=rail.querySelectorAll('button')
     plus.onclick=()=>stage.querySelector('model-viewer')?.zoom(2)
     minus.onclick=()=>stage.querySelector('model-viewer')?.zoom(-2)
     rail.querySelector('.camera-home').onclick=()=>{
       const mv=stage.querySelector('model-viewer')
       if(!mv?.loaded)return
       mv.cameraTarget='auto auto auto'
       // Ask model-viewer to recalculate its orbit bounds before resetting.
       mv.requestUpdate('maxCameraOrbit')
       mv.cameraOrbit=mv.getAttribute('camera-orbit')
       mv.resetTurntableRotation()
       mv.jumpCameraToGoal()
     }
     rail.querySelector('input').oninput=e=>changeLight(el,{backdrop:e.target.value})
     const fullLabel=()=>full.textContent=document.fullscreenElement===stage||stage.classList.contains('screen-fit')?'退出':'全屏'
     stage.onfullscreenchange=fullLabel
     full.onclick=async()=>{
       if(document.fullscreenElement===stage)return document.exitFullscreen()
       if(stage.classList.contains('screen-fit'))stage.classList.remove('screen-fit')
       else try{await stage.requestFullscreen()}catch{stage.classList.add('screen-fit')}
       fullLabel()
     }
     rail.append(toggle)
     box.prepend(rail)
     rail.querySelector('.clip-play').insertAdjacentHTML('afterend','<label class="clip-picker" hidden>动作<select class="clip-list" aria-label="动画片段"></select></label>')
     const select=modelFields.querySelector('select[name=lighting]').cloneNode(true)
     select.setAttribute('aria-label','灯光预设')
     select.onchange=()=>changeLight(el,{lighting:select.value,...presets[select.value]})
     reset.before(select)
     for(const name of lightNames){
       const label=modelFields.querySelector('[name="'+name+'"]').parentElement.cloneNode(true)
       const input=label.querySelector('input,select')
       if(input.tagName==='SELECT'){
         input.style.cssText='grid-column:2/-1;width:100%'
         input.onchange=()=>changeLight(el,{[name]:input.value})
       }else input.oninput=()=>changeLight(el,{[name]:input.valueAsNumber})
       sheet.append(label)
     }
     const effects=document.createElement('button')
     effects.type='button'
     effects.className='fx-toggle'
     rail.append(effects)
     const fx=document.createElement('div')
     fx.className='light-sheet fx-sheet'
     fx.hidden=true
     fx.innerHTML='<div class="light-bar"><strong>渲染与镜头效果</strong><button type="button">复位</button></div>'
     fx.querySelector('button').onclick=()=>changeLight(el,{...fxDefaults})
     box.append(fx)
     for(const name of [...Object.keys(fxDefaults),'originalBody']){
       const label=modelFields.querySelector('[name="'+name+'"]').parentElement.cloneNode(true)
       const input=label.querySelector('input,select')
       if(name==='frameRate')input.style.cssText='grid-column:2/-1;width:100%'
       input.oninput=()=>changeLight(el,{[name]:name==='frameRate'?input.value:input.type==='checkbox'?input.checked:input.valueAsNumber})
       if(name==='originalBody'){
         label.firstChild.textContent='原版配色 · 关闭后机身受光'
         sheet.prepend(label)
       }
       else fx.append(label)
     }
     fx.insertAdjacentHTML('beforeend','<small>点击模型对焦，向左调近，向右调远。</small><button type="button" class="fx-final">切回最终渲染查看效果</button>')
     fx.querySelector('.fx-final').onclick=()=>changeLight(el,{channel:'final',wire:false})
     const structure=document.createElement('button'),tree=document.createElement('div')
     structure.type='button'
     structure.className='scene-toggle'
     structure.title='场景结构'
     tree.className='light-sheet scene-tree'
     rail.append(structure)
     box.append(tree)
     const panels=[[toggle,sheet,'灯光'],[effects,fx,'效果'],[structure,tree,'结构']]
     function show(active){
       for(const [button,tab,title] of panels){
         tab.hidden=active!==tab
         button.setAttribute('aria-expanded',String(!tab.hidden))
         button.textContent=tab.hidden?title:'收起'
       }
       updateSpin(el)
     }
     for(const [button,tab] of panels)button.onclick=()=>show(tab.hidden?tab:null)
     box.startTree=open=>show(open?tree:null)
     show(null)
     box.onkeydown=e=>{
       const active=panels.find(([,tab])=>!tab.hidden)
       if(e.key==='Escape'&&active){e.stopPropagation();show(null);active[0].focus()}
     }
     reset.onclick=()=>changeLight(el,{rotationHDR:0,intensityHDR:1,metalBoost:1,surfaceBoost:1,keyLight:2.4,groundMode:'auto',tone:defaultTone,...presets[modelConfigFor(el).lighting]})
     el.querySelector('.model-stage').append(box)
   }
   if(box.treeDefault!==!!view.treeOpen){
     box.treeDefault=!!view.treeOpen
     box.startTree(box.treeDefault)
   }
   box.querySelector('[name=frameRate]').value=view.frameRate
   box.querySelector('[name=lighting]').value=view.lighting
   box.querySelector('[name=groundMode]').value=view.groundMode
   box.querySelector('[name=tone]').value=view.tone
   box.querySelector('[name=backdrop]').value=view.backdrop
   box.querySelector('.fx-final').hidden=view.channel==='final'&&!view.wire
   box.querySelector('.body-mode').hidden=!el.hasAttribute('data-sentinel')
   for(const input of box.querySelectorAll('.light-sheet input[name]')){
     if(input.type==='checkbox'){input.checked=view[input.name];continue}
     input.value=view[input.name]
     input.nextElementSibling.value=lightValue(input)
   }
   return box
 }
 function modelConfigFor(el){
   const entry=[...nodes].find(([,v])=>v.el===el)
   return {...modelConfig(state(entry?.[0])),...el.previewLight}
 }
 function updateSpin(el){
   const open=!!el.querySelector('.viewer-rail [aria-expanded=true]')
   const editing=nodes.get(selected)?.el===el&&modelFields.contains(document.activeElement)&&document.activeElement.name!=='spin'
   const mv=el.querySelector('model-viewer')
   const frozen=mv?.availableAnimations?.length&&mv.paused
   mv?.toggleAttribute('auto-rotate',!frozen&&!open&&!editing&&modelConfigFor(el).spin&&!matchMedia('(prefers-reduced-motion:reduce)').matches)
 }
 for(const event of ['focusin','focusout'])modelFields.addEventListener(event,()=>{
   const el=nodes.get(selected)?.el
   if(el)queueMicrotask(()=>updateSpin(el))
 })
 // Use the same dolly for wheel, pinch, keyboard and the +/- buttons.
 // The bundled controller interpolates toward a fixed zoom limit, so passing
 // Infinity would break damping and the near/far planes. Fit them as we move.
 function freeZoom(mv){
   const controls=mv[Object.getOwnPropertySymbols(mv).find(k=>k.description==='controls')]
   if(!controls?.adjustOrbit||!controls.goalSpherical||!controls.updateNearFar)return
   mv.minCameraOrbit='auto auto 0m'
   // Keep tap-to-focus on geometry. The native miss handler resets the
   // target and zooms out, which is especially disruptive with free zoom.
   const scene=controls.scene
   if(controls.recenter&&scene?.positionAndNormalFromPoint){
     controls.recenter=function(event){
       const {clientX:x,clientY:y}=event
       if(performance.now()-this.startTime>300||
          Math.abs(x-this.startPointerPosition.clientX)>2||
          Math.abs(y-this.startPointerPosition.clientY)>2)return
       const hit=scene.positionAndNormalFromPoint(scene.getNDC(x,y))
       if(!hit)return
       const point=scene.target.worldToLocal(hit.position)
       scene.setTarget(point.x,point.y,point.z)
     }
   }
   const original=controls.adjustOrbit
   controls.adjustOrbit=function(theta,phi,zoom){
     original.call(this,theta,phi,0)
     if(!zoom)return
     const radius=this.goalSpherical.radius*Math.exp(zoom)
     if(!(radius>0&&Number.isFinite(radius)))return
     this.options.maximumRadius=Math.max(radius,this.spherical.radius)
     this.setOrbit(undefined,undefined,radius)
   }
   let lastRadius
   mv.addEventListener('camera-change',()=>{
     const radius=mv.getCameraOrbit().radius
     if(radius===lastRadius||!(radius>0))return
     lastRadius=radius
     controls.updateNearFar(0,2*Math.max(radius,controls.scene.farRadius()))
   })
 }
 function configureModel(el,c,lightOnly=false){
   const view={...modelConfig(c),...el.previewLight}
   const box=lightTools(el,view)
   el.style.setProperty('--model-bg',view.backdrop)
   const mv=el.querySelector('model-viewer')
   if(!mv)return
   if(!mv.lightBound){
     mv.lightBound=true
     freeZoom(mv)
     const refreshLight=()=>setLight(mv,modelConfigFor(el))
     mv.addEventListener('load',()=>configureModel(el,{modelView:modelConfigFor(el)},true))
     mv.addEventListener('environment-change',refreshLight)
     for(const event of ['play','pause'])mv.addEventListener(event,()=>updateSpin(el))
   }
   if(!mv.loaded)mv.toneMapping=view.tone
   window.applyLook(mv,view,delta=>changeLight(el,delta))
   syncClips(el,view)
   const supported=setLight(mv,view)
   for(const input of box.querySelectorAll('[name=rotationHDR],[name=intensityHDR]'))input.disabled=!supported
   if(mv.dataset.lighting!==view.lighting)environment(mv,view.lighting)
   if(mv.exposure!==view.exposure)mv.exposure=view.exposure
   const meshMode=!!mv.portfolioGround?.activeMode
   const auto=box.querySelector('[name=groundMode] option')
   const label=mv.portfolioGround?.floor?'自动 · 模型内投影':'自动 · HDR 地面投影'
   if(auto.textContent!==label)auto.textContent=label
   box.querySelector('[name=keyLight]').closest('label').hidden=!meshMode
   const baseShadow=meshMode&&!mv.portfolioGround.contact?0:view.shadow
   if(mv.shadowIntensity!==baseShadow)mv.shadowIntensity=baseShadow
   if(!meshMode && mv.shadowSoftness!==view.softness)mv.shadowSoftness=view.softness
   updateSpin(el)
   if(lightOnly)return
   const distance=Number(view.distance)>0?Number(view.distance):105
   const orbit=view.angle+'deg 75deg '+distance+'%'
   if(mv.getAttribute('camera-orbit')!==orbit){
     // Re-establish the starting radius even after the user has zoomed in.
     mv.maxCameraOrbit='auto auto '+Math.max(100,distance/1.05)+'%'
     mv.setAttribute('camera-orbit',orbit)
   }
 }
 window.applyModelView=el=>{
   for(const [id,item] of nodes)if(item.el===el&&el.matches('.sentinel-viewer'))configureModel(el,state(id))
 }
 function modelInputs(c){
   const current=nodes.get(selected)?.el
   const view={...modelConfig(c),...current?.previewLight}
   modelFields.querySelector('.body-mode').hidden=!current?.hasAttribute('data-sentinel')
   if(current)syncClips(current,view)
   for(const option of modelFields.querySelectorAll('[name=channel] option')){
     option.disabled=!!current?.querySelector('[data-pass="'+option.value+'"]:disabled')
     if(option.disabled&&option.value===view.channel)view.channel='final'
   }
   for(const input of modelFields.querySelectorAll('input,select')){
     if(input.type==='checkbox')input.checked=['treeOpen','wire','singleSide','fineRender','adaptiveQuality','showStats','dof','bloom','originalBody'].includes(input.name)?view[input.name]:input.name==='showTimeline'?view.showTimeline!==false:input.name==='spin'?view.spin:(view.playClip??!matchMedia('(prefers-reduced-motion:reduce)').matches)
     else if(input.name!=='clip')input.value=view[input.name]
     if(input.type==='range')input.nextElementSibling.value=lightValue(input)
   }
 }
 const initialDistance=modelFields.querySelector('[name=distance]')
 initialDistance.onblur=()=>{
   if(!(initialDistance.valueAsNumber>0))initialDistance.value=modelConfig(state(selected)).distance
 }
 modelFields.oninput=e=>{
   const input=e.target
   if(input.name==='distance'&&!(input.valueAsNumber>0))return
   const value=input.type==='checkbox'?input.checked:['range','number'].includes(input.type)?input.valueAsNumber:input.value
   const preset=input.name==='lighting'?presets[value]:{}
   if(viewerKeys.includes(input.name)||modelKeys.includes(input.name)){
     const el=nodes.get(selected).el
     changeLight(el,{...preset,...(input.name==='clip'?{playClip:true}:{}),[input.name]:value})
     return
   }
   change({modelView:{...modelConfig(state(selected)),...preset,[input.name]:value}})
   modelInputs(state(selected))
 }
 const labFields=$('#lab-fields')
 labFields.onchange=e=>change({lab:{...state(selected).lab,[e.target.name]:e.target.type==='checkbox'?e.target.checked:e.target.value}})
 function update(el,id){
   const c=state(id)
   if(el.matches('.material-studio')){
     const work=features.get(+detail.dataset.project)
     if(!el.configure)window.mountMaterialStudio(el,work,{environment,setLight,rateLabel})
     el.configure(c.lab||{})
   }
   if(el.matches('.sentinel-viewer'))configureModel(el,c)
   if(el.id==='about-art'){
     const img=el.querySelector('img'),src=aboutSrc(c)
     if(img.getAttribute('src')!==src)img.src=src
     img.alt=artOptions.get(src)
     img.style.objectPosition=cropPosition(c)+'% 50%'
   }
   const label=el.matches('nav .contact') ? el.querySelector('span') : el
   if(!initial.has(el))initial.set(el,label.innerText||label.textContent)
   if(!label.childElementCount && (c.text!=null||el.dataset.overridden)){
     label.textContent=c.text??initial.get(el);el.dataset.overridden='1'
   }
   if(el.matches('footer small'))el.classList.toggle('custom-note',el.textContent!=='原型示例邮箱')
   if(el.matches('footer a[href^="mailto:"]')){
     const address=el.textContent.trim()
     el.setAttribute('href','mailto:'+encodeURIComponent(address).replace('%40','@'))
     root.classList.toggle('has-contact',!!address&&address!=='hello@example.com')
   }
   const flow=detail.contains(el)&&c.flow!==false
   el.classList.toggle('auto-flow',flow)
   el.classList.toggle('adjusted',!flow&&!!(c.x||c.y||c.size))
   el.style.setProperty('--block-gap',(c.gap||0)+'px')
   el.style.setProperty('--move-x',(c.x||0)+'px')
   el.style.setProperty('--move-y',(c.y||0)+'px')
   el.style.setProperty('--zoom',(c.size||100)/100)
   format(el,c)
   el.classList.toggle('part-off',!!c.off)
   el.classList.toggle('part-picked',!panel.hidden&&drawer.open&&selected===id)
 }
 function focusPart(){
   const item=nodes.get(selected)
   if(!item)return
   const c=state(selected)
   list.value=selected
   const quick=$('#about-quick')
   quick.hidden=!selected.includes(':site:about')
   if(!quick.hidden){
     quick.replaceChildren()
     for(const [id,entry] of nodes){
       if(!id.includes(':site:about')||entry.noText)continue
       const button=document.createElement('button')
       button.textContent=entry.label.replace('关于我 · ','')
       button.setAttribute('aria-pressed',String(id===selected))
       button.onclick=()=>selectAbout(id)
       quick.append(button)
     }
   }
   const video=selected.endsWith(':video')
   labFields.hidden=!item.el.matches('.material-studio')
   if(!labFields.hidden){
     const start=labFields.querySelector('[name=start]')
     const samples=features.get(+detail.dataset.project).studio.samples
     start.length=2
     for(const s of samples)start.add(new Option(String(s.id).padStart(2,'0')+' '+s.title,s.id))
     for(const input of labFields.querySelectorAll('select'))input.value=c.lab?.[input.name]??input.options[0].value
     labFields.querySelector('[name=fineRender]').checked=c.lab?.fineRender!==false
     for(const name of ['treeOpen','adaptiveQuality','showStats'])
       labFields.querySelector('[name="'+name+'"]').checked=!!c.lab?.[name]
   }
   const model=selected.endsWith(':model')&&labFields.hidden
   $('#model-source').hidden=!model
   if(model){
     const source=projectRecord(+detail.dataset.project).model||''
     modelPath.value=source
     $('#remove-model').disabled=!source
     $('#import-model').textContent=source?'更换本地 GLB':'选择本地 GLB'
     modelTip.textContent=stagedModels.has(source)?stagedModels.get(source).name+' · 临时预览，刷新前请设为默认。':'支持自带贴图的 GLB 2.0，最大 64 MB。'
   }
   modelFields.hidden=!item.el.matches('.sentinel-viewer')
   if(!modelFields.hidden)modelInputs(c)
   const isArt=item.el.id==='about-art'
   $('#about-fields').hidden=!isArt
   if(isArt){
     aboutImage.value=aboutSrc(c)
     aboutFocus.value=cropPosition(c)
     aboutFocus.nextElementSibling.value=aboutFocus.value+'%'
   }
   const target=typeTarget(item.el)
   const typographic=target.matches('h1,h2,h3,p,figcaption,span,strong,a,b,.eyebrow,.caption,#english,.tabs button')&&!target.querySelector('svg,img')
   $('#format-tools').hidden=!video&&!typographic
   $('#type-tools').hidden=video
   $('#media-width').hidden=!video
   if((typographic||video)&&!panel.hidden){
     const fmt=c.format||{}
     const rgb=getComputedStyle(target).color.match(/\d+/g)?.slice(0,3)
     for(const input of styleInputs){
       input.value=fmt[input.dataset.style]??(input.type==='color'&&rgb?'#'+rgb.map(n=>(+n).toString(16).padStart(2,'0')).join(''):'')
     }
     alignButtons.forEach(b=>b.setAttribute('aria-pressed',b.dataset.align===fmt.align))
   }
   $('#video-fields').hidden=!video
   if(video){videoInput.value=projectRecord(+detail.dataset.project).bili;videoHint()}
   const flow=item.el.classList.contains('auto-flow')
   $('#flow-label').hidden=!detail.open
   $('#flow-mode').checked=flow
   studio.querySelectorAll('[data-axis]').forEach(input=>{
     const axis=input.dataset.axis
     input.parentNode.hidden=flow&&axis==='x'
     if(axis==='y'){
       input.parentNode.firstChild.textContent=flow?'下方间距 px':'垂直 px'
       input.min=flow?0:-2400
     }
     input.value=c[flow&&axis==='y'?'gap':axis]??(axis==='size'?100:0)
   })
   studio.querySelector('.axis').classList.toggle('flow-axis',flow)
   text.hidden=!item.copyField&&((item.el.childElementCount>0&&!item.el.matches('nav .contact'))||item.noText)
   text.value=item.copyField?projectRecord(+detail.dataset.project)[item.copyField]:c.text??initial.get(item.el)
   text.placeholder='输入'+item.label
   text.rows=item.copyField==='story'?6:3
   $('#part-toggle').textContent=c.off?'恢复显示':'隐藏部件'
   nodes.forEach(({el},id)=>el.classList.toggle('part-picked',!panel.hidden&&drawer.open&&id===selected))
   window.positionSortButton?.()
   if(drawer.open)fitPanel()
 }
 function change(delta){
   if(!nodes.has(selected))return
   parts[selected]={...state(selected),...delta}
   changes[selected]=parts[selected]
   if('text' in delta&&(selected.includes(':contact-')||/:site:(about|title$|line2$|subtitle$)/.test(selected))){
     const other=(selected.startsWith('d:')?'m:':'d:')+selected.slice(2)
     changes[other]=parts[other]={...state(other),text:delta.text}
   }
   try{previewStore.setItem(key,JSON.stringify(changes))}catch{}
   update(nodes.get(selected).el,selected)
   status.textContent=local?'临时预览 · 尚未保存':'本机草稿 · 尚未写入网站'
 }
 list.onchange=()=>{
   selected=list.value
   focusPart()
   const el=nodes.get(selected)?.el
   if(el?.matches('#cards .mini')){
     el.parentElement.revealCard(el)
     el.parentElement.scrollIntoView({block:'nearest',inline:'nearest'})
   }else el?.scrollIntoView({block:'nearest'})
 }
 drawer.ontoggle=()=>{focusPart();if(drawer.open) panel.style.top=Math.max(8,Math.min(panel.offsetTop,innerHeight-panel.offsetHeight-12))+'px'}
 studio.oninput=e=>{
   const input=e.target,field=input.dataset.axis
   if(input.dataset.style){
     const value=input.type==='number'&&input.value!==''?Math.max(+input.min,Math.min(+input.max,input.valueAsNumber)):input.value
     setFormat({[input.dataset.style]:value===''?null:value})
   }
   if(input.id==='flow-mode'){change({flow:input.checked});focusPart();return}
   if(field&&Number.isFinite(input.valueAsNumber))change({[field==='y'&&$('#flow-mode').checked?'gap':field]:Math.max(+input.min,Math.min(+input.max,input.valueAsNumber))})
   if(input===text){
     const item=nodes.get(selected)
     if(!item.copyField)return change({text:text.value})
     const id=+detail.dataset.project
     setProjectText(id,item.copyField,text.value)
     const prefix=item.el.matches('.eyebrow')&&!item.el.closest('.miao')?categories[projects[id][1]]+(text.value?'　 /　 ':''):''
     item.el.textContent=prefix+text.value
     status.textContent=local?'文案预览 · 尚未保存':'文案草稿已保存 · 尚未写入网站'
   }
 }
 $('#part-toggle').onclick=()=>{
   change({off:!state(selected).off})
   if(selected.endsWith(':video'))renderProjectVideo(+detail.dataset.project)
   focusPart()
 }
 $('#part-reset').onclick=()=>{parts[selected]={};change(siteDefaults.parts?.[selected]||{});focusPart()}
 const pickMode=$('#pick-mode')
 const picking=()=>!panel.hidden&&pickMode.getAttribute('aria-pressed')==='true'
 pickMode.onclick=()=>{
   const on=!picking()
   pickMode.setAttribute('aria-pressed',String(on))
   pickMode.textContent='点选编辑 · '+(on?'开启':'关闭')
   if(!on)drawer.open=false
   else drawer.open=true
 }
 function pickTarget(e){
   if(!picking()||e.altKey||panel.contains(e.target)||e.target.closest('.light-tools,.clip-time,.look-inspector'))return
   for(const el of e.composedPath()){
     for(const [id,item] of nodes)if(item.el===el)return id
     if(el===document.body)break
   }
 }
 let drag
 document.addEventListener('pointerdown',e=>{
   if(pickTarget(e)!==selected)return
   const el=e.target.closest('.part-picked')
   if(el?.classList.contains('auto-flow'))return
   if(!el||panel.contains(e.target)||e.target.closest('#project-video a,.model-stage,.viewer a')||!nodes.has(selected)||e.button!==0)return
   const handle=e.target.closest('.video-poster')||el
   drag={x:e.clientX,y:e.clientY,c:state(selected),el:handle}
   handle.setPointerCapture(e.pointerId)
 },true)
 document.addEventListener('pointermove',e=>{
   if(!drag||!drag.el.hasPointerCapture(e.pointerId))return
   const x=Math.round((drag.c.x||0)+e.clientX-drag.x),y=Math.round((drag.c.y||0)+e.clientY-drag.y)
   change({x,y})
   for(const i of studio.querySelectorAll('[data-axis]'))if(i.dataset.axis!=='size')i.value=i.dataset.axis==='x'?x:y
 },true)
 document.addEventListener('pointerup',()=>drag=null,true)
 window.addEventListener('click',e=>{
   const id=pickTarget(e)
   if(!id)return
   e.preventDefault()
   e.stopImmediatePropagation()
   selected=id.endsWith(':footer')?id.replace(/footer$/,'contact-email'):id.replace(/:about-copy$/,':about').replace(/:about-facts$/,':about-label0')
   drawer.open=true
   focusPart()
   panel.scrollTop+=drawer.getBoundingClientRect().top-panel.getBoundingClientRect().top-98
   if(!text.hidden)text.focus({preventScroll:true})
 },true)
 function selectAbout(id){
   if(!nodes.has(id))return
   selected=id
   drawer.open=true
   focusPart()
   nodes.get(id).el.scrollIntoView({block:'nearest'})
   panel.scrollTop+=drawer.getBoundingClientRect().top-panel.getBoundingClientRect().top-80
   text.focus({preventScroll:true})
 }
 $('#edit-about').onclick=()=>selectAbout([...nodes.keys()].find(id=>id.endsWith(':site:about')))
 function refresh(){
   const host=detail.open?detail:$('#arcade[open],#documents[open]')||document.body
   if(panel.parentNode!==host)host.append(panel)
   const prefix=(bounds.matches?'m:':'d:')+(detail.open?'work'+detail.dataset.project:host.id||'site')+':'
   const prev=nodes
   $('#edit-about').hidden=host!==document.body
   nodes=new Map()
   const add=(name,label,el,noText=false)=>{
     if(!el)return
     const id=prefix+name
     const copyField=detail.open&&['title','en','note','story'].includes(name)?name:null
     nodes.set(id,{el,label,noText,copyField});update(el,id)
   }
   const one=(name,label,selector,noText)=>add(name,label,host.querySelector(selector),noText)
   $('#sort-work').hidden=!detail.open
   chooseVideo.hidden=!detail.open
   modelButton.hidden=!detail.open
   if(detail.open){
     const lab=!!features.get(+detail.dataset.project)?.studio
     modelButton.textContent=lab?'编辑材质展厅':projectRecord(+detail.dataset.project).model?'编辑模型与灯光':'＋ 添加模型'
     chooseVideo.textContent=projectRecord(+detail.dataset.project).bili?'编辑视频':'＋ 添加视频'
     one('gallery','项目图集','.case-layout:not([hidden]) .gallery')
     one('title','项目标题','#feature:not([hidden]) h2,.case-layout:not([hidden]) #name',true)
     one('en','英文标题','#feature .sort-copy #english,#feature:not([hidden]) .eyebrow,.case-layout:not([hidden]) #english',true)
     one('note','项目简介','#feature .sort-copy #desc,#feature:not([hidden]):not(:has(.sort-copy)) p:not(.story),.case-layout:not([hidden]) #desc',true)
     one('story','项目介绍 / 说明','#feature .sort-copy #story,#feature:not([hidden]) .story,.case-layout:not([hidden]) #story',true)
     one('palette','项目配色','.sort-copy .swatches,.case-layout:not([hidden]) .swatches,.chips')
     one('credit','制作信息','.sort-copy #credit,.case-layout:not([hidden]) #credit')
     one('video',$('#project-video video')?'视频（本地）':'视频（B 站）','#project-video',true)
     one('model',lab?'材质展厅':'3D 查看器','#project-media .viewer',true)
     one('actions','项目翻页','.case-foot')
     host.querySelectorAll('#feature figure').forEach((el,i)=>add('image'+(el.dataset.originalIndex??i),'图片 '+(Number(el.dataset.originalIndex??i)+1),el))
     host.querySelectorAll('#feature [data-mq],#feature h3,#feature figcaption,.case-layout:not([hidden]) h3').forEach((el,i)=>add('caption'+(el.dataset.originalCaption??i),el.textContent,el))
   }else if(host.id==='documents'){
     one('title','文档标题','h2')
     host.querySelectorAll('.doc-card').forEach((el,i)=>{
       const key=el.dataset.editKey||el.dataset.doc
       add('card-'+key,'文档卡片 '+(i+1),el,true)
       add('label-'+key,'文档名称 '+(i+1),el.querySelector('h3'))
     })
   }else if(host.id==='arcade'){
     one('title','游戏标题','h2')
     host.querySelectorAll('.game-card').forEach((el,i)=>{
       add('card'+i,'游戏卡片 '+(i+1),el)
       add('label'+i,'游戏名称 '+(i+1),el.querySelector('strong'))
     })
   }else{
     one('title','首页标题','h1 b')
     one('line2','标题第二行','h1 span')
     one('subtitle','首页副标题','.intro p')
     one('cards','首页卡片组','#cards',true)
     ;[...host.querySelectorAll('nav .links a:not([href="#documents"]),nav .contact'),...host.querySelectorAll('.controls button')].forEach((el,i)=>add('nav'+i,el.textContent.trim()||el.getAttribute('aria-label'),el,el.tagName==='BUTTON'))
     one('nav-documents','导航 · 文档','nav a[href="#documents"]')
     one('works','作品区标题','#works h2')
     one('works-cn','作品区副标题','#works .line p')
     one('tabs','作品分类按钮','.tabs')
     host.querySelectorAll('.tabs button').forEach((el,i)=>add('tab'+i,'分类 · '+tabOrder[i],el))
     host.querySelectorAll('#grid button,#cards button').forEach(el=>add(el.parentNode.id+el.dataset.project,(el.parentNode.id==='cards'?'首页 · ':'作品 · ')+projects[el.dataset.project][0],el,true))
     one('about-art','关于我 · 主图','#about-art',true)
     one('about-copy','关于我 · 信息栏','.about-copy',true)
     one('about','关于我 · 姓名','#about h2')
     one('about-cn','关于我 · 身份','.about-role')
     one('about-text','关于我 · 介绍第一段','.about-bio')
     one('about-second','关于我 · 介绍第二段','.about-second')
     one('about-facts','关于我 · 信息组','.about-facts',true)
     host.querySelectorAll('.about-facts>div').forEach((row,i)=>{
       add('about-label'+i,'关于我 · 栏目 '+(i+1),row.querySelector('span'))
       add('about-value'+i,'关于我 · 内容 '+(i+1),row.querySelector('strong'))
     })
     one('footer','联系区','footer')
     one('contact-title','联系标题','footer strong')
     one('contact-email','联系邮箱','footer a[href^="mailto:"]')
     one('contact-copy','复制按钮文字','footer #copy')
     one('contact-note','联系备注','footer small')
     one('contact-github','GitHub 项目链接','#github-project')
     one('release-title','更新日志标题','#release-notes summary span')
     host.querySelectorAll('#release-notes dd').forEach((dd,i)=>{
       const version=dd.previousElementSibling.textContent
       one('release-'+version,'更新日志 '+version,'#release-notes dd:nth-of-type('+(i+1)+')')
     })
     one('top','回到顶部','footer>a[href="#home"]')
   }
   prev.forEach(({el})=>el.classList.remove('part-picked'))
   if(!nodes.has(selected))selected=nodes.keys().next().value
   list.replaceChildren(...Array.from(nodes,([id,item])=>new Option(item.label,id)))
   focusPart()
   panel.classList.toggle('in-dialog',host!==document.body)
 }
 window.installWorkOrder({parts,commit(id,value){
   parts[id]=changes[id]=value
   try{
     previewStore.setItem(key,JSON.stringify(changes))
     status.textContent=local?'排序预览 · 点「保存修改」写入网站':'排序已存为本机草稿 · 点「保存修改」写入网站'
   }catch{status.textContent='无法缓存排序，请在刷新前保存修改'}
 }})
 window.studioRefresh=refresh
 bounds.addEventListener('change',refresh)
 detail.addEventListener('close',refresh)
 document.addEventListener('keydown',e=>{
   if(e.key==='F2'&&!$('#text-editor')?.open&&!$('#work-sort')?.open){
     e.preventDefault();toggleLayout();if(!panel.hidden)drawer.open=true
   }
 })
 function importDraft(payload){
   return new Promise((resolve,reject)=>{
     const origin='http://127.0.0.1:8765'
     const popup=window.open(origin+'/import-draft.html','_blank')
     if(!popup)return reject(Error('请允许打开本地编辑器窗口'))
     let ready=false
     function finish(error){
       clearInterval(timer)
       removeEventListener('message',receive)
       if(error)reject(Error(error));else resolve()
     }
     function receive(e){
       if(e.origin!==origin||e.source!==popup)return
       if(e.data==='portfolio-ready'){
         ready=true
         popup.postMessage({...payload,type:'portfolio-draft',hash:location.hash},origin)
       }else if(e.data==='portfolio-saved'&&ready)finish()
     }
     addEventListener('message',receive)
     const start=Date.now()
     const timer=setInterval(()=>{
       if(popup.closed||(!ready&&Date.now()-start>6000))finish('草稿已保留。请先运行「编辑网站.cmd」，再从此页面保存。')
     },400)
   })
 }
 window.saveDefaults=async (out,sync=false)=>{
   if(studio.dataset.busy)return
   if(detail.open&&!$('#video-fields').hidden&&videoInput.value.trim()&&!biliURL(videoInput.value)){
     out.textContent='请先核对视频链接。';videoInput.focus();return
   }
   const copy=structuredClone(siteDefaults.copy||window.portfolioCopy||{})
   for(const [id,draft] of Object.entries(pendingCopy()))copy[id]={...copy[id],...draft}
   if(Object.values(copy).some(item=>item.bili?.trim()&&!biliURL(item.bili))){out.textContent='请先核对作品里的 B 站链接。';return}
   const data={...homeSettings(),opening:openingSettings,worksEffects:window.worksEffects||siteDefaults.worksEffects,copy,parts}
   const snapshot=JSON.parse(JSON.stringify(data))
   const conflict='网站文件已有更新，请刷新后再保存。'
   studio.dataset.busy='1'
   out.textContent=local?'正在保存…':'请在本地编辑器确认导入草稿'
   try{
     if(local){
       const response=await fetch('/save-defaults',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({before:siteDefaults,data:snapshot})})
       if(!response.ok)throw Error(response.status===409?conflict:'未能写入，请检查编辑启动器。')
     }else{
       if(location.protocol!=='file:')throw Error('请运行「编辑网站.cmd」在本地保存。')
       if(stagedModels.size)throw Error('请先在本地编辑器导入模型，草稿已保留。')
       await importDraft({before:siteDefaults,data:snapshot,sync})
     }
     window.siteDefaults=snapshot;commitCopy(copy);changes={}
     stagedModels.clear()
     previewStore.removeItem(key)
     out.textContent=local?'已保存到工作版和最新检查版':'已导入，请在新打开的编辑器继续修改'
     window.dispatchEvent(new Event('defaults-saved'))
     if(local&&sync){
       out.textContent='文案已保存，正在同步作品…'
       const result=await fetch('/sync-works',{method:'POST',headers:{'Content-Type':'application/json'},body:'{}'})
       if(!result.ok)throw Error('文案已保存，素材同步失败，请检查编辑器窗口')
       location.reload()
     }
   }catch(e){
     out.textContent=e.message
   }finally{delete studio.dataset.busy}
 }
 $('#sync-works').onclick=()=>saveDefaults(status,true)
 $('#save-defaults').onclick=()=>saveDefaults(status)
 addEventListener('DOMContentLoaded',()=>{
   refresh()
   if(local)status.textContent='临时预览 · 刷新或关闭页面会放弃未保存的修改'
 })
})()
