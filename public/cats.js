import * as THREE from 'three'
import { santaHat } from './noel.js'
import { optimize } from './optimize.js'
import { nameTag } from './nametag.js'

// Sáu chú mèo của nhà. Đốm được tô thẳng lên bề mặt (màu theo đỉnh, mép mềm, hơi lem) nên phẳng và tự nhiên,
// không còn là các khối nổi lên như trước.
const mats = new Map()
const mat = (color, opts = {}) => {
  const key = `${color}|${JSON.stringify(opts)}`
  if (!mats.has(key)) mats.set(key, new THREE.MeshStandardMaterial({ color, roughness: 0.85, ...opts }))
  return mats.get(key)
}
const paintMat = new THREE.MeshStandardMaterial({ color: 0xffffff, vertexColors: true, roughness: 0.88 })
const basic = color => new THREE.MeshBasicMaterial({ color })
const whiteBasic = new THREE.MeshBasicMaterial({ color: 0xffffff })
const whisker = mat(0xffffff)
const SPHERE = new THREE.SphereGeometry(1, 18, 14)

const WHITE = 0xfdfdfd
const BLACK = 0x1c1c20
const GRAY = 0x8d939b
const YELLOW = 0xf2b24a
const PINK_EAR = 0xffb9c6

// Hệ toạ độ mèo: +z phía trước, +y lên trên, +x là bên TRÁI của mèo (nên "bên phải" của mèo là -x).
// dir: hướng trên mặt cầu đơn vị, r: bán kính góc (rad). "Lưng dưới gần đuôi, chính giữa" = [0, 0.5, -0.85].
const BACK_LOW = [0, 0.5, -0.85]
const FOREHEAD_L = [0.55, 0.72, 0.2]
const FOREHEAD_R = [-0.55, 0.72, 0.2]

export const CAT_STYLES = [
  {
    id: 'muitiu', name: 'Múi tiu', base: WHITE, fat: 1.42, scale: 1.18, eye: 0x2a2a2a,
    noseColor: 0x1b1b1b, noseDot: true, // mũi chấm đen
    body: { patches: [{ dir: BACK_LOW, r: 1.0, c: BLACK }] }, // đốm đen to ở lưng dưới
    head: { patches: [{ dir: [-0.8, 0.5, 0.15], r: 0.62, c: BLACK }] }, // đốm đen bên phải đầu, gần tai
    earColors: [BLACK, WHITE], // tai bên phải ăn theo đốm
    tail: { len: 1.0, color: WHITE, tip: { from: 0.74, color: BLACK } }, // đuôi trắng dài vừa, ngọn đen
  },
  {
    id: 'maivang', name: 'Mái vàng', base: WHITE, fat: 1.26, scale: 1.1, eye: 0x2a2a2a,
    body: { patches: [{ dir: BACK_LOW, r: 0.72, c: YELLOW }] }, // đốm vàng hơi to chính giữa lưng dưới
    head: { patches: [{ dir: FOREHEAD_L, r: 0.4, c: YELLOW }, { dir: FOREHEAD_R, r: 0.4, c: YELLOW }] }, // 2 đốm vàng 2 bên trán gần tai
    earColors: [WHITE, WHITE],
    tail: { len: 0.5, color: YELLOW, stub: true }, // đuôi vàng cụt một nửa
  },
  {
    id: 'maiden', name: 'Mái đen', base: WHITE, fat: 1.08, scale: 1.02, eye: 0x2a2a2a,
    body: { patches: [{ dir: BACK_LOW, r: 0.36, c: BLACK }] }, // đốm đen nhỏ chính giữa lưng dưới
    head: { patches: [{ dir: FOREHEAD_L, r: 0.4, c: BLACK }, { dir: FOREHEAD_R, r: 0.4, c: BLACK }] }, // 2 đốm đen 2 bên trán gần tai
    earColors: [WHITE, WHITE],
    tail: { len: 1.55, bands: [BLACK, GRAY], bandLen: 0.11 }, // đuôi dài, đen xám đan xen
  },
  {
    // Mimi: mèo vằn nâu sẫm, đốm nâu rất đậm, mắt xanh lá to, mũi hồng, cằm trắng, bụng nâu nhạt (theo ảnh, lông tối hơn bản đầu)
    id: 'mimi', name: 'Mimi', base: 0x9a6a3c, fat: 1.14, scale: 1.0, eye: 0x86c13a, bigEyes: true, muzzle: 0xfff6ea,
    body: { tabby: { color: 0x4a2f19, freq: 5, spots: true }, belly: 0xd9bf9a },
    head: { tabby: { color: 0x4a2f19 }, forehead: true },
    earColors: [0x865b30, 0x865b30],
    tail: { len: 1.0, color: 0x9a6a3c, rings: 0x4a2f19 },
  },
  {
    id: 'khoaitay', name: 'Khoai tây', base: 0xf0a040, fat: 0.92, scale: 0.8, headScale: 1.14, eye: 0x2b2118,
    body: { tabby: { color: 0xd98a1c, freq: 4 } }, head: { forehead: true, tabby: { color: 0xd98a1c } },
    earColors: [0xf0a040, 0xf0a040], tail: { len: 1.0, color: 0xf0a040 },
  },
  {
    id: 'mun', name: 'Mun', base: 0x242428, fat: 0.85, scale: 0.6, headScale: 1.24, eye: 0xd9e35a, bigEyes: true, noseColor: 0x4a3a40,
    earColors: [0x242428, 0x242428], tail: { len: 1.0, color: 0x242428 },
  },
]

function mesh(parent, geometry, material, { x = 0, y = 0, z = 0, sx = 1, sy = 1, sz = 1, rx = 0, ry = 0, rz = 0 } = {}) {
  const m = new THREE.Mesh(geometry, material)
  m.position.set(x, y, z)
  m.scale.set(sx, sy, sz)
  m.rotation.set(rx, ry, rz)
  m.castShadow = true
  parent.add(m)
  return m
}

const smoothstep = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)))
  return t * t * (3 - 2 * t)
}

// Tô màu theo đỉnh lên mặt cầu đơn vị: nền + đốm (mép mềm, hơi lem) + vằn tabby + bụng sáng.
function paintSphere(geometry, baseHex, { patches = [], tabby = null, belly = null, forehead = false } = {}, seed = 1) {
  const pos = geometry.attributes.position
  const colors = new Float32Array(pos.count * 3)
  const base = new THREE.Color(baseHex)
  const c = new THREE.Color()
  const target = new THREE.Color()
  const d = new THREE.Vector3()
  const dirs = patches.map(p => ({ ...p, v: new THREE.Vector3(...p.dir).normalize(), col: new THREE.Color(p.c) }))
  // đốm nhỏ rải trên sườn cho mèo vằn có đốm
  const spots = []
  if (tabby?.spots) {
    let s = 9 + seed
    const rnd = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296)
    for (let i = 0; i < 12; i++) {
      const v = new THREE.Vector3((rnd() < 0.5 ? -1 : 1) * (0.45 + rnd() * 0.5), rnd() * 0.9 - 0.25, rnd() * 1.6 - 0.8).normalize()
      spots.push({ v, r: 0.13 + rnd() * 0.09 })
    }
  }
  for (let i = 0; i < pos.count; i++) {
    d.fromBufferAttribute(pos, i).normalize()
    c.copy(base)
    const wobble = 0.09 * Math.sin(d.x * 7.1 + d.y * 4.3 + seed) + 0.06 * Math.sin(d.z * 9.7 - d.x * 3.1) // mép đốm không đều
    if (belly) c.lerp(target.set(belly), smoothstep(-0.2, -0.65, d.y))
    if (tabby) {
      const wave = Math.sin(d.z * (tabby.freq ?? 5) * Math.PI + 1.6 * Math.sin(d.y * 3 + d.x * 2) + seed)
      c.lerp(target.set(tabby.color), 0.85 * smoothstep(0.55, 0.85, wave) * smoothstep(-0.25, 0.3, d.y))
      for (const sp of spots) c.lerp(target.set(tabby.color), 0.9 * smoothstep(sp.r + 0.03, sp.r * 0.6, Math.acos(Math.min(1, d.dot(sp.v)))))
    }
    if (forehead) {
      for (const off of [-0.3, 0, 0.3]) c.lerp(target.set(tabby?.color ?? 0x7b5232), 0.8 * smoothstep(0.09, 0.03, Math.abs(d.x - off + 0.05 * Math.sin(d.y * 8))) * smoothstep(0.45, 0.7, d.y) * smoothstep(0, 0.2, d.z))
    }
    for (const p of dirs) {
      const ang = Math.acos(Math.min(1, d.dot(p.v))) + wobble * p.r
      c.lerp(p.col, smoothstep(p.r, p.r * 0.7, ang))
    }
    colors.set([c.r, c.g, c.b], i * 3)
  }
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3))
  return geometry
}

// Đuôi: ống cong, tô màu dọc theo chiều dài (ngọn, đan xen, vòng vằn); đuôi cụt thì ngắn và mập.
function buildTail(spec, bodyBase) {
  const L = spec.len ?? 1
  const pts = [[0, 0, 0], [0, 0.1, -0.2], [0, 0.36, -0.3], [0, 0.55, -0.22]].map(p => new THREE.Vector3(p[0] * L, p[1] * L, p[2] * L))
  const curve = new THREE.CatmullRomCurve3(pts)
  const radial = 8
  const tubular = Math.round(12 + 14 * L)
  const radius = spec.stub ? 0.075 : 0.055 * Math.min(1.15, 0.9 + L * 0.2)
  const geometry = new THREE.TubeGeometry(curve, tubular, radius, radial)
  const total = curve.getLength()
  const base = new THREE.Color(spec.color ?? bodyBase)
  const colors = new Float32Array(geometry.attributes.position.count * 3)
  const c = new THREE.Color()
  const colorAt = t => {
    c.copy(base)
    if (spec.bands) c.set(spec.bands[Math.floor((t * total) / spec.bandLen) % spec.bands.length])
    if (spec.rings) c.lerp(new THREE.Color(spec.rings), smoothstep(0.55, 0.75, Math.sin(t * total * 22)))
    if (spec.tip && t >= spec.tip.from) c.set(spec.tip.color)
    return c
  }
  for (let i = 0; i < geometry.attributes.position.count; i++) {
    const t = Math.floor(i / (radial + 1)) / tubular
    colorAt(t)
    colors.set([c.r, c.g, c.b], i * 3)
  }
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3))
  const end = curve.getPoint(1)
  const capColor = colorAt(1).clone()
  return { geometry, end, radius, capColor }
}

export function createCat(style) {
  const f = style.fat ?? 1
  const hs = style.headScale ?? 1
  const root = new THREE.Group()
  const cat = new THREE.Group()
  const S = 0.78 * (style.scale ?? 1)
  cat.scale.setScalar(S)
  root.add(cat)

  const bodyY = 0.07 + 0.22 * f // bé mập thì thân sà thấp, chân ngắn
  const radii = [0.3 * f, 0.255 * f, 0.495 * (0.85 + 0.15 * f)]
  const seed = style.id.length
  const body = new THREE.Group()
  cat.add(body)
  mesh(body, paintSphere(new THREE.SphereGeometry(1, 40, 30), style.base, style.body ?? {}, seed), paintMat, { y: bodyY, sx: radii[0], sy: radii[1], sz: radii[2] })

  // đầu
  const head = new THREE.Group()
  head.position.set(0, bodyY + 0.16 * f + 0.1, radii[2] * 0.9)
  head.scale.setScalar(hs)
  body.add(head)
  mesh(head, paintSphere(new THREE.SphereGeometry(1, 36, 28), style.base, style.head ?? {}, seed + 3), paintMat, { sx: 0.27, sy: 0.24, sz: 0.24 })
  mesh(head, SPHERE, mat(style.muzzle ?? style.base), { y: -0.075, z: 0.17, sx: 0.12, sy: 0.085, sz: 0.1 })
  const earColors = style.earColors ?? [style.base, style.base]
  ;[-1, 1].forEach((side, idx) => {
    mesh(head, new THREE.ConeGeometry(0.1, 0.2, 4), mat(earColors[idx]), { x: side * 0.14, y: 0.22, z: -0.02, rz: -side * 0.3 })
    mesh(head, new THREE.ConeGeometry(0.055, 0.12, 4), mat(PINK_EAR), { x: side * 0.14, y: 0.21, z: 0.025, rz: -side * 0.3 })
    const er = style.bigEyes ? 0.062 : 0.045
    if (style.bigEyes) {
      mesh(head, SPHERE, basic(style.eye), { x: side * 0.105, y: 0.03, z: 0.21, sx: er, sy: er * 1.1, sz: 0.035 })
      mesh(head, SPHERE, basic(0x111111), { x: side * 0.105, y: 0.03, z: 0.235, sx: er * 0.42, sy: er * 0.95, sz: 0.02 })
    } else {
      mesh(head, SPHERE, basic(style.eye ?? 0x2a2a2a), { x: side * 0.1, y: 0.03, z: 0.22, sx: er, sy: er * 1.25, sz: 0.03 })
    }
    mesh(head, SPHERE, whiteBasic, { x: side * 0.105 + 0.016, y: 0.055, z: 0.25, sx: 0.014, sy: 0.014, sz: 0.014 })
    ;[-0.03, 0.01, 0.05].forEach((dy, i) => mesh(head, new THREE.CylinderGeometry(0.004, 0.004, 0.22, 4), whisker, { x: side * 0.17, y: -0.08 + dy, z: 0.2, rz: Math.PI / 2 + side * 0.1 * (i - 1) }))
  })
  mesh(head, SPHERE, mat(style.noseColor ?? 0xff9db0), { y: -0.045, z: 0.265, sx: style.noseDot ? 0.04 : 0.03, sy: 0.026, sz: 0.026 })
  if (style.noseDot) mesh(head, SPHERE, basic(0x111111), { y: -0.02, z: 0.262, sx: 0.016, sy: 0.016, sz: 0.012 }) // chấm đen trên mũi

  // mũ Noel xinh xinh
  const hat = santaHat(0.62)
  hat.position.set(0.02, 0.2, -0.03)
  hat.rotation.set(-0.3, 0, 0.2)
  head.add(hat)

  // chân (to và ngắn hơn với bé mập)
  const legTop = bodyY - 0.1
  const pawColor = style.base === WHITE ? 0xffffff : style.base
  const legs = [[-0.16 * f, 0.27 * f], [0.16 * f, 0.27 * f], [-0.16 * f, -0.27 * f], [0.16 * f, -0.27 * f]].map(([x, z]) => {
    const leg = new THREE.Group()
    leg.position.set(x, legTop, z)
    const lr = 0.07 * Math.min(f, 1.25)
    mesh(leg, new THREE.CylinderGeometry(lr, lr * 0.92, legTop, 8), mat(style.base), { y: -legTop / 2 })
    mesh(leg, SPHERE, mat(style.body?.belly ? 0xfff2e0 : pawColor), { y: -legTop, z: 0.02, sx: lr * 1.3, sy: lr, sz: lr * 1.6 })
    cat.add(leg)
    return leg
  })

  // đuôi
  const tail = new THREE.Group()
  tail.position.set(0, bodyY + 0.02, -radii[2] * 0.95)
  const t = buildTail(style.tail ?? {}, style.base)
  const tailMesh = new THREE.Mesh(t.geometry, paintMat)
  tailMesh.castShadow = true
  tail.add(tailMesh)
  mesh(tail, SPHERE, mat(t.capColor.getHex()), { x: t.end.x, y: t.end.y, z: t.end.z, sx: t.radius, sy: t.radius, sz: t.radius })
  cat.add(tail)

  // bảng tên nổi phía trên
  const tag = nameTag(style.name)
  tag.position.y = (bodyY + 0.62 * hs) * S + 0.1
  root.add(tag)

  optimize(root)

  // phase: pha chạy, move01: 0 đứng → 1 chạy, t: thời gian
  function animate(phase, move01, time) {
    const s = Math.sin(phase) * 0.8 * move01
    legs[0].rotation.x = s
    legs[3].rotation.x = s
    legs[1].rotation.x = -s
    legs[2].rotation.x = -s
    body.position.y = Math.abs(Math.sin(phase)) * 0.06 * move01
    body.rotation.x = Math.sin(phase * 2) * 0.03 * move01
    tail.rotation.y = Math.sin(time * (move01 > 0.1 ? 8 : 3)) * (move01 > 0.1 ? 0.25 : 0.5)
    tail.rotation.x = move01 > 0.1 ? -0.4 : 0
    head.rotation.y = Math.sin(time * 1.3 + f * 3) * 0.15 * (1 - move01)
  }

  return { root, animate, scale: style.scale ?? 1, name: style.name }
}
