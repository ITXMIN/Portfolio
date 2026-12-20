(() => {
  const key='mika.opening.v1';
  const defaults={mode:'ascii',duration:1.3,shape:'horizon',palette:'ice',cellSize:18,density:80,speed:1,characters:' =+xX0S8#@'};
  const palettes={
    ice:['#1e3fd8','#f6f8ff','#a5d8ff','#38bdf8'],
    lime:['#0a354d','#1cb99d','#c0ff35','#faffdf'],
    dusk:['#361898','#ff727a','#ffc58a','#fff1d8'],
    silver:['#182133','#71839a','#d5dfec','#ffffff']
  };
  const panel=document.querySelector('#layout-panel');
  const drawer=document.createElement('details');
  drawer.id='opening-settings';
  drawer.innerHTML=`
    <summary>开屏动画 <span></span></summary>
    <div class="opening-options">
      <label>动画<select name="mode"><option value="ascii">字符渐变</option><option value="tunnel">光隧道</option><option value="off">关闭</option></select></label>
      <label data-effect>时长<input type="range" name="duration" min="0.7" max="3" step=".1"><output></output></label>
      <div class="ascii-options">
        <label>形状<select name="shape"><option value="horizon">地平线</option><option value="pinch">束光</option><option value="rise">升起</option><option value="eclipse">日蚀</option></select></label>
        <label>配色<select name="palette"><option value="ice">冰蓝</option><option value="lime">青柠</option><option value="dusk">落霞</option><option value="silver">银灰</option></select></label>
        <label>字号<input type="range" name="cellSize" min="8" max="42"><output></output></label>
        <label>密度<input type="range" name="density" min="10" max="100"><output></output></label>
        <label>流速<input type="range" name="speed" min="0" max="3" step=".1"><output></output></label>
        <label>字符<input type="text" name="characters" maxlength="40" spellcheck="false" autocomplete="off"></label>
      </div>
      <div class="panel-actions"><button id="opening-reset">重置动画</button><button id="opening-preview">重播预览</button></div>
    </div>`;
  panel.querySelector('p').before(drawer);
  const inputs=drawer.querySelectorAll('[name]');
  const preview=drawer.querySelector('#opening-preview');
  const units={duration:' 秒',cellSize:' px',density:'%',speed:'×'};
  function sync(save){
    const config={};
    for(const el of inputs){
      config[el.name]=el.type==='range'?el.valueAsNumber:el.value;
      if(el.type==='range') el.nextElementSibling.value=el.value+units[el.name];
    }
    if(!config.characters.trim()) config.characters=defaults.characters;
    drawer.querySelector('summary span').textContent=drawer.querySelector('[name=mode]').selectedOptions[0].textContent;
    drawer.dataset.mode=config.mode;
    preview.disabled=config.mode==='off';
    window.openingSettings={...config,colors:palettes[config.palette]};
    if(save) {
      try { localStorage.setItem(key,JSON.stringify(config)); }
      catch {panel.querySelector('p').textContent='动画设置仅本次有效';}
    }
  }
  function populate(values){
    for(const el of inputs){
      el.value=values[el.name]??defaults[el.name];
      if(el.tagName==='SELECT' && !el.value) el.value=defaults[el.name];
    }
  }
  let saved;
  try {saved=JSON.parse(localStorage.getItem(key));} catch {}
  populate(saved||window.siteDefaults.opening||defaults);
  sync(false);
  function fit(){
    if(drawer.open){
      panel.style.top=Math.max(8,Math.min(panel.offsetTop,innerHeight-panel.offsetHeight-12))+'px';
      panel.scrollTop=panel.scrollHeight;
    }
  }
  drawer.oninput=e=>{sync(true);if(e.target.name==='mode') fit()};
  drawer.ontoggle=fit;
  drawer.querySelector('#opening-reset').onclick=()=>{populate(window.siteDefaults.opening||defaults);sync(true);fit()};
  preview.onclick=()=>window.dispatchEvent(new Event('preview-opening'));
})();
