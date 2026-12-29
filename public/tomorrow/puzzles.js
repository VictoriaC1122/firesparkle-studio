import {t} from './language.js?v=dbed67ff98ef01b9'
// Chapter I's CRT plays three stills. The lens event belongs to opening the
// recording, so turning a page never starts, cancels or rewinds its clock.
export function puzzle(id, root, api) {
  if (id === 'diary') return diary(root, api)
  if (id !== 'cctv') throw new Error('Unknown puzzle: ' + id)
  const panel = document.createElement('section')
  panel.className = 'mrp mrp-cctv'
  panel.setAttribute('aria-label', t('玄關監視器'))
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
  close.textContent = t('關閉')
  const notes = ['信封放在鞋櫃上。', '她把信拿起來了。', '六分鐘後……誰開的門？']
  const times = ['19:12:02', '19:12:05', '19:18']
  function image(name, alt) {
    const picture = new Image()
    picture.alt = alt
    picture.draggable = false
    picture.src = api.url('props/' + name + '.jpg')
    return picture
  }
  const stills = notes.map((text, i) => image('cam' + i, times[i] + '　' + t(text)))
  let current = 0
  function show() {
    frame.replaceChildren(stills[current])
    note.textContent = t(notes[current])
    next.textContent = t(current === 2 ? '倒回開頭' : '下一格')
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

function add(parent, tag, cls, text) {
  const node = document.createElement(tag)
  if (cls) node.className = 'mrp-' + cls
  if (text != null) node.textContent = t(text)
  parent.append(node)
  return node
}

function button(parent, cls, text, action) {
  const b = add(parent, 'button', cls, text)
  b.type = 'button'
  if (action) b.addEventListener('click', action)
  return b
}

function pressed(node, active) {
  node.setAttribute('aria-pressed', String(active))
}

// Three real paper edges. The two matching polygons share the same silhouette.
function diary(root, api) {
  const panel = document.createElement('section')
  panel.className = 'mrp mrp-diary'
  panel.setAttribute('aria-label', t('日記碎片'))
  root.replaceChildren(panel)
  const page = add(panel, 'div', 'page')
  const guidance = '拖曳紙片，或依序選兩片交換位置。'
  const hint = '寫著日期的放最上面，「我到底做錯什麼呢」在中間。'
  const guide = add(page, 'p', 'guide', guidance)
  guide.setAttribute('aria-live', 'polite')
  const body = add(page, 'div', 'body')
  const status = add(page, 'p', 'status')
  status.setAttribute('role', 'status')
  const clear = () => { status.textContent = '' }

  const text = api.data.diary
  const rack = add(body, 'div', 'pieces')
  const order = [2, 0, 1]
  let selected = -1, drag = null
  const scraps = text.map((line, i) => {
    const scrap = button(rack, 'scrap', null)
    scrap.dataset.cut = i
    if (i === 0) add(scrap, 'i', 'date', '11 月 19 日')
    add(scrap, 'span', 'writing', line)
    const handle = add(scrap, 'span', 'handle')
    handle.setAttribute('aria-hidden', 'true')
    return scrap
  })
  function paint() {
    for (const [position, id] of order.entries()) {
      const scrap = scraps[id]
      pressed(scrap, selected === id)
      scrap.setAttribute('aria-label', t('第') + (position + 1) + t('張　') + (id === 0 ? t('11 月 19 日　') : '') + t(text[id]))
      rack.append(scrap)
    }
  }
  function swap(a, b) {
    const i = order.indexOf(a), j = order.indexOf(b)
    order[i] = b
    order[j] = a
    selected = -1
    clear()
    paint()
    api.sound('paper')
  }
  function pick(id) {
    if (selected >= 0 && selected !== id) swap(selected, id)
    else {
      selected = selected === id ? -1 : id
      scraps.forEach((node, i) => pressed(node, selected === i))
      status.textContent = selected >= 0 ? t('再選一片交換位置。') : ''
      api.sound('click')
    }
    scraps[id].focus()
  }
  for (const [id, scrap] of scraps.entries()) {
    let dragged = false
    scrap.addEventListener('click', event => {
      if (event.detail && dragged) return
      pick(id)
    })
    scrap.addEventListener('keydown', event => {
      if (event.altKey || event.ctrlKey || event.metaKey || drag) return
      const step = event.key === 'ArrowUp' ? -1 : event.key === 'ArrowDown' ? 1 : 0
      if (!step) return
      event.preventDefault()
      const other = order[order.indexOf(id) + step]
      if (other != null) swap(id, other)
      scrap.focus()
    })
    scrap.addEventListener('pointerdown', event => {
      if (!event.isPrimary || event.button !== 0 || drag) return
      dragged = false
      if (event.pointerType === 'touch' && rack.classList.contains('mrp-scroll') && !event.target.closest('.mrp-handle')) return
      drag = {start:event.clientY, pointer:event.pointerId, target:id,
        centers:scraps.map(n => { const r = n.getBoundingClientRect(); return r.top + r.height / 2 })}
      scrap.setPointerCapture(event.pointerId)
    })
    scrap.addEventListener('pointermove', event => {
      if (!drag || drag.pointer !== event.pointerId) return
      const dy = event.clientY - drag.start
      if (!dragged && Math.abs(dy) < 7) return
      dragged = true
      scrap.dataset.moved = 'true'
      scrap.style.setProperty('--mrp-y', dy + 'px')
      const distance = drag.centers.map(center => Math.abs(center - (drag.centers[id] + dy)))
      drag.target = distance.indexOf(Math.min(...distance))
      scraps.forEach((node, i) => node.classList.toggle('mrp-drop', i !== id && i === drag.target))
    })
    function finish(event) {
      if (!drag || drag.pointer !== event.pointerId) return
      const {target} = drag
      drag = null
      scrap.style.removeProperty('--mrp-y')
      scraps.forEach(node => node.classList.remove('mrp-drop'))
      // The compatibility click can arrive much later on a touch display.
      // Reset its guard on the next pointerdown, independently of the visual.
      delete scrap.dataset.moved
      if (dragged && event.type === 'pointerup' && target !== id) swap(id, target)
    }
    for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) scrap.addEventListener(type, finish)
  }
  paint()
  // A short webview or enlarged text can make the paper fill the viewport.
  // Leave its text scrollable there and keep a dedicated drag strip at right.
  const observer = new ResizeObserver(() => {
    rack.classList.toggle('mrp-scroll', panel.scrollHeight > panel.clientHeight)
  })
  observer.observe(panel)
  observer.observe(page)
  const controls = add(page, 'div', 'actions')
  button(controls, 'confirm', '拼回日記', () => {
    if (order.every((id, index) => id === index)) {
      api.done()
      return
    }
    api.sound('click')
    status.textContent = t(order[0] === 0 ? '下方兩片的撕痕還沒合上。' : '頁首的日期在哪一片？')
  })
  const help = button(controls, 'help', '提示', () => {
    const show = help.getAttribute('aria-expanded') !== 'true'
    help.setAttribute('aria-expanded', String(show))
    help.textContent = t(show ? '收起提示' : '提示')
    guide.textContent = t(show ? hint : guidance)
  })
  help.setAttribute('aria-expanded', 'false')
  let timer, started, remaining = 300000
  function hintTimer() {
    if (timer != null) {
      clearTimeout(timer)
      remaining -= performance.now() - started
      timer = null
    }
    if (document.hidden || remaining <= 0) return
    started = performance.now()
    timer = setTimeout(() => {
      timer = null
      remaining = 0
      if (panel.isConnected && help.getAttribute('aria-expanded') === 'false') help.click()
    }, remaining)
  }
  document.addEventListener('visibilitychange', hintTimer)
  hintTimer()
  panel.addEventListener('keydown', event => {
    if (event.metaKey || event.altKey || event.ctrlKey || event.code !== 'KeyE') return
    event.preventDefault()
    event.stopPropagation()
    if (!event.repeat) event.target.click()
  })
  scraps[order[0]].focus({preventScroll:true})
  return () => {
    document.removeEventListener('visibilitychange', hintTimer)
    clearTimeout(timer)
    observer.disconnect()
    panel.remove()
  }
}
