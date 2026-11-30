import * as THREE from 'three'
import { fetchNearby } from './nearby.js'

const MAX_STALLS = 8
const ARC_RADIUS = 15
const WORLD_RADIUS = 21
const SPEED = 5
const COLORS = [0xff7043, 0x42a5f5, 0x66bb6a, 0xab47bc, 0xffb300, 0x26c6da, 0xec407a, 0x8d6e63]

const $ = id => document.getElementById(id)
const canvas = $('c')

// ---------- scene ----------
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true })
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
renderer.shadowMap.enabled = true
renderer.shadowMap.type = THREE.PCFSoftShadowMap

const scene = new THREE.Scene()
scene.background = new THREE.Color(0xbfe6ff)
scene.fog = new THREE.Fog(0xbfe6ff, 45, 110)

const camera = new THREE.PerspectiveCamera(50, 1, 0.1, 200)
const CAMERA_OFFSET = new THREE.Vector3(0, 11, 12.5)

scene.add(new THREE.HemisphereLight(0xffffff, 0xffd9b0, 1.0))
const sun = new THREE.DirectionalLight(0xffffff, 1.4)
sun.position.set(12, 22, 10)
sun.castShadow = true
sun.shadow.mapSize.set(2048, 2048)
Object.assign(sun.shadow.camera, { left: -30, right: 30, top: 30, bottom: -30, near: 1, far: 80 })
scene.add(sun)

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

// sàn gạch
const tileTex = canvasTexture(128, 128, (g, w, h) => {
  g.fillStyle = '#f7e3c4'
  g.fillRect(0, 0, w, h)
  g.fillStyle = '#f1d3a6'
  g.fillRect(0, 0, w / 2, h / 2)
  g.fillRect(w / 2, h / 2, w / 2, h / 2)
})
tileTex.wrapS = tileTex.wrapT = THREE.RepeatWrapping
tileTex.repeat.set(45, 45)
const ground = new THREE.Mesh(
  new THREE.PlaneGeometry(90, 90),
  new THREE.MeshStandardMaterial({ map: tileTex, roughness: 1 }),
)
ground.rotation.x = -Math.PI / 2
ground.receiveShadow = true
scene.add(ground)

// vòng cỏ xung quanh
const grass = new THREE.Mesh(
  new THREE.RingGeometry(WORLD_RADIUS + 1, 60, 64),
  new THREE.MeshStandardMaterial({ color: 0x8bc34a, roughness: 1 }),
)
grass.rotation.x = -Math.PI / 2
grass.position.y = 0.02
grass.receiveShadow = true
scene.add(grass)

// đài phun nước giữa sân
const fountain = new THREE.Group()
const std = (color, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.8, ...extra })
const base = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 1.8, 0.5, 32), std(0xcfd8dc))
base.position.y = 0.25
const water = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 1.4, 0.52, 32), std(0x4fc3f7, { roughness: 0.2 }))
water.position.y = 0.27
const column = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.25, 1.2, 16), std(0xcfd8dc))
column.position.y = 1
const top = new THREE.Mesh(new THREE.SphereGeometry(0.4, 16, 12), std(0x81d4fa, { roughness: 0.2 }))
top.position.y = 1.7
fountain.add(base, water, column, top)
fountain.traverse(o => { o.castShadow = true })
scene.add(fountain)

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
  return canvasTexture(1024, 320, (g, w, h) => {
    g.fillStyle = '#' + color.toString(16).padStart(6, '0')
    g.fillRect(0, 0, w, h)
    g.fillStyle = '#fffaf0'
    g.beginPath()
    g.roundRect(24, 24, w - 48, h - 48, 36)
    g.fill()
    g.fillStyle = '#3b2a20'
    g.textAlign = 'center'
    g.textBaseline = 'middle'
    g.font = 'bold 84px system-ui, sans-serif'
    wrapText(g, shop.name.split(' - ')[0], w / 2, 104, w - 110, 90, 2)
    g.font = '52px system-ui, sans-serif'
    g.fillStyle = '#8a6d5a'
    const d = shop.distanceKm < 1 ? `${Math.round(shop.distanceKm * 1000)} m` : `${shop.distanceKm.toFixed(1)} km`
    g.fillText(`${shop.rating ? '★ ' + shop.rating + ' · ' : ''}${d}${shop.isOpen ? '' : ' · Đóng cửa'}`, w / 2, 258)
  })
}

function awningTexture(color) {
  return canvasTexture(256, 64, (g, w, h) => {
    const c = '#' + color.toString(16).padStart(6, '0')
    for (let i = 0; i < 8; i++) {
      g.fillStyle = i % 2 ? '#ffffff' : c
      g.fillRect((i * w) / 8, 0, w / 8, h)
    }
  })
}

function buildStall(shop, index, total) {
  const color = COLORS[index % COLORS.length]
  const group = new THREE.Group()

  const body = new THREE.Mesh(new THREE.BoxGeometry(4.4, 2.4, 2.4), std(0xfff3e0))
  body.position.set(0, 1.2, 0)
  const counter = new THREE.Mesh(new THREE.BoxGeometry(4.6, 0.3, 1.1), std(0xd7a86e))
  counter.position.set(0, 1.0, 1.7)
  const counterFront = new THREE.Mesh(new THREE.BoxGeometry(4.6, 0.9, 0.2), std(color))
  counterFront.position.set(0, 0.55, 2.2)

  const awning = new THREE.Mesh(
    new THREE.BoxGeometry(4.8, 0.14, 2.6),
    new THREE.MeshStandardMaterial({ map: awningTexture(color), roughness: 0.9 }),
  )
  awning.position.set(0, 2.65, 1.2)
  awning.rotation.x = 0.28

  const signMats = [0, 1, 2, 3, 4, 5].map(i =>
    i === 4 ? new THREE.MeshBasicMaterial({ map: signTexture(shop, color) }) : std(color),
  )
  const sign = new THREE.Mesh(new THREE.BoxGeometry(4.2, 1.3, 0.2), signMats)
  sign.position.set(0, 3.55, 0.2)

  group.add(body, counter, counterFront, awning, sign)
  group.traverse(o => {
    o.castShadow = true
    o.receiveShadow = true
  })

  const spread = total > 1 ? (160 * Math.PI) / 180 : 0
  const theta = total > 1 ? -spread / 2 + (spread * index) / (total - 1) : 0
  group.position.set(ARC_RADIUS * Math.sin(theta), 0, -ARC_RADIUS * Math.cos(theta))
  group.rotation.y = Math.atan2(-group.position.x, -group.position.z)
  scene.add(group)
  stalls.push({ shop, group, color })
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
hero.traverse(o => { o.castShadow = true })
hero.position.set(0, 0, 7)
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
  // hộp va chạm: x ∈ [-2.5, 2.5], z ∈ [-1.4, 2.4] (thân + quầy), cộng bán kính nhân vật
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
    const l = toLocal(stall, pos)
    if (Math.abs(l.x) > 2.9 || l.z < 2.0 || l.z > 4.6) continue
    const d = Math.hypot(l.x, l.z - 3)
    if (d < bestDist) {
      best = stall
      bestDist = d
    }
  }
  return best
}

// ---------- panel ----------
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
  const d = shop.distanceKm < 1 ? `${Math.round(shop.distanceKm * 1000)} m` : `${shop.distanceKm.toFixed(2)} km`
  panel.innerHTML = `
    <h2>${esc(shop.name)}</h2>
    <p>${esc(shop.address)}</p>
    <p><b>${d}</b>${shop.rating ? ` · ★ ${shop.rating} (${esc(shop.reviews)})` : ''} ·
      <span class="${shop.isOpen ? 'open' : 'closed'}">${shop.isOpen ? 'Đang mở' : 'Đóng cửa'}</span></p>
    <p>${shop.categories.map(esc).join(' · ')}</p>
    <div class="row">
      <a class="primary" href="${esc(shop.url)}" target="_blank" rel="noopener">Mở trên ShopeeFood</a>
      <button id="copy">Copy link</button>
    </div>`
  panel.style.display = 'block'
  $('copy').onclick = e => navigator.clipboard?.writeText(shop.url).then(() => (e.target.textContent = 'Đã copy'))
  $('hint').style.opacity = 0
}

// ---------- loop ----------
const clock = new THREE.Clock()
let facing = 0
let walkPhase = 0
const dir = new THREE.Vector3()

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
  const dist = Math.hypot(hero.position.x, hero.position.z)
  if (dist > WORLD_RADIUS) hero.position.multiplyScalar(WORLD_RADIUS / dist)
  // tránh đài phun nước
  const fd = Math.hypot(hero.position.x, hero.position.z)
  if (fd < 2.3) hero.position.multiplyScalar(2.3 / Math.max(fd, 0.001))

  hero.rotation.y = facing
  hero.position.y = Math.abs(Math.sin(walkPhase)) * 0.08
  footL.position.z = Math.sin(walkPhase) * 0.2
  footR.position.z = -Math.sin(walkPhase) * 0.2

  const desired = hero.position.clone().add(CAMERA_OFFSET)
  camera.position.lerp(desired, Math.min(1, dt * 4))
  camera.lookAt(hero.position.x, 0.5, hero.position.z - 5)

  showPanel(nearestStall(hero.position)?.shop ?? null)
  renderer.render(scene, camera)
  requestAnimationFrame(frame)
}

function resize() {
  const w = window.innerWidth
  const h = window.innerHeight
  renderer.setSize(w, h, false)
  camera.aspect = w / h
  camera.fov = w < h ? 62 : 50
  camera.updateProjectionMatrix()
}
window.addEventListener('resize', resize)
resize()
camera.position.copy(hero.position).add(CAMERA_OFFSET)

// debug/test hook
window.__court = { hero, stalls }

fetchNearby(2)
  .then(data => {
    const shops = data.shops.slice(0, MAX_STALLS)
    shops.forEach((shop, i) => buildStall(shop, i, shops.length))
    $('sub').textContent = shops.length
      ? `${shops.length} quán gần nhất trong 2 km${data.snapshot ? ' · bản chụp' : ''}`
      : 'Không có quán nào trong 2 km'
  })
  .catch(error => {
    $('sub').textContent = `Lỗi: ${error.message}`
  })

frame()
