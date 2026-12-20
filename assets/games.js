(() => {
 const arcade=document.createElement('dialog')
 arcade.id='arcade'
 arcade.innerHTML='<header><strong>游戏</strong><button>返回首页</button></header><section><h2>PLAYROOM</h2><div class="game-grid"></div></section><div class="game-stage" hidden></div>'
 document.body.append(arcade)
 const grid=arcade.querySelector('.game-grid'),stage=arcade.querySelector('.game-stage'),menu=arcade.querySelector('section')
 const back=arcade.querySelector('header button')
 function lobby(){
  stage.replaceChildren();stage.hidden=true;menu.hidden=false
  back.textContent='返回首页';arcade.querySelector('strong').textContent='游戏'
 }
 function launch(game){
  const frame=document.createElement('iframe')
  frame.title=game.name;frame.setAttribute('sandbox','allow-scripts allow-pointer-lock');frame.allow='fullscreen'
  frame.src=game.src.split('/').map(encodeURIComponent).join('/')
  menu.hidden=true;stage.hidden=false;stage.replaceChildren(frame)
  back.textContent='返回游戏';arcade.querySelector('strong').textContent=game.name
  frame.onload=()=>frame.focus()
 }
 for(let i=0;i<portfolioGames.length;i++){
  const game=portfolioGames[i],card=document.createElement('button')
  card.className='game-card'
  card.innerHTML='<small></small><div class="game-art"></div><strong></strong>'
  card.querySelector('small').textContent=String(i+1).padStart(2,'0')
  card.querySelector('strong').textContent=game?.name||'敬请期待'
  if(game){
   card.onclick=()=>launch(game)
   if(game.cover)card.style.backgroundImage='url('+game.cover+')'
   else for(let n=0;n<12;n++)card.querySelector('div').append(document.createElement('i'))
  }else card.disabled=true
  grid.append(card)
 }
 function route(){
  if(location.hash==='#games'){
   if(!arcade.open)arcade.showModal()
   syncFilm();window.studioRefresh?.()
  }else if(arcade.open)arcade.close()
 }
 back.onclick=()=>stage.hidden?arcade.close():lobby()
 arcade.onclose=()=>{
  lobby()
  if(location.hash==='#games')history.replaceState(null,'','#home')
  syncFilm();window.studioRefresh?.()
 }
 addEventListener('hashchange',route)
 route()
})()
