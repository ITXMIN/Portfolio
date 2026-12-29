(() => {
  const library=document.createElement('dialog')
  library.id='documents'
  library.setAttribute('aria-label','文档')
  library.innerHTML=`<header><strong>文档</strong><button type="button">返回首页</button></header>
    <section><h2>DOCUMENTS</h2><div class="doc-list"></div></section>`
  document.body.append(library)
  const list=library.querySelector('.doc-list')
  const docs=window.portfolioDocuments||[]
  if(!docs.length)list.textContent='暂无文档'
  for(const doc of docs){
    const card=document.createElement('article')
    card.className='doc-card'
    card.dataset.doc=doc.hash
    card.dataset.editKey=doc.editKey||doc.hash
    card.innerHTML=`<a class="doc-cover" target="_blank" rel="noopener" tabindex="-1"></a>
      <div class="doc-copy">
        <p><b>PDF</b><span></span></p>
        <h3></h3>
        <div class="doc-actions">
          <a target="_blank" rel="noopener">打开 PDF</a>
          <a download><svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><path d="M12 3v12m-5-5 5 5 5-5M4 16v4h16v-4"/></svg>下载</a>
        </div>
      </div>`
    const cover=card.querySelector('.doc-cover')
    cover.setAttribute('aria-label','打开 '+doc.name)
    if(doc.cover){
      const img=new Image()
      img.loading='lazy'
      img.alt=''
      img.src=doc.cover
      img.onerror=()=>cover.textContent='PDF'
      cover.append(img)
    }else cover.textContent='PDF'
    // file: links may ignore the download attribute and replace the site.
    if(location.protocol==='file:')card.querySelector('[download]').remove()
    const url=doc.src.split('/').map(encodeURIComponent).join('/')+(location.protocol==='file:'?'':'?v='+doc.hash)
    for(const a of card.querySelectorAll('a'))a.href=url
    card.querySelector('h3').textContent=doc.name
    if(doc.name==='3D 查看器支持与 GLB 导出规范')card.querySelector('p b').textContent='PDF · C4D 2027'
    const size=doc.size>=1048576?(doc.size/1048576).toFixed(1)+' MB':Math.ceil(doc.size/1024)+' KB'
    card.querySelector('p span').textContent=doc.pages?doc.pages+' 页 · '+size:size
    list.append(card)
  }
  function route(){
    if(location.hash==='#documents'){
      if(!library.open)library.showModal()
      syncFilm()
      window.studioRefresh?.()
    }else if(library.open)library.close()
  }
  library.querySelector('header button').onclick=()=>library.close()
  library.onclose=()=>{
    if(location.hash==='#documents')history.replaceState(null,'','#home')
    syncFilm()
    window.studioRefresh?.()
  }
  addEventListener('hashchange',route)
  route()
})()
