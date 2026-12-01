// Random quán: thêm các quán vào vòng quay may mắn (chọn tất cả hoặc chỉ một số quán, tuỳ chọn bỏ quán đóng cửa) rồi quay để chốt quán.
// Lựa chọn được nhớ trong localStorage ('randPick').
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]))

function secureIndex(n) {
  if (n <= 1) return 0
  const buf = new Uint32Array(1)
  const limit = Math.floor(4294967296 / n) * n // tránh lệch xác suất do chia dư
  do crypto.getRandomValues(buf)
  while (buf[0] >= limit)
  return buf[0] % n
}

export function createRandomPicker({ stalls, imgUrl, onGo, onOpen }) {
  const root = document.getElementById('rand')
  const store = (() => {
    try {
      return JSON.parse(localStorage.getItem('randPick') || 'null')
    } catch {
      return null
    }
  })()
  const state = {
    selected: new Set(Array.isArray(store?.selected) ? store.selected : stalls.map(s => s.shop.rank)),
    openOnly: store?.openOnly ?? true,
    spinning: false,
    result: null,
  }
  const save = () => localStorage.setItem('randPick', JSON.stringify({ selected: [...state.selected], openOnly: state.openOnly }))
  const name = s => s.shop.name.split(' - ')[0]
  const isOpen = s => !s.status || s.status.isOpen // chưa rõ trạng thái thì coi như mở
  const candidates = () => stalls.filter(s => state.selected.has(s.shop.rank) && (!state.openOnly || isOpen(s)))

  root.innerHTML = `
    <div class="rand-card">
      <div class="rand-head"><b>🎲 Random quán</b><button id="rand-close">✕</button></div>
      <div class="rand-wheel-wrap" id="rand-wheel-wrap">
        <i class="rand-pointer"></i>
        <canvas id="rand-wheel"></canvas>
        <button class="rand-hub" id="rand-hub" aria-label="Quay">QUAY</button>
      </div>
      <div class="rand-stage" id="rand-stage"><span class="rand-hint">Bấm "Quay" để quay vòng quay may mắn</span></div>
      <div class="rand-actions" id="rand-actions"></div>
      <div class="rand-opts">
        <label><input type="checkbox" id="rand-open" /> Chỉ quán đang mở</label>
        <span id="rand-count"></span>
      </div>
      <div class="rand-tools">
        <button id="rand-all">Chọn tất cả</button>
        <button id="rand-none">Bỏ chọn hết</button>
        <button id="rand-openonly">Chỉ quán mở</button>
      </div>
      <div class="rand-list" id="rand-list"></div>
    </div>`
  const $ = id => root.querySelector('#' + id)

  function renderList() {
    $('rand-list').innerHTML = stalls
      .map(s => {
        const open = s.status ? (s.status.isOpen ? 'on' : 'off') : ''
        return `<label class="rand-row ${state.selected.has(s.shop.rank) ? 'sel' : ''}">
          <input type="checkbox" data-rank="${s.shop.rank}" ${state.selected.has(s.shop.rank) ? 'checked' : ''} />
          <img src="${esc(s.shop.image ? imgUrl(s.shop.image, 120) : '')}" alt="" loading="lazy" referrerpolicy="no-referrer" />
          <span class="t"><span><b>#${s.shop.rank}</b> ${esc(name(s))}</span><small>${esc(s.shop.typeLabel)}</small></span>
          <i class="dot ${open}"></i></label>`
      })
      .join('')
    updateCount()
  }

  function updateCount() {
    const n = candidates().length
    $('rand-count').textContent = `${state.selected.size} đã chọn · ${n} quán sẽ được random`
    $('rand-open').checked = state.openOnly
    renderActions()
    if (!state.spinning) {
      refreshWheel()
      if (!state.result) hint()
    }
  }

  function renderActions() {
    const n = candidates().length
    if (state.spinning) {
      $('rand-actions').innerHTML = `<button class="primary" disabled>Đang quay...</button>`
    } else if (state.result) {
      const shop = state.result.shop
      $('rand-actions').innerHTML = `
        <button class="primary" id="rand-go">Đi tới quán</button>
        <a class="ghost" href="${esc(shop.url)}" target="_blank" rel="noopener">Mở ShopeeFood</a>
        <button id="rand-spin" ${n ? '' : 'disabled'}>Quay lại</button>`
    } else {
      $('rand-actions').innerHTML = `<button class="primary" id="rand-spin" ${n ? '' : 'disabled'}>${n ? '🎲 Quay' : 'Chưa có quán nào để random'}</button>`
    }
  }

  function showCard(s, final) {
    const shop = s.shop
    const st = s.status
    const chip = st ? `<span class="chip ${st.isOpen ? 'open' : 'closed'}">${st.isOpen ? 'Đang mở' : 'Đóng cửa'}</span>` : ''
    $('rand-stage').innerHTML = `
      <div class="rand-result ${final ? 'final' : ''}">
        <img src="${esc(shop.image ? imgUrl(shop.image, 200) : '')}" alt="" referrerpolicy="no-referrer" />
        <div><div class="rn"><b>#${shop.rank}</b> ${esc(name(s))}</div>
        <div class="rs">${esc(shop.typeLabel)} ${chip}</div>
        ${final ? `<div class="ra">${esc(shop.address)}</div>` : ''}</div>
      </div>`
  }
  const hint = () => {
    $('rand-stage').innerHTML = candidates().length
      ? `<span class="rand-hint">Bấm "Quay" để quay vòng quay may mắn</span>`
      : `<span class="rand-hint">Tick chọn quán bên dưới để thêm vào vòng quay</span>`
  }

  // ---- vòng quay may mắn (canvas) ----
  const PALETTE = ['#d7263d', '#1b7f5c', '#e6a817', '#2b6cb0']
  const TAU = Math.PI * 2
  const wheelCanvas = $('rand-wheel')
  const g = wheelCanvas.getContext('2d')
  let rot = 0 // góc xoay hiện tại của vòng quay (rad, tăng = quay cùng chiều kim đồng hồ)
  let wheelSize = 300
  let wheelList = []
  let winnerIdx = -1

  function sizeWheel() {
    const landscape = window.innerWidth > window.innerHeight * 1.2 // điện thoại nằm ngang: vòng quay đặt bên trái nên được to theo chiều cao
    wheelSize = Math.round(Math.max(150, landscape ? Math.min(340, window.innerHeight - 90) : Math.min(320, window.innerWidth - 80, window.innerHeight * 0.4)))
    const dpr = Math.min(window.devicePixelRatio || 1, 2)
    wheelCanvas.width = wheelCanvas.height = Math.round(wheelSize * dpr)
    wheelCanvas.style.width = wheelCanvas.style.height = `${wheelSize}px`
    g.setTransform(dpr, 0, 0, dpr, 0, 0)
    $('rand-wheel-wrap').style.width = `${wheelSize}px`
    $('rand-wheel-wrap').style.height = `${wheelSize}px`
  }

  function drawWheel(t = 0) {
    const n = wheelList.length
    const R = wheelSize / 2
    g.clearRect(0, 0, wheelSize, wheelSize)
    g.save()
    g.translate(R, R)
    // viền ngoài đỏ + bóng đèn vàng nhấp nháy
    const rim = R - 2
    g.beginPath()
    g.arc(0, 0, rim, 0, TAU)
    g.fillStyle = '#7a1420'
    g.fill()
    const body = rim - 15
    if (!n) {
      g.beginPath()
      g.arc(0, 0, body, 0, TAU)
      g.fillStyle = '#2a2f5c'
      g.fill()
      g.fillStyle = '#a9b2de'
      g.textAlign = 'center'
      g.textBaseline = 'middle'
      g.font = '600 15px system-ui, sans-serif'
      g.fillText('Chưa có quán nào', 0, -8)
      g.fillText('trong vòng quay', 0, 12)
    } else {
      const seg = TAU / n
      for (let i = 0; i < n; i++) {
        const a0 = rot + i * seg - Math.PI / 2 // đỉnh vòng quay (nơi có mũi tên) ứng với góc -π/2
        const a1 = a0 + seg
        let col = PALETTE[i % PALETTE.length]
        if (n > 1 && i === n - 1 && col === PALETTE[0]) col = PALETTE[2]
        g.beginPath()
        g.moveTo(0, 0)
        g.arc(0, 0, body, a0, a1)
        g.closePath()
        g.fillStyle = col
        g.fill()
        g.strokeStyle = 'rgba(255,255,255,.55)'
        g.lineWidth = 1.5
        g.stroke()
        // nhãn dọc theo bán kính: tên quán nếu đủ chỗ, không thì chỉ số thứ tự
        const mid = a0 + seg / 2
        const arc = seg * body * 0.7
        const s = wheelList[i]
        const maxLen = body * 0.7
        let size = Math.min(15, arc / 1.15)
        if (size >= 8) {
          g.save()
          g.rotate(mid)
          g.fillStyle = '#fff'
          g.textAlign = 'right'
          g.textBaseline = 'middle'
          g.font = `700 ${size.toFixed(1)}px system-ui, sans-serif`
          g.shadowColor = 'rgba(0,0,0,.45)'
          g.shadowBlur = 2
          let label = `#${s.shop.rank} ${name(s)}`
          if (size < 11) label = `#${s.shop.rank}`
          while (label.length > 3 && g.measureText(label).width > maxLen) label = label.slice(0, -2).trimEnd() + '…'
          g.fillText(label, body - 10, 0)
          g.restore()
        }
        if (i === winnerIdx && !state.spinning) {
          g.beginPath()
          g.moveTo(0, 0)
          g.arc(0, 0, body - 1.5, a0, a1)
          g.closePath()
          g.strokeStyle = '#fff'
          g.lineWidth = 4
          g.stroke()
        }
      }
    }
    // bóng đèn quanh viền
    const bulbs = 24
    for (let i = 0; i < bulbs; i++) {
      const a = (i / bulbs) * TAU
      const on = state.spinning ? (Math.floor(t * 8) + i) % 2 === 0 : i % 2 === 0
      g.beginPath()
      g.arc(Math.cos(a) * (rim - 7.5), Math.sin(a) * (rim - 7.5), 4, 0, TAU)
      g.fillStyle = on ? '#ffe08a' : '#b8862b'
      g.fill()
    }
    g.restore()
  }

  function refreshWheel() {
    wheelList = candidates()
    winnerIdx = -1
    drawWheel()
  }

  // chỉ số quán đang nằm dưới mũi tên (đỉnh) theo góc xoay hiện tại
  const indexAtPointer = r => {
    const n = wheelList.length
    const x = ((-r % TAU) + TAU) % TAU
    return Math.min(n - 1, Math.floor(x / (TAU / n)))
  }

  function spin() {
    const list = candidates()
    if (!list.length || state.spinning) return
    wheelList = list
    const n = list.length
    const w = secureIndex(n) // chọn trước bằng nguồn ngẫu nhiên an toàn, rồi quay cho tới đó
    const winner = list[w]
    const seg = TAU / n
    const within = 0.12 + 0.76 * (secureIndex(1000) / 1000) // dừng ở vị trí ngẫu nhiên trong ô trúng (không sát mép)
    const finalMod = (((-(w + within) * seg) % TAU) + TAU) % TAU
    const startMod = ((rot % TAU) + TAU) % TAU
    const delta = ((finalMod - startMod) % TAU + TAU) % TAU + TAU * (5 + secureIndex(3))
    const rot0 = rot
    const dur = 5200
    state.spinning = true
    state.result = null
    winnerIdx = -1
    root.classList.add('busy')
    renderActions()
    $('rand-stage').classList.add('spinning')
    $('rand-stage').innerHTML = `<span class="rand-hint">Đang quay...</span>`
    const t0 = performance.now()
    const frame = now => {
      const k = Math.min(1, (now - t0) / dur)
      rot = rot0 + delta * (1 - Math.pow(1 - k, 4))
      drawWheel((now - t0) / 1000)
      if (k < 1) return requestAnimationFrame(frame)
      state.spinning = false
      state.result = winner
      winnerIdx = indexAtPointer(rot) === w ? w : indexAtPointer(rot)
      root.classList.remove('busy')
      $('rand-stage').classList.remove('spinning')
      showCard(winner, true)
      renderActions()
      drawWheel()
      navigator.vibrate?.(60)
    }
    requestAnimationFrame(frame)
  }

  // ---- sự kiện ----
  root.addEventListener('click', e => {
    if (e.target === root || e.target.id === 'rand-close') return close()
    const id = e.target.id
    if (id === 'rand-spin' || id === 'rand-hub') spin()
    else if (id === 'rand-go' && state.result) {
      const stall = state.result
      close()
      onGo(stall)
    } else if (id === 'rand-all') {
      state.selected = new Set(stalls.map(s => s.shop.rank))
      save()
      renderList()
    } else if (id === 'rand-none') {
      state.selected = new Set()
      save()
      renderList()
    } else if (id === 'rand-openonly') {
      state.selected = new Set(stalls.filter(isOpen).map(s => s.shop.rank))
      save()
      renderList()
    }
  })
  root.addEventListener('change', e => {
    if (e.target.id === 'rand-open') {
      state.openOnly = e.target.checked
      save()
      updateCount()
    } else if (e.target.dataset?.rank) {
      const r = Number(e.target.dataset.rank)
      if (e.target.checked) state.selected.add(r)
      else state.selected.delete(r)
      e.target.closest('.rand-row').classList.toggle('sel', e.target.checked)
      save()
      updateCount()
    }
  })

  function open() {
    state.result = null
    root.classList.add('open')
    sizeWheel()
    renderList()
    onOpen?.()
  }
  function close() {
    if (state.spinning) return
    root.classList.remove('open')
  }
  document.getElementById('rand-toggle')?.addEventListener('click', open)

  return { open, close, refresh: () => root.classList.contains('open') && renderList(), candidates }
}
