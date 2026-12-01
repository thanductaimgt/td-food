import * as THREE from 'three'
import { candyCane } from './noel.js'
import { optimize } from './optimize.js'

// Cổng chào kiểu vòm bóng bay Giáng sinh (đỏ - xanh lá thông - vàng ánh kim), kẹo gậy, kẹo bạc hà xoắn, ngôi sao vàng
// nhiều cánh, dây cờ chữ treo dưới vòm và biển phụ đề (số quán / mở / đóng) treo giữa cổng.
// Toạ độ cục bộ: x ngang, y lên, +z hướng về phía người chơi.
const TAU = Math.PI * 2
const RED = 0xd01a2e
const GREEN = 0x0d6b4d
const GOLD = 0xdcae3c
const WHITE = 0xf6f1e6

let seed = 20261201
const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296)
const range = (a, b) => a + rnd() * (b - a)

function canvasTex(w, h, draw) {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  draw(c.getContext('2d'), w, h)
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 4
  return t
}

// kẹo bạc hà xoắn (đỏ / xanh lá và trắng)
function swirlTexture(hexColor) {
  const S = 256
  const c = document.createElement('canvas')
  c.width = c.height = S
  const g = c.getContext('2d')
  const img = g.createImageData(S, S)
  const col = new THREE.Color(hexColor)
  const [cr, cg, cb] = [col.r, col.g, col.b].map(v => Math.round(v * 255))
  for (let y = 0; y < S; y++)
    for (let x = 0; x < S; x++) {
      const dx = (x + 0.5) / S - 0.5
      const dy = (y + 0.5) / S - 0.5
      const r = Math.hypot(dx, dy) * 2
      const i = (y * S + x) * 4
      if (r > 1) {
        img.data[i + 3] = 0
        continue
      }
      const th = Math.atan2(dy, dx) / TAU + 0.5
      const k = (((th * 8 + r * 1.5) % 1) + 1) % 1
      const stripe = r > 0.9 || k > 0.5
      img.data[i] = stripe ? 250 : cr
      img.data[i + 1] = stripe ? 247 : cg
      img.data[i + 2] = stripe ? 240 : cb
      img.data[i + 3] = 255
    }
  g.putImageData(img, 0, 0)
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  return t
}

export function createBalloonGate({ half = 12.5, title = ['CHỢ ĐÊM', 'CK IU MIMI 😘'], subtitle = '' } = {}) {
  const root = new THREE.Group()
  const decor = new THREE.Group() // ẩn khi camera ở gần
  const fadeMats = [] // mờ dần khi camera lại gần
  const bulbs = [] // [x, y, z] đèn nhỏ trang trí (toạ độ cục bộ)
  root.add(decor)
  const track = m => {
    m.transparent = true
    fadeMats.push(m)
    return m
  }

  // ---------- đường đi của vòm: cột trái → cung elip → cột phải ----------
  const LIFT = 3.4 // nâng toàn bộ cổng lên cao hơn so với bản đầu (cột dài hơn, các dây cờ / biển / sao đi theo)
  const H0 = 4.2 + LIFT // chiều cao phần cột thẳng
  const B = 4.6 // độ cao của cung
  const pts = []
  for (let y = 0; y <= H0; y += 0.1) pts.push([-half, y])
  for (let k = 1; k < 100; k++) {
    const th = Math.PI - (k / 100) * Math.PI
    pts.push([half * Math.cos(th), H0 + B * Math.sin(th)])
  }
  for (let y = H0; y >= 0; y -= 0.1) pts.push([half, y])
  const cum = [0]
  for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]))
  const total = cum[cum.length - 1]
  const at = d => {
    let i = 1
    while (i < cum.length - 1 && cum[i] < d) i++
    const t = (d - cum[i - 1]) / Math.max(cum[i] - cum[i - 1], 1e-6)
    const p = [pts[i - 1][0] + (pts[i][0] - pts[i - 1][0]) * t, pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * t]
    const tx = pts[i][0] - pts[i - 1][0]
    const ty = pts[i][1] - pts[i - 1][1]
    const l = Math.hypot(tx, ty) || 1
    return { p, n: [-ty / l, tx / l] } // n: pháp tuyến trong mặt phẳng xy (hướng ra ngoài vòm là +n khi đi từ trái sang phải)
  }

  // ---------- bóng bay (một InstancedMesh cho đỏ / xanh / trắng, một cho vàng ánh kim) ----------
  const balloons = [] // { x, y, z, r, c, gold }
  const step = 0.5
  for (let d = 0; d <= total; d += step) {
    const { p, n } = at(d)
    const low = p[1] < 2.2 ? 1 : 0
    const m = 3 + (p[1] < H0 ? 1 : 0)
    for (let k = 0; k < m; k++) {
      const u = range(-0.8, 0.8) * (p[1] < H0 ? 1.1 : 1)
      const r = range(0.4, 0.95) * (1 + low * 0.18)
      const roll = rnd()
      balloons.push({
        x: p[0] + n[0] * u,
        y: Math.max(r * 0.9, p[1] + n[1] * u),
        z: range(-0.75, 0.8),
        r,
        c: roll < 0.34 ? RED : roll < 0.68 ? GREEN : roll < 0.93 ? GOLD : WHITE,
      })
    }
    if (rnd() < 0.55) {
      // bóng nhỏ chen vào cho tự nhiên
      const u = range(-1, 1)
      balloons.push({ x: p[0] + n[0] * u, y: Math.max(0.3, p[1] + n[1] * u), z: range(-0.9, 1.0), r: range(0.22, 0.38), c: rnd() < 0.5 ? GOLD : rnd() < 0.5 ? RED : GREEN })
    }
  }
  const sphere = new THREE.SphereGeometry(1, 10, 7)
  const gloss = track(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.22, metalness: 0.05, emissive: 0x2a2020, emissiveIntensity: 1 }))
  const metal = track(new THREE.MeshStandardMaterial({ color: GOLD, roughness: 0.28, metalness: 0.55, emissive: 0x6b4a10, emissiveIntensity: 0.9 }))
  const plain = balloons.filter(b => b.c !== GOLD)
  const golds = balloons.filter(b => b.c === GOLD)
  const mkInst = (list, material, colored) => {
    const im = new THREE.InstancedMesh(sphere, material, list.length)
    const m4 = new THREE.Matrix4()
    const q = new THREE.Quaternion()
    const col = new THREE.Color()
    list.forEach((b, i) => {
      m4.compose(new THREE.Vector3(b.x, b.y, b.z), q, new THREE.Vector3(b.r, b.r * 1.1, b.r))
      im.setMatrixAt(i, m4)
      if (colored) im.setColorAt(i, col.set(b.c).multiplyScalar(1.7)) // sáng hơn 1 để bóng không bị tối khi cổng quay lưng về phía ánh sáng
    })
    im.frustumCulled = false
    return im
  }
  root.add(mkInst(plain, gloss, true), mkInst(golds, metal, false))

  // ---------- kẹo gậy ----------
  const canes = [
    [-half - 0.3, 0.2, 1.1, 3.4, 0.25],
    [-half + 1.0, 2.2, 1.3, 3.0, -0.55],
    [-half - 0.2, 4.6, 1.2, 3.2, -0.2],
    [half + 0.2, 0.2, 1.1, 3.6, -0.18],
    [half - 1.1, 2.6, 1.3, 3.0, 0.5],
    [half + 0.1, 5.0, 1.2, 3.3, 0.22],
  ]
  for (const [x, y, z, h, rz] of canes) {
    const c = candyCane(1)
    c.scale.setScalar(h)
    c.position.set(x, y, z)
    c.rotation.z = rz
    decor.add(c)
  }
  const topCane = candyCane(1)
  topCane.scale.setScalar(4.6)
  topCane.position.set(2.6, 8.15 + LIFT, 1.3)
  topCane.rotation.z = -1.25
  decor.add(topCane)

  // ---------- kẹo bạc hà xoắn ----------
  const redSwirl = swirlTexture(0xd01a2e)
  const greenSwirl = swirlTexture(0x2f9d3f)
  const swirlMats = new Map()
  const swirlMat = tex => {
    if (!swirlMats.has(tex)) swirlMats.set(tex, new THREE.MeshBasicMaterial({ map: tex, transparent: true, side: THREE.DoubleSide }))
    return swirlMats.get(tex)
  }
  const swirls = [
    [-half + 0.1, 4.4 + LIFT, 1.2, 1.15, redSwirl],
    [-half + 1.3, 0.95, 1.3, 1.2, greenSwirl],
    [-half + 0.2, 3.9, 1.3, 1.1, greenSwirl],
    [half - 0.2, 5.0 + LIFT, 1.2, 1.3, redSwirl],
    [half - 1.2, 1.1, 1.3, 1.25, greenSwirl],
    [half - 0.3, 4.0, 1.3, 1.15, redSwirl],
    [-8.6, 7.4 + LIFT, 1.3, 1.0, redSwirl],
    [8.2, 7.8 + LIFT, 1.3, 1.05, redSwirl],
  ]
  for (const [x, y, z, r, tex] of swirls) {
    const d = new THREE.Mesh(new THREE.CircleGeometry(r, 32), swirlMat(tex))
    d.position.set(x, y, z)
    d.rotation.z = range(0, TAU)
    decor.add(d)
  }

  // ---------- ngôi sao vàng nhiều cánh ----------
  const star = new THREE.Group()
  const goldMat = new THREE.MeshStandardMaterial({ color: GOLD, roughness: 0.3, metalness: 0.6, emissive: 0x4a3508, emissiveIntensity: 0.8, flatShading: true })
  star.add(new THREE.Mesh(new THREE.IcosahedronGeometry(0.62, 1), goldMat))
  const up = new THREE.Vector3(0, 1, 0)
  for (let i = 0; i < 26; i++) {
    const dir = new THREE.Vector3(range(-1, 1), range(-1, 1), range(-0.55, 0.55)).normalize()
    const long = i < 14
    const len = long ? range(1.7, 2.2) : range(0.9, 1.2)
    const cone = new THREE.Mesh(new THREE.ConeGeometry(long ? 0.2 : 0.15, len, 6), goldMat)
    cone.quaternion.setFromUnitVectors(up, dir)
    cone.position.copy(dir).multiplyScalar(len / 2 + 0.3)
    star.add(cone)
  }
  star.scale.setScalar(1.4)
  star.position.set(-6.3, 9.0 + LIFT, 1.2)
  decor.add(star)
  optimize(decor, { flatten: true })

  // ---------- dây cờ chữ ----------
  const flagShape = (w, h) => {
    const s = new THREE.Shape()
    s.moveTo(-w / 2, 0)
    s.lineTo(w / 2, 0)
    s.lineTo(w / 2, -h * 0.72)
    s.lineTo(0, -h)
    s.lineTo(-w / 2, -h * 0.72)
    s.closePath()
    const geo = new THREE.ShapeGeometry(s)
    const uv = geo.attributes.uv
    const pos = geo.attributes.position
    for (let i = 0; i < uv.count; i++) uv.setXY(i, pos.getX(i) / w + 0.5, 1 + pos.getY(i) / h)
    return geo
  }
  const FW = 1.5
  const FH = 1.5
  const flagGeo = flagShape(FW, FH)
  const stringMat = track(new THREE.MeshBasicMaterial({ color: 0xfff1c9 }))
  const flagTex = (ch, color) =>
    canvasTex(128, 128, (g, w, h) => {
      g.fillStyle = color
      g.fillRect(0, 0, w, h)
      g.strokeStyle = 'rgba(255,255,255,.75)'
      g.lineWidth = 4
      g.strokeRect(7, 7, w - 14, h - 14)
      g.fillStyle = '#fff'
      g.textAlign = 'center'
      g.textBaseline = 'middle'
      g.font = `bold ${ch.length > 1 ? 74 : 92}px system-ui, sans-serif`
      g.fillText(ch, w / 2, h * 0.42)
    })
  const hangRow = (text, { xa, ya, yc, pitch }) => {
    const chars = [...text.normalize('NFC')] // tách theo ký tự (kể cả emoji / dấu)
    const n = chars.length
    const sag = ya - yc
    const yAt = x => yc + sag * (x / xa) ** 2
    const curve = new THREE.CatmullRomCurve3(Array.from({ length: 21 }, (_, i) => {
      const x = -xa + (i / 20) * 2 * xa
      return new THREE.Vector3(x, yAt(x), 1.55)
    }))
    root.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 40, 0.035, 5, false), stringMat))
    for (let i = -xa; i <= xa; i += 0.85) bulbs.push([i, yAt(i) - 0.05, 1.62])
    let colorIdx = 0
    chars.forEach((ch, i) => {
      if (ch === ' ') return
      const x = (i - (n - 1) / 2) * pitch
      const m = track(new THREE.MeshBasicMaterial({ map: flagTex(ch, colorIdx++ % 2 ? '#0d6b4d' : '#c8102e'), side: THREE.DoubleSide }))
      const f = new THREE.Mesh(flagGeo, m)
      f.position.set(x, yAt(x) - 0.04, 1.56)
      f.rotation.z = -Math.atan((2 * sag * x) / (xa * xa)) * 0.9
      root.add(f)
    })
  }
  hangRow(title[0], { xa: 6.8, ya: 8.5 + LIFT, yc: 7.5 + LIFT, pitch: 1.75 })
  hangRow(title[1], { xa: 10.3, ya: 7.0 + LIFT, yc: 6.0 + LIFT, pitch: 1.78 })

  // ---------- biển phụ đề treo giữa cổng ----------
  const PW = 7.6
  const PH = 1.25
  let paintPlaque = () => {}
  const plaqueTex = canvasTex(1024, Math.round((1024 * PH) / PW), (g, w, h) => {
    paintPlaque = text => {
      g.clearRect(0, 0, w, h)
      g.fillStyle = '#fff6e4'
      g.beginPath()
      g.roundRect(6, 6, w - 12, h - 12, 38)
      g.fill()
      g.lineWidth = 9
      g.strokeStyle = '#c8102e'
      g.stroke()
      g.lineWidth = 3
      g.strokeStyle = '#dcae3c'
      g.beginPath()
      g.roundRect(20, 20, w - 40, h - 40, 28)
      g.stroke()
      g.fillStyle = '#9b1020'
      g.textAlign = 'center'
      g.textBaseline = 'middle'
      g.font = `bold ${Math.round(h * 0.5)}px system-ui, sans-serif`
      g.fillText(text, w / 2, h / 2 + 3)
    }
    paintPlaque(subtitle)
  })
  const plaque = new THREE.Mesh(new THREE.PlaneGeometry(PW, PH), track(new THREE.MeshBasicMaterial({ map: plaqueTex, side: THREE.DoubleSide })))
  plaque.position.set(0, 3.95 + LIFT, 1.5)
  root.add(plaque)
  for (const sx of [-1, 1]) {
    const s = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.7, 5), stringMat)
    s.position.set(sx * 3.2, 5.4 + LIFT, 1.5)
    root.add(s)
  }

  // đèn nhỏ dọc mép trong của vòm
  for (let d = 1; d < total - 1; d += 0.9) {
    const { p, n } = at(d)
    bulbs.push([p[0] - n[0] * 1.15, p[1] - n[1] * 1.15, 1.2])
  }

  return {
    group: root,
    mats: fadeMats,
    decor,
    bulbs,
    setSubtitle(text) {
      paintPlaque(text)
      plaqueTex.needsUpdate = true
    },
  }
}
