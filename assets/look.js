(() => {
  // Use model-viewer's own Three.js materials so skinning, morphs and UV transforms survive inspection.
  // Keep the saved channel keys and shader IDs independent of the menu order.
  // The GLB is still shaded by Three.js. "≈" denotes a related glTF quantity.
  const groups = [
    ['渲染', [['final','最终渲染',0],['raw','无色调映射',1]]],
    ['基础 · Base', [
      ['base','基础色',2,'base_color'],
      ['metal','金属度',3,'base_metalness','pbr']
    ]],
    ['镜面 · Specular', [
      ['rough','镜面粗糙度',4,'specular_roughness','pbr'],
      ['specWeight','镜面权重',14,'specular_weight','pbr','glTF 镜面强度'],
      ['specColor','镜面颜色',15,'specular_color','pbr','glTF 非金属镜面色'],
      ['ior','折射率 IOR',16,'specular_ior','pbr'],
      ['anisotropy','各向异性',17,'specular_roughness_anisotropy','anisotropy','glTF 各向异性强度']
    ]],
    ['透射 · Transmission', [
      ['transmission','透射权重',18,'transmission_weight','transmission','glTF 透射系数 × 贴图 R'],
      ['attenuation','透射颜色',19,'transmission_color','volume','体积衰减色'],
      ['depth','透射深度',20,'transmission_depth','volume','衰减距离 d，灰度为 d / (1 + d)']
    ]],
    ['次表面 · Subsurface', []],
    ['涂层 · Coat', [
      ['coat','涂层权重',21,'coat_weight','coat','glTF 清漆强度'],
      ['coatRough','涂层粗糙度',22,'coat_roughness','coat']
    ]],
    ['绒毛 · Fuzz', [
      ['fuzz','绒毛颜色',23,'fuzz_color','fuzz','glTF Sheen 颜色'],
      ['fuzzRough','绒毛粗糙度',24,'fuzz_roughness','fuzz','glTF Sheen 粗糙度']
    ]],
    ['自发光 · Emission', [
      ['emit','自发光颜色',8,'emission_color','emit','含发光强度，非绝对亮度']
    ]],
    ['薄膜 · Thin-film', [
      ['film','薄膜权重',25,'thin_film_weight','film','glTF 虹彩强度'],
      ['filmThickness','薄膜厚度',26,'thin_film_thickness','film','虹彩厚度，黑到白为 0 至 1 µm'],
      ['filmIor','薄膜折射率',27,'thin_film_ior','film','虹彩折射率，黑到白为 1 至 3']
    ]],
    ['几何 · Geometry', [
      ['alpha','不透明度',7,'geometry_opacity',null,'材质 Alpha，独立于透射'],
      ['shadingNormal','着色法线',28,'geometry_normal','pbr','含法线贴图的视图空间方向'],
      ['coatNormal','涂层法线',29,'geometry_coat_normal','coat','视图空间方向']
    ]],
    ['辅助检查', [
      ['normal','法线贴图',5,null,'normal'],['ao','环境遮蔽 AO',6,null,'ao'],['f0','镜面 F0',9,null,'pbr'],
      ['clay','灰模',10],['surface','灰模 + 法线',11],['vertex','顶点法线',12],['uv','UV 棋盘',13,null,'uv']
    ]]
  ]
  const modes=groups.flatMap(g=>g[1])
  const passes=Object.fromEntries(modes.map(row=>[row[2],row]))
  const jumps=[['渲染',0],['OpenPBR',1],['辅助',groups.length-1]]
  // Keep the original PNG available to both file:// and HTTP without a first-paint download.
  let sourceReady
  async function loadChecker(mv){
    sourceReady??=new Promise((resolve,reject)=>{
      const script=document.createElement('script')
      script.src='assets/uv-checker.js'
      script.onload=()=>{script.remove();resolve(window.portfolioUVChecker)}
      script.onerror=()=>{script.remove();sourceReady=null;reject(Error('UV 棋盘加载失败'))}
      document.head.append(script)
    })
    const {source}=await mv.createTexture(await sourceReady)
    const key=Object.getOwnPropertySymbols(Object.getPrototypeOf(source)).find(s=>s.description==='threeTexture')
    const texture=source[key]
    if(!texture?.isTexture)throw Error('无法读取查看器纹理')
    texture.name='CustomUVChecker_byValle_4K'
    texture.flipY=false
    texture.wrapS=texture.wrapT=1000 // Three.RepeatWrapping
    texture.colorSpace='srgb'
    texture.anisotropy=4
    texture.needsUpdate=true
    return texture
  }
  // Pair only coplanar, convex neighbors. Keep seams, creases and non-manifold edges.
  function quadMask(g,flat){
    const pos=g.attributes.position, idx=g.index
    const count=flat.attributes.position.count
    const mask=flat.attributes.position.clone()
    mask.array=new Float32Array(count*3)
    mask.normalized=false
    const point=i=>[pos.getX(i),pos.getY(i),pos.getZ(i)]
    const sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]]
    const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2]
    const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]]
    const len=v=>Math.sqrt(dot(v,v))
    const weld=new Map()
    function vertexId(i){
      if(idx)return idx.getX(i)
      const uv=g.attributes.uv
      const key=point(i).join(',')+(uv?','+uv.getX(i)+','+uv.getY(i):'')
      if(!weld.has(key))weld.set(key,i)
      return weld.get(key)
    }
    const edges=new Map(), candidates=[]
    for(let i=0;i<count;i+=3){
      const tri=[vertexId(i),vertexId(i+1),vertexId(i+2)]
      for(let j=0;j<3;j++){
        const a=tri[(j+1)%3],b=tri[(j+2)%3]
        const key=Math.min(a,b)*pos.count+Math.max(a,b)
        const edge=edges.get(key)
        if(!edge)edges.set(key,{a,b,c:tri[j],i:i+j,n:1})
        else if(++edge.n===2&&edge.a===b&&edge.b===a){
          edge.d=tri[j];edge.j=i+j
        }
      }
    }
    for(const e of edges.values()){
      if(e.n!==2||e.d==null)continue
      const a=point(e.a),b=point(e.b),c=point(e.c),d=point(e.d)
      const ab=sub(b,a),ac=sub(c,a),ad=sub(d,a)
      const n=cross(ab,ac),m=cross(ad,ab)
      const similarity=dot(n,m)/(len(n)*len(m))
      if(!(similarity>.965))continue
      const corners=[a,c,b,d]
      let skew=0
      for(let j=0;j<4;j++){
        const u=sub(corners[(j+1)%4],corners[j]),v=sub(corners[(j+3)%4],corners[j])
        if(dot(cross(v,u),n)<=0){skew=1;break}
        skew=Math.max(skew,Math.abs(dot(u,v))/(len(u)*len(v)))
      }
      const shift=len(sub(sub(b,c),ad))/len(ab)
      if(skew<.79&&shift<.45){
        e.cost=skew+shift+4*(1-similarity)
        candidates.push(e)
      }
    }
    const taken=new Uint8Array(count/3)
    for(const e of candidates.sort((a,b)=>a.cost-b.cost)){
      const a=Math.floor(e.i/3),b=Math.floor(e.j/3)
      if(taken[a]||taken[b])continue
      taken[a]=taken[b]=1
      for(const k of [e.i,e.j]){
        const base=9*Math.floor(k/3)+k%3
        mask.array[base]=mask.array[base+3]=mask.array[base+6]=1
      }
    }
    return mask
  }
  const vertex = 'varying vec3 edgeCoord; varying vec2 inspectUV; varying vec3 inspectN;\n'
  const code = `
    if(inspectMode>=2){
    vec3 N = normalize(inspectN);
    vec3 S = N;
    float metalValue = 0.;
    float roughValue = 0.;
    vec3 emissionValue = vec3(0.);
    vec3 specValue = vec3(0.);
    #ifdef STANDARD
      metalValue = metalnessFactor;
      roughValue = roughnessFactor;
      emissionValue = totalEmissiveRadiance;
      specValue = material.specularColorBlended;
      S = normalize(normal);
    #endif
    vec3 mapNormal = vec3(.5,.5,1.);
    #ifdef USE_NORMALMAP
      mapNormal = texture2D(normalMap,vNormalMapUv).rgb;
    #endif
    float occ = 1.;
    #ifdef USE_AOMAP
      occ = mix(1.,texture2D(aoMap,vAoMapUv).r,aoMapIntensity);
    #endif
    vec3 result = inspectMode==2 ? diffuseColor.rgb : vec3(0.);
    if (inspectMode==3) result=vec3(metalValue);
    if (inspectMode==4) result=vec3(roughValue);
    if (inspectMode==5) result=mapNormal;
    if (inspectMode==6) result=vec3(occ);
    if (inspectMode==7) result=vec3(inspectAlpha);
    if (inspectMode==8) result=emissionValue;
    if (inspectMode==9) result=specValue;
    if (inspectMode==10 || inspectMode==11) {
      vec3 n=inspectMode==10 ? N : S;
      vec3 key=normalize(vec3(-.55,.83,.6));
      float lit=.10+.54*max(dot(n,key),0.)+.13*max(dot(n,vec3(.9,.28,-.3)),0.);
      float shine=pow(max(dot(n,normalize(key+vec3(0.,0.,1.))),0.),32.);
      result=vec3(lit)+.24*shine;
    }
    if (inspectMode==12) result=N*.5+.5;
    if (inspectMode==13) {
      result=texture2D(uvChart,(inspectUV-0.5)/uvScale+0.5).rgb;
    }
    #ifdef STANDARD
      #ifdef IOR
        if(inspectMode==14) result=vec3(specularIntensityFactor);
        if(inspectMode==15) result=specularColorFactor;
        if(inspectMode==16) result=vec3(saturate((material.ior-1.)*.5));
      #else
        if(inspectMode==14 || inspectMode==15) result=vec3(1.);
        if(inspectMode==16) result=vec3(.25);
      #endif
      #ifdef USE_ANISOTROPY
        if(inspectMode==17) result=vec3(material.anisotropy);
      #endif
      #ifdef USE_TRANSMISSION
        if(inspectMode==18) result=vec3(material.transmission);
        if(!isinf(material.attenuationDistance)){
          if(inspectMode==19) result=material.attenuationColor;
          if(inspectMode==20) result=vec3(material.attenuationDistance/(1.+material.attenuationDistance));
        }
      #endif
      #ifdef USE_CLEARCOAT
        if(inspectMode==21) result=vec3(material.clearcoat);
        if(inspectMode==22) {
          result=vec3(clearcoatRoughness);
          #ifdef USE_CLEARCOAT_ROUGHNESSMAP
            result*=texture2D(clearcoatRoughnessMap,vClearcoatRoughnessMapUv).g;
          #endif
        }
        if(inspectMode==29) result=normalize(clearcoatNormal)*.5+.5;
      #endif
      #ifdef USE_SHEEN
        if(inspectMode==23) result=material.sheenColor;
        if(inspectMode==24) result=vec3(material.sheenRoughness);
      #endif
      #ifdef USE_IRIDESCENCE
        if(inspectMode==25) result=vec3(material.iridescence);
        if(inspectMode==26) result=vec3(material.iridescenceThickness*.001);
        if(inspectMode==27) result=vec3(saturate((material.iridescenceIOR-1.)*.5));
      #endif
      if(inspectMode==28) result=S*.5+.5;
    #endif
    // Diagnostic passes show the surface, even where it transmits light.
    gl_FragColor=vec4(result,inspectMode==7 ? 1. : inspectAlpha);
    if (inspectMode==13 || inspectMode==2 || (inspectMode>=8 && inspectMode<=11) || inspectMode==15 || inspectMode==19 || inspectMode==23) gl_FragColor=linearToOutputTexel(gl_FragColor);
    }
    if(inspectWire){
      vec3 span=max(fwidth(edgeCoord),vec3(.00001));
      vec3 pixels=edgeCoord/span;
      float d=min(pixels.x,min(pixels.y,pixels.z));
      float fade=clamp(0.45/max(span.x,max(span.y,span.z)),.05,1.);
      float edge=(1.-smoothstep(.0,.85,d))*fade;
      gl_FragColor.rgb=mix(gl_FragColor.rgb,inspectInk,edge*.86);
    }
  `
  // r183 clears the transmission buffer to half-opaque white when the canvas
  // has no background. Recover the uncovered area for the CSS backdrop.
  function clearGlass(shader,quality){
    shader.uniforms.fineGlass=quality
    shader.fragmentShader='uniform bool fineGlass;\n'+shader.fragmentShader.replace('#include <transmission_fragment>',`
      #ifdef USE_TRANSMISSION
        // Soften the refraction LOD only for smooth glass. Reflection uses the
        // authored roughness and normal map, including the antialiasing floor.
        float surfaceRoughness = material.roughness;
        float clearWeight = fineGlass ? 1.0 - smoothstep(0.10, 0.26, roughnessFactor) : 0.0;
        material.roughness *= 1.0 - 0.94 * clearWeight;
      #endif
      #include <transmission_fragment>
      #ifdef USE_TRANSMISSION
        material.roughness = surfaceRoughness;
        float uncovered = saturate(2.0 * (1.0 - transmitted.a));
        if (clearWeight > 0.0) {
          // Remove the half-white clear color from filtered silhouette pixels.
          vec3 tint = material.diffuseContribution;
          float clearArea = saturate(uncovered / max(0.001, dot(tint, vec3(1.0 / 3.0))));
          vec3 fresnel = EnvironmentBRDF(n, v, material.specularColorBlended, material.specularF90, surfaceRoughness);
          vec3 fringe = (1.0 - fresnel) * tint * (0.5 * clearArea);
          totalDiffuse -= min(totalDiffuse, fringe * material.transmission) * clearWeight;
          // Roll off intense HDR reflections while preserving their color.
          float peak = max(max(totalSpecular.r,totalSpecular.g),totalSpecular.b);
          float over = max(0.0, peak - 0.55);
          float shoulder = 0.55 + 0.45 * over / (0.45 + over);
          totalSpecular *= mix(1.0,min(1.0,shoulder / max(peak,0.001)),clearWeight);
        }
        float through = uncovered * material.transmission;
        float grazing = pow(1.0 - saturate(dot(n,v)), 5.0);
        float glint = saturate(max(max(totalSpecular.r,totalSpecular.g),totalSpecular.b));
        float reflection = mix(0.04, 1.0, max(grazing, glint));
        material.transmissionAlpha = 1.0 - through * (1.0 - reflection);
        totalDiffuse *= 1.0 - through * (1.0 - clearWeight);
        totalSpecular /= max(0.08, material.transmissionAlpha);
      #endif
    `)
  }
  function inspector(mv,scene,change) {
    const stage=mv.parentElement
    const meshes=[]
    scene.model.traverse(obj=>{
      if(obj.isMesh && obj.material && !scene.bakedShadows?.has(obj)) meshes.push([obj,obj.material,obj.geometry])
    })
    const materials=new Set(meshes.flatMap(([,mat])=>mat))
    const quality={value:true}, samplers=new Map()
    // C4D can export 4K maps with plain LINEAR minification. Without mipmaps
    // subpixel normal/roughness detail turns into moving specular sparkles.
    const linear=1006, trilinear=1008 // Three.LinearFilter, LinearMipmapLinearFilter
    for(const mat of materials){
      for(const field of ['map','normalMap','roughnessMap','metalnessMap','aoMap','emissiveMap',
          'clearcoatMap','clearcoatNormalMap','clearcoatRoughnessMap','specularColorMap','specularIntensityMap']){
        const tex=mat[field]
        if(!tex?.isTexture || samplers.has(tex))continue
        const {anisotropy,minFilter,generateMipmaps}=tex
        // Keep authored mip chains, pixel art and compressed textures intact.
        const mip=minFilter===linear && tex.magFilter===linear && !tex.mipmaps?.length &&
          !tex.isCompressedTexture && !tex.isVideoTexture && !tex.isDataTexture && !tex.isRenderTargetTexture
        if(mip||anisotropy<4)samplers.set(tex,{anisotropy,minFilter,generateMipmaps,mip})
      }
    }
    function filterTextures(enabled){
      for(const [tex,original] of samplers){
        const anisotropy=enabled?Math.max(4,original.anisotropy):original.anisotropy
        const minFilter=enabled&&original.mip?trilinear:original.minFilter
        const generateMipmaps=enabled&&original.mip?true:original.generateMipmaps
        if(tex.anisotropy===anisotropy && tex.minFilter===minFilter && tex.generateMipmaps===generateMipmaps)continue
        Object.assign(tex,{anisotropy,minFilter,generateMipmaps})
        tex.needsUpdate=true
      }
    }
    const compileGlass=shader=>clearGlass(shader,quality)
    const chart={value:null}, scale={value:1}
    let pending=false
    const copies=new Map(), fronts=new Map(), glass=new Map()
    const body=mv.closest('[data-sentinel]')&&[...materials].find(m=>m.name==='material')
    const original=body&&new window.ModelViewerElement.portfolioThree.Basic({
      map:body.map,color:body.color,side:body.side,toneMapped:false
    })
    const expanded=new Map(), wire={value:false}, quads={value:false}
    const mode={value:2}, ink={value:[.76,1,.21]}
    function diagnostic(src){
      if(copies.has(src))return copies.get(src)
      if(!src.isMeshStandardMaterial&&!src.isMeshBasicMaterial)return src
      const mat=src.clone()
      mat.toneMapped=src.toneMapped
      mat.customProgramCacheKey=()=>src.onBeforeCompile===compileGlass?'portfolio-inspector-glass':'portfolio-inspector-1'
      mat.onBeforeCompile=shader=>{
        if(src.onBeforeCompile===compileGlass)compileGlass(shader)
        shader.uniforms.uvChart=chart
        shader.uniforms.uvScale=scale
        shader.uniforms.inspectWire=wire
        shader.uniforms.inspectQuads=quads
        shader.uniforms.inspectMode=mode
        shader.uniforms.inspectInk=ink
        shader.vertexShader=vertex+'uniform bool inspectQuads; attribute vec3 hideEdges;\n'+shader.vertexShader.replace('#include <project_vertex>',`
          edgeCoord=vec3(0.);
          edgeCoord[gl_VertexID%3]=1.;
          if(inspectQuads)edgeCoord=max(edgeCoord,hideEdges);
          inspectUV=uv;
          #if defined(STANDARD) || defined(USE_ENVMAP) || defined(USE_SKINNING)
            inspectN=transformedNormal;
          #else
            inspectN=normalMatrix*normal;
          #endif
          #include <project_vertex>
        `)
        shader.fragmentShader=vertex+'uniform float uvScale; uniform sampler2D uvChart; uniform bool inspectWire; uniform int inspectMode; uniform vec3 inspectInk;\n'+shader.fragmentShader
          .replace('#include <alphatest_fragment>', 'if(inspectMode!=7){\n#include <alphatest_fragment>\n}')
          .replace('#include <opaque_fragment>', `
            #ifdef OPAQUE
              float inspectAlpha=1.;
            #else
              float inspectAlpha=diffuseColor.a;
            #endif
            #include <opaque_fragment>
          `)
          .replace('#include <dithering_fragment>',code)
      }
      copies.set(src,mat)
      return mat
    }
    const all=[...materials], lit=all.filter(m=>m.isMeshStandardMaterial)
    const glassMats=lit.filter(m=>m.transmission>0)
    const available={
      pbr:lit.length,transmission:glassMats.length,
      volume:glassMats.some(m=>Number.isFinite(m.attenuationDistance)&&m.attenuationDistance>0),
      coat:lit.some(m=>m.clearcoat>0),fuzz:lit.some(m=>m.sheen>0),
      film:lit.some(m=>m.iridescence>0),anisotropy:lit.some(m=>m.anisotropy>0),
      emit:lit.some(m=>m.emissiveMap||m.emissive?.getHex()),
      normal:all.some(m=>m.normalMap),ao:all.some(m=>m.aoMap),
      uv:meshes.some(([, ,g])=>g.attributes.uv)
    }
    const supported=([,,,,needs])=>!needs||!!available[needs]
    function hint(row){
      const [id,label,,param,,approx]=row
      if(!supported(row))return '当前模型无对应数据'
      if(id==='ior')return '黑到白对应 1 至 3，含 glTF 默认值 1.5'
      return approx||param||label
    }
    const headings=groups.map(([name,items],i)=>{
      const empty=!items.some(supported)
      const note=!items.length?'不支持':empty?'无数据':''
      const header='<div class="look-group" data-group="'+i+'">'+name+'<span>'+note+'</span></div>'
      return header+items.map(row=>{
        const [id,label,,param,,approx]=row
        const field=param?'<small>'+param.replaceAll('_','_<wbr>')+'</small>':''
        return '<button type="button" data-pass="'+id+'" title="'+hint(row)+'"'+
          (!supported(row)?' disabled':'')+(empty?' hidden':'')+'><i></i><span>'+label+field+'</span>'+
          (approx?'<b aria-label="近似映射">≈</b>':'')+'</button>'
      }).join('')
    })
    const panel=document.createElement('div')
    panel.className='look-inspector'
    panel.innerHTML=`<button class="look-toggle" type="button" aria-expanded="false"><svg width="16" height="16" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M2 6 10 2 18 6 10 10Z M2 10 10 14 18 10 M2 14 10 18 18 14"/></svg><span>通道</span></button>
      <div class="uv-scale" hidden>
        <div>棋盘缩放<output>1×</output><button type="button" title="恢复到 1 倍">复位</button></div>
        <input aria-label="UV 棋盘缩放" type="range" min="0.1" max="4" step="0.05" value="1">
      </div>
      <div class="look-list" hidden>
      <div class="look-jump">${jumps.map(([title,i])=>'<button type="button" data-jump="'+i+'">'+title+'</button>').join('')}</div>
      <div class="look-ink"><label><input type="checkbox" class="look-wire">叠加线框</label><input type="color" value="#c0ff35" aria-label="线框颜色"></div>
      <select class="wire-type" aria-label="线框拓扑"><option value="tri">三角面</option><option value="quad">四边面预览</option></select>
      ${headings[0]}
      <div class="look-standard">OpenPBR Surface 1.1<small>GLB 参数映射　≈ 近似值</small></div>
      ${headings.slice(1).join('')}
      
      <label class="look-side"><input type="checkbox">单面显示</label></div>`
    stage.append(panel)
    const toggle=panel.querySelector('.look-toggle'), list=panel.querySelector('.look-list')
    const scaleBar=panel.querySelector('.uv-scale')
    const slider=scaleBar.querySelector('input')
    slider.oninput=()=>change({uvScale:slider.valueAsNumber})
    scaleBar.querySelector('button').onclick=()=>change({uvScale:1})
    const topology=list.querySelector('.wire-type')
    const picker=list.querySelector('[type=color]'), single=list.querySelector('.look-side input'), edges=list.querySelector('.look-wire')
    const info=document.createElement('div')
    info.className='look-values'
    info.hidden=true
    function describe(row,button){
      const [id,,,param]=row
      info.hidden=!param
      if(!param)return
      const values={ior:['ior',1.5],transmission:['transmission',0,'transmissionMap'],alpha:['opacity',1,'map'],
        depth:['attenuationDistance'],filmIor:['iridescenceIOR'],specWeight:['specularIntensity',1,'specularIntensityMap']}
      info.textContent=hint(row)
      if(values[id]){
        const [key,fallback,map]=values[id]
        const targets=id==='alpha'?all:lit
        for(const m of targets.slice(0,5)){
          const opaque=id==='alpha'&&!m.transparent&&!m.alphaTest
          const value=opaque?1:m[key]??fallback
          if(!Number.isFinite(value))continue
          const line=document.createElement('div')
          line.textContent=(m.name||'材质')+' · '+Number(value.toFixed(4))+(map&&m[map]&&!opaque?' × 贴图':'')
          info.append(line)
        }
        if(targets.length>5)info.append('仅列出前 5 个材质')
      }
      button.after(info)
    }
    const lights=stage.querySelectorAll('.light-toggle,.fx-toggle')
    function open(show){
      if(show)stage.querySelector('.viewer-rail [aria-expanded=true]')?.click()
      list.hidden=!show
      toggle.setAttribute('aria-expanded',String(show))
    }
    toggle.onclick=()=>open(list.hidden)
    for(const button of lights)button.addEventListener('click',()=>open(false))
    panel.onkeydown=e=>{
      if(e.key==='Escape'&&!list.hidden){e.stopPropagation();open(false);toggle.focus()}
    }
    function highlightSection(section){
      for(const tab of list.querySelectorAll('[data-jump]')){
        tab.classList.toggle('active',Number(tab.dataset.jump)===section)
      }
    }
    list.onclick=e=>{
      const jump=e.target.closest('[data-jump]')
      if(jump){
        highlightSection(Number(jump.dataset.jump))
        const section=jump.dataset.jump==='1'?list.querySelector('.look-standard'):list.querySelectorAll('.look-group')[jump.dataset.jump]
        list.scrollTop=jump.dataset.jump==="0"?0:section.offsetTop-list.querySelector('.look-jump').offsetHeight-6
        return
      }
      const button=e.target.closest('[data-pass]')
      if(button){
        const channel=button.dataset.pass
        change({channel,...(supportsWire(channel)?{}:{wire:false})})
        if(stage.clientWidth<580)open(false)
      }
    }
    function supportsWire(channel){return ['final','raw','clay','surface'].includes(channel)}
    const wireChange=enabled=>({wire:enabled,...(enabled&&!supportsWire(passes[mode.value][0])?{channel:'clay'}:{})})
    topology.onchange=()=>change({...wireChange(true),wireType:topology.value})
    edges.onchange=()=>change(wireChange(edges.checked))
    picker.oninput=()=>change({...wireChange(true),wireColor:picker.value})
    single.onchange=()=>change({singleSide:single.checked})
    let latest,previous=''
    const cleanup=new MutationObserver(()=>{
      if(mv.isConnected&&panel.isConnected)return
      cleanup.disconnect()
      filterTextures(false)
      window.applyViewerFX(mv,null)
      original?.dispose()
      chart.value?.dispose()
      for(const [mesh,src,geometry] of meshes){mesh.material=src;mesh.geometry=geometry}
      for(const g of expanded.values())g.dispose()
      for(const mat of [...copies.values(),...fronts.values(),...glass.values()])mat.dispose()
      panel.remove()
    })
    cleanup.observe(document.body,{subtree:true,childList:true})
    return view=>{
      latest=view
      window.applyViewerFX(mv,view)
      scaleBar.hidden=view.channel!=='uv'
      if(scale.value!==view.uvScale){
        scale.value=view.uvScale
        slider.value=scale.value
        scaleBar.querySelector('output').value=scale.value+'×'
        scene.queueRender()
      }
      const key=[view.originalBody,view.channel,view.wire,view.wireType,view.wireColor,view.singleSide,view.tone,view.fineRender].join('/')
      if(key===previous)return
      previous=key
      quality.value=view.fineRender!==false
      filterTextures(quality.value)
      const button=list.querySelectorAll('[data-pass]')
      const index=Math.max(0,modes.findIndex(([id])=>id===view.channel))
      if(view.channel==='uv'&&!button[index].disabled&&!chart.value){
        if(!pending){
          pending=true
          loadChecker(mv).then(texture=>{
            if(!panel.isConnected){texture.dispose();return}
            chart.value=texture
            previous=''
            mv.inspectLook(latest)
          }).catch(err=>{
            console.warn(err)
            previous=''
            toggle.querySelector('span').textContent='棋盘加载失败'
          }).finally(()=>{pending=false})
        }
        toggle.querySelector('span').textContent='加载棋盘…'
        return
      }
      const active=button[index].disabled?0:index
      mode.value=modes[active][2]
      button.forEach((b,i)=>b.setAttribute('aria-pressed',String(i===active)))
      describe(modes[active],button[active])
      toggle.title=modes[active][1]
      toggle.querySelector('span').textContent=mode.value===0?'通道':toggle.title
      const section=mode.value<2?0:modes[active][3]?1:groups.length-1
      highlightSection(section)
      wire.value=edges.checked=!!view.wire&&supportsWire(modes[active][0])
      topology.value=view.wireType
      quads.value=wire.value&&view.wireType==='quad'
      picker.value=view.wireColor
      single.checked=view.singleSide
      ink.value=picker.value.slice(1).match(/../g).map(x=>parseInt(x,16)/255)
      mv.toneMapping=mode.value===1?'none':view.tone
      const material=src=>{
        if(src===body&&original&&view.originalBody&&mode.value<2)src=original
        // Blend transmitted pixels over the CSS backdrop without modifying the cached GLB.
        if(mode.value<2 && src.transmission>0 && !src.transparent){
          if(!glass.has(src)){
            const pane=src.clone()
            pane.transparent=true
            pane.onBeforeCompile=compileGlass
            glass.set(src,pane)
          }
          src=glass.get(src)
        }
        if(mode.value<2&&!wire.value){
          if(!view.singleSide||src.side===0)return src
          if(!fronts.has(src)){
            const front=src.clone()
            front.side=0
              if(src.onBeforeCompile===compileGlass)front.onBeforeCompile=compileGlass
            fronts.set(src,front)
          }
          return fronts.get(src)
        }
        const mat=diagnostic(src)
        if(mat!==src){
          mat.side=view.singleSide?0:src.side
          mat.wireframe=false
          mat.transparent=mode.value===7?false:src.transparent
          mat.needsUpdate=true
        }
        return mat
      }
      // Non-indexed triangles give each corner a unique barycentric coordinate.
      for(const [mesh,src,geometry] of meshes){
        if(wire.value&&!expanded.has(geometry))expanded.set(geometry,geometry.index?geometry.toNonIndexed():geometry.clone())
        mesh.geometry=wire.value?expanded.get(geometry):geometry
        if(quads.value&&!mesh.geometry.attributes.hideEdges)mesh.geometry.setAttribute('hideEdges',quadMask(geometry,mesh.geometry))
        mesh.material=Array.isArray(src)?src.map(material):material(src)
      }
      scene.queueRender()
    }
  }
  window.lookModes=modes
  window.lookGroups=groups
  window.applyLook=(mv,view,change)=>{
    const scene=mv[Object.getOwnPropertySymbols(mv).find(k=>k.description==='scene')]
    if(!scene?.model||!mv.loaded)return
    mv.inspectLook??=inspector(mv,scene,change)
    mv.inspectLook(view)
  }
})()
