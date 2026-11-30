// Random quán: chọn tất cả hoặc chỉ một số quán, tuỳ chọn bỏ quán đóng cửa; quay vòng quay rồi chốt quán.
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
      <div class="rand-stage" id="rand-stage"><span class="rand-hint">Bấm "Quay" để chọn ngẫu nhiên</span></div>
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

  function spin() {
    const list = candidates()
    if (!list.length || state.spinning) return
    const winner = list[secureIndex(list.length)] // chọn trước bằng nguồn ngẫu nhiên an toàn, rồi quay cho tới đó
    state.spinning = true
    state.result = null
    renderActions()
    $('rand-stage').classList.add('spinning')
    // dãy hiển thị: nhiều lượt xáo trộn rồi dừng đúng ở winner
    const steps = Math.max(18, Math.min(34, list.length * 3))
    const seq = []
    for (let i = 0; i < steps - 1; i++) seq.push(list[(i + secureIndex(list.length)) % list.length])
    seq.push(winner)
    let i = 0
    const tick = () => {
      showCard(seq[i], false)
      i++
      if (i >= seq.length) {
        state.spinning = false
        state.result = winner
        $('rand-stage').classList.remove('spinning')
        showCard(winner, true)
        renderActions()
        return
      }
      const t = i / seq.length
      setTimeout(tick, 55 + 420 * t * t * t) // chậm dần
    }
    tick()
  }

  // ---- sự kiện ----
  root.addEventListener('click', e => {
    if (e.target === root || e.target.id === 'rand-close') return close()
    const id = e.target.id
    if (id === 'rand-spin') spin()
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
    $('rand-stage').innerHTML = `<span class="rand-hint">Bấm "Quay" để chọn ngẫu nhiên</span>`
    renderList()
    root.classList.add('open')
    onOpen?.()
  }
  function close() {
    if (state.spinning) return
    root.classList.remove('open')
  }
  document.getElementById('rand-toggle')?.addEventListener('click', open)

  return { open, close, refresh: () => root.classList.contains('open') && renderList(), candidates }
}
