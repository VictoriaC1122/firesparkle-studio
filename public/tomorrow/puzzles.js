// Chapter I's CRT plays three stills. The lens event belongs to opening the
// recording, so turning a page never starts, cancels or rewinds its clock.
export function puzzle(id, root, api) {
  if (id !== 'cctv') throw new Error('Unknown monitor: ' + id)
  const panel = document.createElement('section')
  panel.className = 'mrp mrp-cctv'
  panel.setAttribute('aria-label', '玄關監視器')
  panel.innerHTML = `
    <div class="mrp-stage">
      <div class="mrp-frame"></div>
      <div class="mrp-glass" aria-hidden="true" hidden></div>
      <p class="mrp-note" role="status"></p>
      <div class="mrp-controls">
        <button type="button" class="mrp-next">下一格</button>
        <button type="button" class="mrp-close">關閉</button>
      </div>
    </div>`
  root.replaceChildren(panel)

  const frame = panel.querySelector('.mrp-frame')
  const glass = panel.querySelector('.mrp-glass')
  const note = panel.querySelector('.mrp-note')
  const next = panel.querySelector('.mrp-next')
  const close = panel.querySelector('.mrp-close')
  const notes = ['信封放在鞋櫃上。', '她把信拿起來了。', '六分鐘後……誰開的門？']
  const times = ['19:12:02', '19:12:05', '19:18']
  function image(name, alt) {
    const picture = new Image()
    picture.alt = alt
    picture.draggable = false
    picture.src = api.url('props/' + name + '.jpg')
    return picture
  }
  const stills = notes.map((text, i) => image('cam' + i, times[i] + '　' + text))
  let current = 0
  function show() {
    frame.replaceChildren(stills[current])
    note.textContent = notes[current]
    next.textContent = current === 2 ? '倒回開頭' : '下一格'
  }
  function advance() {
    current = (current + 1) % stills.length
    show()
    api.sound('click')
  }
  show()

  // Catch Escape before the game's pause handler, even while the pointer
  // lock is being released. Returning to the walk must not reopen the tape.
  function key(event) {
    if (event.metaKey || event.altKey || event.ctrlKey) return
    const code = event.code
    const direction = ['KeyW','KeyA','KeyS','KeyD','ArrowUp','ArrowLeft','ArrowDown','ArrowRight','Tab'].includes(code)
    if (!direction && code !== 'Escape' && code !== 'KeyE') return
    event.preventDefault()
    event.stopImmediatePropagation()
    if (event.repeat) return
    if (code === 'Escape') api.done()
    else if (direction) (document.activeElement === next ? close : next).focus({preventScroll:true})
    else if (document.activeElement === close) api.done()
    else advance()
  }
  next.addEventListener('click', advance)
  close.addEventListener('click', api.done)
  for (const button of [next, close]) {
    button.addEventListener('pointermove', e => {
      if (e.pointerType === 'mouse' && (e.movementX || e.movementY)) button.focus({preventScroll:true})
    })
  }
  window.addEventListener('keydown', key, true)
  next.focus({preventScroll:true})

  let request = 0
  const voices = []
  if (!api.seenLens()) {
    // cctv.gd and surveillance.gdshader. Only the right-hand obstruction
    // moves over the current frame. The camera date and time stay in place.
    const near = image('cam-near', '')
    glass.append(near)
    let age = 0, last = performance.now()
    function smooth(from, to) {
      const t = Math.min(1, Math.max(0, (age - from) / (to - from)))
      return t * t * (3 - 2 * t)
    }
    function tick(now) {
      if (!panel.isConnected) return
      const dt = Math.min(.1, Math.max(0, (now - last) / 1000))
      last = now
      if (near.complete && !near.naturalWidth || stills[current].complete && !stills[current].naturalWidth) return
      if (!document.hidden && stills[current].naturalWidth && near.naturalWidth) {
        const before = age
        age += dt
        if (before < .23 && age >= .23) voices.push(api.sound('paper'))
        if (before < 1.62 && age >= 1.62) voices.push(api.sound('breath2'))
        if (before < 1.93 && age >= 1.93) api.sawLens()
        if (before < 2.37 && age >= 2.37) voices.push(api.sound('horror_screen_fault'))
        const reach = (.27 * smooth(1.14, 1.72) + .73 * smooth(1.72, 1.92)) * (1 - smooth(2.42, 2.6))
        glass.hidden = reach <= 0
        near.style.transform = 'translateX(' + (52.1 * (1 - reach)) + '%)'
      }
      if (age < 2.6) request = requestAnimationFrame(tick)
    }
    request = requestAnimationFrame(tick)
  }
  return () => {
    window.removeEventListener('keydown', key, true)
    cancelAnimationFrame(request)
    for (const voice of voices) voice?.stop?.()
    panel.remove()
  }
}
