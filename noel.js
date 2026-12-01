import * as THREE from 'three'

// Đồ trang trí Noel dựng từ khối cơ bản + tuyết rơi + sàn tuyết.
const matCache = new Map()
const mat = (color, extra = {}) => {
  const key = `${color}|${JSON.stringify(extra)}`
  if (!matCache.has(key)) matCache.set(key, new THREE.MeshStandardMaterial({ color, roughness: 0.75, ...extra }))
  return matCache.get(key)
}
const geoCache = new Map()
const geo = (key, make) => {
  if (!geoCache.has(key)) geoCache.set(key, make())
  return geoCache.get(key)
}
const SPHERE = () => geo('sphere', () => new THREE.SphereGeometry(1, 14, 10))

function add(parent, geometry, material, { x = 0, y = 0, z = 0, sx = 1, sy = 1, sz = 1, rx = 0, ry = 0, rz = 0, shadow = false } = {}) {
  const m = new THREE.Mesh(geometry, material)
  m.position.set(x, y, z)
  m.scale.set(sx, sy, sz)
  m.rotation.set(rx, ry, rz)
  m.castShadow = shadow
  parent.add(m)
  return m
}

const SNOW = 0xf4f9ff
export const NOEL_RED = 0xd62839
export const NOEL_GREEN = 0x1f7a3d
export const NOEL_GOLD = 0xffc83d

// ---- sàn tuyết ----
export function snowGroundTexture() {
  const c = document.createElement('canvas')
  c.width = c.height = 256
  const g = c.getContext('2d')
  g.fillStyle = '#eaf2fb'
  g.fillRect(0, 0, 256, 256)
  // gạch lát mờ dưới lớp tuyết
  g.fillStyle = '#dfeaf6'
  g.fillRect(0, 0, 128, 128)
  g.fillRect(128, 128, 128, 128)
  g.strokeStyle = 'rgba(160,185,215,0.45)'
  g.lineWidth = 3
  g.strokeRect(1, 1, 254, 254)
  g.beginPath()
  g.moveTo(128, 0)
  g.lineTo(128, 256)
  g.moveTo(0, 128)
  g.lineTo(256, 128)
  g.stroke()
  // vệt tuyết dày + lấp lánh
  let seed = 7
  const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296)
  for (let i = 0; i < 70; i++) {
    g.fillStyle = `rgba(255,255,255,${0.25 + rnd() * 0.3})`
    g.beginPath()
    g.ellipse(rnd() * 256, rnd() * 256, 6 + rnd() * 22, 3 + rnd() * 9, rnd() * 3, 0, Math.PI * 2)
    g.fill()
  }
  for (let i = 0; i < 90; i++) {
    g.fillStyle = 'rgba(255,255,255,0.95)'
    g.fillRect(rnd() * 256, rnd() * 256, 2, 2)
  }
  const tex = new THREE.CanvasTexture(c)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping
  tex.anisotropy = 4
  return tex
}

// ---- tuyết rơi: toạ độ thế giới, xoay vòng quanh camera ----
// Tuyết rơi: toàn bộ chuyển động tính trong vertex shader (GPU), CPU chỉ cập nhật vài uniform mỗi khung hình.
// Hạt được "cuộn" quanh một tâm trước mặt camera nên luôn có tuyết xung quanh người chơi.
export function createSnowfall(scene, { count = 2200, width = 44, depth = 70, height = 22, maxPx = 18 } = {}) {
  const c = document.createElement('canvas')
  c.width = c.height = 32
  const g = c.getContext('2d')
  const grad = g.createRadialGradient(16, 16, 0, 16, 16, 16)
  grad.addColorStop(0, 'rgba(255,255,255,1)')
  grad.addColorStop(0.5, 'rgba(255,255,255,0.7)')
  grad.addColorStop(1, 'rgba(255,255,255,0)')
  g.fillStyle = grad
  g.fillRect(0, 0, 32, 32)
  const pos = new Float32Array(count * 3)
  const attr = new Float32Array(count * 2) // x: tốc độ rơi, y: pha lắc ngang
  for (let i = 0; i < count; i++) {
    pos[i * 3] = (Math.random() - 0.5) * width
    pos[i * 3 + 1] = Math.random() * height
    pos[i * 3 + 2] = (Math.random() - 0.5) * depth
    attr[i * 2] = 0.9 + Math.random() * 1.6
    attr[i * 2 + 1] = Math.random() * 6.28
  }
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.BufferAttribute(pos, 3))
  geometry.setAttribute('aFall', new THREE.BufferAttribute(attr, 2))
  const uniforms = {
    uTime: { value: 0 },
    uCenter: { value: new THREE.Vector3() },
    uSize: { value: 0.2 },
    uScale: { value: 400 },
    uOpacity: { value: 0.95 },
    uMap: { value: new THREE.CanvasTexture(c) },
  }
  const material = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: `
      attribute vec2 aFall;
      uniform float uTime; uniform vec3 uCenter; uniform float uSize; uniform float uScale;
      const vec3 BOX = vec3(${width.toFixed(1)}, ${height.toFixed(1)}, ${depth.toFixed(1)});
      void main() {
        vec3 p = position;
        p.y = mod(p.y - aFall.x * uTime, BOX.y);
        p.x += sin(uTime * 0.7 + aFall.y) * 0.5;
        p.z += sin(uTime * 0.5 + aFall.y) * 0.4;
        p.x = mod(p.x - uCenter.x + BOX.x * 0.5, BOX.x) - BOX.x * 0.5 + uCenter.x;
        p.z = mod(p.z - uCenter.z + BOX.z * 0.5, BOX.z) - BOX.z * 0.5 + uCenter.z;
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mv;
        gl_PointSize = min(uSize * uScale / max(-mv.z, 0.1), ${maxPx.toFixed(1)});
      }`,
    fragmentShader: `
      uniform sampler2D uMap; uniform float uOpacity;
      void main() {
        vec4 t = texture2D(uMap, gl_PointCoord);
        gl_FragColor = vec4(1.0, 1.0, 1.0, t.a * uOpacity);
      }`,
    transparent: true,
    depthWrite: false,
  })
  const points = new THREE.Points(geometry, material)
  points.frustumCulled = false
  scene.add(points)
  const fwd = new THREE.Vector3()

  function update(dt, t, camera, renderer) {
    camera.getWorldDirection(fwd)
    const len = Math.hypot(fwd.x, fwd.z) || 1
    uniforms.uTime.value = t
    uniforms.uCenter.value.set(camera.position.x + (fwd.x / len) * depth * 0.35, 0, camera.position.z + (fwd.z / len) * depth * 0.35)
    // scale của PointsMaterial gốc = chiều cao khung vẽ / 2 (tính theo pixel thật)
    const h = renderer ? renderer.getDrawingBufferSize(_size).y : 800
    uniforms.uScale.value = h / 2
  }
  // ban ngày: bông nhỏ hơn, mờ hơn để không giống "chấm bi" trên nền trời xanh
  function setDay(day) {
    uniforms.uSize.value = day ? 0.13 : 0.2
    uniforms.uOpacity.value = day ? 0.8 : 0.95
  }
  return { update, setDay }
}
const _size = new THREE.Vector2()

// ---- mũ ông già Noel ----
export function santaHat(scale = 1) {
  const g = new THREE.Group()
  add(g, new THREE.TorusGeometry(0.3, 0.075, 8, 20), mat(0xffffff), { y: 0, rx: Math.PI / 2 })
  add(g, new THREE.ConeGeometry(0.31, 0.6, 16), mat(NOEL_RED), { y: 0.3, x: 0, z: 0, rz: 0 })
  const tip = add(g, SPHERE(), mat(0xffffff), { y: 0.6, x: -0.2, z: -0.1, sx: 0.1, sy: 0.1, sz: 0.1 })
  tip.position.set(-0.17, 0.52, -0.08)
  g.rotation.set(-0.2, 0, 0.12)
  g.scale.setScalar(scale)
  return g
}

// ---- mái tuyết đọng: một khối ellipsoid dẹt ----
export function snowCap(width, depth, thickness = 0.14) {
  const m = new THREE.Mesh(SPHERE(), mat(SNOW, { roughness: 0.95 }))
  m.scale.set(width / 2, thickness, depth / 2)
  return m
}

// ---- cây thông ----
export function xmasTree(height = 2.2, bulbs = null) {
  const g = new THREE.Group()
  add(g, geo('trunk', () => new THREE.CylinderGeometry(0.12, 0.16, 0.4, 8)), mat(0x6d4c41), { y: 0.2 })
  const layers = [[0.85, 0.9, 0.4], [0.65, 0.8, 0.95], [0.45, 0.7, 1.45]]
  layers.forEach(([r, h, y], i) => {
    const k = height / 2.2
    add(g, geo(`cone${r}|${h}`, () => new THREE.ConeGeometry(r, h, 10)), mat(NOEL_GREEN, { roughness: 0.9 }), { y: y * k, sx: k, sy: k, sz: k, shadow: true })
    add(g, geo(`snowcone${r}|${h}`, () => new THREE.ConeGeometry(r * 0.78, h * 0.5, 10)), mat(SNOW, { roughness: 0.95 }), { y: (y + h * 0.28) * k, sx: k, sy: k, sz: k })
  })
  const k = height / 2.2
  add(g, SPHERE(), mat(NOEL_GOLD, { emissive: 0xffa000, emissiveIntensity: 1 }), { y: 2.0 * k, sx: 0.14 * k, sy: 0.14 * k, sz: 0.14 * k })
  const colors = [NOEL_RED, NOEL_GOLD, 0x3a86ff, 0xff7ac8]
  for (let i = 0; i < 7; i++) {
    const a = i * 2.4
    const y = (0.55 + i * 0.22) * k
    const r = (0.7 - i * 0.075) * k
    add(g, SPHERE(), mat(colors[i % 4], { metalness: 0.4, roughness: 0.3 }), { x: Math.sin(a) * r, y, z: Math.cos(a) * r, sx: 0.07 * k, sy: 0.07 * k, sz: 0.07 * k })
    if (bulbs && i % 2 === 0) bulbs.push([Math.sin(a + 0.8) * r * 1.05, y + 0.1, Math.cos(a + 0.8) * r * 1.05])
  }
  return g
}

export function giftStack() {
  const g = new THREE.Group()
  const boxes = [[0.6, 0.45, 0.6, 0, 0.225, 0, NOEL_RED], [0.45, 0.35, 0.45, 0.2, 0.62, 0.05, 0x3a86ff], [0.4, 0.3, 0.4, -0.5, 0.15, 0.2, NOEL_GOLD]]
  boxes.forEach(([w, h, d, x, y, z, c], i) => {
    add(g, geo(`gift${w}|${h}|${d}`, () => new THREE.BoxGeometry(w, h, d)), mat(c, { roughness: 0.5 }), { x, y, z, ry: i * 0.5, shadow: true })
    add(g, geo(`rib1${w}|${h}`, () => new THREE.BoxGeometry(w + 0.02, h + 0.02, 0.08)), mat(i === 2 ? NOEL_RED : 0xffffff), { x, y, z, ry: i * 0.5 })
    add(g, geo(`rib2${d}|${h}`, () => new THREE.BoxGeometry(0.08, h + 0.02, d + 0.02)), mat(i === 2 ? NOEL_RED : 0xffffff), { x, y, z, ry: i * 0.5 })
    add(g, SPHERE(), mat(i === 2 ? NOEL_RED : 0xffffff), { x, y: y + h / 2 + 0.04, z, sx: 0.1, sy: 0.07, sz: 0.1 })
  })
  return g
}

const stripeCache = new Map()
function candyStripe(color = '#e53946') {
  if (!stripeCache.has(color)) {
    const c = document.createElement('canvas')
    c.width = 64
    c.height = 128
    const g = c.getContext('2d')
    g.fillStyle = '#fff'
    g.fillRect(0, 0, 64, 128)
    g.fillStyle = color
    for (let i = 0; i < 4; i++) {
      g.beginPath()
      g.moveTo(0, i * 32 + 8)
      g.lineTo(64, i * 32 - 8)
      g.lineTo(64, i * 32 + 8)
      g.lineTo(0, i * 32 + 24)
      g.fill()
    }
    const tex = new THREE.CanvasTexture(c)
    tex.colorSpace = THREE.SRGBColorSpace
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping
    stripeCache.set(color, tex)
  }
  return stripeCache.get(color)
}
export function stripedMaterial(repeatY = 4, color = '#e53946') {
  const t = candyStripe(color).clone()
  t.needsUpdate = true
  t.repeat.set(1, repeatY)
  return new THREE.MeshStandardMaterial({ map: t, roughness: 0.5 })
}

export function candyCane(height = 1.1) {
  const g = new THREE.Group()
  const pts = [new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, height * 0.7, 0)]
  for (let i = 1; i <= 8; i++) {
    const a = (i / 8) * Math.PI
    pts.push(new THREE.Vector3(Math.sin(a) * -0.2 + 0.0, height * 0.7 + Math.sin(a) * 0.0 + (1 - Math.cos(a)) * 0.14, 0))
  }
  // thân thẳng + móc cong
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, height * 0.72, 10), stripedMaterial(Math.round(height * 5)))
  body.position.y = height * 0.36
  body.castShadow = true
  g.add(body)
  const hook = new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.06, 8, 14, Math.PI), stripedMaterial(2))
  hook.position.set(-0.15, height * 0.72, 0)
  hook.castShadow = true
  g.add(hook)
  return g
}

export function snowman() {
  const g = new THREE.Group()
  const w = mat(0xffffff, { roughness: 0.95 })
  add(g, SPHERE(), w, { y: 0.32, sx: 0.34, sy: 0.32, sz: 0.34, shadow: true })
  add(g, SPHERE(), w, { y: 0.78, sx: 0.26, sy: 0.25, sz: 0.26, shadow: true })
  add(g, SPHERE(), w, { y: 1.15, sx: 0.2, sy: 0.2, sz: 0.2, shadow: true })
  ;[-1, 1].forEach(s => add(g, SPHERE(), mat(0x222222), { x: s * 0.07, y: 1.2, z: 0.17, sx: 0.025, sy: 0.025, sz: 0.025 }))
  add(g, geo('carrot', () => new THREE.ConeGeometry(0.035, 0.2, 6)), mat(0xff7a1a), { y: 1.15, z: 0.25, rx: Math.PI / 2 })
  add(g, new THREE.TorusGeometry(0.18, 0.045, 8, 16), mat(NOEL_RED), { y: 0.97, rx: Math.PI / 2 })
  add(g, geo('hatc', () => new THREE.CylinderGeometry(0.13, 0.13, 0.16, 12)), mat(0x222222), { y: 1.42 })
  add(g, geo('hatb', () => new THREE.CylinderGeometry(0.2, 0.2, 0.025, 14)), mat(0x222222), { y: 1.34 })
  ;[-1, 1].forEach(s => add(g, geo('arm', () => new THREE.CylinderGeometry(0.012, 0.012, 0.4, 5)), mat(0x5d4037), { x: s * 0.3, y: 0.85, rz: s * 1.1 }))
  return g
}

// vòng hoa + nơ (gắn lên cột cổng)
export function wreath(radius = 0.5) {
  const g = new THREE.Group()
  add(g, new THREE.TorusGeometry(radius, radius * 0.22, 8, 24), mat(NOEL_GREEN, { roughness: 0.9 }))
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2
    add(g, SPHERE(), mat(NOEL_RED, { roughness: 0.3 }), { x: Math.cos(a) * radius, y: Math.sin(a) * radius, z: radius * 0.18, sx: radius * 0.09, sy: radius * 0.09, sz: radius * 0.09 })
  }
  add(g, SPHERE(), mat(NOEL_RED), { x: -radius * 0.25, y: -radius * 0.95, z: radius * 0.2, sx: radius * 0.28, sy: radius * 0.18, sz: radius * 0.1, rz: 0.4 })
  add(g, SPHERE(), mat(NOEL_RED), { x: radius * 0.25, y: -radius * 0.95, z: radius * 0.2, sx: radius * 0.28, sy: radius * 0.18, sz: radius * 0.1, rz: -0.4 })
  return g
}

// dây lá thông có trái đỏ/vàng treo võng giữa hai điểm; trả về nhóm + vị trí bóng đèn (toạ độ cục bộ)
export function garland(width, sag = 0.7) {
  const g = new THREE.Group()
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-width / 2, 0, 0), new THREE.Vector3(-width / 4, -sag * 0.85, 0), new THREE.Vector3(0, -sag, 0),
    new THREE.Vector3(width / 4, -sag * 0.85, 0), new THREE.Vector3(width / 2, 0, 0),
  ])
  const tube = new THREE.Mesh(new THREE.TubeGeometry(curve, 40, 0.06, 5), mat(NOEL_GREEN, { roughness: 0.9 }))
  g.add(tube)
  const bulbs = []
  const n = Math.round(width / 1.5)
  for (let i = 0; i <= n; i++) {
    const p = curve.getPoint(i / n)
    add(g, SPHERE(), mat(i % 2 ? NOEL_RED : NOEL_GOLD, { metalness: 0.4, roughness: 0.3 }), { x: p.x, y: p.y - 0.1, z: 0.04, sx: 0.07, sy: 0.07, sz: 0.07 })
    bulbs.push([p.x, p.y + 0.12, 0.12])
  }
  return { group: g, bulbs }
}
