(() => {
  const home = document.querySelector('#home');
  const palette = home.querySelector('nav .brand');
  const compact = matchMedia('(max-width:700px), (max-aspect-ratio:4/5)');
  const parts = {
    cards: ['作品卡片', home.querySelector('#cards'), 55, 155],
    tools: ['工具按钮', home.querySelector('.controls'), 75, 160],
    title: ['主标题', home.querySelector('.intro'), 40, 180],
    nav: ['导航栏', home.querySelector('nav'), 70, 130]
  };
  const fields = {size:'大小 %', x:'水平 px', y:'垂直 px',edgeFade:'渐隐 %',speed:'移速'};
  const cardsOnly = field=>field==='edgeFade'||field==='speed';
  const base = {size:100, x:0, y:0};
  const presets = {
    desktop:{
      cards:{size:100,x:0,y:0},
      tools:{size:100,x:0,y:0},
      title:{size:70,x:-50,y:0},
      nav:{size:100,x:0,y:0}
    },
    mobile:{}
  };
  for(const mode of ['desktop','mobile']) Object.assign(presets[mode],window.siteDefaults[mode])
  const mode = () => compact.matches ? 'mobile' : 'desktop';
  const storageKey = () => 'mika.layout.v1.' + mode();
  let defaults = {};
  function readLayout(data, fallback){
    const layout = {};
    for(const key of Object.keys(parts)){
      layout[key] = {...base,...(key==='cards'?{edgeFade:14,speed:22}:{}),...fallback[key]};
      for(const field of Object.keys(fields)){
        if(cardsOnly(field)&&key!=='cards')continue;
        const v = data?.[key]?.[field];
        if(Number.isFinite(v)) layout[key][field] = Math.round(v);
      }
    }
    return layout;
  }
  const clamp = (v,min,max) => Math.max(min,Math.min(max,v));
  let active = 'cards', values = {}, saved = true;
  const panel = document.createElement('aside');
  panel.id = 'layout-panel';
  panel.hidden = true;
  panel.setAttribute('aria-label','首页布局调试');
  panel.innerHTML = `
    <header><strong>首页布局<small></small></strong><button aria-label="关闭调试面板">×</button></header>
    <div class="parts">${Object.entries(parts).map(([key,[title]]) =>
      `<button data-part="${key}">${title}</button>`).join('')}</div>
    ${Object.entries(fields).map(([key,title]) =>
      `<label data-field="${key}"><span>${title}</span><input type="range" aria-label="${title}">
       <input type="number" aria-label="${title}数值"></label>`).join('')}
    <div class="panel-actions"><button data-reset="one">重置当前</button><button data-reset="all">全部恢复默认</button><button id="copy-layout">复制参数</button></div>
    <p></p>`;
  document.body.append(panel);
  panel.querySelector('[data-field="speed"]').title='每秒移动的像素数，0 为停止自动移动';
  const rows = [...panel.querySelectorAll('label')];
  const selectButtons = [...panel.querySelectorAll('[data-part]')];
  const info = panel.querySelector('p');
  const updateInfo = () => {
    info.textContent = temporaryPreview ? '未保存的修改在刷新或关闭页面后放弃' : saved ? '拖动面板顶部可移位 · 调整自动保存在本机' : '浏览器存储不可用 · 调整仅本次生效';
  };
  function save(){
    try { previewStore.setItem(storageKey(), JSON.stringify(values)); saved = true; }
    catch { saved = false; }
    updateInfo();
  }
  // Measure unshifted bounds so resizing cannot strand the palette off screen.
  function apply(key, editing){
    const [,el,min,limit] = parts[key];
    const v = values[key];
    const box = home.getBoundingClientRect();
    const strip = key === 'cards' && compact.matches;
    const width = key === 'cards' ? Math.min(innerWidth*.92,1800,home.clientHeight*2.1) : el.offsetWidth;
    const max = strip ? limit : Math.max(min,Math.min(limit,Math.floor((box.width-12)*100/width)));
    v.size = clamp(v.size,min,max);
    el.style.setProperty('--size',v.size/100);
    if(key==='cards'){
      v.edgeFade=clamp(v.edgeFade,0,35);
      el.style.setProperty('--edge-fade-width',v.edgeFade/100);
      el.classList.toggle('edge-fade',v.edgeFade>0);
      v.speed=clamp(v.speed,0,80);
      el.dataset.speed=v.speed;
      el.setReelSpeed?.(v.speed);
    }
    el.style.translate = 'none';
    const rect = el.getBoundingClientRect();
    const padding = key==='cards' ? parseFloat(getComputedStyle(el).paddingTop) : 0;
    const pad = strip ? -Math.floor(box.width*.18) : 6;
    const limits = {
      size:[min,max],
      edgeFade:[0,35],
      speed:[0,80],
      x:[Math.ceil(box.left-rect.left+pad),Math.floor(box.right-rect.right-pad)],
      y:[Math.ceil(box.top-rect.top-padding+6),Math.floor(box.bottom-rect.bottom+padding-6)]
    };
    for(const axis of ['x','y']) v[axis] = clamp(v[axis],...limits[axis]);
    el.style.translate = v.x+'px '+v.y+'px';
    if(key !== active || panel.hidden) return;
    for(const row of rows){
      const field = row.dataset.field;
      row.hidden=cardsOnly(field)&&key!=='cards';
      if(row.hidden)continue;
      for(const input of row.querySelectorAll('input')){
        [input.min,input.max] = limits[field];
        if(input !== editing) input.value = v[field];
      }
    }
  }
  function refresh(){
    for(const key of Object.keys(parts)) apply(key);
    if(!panel.hidden) {
      const rect = panel.getBoundingClientRect();
      position(rect.left,rect.top);
    }
  }
  function load(){
    let data;
    defaults = readLayout(null,presets[mode()]);
    try {
      data = JSON.parse(previewStore.getItem(storageKey()));
    }
    catch { saved = false; }
    values = readLayout(data,defaults);
    panel.querySelector('small').textContent = compact.matches ? '窄屏' : '宽屏';
    updateInfo();
    refresh();
  }
  function select(key){
    active = key;
    for(const b of selectButtons) b.setAttribute('aria-pressed',b.dataset.part===key);
    apply(key);
  }
  for(const b of selectButtons) b.onclick = () => select(b.dataset.part);
  panel.oninput = event => {
    const input = event.target;
    if(!input.closest('[data-field]')) return;
    if(!Number.isFinite(input.valueAsNumber)) return;
    values[active][input.closest('label').dataset.field] = Math.round(input.valueAsNumber);
    apply(active,input.type==='number' ? input : null);
    save();
  };
  panel.onchange = e => {if(e.target.closest('[data-field]')) apply(active)};
  panel.querySelector('[data-reset=one]').onclick = () => {
    values[active] = {...defaults[active]};
    apply(active);
    save();
  };
  panel.querySelector('[data-reset=all]').onclick = () => {
    values = readLayout(null,defaults);
    refresh();
    save();
  };
  panel.querySelector('#copy-layout').onclick = async () => {
    const config = {[mode()]:values};
    const other = compact.matches ? 'desktop' : 'mobile';
    try {
      const current = previewStore.getItem(storageKey());
      if(current) config[mode()] = readLayout(JSON.parse(current),defaults);
      const previous = previewStore.getItem('mika.layout.v1.'+other);
      if(previous) config[other] = readLayout(JSON.parse(previous),presets[other]);
    } catch {}
    const text = JSON.stringify({...config,opening:window.openingSettings});
    try {
      await navigator.clipboard.writeText(text);
      info.textContent = '布局参数已复制';
    } catch { window.prompt('复制布局参数',text); }
  };
  function position(x,y){
    panel.style.left = clamp(x,6,innerWidth-panel.offsetWidth-6)+'px';
    panel.style.top = clamp(y,6,innerHeight-panel.offsetHeight-6)+'px';
    panel.style.right = 'auto';
  }
  const handle = panel.querySelector('header');
  let drag;
  handle.onpointerdown = e => {
    if(e.target.closest('button') || e.button!==0) return;
    drag = [e.clientX-panel.offsetLeft,e.clientY-panel.offsetTop];
    handle.setPointerCapture(e.pointerId);
  };
  handle.onpointermove = e => {
    if(drag && handle.hasPointerCapture(e.pointerId)) position(e.clientX-drag[0],e.clientY-drag[1]);
  };
  handle.onlostpointercapture = () => { drag = null; };
  addEventListener('defaults-saved',()=>{
    for(const screen of ['desktop','mobile'])Object.assign(presets[screen],siteDefaults[screen])
    defaults=readLayout(null,presets[mode()])
  })
  window.homeSettings=()=>{
    const config={[mode()]:values}
    const other=compact.matches?'desktop':'mobile'
    try{config[other]=readLayout(JSON.parse(previewStore.getItem('mika.layout.v1.'+other)),presets[other])}
    catch{config[other]=readLayout(null,presets[other])}
    return config
  }
  function toggle(){
    panel.hidden = !panel.hidden;
    if(!panel.hidden)window.studioRefresh?.();
    if(panel.hidden){window.studioRefresh?.();if(!document.querySelector('dialog[open]'))palette.focus({preventScroll:true});return;}
    select(active);
    refresh();
    panel.querySelector('[aria-pressed=true]').focus({preventScroll:true});
  }
  window.toggleLayout=toggle;
  let clicks = 0, lastClick = 0;
  palette.addEventListener('click',e => {
    if(e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
    const now = performance.now();
    clicks = now-lastClick < 900 ? clicks+1 : 1;
    lastClick = now;
    if(clicks===5){e.preventDefault();clicks=0;toggle();}
  });
  panel.querySelector('header button').onclick = toggle;
  document.addEventListener('keydown',e=>{
    if(e.key==='Escape' && !panel.hidden && !document.querySelector('dialog[open],.previewing')) toggle();
  });
  compact.addEventListener('change',load);
  window.addEventListener('resize',refresh);
  // Switching to a still background hides the play button in the navigation.
  const recheckTools = new ResizeObserver(() => apply('tools'));
  recheckTools.observe(parts.tools[1]);
  load();
})();
