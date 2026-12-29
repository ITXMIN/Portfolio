// One composer per active viewer. The camera, animation, picking and HDR lighting
// remain owned by model-viewer. UI and the CSS backdrop stay outside the passes.
(() => {
  const vertexShader=`
    varying vec2 screenUV;
    void main(){screenUV=uv;gl_Position=vec4(position.xy,0.,1.);}
  `
  const extract=`
    varying vec2 screenUV;
    uniform sampler2D frame;
    uniform float cutoff;
    void main(){
      vec3 color=texture2D(frame,screenUV).rgb;
      float peak=max(color.r,max(color.g,color.b));
      float mask=smoothstep(cutoff*.65,cutoff+.12,peak);
      gl_FragColor=vec4(min(color,vec3(8.))*mask,1.);
    }
  `
  const combine=`
    varying vec2 screenUV;
    uniform sampler2D frame,depthMap,highlights;
    uniform float zNear,zFar,focus,aperture,bloom,spread;
    uniform int lensSamples;
    uniform vec2 pixel;
    float coc(vec2 p){
      float z=texture2D(depthMap,p).x;
      if(z>=1.)return 0.;
      float distanceToLens=zNear*zFar/(zFar-z*(zFar-zNear));
      return clamp(aperture*(1.-focus/distanceToLens),-18.,18.);
    }
    vec4 lens(vec4 center){
      float blur=coc(screenUV);
      float radius=abs(blur);
      // Extend the blur beyond silhouettes without bleeding sharp objects into
      // the background. Empty backdrop pixels only need a short depth probe.
      if(radius<.45&&center.a<.01){
        vec2 d=pixel*clamp(aperture*.10,1.,6.);
        float nearBlur=min(min(coc(screenUV+d),coc(screenUV-d)),
                          min(coc(screenUV+vec2(d.x,-d.y)),coc(screenUV+vec2(-d.x,d.y))));
        blur=min(0.,nearBlur);
        radius=abs(blur);
      }
      if(radius<.45)return center;
      vec4 sum=center;
      float total=1.;
      vec2 dir=vec2(1.,0.);
      for(int i=0;i<24;i++){
        if(i>=lensSamples)break;
        dir=mat2(-.73737,.67549,-.67549,-.73737)*dir;
        vec2 p=screenUV+dir*pixel*radius*sqrt((float(i)+.5)/float(lensSamples));
        float other=coc(p);
        // Reject sharp foreground details when gathering a defocused background.
        float weight=blur>0.?smoothstep(-.25,min(radius,2.),other):1.;
        sum+=weight*texture2D(frame,p);
        total+=weight;
      }
      return mix(center,sum/total,smoothstep(.45,1.3,radius));
    }
    vec3 glow(float level){
      vec2 d=pixel*exp2(level)*1.25;
      return (textureLod(highlights,screenUV,level).rgb*4.
        +textureLod(highlights,screenUV+d,level).rgb
        +textureLod(highlights,screenUV-d,level).rgb
        +textureLod(highlights,screenUV+vec2(d.x,-d.y),level).rgb
        +textureLod(highlights,screenUV+vec2(-d.x,d.y),level).rgb)*.125;
    }
    void main(){
      vec4 color=texture2D(frame,screenUV);
      if(aperture>0.)color=lens(color);
      if(bloom>0.){
        vec3 halo=bloom*(.28*glow(spread)+.4*glow(spread+1.5)+.32*glow(spread+3.));
        // Preserve texture in already bright surfaces instead of clipping white.
        color.rgb+=halo*(1.-.94*smoothstep(vec3(.12),vec3(.9),color.rgb));
        color.a=max(color.a,clamp(max(halo.r,max(halo.g,halo.b)),0.,1.));
      }
      // Unpremultiply before tone mapping, then composite over the transparent canvas.
      gl_FragColor=vec4(color.rgb/max(.00001,color.a),color.a);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      gl_FragColor.rgb*=gl_FragColor.a;
    }
  `
  function create(mv,T){
    const screen=new T.Scene(),ortho=new T.Camera()
    const quad=new T.Mesh(new T.Plane(2,2))
    quad.material.dispose()
    quad.frustumCulled=false
    screen.add(quad)
    const viewport=new T.Vector4()
    const uniforms={}
    for(const name of ['frame','depthMap','highlights','cutoff','zNear','zFar','focus','aperture','pixel','bloom','spread','lensSamples']){
      uniforms[name]={value:null}
    }
    const shader=fragmentShader=>new T.Shader({uniforms,vertexShader,fragmentShader,depthWrite:false,depthTest:false})
    const bright=shader(extract),final=shader(combine)
    let renderer,camera,scene,frame,halo,view
    const composer={
      setRenderer(r){renderer=r},
      setMainCamera(c){camera=c},
      setMainScene(s){scene=s},
      beforeRender(){},
      setSize(){}, // Use the current dynamic resolution, including in fullscreen.
      render(){
        const r=renderer
        r.getViewport(viewport)
        const w=Math.max(1,viewport.z),h=Math.max(1,viewport.w)
        const type=r.extensions.has('EXT_color_buffer_float')?1016:1009 // half float or byte
        const budget=view.fineRender===false || mv.clientWidth<=650 || w*h>=1800000
        const samples=budget?0:Math.min(4,r.capabilities.maxSamples)
        if(!frame || frame.samples!==samples){
          frame?.dispose()
          frame=new T.Target(w,h,{type,samples,depthTexture:new T.Depth(w,h)})
          uniforms.frame.value=frame.texture
          uniforms.depthMap.value=frame.depthTexture
        }
        frame.setSize(w,h)
        const u=uniforms
        u.lensSamples.value=budget?12:24
        u.pixel.value=[1/w,1/h]
        u.zNear.value=camera.near
        u.zFar.value=camera.far
        u.focus.value=Math.max(camera.near,camera.position.length()+view.focusOffset*.01*scene.boundingSphere.radius)
        u.aperture.value=view.dof?view.dofStrength*h*.05:0
        u.bloom.value=view.bloom?view.bloomStrength:0
        u.cutoff.value=view.bloomThreshold
        u.spread.value=Math.max(0,view.bloomRadius+Math.log2(h/540))
        const previousTone=r.toneMapping,clear=r.autoClear
        try{
          r.autoClear=true
          r.toneMapping=scene.toneMapping
          r.setRenderTarget(frame)
          r.render(scene,camera)
          if(u.bloom.value>0){
            const ratio=budget?4:2
            const halfW=Math.ceil(w/ratio),halfH=Math.ceil(h/ratio)
            if(budget)u.spread.value=Math.max(0,u.spread.value-1)
            halo??=new T.Target(halfW,halfH,{type,depthBuffer:false,generateMipmaps:true,minFilter:1008})
            halo.setSize(halfW,halfH)
            quad.material=bright
            r.setRenderTarget(halo)
            r.render(screen,ortho)
            u.highlights.value=halo.texture
          }else if(halo){
            halo.dispose()
            halo=null
            u.highlights.value=null
          }
          quad.material=final
          r.setRenderTarget(null)
          r.render(screen,ortho)
        }finally{
          r.setRenderTarget(null)
          r.toneMapping=previousTone
          r.autoClear=clear
        }
      },
      update(v){view=v;scene.queueRender()},
      dispose(){
        mv.unregisterEffectComposer()
        frame?.dispose()
        halo?.dispose()
        quad.geometry.dispose()
        bright.dispose()
        final.dispose()
        scene.queueRender()
      }
    }
    mv.registerEffectComposer(composer)
    return composer
  }
  window.applyViewerFX=(mv,view)=>{
    const T=window.ModelViewerElement?.portfolioThree
    const enabled=view?.channel==='final'&&!view.wire&&
      ((view.dof&&view.dofStrength>0)||(view.bloom&&view.bloomStrength>0))
    if(!enabled||!T||!mv.loaded){
      mv.portfolioFX?.dispose()
      mv.portfolioFX=null
      return
    }
    mv.portfolioFX??=create(mv,T)
    mv.portfolioFX.update(view)
  }
})()
