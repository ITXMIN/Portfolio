// Three.js uses a shared WebGLRenderer. Only enable its shadow pass for this scene.
(() => {
  function inspect(scene,meshes){
    scene.updateMatrixWorld(true)
    const inverse=scene.target.matrixWorld.clone().invert()
    const box=scene.boundingBox.clone().makeEmpty(), entries=[]
    for(const [mesh,material,g] of meshes){
      if(!mesh.visible || !g?.attributes?.position)continue
      if(!g.boundingBox)g.computeBoundingBox()
      const bounds=g.boundingBox.clone().applyMatrix4(inverse.clone().multiply(mesh.matrixWorld))
      if(bounds.isEmpty())continue
      box.union(bounds)
      const mats=Array.isArray(material)?material:[material]
      const opaque=mats.some(m=>!(m.transmission>0 || (m.transparent && !m.alphaTest)))
      entries.push({mesh,bounds,opaque,cast:mesh.castShadow,receive:mesh.receiveShadow})
    }
    if(box.isEmpty())return
    const size=box.getSize(scene.size.clone())
    const floor=new Set()
    for(const {mesh,bounds,opaque} of entries){
      if(!opaque || mesh.isSkinnedMesh || mesh.isInstancedMesh)continue
      const d=bounds.getSize(size.clone())
      if(d.x>=size.x*.52 && d.z>=size.z*.52 && d.y<Math.min(d.x,d.z)*.055 &&
          bounds.max.y<=box.min.y+size.y*.16 && size.y>d.y*2)floor.add(mesh)
    }
    const body=box.clone().makeEmpty()
    for(const {mesh,bounds} of entries)if(!floor.has(mesh))body.union(bounds)
    if(body.isEmpty()){floor.clear();body.copy(box)}
    return {entries,floor,body}
  }

  window.createGroundLight=(mv,scene,meshes)=>{
    const T=window.ModelViewerElement?.portfolioThree
    const Sun=T?.Sun
    if(!Sun || !scene.target || !scene.boundingBox)return
    const info=inspect(scene,meshes)
    if(!info)return
    const {entries,floor,body}=info
    const center=body.getCenter(scene.size.clone())
    const span=Math.max(.00001,body.getSize(scene.size.clone()).length())
    const animated=mv.availableAnimations?.length>0
    let sun,catcher,active=false,previous='',lastTime,lastClip,restore,contact=false,contactMap
    const visible=[]
    function groundPlane(){
      // Use the bundled renderer's ShadowMaterial shader. Its thin wrapper
      // class was tree-shaken, but the material base and shader are bundled.
      const material=new T.Basic({color:0x05070a,transparent:true,depthWrite:false,toneMapped:false})
      material.isMeshBasicMaterial=false
      material.isShadowMaterial=true
      material.type='ShadowMaterial'
      const plane=new T.Mesh(new T.Plane(span*4,span*4),material)
      plane.name='Portfolio shadow catcher'
      plane.rotation.x=-Math.PI/2
      plane.position.set(center.x,scene.boundingBox.min.y-span*.0002,center.z)
      plane.receiveShadow=true
      plane.renderOrder=-1
      plane.raycast=()=>{}
      // A sibling of the GLB, excluded from framing, picking and channel views.
      scene.target.add(plane)
      return plane
    }
    function init(){
      sun=new Sun(0xfff8ed,0)
      sun.name='Portfolio key light'
      sun.target.position.copy(center)
      scene.target.add(sun,sun.target)
      const s=sun.shadow
      s.autoUpdate=false
      const side=span*(animated?1.1:.83)
      Object.assign(s.camera,{left:-side,right:side,top:side,bottom:-side,near:.05*span,far:4*span})
      s.camera.updateProjectionMatrix()
      s.bias=-.00018
      s.normalBias=span*.0018
      const before=scene.onBeforeRender,after=scene.onAfterRender
      let prior
      function pre(renderer,world,camera,...rest){
        before.call(this,renderer,world,camera,...rest)
        if(!active || world.overrideMaterial || !sun.castShadow)return
        prior=renderer.shadowMap.enabled
        renderer.shadowMap.enabled=true
        // The turntable and target move light and meshes together. Only the
        // shadow matrix needs to follow them; the cached depth stays valid.
        if(animated && (lastTime!==mv.currentTime || lastClip!==mv.animationName)){
          lastTime=mv.currentTime
          lastClip=mv.animationName
          s.needsUpdate=true
        }
        if(!s.map)s.needsUpdate=true
        if(!s.needsUpdate)s.updateMatrices(sun)
      }
      function post(renderer,...args){
        if(prior!==undefined){renderer.shadowMap.enabled=prior;prior=undefined}
        after.call(this,renderer,...args)
      }
      scene.onBeforeRender=pre
      scene.onAfterRender=post
      // Reuse the viewer's depth/blur pass for contact shadows. Its default
      // camera sees the underside of an imported floor and fills the whole map.
      const renderBase=scene.renderShadow
      function drawContact(renderer){
        const map=scene.shadow
        if(active && !contact && !scene.shadowIntensity){
          // Don't render the hidden native depth and two blur passes as well.
          scene.updateBoundingBoxAndShadowIfDirty?.()
          return
        }
        if(!map || !floor.size || !map.setScene)return renderBase.call(scene,renderer)
        if(contactMap && !contact){
          contactMap=null
          map.setScene(scene,scene.shadowSoftness,'bottom')
          map.floor.material.depthWrite=true
          map.setIntensity(scene.shadowIntensity)
        }
        if(!contact)return renderBase.call(scene,renderer)
        if(contactMap!==map){
          contactMap=map
          const bounds=body.clone()
          bounds.min.y=Math.max(...entries.filter(e=>floor.has(e.mesh)).map(e=>e.bounds.max.y))
          const height=Math.max(span*.04,bounds.max.y-bounds.min.y)
          bounds.max.y=bounds.min.y+height*.48
          map.setScene({boundingBox:bounds,size:bounds.getSize(scene.size.clone()),animationNames:[]},.79,'bottom')
          map.position.y+=map.gap()+span*.00018
          map.floor.material.depthWrite=false
        }
        map.setIntensity(scene.shadowIntensity*1.35)
        if(!map.needsUpdate)return
        for(const {mesh,opaque} of entries){
          if(mesh.visible && (!opaque || floor.has(mesh))){visible.push(mesh);mesh.visible=false}
        }
        try{renderBase.call(scene,renderer)}
        finally{for(const mesh of visible)mesh.visible=true;visible.length=0}
      }
      scene.renderShadow=drawContact
      restore=()=>{
        if(scene.renderShadow===drawContact)scene.renderShadow=renderBase
        if(scene.onBeforeRender===pre)scene.onBeforeRender=before
        if(scene.onAfterRender===post)scene.onAfterRender=after
      }
    }
    function resetMeshes(){
      for(const {mesh,cast,receive} of entries){
        mesh.castShadow=cast
        mesh.receiveShadow=receive
      }
    }
    return {
      activeMode:false,
      contact:false,
      floor:floor.size>0,
      invalidate(){if(sun)sun.shadow.needsUpdate=true},
      update(v){
        const use=v.groundMode==='mesh'||v.groundMode==='auto'
        const project=v.groundMode==='auto' && !floor.size
        const lit=use && (v.channel==='final'||v.channel==='raw')
        const enabled=lit && v.keyLight>0
        this.activeMode=use
        this.contact=contact=enabled && floor.size>0 && !animated && v.fineRender!==false && v.shadow>0
        if(catcher)catcher.visible=false
        if(!enabled){
          if(active){
            active=false
            sun.visible=false
            resetMeshes()
            scene.queueRender()
          }
          return
        }
        if(!sun)init()
        if(project && v.shadow>0){
          catcher??=groundPlane()
          catcher.visible=true
          catcher.material.opacity=Math.min(.72,.40*v.shadow)*Math.min(1,v.keyLight)
        }
        const s=sun.shadow
        const resolution=v.fineRender!==false && mv.clientWidth>650?1024:512
        const key=[v.rotationHDR,resolution,v.shadow>0].join('/')
        if(!active || key!==previous){
          for(const {mesh,opaque} of entries){
            mesh.castShadow=opaque&&!floor.has(mesh)
            mesh.receiveShadow=opaque
          }
          if(s.mapSize.x!==resolution){
            s.dispose()
            s.map=null
            s.mapSize.set(resolution,resolution)
          }
          const angle=(v.rotationHDR+35)*Math.PI/180
          sun.position.set(Math.sin(angle),1.55,Math.cos(angle)).normalize().multiplyScalar(span*2).add(center)
          s.needsUpdate=true
          previous=key
        }
        active=sun.visible=true
        sun.castShadow=v.shadow>0
        sun.intensity=v.keyLight
        s.intensity=Math.min(1,v.shadow/(.32+.84*v.shadow))
        s.radius=.65+v.softness*resolution*.0032
        scene.queueRender()
      },
      dispose(){
        if(!sun)return
        restore()
        resetMeshes()
        if(catcher){
          catcher.removeFromParent()
          catcher.geometry.dispose()
          catcher.material.dispose()
        }
        sun.removeFromParent()
        sun.target.removeFromParent()
        sun.dispose()
      }
    }
  }
})()
