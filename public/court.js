import * as THREE from 'three'
import { buildProp, TYPE_COLORS } from './props.js'

const PAIR_SPACING = 6.2
const STREET_X = 9.2 // khoảng cách từ tim đường tới tâm mỗi quầy
const STALL_TURN = 0.45 // xoay quầy nghiêng về phía người chơi để đọc được bảng tên
const START_Z = -8
const WALK_X = 6.1
const SPEED = 6
const FOUNTAIN = { x: 0, z: 4 }
const SIGN_LOAD_DIST = 55
const VISIBLE_DIST = 75

const $ = id => document.getElementById(id)
const canvas = $('c')

// ---------- scene ----------
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true })
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
renderer.shadowMap.enabled = true
renderer.shadowMap.type = THREE.PCFSoftShadowMap

const scene = new THREE.Scene()
scene.background = new THREE.Color(0xbfe6ff)
scene.fog = new THREE.Fog(0xbfe6ff, 40, 95)

const camera = new THREE.PerspectiveCamera(50, 1, 0.1, 200)
const CAMERA_OFFSET = new THREE.Vector3(0, 10, 12)

scene.add(new THREE.HemisphereLight(0xffffff, 0xffd9b0, 1.0))
const sun = new THREE.DirectionalLight(0xffffff, 1.4)
sun.castShadow = true
sun.shadow.mapSize.set(2048, 2048)
Object.assign(sun.shadow.camera, { left: -26, right: 26, top: 26, bottom: -26, near: 1, far: 80 })
scene.add(sun, sun.target)

const std = (color, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.8, ...extra })

function canvasTexture(w, h, draw) {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  draw(c.getContext('2d'), w, h)
  const tex = new THREE.CanvasTexture(c)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = 4
  return tex
}
const hex = n => '#' + n.toString(16).padStart(6, '0')

// nền: cỏ + đường gạch dài
const grass = new THREE.Mesh(new THREE.PlaneGeometry(400, 400), std(0x8bc34a, { roughness: 1 }))
grass.rotation.x = -Math.PI / 2
grass.position.y = -0.02
grass.receiveShadow = true
scene.add(grass)

const tileTex = canvasTexture(128, 128, (g, w, h) => {
  g.fillStyle = '#f7e3c4'
  g.fillRect(0, 0, w, h)
  g.fillStyle = '#f1d3a6'
  g.fillRect(0, 0, w / 2, h / 2)
  g.fillRect(w / 2, h / 2, w / 2, h / 2)
})
tileTex.wrapS = tileTex.wrapT = THREE.RepeatWrapping
const STREET_LEN = 150
const STREET_W = 2 * STREET_X + 7
tileTex.repeat.set(STREET_W / 4, STREET_LEN / 4)
const street = new THREE.Mesh(new THREE.PlaneGeometry(STREET_W, STREET_LEN), new THREE.MeshStandardMaterial({ map: tileTex, roughness: 1 }))
street.rotation.x = -Math.PI / 2
street.position.set(0, 0, 14 - STREET_LEN / 2)
street.receiveShadow = true
scene.add(street)

// đài phun nước ở quảng trường đầu phố
const fountain = new THREE.Group()
const fBase = new THREE.Mesh(new THREE.CylinderGeometry(1.7, 1.9, 0.5, 32), std(0xcfd8dc))
fBase.position.y = 0.25
const fWater = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.5, 0.52, 32), std(0x4fc3f7, { roughness: 0.2 }))
fWater.position.y = 0.27
const fCol = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.25, 1.2, 16), std(0xcfd8dc))
fCol.position.y = 1
const fTop = new THREE.Mesh(new THREE.SphereGeometry(0.4, 16, 12), std(0x81d4fa, { roughness: 0.2 }))
fTop.position.y = 1.7
fountain.add(fBase, fWater, fCol, fTop)
fountain.traverse(o => (o.castShadow = true))
fountain.position.set(FOUNTAIN.x, 0, FOUNTAIN.z)
scene.add(fountain)

// cổng chào
function buildGate() {
  const g = new THREE.Group()
  ;[-1, 1].forEach(s => {
    const p = new THREE.Mesh(new THREE.BoxGeometry(1, 13, 1), std(0xee4d2d))
    p.position.set(s * 12.5, 6.5, 0)
    g.add(p)
  })
  const tex = canvasTexture(1024, 256, (c, w, h) => {
    c.fillStyle = '#ee4d2d'
    c.fillRect(0, 0, w, h)
    c.fillStyle = '#fff'
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    c.font = 'bold 110px system-ui, sans-serif'
    c.fillText('PHỐ ẨM THỰC', w / 2, 100)
    c.font = '48px system-ui, sans-serif'
    c.fillText('đi xa dần = ưu tiên thấp dần', w / 2, 198)
  })
  const beam = new THREE.Mesh(new THREE.BoxGeometry(26, 2.2, 0.8), [std(0xee4d2d), std(0xee4d2d), std(0xee4d2d), std(0xee4d2d), new THREE.MeshBasicMaterial({ map: tex }), std(0xee4d2d)])
  beam.position.set(0, 13.4, 0)
  g.add(beam)
  g.traverse(o => (o.castShadow = true))
  g.position.z = -2
  return g
}
scene.add(buildGate())

// ---------- stalls ----------
const stalls = []

function wrapText(g, text, x, y, maxWidth, lineHeight, maxLines) {
  const words = text.split(/\s+/)
  const lines = []
  let line = ''
  for (const word of words) {
    const test = line ? `${line} ${word}` : word
    if (g.measureText(test).width > maxWidth && line) {
      lines.push(line)
      line = word
    } else line = test
  }
  lines.push(line)
  if (lines.length > maxLines) {
    lines.length = maxLines
    lines[maxLines - 1] = lines[maxLines - 1].replace(/\s*\S*$/, '') + '…'
  }
  lines.forEach((l, i) => g.fillText(l, x, y + i * lineHeight))
}

function signTexture(shop, color) {
  return canvasTexture(768, 240, (g, w, h) => {
    g.fillStyle = hex(color)
    g.fillRect(0, 0, w, h)
    g.fillStyle = '#fffaf0'
    g.beginPath()
    g.roundRect(14, 14, w - 28, h - 28, 28)
    g.fill()
    g.fillStyle = hex(color)
    g.beginPath()
    g.arc(78, h / 2, 48, 0, Math.PI * 2)
    g.fill()
    g.fillStyle = '#fff'
    g.textAlign = 'center'
    g.textBaseline = 'middle'
    g.font = `bold ${shop.rank > 99 ? 36 : 44}px system-ui, sans-serif`
    g.fillText(`#${shop.rank}`, 78, h / 2 + 2)
    g.fillStyle = '#3b2a20'
    g.font = 'bold 54px system-ui, sans-serif'
    wrapText(g, shop.name.split(' - ')[0], 440, 92, 600, 58, 2)
    g.fillStyle = '#8a6d5a'
    g.font = '36px system-ui, sans-serif'
    g.fillText(shop.typeLabel, 440, 200)
  })
}

function awningTexture(c1, c2) {
  return canvasTexture(256, 64, (g, w, h) => {
    for (let i = 0; i < 8; i++) {
      g.fillStyle = i % 2 ? hex(c2) : hex(c1)
      g.fillRect((i * w) / 8, 0, w / 8, h)
    }
  })
}

function buildStall(shop) {
  const i = shop.rank - 1
  const jolli = shop.brand === 'jollibee'
  const color = jolli ? 0xe3151d : TYPE_COLORS[shop.type] ?? 0x888888
  const accent = jolli ? 0xffc400 : 0xffffff
  const group = new THREE.Group()

  const body = new THREE.Mesh(new THREE.BoxGeometry(4.4, 2.4, 2.4), std(0xfff3e0))
  body.position.set(0, 1.2, 0)
  const counter = new THREE.Mesh(new THREE.BoxGeometry(4.6, 0.3, 1.1), std(0xd7a86e))
  counter.position.set(0, 1.0, 1.7)
  const counterFront = new THREE.Mesh(new THREE.BoxGeometry(4.6, 0.9, 0.2), std(color))
  counterFront.position.set(0, 0.55, 2.2)
  const awning = new THREE.Mesh(new THREE.BoxGeometry(4.8, 0.14, 2.6), new THREE.MeshStandardMaterial({ map: awningTexture(color, accent), roughness: 0.9 }))
  awning.position.set(0, 2.65, 1.2)
  awning.rotation.x = 0.28

  // bảng tên: texture tạo khi lại gần để tiết kiệm bộ nhớ
  const signMats = [0, 1, 2, 3, 4, 5].map(k => (k === 4 ? new THREE.MeshBasicMaterial({ color: color }) : std(color)))
  const sign = new THREE.Mesh(new THREE.BoxGeometry(4.2, 1.3, 0.2), signMats)
  sign.position.set(0, 3.55, 0.2)

  // mô hình món trên nóc + món nhỏ trên quầy
  const prop = buildProp(shop.type, shop.brand)
  prop.scale.setScalar(1.55)
  prop.position.set(0, 4.15, 0.2)
  const mini = buildProp(shop.type, shop.brand)
  mini.scale.setScalar(0.5)
  mini.position.set(1.4, 1.15, 1.75)

  group.add(body, counter, counterFront, awning, sign, prop, mini)
  ;[body, counter, counterFront, awning, sign].forEach(o => {
    o.castShadow = true
    o.receiveShadow = true
  })

  const left = i % 2 === 0
  const pair = Math.floor(i / 2)
  group.position.set(left ? -STREET_X : STREET_X, 0, START_Z - pair * PAIR_SPACING)
  group.rotation.y = left ? Math.PI / 2 - STALL_TURN : -Math.PI / 2 + STALL_TURN
  scene.add(group)
  stalls.push({ shop, group, color, sign, signLoaded: false })
}

function loadSign(stall) {
  stall.signLoaded = true
  stall.sign.material[4] = new THREE.MeshBasicMaterial({ map: signTexture(stall.shop, stall.color) })
}

// ---------- character ----------
const hero = new THREE.Group()
const bodyMesh = new THREE.Mesh(new THREE.CapsuleGeometry(0.34, 0.5, 6, 16), std(0xff7043))
bodyMesh.position.y = 0.78
const head = new THREE.Mesh(new THREE.SphereGeometry(0.4, 24, 18), std(0xffd9b3))
head.position.y = 1.55
const hair = new THREE.Mesh(new THREE.SphereGeometry(0.42, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), std(0x4e342e))
hair.position.y = 1.6
const eyeGeo = new THREE.SphereGeometry(0.06, 8, 8)
const eyeMat = new THREE.MeshBasicMaterial({ color: 0x222222 })
const eyeL = new THREE.Mesh(eyeGeo, eyeMat)
const eyeR = new THREE.Mesh(eyeGeo, eyeMat)
eyeL.position.set(-0.14, 1.58, 0.36)
eyeR.position.set(0.14, 1.58, 0.36)
const cheekGeo = new THREE.SphereGeometry(0.06, 8, 8)
const cheekMat = new THREE.MeshBasicMaterial({ color: 0xff8a80 })
const cheekL = new THREE.Mesh(cheekGeo, cheekMat)
const cheekR = new THREE.Mesh(cheekGeo, cheekMat)
cheekL.position.set(-0.25, 1.46, 0.31)
cheekR.position.set(0.25, 1.46, 0.31)
const pack = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.6, 0.25), std(0x42a5f5))
pack.position.set(0, 0.85, -0.38)
const footGeo = new THREE.SphereGeometry(0.14, 12, 8)
const footL = new THREE.Mesh(footGeo, std(0x4e342e))
const footR = new THREE.Mesh(footGeo, std(0x4e342e))
footL.position.set(-0.17, 0.14, 0)
footR.position.set(0.17, 0.14, 0)
hero.add(bodyMesh, head, hair, eyeL, eyeR, cheekL, cheekR, pack, footL, footR)
hero.traverse(o => (o.castShadow = true))
hero.position.set(0, 0, 10)
scene.add(hero)

// ---------- input ----------
const keys = new Set()
const KEYMAP = { w: 'up', arrowup: 'up', s: 'down', arrowdown: 'down', a: 'left', arrowleft: 'left', d: 'right', arrowright: 'right' }
window.addEventListener('keydown', e => {
  const k = KEYMAP[e.key.toLowerCase()]
  if (k) {
    keys.add(k)
    e.preventDefault()
  }
})
window.addEventListener('keyup', e => keys.delete(KEYMAP[e.key.toLowerCase()]))
window.addEventListener('blur', () => keys.clear())

const joy = { x: 0, y: 0 }
const joyEl = $('joy')
const knob = $('knob')
const JOY_MAX = 40
function setJoy(e) {
  const r = joyEl.getBoundingClientRect()
  let dx = e.clientX - (r.left + r.width / 2)
  let dy = e.clientY - (r.top + r.height / 2)
  const len = Math.hypot(dx, dy)
  if (len > JOY_MAX) {
    dx = (dx / len) * JOY_MAX
    dy = (dy / len) * JOY_MAX
  }
  knob.style.transform = `translate(${dx}px, ${dy}px)`
  joy.x = dx / JOY_MAX
  joy.y = dy / JOY_MAX
}
function resetJoy() {
  joy.x = joy.y = 0
  knob.style.transform = ''
}
joyEl.addEventListener('pointerdown', e => {
  joyEl.setPointerCapture(e.pointerId)
  setJoy(e)
})
joyEl.addEventListener('pointermove', e => joyEl.hasPointerCapture(e.pointerId) && setJoy(e))
joyEl.addEventListener('pointerup', resetJoy)
joyEl.addEventListener('pointercancel', resetJoy)

// ---------- collision & proximity ----------
function toLocal(stall, pos) {
  const dx = pos.x - stall.group.position.x
  const dz = pos.z - stall.group.position.z
  const a = -stall.group.rotation.y
  return { x: dx * Math.cos(a) + dz * Math.sin(a), z: -dx * Math.sin(a) + dz * Math.cos(a), a }
}

function pushOut(stall, pos) {
  const r = 0.4
  const l = toLocal(stall, pos)
  const penX = 2.5 + r - Math.abs(l.x)
  const penZ = Math.min(l.z + 1.4 + r, 2.4 + r - l.z)
  if (penX <= 0 || penZ <= 0) return
  let nx = l.x
  let nz = l.z
  if (penX < penZ) nx = Math.sign(l.x || 1) * (2.5 + r)
  else nz = l.z > 0.5 ? 2.4 + r : -1.4 - r
  const a = -l.a
  pos.x = stall.group.position.x + nx * Math.cos(a) + nz * Math.sin(a)
  pos.z = stall.group.position.z - nx * Math.sin(a) + nz * Math.cos(a)
}

function nearestStall(pos) {
  let best = null
  let bestDist = Infinity
  for (const stall of stalls) {
    if (Math.abs(stall.group.position.z - pos.z) > 5) continue
    const l = toLocal(stall, pos)
    if (Math.abs(l.x) > 3.1 || l.z < 2.0 || l.z > 6.2) continue
    const d = Math.hypot(l.x, l.z - 3.4)
    if (d < bestDist) {
      best = stall
      bestDist = d
    }
  }
  return best
}

// ---------- panel & list ----------
let activeShop = null
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]))
function showPanel(shop) {
  const panel = $('panel')
  if (activeShop === shop) return
  activeShop = shop
  if (!shop) {
    panel.style.display = 'none'
    return
  }
  panel.innerHTML = `
    <h2><span class="rank">#${shop.rank}</span> ${esc(shop.name)}</h2>
    <p>${esc(shop.address)}</p>
    <p><span class="tag">${esc(shop.typeLabel)}</span></p>
    <div class="row">
      <a class="primary" href="${esc(shop.url)}" target="_blank" rel="noopener">Mở trên ShopeeFood</a>
      <button id="copy">Copy link</button>
    </div>`
  panel.style.display = 'block'
  $('copy').onclick = e => navigator.clipboard?.writeText(shop.url).then(() => (e.target.textContent = 'Đã copy'))
  $('hint').style.opacity = 0
}

function teleportTo(stall) {
  const g = stall.group
  const a = g.rotation.y
  const lz = 4.2
  hero.position.set(g.position.x + lz * Math.sin(a), 0, g.position.z + lz * Math.cos(a))
  facing = a + Math.PI // quay mặt vào quầy
  camera.position.copy(hero.position).add(CAMERA_OFFSET)
  $('list').classList.remove('open')
}

function buildList(shops) {
  $('list-items').innerHTML = shops
    .map(s => `<button data-rank="${s.rank}"><b>#${s.rank}</b> ${esc(s.name.split(' - ')[0])}<small>${esc(s.typeLabel)}</small></button>`)
    .join('')
}
$('list-items').addEventListener('click', e => {
  const btn = e.target.closest('button')
  const stall = btn && stalls[Number(btn.dataset.rank) - 1]
  if (stall) teleportTo(stall)
})
$('list-toggle').addEventListener('click', () => $('list').classList.toggle('open'))

// ---------- loop ----------
const clock = new THREE.Clock()
let facing = 0
let walkPhase = 0
const dir = new THREE.Vector3()
const minZ = START_Z - Math.floor(37 / 2) * PAIR_SPACING - 6

function frame() {
  const dt = Math.min(clock.getDelta(), 0.05)
  dir.set(
    (keys.has('right') ? 1 : 0) - (keys.has('left') ? 1 : 0) + joy.x,
    0,
    (keys.has('down') ? 1 : 0) - (keys.has('up') ? 1 : 0) + joy.y,
  )
  const mag = Math.min(dir.length(), 1)
  if (mag > 0.1) {
    dir.normalize()
    hero.position.addScaledVector(dir, SPEED * mag * dt)
    const target = Math.atan2(dir.x, dir.z)
    let diff = target - facing
    diff = Math.atan2(Math.sin(diff), Math.cos(diff))
    facing += diff * Math.min(1, dt * 12)
    walkPhase += dt * 12 * mag
  } else {
    walkPhase *= 0.9
  }
  stalls.forEach(s => pushOut(s, hero.position))
  hero.position.x = THREE.MathUtils.clamp(hero.position.x, -WALK_X, WALK_X)
  hero.position.z = THREE.MathUtils.clamp(hero.position.z, minZ, 14)
  const fdx = hero.position.x - FOUNTAIN.x
  const fdz = hero.position.z - FOUNTAIN.z
  const fd = Math.hypot(fdx, fdz)
  if (fd < 2.5) {
    hero.position.x = FOUNTAIN.x + (fdx / Math.max(fd, 0.001)) * 2.5
    hero.position.z = FOUNTAIN.z + (fdz / Math.max(fd, 0.001)) * 2.5
  }

  hero.rotation.y = facing
  hero.position.y = Math.abs(Math.sin(walkPhase)) * 0.08
  footL.position.z = Math.sin(walkPhase) * 0.2
  footR.position.z = -Math.sin(walkPhase) * 0.2

  for (const s of stalls) {
    const dz = Math.abs(s.group.position.z - hero.position.z)
    s.group.visible = dz < VISIBLE_DIST
    if (!s.signLoaded && dz < SIGN_LOAD_DIST) loadSign(s)
  }

  sun.target.position.set(hero.position.x, 0, hero.position.z)
  sun.position.set(hero.position.x + 12, 22, hero.position.z + 10)

  const desired = hero.position.clone().add(CAMERA_OFFSET)
  camera.position.lerp(desired, Math.min(1, dt * 4))
  camera.lookAt(hero.position.x, 0.5, hero.position.z - 5)

  const near = nearestStall(hero.position)
  showPanel(near?.shop ?? null)
  const z = Math.max(0, Math.min(1, (14 - hero.position.z) / (14 - minZ)))
  $('progress').style.width = `${z * 100}%`
  renderer.render(scene, camera)
  requestAnimationFrame(frame)
}

function resize() {
  const w = window.innerWidth
  const h = window.innerHeight
  renderer.setSize(w, h, false)
  camera.aspect = w / h
  camera.fov = w < h ? 74 : 50
  camera.updateProjectionMatrix()
}
window.addEventListener('resize', resize)
resize()
camera.position.copy(hero.position).add(CAMERA_OFFSET)

window.__court = { hero, stalls, teleportTo }

fetch('data/shops.json')
  .then(res => {
    if (!res.ok) throw new Error('Không tải được danh sách quán')
    return res.json()
  })
  .then(({ shops }) => {
    shops.forEach(buildStall)
    buildList(shops)
    $('sub').textContent = `${shops.length} quán · đi thẳng về phía trước, quán ưu tiên cao ở gần cổng`
  })
  .catch(error => {
    $('sub').textContent = `Lỗi: ${error.message}`
  })

frame()
