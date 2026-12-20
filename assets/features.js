const editions=[
 {key:'motion',story:'这支十秒的三维短片探索了一个问题：怎样让观众感受到机器人的重量？四条机械腿交替撑起机身，重心随着坡度起伏。头顶的云团轻轻晃动，衬得每一次落脚都更沉稳。\n\n山坡和雾气都接近白色，让人一眼就能看清深色关节的屈伸。当山脊遮住机械腿，观众依然能循着机身上的青色灯光，跟上它的脚步。',title:'雾谷行者',category:4,en:'CLOUD SENTINEL',tag:'动态设计',note:'四足机器人越过起伏的白色山丘，头顶的云团随着脚步轻轻晃动。',labels:['雾谷行者','山谷远景','序幕','穿行','越过山脊']},
 {key:'cat',title:'小猫的新年',category:1,en:'NEW YEAR 2026',tag:'IP 人物',note:'黑猫耳、齐刘海，还有胸前一枚白色蝴蝶结。小猫坐在暖黄色的「2026」旁，两只脚刚好悬在桌沿。',labels:['桌边的小猫','新年书桌','斜侧视角','手写便签']},
 {key:'portrait',title:'庭院弦影',category:2,en:'IN THE COURTYARD',tag:'人像摄影',note:'廊下，三支箭一同上弦。镜头沿着弓身绕到正面，再退到树荫里，等同伴们走进画面。',labels:['廊下 · 引弓','庭中 · 侧影','正面 · 凝视','同伴 · 笑闹','树下 · 背影','正面 · 凝视']}
]
function featureCover({key,cover,smallCover},mini=false){
 if(mini&&smallCover)return `<img class="edition-cover" decoding="async" alt="" srcset="${smallCover} 1x, ${cover} 2x" src="${smallCover}">`
 if(key==='library') return `<img class="edition-cover" decoding="async" alt="" src="${cover}">`
 return `<img class="edition-cover ${key}" alt="" decoding="async" src="assets/web/${key}-cover.webp">`
}
function clearFeature(panel){
 panel.replaceChildren()
}
function previewSet(work,index,sizes='auto, 100vw'){
 const preview=work.previews?.[index]
 if(!preview)return ''
 const [w,h]=work.dimensions[index]
 const width=Math.round(800*w/Math.max(w,h))
 return `srcset="${preview} ${width}w, ${work.images[index]} ${w}w" sizes="${sizes}"`
}
function photoSeries(work,title){
 const shots=work.images.map((src,i)=>{
  const [w,h]=work.sizes[i]
  return {ratio:w/h,html:`<figure style="--ratio:${w/h}"><a href="${src}"><img ${i?previewSet(work,i):""} width="${w}" height="${h}" style="aspect-ratio:${w}/${h}" decoding="async" loading="${i?'lazy':'eager'}" alt="${title} · ${i+1}" src="${src}"></a></figure>`}
 })
 let rows=''
 for(let i=0;i<shots.length;){
  const left=shots.length-i
  const wide=shots[i].ratio>=1.9
  let count=2
  if(left===1||wide||(i===0&&left%2&&shots[i].ratio>1))count=1
  else if(left>=3&&left!==4&&shots.slice(i,i+3).reduce((sum,s)=>sum+s.ratio,0)<3.15)count=3
  else if(left===3&&shots[i+2].ratio<1)count=3
  rows+='<div class="photo-row">'+shots.slice(i,i+count).map(s=>s.html).join('')+'</div>'
  i+=count
 }
 return '<div class="photo-series">'+rows+'</div>'
}
function buildFeature(panel,work){
 const {key,tag,labels}=work
 const [title,en,note,story]=[work.title,work.en,work.note,work.story].map(escapeCopy)
 panel.className=key
 const path='assets/'+key+'/'
 const heading=`<div class="eyebrow">${tag}${en?'　 /　 '+en:''}</div><h2 id="featureTitle">${title}</h2>`
 const still=(i,number=i+1)=>`<figure><a href="${path}${i}.jpg" aria-label="查看原图 · ${labels[i]}"><img decoding="async" src="assets/web/${key}${i}.webp" loading="${i?'lazy':'eager'}" alt="${labels[i]}"></a><figcaption>0${number}　 ${labels[i]}</figcaption></figure>`
 const dimensions=i=>{
  const size=work.dimensions?.[i]
  return size?`width="${size[0]}" height="${size[1]}" style="aspect-ratio:auto ${size[0]}/${size[1]}"`:''
 }
 const line=(label,meta)=>`<div class="edition-line"><h3>${label}</h3><span>${meta}</span></div>`
 if(key==='library'&&work.groupedMiao){
  panel.classList.add('miao')
  const pool=work.images.map((src,i)=>({src,index:i,key:work.labels[i].replace('.effectsResult','')}))
  function row(keys,kind='',labels=[]){
   const photos=keys.map(k=>{
    const i=pool.findIndex(p=>p.key===k)
    return i<0?null:pool.splice(i,1)[0]
   }).filter(Boolean)
   if(!photos.length)return ''
   return `<div class="mq-row ${kind}">${photos.map(({src,key,index},i)=>`<figure><a href="${src}"><img ${dimensions(index)} ${previewSet(work,index,kind==="heart"?"(max-width:700px) 60vw, min(38vw, 460px)":"auto, 100vw")} src="${src}" loading="${kind==='heart'?'eager':'lazy'}" decoding="async" alt="${title} · ${escapeCopy(key)}"></a>${labels[i]?`<figcaption>${labels[i]}</figcaption>`:''}</figure>`).join('')}</div>`
  }
  panel.innerHTML=`
   <header class="mq-head"><div class="eyebrow">${en}</div><h2 id="featureTitle">${title}</h2><h3>Soft and gentle cat</h3><small data-mq>Designed in 2025</small></header>
   <section class="mq-profile">${row(['拿着爱心'],'heart')}<div><h3>关于小猫</h3><p>${note}</p><p class="story">${story}</p></div></section>
   <section class="mq-block"><h3>三视图</h3>${row(['三视图-正面','三视图-侧面','三视图-背面'],'views',['FRONT VIEW','SIDE VIEW','REAR VIEW'])}</section>
   <section class="mq-block"><h3>姿势展示</h3>
   ${row(['俏皮-01','俏皮-04','俏皮-05'])}${row(['俏皮-02','俏皮-03'])}
   ${row(['Q_miao01','Q_miao02','Q_miao04'])}${row(['坐姿-02','坐姿-01','坐姿-03'],'sitting')}</section>
   <div class="mq-film"><h3>角色动画</h3></div>
   <section class="mq-block"><h3>包装展示</h3>${row(['02'],'package')}</section>
   <section class="mq-scenes">${row(['2'])}${row(['04','05'])}${row(['06'])}
   <h3>图小喵，陪你发现生活的小确幸。</h3>${row(['10','11'])}${row(['12'])}${row(['09'])}</section>
   <section class="mq-goods"><h3>周边展示</h3>${row(['帆布包2','帆布包'])}${row(['购物袋','包装盒'])}${row(['杯子2','杯子'])}
   ${row(['01'])}${row(['外景2','外景3'])}${row(pool.map(p=>p.key),'extra')}<h3>END</h3></section>`
 }else if(key==='library'){
  panel.innerHTML=`<div class="library-heading">${heading}<p>${note}</p></div>
   <section class="motion-intro"><h3>项目介绍</h3><p class="story">${story}</p></section>
   ${work.images.length?line(work.category===4?'镜头选帧':'作品图集','点击画面查看大图'):''}
   ${work.sizes?photoSeries(work,title):`<div class="album">${work.images.map((src,i)=>`<figure><a href="${src}"><img ${dimensions(i)} decoding="async" loading="lazy" alt="${title} · ${i+1}" src="${src}"></a></figure>`).join('')}</div>`}`
 }else if(key==='motion'){
  panel.innerHTML=`<div class="screen"><div class="title-row"><div>${heading}</div><span>00:10　 /　 2560 × 1440</span></div>
   <p class="synopsis">${note}</p>${still(0)}
   <section class="motion-intro"><h3>项目介绍</h3><div>
    <p class="story">${story}</p>
   </div></section></div>
   ${line('镜头选帧','点击画面查看原图')}<div class="strip">${[2,1,3,4,0].map((n,i)=>still(n,i+1)).join('')}</div>`
 }else if(key==='cat'){
  panel.innerHTML=`<div class="profile"><div>${heading}<p>${note}</p><p class="story">${story}</p><div class="chips" aria-label="角色配色"><i></i><i></i><i></i><i></i></div></div>${still(0)}</div>
   ${line('书桌上的 2026','场景渲染　 /　 点击查看原图')}<div class="album">${[1,2,3].map(n=>still(n)).join('')}</div>`
 }else{
  panel.innerHTML=`<div class="lead">${still(0)}<div>${heading}<p>${note}</p><p class="story">${story}</p><span>2026　 /　 06 PHOTOGRAPHS</span></div></div>
  <div class="album">${still(1)}<div class="takes">${still(2)}<div>${[2,5].map(i=>`<button aria-pressed="${i===2}">版本 ${i===2?'A':'B'}</button>`).join('')}</div></div>${still(3)}${still(4)}</div>`
  const takes=panel.querySelector('.takes'),buttons=takes.querySelectorAll('button')
  buttons.forEach((b,j)=>b.onclick=()=>{
   takes.querySelector('figure').outerHTML=still(j?5:2,3)
   buttons.forEach(el=>el.setAttribute('aria-pressed',el===b))
  })
 }
}
