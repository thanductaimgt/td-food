import * as THREE from 'three'
import { santaHat } from './noel.js'
import { optimize } from './optimize.js'

// Sáu chú mèo của nhà: mỗi bé có màu lông, đốm, độ mập và kích thước riêng.
const mats = new Map()
const mat = (color, opts = {}) => {
  const key = `${color}|${JSON.stringify(opts)}`
  if (!mats.has(key)) mats.set(key, new THREE.MeshStandardMaterial({ color, roughness: 0.85, ...opts }))
  return mats.get(key)
}
const basic = color => new THREE.MeshBasicMaterial({ color })
const whiteBasic = new THREE.MeshBasicMaterial({ color: 0xffffff })
const whisker = mat(0xffffff)
const SPHERE = new THREE.SphereGeometry(1, 18, 14)

const BLACK = 0x1c1c20
const PINK_EAR = 0xffb9c6

// dir: hướng trên mặt ellipsoid (x phải, y trên, z trước); r: bán kính đốm
export const CAT_STYLES = [
  {
    id: 'muitiu', name: 'Múi tiu', base: 0xfdfdfd, fat: 1.42, scale: 1.18, eye: 0x2a2a2a,
    noseColor: 0x1b1b1b, noseDot: true, // mũi chấm đen
    patches: [
      { dir: [-0.55, 0.8, 0.15], r: 0.2, c: BLACK }, { dir: [0.7, 0.55, -0.35], r: 0.17, c: BLACK },
      { dir: [-0.9, 0.1, -0.3], r: 0.14, c: BLACK }, { dir: [0.1, 0.35, -0.95], r: 0.13, c: BLACK },
    ],
    headPatches: [{ dir: [-0.75, 0.5, 0.35], r: 0.12, c: BLACK }],
    earColors: [BLACK, PINK_EAR], tailColor: BLACK,
  },
  {
    id: 'maivang', name: 'Mái vàng', base: 0xfdfdfd, fat: 1.26, scale: 1.1, eye: 0x2a2a2a,
    patches: [
      { dir: [0.5, 0.8, 0.1], r: 0.2, c: 0xf2b24a }, { dir: [-0.7, 0.45, -0.4], r: 0.17, c: 0xf2b24a },
      { dir: [0.85, 0.2, 0.45], r: 0.12, c: 0xf2b24a }, { dir: [0, 0.5, -0.9], r: 0.14, c: 0xf2b24a },
    ],
    headPatches: [{ dir: [0.2, 0.95, 0.1], r: 0.14, c: 0xf2b24a }, { dir: [0.7, 0.4, 0.5], r: 0.09, c: 0xf2b24a }],
    earColors: [0xf2b24a, 0xf2b24a], tailColor: 0xf2b24a,
  },
  {
    id: 'maiden', name: 'Mái đen', base: 0xfdfdfd, fat: 1.08, scale: 1.02, eye: 0x2a2a2a,
    patches: [
      { dir: [0.1, 0.9, -0.2], r: 0.19, c: BLACK }, { dir: [-0.8, 0.4, 0.3], r: 0.15, c: BLACK },
      { dir: [0.75, 0.3, 0.5], r: 0.11, c: BLACK },
    ],
    headPatches: [{ dir: [0.6, 0.6, 0.4], r: 0.1, c: BLACK }],
    earColors: [PINK_EAR, BLACK], tailColor: BLACK,
  },
  {
    // Mimi: mèo vằn vàng nâu, đốm nâu đậm, mắt xanh lá to, mũi hồng, cằm trắng, bụng kem (theo ảnh)
    id: 'mimi', name: 'Mimi', base: 0xd9a566, stripe: 0x7b5232, fat: 1.14, scale: 1.0,
    eye: 0x86c13a, bigEyes: true, belly: 0xf2dfc4, muzzle: 0xfff6ea, forehead: true, spots: true,
    earColors: [0xc99259, 0xc99259], tailColor: 0xd9a566, tailRings: true,
  },
  { id: 'khoaitay', name: 'Khoai tây', base: 0xf0a040, stripe: 0xd68418, fat: 0.92, scale: 0.8, headScale: 1.14, eye: 0x2b2118, earColors: [0xf0a040, 0xf0a040], tailColor: 0xf0a040 },
  { id: 'mun', name: 'Mun', base: 0x242428, fat: 0.85, scale: 0.6, headScale: 1.24, eye: 0xd9e35a, bigEyes: true, noseColor: 0x4a3a40, earColors: [0x242428, 0x242428], tailColor: 0x242428 },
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

// đốm dẹt dán trên mặt ellipsoid
function patch(parent, center, radii, dir, r, color, flat = 0.4) {
  const d = new THREE.Vector3(...dir).normalize()
  const m = new THREE.Mesh(SPHERE, mat(color))
  m.position.set(center[0] + d.x * radii[0] * 0.97, center[1] + d.y * radii[1] * 0.97, center[2] + d.z * radii[2] * 0.97)
  m.scale.set(r, r * flat, r * 1.15)
  m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(d.x / radii[0], d.y / radii[1], d.z / radii[2]).normalize())
  parent.add(m)
}

function nameTag(name) {
  const c = document.createElement('canvas')
  c.width = 256
  c.height = 72
  const g = c.getContext('2d')
  g.fillStyle = 'rgba(16,20,48,0.78)'
  g.beginPath()
  g.roundRect(6, 6, 244, 60, 30)
  g.fill()
  g.fillStyle = '#fff'
  g.font = 'bold 34px system-ui, sans-serif'
  g.textAlign = 'center'
  g.textBaseline = 'middle'
  g.fillText(name, 128, 38)
  const tex = new THREE.CanvasTexture(c)
  tex.colorSpace = THREE.SRGBColorSpace
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false }))
  sprite.scale.set(1.05, 0.3, 1)
  return sprite
}

export function createCat(style) {
  const f = style.fat ?? 1
  const hs = style.headScale ?? 1
  const root = new THREE.Group()
  const cat = new THREE.Group()
  const S = 0.78 * (style.scale ?? 1)
  cat.scale.setScalar(S)
  root.add(cat)

  const fur = mat(style.base)
  const accent = mat(style.stripe ?? style.base)

  const bodyY = 0.07 + 0.22 * f // bé mập thì thân sà thấp, chân ngắn
  const radii = [0.3 * f, 0.255 * f, 0.495 * (0.85 + 0.15 * f)]
  const center = [0, bodyY, 0]
  const body = new THREE.Group()
  cat.add(body)
  mesh(body, SPHERE, fur, { y: bodyY, sx: radii[0], sy: radii[1], sz: radii[2] })
  if (style.belly) mesh(body, SPHERE, mat(style.belly), { y: bodyY - radii[1] * 0.4, sx: radii[0] * 0.86, sy: radii[1] * 0.62, sz: radii[2] * 0.82 })
  ;(style.patches ?? []).forEach(p => patch(body, center, radii, p.dir, p.r * f, p.c))

  // sọc vằn quanh lưng (tabby) và đốm nâu
  if (style.stripe) {
    ;[-0.34, -0.17, 0, 0.17, 0.34].forEach(z =>
      mesh(body, new THREE.TorusGeometry(1, style.spots ? 0.045 : 0.035, 6, 20, Math.PI), accent, {
        y: bodyY, z: z * radii[2] * 1.9, sx: radii[0] * 0.985, sy: radii[1] * 0.985, sz: 1,
      }),
    )
  }
  if (style.spots)
    [[0.7, 0.5, 0.4], [-0.75, 0.4, 0.2], [0.85, 0.05, -0.1], [-0.85, 0.0, -0.45], [0.5, 0.7, -0.5], [-0.4, 0.8, 0.5]].forEach(d => patch(body, center, radii, d, 0.075 * f, style.stripe, 0.5))

  // đầu
  const head = new THREE.Group()
  head.position.set(0, bodyY + 0.16 * f + 0.1, radii[2] * 0.9)
  head.scale.setScalar(hs)
  body.add(head)
  mesh(head, SPHERE, fur, { sx: 0.27, sy: 0.24, sz: 0.24 })
  ;(style.headPatches ?? []).forEach(p => patch(head, [0, 0, 0], [0.27, 0.24, 0.24], p.dir, p.r, p.c, 0.5))
  mesh(head, SPHERE, mat(style.muzzle ?? style.base), { y: -0.075, z: 0.17, sx: 0.12, sy: 0.085, sz: 0.1 })
  if (style.forehead) [-0.05, 0, 0.05].forEach(x => mesh(head, new THREE.BoxGeometry(0.014, 0.075, 0.012), accent, { x, y: 0.16, z: 0.2, rx: -0.45 }))
  const earColors = style.earColors ?? [style.base, style.base]
  ;[-1, 1].forEach((side, idx) => {
    mesh(head, new THREE.ConeGeometry(0.1, 0.2, 4), mat(earColors[idx]), { x: side * 0.14, y: 0.22, z: -0.02, rz: -side * 0.3 })
    mesh(head, new THREE.ConeGeometry(0.055, 0.12, 4), mat(PINK_EAR), { x: side * 0.14, y: 0.21, z: 0.025, rz: -side * 0.3 })
    // mắt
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
  const legs = [[-0.16 * f, 0.27 * f], [0.16 * f, 0.27 * f], [-0.16 * f, -0.27 * f], [0.16 * f, -0.27 * f]].map(([x, z]) => {
    const leg = new THREE.Group()
    leg.position.set(x, legTop, z)
    const lr = 0.07 * Math.min(f, 1.25)
    mesh(leg, new THREE.CylinderGeometry(lr, lr * 0.92, legTop, 8), style.stripe && style.spots ? fur : fur, { y: -legTop / 2 })
    mesh(leg, SPHERE, mat(style.belly ? 0xfff2e0 : style.base === 0xfdfdfd ? 0xffffff : style.base), { y: -legTop, z: 0.02, sx: lr * 1.3, sy: lr, sz: lr * 1.6 })
    cat.add(leg)
    return leg
  })

  // đuôi cong
  const tail = new THREE.Group()
  tail.position.set(0, bodyY + 0.02, -radii[2] * 0.95)
  const curve = new THREE.CatmullRomCurve3([new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, 0.1, -0.2), new THREE.Vector3(0, 0.36, -0.3), new THREE.Vector3(0, 0.55, -0.22)])
  const tailMesh = new THREE.Mesh(new THREE.TubeGeometry(curve, 14, 0.055 * Math.min(f, 1.15), 8), mat(style.tailColor ?? style.base))
  tailMesh.castShadow = true
  tail.add(tailMesh)
  if (style.tailRings)
    [0.3, 0.52, 0.72, 0.88].forEach(t => {
      const p = curve.getPoint(t)
      mesh(tail, new THREE.TorusGeometry(0.058, 0.014, 6, 12), accent, { x: p.x, y: p.y, z: p.z, rx: Math.PI / 2 - Math.atan2(curve.getTangent(t).y, -curve.getTangent(t).z) * 0.2 })
    })
  cat.add(tail)

  // bảng tên nổi phía trên
  const tag = nameTag(style.name)
  tag.position.y = (bodyY + 0.62 * hs) * S + 0.32
  root.add(tag)

  optimize(root)

  // phase: pha chạy, move01: 0 đứng → 1 chạy, t: thời gian
  function animate(phase, move01, t) {
    const s = Math.sin(phase) * 0.8 * move01
    legs[0].rotation.x = s
    legs[3].rotation.x = s
    legs[1].rotation.x = -s
    legs[2].rotation.x = -s
    body.position.y = Math.abs(Math.sin(phase)) * 0.06 * move01
    body.rotation.x = Math.sin(phase * 2) * 0.03 * move01
    tail.rotation.y = Math.sin(t * (move01 > 0.1 ? 8 : 3)) * (move01 > 0.1 ? 0.25 : 0.5)
    tail.rotation.x = move01 > 0.1 ? -0.4 : 0
    head.rotation.y = Math.sin(t * 1.3 + f * 3) * 0.15 * (1 - move01)
  }

  return { root, animate, scale: style.scale ?? 1, name: style.name }
}
