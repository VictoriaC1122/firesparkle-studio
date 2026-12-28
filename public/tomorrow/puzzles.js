// First chapter inserts. All interaction stays local to the host, so closing an
// insert never leaves global key or drag listeners behind.
const chapters = {
  diary: ['矮櫃後方', '拖動紙片，或依序點兩片交換位置。', '寫日期的那張放最上面。「她的手」在中間，冰袋在最後。', '拼回日記', diary],
  cctv: ['玄關監視器', '左右滑動畫面或點選時間，找出信封被拿起的那一格。', '看文件盒旁的手。紙還在桌上就太早，門打開就太晚。', '擷取影格', cctv],
  identity: ['父母房・衣箱', '對照存根和合照，點選相符的細節。', '先看「代收」欄，再數灰袖上的釦子。銀戒上緣少了一角。', '核對證物', identity],
  dates: ['餐桌', '選一件事，再點月曆上的日子。', '掛號看「收」，布巾看爸爸的便條。火警報導裡的「昨夜」是前一天。', '核對日期', dates]
}

function add(parent, tag, cls, text) {
  const node = document.createElement(tag)
  if (cls) node.className = 'mrp-' + cls
  if (text != null) node.textContent = text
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

// Keep Tab and Enter available. Horizontal arrows follow the visible options.
function arrows(nodes, choose) {
  nodes.forEach((node, index) => node.addEventListener('keydown', event => {
    if (event.altKey || event.ctrlKey || event.metaKey) return
    const step = event.key === 'ArrowLeft' ? -1 : event.key === 'ArrowRight' ? 1 : 0
    if (!step) return
    event.preventDefault()
    const next = nodes[index + step]
    if (!next) return
    next.focus()
    if (choose) next.click()
  }))
}

export function puzzle(id, root, api) {
  const [place, guidance, hint, submit, build] = chapters[id]
  const panel = document.createElement('section')
  panel.className = 'mrp mrp-' + id
  panel.setAttribute('aria-label', place)
  root.replaceChildren(panel)
  const page = add(panel, 'div', 'page')
  const heading = add(page, 'div', 'head')
  add(heading, 'span', 'place', place)
  const keys = {
    diary: '用 ↑ ↓ 移動紙片，或按 Enter 選兩片交換。',
    cctv: '用 ← → 切換影格，找出信封被拿起的那一格。',
    identity: '對照存根和合照，用 ← → 選取，Tab 換列。',
    dates: '用 ← → 選日期，按 Enter 填入。'
  }
  let keyboard = false
  const help = button(heading, 'help', '提示', () => {
    api.sound('tap')
    const show = help.getAttribute('aria-expanded') !== 'true'
    help.setAttribute('aria-expanded', String(show))
    help.textContent = show ? '收起提示' : '提示'
    instruction.textContent = show ? hint : keyboard ? keys[id] : guidance
  })
  help.setAttribute('aria-expanded', 'false')
  const instruction = add(page, 'p', 'guide', guidance)
  instruction.setAttribute('aria-live', 'polite')
  function mode(useKeys) {
    if (keyboard === useKeys) return
    keyboard = useKeys
    if (help.getAttribute('aria-expanded') !== 'true') instruction.textContent = keyboard ? keys[id] : guidance
  }
  panel.addEventListener('keydown', () => mode(true))
  panel.addEventListener('click', event => { if (event.detail) mode(false) })
  const body = add(page, 'div', 'body')
  const status = add(page, 'p', 'status')
  status.setAttribute('role', 'status')
  const clear = () => { status.textContent = '' }
  const check = build(body, api, clear)
  let passed = false
  const confirm = button(page, 'confirm', submit, () => {
    if (passed) return
    const message = check()
    if (message) {
      api.sound('error')
      status.textContent = message
      status.scrollIntoView({block:'nearest', behavior:'instant'})
      if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
        confirm.animate?.([{transform:'translateX(-3px)'}, {transform:'translateX(3px)'}, {transform:'none'}], 155)
      }
      return
    }
    passed = true
    api.sound('solved')
    if (check.capture) {
      confirm.disabled = true
      help.disabled = true
      check.capture(() => api.done())
    } else api.done()
  })
  // Moving focus inside the insert also prevents Space from repeating the
  // previous room interaction when the underlying controls are still mounted.
  const first = body.querySelector('button, input')
  first.focus({preventScroll:true})
  mode(first.matches(':focus-visible'))
  return () => {
    check.dispose?.()
    panel.remove()
  }
}

// Three real paper edges. The two matching polygons share the same silhouette.
function diary(body, api, clear) {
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
      scrap.setAttribute('aria-label', '第' + (position + 1) + '張　' + (id === 0 ? '11 月 19 日　' : '') + text[id])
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
      clear()
      api.sound('tap')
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
  const panel = body.closest('.mrp')
  const observer = new ResizeObserver(() => {
    rack.classList.toggle('mrp-scroll', panel.scrollHeight > panel.clientHeight)
  })
  observer.observe(panel)
  observer.observe(body.parentElement)
  const check = () => order.every((id, index) => id === index) ? '' :
    order[0] === 0 ? '下方兩片的撕痕還沒合上。' : '頁首的日期在哪一片？'
  check.dispose = () => observer.disconnect()
  return check
}

function cctv(body, api, clear) {
  const times = ['19:12:02', '19:12:05', '19:18']
  const alts = ['玄關的文件盒裡有一封信。','一道黑影把信封拿了起來。','玄關門打開，明日回家。']
  const unit = add(body, 'div', 'unit')
  const header = add(unit, 'div', 'monitorHead')
  add(header, 'span', '', 'CAM 01')
  add(header, 'span', '', '2006 / 11 / 19')
  const glass = add(unit, 'div', 'glass')
  const shots = times.map((_, i) => {
    const pic = add(glass, 'img', 'frame')
    pic.draggable = false
    pic.src = api.url('props/cam' + i + '.jpg')
    pic.alt = alts[i]
    return pic
  })
  const deck = add(unit, 'div', 'deck')
  const range = add(deck, 'input', 'seek')
  Object.assign(range, {type:'range', min:'0', max:'2', step:'1', value:'0'})
  range.setAttribute('aria-label', '切換快取影格')
  const controls = add(unit, 'div', 'frames')
  const keys = times.map((time, i) => button(controls, 'time', time, () => select(i)))
  arrows(keys, true)
  const near = add(glass, 'img', 'frame')
  near.hidden = true
  near.alt = ''
  near.src = api.url('props/cam-near.jpg')
  // The same shot can break through the live feed OR the captured still.
  // Track how long it was actually visible; do not count background tabs,
  // an unloaded image or a quick swipe across the right time as a sighting.
  let current = -1, swiping = null, finish = null, frame = 0
  let approached = !!api.seenLens?.(), elapsed = 0, exposed = 0, last = 0, captured = 0
  function tick(now) {
    if (!body.isConnected || current !== 1) return
    const dt = Math.max(0, Math.min(90, now - last))
    last = now
    const bounds = glass.getBoundingClientRect()
    const visible = document.elementFromPoint(bounds.left + bounds.width / 2, bounds.top + bounds.height / 2) === glass
    if (finish && !document.hidden) {
      captured += dt
      // Avoid trapping the player if the picture failed to load or the
      // screen moved out of sight (e.g. orientation change during capture).
      if (near.complete && !near.naturalWidth || captured > 1800 && (near.hidden || !visible)) {
        finish()
        return
      }
    }
    if (!document.hidden && visible) {
      if (near.hidden && shots[1].complete && shots[1].naturalWidth) {
        elapsed += dt
        const delay = finish ? 175 : 970
        if (elapsed >= delay && near.complete && near.naturalWidth) {
          near.hidden = false
          api.sound('static')
        }
      } else if (!near.hidden) {
        exposed += dt
        if (exposed >= 180 && !approached) {
          approached = true
          api.sawLens?.()
        }
        if (exposed >= 440) {
          near.hidden = true
          finish?.()
          return
        }
      }
    }
    frame = requestAnimationFrame(tick)
  }
  function select(i) {
    if (finish || i === current) return
    if (current !== -1) api.sound('static')
    current = i
    cancelAnimationFrame(frame)
    near.hidden = true
    if (current === 1 && !approached) {
      elapsed = exposed = 0
      last = performance.now()
      frame = requestAnimationFrame(tick)
    }
    shots.forEach((pic, j) => { pic.hidden = i !== j })
    keys.forEach((b, j) => pressed(b, i === j))
    range.value = String(i)
    range.setAttribute('aria-valuetext', times[i])
    clear()
  }
  range.addEventListener('input', () => select(Number(range.value)))
  glass.addEventListener('pointerdown', event => {
    if (event.button !== 0 || !event.isPrimary) return
    swiping = {x:event.clientX, pointer:event.pointerId}
    glass.setPointerCapture(event.pointerId)
  })
  glass.addEventListener('pointerup', event => {
    if (swiping?.pointer !== event.pointerId) return
    const dx = event.clientX - swiping.x
    swiping = null
    if (Math.abs(dx) > 20) select(Math.max(0, Math.min(current - Math.sign(dx), 2)))
  })
  glass.addEventListener('pointercancel', () => { swiping = null })
  glass.addEventListener('lostpointercapture', () => { swiping = null })
  select(0)
  const check = () => ['信還在文件盒裡。', '', '門已經開了。往前找一格。'][current]
  check.capture = done => {
    if (approached && near.hidden) {
      done()
      return
    }
    finish = done
    swiping = null
    range.disabled = true
    keys.forEach(key => { key.disabled = true })
    unit.classList.add('mrp-captured')
    header.firstChild.textContent = 'CAM 01　STILL'
    // The player may have scrolled to reach the shutter on a short display.
    glass.scrollIntoView({block:'nearest', behavior:'instant'})
  }
  check.dispose = () => cancelAnimationFrame(frame)
  return check
}

// The contact print enlarges the two details that disappear on a small screen.
// The silver band has a break at eleven o'clock. No explanatory caption.
const print = `<svg viewBox="0 0 336 103" preserveAspectRatio="xMidYMid meet" role="img" aria-label="合照局部。灰袖口有三顆釦子，銀戒上緣有缺角。">
  <defs>
    <pattern id="mrp-weave" width="6" height="5" patternUnits="userSpaceOnUse">
      <path d="M0 0L3 3L6 0M0 2.8L3 5.8L6 2.8" stroke="#e7e6c9" opacity=".25" fill="none" stroke-width="1"/>
    </pattern>
    <radialGradient id="mrp-vignette"><stop stop-color="#564239"/><stop offset="1" stop-color="#181616"/></radialGradient>
    <linearGradient id="mrp-steel" x1="0" x2="1" y1="0" y2=".3">
      <stop stop-color="#786e64"/><stop offset=".22" stop-color="#fffbdd"/><stop offset=".46" stop-color="#ada191"/><stop offset=".62" stop-color="#e5e1d7"/><stop offset="1" stop-color="#554a42"/>
    </linearGradient>
    <g id="mrp-stud">
      <circle cy="2" r="13" fill="#141210"/><circle r="12" fill="#423834" stroke="#aca38a" stroke-width="1.6"/>
      <circle r="8" fill="#211d1b" stroke="#564e48" stroke-width="2"/>
      <path d="M-3 -3L3 3M-3 3L3 -3" stroke="#c2b899" stroke-width="1.8"/>
      <path d="M-10 0A10 10 0 0 1 4 -9" stroke="#f9e7c5" stroke-width=".9" fill="none"/>
    </g>
  </defs>
  <rect width="336" height="103" fill="url(#mrp-vignette)"/>
  <path d="M0 12L148 0L164 83L0 99Z" fill="#656059" stroke="#8c7c6b"/>
  <path d="M0 12L148 0L164 83L0 99Z" fill="url(#mrp-weave)"/>
  <path d="M0 91L155 76M140 2L154 78" stroke="#161314" stroke-width="2.5" fill="none"/>
  <path d="M0 87L148 72M136 2L149 75" stroke="#d1c5af" stroke-dasharray="4 3" fill="none"/>
  <use href="#mrp-stud" x="46" y="54"/><use href="#mrp-stud" x="83" y="50"/><use href="#mrp-stud" x="120" y="46"/>
  <path d="M168 0L168 103" stroke="#0d0c0c" stroke-width="6"/>
  <g transform="rotate(-12 252 53)">
    <ellipse cx="252" cy="66" rx="45" ry="35" opacity=".44"/>
    <path d="M207 47A45 39 0 0 0 297 47L297 53A45 39 0 0 1 207 53Z" fill="#837870"/>
    <ellipse cx="252" cy="47" rx="39" ry="34" fill="none" stroke="url(#mrp-steel)" stroke-width="12"/>
    <path d="M238 3L257 3L251 21L246 13Z" fill="#2a201e"/>
    <path d="M242 10A44 39 0 1 0 255 8" fill="none" stroke="#e8e0d6" stroke-width="1.3"/>
    <path d="M221 52Q218 30 241 22M259 21Q284 22 285 48" fill="none" stroke="#6f6661" stroke-width="1"/>
  </g>
</svg>`

function identity(body, api, clear) {
  const slip = add(body, 'div', 'slip')
  const line = add(slip, 'div', 'sliphead')
  add(line, 'strong', '', '掛號代收存根')
  add(line, 'span', 'stamp', '95. 11. 17')
  const record = add(slip, 'div', 'record')
  for (const value of ['末四碼', '1846', '代收', '母親']) add(record, 'span', '', value)
  const photo = add(body, 'div', 'photo')
  photo.innerHTML = print
  add(photo, 'div', 'proofnote', '餐桌旁的合照　／　局部放大')
  const questions = [
    ['代收人', ['父親', '母親', '春日'], '母親', '看存根右下角的字。'],
    ['袖釦', ['三顆', '兩顆', '四顆'], '三顆', '再數一次灰袖上的釦子。'],
    ['銀戒', ['圓珠', '刻花', '缺角'], '缺角', '看銀戒的上緣。']
  ]
  const choices = []
  const rows = questions.map(([name, options], i) => {
    const row = add(body, 'div', 'row')
    row.setAttribute('role','group')
    row.setAttribute('aria-label',name)
    add(row, 'span', '', name)
    const cells = options.map((value, index) => {
      const b = button(row, 'choice', value, () => {
        choices[i] = value
        cells.forEach(cell => {
          pressed(cell, cell === b)
          cell.tabIndex = cell === b ? 0 : -1
        })
        clear()
        api.sound('tap')
      })
      b.tabIndex = index ? -1 : 0
      pressed(b, false)
      return b
    })
    arrows(cells, true)
    return row
  })
  return () => {
    const wrong = questions.findIndex((question, i) => choices[i] !== question[2])
    if (wrong === -1) return ''
    const row = rows[wrong]
    const field = row.querySelector('[aria-pressed=true]') || row.querySelector('button')
    field.focus()
    return choices[wrong] ? questions[wrong][3] : '還要核對' + questions[wrong][0] + '。'
  }
}

function dates(body, api, clear) {
  const titles = api.data.events
  const correct = api.data.days
  const notes = [
    '信封　「十一月十七日收。十一月十九日拆。」',
    '爸爸留　「十一月十九日。白線補十字的那條洗過了。」',
    '11 月 24 日　00:35　「昨夜發生火警。」'
  ]
  const errors = [
    '看信封上寫著「收」的那一行。',
    '比對日記頁首和爸爸留下的便條。',
    '報導發出時，已經過了午夜。'
  ]
  let active = 0
  const entries = [null, null, null]
  const paper = add(body, 'div', 'month')
  const label = add(paper, 'div', 'monthname')
  add(label, 'b', '', '十一月')
  add(label, 'span', '', '中華民國九十五年')
  const grid = add(paper, 'div', 'calendar')
  for (const day of '日一二三四五六') add(grid, 'span', '', day)
  // November 2006 began on Wednesday. Position cells using calendar days.
  const days = new Map()
  for (let day = 1; day <= 30; day++) {
    const candidate = correct.includes(day)
    const slot = candidate ? button(grid, 'day', day, () => assign(day)) : add(grid, 'span', 'past', day)
    if (day === 1) slot.style.gridColumnStart = '4'
    if (candidate) days.set(day, slot)
  }
  arrows([...days.values()], false)
  const note = add(body, 'div', 'quote')
  note.setAttribute('aria-live', 'polite')
  function focusDay() {
    const day = days.get(entries[active]) || days.values().next().value
    day.focus()
  }
  const rows = titles.map((title, i) => {
    const row = button(body, 'event', null, event => {
      active = i
      api.sound('tap')
      clear()
      update()
      if (!event.detail) focusDay()
    })
    add(row, 'span', '', title)
    add(row, 'span', 'entered')
    return row
  })
  function update() {
    note.textContent = notes[active]
    rows.forEach((row, i) => {
      pressed(row, active === i)
      row.lastChild.textContent = entries[i] ? '11 月 ' + entries[i] + ' 日' : '＿＿日'
    })
    days.forEach((b, day) => {
      const owner = entries.indexOf(day)
      pressed(b, owner === active)
      b.classList.toggle('mrp-used', owner !== -1)
      b.setAttribute('aria-label', '十一月' + day + '日' + (owner === -1 ? '' : '，' + titles[owner]))
    })
  }
  function assign(day) {
    clear()
    const previous = entries[active]
    const previousRow = entries.indexOf(day)
    if (previousRow !== -1) entries[previousRow] = previous
    entries[active] = day
    const blank = entries.indexOf(null)
    if (blank !== -1) active = blank
    api.sound('paper')
    update()
  }
  update()
  return () => {
    const blank = entries.indexOf(null)
    const wrong = entries.findIndex((day, i) => day !== correct[i])
    if (wrong === -1) return ''
    active = blank !== -1 ? blank : wrong
    update()
    focusDay()
    return blank !== -1 ? '請在月曆上點選「' + titles[active] + '」的日期。' : errors[active]
  }
}
