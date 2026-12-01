import * as THREE from 'three'
import { buildProp, TYPE_COLORS } from './props.js'
import { createHero } from './character.js'
import { createCat, CAT_STYLES } from './cats.js'
import { MORE_URL } from './config.js'
import { createRandomPicker } from './random.js'
import { loadStatuses } from './status.js'
import { createSky } from './sky.js'
import { createCastle } from './castle.js'
import { createSleigh } from './sleigh.js'
import { createAudio } from './audio.js'
import { createMusic } from './music.js'
import { createBalloonGate } from './gate.js'
import { requireLogin } from './auth.js'
import { optimize } from './optimize.js'
import { createCk } from './ck.js'
import { createIguana } from './iguana.js'
import { createSeller } from './seller.js'
import { createControlPanel } from './controlpanel.js'
import { nameTag } from './nametag.js'
import { createVillages } from './village.js'
import { createAdaptiveQuality, clampPointSize } from './perf.js'
import { createSnowfall, snowGroundTexture, snowCap, xmasTree, giftStack, candyCane, snowman, wreath, garland, stripedMaterial, santaHat } from './noel.js'

const PAIR_SPACING = 7.4 // khoảng cách giữa hai quầy liền kề (rộng hơn để biển hiệu không che nhau)
const STREET_X = 9.2 // khoảng cách từ tim đường tới tâm mỗi quầy
const STALL_TURN = 0.6 // xoay quầy nghiêng về phía người chơi để đọc được bảng tên
const START_Z = -8
const WALK_X = 6.1
const SPEED = 6
const BOOST_MAX = 3.0
const BOOST_KEY_HOLD = 1.0 // giữ phím di chuyển quá số giây này thì chạy nhanh
const MAX_Z = 18
const FOUNTAIN = { x: 0, z: 8 } // vị trí lâu đài phun nước
const FOUNTAIN_R = 2.9
const SPAWN_Z = 12
const START_GATE_Z = 2
const MORE_GATE_Z = START_Z - Math.floor(37 / 2) * PAIR_SPACING - 9
const MIN_Z = MORE_GATE_Z - 7
const SIGN_LOAD_DIST = 48
const VISIBLE_DIST = 56
const VISIBLE_DIST_MOBILE = 44

const $ = id => document.getElementById(id)
// ảnh quán ở kích thước nhỏ hơn (CDN hỗ trợ đổi kích thước qua hậu tố trong URL)
const imgUrl = (url, size) => url.replace(/@resize_ss\d+x\d+!@crop_w\d+_h\d+_cT$/, `@resize_ss${size}x${size}!@crop_w${size}_h${size}_cT`)
const canvas = $('c')

// ---------- đăng nhập + màn hình chờ ----------
const loading = window.__loading // màn hình chờ trong index.html
const paintFrame = () => new Promise(r => requestAnimationFrame(() => setTimeout(r)))
loading?.set(20, 'Đang kiểm tra tài khoản...')
await requireLogin() // chưa đăng nhập thì dừng ở đây cho tới khi đăng nhập xong (auth.js)
loading?.set(35, 'Đang dựng cảnh phố...')
await paintFrame() // cho màn hình chờ kịp vẽ trước khi dựng cảnh (nặng, chạy đồng bộ)

// ---------- scene ----------
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true })
const IS_MOBILE = window.matchMedia('(pointer: coarse)').matches
// Biển hiệu quán: lớn hơn và nghiêng về phía camera; trên điện thoại phóng to thêm cho dễ đọc
const SIGN_SCALE = IS_MOBILE ? 1.3 : 1.05
const SIGN_W = 5.0 * SIGN_SCALE
const SIGN_H = 1.6 * SIGN_SCALE
const SIGN_TILT = -0.28
const SIGN_BOTTOM = 2.95
const SIGN_CY = SIGN_BOTTOM + SIGN_H / 2
// tự hạ độ phân giải khi khung hình chậm (tiết kiệm pin, đỡ giật trên điện thoại), nâng lại khi máy thoải mái
const quality = createAdaptiveQuality({ renderer, max: Math.min(window.devicePixelRatio, IS_MOBILE ? 1.5 : 2), min: IS_MOBILE ? 0.8 : 1 })
renderer.shadowMap.enabled = true
renderer.shadowMap.type = THREE.PCFShadowMap
renderer.shadowMap.autoUpdate = !IS_MOBILE // điện thoại: vẽ lại bóng mỗi 2 khung hình (xem tick)

let themeDay = false // theme ban ngày (xem applyTheme)
const scene = new THREE.Scene()
scene.background = new THREE.Color(0x070b22)
scene.fog = new THREE.Fog(0x0a1030, 60, 240)

const camera = new THREE.PerspectiveCamera(50, 1, 0.1, 500)
const CAM_BACK = 11 // camera đứng sau nhân vật bao nhiêu (ở mức zoom 1, góc nhìn mặc định)
const CAM_HEIGHT = 7.2
const CAM_RADIUS = Math.hypot(CAM_BACK, CAM_HEIGHT)
const CAM_ELEV0 = Math.atan2(CAM_HEIGHT, CAM_BACK) // góc ngẩng mặc định của camera so với mặt đất
const CAM_ELEV_MIN = 0.07
const CAM_ELEV_MAX = 1.3
const CAM_X_LIMIT = 7.5 // camera không ra khỏi lòng phố (tránh bị quầy che)
const ZOOM_MIN = 0.3 // nhân với khoảng cách camera: nhỏ = gần
const ZOOM_MAX = 1.7
const LOOK_SENS = 0.0052 // rad / px khi kéo để xoay góc nhìn

const hemi = new THREE.HemisphereLight(0x9aa8f5, 0x3a3450, 0.85)
scene.add(hemi)
const sun = new THREE.DirectionalLight(0xaebcff, 0.9) // ánh trăng ban đêm / ánh nắng ban ngày
sun.castShadow = true
sun.shadow.mapSize.set(IS_MOBILE ? 1024 : 2048, IS_MOBILE ? 1024 : 2048)
Object.assign(sun.shadow.camera, { left: -26, right: 26, top: 26, bottom: -26, near: 1, far: 80 })
scene.add(sun, sun.target)

const sky = createSky(scene, renderer)
const villages = createVillages(scene)
const snow = createSnowfall(scene, { count: IS_MOBILE ? 1100 : 2200 })
const sleigh = createSleigh()
scene.add(sleigh.root)
const audio = createAudio()
const music = createMusic({ mount: $('music') })
audio.onHoho(sec => music.duck(sec)) // nhạc nhỏ lại khi ông già Noel hô hô hô
sleigh.state.onShout = () => {
  sleigh.state.shoutDur = Math.max(2.8, audio.hohoDuration + 0.2) // bong bóng chat hiện suốt tiếng cười
  audio.hohoho()
}
const heroLight = new THREE.PointLight(0xffe2b8, 9, 9, 2)
scene.add(heroLight)
const lightPool = Array.from({ length: IS_MOBILE ? 2 : 4 }, () => { // ít đèn thật hơn trên điện thoại (mỗi đèn tốn thêm tính toán cho mọi pixel)
  const l = new THREE.PointLight(0xffc27a, 0, 15, 2)
  scene.add(l)
  return l
})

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
const grass = new THREE.Mesh(new THREE.PlaneGeometry(1400, 1400), std(0xd9e6f4, { roughness: 1 })) // nền tuyết
grass.rotation.x = -Math.PI / 2
grass.position.y = -0.02
grass.receiveShadow = true
scene.add(grass)

const tileTex = snowGroundTexture()
const STREET_LEN = MAX_Z - MIN_Z + 14
const STREET_W = 2 * STREET_X + 7
tileTex.repeat.set(STREET_W / 6, STREET_LEN / 6)
const street = new THREE.Mesh(new THREE.PlaneGeometry(STREET_W, STREET_LEN), new THREE.MeshStandardMaterial({ map: tileTex, roughness: 1 }))
street.rotation.x = -Math.PI / 2
street.position.set(0, 0, MAX_Z + 4 - STREET_LEN / 2)
street.receiveShadow = true
scene.add(street)

// lâu đài kiểu Disneyland giữa hồ phun nước cầu vồng ở quảng trường đầu phố
const castle = createCastle()
castle.root.position.set(FOUNTAIN.x, 0, FOUNTAIN.z)
castle.root.scale.setScalar(0.66)
scene.add(castle.root)

// ---------- gates ----------
const gates = [] // { z, mats, decor }: mờ / ẩn khi camera ở gần để không che tầm nhìn
const gateBulbs = [] // vị trí đèn trang trí (toạ độ thế giới)

function buildGate({ z, half, height, title, subtitle, color, trim, stripe, portal }) { // subtitle đổi được qua g.userData.setSubtitle
  const g = new THREE.Group()
  const mats = []
  const decor = new THREE.Group()
  g.add(decor)
  const solid = () => {
    const m = std(color, { transparent: true })
    mats.push(m)
    return m
  }
  ;[-1, 1].forEach(s => {
    const pm = stripedMaterial(Math.round(height / 0.9), stripe)
    pm.transparent = true
    mats.push(pm)
    const p = new THREE.Mesh(new THREE.BoxGeometry(1, height, 1), pm)
    p.position.set(s * half, height / 2, 0)
    g.add(p)
  })
  const beamW = half * 2 + 1.4
  const beamH = 2.6
  const cw = 1536
  const ch = Math.round(cw * (beamH / beamW))
  let paint = () => {}
  const tex = canvasTexture(cw, ch, (c, w, h) => {
    paint = () => drawBoard(c, w, h)
    paint()
  })
  function drawBoard(c, w, h) {
    c.clearRect(0, 0, w, h)
    c.fillStyle = hex(color)
    c.fillRect(0, 0, w, h)
    c.strokeStyle = hex(trim)
    c.lineWidth = 10
    c.strokeRect(12, 12, w - 24, h - 24)
    c.strokeStyle = 'rgba(255,255,255,.7)'
    c.lineWidth = 3
    c.strokeRect(26, 26, w - 52, h - 52)
    c.fillStyle = '#fff'
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    c.shadowColor = 'rgba(0,0,0,.35)'
    c.shadowBlur = 8
    c.font = `bold ${Math.round(h * 0.46)}px system-ui, sans-serif`
    c.fillText(title, w / 2, h * 0.4)
    c.shadowBlur = 0
    c.fillStyle = hex(trim)
    c.font = `bold ${Math.round(h * 0.22)}px system-ui, sans-serif`
    c.fillText(subtitle, w / 2, h * 0.77)
  }
  const face = new THREE.MeshBasicMaterial({ map: tex, transparent: true })
  mats.push(face)
  const beam = new THREE.Mesh(new THREE.BoxGeometry(beamW, beamH, 0.8), [solid(), solid(), solid(), solid(), face, solid()])
  beam.position.set(0, height, 0)
  g.add(beam) // không đổ bóng: bảng trong suốt khi camera ở gần
  if (portal) {
    const pm = new THREE.MeshBasicMaterial({ color: 0x7fdcff, transparent: true, opacity: 0.25, side: THREE.DoubleSide, depthWrite: false })
    const plane = new THREE.Mesh(new THREE.PlaneGeometry(half * 2 - 1, height - 0.2), pm)
    plane.position.set(0, (height - 0.2) / 2 + 0.1, 0)
    g.add(plane)
    g.userData.portal = pm
  }

  // ---- trang trí Noel: tuyết đọng, dây lá thông có đèn, mũ ông già Noel, vòng hoa, quà, kẹo gậy, thông ----
  const cap = snowCap(beamW + 0.5, 1.1, 0.3)
  cap.position.set(0, height + beamH / 2 + 0.05, 0)
  decor.add(cap)
  ;[-1, 1].forEach(s => {
    const pc = snowCap(1.3, 1.3, 0.2)
    pc.position.set(s * half, height + beamH / 2 + 0.05, 0)
    decor.add(pc)
    const w = wreath(0.55)
    w.position.set(s * half, height * 0.52, 0.55)
    decor.add(w)
    const gifts = giftStack()
    gifts.scale.setScalar(1.25)
    gifts.position.set(s * (half + 1.5), 0, 0.9)
    decor.add(gifts)
    const cane = candyCane(1.5)
    cane.position.set(s * (half + 2.4), 0, 1.1)
    decor.add(cane)
    const tree = xmasTree(2.6)
    tree.position.set(s * (half + 3.4), 0, 0.2)
    decor.add(tree)
  })
  const gl = garland(beamW - 0.8, 0.6)
  gl.group.position.set(0, height - beamH / 2 + 0.1, 0.5)
  decor.add(gl.group)
  gl.bulbs.forEach(([x, y, zz]) => gateBulbs.push({ x, y: height - beamH / 2 + 0.1 + y, z: z + 0.5 + zz }))
  const hat = santaHat(2.4)
  hat.position.set(-beamW / 2 + 1.3, height + beamH / 2 + 0.55, 0.2)
  hat.rotation.set(0, 0, 0.35)
  decor.add(hat)

  optimize(decor, { flatten: true })
  g.position.z = z
  g.userData.setSubtitle = text => {
    if (text === subtitle) return
    subtitle = text
    paint()
    tex.needsUpdate = true
  }
  scene.add(g)
  gates.push({ z, mats, decor })
  return g
}

// cổng chào kiểu vòm bóng bay Giáng sinh (gate.js); biển phụ đề hiện số quán / mở / đóng (cập nhật trong renderSub)
const balloonGate = createBalloonGate({ half: 12.5, subtitle: 'Đang tải quán...' })
balloonGate.group.position.z = START_GATE_Z
scene.add(balloonGate.group)
gates.push({ z: START_GATE_Z, mats: balloonGate.mats, decor: balloonGate.decor })
balloonGate.bulbs.forEach(([x, y, zz]) => gateBulbs.push({ x, y, z: START_GATE_Z + zz }))
const startGate = { userData: { setSubtitle: balloonGate.setSubtitle } }
// cổng "xem thêm": màu ShopeeFood (cam) + phong cách Noel
const moreGate = buildGate({ z: MORE_GATE_Z, half: 6.8, height: 5.0, title: 'ShopeeFood', subtitle: '🎁 Xem thêm quán · đi qua cổng để mở app', color: 0xee4d2d, trim: 0xfff1d6, stripe: '#ee4d2d', portal: true })

function updateGates() {
  for (const gate of gates) {
    const d = camera.position.z - gate.z
    const o = d > -3 && d < 18 ? THREE.MathUtils.clamp((d - 9) / 8, 0, 1) : 1
    for (const m of gate.mats) {
      m.opacity = o
      m.visible = o > 0.02
    }
    gate.decor.visible = o > 0.3
  }
}

// ---------- trang trí Noel dọc phố ----------
const decorGroups = [] // ẩn khi ở xa để giảm số draw call
const CROSS_STRING_Y = 10.2 // đủ cao để dây đèn nằm trên camera và trên đường bay của xe Noel

function placeStreetDecor() {
  const pairs = 19
  for (let p = 0; p < pairs - 1; p++) {
    const z = START_Z - p * PAIR_SPACING - PAIR_SPACING / 2
    ;[-1, 1].forEach((side, si) => {
      // vật nhỏ nằm ở khe giữa hai quầy, sát mép lối đi (thấp hơn quầy để không che)
      const g = new THREE.Group()
      g.position.set(side * 6.7, 0, z)
      const kind = (p * 2 + si) % 4
      if (kind === 0) g.add(xmasTree(1.9))
      else if (kind === 1) {
        const gs = giftStack()
        gs.scale.setScalar(0.8)
        g.add(gs)
      } else if (kind === 2) {
        const c1 = candyCane(1.3)
        const c2 = candyCane(0.95)
        c1.position.x = -0.25
        c2.position.set(0.25, 0, 0.3)
        g.add(c1, c2)
      } else g.add(snowman())
      optimize(g, { flatten: true })
      scene.add(g)
      decorGroups.push(g)
    })
    // hàng thông lớn phía sau quầy (cách một khe), có đèn nháy
    if (p % 2 === 0)
      [-1, 1].forEach(side => {
        const local = []
        const tree = xmasTree(4.4, local)
        optimize(tree, { flatten: true })
        tree.position.set(side * 14.4, 0, z)
        scene.add(tree)
        decorGroups.push(tree)
        local.forEach(([x, y, zz]) => gateBulbs.push({ x: tree.position.x + x, y, z: tree.position.z + zz }))
      })
  }
  // dây đèn giăng ngang phố, cao hơn camera nên không che tầm nhìn
  for (let p = 1; p < pairs; p += 3) {
    const z0 = START_Z - p * PAIR_SPACING
    const gl = garland(2 * (STREET_X + 3.6), 1.2)
    optimize(gl.group, { flatten: true })
    gl.group.position.set(0, CROSS_STRING_Y, z0)
    scene.add(gl.group)
    decorGroups.push(gl.group)
    gl.bulbs.forEach(([x, y, zz]) => gateBulbs.push({ x, y: CROSS_STRING_Y + y, z: z0 + zz }))
    ;[-1, 1].forEach(side => {
      const pm = stripedMaterial(Math.round(CROSS_STRING_Y / 0.9))
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, CROSS_STRING_Y, 8), pm)
      pole.position.set(side * (STREET_X + 3.6), CROSS_STRING_Y / 2, z0)
      pole.castShadow = true
      scene.add(pole)
      decorGroups.push(pole)
    })
  }
}
placeStreetDecor()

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

// số ngẫu nhiên cố định theo hạt giống (để mỗi quán luôn có cùng người bán)
const seededRandom = n => {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453
  return x - Math.floor(x)
}
const lighten = (c, k = 0.45) => '#' + new THREE.Color(c).lerp(new THREE.Color(0xffffff), k).getHexString()

// imageRight: quán ở hàng bên trái thì ảnh nằm bên phải biển (đầu biển phía xa người chơi), chữ ở đầu gần nên dễ đọc hơn
function drawSign(g, w, h, shop, color, img, imageRight = false) {
  g.clearRect(0, 0, w, h)
  g.fillStyle = hex(color)
  g.fillRect(0, 0, w, h)
  g.fillStyle = '#fffaf0'
  g.beginPath()
  g.roundRect(16, 16, w - 32, h - 32, 34)
  g.fill()
  // viền neon phát sáng
  g.save()
  g.strokeStyle = lighten(color, 0.55)
  g.shadowColor = lighten(color, 0.3)
  g.shadowBlur = 26
  g.lineWidth = 10
  g.beginPath()
  g.roundRect(12, 12, w - 24, h - 24, 36)
  g.stroke()
  g.stroke()
  g.restore()
  // ảnh quán (hình vuông bo góc)
  const ps = h - 64
  const px = imageRight ? w - 32 - ps : 32
  const py = 32
  g.save()
  g.beginPath()
  g.roundRect(px, py, ps, ps, 26)
  g.clip()
  if (img) g.drawImage(img, px, py, ps, ps)
  else {
    g.fillStyle = hex(color)
    g.globalAlpha = 0.35
    g.fillRect(px, py, ps, ps)
  }
  g.restore()
  // số thứ tự ưu tiên
  g.fillStyle = hex(color)
  g.beginPath()
  g.arc(px + 14, py + 14, 44, 0, Math.PI * 2)
  g.fill()
  g.strokeStyle = '#fff'
  g.lineWidth = 5
  g.stroke()
  g.fillStyle = '#fff'
  g.textAlign = 'center'
  g.textBaseline = 'middle'
  g.font = `bold ${shop.rank > 99 ? 30 : 38}px system-ui, sans-serif`
  g.fillText(`#${shop.rank}`, px + 14, py + 16)
  // tên (to, tối đa 2 dòng) + loại món
  const tx = imageRight ? 48 : px + ps + 36
  const textW = imageRight ? px - 36 - tx : w - tx - 40
  g.textAlign = 'left'
  g.fillStyle = '#2f2118'
  g.font = 'bold 76px system-ui, sans-serif'
  wrapText(g, shop.name.split(' - ')[0], tx, 104, textW, 82, 2)
  g.fillStyle = '#7a5d4a'
  g.font = '46px system-ui, sans-serif'
  g.fillText(shop.typeLabel, tx, h - 62)
}

let pendingSigns = 0 // số ảnh biển hiệu đang tải (màn hình chờ đợi các biển gần nhất tải xong)
function signTexture(shop, color, imageRight) {
  const c = document.createElement('canvas')
  c.width = 1000
  c.height = 320
  const g = c.getContext('2d')
  drawSign(g, 1000, 320, shop, color, null, imageRight)
  const tex = new THREE.CanvasTexture(c)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = 4
  if (shop.image) {
    const img = new Image()
    img.crossOrigin = 'anonymous'
    img.referrerPolicy = 'no-referrer'
    pendingSigns++
    img.onload = () => {
      drawSign(g, 1000, 320, shop, color, img, imageRight)
      tex.needsUpdate = true
      pendingSigns--
    }
    img.onerror = () => pendingSigns--
    img.src = imgUrl(shop.image, 200)
  }
  return tex
}

function awningTexture(c1, c2) {
  return canvasTexture(256, 64, (g, w, h) => {
    for (let i = 0; i < 8; i++) {
      g.fillStyle = i % 2 ? hex(c2) : hex(c1)
      g.fillRect((i * w) / 8, 0, w / 8, h)
    }
  })
}

let _haloTex = null
function haloTexture() {
  if (!_haloTex) {
    _haloTex = canvasTexture(128, 64, (g, w, h) => {
      const grad = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2)
      grad.addColorStop(0, 'rgba(255,255,255,0.95)')
      grad.addColorStop(0.45, 'rgba(255,255,255,0.45)')
      grad.addColorStop(1, 'rgba(255,255,255,0)')
      g.fillStyle = grad
      g.fillRect(0, 0, w, h)
    })
  }
  return _haloTex
}

// bảng "ĐÓNG CỬA" treo trước quầy
function closedSign(openTime) {
  const pivot = new THREE.Group()
  pivot.position.set(0, 2.3, 2.62)
  pivot.scale.setScalar(1.25)
  const tex = canvasTexture(512, 256, (g, w, h) => {
    g.fillStyle = '#b71c1c'
    g.fillRect(0, 0, w, h)
    g.strokeStyle = '#fff'
    g.lineWidth = 8
    g.setLineDash([22, 14])
    g.strokeRect(14, 14, w - 28, h - 28)
    g.setLineDash([])
    g.fillStyle = '#fff'
    g.textAlign = 'center'
    g.textBaseline = 'middle'
    g.font = 'bold 92px system-ui, sans-serif'
    g.fillText('ĐÓNG CỬA', w / 2, openTime ? 100 : 128)
    if (openTime) {
      g.font = '48px system-ui, sans-serif'
      g.fillText(`Mở lại ${openTime}`, w / 2, 192)
    }
  })
  const m = new THREE.MeshBasicMaterial({ map: tex })
  const board = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.95, 0.06), m)
  board.position.y = -0.6
  board.castShadow = true
  const stringMat = std(0x5d4037)
  ;[-0.7, 0.7].forEach(x => {
    const s = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.4, 6), stringMat)
    s.position.set(x, -0.12, 0)
    pivot.add(s)
  })
  pivot.add(board)
  return pivot
}

function buildStall(shop) {
  const jolli = shop.brand === 'jollibee'
  const color = jolli ? 0xe3151d : TYPE_COLORS[shop.type] ?? 0x888888
  const accent = jolli ? 0xffc400 : 0xffffff
  const group = new THREE.Group()

  const body = new THREE.Mesh(new THREE.BoxGeometry(4.4, 2.4, 1.4), std(0xfff3e0)) // thân quầy mỏng hơn để có chỗ cho người bán đứng sau quầy
  body.position.set(0, 1.2, -0.5)
  const counter = new THREE.Mesh(new THREE.BoxGeometry(4.6, 0.3, 1.1), std(0xd7a86e))
  counter.position.set(0, 1.0, 1.7)
  const counterFront = new THREE.Mesh(new THREE.BoxGeometry(4.6, 0.9, 0.2), std(color))
  counterFront.position.set(0, 0.55, 2.2)
  const awning = new THREE.Mesh(new THREE.BoxGeometry(4.8, 0.14, 2.6), new THREE.MeshStandardMaterial({ map: awningTexture(color, accent), roughness: 0.9 }))
  awning.position.set(0, 2.65, 1.2)
  awning.rotation.x = 0.28

  // bảng tên: texture tạo khi lại gần để tiết kiệm bộ nhớ
  const signMats = [0, 1, 2, 3, 4, 5].map(k => (k === 4 ? new THREE.MeshBasicMaterial({ color }) : std(color)))
  const sign = new THREE.Mesh(new THREE.BoxGeometry(SIGN_W, SIGN_H, 0.2), signMats)
  sign.position.set(0, SIGN_CY, 0.2)
  sign.rotation.x = SIGN_TILT

  // mô hình món trên nóc + món nhỏ trên quầy
  const prop = buildProp(shop.type, shop.brand)
  prop.scale.setScalar(1.55)
  prop.position.set(0, SIGN_CY + SIGN_H / 2 + 0.12, 0.05)
  const mini = buildProp(shop.type, shop.brand)
  mini.scale.setScalar(0.5)
  mini.position.set(1.4, 1.15, 1.75)

  // quầng sáng sau bảng hiệu (như biển đèn ban đêm)
  const halo = new THREE.Mesh(
    new THREE.PlaneGeometry(SIGN_W * 1.45, SIGN_H * 2.2),
    new THREE.MeshBasicMaterial({ map: haloTexture(), color: new THREE.Color(color).lerp(new THREE.Color(0xffffff), 0.35), transparent: true, opacity: 0.6, blending: THREE.AdditiveBlending, depthWrite: false }),
  )
  halo.position.set(0, SIGN_CY, 0.04)
  halo.rotation.x = SIGN_TILT

  // tuyết đọng trên mái hiên và bảng hiệu
  const awnSnow = snowCap(4.1, 1.7, 0.07)
  awnSnow.position.set(0, 2.76, 1.0)
  awnSnow.rotation.x = 0.28
  const signSnow = snowCap(SIGN_W * 0.9, 0.42, 0.07)
  signSnow.position.set(0, SIGN_CY + (SIGN_H / 2) * Math.cos(SIGN_TILT) + 0.02, 0.2 + (SIGN_H / 2) * Math.sin(SIGN_TILT))
  signSnow.rotation.x = SIGN_TILT

  halo.visible = !themeDay
  halo.userData.keep = true // quầng sáng đổi độ sáng theo thời gian, không gộp
  group.add(body, counter, counterFront, awning, sign, halo, prop, mini, awnSnow, signSnow)
  ;[body, counter, counterFront, awning, sign].forEach(o => {
    o.castShadow = true
    o.receiveShadow = true
  })

  optimize(group, { flatten: true })
  const i = shop.rank - 1
  const left = i % 2 === 0
  const pair = Math.floor(i / 2)
  group.position.set(left ? -STREET_X : STREET_X, 0, START_Z - pair * PAIR_SPACING)
  group.rotation.y = left ? Math.PI / 2 - STALL_TURN : -Math.PI / 2 + STALL_TURN
  // người bán hàng: nam / nữ ngẫu nhiên (cố định theo thứ hạng quán), đứng sau quầy nhìn ra phố
  const seller = createSeller({ female: seededRandom(shop.rank * 7 + 3) < 0.5, apron: color, seed: shop.rank })
  seller.root.position.set((seededRandom(shop.rank * 13 + 5) - 0.5) * 1.6, 0, 0.78)
  seller.root.rotation.y = (seededRandom(shop.rank * 17 + 1) - 0.5) * 0.3
  group.add(seller.root)
  scene.add(group)
  stalls.push({ shop, group, color, sign, halo, seller, left, signLoaded: false, status: null, closed: null })
}

function loadSign(stall) {
  stall.signLoaded = true
  stall.sign.material[4] = new THREE.MeshBasicMaterial({ map: signTexture(stall.shop, stall.color, stall.left) })
  dimSign(stall)
}

// quán đóng cửa: bảng tên tối đi (đèn không bật)
function dimSign(stall) {
  stall.sign.material[4].color.setScalar(stall.closed ? (themeDay ? 0.55 : 0.16) : themeDay ? 1 : 1.1)
  stall.halo.visible = !stall.closed && !themeDay
}

// áp trạng thái mở cửa: quán đóng thì treo bảng đóng cửa
function applyStatuses(map, info) {
  statusInfo = info
  for (const stall of stalls) {
    const st = map.get(stall.shop.rank) ?? null
    stall.status = st
    const wantClosed = st && !st.isOpen
    if (wantClosed && !stall.closed) {
      stall.closed = closedSign(st.openTime)
      stall.group.add(stall.closed)
    } else if (!wantClosed && stall.closed) {
      stall.group.remove(stall.closed)
      stall.closed = null
    } else if (wantClosed && stall.closed && stall.closed.userData.openTime !== st.openTime) {
      stall.group.remove(stall.closed)
      stall.closed = closedSign(st.openTime)
      stall.group.add(stall.closed)
    }
    if (stall.closed) stall.closed.userData.openTime = st.openTime
    dimSign(stall)
  }
  picker?.refresh()
  stalls.forEach(st => {
    const dot = document.querySelector(`[data-dot="${st.shop.rank}"]`)
    if (dot) dot.className = `dot ${st.status ? (st.status.isOpen ? 'on' : 'off') : ''}`
  })
  if (activeKey?.startsWith('shop-')) activeKey = null // vẽ lại panel quán nếu đang mở (không đụng panel cổng)
  renderSub()
}

let statusInfo = null
let shopCount = 0
function renderSub() {
  const known = stalls.filter(s => s.status)
  const closed = known.filter(s => !s.status.isOpen).length
  const base = `${shopCount} quán`
  startGate.userData.setSubtitle(statusInfo && known.length ? `${base} · ${known.length - closed} mở · ${closed} đóng` : base)
}

// ---------- đèn trang trí nhấp nháy ----------
const STALL_BULBS = (() => {
  const pts = []
  for (let i = 0; i < 7; i++) pts.push([-2.3 + (i * 4.6) / 6, 2.24, 2.5]) // mép mái hiên
  // viền bảng tên: toạ độ trong hệ của bảng (đã xoay nghiêng quanh tâm)
  const onSign = (x, y) => {
    const v = new THREE.Vector3(x, y, 0.13).applyAxisAngle(new THREE.Vector3(1, 0, 0), SIGN_TILT)
    return [v.x, SIGN_CY + v.y, 0.2 + v.z]
  }
  for (let i = 0; i < 11; i++) {
    const x = -SIGN_W / 2 + 0.25 + (i * (SIGN_W - 0.5)) / 10
    pts.push(onSign(x, SIGN_H / 2 - 0.05), onSign(x, -SIGN_H / 2 + 0.05)) // viền trên và dưới
  }
  ;[-1, 1].forEach(sx => [-0.28, 0.28].forEach(k => pts.push(onSign(sx * (SIGN_W / 2 - 0.05), k * SIGN_H))))
  return pts
})()
const CLOSED_LAMPS = [[-1.3, 1.2, 2.75], [1.3, 1.2, 2.75], [-1.3, 2.15, 2.75], [1.3, 2.15, 2.75]] // 4 đèn đỏ quanh bảng đóng cửa

const WARM = new THREE.Color(0xfff0c4)
const PINK = new THREE.Color(0xff8fc8)
const CYAN = new THREE.Color(0x7fe0ff)
const RED = new THREE.Color(0xff3535)
const NOEL_LIGHTS = [new THREE.Color(0xff3b3b), new THREE.Color(0x3bff7a), new THREE.Color(0xffd23b), new THREE.Color(0xfff6e0)]
let bulbs = []
let bulbMesh = null
let bulbGlow = null
let glowColors = null
let glowAttr = null

function glowSprite() {
  const c = document.createElement('canvas')
  c.width = c.height = 64
  const g = c.getContext('2d')
  const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32)
  grad.addColorStop(0, 'rgba(255,255,255,1)')
  grad.addColorStop(0.3, 'rgba(255,255,255,0.35)')
  grad.addColorStop(1, 'rgba(255,255,255,0)')
  g.fillStyle = grad
  g.fillRect(0, 0, 64, 64)
  return new THREE.CanvasTexture(c)
}

function initBulbs() {
  bulbs = []
  const v = new THREE.Vector3()
  for (const stall of stalls) {
    stall.group.updateMatrixWorld(true)
    const light = new THREE.Color(stall.color).lerp(new THREE.Color(0xffffff), 0.3)
    stall.palette = [WARM, light, PINK, CYAN]
    STALL_BULBS.forEach((p, i) => bulbs.push({ pos: stall.group.localToWorld(v.set(...p)).clone(), owner: stall, i, kind: 'bulb' }))
    CLOSED_LAMPS.forEach((p, i) => bulbs.push({ pos: stall.group.localToWorld(v.set(...p)).clone(), owner: stall, i, kind: 'lamp' }))
  }
  gateBulbs.forEach((p, i) => bulbs.push({ pos: new THREE.Vector3(p.x, p.y, p.z), owner: null, i, kind: 'gate' }))

  const n = bulbs.length
  bulbMesh = new THREE.InstancedMesh(new THREE.SphereGeometry(0.08, 6, 4), new THREE.MeshBasicMaterial({ color: 0xffffff }), n)
  bulbMesh.frustumCulled = false
  const m = new THREE.Matrix4()
  bulbs.forEach((b, k) => bulbMesh.setMatrixAt(k, m.setPosition(b.pos)))
  bulbMesh.setColorAt(0, new THREE.Color(0))
  scene.add(bulbMesh)

  const geo = new THREE.BufferGeometry()
  const positions = new Float32Array(n * 3)
  bulbs.forEach((b, k) => b.pos.toArray(positions, k * 3))
  glowColors = new Float32Array(n * 3)
  glowAttr = new THREE.BufferAttribute(glowColors, 3)
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3))
  geo.setAttribute('color', glowAttr)
  const glow = new THREE.Points(
    geo,
    clampPointSize(new THREE.PointsMaterial({ size: 1.0, map: glowSprite(), vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, sizeAttenuation: true }), IS_MOBILE ? 40 : 80), // chặn quầng sáng phóng quá to khi lại gần (tốn fill-rate)
  )
  glow.frustumCulled = false
  bulbGlow = glow
  glow.visible = !themeDay
  scene.add(glow)
}

const _c = new THREE.Color()
function bulbColor(b, t, out) {
  const owner = b.owner
  if (b.kind === 'gate') {
    const k = (b.i + Math.floor(t * 2.5)) % 4
    return out.copy(NOEL_LIGHTS[k]).multiplyScalar(0.35 + 0.65 * (0.5 + 0.5 * Math.sin(t * 4 + b.i * 0.9)))
  }
  if (owner.closed) {
    // quán đóng cửa: tắt hết đèn, chỉ giữ 4 đèn đỏ quanh bảng đóng cửa
    if (b.kind === 'lamp') return out.copy(RED).multiplyScalar(0.85 + 0.15 * Math.sin(t * 2 + b.i))
    return out.setScalar(0)
  }
  if (b.kind === 'lamp') return out.setScalar(0)
  const pal = owner.palette
  const i = b.i
  switch (owner.shop.rank % 4) {
    case 0: // đèn chạy
      return out.copy(pal[i % 2 ? 1 : 0]).multiplyScalar((((Math.floor(t * 5) - i) % 4) + 4) % 4 < 2 ? 1 : 0.14)
    case 1: // đổi màu xen kẽ
      return out.copy((i + Math.floor(t * 2)) % 2 ? pal[1] : pal[0])
    case 2: // nhấp nháy lấp lánh
      return out.copy(i % 3 ? pal[0] : pal[2]).multiplyScalar(0.3 + 0.7 * Math.max(0, Math.sin(t * (2 + (i % 5) * 0.7) + i * 1.7)))
    default: // sóng sáng
      return out.copy(pal[(i + Math.floor(t)) % 4]).multiplyScalar(0.5 + 0.5 * Math.sin(t * 3 - i * 0.5))
  }
}

function updateBulbs(t) {
  if (!bulbMesh) return
  const arr = bulbMesh.instanceColor.array
  for (let k = 0; k < bulbs.length; k++) {
    bulbColor(bulbs[k], t, _c)
    glowColors[k * 3] = _c.r
    glowColors[k * 3 + 1] = _c.g
    glowColors[k * 3 + 2] = _c.b
    arr[k * 3] = Math.max(_c.r, 0.2) // bóng tắt vẫn thấy mờ mờ, không đen
    arr[k * 3 + 1] = Math.max(_c.g, 0.2)
    arr[k * 3 + 2] = Math.max(_c.b, 0.22)
  }
  bulbMesh.instanceColor.needsUpdate = true
  glowAttr.needsUpdate = true
}

// vài đèn thật gán cho các quầy đang mở gần nhân vật nhất
const _lp = new THREE.Vector3()
function updateLightPool() {
  if (themeDay) {
    lightPool.forEach(l => (l.intensity = 0))
    return
  }
  const cands = stalls
    .filter(s => !s.closed && Math.abs(s.group.position.z - hero.position.z) < 22)
    .map(s => ({ s, d: s.group.position.distanceToSquared(hero.position) }))
    .sort((a, b) => a.d - b.d)
    .slice(0, lightPool.length)
  lightPool.forEach((light, i) => {
    const c = cands[i]
    if (!c) {
      light.intensity = 0
      return
    }
    c.s.group.localToWorld(_lp.set(0, 2.0, 2.4))
    light.position.copy(_lp)
    light.color.set(c.s.palette?.[1] ?? 0xffc27a).lerp(WARM, 0.6)
    light.intensity = 26
  })
}

// ---------- character & cats ----------
const heroRig = createHero()
const hero = heroRig.root
hero.position.set(0, 0, SPAWN_Z)
const heroTag = nameTag('vk iu mimi 😘', { width: 1.55, fontSize: 34 })
heroTag.position.y = 2.6
hero.add(heroTag)
scene.add(hero)

let ctrl3d = null // bảng điều khiển 3D ở lâu đài
let dressName = localStorage.getItem('dress') === 'ice' ? 'ice' : 'pink'
function applyDress() {
  heroRig.setDress(dressName)
  ctrl3d?.redraw()
}
function toggleDress() {
  dressName = dressName === 'pink' ? 'ice' : 'pink'
  localStorage.setItem('dress', dressName)
  applyDress()
}
applyDress()

const CAT_OFFSETS = [[-1.0, -1.7], [1.0, -1.8], [-1.9, -3.0], [1.9, -3.2], [-0.6, -4.0], [0.8, -4.3]]
const cats = CAT_STYLES.map((style, i) => {
  const rig = createCat(style)
  rig.root.position.set(-CAT_OFFSETS[i][0], 0, SPAWN_Z - CAT_OFFSETS[i][1]) // phía sau nhân vật (nhân vật đang quay mặt về -z)
  scene.add(rig.root)
  return { rig, offset: CAT_OFFSETS[i], phase: i * 1.3, facing: 0 }
})

// "ck iu mimi 😘": shipper ShopeeFood chạy theo nhân vật chính
const ckRig = createCk()
const CK_OFFSET = [3.0, 0.5]
ckRig.root.position.set(-CK_OFFSET[0], 0, SPAWN_Z - CK_OFFSET[1])
scene.add(ckRig.root)
const ck = { rig: ckRig, phase: 0, facing: 0 }

// pet thằn lằn (iguana xanh lá) chạy theo nhân vật chính, ở phía đối diện ck
const iguanaRig = createIguana()
const IGUANA_OFFSET = [-2.7, 0.9]
iguanaRig.root.position.set(-IGUANA_OFFSET[0], 0, SPAWN_Z - IGUANA_OFFSET[1])
scene.add(iguanaRig.root)
const iguana = { rig: iguanaRig, phase: 0, facing: 0 }

// ---------- input ----------
// Máy tính: WASD / mũi tên để đi, nhấn giữ chuột trái và kéo để xoay góc nhìn, cuộn chuột / pinch trackpad để zoom.
// Điện thoại: nửa trái màn hình vuốt để chạy (vuốt xa hơn = chạy nhanh), nửa phải vuốt để xoay góc nhìn,
// hai ngón chụm / bung để zoom.
const keys = new Set()
const KEYMAP = { w: 'up', arrowup: 'up', s: 'down', arrowdown: 'down', a: 'left', arrowleft: 'left', d: 'right', arrowright: 'right' }
window.addEventListener('keydown', e => {
  const k = KEYMAP[e.key.toLowerCase()]
  if (k) {
    keys.add(k)
    e.preventDefault()
  }
  if (e.key === 'Shift') keys.add('shift')
})
window.addEventListener('keyup', e => {
  keys.delete(KEYMAP[e.key.toLowerCase()])
  if (e.key === 'Shift') keys.delete('shift')
})
window.addEventListener('blur', () => keys.clear())
$('hint').textContent = IS_MOBILE
  ? '👈 Vuốt nửa trái để chạy (vuốt xa = chạy nhanh ⚡) · 👉 vuốt nửa phải để xoay góc nhìn · 2 ngón để zoom · Bảng điều khiển ở Disneyland 🏰'
  : 'WASD / mũi tên để đi (giữ lâu hoặc Shift = chạy nhanh ⚡) · kéo chuột để xoay góc nhìn · cuộn chuột để zoom · Bảng điều khiển ở Disneyland 🏰'

// ---- điện thoại: chơi ngang ----
// PWA đã cài thì manifest đã khoá ngang. Trên tab trình duyệt (Android Chrome): ở lần chạm đầu tiên thử khoá hướng ngang,
// nếu chưa được thì vào toàn màn hình rồi khoá (API yêu cầu toàn màn hình). iPhone không cho khoá hướng nên dùng màn hình nhắc xoay ngang (#rotate).
if (IS_MOBILE) {
  const lockLandscape = () => screen.orientation?.lock?.('landscape').then(() => true, () => false) ?? Promise.resolve(false)
  const tryLock = async () => {
    if (await lockLandscape()) return
    const el = document.documentElement
    if (!document.fullscreenElement && el.requestFullscreen) {
      try {
        await el.requestFullscreen({ navigationUI: 'hide' })
        await lockLandscape()
      } catch {}
    }
  }
  const onFirstTap = () => {
    window.removeEventListener('pointerup', onFirstTap)
    tryLock()
  }
  window.addEventListener('pointerup', onFirstTap)
  $('rotate-skip').addEventListener('click', () => document.body.classList.add('allow-portrait'))
}

// ---- góc nhìn + zoom ----
let camHeading = Math.PI // hướng camera nhìn (0 = về phía +z, π = về phía -z, đi vào phố)
let camElev = CAM_ELEV0 // góc ngẩng của camera: lớn = nhìn từ trên cao xuống
let zoom = 1
let zoomTarget = 1
const wrapAngle = a => Math.atan2(Math.sin(a), Math.cos(a))
// kéo sang phải = nhìn sang phải; kéo xuống = nhìn xuống (camera nâng lên)
function lookBy(dx, dy) {
  camHeading = wrapAngle(camHeading - dx * LOOK_SENS)
  camElev = THREE.MathUtils.clamp(camElev + dy * LOOK_SENS * 0.8, CAM_ELEV_MIN, CAM_ELEV_MAX)
}
// chỉ cho zoom khi đứng yên: đang chạy (phím hoặc cần vuốt) thì bỏ qua mọi thao tác zoom, kể cả lúc đang xoay góc nhìn
const isMoving = () => keys.has('up') || keys.has('down') || keys.has('left') || keys.has('right') || Math.hypot(joy.x, joy.y) > 0.1
const zoomBy = factor => {
  if (isMoving()) return
  zoomTarget = THREE.MathUtils.clamp(zoomTarget * factor, ZOOM_MIN, ZOOM_MAX)
}
// cuộn chuột, hai ngón trên trackpad, pinch trên trackpad (Chrome/Edge/Firefox gửi wheel kèm ctrlKey)
window.addEventListener(
  'wheel',
  e => {
    if (e.target.closest?.('#list, #rand')) return // danh sách / hộp random tự cuộn
    e.preventDefault()
    const unit = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? 400 : 1
    zoomBy(Math.exp(e.deltaY * unit * (e.ctrlKey ? 0.012 : 0.0013)))
  },
  { passive: false },
)
// pinch trên trackpad của Safari
let gestureBase = 1
let gestureOn = false
window.addEventListener('gesturestart', e => {
  e.preventDefault()
  gestureOn = !pinch && !isMoving()
  gestureBase = zoomTarget
})
window.addEventListener('gesturechange', e => {
  e.preventDefault()
  if (gestureOn && e.scale && !isMoving()) zoomTarget = THREE.MathUtils.clamp(gestureBase / e.scale, ZOOM_MIN, ZOOM_MAX)
})
window.addEventListener('gestureend', e => e.preventDefault())

// ---- chạm / chuột ----
const joy = { x: 0, y: 0, sprint: false }
const SWIPE_DEAD = 10 // px: dưới ngưỡng này coi là chạm (tap)
const SWIPE_FULL = 46 // px: vuốt tới đây là chạy hết tốc độ thường
const SWIPE_SPRINT = 120 // px: vuốt xa hơn thì chạy nhanh
const PINCH_NEAR = 170 // px: hai ngón đặt gần nhau (dù khác nửa màn hình) coi ngay là zoom
const PINCH_GRACE = 350 // ms: ngón đầu mới chạm / mới nhúc nhích chưa lâu thì ngón thứ hai vẫn có thể là zoom
const DECIDE_PX = 14 // px: hai ngón khác nửa màn hình phải di chuyển tới mức này mới phân biệt được zoom hay (chạy + xoay)
const swipeEl = $('swipe')
const ptrs = new Map() // pointerId -> { x, y, x0, y0, t0, moved, moveAt, role: 'move' | 'look' | 'pinch' | 'wait' | 'none' }
let pinch = null // { ids: [a, b], d0, z0 }
let pair = null // { ids: [a, b] }: hai ngón khác nửa màn hình vừa chạm, chưa rõ là zoom hay (chạy + xoay)
let joyId = null
function resetJoy() {
  joy.x = joy.y = 0
  joy.sprint = false
  joyId = null
  swipeEl.style.display = 'none'
  swipeEl.classList.remove('sprint')
}
function startJoy(id, p) {
  joyId = id
  swipeEl.style.left = `${p.x0}px`
  swipeEl.style.top = `${p.y0}px`
  swipeEl.firstElementChild.style.transform = ''
}
function updateJoy(p, ts) {
  const dx = p.x - p.x0
  const dy = p.y - p.y0
  const len = Math.hypot(dx, dy)
  if (len > SWIPE_DEAD && !p.moved) {
    p.moved = true
    p.moveAt = ts
  }
  if (!p.moved) return
  const mag = Math.min(len / SWIPE_FULL, 1)
  joy.x = (dx / len) * mag
  joy.y = (dy / len) * mag
  joy.sprint = len >= SWIPE_SPRINT
  swipeEl.style.display = 'block'
  swipeEl.classList.toggle('sprint', joy.sprint)
  const k = Math.min(len, 38) / len
  swipeEl.firstElementChild.style.transform = `translate(${dx * k}px, ${dy * k}px)`
}
function updateLook(p, ts, dx, dy) {
  if (!p.moved) {
    if (Math.hypot(p.x - p.x0, p.y - p.y0) <= SWIPE_DEAD) return
    p.moved = true
    p.moveAt = ts
    canvas.classList.add('dragging')
    lookBy(p.x - p.x0, p.y - p.y0)
  } else lookBy(dx, dy)
}
function startPinch(aId, a, bId, b, d0) {
  a.role = b.role = 'pinch'
  a.moved = b.moved = true // không còn là chạm (tap)
  resetJoy() // zoom chỉ khi đứng yên
  pinch = { ids: [aId, bId], d0: Math.max(d0, 20), z0: zoomTarget }
}
const pinchDist = () => {
  const [a, b] = pinch.ids.map(id => ptrs.get(id))
  return Math.hypot(a.x - b.x, a.y - b.y)
}
function applyPinch() {
  if (isMoving()) return
  zoomTarget = THREE.MathUtils.clamp((pinch.z0 * pinch.d0) / Math.max(pinchDist(), 20), ZOOM_MIN, ZOOM_MAX)
  zoom = zoomTarget // bám sát ngón tay
}
function endPinch() {
  if (!pinch) return
  for (const id of pinch.ids) {
    const p = ptrs.get(id)
    if (p) p.role = 'none' // ngón còn lại không làm gì cho tới khi nhấc lên (tránh giật góc nhìn)
  }
  pinch = null
}
// Hai ngón khác nửa màn hình: zoom nếu hai ngón chủ yếu tiến lại gần / ra xa nhau dọc đường nối, còn không thì là
// ngón trái chạy + ngón phải xoay góc nhìn độc lập.
function decidePair(ts) {
  const [aId, bId] = pair.ids
  const a = ptrs.get(aId)
  const b = ptrs.get(bId)
  const dax = a.x - a.sx
  const day = a.y - a.sy
  const dbx = b.x - b.sx
  const dby = b.y - b.sy
  const total = Math.hypot(dax, day) + Math.hypot(dbx, dby)
  if (total < DECIDE_PX) return
  const ux = b.sx - a.sx
  const uy = b.sy - a.sy
  const ul = Math.hypot(ux, uy) || 1
  const along = Math.abs(((dbx - dax) * ux + (dby - day) * uy) / ul)
  pair = null
  if (along / total >= 0.5) {
    startPinch(aId, a, bId, b, Math.hypot(b.sx - a.sx, b.sy - a.sy))
    applyPinch()
    return
  }
  for (const [id, q] of [[aId, a], [bId, b]]) {
    q.role = q.zone
    if (q.role === 'move') {
      startJoy(id, q)
      updateJoy(q, ts)
    } else updateLook(q, ts, 0, 0)
  }
}
canvas.addEventListener('contextmenu', e => e.preventDefault())
canvas.addEventListener('pointerdown', e => {
  if (e.pointerType === 'mouse' && e.button !== 0) return
  canvas.setPointerCapture(e.pointerId)
  const p = { x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, sx: e.clientX, sy: e.clientY, t0: e.timeStamp, moved: false, moveAt: 0, role: 'look' }
  if (e.pointerType !== 'mouse') {
    p.role = p.zone = e.clientX < window.innerWidth / 2 ? 'move' : 'look'
    const others = [...ptrs.entries()].filter(([, o]) => o.role === 'move' || o.role === 'look')
    if (pinch || pair || others.length > 1) p.role = 'none' // ngón thứ ba trở đi bỏ qua
    else if (others.length === 1) {
      const [otherId, other] = others[0]
      const sustained = other.moved && e.timeStamp - other.moveAt > PINCH_GRACE // đã chạy / xoay một lúc: ngón mới là điều khiển thứ hai
      const sameHalf = other.zone === p.zone
      if (sustained) {
        if (sameHalf) p.role = 'none' // mỗi nửa màn hình chỉ nhận một ngón
      } else {
        // ngón đầu vừa chạm: nếu đang chạy thì dừng ngay, rồi xét ngón thứ hai là zoom hay điều khiển riêng
        if (other.role === 'move') resetJoy()
        ptrs.set(e.pointerId, p)
        const dist = Math.hypot(other.x - p.x, other.y - p.y)
        if (sameHalf || dist < PINCH_NEAR) startPinch(otherId, other, e.pointerId, p, dist)
        else {
          other.role = p.role = 'wait'
          other.sx = other.x
          other.sy = other.y
          pair = { ids: [otherId, e.pointerId] }
        }
        return
      }
    }
  }
  ptrs.set(e.pointerId, p)
  if (p.role === 'move') startJoy(e.pointerId, p)
})
canvas.addEventListener('pointermove', e => {
  const p = ptrs.get(e.pointerId)
  if (!p) return
  const dx = e.clientX - p.x
  const dy = e.clientY - p.y
  p.x = e.clientX
  p.y = e.clientY
  if (p.role === 'move') updateJoy(p, e.timeStamp)
  else if (p.role === 'look') updateLook(p, e.timeStamp, dx, dy)
  else if (p.role === 'pinch' && pinch) applyPinch()
  else if (p.role === 'wait' && pair) decidePair(e.timeStamp)
})
const pointerEnd = e => {
  const p = ptrs.get(e.pointerId)
  if (!p) return
  ptrs.delete(e.pointerId)
  if (p.role === 'pinch') endPinch()
  if (p.role === 'wait' && pair) {
    for (const id of pair.ids) {
      const q = ptrs.get(id)
      if (q) q.role = 'none'
    }
    pair = null
  }
  if (p.role === 'move' && joyId === e.pointerId) resetJoy()
  if (![...ptrs.values()].some(o => o.moved && o.role === 'look')) canvas.classList.remove('dragging')
  const wasTap = !p.moved && (p.role === 'move' || p.role === 'look') && e.timeStamp - p.t0 < 500
  if (wasTap && e.type === 'pointerup') tapAt(e.clientX, e.clientY)
}
canvas.addEventListener('pointerup', pointerEnd)
canvas.addEventListener('pointercancel', pointerEnd)
window.addEventListener('blur', () => {
  ptrs.clear()
  pinch = null
  pair = null
  resetJoy()
  canvas.classList.remove('dragging')
})

// ---------- collision & proximity ----------
function toLocal(stall, pos) {
  const dx = pos.x - stall.group.position.x
  const dz = pos.z - stall.group.position.z
  const a = -stall.group.rotation.y
  return { x: dx * Math.cos(a) + dz * Math.sin(a), z: -dx * Math.sin(a) + dz * Math.cos(a), a }
}

function pushOut(stall, pos, r = 0.4) {
  if (Math.abs(stall.group.position.z - pos.z) > 6) return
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

function avoidFountain(pos, r = FOUNTAIN_R) {
  const dx = pos.x - FOUNTAIN.x
  const dz = pos.z - FOUNTAIN.z
  const d = Math.hypot(dx, dz)
  if (d < r) {
    pos.x = FOUNTAIN.x + (dx / Math.max(d, 0.001)) * r
    pos.z = FOUNTAIN.z + (dz / Math.max(d, 0.001)) * r
  }
}

// ---------- panel ----------
let activeKey = null
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]))

function statusChip(st) {
  if (!st) return ''
  if (st.isOpen) return `<span class="chip open">Đang mở${st.closeTime ? ` · đóng lúc ${esc(st.closeTime)}` : ''}</span>`
  return `<span class="chip closed">Đóng cửa${st.openTime ? ` · mở lại ${esc(st.openTime)}` : ''}</span>`
}

// Chia sẻ link ShopeeFood sang app khác (Zalo, Messenger, Messages...); không hỗ trợ thì copy link
async function shareLink(btn) {
  const { url, title } = btn.dataset
  if (navigator.share) {
    try {
      await navigator.share({ title, text: `${title} - ShopeeFood`, url })
      return
    } catch (error) {
      if (error?.name === 'AbortError') return
    }
  }
  try {
    await navigator.clipboard.writeText(url)
    btn.textContent = 'Đã copy link'
  } catch {
    window.prompt('Copy link này để chia sẻ:', url)
  }
}

function showPanel(key, render) {
  const panel = $('panel')
  if (activeKey === key) return
  activeKey = key
  if (!key) {
    panel.style.display = 'none'
    return
  }
  panel.innerHTML = render()
  panel.style.display = 'block'
  $('hint').style.opacity = 0
  const share = $('share')
  if (share) share.onclick = () => shareLink(share)
}

const shopPanel = stall => () => {
  const shop = stall.shop
  return `
    <h2><span class="rank">#${shop.rank}</span> ${esc(shop.name)}</h2>
    <p>${esc(shop.address)}</p>
    <p><span class="tag">${esc(shop.typeLabel)}</span> ${statusChip(stall.status)}</p>
    <div class="row">
      <a class="primary" href="${esc(shop.url)}" target="_blank" rel="noopener">Mở trên ShopeeFood</a>
      <button id="share" data-url="${esc(shop.url)}" data-title="${esc(shop.name)}">Chia sẻ</button>
    </div>`
}

const morePanel = () => `
  <h2>Xem thêm quán trên ShopeeFood</h2>
  <p>Nếu app không tự mở, bấm nút bên dưới.</p>
  <div class="row"><a class="primary" href="${esc(MORE_URL)}">Mở ShopeeFood</a></div>`

// mở app ShopeeFood: điện thoại thì chuyển trang trực tiếp (window.open không có thao tác chạm sẽ bị chặn), máy tính mở tab mới
function openShopeeFood() {
  if (IS_MOBILE) window.location.href = MORE_URL
  else window.open(MORE_URL, '_blank', 'noopener')
}

// ---------- nhạc nền ----------
// tiếng hô hô hô im lặng khi người dùng đã tắt nhạc
audio.setMuted(music.userOff)
music.onChange(() => {
  audio.setMuted(music.userOff)
  ctrl3d?.redraw()
  renderSongs()
})
// trình duyệt chặn tự phát âm thanh: mở khoá WebAudio ở lần chạm / bấm phím đầu tiên (nhạc tự bắt đầu trong music.js)
const unlockAudio = () => {
  audio.unlock()
  window.removeEventListener('pointerdown', unlockAudio)
  window.removeEventListener('keydown', unlockAudio)
}
window.addEventListener('pointerdown', unlockAudio)
window.addEventListener('keydown', unlockAudio)

// danh sách bài hát (mở từ bảng điều khiển)
function renderSongs() {
  const box = $('songs')
  box.innerHTML = `<button class="songs-close" id="songs-close">Đóng ✕</button>` + music.tracks
    .map((t, i) => `<button data-i="${i}" class="${i === music.index ? 'cur' : ''}"><span class="n">${i === music.index && music.isOn() ? '🔊' : i + 1}</span><span class="t"><b>${esc(t.title)}</b><small>${esc(t.artist)}${i === 0 ? ' · mặc định' : ''}</small></span></button>`)
    .join('')
}
renderSongs()
let songsOpenedAt = 0
$('songs').addEventListener('click', e => {
  const btn = e.target.closest('button')
  if (!btn || performance.now() - songsOpenedAt < 450) return // bỏ qua cú "click ảo" của chính lần chạm vừa mở danh sách
  if (btn.id === 'songs-close') return $('songs').classList.remove('open')
  music.select(Number(btn.dataset.i))
})
function toggleSongs() {
  $('list').classList.remove('open')
  songsOpenedAt = performance.now()
  $('songs').classList.toggle('open')
}

// ---------- list ----------
function teleportTo(stall) {
  const g = stall.group
  const a = g.rotation.y
  const lz = 4.2
  hero.position.set(g.position.x + lz * Math.sin(a), 0, g.position.z + lz * Math.cos(a))
  facing = a + Math.PI // quay mặt vào quầy
  formHeading = facing
  camHeading = facing
  cats.forEach((c, i) => c.rig.root.position.set(hero.position.x + CAT_OFFSETS[i][0] * 0.5, 0, hero.position.z - 1 - i * 0.2))
  ck.rig.root.position.set(hero.position.x + 2.2, 0, hero.position.z - 1.2)
  iguana.rig.root.position.set(hero.position.x - 2.2, 0, hero.position.z - 1.2)
  snapCamera()
  $('list').classList.remove('open')
}

function buildList(shops) {
  $('list-items').innerHTML = shops
    .map(
      s => `<button data-rank="${s.rank}">
        <img src="${esc(s.image ? imgUrl(s.image, 120) : '')}" alt="" loading="lazy" referrerpolicy="no-referrer" />
        <span class="t"><span><b>#${s.rank}</b> ${esc(s.name.split(' - ')[0])}</span><small>${esc(s.typeLabel)}</small></span>
        <i class="dot" data-dot="${s.rank}"></i></button>`,
    )
    .join('')
}
$('list-items').addEventListener('click', e => {
  const btn = e.target.closest('button')
  const stall = btn && stalls[Number(btn.dataset.rank) - 1]
  if (stall) teleportTo(stall)
})
// danh sách luôn nằm dưới thanh nút (thanh nút có thể xuống dòng trên màn hình hẹp)
function toggleList(open) {
  const list = $('list')
  const top = Math.round($('hud').getBoundingClientRect().bottom + 4)
  list.style.top = `${top}px`
  list.style.maxHeight = `${Math.max(160, window.innerHeight - top - 90)}px`
  list.classList.toggle('open', open ?? !list.classList.contains('open'))
}

let picker = null
$('list-close').addEventListener('click', () => toggleList(false))

// ---------- theme sáng / tối ----------
// Mặc định: từ 6h sáng đến trước 17h chiều giờ Việt Nam là ban ngày, còn lại là ban đêm. Lựa chọn trong bảng điều khiển được ưu tiên
// nhưng chỉ có hiệu lực trong ngày (giờ VN) hôm đó, sang ngày mới tự về chế độ tự động.
const VN_OFFSET = 7 * 3600e3
const vnNow = () => new Date(Date.now() + VN_OFFSET)
const vnDate = () => vnNow().toISOString().slice(0, 10)
const DAY_START = 6 // giờ VN
const DAY_END = 17
const autoIsDay = () => {
  const h = vnNow().getUTCHours()
  return h >= DAY_START && h < DAY_END
}
function loadThemeMode() {
  try {
    const v = JSON.parse(localStorage.getItem('themePref') || 'null')
    if (v && (v.mode === 'day' || v.mode === 'night') && v.date === vnDate()) return v.mode
  } catch {}
  return 'auto'
}
let themeMode = loadThemeMode()
const wantDay = () => (themeMode === 'auto' ? autoIsDay() : themeMode === 'day')
let themeApplied = null

function applyTheme(day) {
  themeApplied = day
  themeDay = day
  scene.fog.color.set(day ? 0xe3f0fb : 0x0a1030)
  scene.fog.near = day ? 90 : 60
  scene.fog.far = day ? 300 : 240
  scene.background.set(day ? 0xdcecf9 : 0x070b22)
  hemi.color.set(day ? 0xeaf4ff : 0x9aa8f5)
  hemi.groundColor.set(day ? 0xb9c4d6 : 0x3a3450)
  hemi.intensity = day ? 1.05 : 0.85
  sun.color.set(day ? 0xfff1d8 : 0xaebcff)
  sun.intensity = day ? 1.35 : 0.9
  grass.material.color.set(day ? 0xf4f9ff : 0xd9e6f4)
  sky.setDay(day)
  snow.setDay(day)
  if (bulbGlow) bulbGlow.visible = !day
  for (const stall of stalls) {
    stall.halo.visible = !stall.closed && !day
    if (stall.signLoaded) dimSign(stall)
  }
  ctrl3d?.redraw()
}
function setThemeMode(mode) {
  themeMode = mode
  if (mode === 'auto') localStorage.removeItem('themePref')
  else localStorage.setItem('themePref', JSON.stringify({ mode, date: vnDate() }))
  if (wantDay() !== themeApplied) applyTheme(wantDay())
  else ctrl3d?.redraw()
}
let themeCheckAt = 0
function checkTheme(now) {
  if (now < themeCheckAt) return
  themeCheckAt = now + 3000
  const prev = themeMode
  themeMode = loadThemeMode() // sang ngày mới thì lựa chọn cũ hết hiệu lực
  if (wantDay() !== themeApplied) applyTheme(wantDay())
  else if (prev !== themeMode) ctrl3d?.redraw()
}

// ---------- bảng điều khiển 3D trên đỉnh Disneyland ----------
const CTRL_SHOW_DIST = 9.5
const CASTLE_TOP_Y = 4.85
ctrl3d = createControlPanel({
  anchor: new THREE.Vector3(FOUNTAIN.x, CASTLE_TOP_Y, FOUNTAIN.z),
  getState: () => ({ sound: music.isOn(), songTitle: music.track.title, dress: dressName, themeMode, themeDay }),
  actions: {
    sound: () => {
      if (!music.recentlyStarted) music.toggle() // lần chạm đầu tiên vừa bật nhạc rồi
    },
    song: arg => (arg === 'prev' ? music.prev() : arg === 'next' ? music.next() : toggleSongs()),
    dress: toggleDress,
    random: () => picker?.open(),
    list: () => {
      $('songs').classList.remove('open')
      toggleList()
    },
    theme: setThemeMode,
  },
})
scene.add(ctrl3d.group)

function goToCastle() {
  hero.position.set(FOUNTAIN.x, 0, FOUNTAIN.z + 5.5)
  facing = Math.PI // quay mặt vào lâu đài
  formHeading = facing
  camHeading = facing
  cats.forEach((c, i) => c.rig.root.position.set(hero.position.x + CAT_OFFSETS[i][0] * 0.5, 0, hero.position.z + 1 + i * 0.2))
  ck.rig.root.position.set(hero.position.x + 2.2, 0, hero.position.z + 1.2)
  iguana.rig.root.position.set(hero.position.x - 2.2, 0, hero.position.z + 1.2)
  snapCamera()
  toggleList(false)
}
$('castle-go').addEventListener('click', goToCastle)
$('reload').addEventListener('click', () => window.location.reload())

// chạm (không vuốt) vào bảng điều khiển 3D
function tapAt(x, y) {
  const id = ctrl3d.pick(x, y, camera, canvas.getBoundingClientRect())
  if (id) ctrl3d.press(id)
}

// ---------- loop ----------
const clock = new THREE.Clock()
let facing = Math.PI // hướng nhìn của nhân vật (0 = về phía +z, π = về phía -z, đi vào phố)
let formHeading = Math.PI
let walkPhase = 0
let holdTime = 0
let boost = 1
const camFocus = new THREE.Vector3() // điểm camera bám theo (nhân vật, được làm mượt)
const camWanted = new THREE.Vector3()
// vị trí camera mong muốn: quay quanh điểm bám theo theo góc nhìn (camHeading, camElev) và khoảng cách zoom;
// kéo gần lại nếu sắp ra khỏi lòng phố
function cameraWanted(out) {
  const fx = Math.sin(camHeading)
  const fz = Math.cos(camHeading)
  const r = CAM_RADIUS * zoom
  let ox = -fx * r * Math.cos(camElev)
  let oz = -fz * r * Math.cos(camElev)
  if (Math.abs(ox) > 0.01) {
    const room = CAM_X_LIMIT * Math.sign(ox) - camFocus.x // còn bao nhiêu chỗ theo chiều x
    const k = THREE.MathUtils.clamp(room / ox, 0.3, 1)
    ox *= k
    oz *= k
  }
  return out.set(camFocus.x + ox, Math.max(r * Math.sin(camElev), 0.9), camFocus.z + oz)
}
const _look = new THREE.Vector3()
function aimCamera() {
  // nhìn xa phía trước ở góc ngẩng thấp, càng nhìn từ trên cao xuống thì càng nhìn gần nhân vật (để nhân vật luôn trong khung hình)
  const ahead = 9 * THREE.MathUtils.clamp((1.25 - camElev) / (1.25 - CAM_ELEV0), 0, 1.4) * THREE.MathUtils.clamp(zoom, 0.6, 1.2)
  camera.lookAt(_look.set(camFocus.x + Math.sin(camHeading) * ahead, 2.2, camFocus.z + Math.cos(camHeading) * ahead))
}
function snapCamera() {
  camFocus.copy(hero.position)
  zoom = zoomTarget
  camera.position.copy(cameraWanted(camWanted))
  aimCamera()
}
let moreOpened = false
let wasMoving = false
let moveAngle = Math.PI // hướng chạy hiện tại trong thế giới (không phụ thuộc camera sau khi bắt đầu chạy)
let movePhi = 0
let villageAt = 0
let bulbsAt = 0
let shadowFrame = 0
const dir = new THREE.Vector3()
const tmp = new THREE.Vector3()

function updateCats(dt, t, moving) {
  const maxSpeed = SPEED * boost * 1.35 + 3
  const fx = Math.sin(formHeading)
  const fz = Math.cos(formHeading)
  for (const cat of cats) {
    const pos = cat.rig.root.position
    const tx = hero.position.x + fx * cat.offset[1] + fz * cat.offset[0]
    const tz = hero.position.z + fz * cat.offset[1] - fx * cat.offset[0]
    const dx = tx - pos.x
    const dz = tz - pos.z
    const dist = Math.hypot(dx, dz)
    if (dist > 16) {
      pos.set(tx, 0, tz)
      continue
    }
    const speed = Math.min(maxSpeed, dist * 4)
    if (dist > 0.15) {
      pos.x += (dx / dist) * speed * dt
      pos.z += (dz / dist) * speed * dt
      const want = Math.atan2(dx, dz)
      cat.facing += Math.atan2(Math.sin(want - cat.facing), Math.cos(want - cat.facing)) * Math.min(1, dt * 10)
    } else {
      const want = Math.atan2(hero.position.x - pos.x, hero.position.z - pos.z)
      cat.facing += Math.atan2(Math.sin(want - cat.facing), Math.cos(want - cat.facing)) * Math.min(1, dt * 3)
    }
    stalls.forEach(s => pushOut(s, pos, 0.3))
    pos.x = THREE.MathUtils.clamp(pos.x, -WALK_X - 0.5, WALK_X + 0.5)
    pos.z = THREE.MathUtils.clamp(pos.z, MIN_Z, MAX_Z)
    avoidFountain(pos, FOUNTAIN_R - 0.2)
    cat.phase += (speed * dt * 3.2) / Math.max(cat.rig.scale, 0.55) // bé nhỏ bước nhanh hơn
    cat.rig.root.rotation.y = cat.facing
    cat.rig.animate(cat.phase, THREE.MathUtils.clamp(speed / 4, 0, 1), t)
  }
}

function updateCk(dt, t) {
  const pos = ck.rig.root.position
  const fx = Math.sin(formHeading)
  const fz = Math.cos(formHeading)
  const tx = hero.position.x + fx * CK_OFFSET[1] + fz * CK_OFFSET[0]
  const tz = hero.position.z + fz * CK_OFFSET[1] - fx * CK_OFFSET[0]
  const dx = tx - pos.x
  const dz = tz - pos.z
  const dist = Math.hypot(dx, dz)
  if (dist > 18) {
    pos.set(tx, 0, tz)
    return
  }
  const speed = Math.min(SPEED * boost * 1.25 + 2, dist * 3.5)
  if (dist > 0.2) {
    pos.x += (dx / dist) * speed * dt
    pos.z += (dz / dist) * speed * dt
    const want = Math.atan2(dx, dz)
    ck.facing += Math.atan2(Math.sin(want - ck.facing), Math.cos(want - ck.facing)) * Math.min(1, dt * 10)
  } else {
    const want = Math.atan2(hero.position.x - pos.x, hero.position.z - pos.z)
    ck.facing += Math.atan2(Math.sin(want - ck.facing), Math.cos(want - ck.facing)) * Math.min(1, dt * 3)
  }
  stalls.forEach(s => pushOut(s, pos, 0.45))
  pos.x = THREE.MathUtils.clamp(pos.x, -WALK_X - 0.3, WALK_X + 0.3)
  pos.z = THREE.MathUtils.clamp(pos.z, MIN_Z, MAX_Z)
  avoidFountain(pos, FOUNTAIN_R)
  ck.phase += speed * dt * 1.9
  ck.rig.root.rotation.y = ck.facing
  ck.rig.animate(ck.phase, THREE.MathUtils.clamp(speed / 4, 0, 1.3) / 1.1, t)
}

function updateIguana(dt, t) {
  const pos = iguana.rig.root.position
  const fx = Math.sin(formHeading)
  const fz = Math.cos(formHeading)
  const tx = hero.position.x + fx * IGUANA_OFFSET[1] + fz * IGUANA_OFFSET[0]
  const tz = hero.position.z + fz * IGUANA_OFFSET[1] - fx * IGUANA_OFFSET[0]
  const dx = tx - pos.x
  const dz = tz - pos.z
  const dist = Math.hypot(dx, dz)
  if (dist > 18) {
    pos.set(tx, 0, tz)
    return
  }
  const speed = Math.min(SPEED * boost * 1.3 + 2.5, dist * 3.5)
  if (dist > 0.2) {
    pos.x += (dx / dist) * speed * dt
    pos.z += (dz / dist) * speed * dt
    const want = Math.atan2(dx, dz)
    iguana.facing += Math.atan2(Math.sin(want - iguana.facing), Math.cos(want - iguana.facing)) * Math.min(1, dt * 10)
  } else {
    const want = Math.atan2(hero.position.x - pos.x, hero.position.z - pos.z)
    iguana.facing += Math.atan2(Math.sin(want - iguana.facing), Math.cos(want - iguana.facing)) * Math.min(1, dt * 3)
  }
  stalls.forEach(s => pushOut(s, pos, 0.4))
  pos.x = THREE.MathUtils.clamp(pos.x, -WALK_X - 0.3, WALK_X + 0.3)
  pos.z = THREE.MathUtils.clamp(pos.z, MIN_Z, MAX_Z)
  avoidFountain(pos, FOUNTAIN_R)
  iguana.phase += speed * dt * 2.6
  iguana.rig.root.rotation.y = iguana.facing
  iguana.rig.animate(iguana.phase, THREE.MathUtils.clamp(speed / 4, 0, 1), t)
}

function tick(dt, render = true) {
  const t = clock.elapsedTime
  const ix = (keys.has('right') ? 1 : 0) - (keys.has('left') ? 1 : 0) + joy.x
  const iy = (keys.has('down') ? 1 : 0) - (keys.has('up') ? 1 : 0) + joy.y
  const inLen = Math.hypot(ix, iy)
  const mag = Math.min(inLen, 1)
  const moving = mag > 0.1
  const kbMoving = keys.has('up') || keys.has('down') || keys.has('left') || keys.has('right')
  holdTime = kbMoving ? holdTime + dt : 0
  const sprint = (kbMoving && (holdTime > BOOST_KEY_HOLD || keys.has('shift'))) || joy.sprint
  boost += ((sprint ? BOOST_MAX : 1) - boost) * Math.min(1, dt * 2.5)

  if (moving) {
    // Hướng chạy tính theo hướng nhìn của camera LÚC BẮT ĐẦU chạy (lên = tiến về phía camera đang nhìn). Sau đó chỉ
    // thay đổi khi người chơi đổi hướng bấm / vuốt (xoay theo đúng góc đổi); xoay góc nhìn không làm đổi hướng chạy.
    const phi = Math.atan2(ix, -iy) // góc của hướng bấm so với "lên" (cùng chiều kim đồng hồ là dương)
    if (!wasMoving) moveAngle = camHeading - phi
    else moveAngle -= wrapAngle(phi - movePhi)
    movePhi = phi
    dir.set(Math.sin(moveAngle), 0, Math.cos(moveAngle))
    hero.position.addScaledVector(dir, SPEED * boost * mag * dt)
    const target = Math.atan2(dir.x, dir.z)
    let diff = target - facing
    diff = Math.atan2(Math.sin(diff), Math.cos(diff))
    facing += diff * Math.min(1, dt * 12)
    walkPhase += dt * (11 + 5 * (boost - 1)) * mag
    const hd = Math.atan2(Math.sin(facing - formHeading), Math.cos(facing - formHeading))
    formHeading += hd * Math.min(1, dt * 1.6)
  }
  wasMoving = moving
  stalls.forEach(s => pushOut(s, hero.position))
  hero.position.x = THREE.MathUtils.clamp(hero.position.x, -WALK_X, WALK_X)
  hero.position.z = THREE.MathUtils.clamp(hero.position.z, MIN_Z, MAX_Z)
  avoidFountain(hero.position)

  hero.rotation.y = facing
  heroRig.animate(walkPhase, moving ? Math.min(mag * boost, 1.5) / 1.1 : 0, t)
  updateCats(dt, t, moving)
  updateCk(dt, t)
  updateIguana(dt, t)
  if (t - villageAt > 0.1) {
    villageAt = t
    villages.update(t) // ánh đèn cửa sổ / khói chậm, 10 lần/giây là đủ
  }
  castle.update(t)
  sleigh.update(dt, t, hero.position)
  // điện thoại: thu ngắn tầm vẽ (mỗi quầy ~7–16 nghìn tam giác); zoom ra xa thì nới thêm
  const farK = Math.max(0, zoom - 1) * 12
  const visDist = (IS_MOBILE ? VISIBLE_DIST_MOBILE : VISIBLE_DIST) + farK
  const sellerDist = (IS_MOBILE ? 26 : 34) + farK
  for (const d of decorGroups) d.visible = Math.abs(d.position.z - hero.position.z) < visDist - 11
  $('boost').style.opacity = boost > 1.25 ? 1 : 0

  for (const s of stalls) {
    const dz = Math.abs(s.group.position.z - hero.position.z)
    s.group.visible = dz < visDist
    s.seller.root.visible = dz < sellerDist
    if (s.seller.root.visible) s.seller.animate(t, s.shop.rank * 1.7)
    if (!s.signLoaded && dz < Math.min(SIGN_LOAD_DIST, visDist + 4)) loadSign(s)
    if (s.closed) s.closed.rotation.z = Math.sin(t * 1.4 + s.shop.rank) * 0.05
    else {
      // biển hiệu nhấp nháy nhẹ như đèn neon; vài quán chập chờn
      const flicker = s.shop.rank % 5 === 0 && Math.sin(t * 19 + s.shop.rank * 3) > 0.93 ? 0.45 : 1
      s.halo.material.opacity = (0.5 + 0.12 * Math.sin(t * 2.2 + s.shop.rank)) * flicker
    }
  }
  if (moreGate.userData.portal) moreGate.userData.portal.opacity = 0.22 + Math.sin(t * 2.5) * 0.08

  sun.target.position.set(hero.position.x, 0, hero.position.z)
  sun.position.set(hero.position.x - 14, 28, hero.position.z - 18)
  heroLight.position.set(hero.position.x, 2.6, hero.position.z + 0.8)
  heroLight.intensity = themeDay ? 0 : 9
  updateLightPool()
  if (t - bulbsAt > (themeDay ? 0.25 : IS_MOBILE ? 1 / 15 : 1 / 24)) {
    bulbsAt = t
    updateBulbs(t) // đèn nhấp nháy theo nhịp chậm: không cần tính mỗi khung hình
  }

  // camera: điểm bám theo nhân vật được làm mượt, góc nhìn / zoom đáp ứng ngay khi kéo
  camFocus.lerp(hero.position, Math.min(1, dt * (4 + boost)))
  zoom += (zoomTarget - zoom) * Math.min(1, dt * 12)
  camera.position.copy(cameraWanted(camWanted))
  aimCamera()
  camera.updateMatrixWorld()
  snow.update(dt, t, camera, renderer)
  sky.update(dt, t, camera)
  updateGates()

  // cổng "Xem thêm": đi qua thì mở ShopeeFood
  if (hero.position.z < MORE_GATE_Z - 0.8) {
    if (!moreOpened) {
      moreOpened = true
      showPanel('more', morePanel)
      setTimeout(() => {
        if (hero.position.z < MORE_GATE_Z - 0.8) openShopeeFood()
      }, 700)
    }
  } else if (hero.position.z > MORE_GATE_Z + 4) {
    moreOpened = false
  }

  const near = nearestStall(hero.position)
  const nearCastle = Math.hypot(hero.position.x - FOUNTAIN.x, hero.position.z - FOUNTAIN.z) < CTRL_SHOW_DIST
  ctrl3d.update(dt, t, camera, nearCastle)
  if (nearCastle) $('hint').style.opacity = 0
  checkTheme(performance.now())
  if (hero.position.z < MORE_GATE_Z - 0.8) showPanel('more', morePanel)
  else if (nearCastle) showPanel(null)
  else showPanel(near ? `shop-${near.shop.rank}` : null, near ? shopPanel(near) : null)

  $('progress').style.width = `${THREE.MathUtils.clamp((MAX_Z - hero.position.z) / (MAX_Z - MIN_Z), 0, 1) * 100}%`
  if (IS_MOBILE) renderer.shadowMap.needsUpdate = (shadowFrame++ & 1) === 0
  if (render) renderer.render(scene, camera)
}

let loaderDone = false
let stallsBuilt = false
let framesRendered = 0
const loadStart = performance.now()
function frame() {
  const dt = Math.min(clock.getDelta(), 0.05)
  // tắt màn hình chờ khi đã có vài khung hình đầu và các biển hiệu gần nhất đã tải xong (tối đa chờ 6 giây)
  if (!loaderDone && stallsBuilt && ++framesRendered >= 3 && (pendingSigns === 0 || performance.now() - loadStart > 6000)) {
    loaderDone = true
    loading?.done()
  }
  quality.tick(dt)
  tick(dt)
  requestAnimationFrame(frame)
}

function resize() {
  const w = window.innerWidth
  const h = window.innerHeight
  renderer.setSize(w, h, false)
  camera.aspect = w / h
  camera.fov = w < h ? 74 : IS_MOBILE ? 58 : 50 // điện thoại nằm ngang: góc rộng hơn một chút vì màn hình thấp
  camera.updateProjectionMatrix()
}
window.addEventListener('resize', resize)
resize()
snapCamera()

window.__court = { get picker() { return picker }, ctrl3d, iguana, applyTheme, setThemeMode, get camHeading() { return camHeading }, get camElev() { return camElev }, get zoom() { return zoomTarget }, lookBy, zoomBy, quality, startGate, snapCamera, get themeDay() { return themeDay }, get facing() { return facing }, castle, sleigh, audio, music, snow, decorGroups, renderer, camera, tick, sky, scene, gates, hero, stalls, cats, teleportTo, get boost() { return boost }, ck, villages, MORE_GATE_Z }

loading?.set(55, 'Đang tải danh sách quán...')
fetch('data/shops.json')
  .then(res => {
    if (!res.ok) throw new Error('Không tải được danh sách quán')
    return res.json()
  })
  .then(({ shops }) => {
    loading?.set(72, 'Đang dựng các quầy hàng...')
    shops.forEach(buildStall)
    initBulbs()
    stallsBuilt = true
    loading?.set(88, 'Đang tải biển hiệu quán...')
    shopCount = shops.length
    buildList(shops)
    picker = createRandomPicker({ stalls, imgUrl, onGo: teleportTo, onOpen: () => toggleList(false) })
    renderSub()
    return loadStatuses(shops, applyStatuses)
  })
  .catch(error => {
    startGate.userData.setSubtitle(`Lỗi: ${error.message}`)
    loading?.set(30, `Lỗi: ${error.message}. Thử tải lại trang.`)
  })

applyTheme(wantDay())
frame()
