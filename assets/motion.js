(() => {
  const reduce = matchMedia('(prefers-reduced-motion:reduce)');
  const home = document.querySelector('#home');
  const layers = home.querySelectorAll('#bg,.film');
  const intro = home.querySelector('.intro');
  const cards = home.querySelector('#cards');
  // Start on a fresh frame after the saved layout and glass shaders are initialized.
  requestAnimationFrame(()=>requestAnimationFrame(()=>{
    intro.style.setProperty('--title-state','running');
  }));
  const fade = home.querySelector('.scroll-fade');
  const grid = document.querySelector('#grid');
  const smooth = (x,start,end) => {
    const t = Math.max(0,Math.min(1,(x-start)/(end-start)));
    return t*t*(3-2*t);
  };
  // Only update while the first screen is moving. No scroll interception.
  let frame = 0, previous = -1;
  function paint(){
    frame = 0;
    const p = reduce.matches ? 0 : Math.max(0,Math.min(1,scrollY/home.offsetHeight));
    if(p===previous) return;
    previous = p;
    const focus = smooth(p,0,.68);
    const blur = innerWidth<700 ? 8 : 14;
    for(const layer of layers){
      layer.style.transform = p ? `translateY(${p*22}%) scale(${1+focus*.065})` : '';
      layer.style.filter = p ? `blur(${(focus*blur).toFixed(2)}px)` : '';
    }
    const dissolve = smooth(p,.04,.6);
    intro.style.opacity = p ? 1-dissolve : '';
    intro.style.filter = dissolve ? `blur(${(dissolve*7).toFixed(2)}px)` : '';
    // Blur the whole row once, leaving the controls and individual card transforms alone.
    cards.style.filter = p ? `blur(${(focus*(innerWidth<700?7:10)).toFixed(2)}px)` : '';
    cards.style.opacity = p ? 1-smooth(p,.25,.94) : '';
    fade.style.setProperty('--fade',smooth(p,0,.36));
    fade.style.backgroundColor = `rgba(9,9,17,${smooth(p,.42,.96)})`;
    cards.parentElement.style.setProperty('--edge-fade',smooth(p,.04,.48));
  }
  function schedule(){
    if(!frame) frame = requestAnimationFrame(paint);
  }
  addEventListener('scroll',schedule,{passive:true});
  addEventListener('resize',schedule);
  addEventListener('pageshow',schedule);
  paint();

  const visible = new IntersectionObserver(entries=>{
    let order = 0;
    for(const entry of entries){
      if(!entry.isIntersecting) continue;
      const el = entry.target;
      visible.unobserve(el);
      if(reduce.matches || !el.isConnected) continue;
      const tile = el.classList.contains('tile');
      el.animate([
        {opacity:0,transform:'translateY(24px)',filter:tile?'none':'blur(6px)'},
        {opacity:1,transform:'none',filter:'none'}
      ],{duration:tile?520:640,delay:Math.min(order++,4)*55,
          easing:'cubic-bezier(.18,.75,.22,1)',fill:'backwards'});
    }
  },{rootMargin:'0px 0px -12px'});
  document.querySelectorAll('#works .line,#grid .tile,#about > *,footer').forEach(el=>visible.observe(el));
  // Each category replaces the cards. Only animate those that enter the viewport.
  new MutationObserver(changes=>{
    for(const change of changes){
      change.removedNodes.forEach(el=>visible.unobserve(el));
      change.addedNodes.forEach(el=>visible.observe(el));
    }
  }).observe(grid,{childList:true});
  reduce.addEventListener('change',()=>{
    paint();
    if(reduce.matches){
      for(const el of [home,document.querySelector('main'),document.querySelector('footer')]){
        el.getAnimations({subtree:true}).forEach(a=>a.cancel());
      }
    }
  });
})();
