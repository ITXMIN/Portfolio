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
  // The r183 transmission pass normally contains opaque objects only. Its
  // draw hook runs after opaque rendering and before regular alpha blending.
  function layeredGlass(scene){
    const T=window.ModelViewerElement?.portfolioThree
    if(!T?.Target)return
    const matrix=scene.matrixWorld.clone()
    const viewMatrix=matrix.clone(), box=scene.boundingBox.clone()
    let snapshot,pending
    function supported(renderer,camera,source){
      return render.enabled && !scene.overrideMaterial && source && !source.samples &&
        !camera.isArrayCamera && !renderer.xr.isPresenting
    }
    // Between snapshots only the last glass group and the newly composited
    // alpha meshes can change the colour buffer. Never reuse old frame pixels.
    function dirtyRect(group,back,camera,w,h){
      let x=w,y=h,right=0,top=0
      for(const {object,geometry} of [...group,...back]){
        if(object.isSkinnedMesh||object.isInstancedMesh||object.isBatchedMesh||
           object.morphTargetInfluences||!object.isMesh)return null
        if(!geometry.boundingBox)geometry.computeBoundingBox()
        if(!geometry.boundingBox)return null
        viewMatrix.multiplyMatrices(camera.matrixWorldInverse,object.matrixWorld)
        box.copy(geometry.boundingBox).applyMatrix4(viewMatrix)
        if(box.max.z>=-camera.near)return null
        box.applyMatrix4(camera.projectionMatrix)
        x=Math.min(x,Math.floor((box.min.x+1)*w*.5)-2)
        y=Math.min(y,Math.floor((box.min.y+1)*h*.5)-2)
        right=Math.max(right,Math.ceil((box.max.x+1)*w*.5)+2)
        top=Math.max(top,Math.ceil((box.max.y+1)*h*.5)+2)
      }
      const min={x:Math.max(0,x),y:Math.max(0,y)},max={x:Math.min(w,right),y:Math.min(h,top)}
      return max.x>min.x&&max.y>min.y?{min,max}:null
    }
    function render(renderer,items,camera,targets,draw,mipmaps,transparent=[]){
      render.layers=1
      const source=targets[camera.id]
      let dirty=!!source&&pending===source
      pending=null
      if(!supported(renderer,camera,source)){
        if(dirty)mipmaps(source)
        return false
      }
      // Three draws BLEND after transmission. Include only real model meshes
      // behind a pane in its refraction input. MASK is already in opaque depth.
      const blends=transparent.filter(({object,material})=>
        object.isMesh && !material.isShadowMaterial && material.opacity>0 &&
        object!==scene.shadow?.floor && material.depthTest)
      // Allocate layers nearest first, then draw in Three's back-to-front order.
      // At the pass limit only the farthest panes share a capture.
      const groups=[[]], bounds=[]
      const maxLayers=render.fine?4:2
      matrix.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse)
      for(let k=items.length-1;k>=0;k--){
        const item=items[k]
        if(groups.length===maxLayers){
          groups[groups.length-1].push(item)
          continue
        }
        const {object,geometry}=item
        if(!geometry.boundingBox)geometry.computeBoundingBox()
        const box=geometry.boundingBox.clone().applyMatrix4(object.matrixWorld).applyMatrix4(matrix)
        // Only projected X/Y overlap matters. Separated panes never share Z.
        if(blends.some(a=>a.z>items[k+1]?.z && a.z<=item.z) || bounds.some(other=>
          other.min.x<=box.max.x && other.max.x>=box.min.x &&
          other.min.y<=box.max.y && other.max.y>=box.min.y)){
          groups.push([])
          bounds.length=0
        }
        groups[groups.length-1].push(item)
        bounds.push(box)
      }
      if(groups.length===1 && !blends.length){
        if(dirty)mipmaps(source)
        return false
      }
      groups.reverse()
      for(const group of groups)group.reverse()
      render.layers=groups.length
      const target=renderer.getRenderTarget(),face=renderer.getActiveCubeFace(),level=renderer.getActiveMipmapLevel()
      const tone=renderer.toneMapping
      if(groups.length>1){
        snapshot??=new T.Target(source.width,source.height,{
          type:source.texture.type,colorSpace:source.texture.colorSpace,
          minFilter:source.texture.minFilter,generateMipmaps:true,depthBuffer:false
        })
        snapshot.setSize(source.width,source.height)
        renderer.initRenderTarget(snapshot)
      }
      for(let i=0;i<groups.length;i++){
        // Advance the background once per depth interval. The final canvas
        // keeps its normal transparent pass, depth-tested against the panes.
        const back=blends.filter(a=>a.z>groups[i][0].z && (!i || a.z<=groups[i-1][0].z))
        if(back.length){
          try{
            renderer.setRenderTarget(source)
            renderer.toneMapping=0
            draw(back,scene,camera)
            dirty=true
          }finally{
            renderer.toneMapping=tone
            renderer.setRenderTarget(target,face,level)
          }
        }
        if(i===groups.length-1){
          if(dirty)mipmaps(source)
          draw(groups[i],scene,camera)
          break
        }
        // copyTextureToTexture generates a complete mip chain on snapshot.
        // Sample it for BOTH the canvas and the next layer, instead of building
        // the identical chain on source before immediately overwriting it.
        const rect=i?dirtyRect(groups[i-1],back,camera,source.width,source.height):null
        try{
          renderer.copyTextureToTexture(source.texture,snapshot.texture,rect,rect?.min??null)
          renderer.setRenderTarget(target,face,level)
          targets[camera.id]=snapshot
          draw(groups[i],scene,camera)
          renderer.setRenderTarget(source)
          renderer.toneMapping=0
          draw(groups[i],scene,camera)
          dirty=true
        }finally{
          renderer.toneMapping=tone
          targets[camera.id]=source
          renderer.setRenderTarget(target,face,level)
        }
      }
      return true
    }
    // Double-sided glass may sample the opaque buffer for the back-face
    // prepass inside Three.js, before our draw hook. Keep that path intact.
    render.deferMipmaps=(renderer,items,camera,source)=>{
      pending=null
      if(!supported(renderer,camera,source)||items.some(it=>it.material.side===2))return false
      pending=source
      return true
    }
    scene.portfolioTransmission=render
    return {
      update(lit,fine){
        render.enabled=lit
        render.fine=fine
      },
      dispose(){
        snapshot?.dispose()
        if(scene.portfolioTransmission===render)delete scene.portfolioTransmission
      }
    }
  }
  // r183 clears the transmission buffer to half-opaque white when the canvas
  // has no background. Recover the uncovered area for the CSS backdrop.
  function clearGlass(shader,quality){
    shader.uniforms.fineGlass=quality
    // The constant slab offset pulls the entire silhouette into the centre
    // of thick, curved glass. Taper screen displacement at grazing angles,
    // keeping the authored optical path for absorption and RGB dispersion.
    const pars=window.ModelViewerElement.portfolioThree?.transmissionPars
    if(pars)shader.fragmentShader=shader.fragmentShader.replace('#include <transmission_pars_fragment>',
      pars.replace('vec4 transmittedLight;', 'vec4 transmittedLight = vec4(0.0);')
        .replaceAll('position + transmissionRay;', 'position + transmissionRay * smoothstep(0.42, 0.94, abs(dot(n, v)));'))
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
        {
          // Remove the half-white clear color from filtered silhouette pixels.
          vec3 tint = material.diffuseContribution;
          float clearArea = saturate(uncovered / max(0.001, dot(tint, vec3(1.0 / 3.0))));
          vec3 fresnel = EnvironmentBRDF(n, v, material.specularColorBlended, material.specularF90, surfaceRoughness);
          vec3 fringe = (1.0 - fresnel) * tint * (0.5 * clearArea);
          totalDiffuse -= min(totalDiffuse, fringe * material.transmission);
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
        totalDiffuse /= max(0.08, material.transmissionAlpha);
        totalSpecular /= max(0.08, material.transmissionAlpha);
      #endif
    `)
  }
  // Reflection cards are incident light, before Fresnel, tint, AO and tone mapping.
  function surfaceLight(shader,lights,probe){
    Object.assign(shader.uniforms,lights)
    let uniforms='uniform float studioMetal, studioSurface;\nuniform bool studioFine;\n'
    if(probe){
      Object.assign(shader.uniforms,probe.uniforms)
      uniforms+='uniform samplerCube studioLocal;\nuniform mat4 viewToProbe;\nuniform float probeRadius;\n'
    }
    shader.fragmentShader=uniforms+shader.fragmentShader
    .replace('#include <lights_physical_fragment>',`
      #include <lights_physical_fragment>
      // Three already filters geometric edges. Limit the extra variance to
      // undersampled normal-map detail on glossy surfaces.
      #if defined(USE_NORMALMAP) || defined(USE_BUMPMAP)
        vec3 detailN = normal - nonPerturbedNormal;
        vec3 dxN = dFdx(detailN), dyN = dFdy(detailN);
        float varianceN = min(0.0025,0.032*(dot(dxN,dxN)+dot(dyN,dyN)));
        if(studioFine && material.roughness<0.5){
          float aaWeight = saturate(mix(studioSurface,studioMetal,metalnessFactor));
          float gloss = pow4(material.roughness);
          material.roughness = sqrt(sqrt(gloss + aaWeight*varianceN*(1.0-smoothstep(0.28,0.5,material.roughness))));
        }
      #endif
    `)
    .replace('#include <lights_fragment_maps>',`
      #include <lights_fragment_maps>
      #if defined( USE_ENVMAP ) && defined( ENVMAP_TYPE_CUBE_UV ) && defined( STANDARD )
        float rMetal = material.roughness;
        float wMetal = studioMetal * metalnessFactor * (1.0 - smoothstep(0.35,0.94,rMetal));
        vec3 mirrorRay = reflect(-geometryViewDir, geometryNormal);
        vec3 dirMetal = envMapRotation * inverseTransformDirection(mirrorRay, viewMatrix);
        // Feather the light edges both for rough metal and for fine normal maps.
        float spread = min(0.65,0.035 + 1.55*rMetal*rMetal + 0.45*length(fwidth(dirMetal)));
        float wSurface = studioSurface * (1.0-metalnessFactor);
        if (wMetal + wSurface > 0.0) {
          float strip = 1.0 - smoothstep(0.04,0.10+spread,abs(dot(dirMetal,vec3(0.906,0.0,0.423))));
          float rim = 1.0 - smoothstep(0.015,0.055+spread,abs(dot(dirMetal,vec3(-0.5,0.0,0.866))));
          float band = 1.0 - smoothstep(0.06,0.22+spread,abs(dirMetal.y+0.18));
          float span = 1.0 - smoothstep(0.4,0.79+spread,abs(dirMetal.y));
          vec3 cards = vec3(0.92,0.96,1.0)*(0.13 + 0.42*band + 1.75*strip*span)
                     + vec3(1.0,0.92,0.81)*(0.83*rim*span);
          // For dielectrics keep the reflection neutral and let the material
          // determine the Fresnel response. No diffuse fill through glass.
          float windowHeight = 1.0-smoothstep(0.24,0.44+spread,abs(dirMetal.y-0.17));
          vec3 edgeLight = vec3((2.3*strip + 1.4*rim)*windowHeight);
          #ifdef USE_TRANSMISSION
            // A wider highlight reads on frosted glass, while smooth covers
            // retain a clear face and a stronger glancing reflection.
            float frost = smoothstep(0.16,0.34,rMetal);
            float grazingView = 1.0-saturate(dot(geometryNormal,geometryViewDir));
            edgeLight = mix(0.34*edgeLight,vec3(0.14+0.82*band+2.6*strip+1.1*rim)*span,frost)
                      + vec3(grazingView*grazingView*(0.48+0.65*strip));
          #else
            vec3 nStudio = envMapRotation * inverseTransformDirection(geometryNormal,viewMatrix);
            float bounce = saturate(dot(nStudio,vec3(0.75,0.22,-0.62))*0.58+0.42);
            iblIrradiance += vec3(0.965,0.982,1.0)*wSurface*envMapIntensity*(0.035+0.29*bounce);
          #endif
          float polish = 1.0-smoothstep(0.20,0.82,rMetal);
          radiance += (wMetal*cards + wSurface*polish*edgeLight)*envMapIntensity/(1.0+4.5*spread);
          #ifdef USE_CLEARCOAT
            vec3 coatRay = reflect(-geometryViewDir, geometryClearcoatNormal);
            vec3 coatDir = envMapRotation * inverseTransformDirection(coatRay,viewMatrix);
            float coatBlur = material.clearcoatRoughness*material.clearcoatRoughness;
            float contour = abs(dot(coatDir,vec3(0.906,0.0,0.423)));
            float glossCard = 1.0-smoothstep(0.025,0.085+coatBlur,contour);
            glossCard *= 1.0-smoothstep(0.22,0.41+coatBlur,abs(coatDir.y-0.17));
            clearcoatRadiance += vec3(studioSurface*envMapIntensity*glossCard*1.6/(1.0+9.0*coatBlur));
          #endif
          ${probe?`
          if(probeRadius>0.0){
            // Parallax correction on a sphere around the reflecting part.
            vec3 pos = (viewToProbe * vec4(-vViewPosition,1.)).xyz / probeRadius;
            vec3 ray = normalize(mat3(viewToProbe) * mirrorRay);
            float b = dot(pos,ray);
            float t = sqrt(max(0.0,1.0-dot(pos,pos)+b*b))-b;
            vec4 sampleLocal = textureLod(studioLocal, pos + ray*t, clamp(7.0+log2(max(0.008,rMetal*rMetal)),0.0,7.0));
            // Retain some of the studio fill where the imported floor is dark.
            float weight = min(1.0,wMetal) * (1.0-smoothstep(0.08,0.68,rMetal));
            // Transparent black gives premultiplied coverage through mip levels.
            radiance = radiance*(1.0-weight*sampleLocal.a) + weight*sampleLocal.rgb;
          }` : ''}
        }
      #endif
    `)
  }
  const isMetal=m=>m.isMeshStandardMaterial && m.metalness>0 && !m.transparent && !(m.transmission>0)
  // One cached local cubemap for small still-life scenes with an isolated metal part.
  // Keep animation, large scenes and mobile viewers on the single-pass HDR path.
  function localReflection(mv,scene,meshes){
    const T=window.ModelViewerElement?.portfolioThree
    if(!T?.CubeCamera || mv.clientWidth<=650 || mv.availableAnimations?.length ||
       meshes.length<2 || meshes.length>32 || !scene.target)return
    let count=0
    const metals=[]
    for(const [mesh,mat,g] of meshes){
      if(Array.isArray(mat) || mesh.isSkinnedMesh || mesh.isInstancedMesh || mesh.morphTargetInfluences)return
      count+=(g.index||g.attributes.position).count
      if(count>300000)return
      if(mesh.visible && mat.visible && isMetal(mat) && !mat.metalnessMap && mat.metalness>=.7 && mat.roughness<.68)metals.push(mesh)
    }
    if(metals.length!==1)return
    const part=metals[0], stage=new T.Scene()
    scene.updateMatrixWorld(true)
    const inverse=scene.target.matrixWorld.clone().invert()
    const bounds=mesh=>{
      if(!mesh.geometry.boundingBox)mesh.geometry.computeBoundingBox()
      return mesh.geometry.boundingBox.clone().applyMatrix4(inverse.clone().multiply(mesh.matrixWorld))
    }
    const box=bounds(part), center=box.getCenter(scene.size.clone())
    const diameter=box.getSize(scene.size.clone()).length()
    if(!(diameter>0))return
    const copies=[]
    let radius=Infinity
    for(const [mesh,mat,g] of meshes){
      if(mesh===part || !mesh.visible || !mat.visible || mat.transparent || mat.transmission>0)continue
      const copy=new T.Mesh(g,mat)
      copies.push([mesh,copy])
      copy.matrixAutoUpdate=false
      copy.matrix.multiplyMatrices(inverse,mesh.matrixWorld)
      stage.add(copy)
      const other=bounds(mesh)
      if(!other.containsPoint(center) && other.getSize(scene.size.clone()).length()<diameter*4)
        radius=Math.min(radius,other.getCenter(scene.size.clone()).distanceTo(center))
    }
    if(!stage.children.length)return
    radius=Math.max(.65*diameter,Math.min(radius,diameter*2))
    const sun=new T.Sun()
    stage.add(sun,sun.target)
    const target=new T.CubeTarget(128,{type:1016,generateMipmaps:true,minFilter:1008})
    const cube=new T.CubeCamera(diameter*.002,Math.max(diameter,scene.size.length())*3,target)
    cube.position.copy(center)
    const matrix=inverse.clone(), toCenter=inverse.clone().makeTranslation(-center.x,-center.y,-center.z)
    const uniforms={studioLocal:{value:null},viewToProbe:{value:matrix},probeRadius:{value:0}}
    const before=scene.onBeforeRender
    let enabled=false,failed=false,last='',timer,dirty=true
    function pre(renderer,world,camera,...rest){
      before.call(this,renderer,world,camera,...rest)
      if(!enabled || failed || world.overrideMaterial || !scene.environment)return
      matrix.copy(scene.target.matrixWorld).invert().premultiply(toCenter).multiply(camera.matrixWorld)
      const keyLight=scene.target.children.find(o=>o.name==='Portfolio key light' && o.visible)
      const key=[scene.environment.uuid,mv.hdrOffset,scene.environmentIntensity,keyLight?.intensity].join('/')
      if(key!==last){
        const first=!last
        last=key
        clearTimeout(timer)
        // Preserve the last capture while the user drags a lighting slider.
        dirty=first
        if(!first)timer=setTimeout(()=>{dirty=true;scene.queueRender()},140)
      }
      if(!dirty)return
      dirty=false
      if(!renderer.extensions.has('EXT_color_buffer_float')){failed=true;return}
      stage.environment=scene.environment
      stage.environmentRotation.y=mv.hdrOffset||0
      stage.environmentIntensity=scene.environmentIntensity
      sun.visible=!!keyLight
      if(keyLight){
        sun.position.copy(keyLight.position)
        sun.target.position.copy(keyLight.target.position)
        sun.color.copy(keyLight.color)
        sun.intensity=keyLight.intensity
      }
      const color=renderer.getClearColor(sun.color.clone()),alpha=renderer.getClearAlpha()
      const auto=renderer.autoClear, prior=renderer.getRenderTarget(), xr=renderer.xr.enabled
      try{
        renderer.autoClear=true
        renderer.setClearColor(0,0)
        cube.update(renderer,stage)
        uniforms.studioLocal.value=target.texture
        uniforms.probeRadius.value=radius
      }catch(error){
        failed=true
        uniforms.probeRadius.value=0
        console.warn('局部反射不可用，已保留 HDR 反射',error)
      }finally{
        renderer.xr.enabled=xr
        renderer.setRenderTarget(prior)
        renderer.setClearColor(color,alpha)
        renderer.autoClear=auto
      }
    }
    scene.onBeforeRender=pre
    return {material:part.material,uniforms,
      invalidate(){
        for(const [mesh,copy] of copies){
          copy.visible=true
          for(let n=mesh;n;n=n.parent)if(!n.visible){copy.visible=false;break}
        }
        dirty=true
      },
      update(on){
        enabled=on
        if(!on){
          clearTimeout(timer)
          last=''
          uniforms.probeRadius.value=0
        }
      },
      dispose(){
        enabled=false
        clearTimeout(timer)
        if(scene.onBeforeRender===pre)scene.onBeforeRender=before
        target.dispose()
        sun.dispose()
      }
    }
  }
  function inspector(mv,scene,change) {
    const stage=mv.parentElement
    const meshes=[]
    scene.model.traverse(obj=>{
      if(obj.isMesh && obj.material && !scene.bakedShadows?.has(obj)) meshes.push([obj,obj.material,obj.geometry])
    })
    const materials=new Set(meshes.flatMap(([,mat])=>mat))
    const quality={value:true}, samplers=new Map()
    const lightSettings={studioMetal:{value:1},studioSurface:{value:1},studioFine:quality}
    const shaded=new Map(), probe=localReflection(mv,scene,meshes)
    function addLighting(mat,src){
      if(!src.isMeshStandardMaterial)return
      const local=probe?.material===src?probe:null
      const compile=mat.onBeforeCompile, key=mat.customProgramCacheKey()
      mat.customProgramCacheKey=()=>key+(local?'-studio-local':'-studio')
      mat.onBeforeCompile=function(shader,renderer){
        compile.call(this,shader,renderer)
        surfaceLight(shader,lightSettings,local)
      }
    }
    const ground=window.createGroundLight?.(mv,scene,meshes)
    mv.portfolioGround=ground
    const viewport=window.portfolioViewport?.(mv,scene,()=>{
      ground?.invalidate()
      probe?.invalidate()
    })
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
    // Keep the painted body unlit, but use the same display transform as the scene.
    const original=body&&new window.ModelViewerElement.portfolioThree.Basic({
      map:body.map,color:body.color,side:body.side,toneMapped:true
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
        // The alpha inspection pass draws opaque, but should still read
        // coverage from the original MASK / BLEND material before clipping.
        shader.uniforms.inspectCoverage={value:!!(src.transparent||src.alphaTest>0||src.alphaHash)}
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
        shader.fragmentShader=vertex+'uniform float uvScale; uniform sampler2D uvChart; uniform bool inspectWire; uniform bool inspectCoverage; uniform int inspectMode; uniform vec3 inspectInk;\n'+shader.fragmentShader
          .replace('#include <alphatest_fragment>', 'if(inspectMode!=7){\n#include <alphatest_fragment>\n}')
          .replace('#include <opaque_fragment>', `
            float inspectAlpha=inspectCoverage ? diffuseColor.a : 1.;
            #include <opaque_fragment>
          `)
          .replace('#include <dithering_fragment>',code)
      }
      addLighting(mat,src)
      copies.set(src,mat)
      return mat
    }
    const all=[...materials], lit=all.filter(m=>m.isMeshStandardMaterial)
    const glassMats=lit.filter(m=>m.transmission>0)
    const layers=glassMats.length?layeredGlass(scene):null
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
      ground?.dispose()
      viewport?.dispose()
      probe?.dispose()
      layers?.dispose()
      delete mv.portfolioGround
      filterTextures(false)
      window.applyViewerFX(mv,null)
      original?.dispose()
      chart.value?.dispose()
      for(const [mesh,src,geometry] of meshes){mesh.material=src;mesh.geometry=geometry}
      for(const g of expanded.values())g.dispose()
      for(const mat of [...copies.values(),...fronts.values(),...glass.values(),...shaded.values()])mat.dispose()
      panel.remove()
    })
    cleanup.observe(document.body,{subtree:true,childList:true})
    return view=>{
      latest=view
      viewport?.update(view)
      ground?.update(view)
      const lit=view.channel==='final'||view.channel==='raw'
      layers?.update(lit,view.fineRender!==false)
      const strength=v=>lit?Math.max(0,Math.min(2,Number(v??1))):0
      const metal=strength(view.metalBoost), surface=strength(view.surfaceBoost)
      probe?.update(metal>0 && view.fineRender!==false && mv.clientWidth>650)
      if(lightSettings.studioMetal.value!==metal || lightSettings.studioSurface.value!==surface){
        lightSettings.studioMetal.value=metal
        lightSettings.studioSurface.value=surface
        scene.queueRender()
      }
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
          if(src.isMeshStandardMaterial){
            if(!shaded.has(src)){
              const mat=src.clone()
              mat.onBeforeCompile=src.onBeforeCompile
              mat.customProgramCacheKey=()=>src.customProgramCacheKey()
              addLighting(mat,src)
              shaded.set(src,mat)
            }
            const mat=shaded.get(src), side=view.singleSide?0:src.side
            if(mat.side!==side){mat.side=side;mat.needsUpdate=true}
            return mat
          }
          if(!view.singleSide||src.side===0)return src
          if(!fronts.has(src)){
            const front=src.clone()
            front.side=0
            fronts.set(src,front)
          }
          return fronts.get(src)
        }
        const mat=diagnostic(src)
        if(mat!==src){
          mat.side=view.singleSide?0:src.side
          mat.wireframe=false
          mat.transparent=mode.value===7?false:src.transparent
          mat.depthWrite=mode.value===7?true:src.depthWrite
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
