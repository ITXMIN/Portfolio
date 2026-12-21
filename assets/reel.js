function tiltCard(card, e, angle=11) {
  const r = card.getBoundingClientRect()
  const normalized = n => Math.max(-1,Math.min(1,n*2-1))
  const x = normalized((e.clientX-r.left)/r.width)
  const y = normalized((e.clientY-r.top)/r.height)
  const style = card.style
  style.setProperty('--tilt', -y + ',' + x + ',0,' + Math.min(14,Math.hypot(x,y)*angle) + 'deg')
  style.setProperty('--spot-x', (1 + x) * 50 + '%')
  style.setProperty('--spot-y', (1 + y) * 50 + '%')
  style.setProperty('--pan-x', -x * 1.9 + '%')
  style.setProperty('--pan-y', -y * 1.9 + '%')
}

// One circular track. Keep the original project buttons and their click handlers.
function mountReel(row, cards) {
  row.disposeReel?.()
  const events = new AbortController()
  const on = (node, type, fn, options) =>
    node.addEventListener(type, fn, { ...options, signal:events.signal })
  const reduced = matchMedia('(prefers-reduced-motion: reduce)')
  const narrow = matchMedia('(max-width:700px), (max-aspect-ratio:4/5)')
  const home = row.closest('#home')
  const mode = home.querySelector('#card-mode')
  let upright = true
  try { upright = previewStore.getItem('mika.reel.mode') !== 'wide' } catch {}
  function updateMode() {
    row.classList.toggle('upright', upright)
    mode.setAttribute('aria-pressed', String(upright))
    mode.title = upright ? '切换为横版卡片' : '切换为竖版卡片'
  }
  updateMode()
  on(mode, 'click', () => {
    stopDeal()
    upright = !upright
    updateMode()
    resize()
    schedule()
    if (!reduced.matches) row.animate([{opacity:.45,transform:'translateY(8px)'},{opacity:1,transform:'none'}],{duration:320,easing:'ease-out'})
    try { previewStore.setItem('mika.reel.mode', upright ? 'upright' : 'wide') } catch {}
  })
  const count = cards.length
  const clamp = (n, bound) => Math.max(-bound, Math.min(n, bound))
  const wrap = n => n - count * Math.floor(n / count + .5)
  let position = Math.floor(count / 2), target = position
  let step, slots, frame, timer, drag, paused = false, visible = false, suppressClick = false
  const editing = () => document.querySelector('#layout-panel:not([hidden])')

  function draw() {
    cards.forEach((card, index) => {
      const d = wrap(index - position)
      const edge = Math.abs(d) / 4
      const x = step * d * (1.095 - .10 * edge)
      const y = step * (.065 * edge * edge - .025)
      const scale = 1.1 - .27 * edge
      card.style.transform = 'translate3d(' + x + 'px,' + y + 'px,0) perspective(1000px) rotateY(' + (-d * 5) + 'deg) scale(' + scale + ')'
      // Fade through the seam so the outermost card never jumps across the row.
      const opacity = Math.max(0, Math.min(1, (slots / 2 - Math.abs(d)) * 2))
      card.style.opacity = opacity
      card.style.pointerEvents = opacity ? '' : 'none'
    })
  }
  function resize() {
    const size = parseFloat(getComputedStyle(row).getPropertyValue('--size')) || 1
    const width = row.clientWidth
    slots = narrow.matches || innerWidth >= 1200 ? count : innerWidth >= 900 ? 7 : 5
    step = narrow.matches ? Math.min(width * .45, innerHeight * .24) * size
      : width / (slots === 7 ? 7 : slots === 5 ? 5.2 : 8.7)
    if (upright) step=Math.min(step, Math.max(640,innerHeight)*.23*size)
    // Match the fade to the visible track even when card height limits its width.
    const track = Math.min(width,step*(slots===7?7:slots===5?5.2:8.7))
    row.style.setProperty('--track-width',track+'px')
    row.style.setProperty('--card-width', step * .93 + 'px')
    draw()
  }
  function stopDeal() {
    for (const card of cards) {
      for (const anim of card.getAnimations()) {
        if (anim.id === 'deal') anim.cancel()
      }
    }
  }
  let autoFrame, lastTime, snapping=false, hovering=false
  let speed=Number(row.dataset.speed??22)
  const readyAt=performance.now()+(reduced.matches?0:1650)
  function stopAuto() {
    clearTimeout(timer)
    cancelAnimationFrame(autoFrame)
    lastTime=0
  }
  function glide(now) {
    if(lastTime && step){
      const elapsed=Math.min(64,now-lastTime)
      position=(position+speed*elapsed/(1000*step))%count
      target=Math.round(position)
      draw()
    }
    lastTime=now
    autoFrame=requestAnimationFrame(glide)
  }
  function schedule() {
    stopAuto()
    if (!visible || paused || !speed || reduced.matches || document.hidden || drag || snapping || hovering || count < 2) return
    timer=setTimeout(()=>{
      if(row.querySelector(':focus-visible,.part-picked') || row.matches('.part-picked') ||
         document.querySelector('dialog[open],.entering')){
        timer=setTimeout(schedule,250)
        return
      }
      autoFrame=requestAnimationFrame(glide)
    },Math.max(0,readyAt-performance.now()))
  }
  row.setReelSpeed=value=>{
    if(speed===value)return
    speed=value
    schedule()
  }
  function snap(to) {
    stopAuto()
    snapping=true
    stopDeal()
    cancelAnimationFrame(frame)
    target = Math.round(to)
    const from = position, start = performance.now()
    const duration = Math.min(940, 440 + Math.abs(target - from) * 260)
    function tick(now) {
      const t = reduced.matches ? 1 : Math.min(1, Math.max(0, (now - start) / duration))
      position = target + (from - target) * Math.pow(1 - t, 3)
      draw()
      if (t < 1) frame = requestAnimationFrame(tick)
      else {snapping=false;schedule()}
    }
    tick(start)
  }
  row.revealCard = card => {
    const index = cards.indexOf(card)
    if (index < 0 || (slots === count && !narrow.matches)) return
    home.scrollLeft = 0
    snap(target + wrap(index - target))
  }

  on(row, 'pointerdown', e => {
    suppressClick = false
    if (!e.isPrimary || e.button !== 0 || editing() || !step) return
    drag = { id:e.pointerId, x:e.clientX, y:e.clientY, last:e.clientX, time:e.timeStamp, velocity:0 }
    stopAuto()
  })
  on(window, 'pointermove', e => {
    if (!drag || drag.id !== e.pointerId) return
    const dx = e.clientX - drag.x
    if (!drag.active) {
      if (Math.abs(dx) < 6 || Math.abs(dx) < Math.abs(e.clientY - drag.y)) return
      drag.active = suppressClick = true
      drag.start = position
      stopDeal()
      cancelAnimationFrame(frame)
      row.setPointerCapture(e.pointerId)
      row.classList.add('dragging')
    }
    const elapsed = Math.max(8, e.timeStamp - drag.time)
    drag.velocity = drag.velocity * .55 + (drag.last - e.clientX) / step / elapsed * .45
    drag.last = e.clientX
    drag.time = e.timeStamp
    position = drag.start - dx / step
    draw()
  })
  function release(e) {
    if (!drag || drag.id !== e.pointerId) return
    const { active, time, velocity } = drag
    drag = null
    row.classList.remove('dragging')
    if (active) {
      const speed = e.type === 'pointerup' && e.timeStamp - time < 100 && !reduced.matches ? velocity : 0
      snap(position + clamp(speed * 180, 3))
    } else schedule()
  }
  on(window, 'pointerup', release)
  on(window, 'pointercancel', release)
  on(row, 'click', e => {
    if (suppressClick && e.detail) {
      e.stopImmediatePropagation()
      e.preventDefault()
      suppressClick = false
    }
  }, {capture:true})

  // Reserve ordinary vertical scrolling for the page, except directly over a
  // thumbnail at the top of the hero. One wheel gesture advances one project.
  let wheelTime = -Infinity, lastStep = -Infinity, delta = 0
  on(row, 'wheel', e => {
    const horizontal = Math.abs(e.deltaX) > Math.abs(e.deltaY)
    if (e.ctrlKey || drag || editing() || (!horizontal && !e.shiftKey && scrollY > 1)) return
    e.preventDefault()
    const dt = e.timeStamp - wheelTime
    wheelTime = e.timeStamp
    const amount = (horizontal ? e.deltaX : e.deltaY) * (e.deltaMode ? 32 : 1)
    if (dt > 150 || Math.sign(amount) !== Math.sign(delta)) delta = 0
    if (dt < 150 && (e.timeStamp - lastStep < 220 || Math.abs(amount) < 4)) return
    delta += amount
    if (Math.abs(delta) >= 24) {
      snap(target + Math.sign(delta))
      lastStep = e.timeStamp
      delta = 0
    }
  }, {passive:false})
  on(row, 'keydown', e => {
    if (e.key === ' ') {
      e.preventDefault()
      if (!e.repeat) paused = !paused
      schedule()
    } else if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
      e.preventDefault()
      const i = cards.indexOf(e.target) + (e.key === 'ArrowLeft' ? -1 : 1)
      cards[(i + count) % count].focus({preventScroll:true})
    }
  })
  on(row, 'focusin', e => {
    if (!e.target.matches(':focus-visible') || editing()) return
    home.scrollLeft = 0
    snap(target + wrap(cards.indexOf(e.target) - target))
  })
  on(row, 'pointermove', e => {
    const card = e.target.closest('.mini')
    if (!card || drag || reduced.matches || e.pointerType === 'touch' || editing()) return
    tiltCard(card,e)
  })
  on(row, 'pointerenter', e=>{
    if(e.pointerType==='touch')return
    hovering=true
    stopAuto()
  })
  on(row, 'pointerleave', ()=>{hovering=false;schedule()})
  on(row, 'focusout', schedule)
  on(document, 'visibilitychange', schedule)
  on(reduced, 'change', schedule)
  on(window, 'resize', resize)
  const blockers=new MutationObserver(schedule)
  blockers.observe(document.body,{subtree:true,attributes:true,attributeFilter:['open','hidden']})
  for(const el of [row,...cards])blockers.observe(el,{attributes:true,attributeFilter:['class']})
  const sizing = new ResizeObserver(resize)
  sizing.observe(row)
  const observer = new IntersectionObserver(entries => {
    visible = entries[0].isIntersecting
    schedule()
  })
  observer.observe(row)
  resize()
  row.disposeReel = () => {
    events.abort()
    sizing.disconnect()
    blockers.disconnect()
    observer.disconnect()
    cancelAnimationFrame(frame)
    stopAuto()
    row.classList.remove('dragging')
  }
}
