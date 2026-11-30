import * as THREE from 'three'

// Mèo chibi: thân bầu, tai nhọn, đuôi vẫy, chạy lon ton theo nhân vật.
const mat = (color, opts = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.8, ...opts })
const dark = new THREE.MeshBasicMaterial({ color: 0x1b1b1b })
const shine = new THREE.MeshBasicMaterial({ color: 0xffffff })
const whisker = mat(0xffffff)
const pink = mat(0xffa6b8)

export const CAT_STYLES = [
  { name: 'cam', base: 0xf0a050, stripe: 0xc97a2e, ear: 0xf6b7b0 },
  { name: 'đen', base: 0x2e2e32, eye: 0xffd54f, ear: 0x555 },
  { name: 'trắng', base: 0xfafafa, ear: 0xffc1cc },
  { name: 'xám', base: 0x9aa3ab, stripe: 0x6f7880, ear: 0xf2b8c0 },
  { name: 'kem', base: 0xf3e2c3, points: 0x7b5a45, ear: 0x7b5a45 },
  { name: 'tam thể', base: 0xfdfdfd, patches: [[0xf0a050, -0.18, 0.5, 0.1], [0x2e2e32, 0.2, 0.42, -0.2], [0xf0a050, 0.05, 0.55, -0.45]], ear: 0xf6b7b0 },
]

function add(parent, geometry, material, { x = 0, y = 0, z = 0, sx = 1, sy = 1, sz = 1, rx = 0, ry = 0, rz = 0 } = {}) {
  const m = new THREE.Mesh(geometry, material)
  m.position.set(x, y, z)
  m.scale.set(sx, sy, sz)
  m.rotation.set(rx, ry, rz)
  m.castShadow = true
  parent.add(m)
  return m
}

export function createCat(style) {
  const root = new THREE.Group()
  const cat = new THREE.Group()
  cat.scale.setScalar(0.78)
  root.add(cat)
  const fur = mat(style.base)
  const accent = mat(style.points ?? style.stripe ?? style.base)
  const ear = mat(style.ear ?? 0xf6b7b0)

  const body = new THREE.Group()
  cat.add(body)
  add(body, new THREE.SphereGeometry(0.3, 18, 14), fur, { y: 0.42, sx: 1, sy: 0.85, sz: 1.65 })
  ;(style.patches ?? []).forEach(([c, x, y, z]) => add(body, new THREE.SphereGeometry(0.16, 10, 8), mat(c), { x, y: y + 0.04, z, sy: 0.55, sz: 1.2 }))
  if (style.stripe)
    [-0.25, 0, 0.25].forEach(z => add(body, new THREE.TorusGeometry(0.255, 0.018, 6, 18, Math.PI), accent, { y: 0.42, z, ry: Math.PI / 2, sy: 0.85 }))

  const head = new THREE.Group()
  head.position.set(0, 0.62, 0.5)
  body.add(head)
  add(head, new THREE.SphereGeometry(0.25, 20, 16), style.points ? mat(style.base) : fur, { sx: 1.08, sy: 0.95 })
  add(head, new THREE.SphereGeometry(0.12, 12, 10), style.points ? accent : fur, { y: -0.07, z: 0.19, sy: 0.75 })
  ;[-1, 1].forEach(side => {
    add(head, new THREE.ConeGeometry(0.1, 0.2, 4), style.points ? accent : fur, { x: side * 0.14, y: 0.23, z: -0.02, rz: -side * 0.3 })
    add(head, new THREE.ConeGeometry(0.055, 0.12, 4), ear, { x: side * 0.14, y: 0.22, z: 0.02, rz: -side * 0.3 })
    add(head, new THREE.SphereGeometry(1, 10, 8), new THREE.MeshBasicMaterial({ color: style.eye ?? 0x3b2a20 }), { x: side * 0.1, y: 0.02, z: 0.23, sx: 0.045, sy: 0.058, sz: 0.03 })
    add(head, new THREE.SphereGeometry(0.014, 6, 6), shine, { x: side * 0.1 + 0.012, y: 0.045, z: 0.255 })
    ;[-0.03, 0.01, 0.05].forEach((dy, i) => add(head, new THREE.CylinderGeometry(0.004, 0.004, 0.2, 4), whisker, { x: side * 0.16, y: -0.09 + dy, z: 0.22, rz: Math.PI / 2 + side * 0.1 * (i - 1) }))
  })
  add(head, new THREE.SphereGeometry(0.03, 8, 8), pink, { y: -0.04, z: 0.285 })

  // chân
  const legs = [[-0.15, 0.28], [0.15, 0.28], [-0.15, -0.28], [0.15, -0.28]].map(([x, z]) => {
    const leg = new THREE.Group()
    leg.position.set(x, 0.3, z)
    add(leg, new THREE.CylinderGeometry(0.065, 0.06, 0.28, 8), style.points ? accent : fur, { y: -0.14 })
    add(leg, new THREE.SphereGeometry(0.075, 8, 8), style.points ? accent : mat(0xffffff), { y: -0.28, z: 0.02, sy: 0.7, sz: 1.2 })
    cat.add(leg)
    return leg
  })

  // đuôi cong
  const tail = new THREE.Group()
  tail.position.set(0, 0.46, -0.45)
  const curve = new THREE.CatmullRomCurve3([new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, 0.12, -0.2), new THREE.Vector3(0, 0.38, -0.3), new THREE.Vector3(0, 0.55, -0.22)])
  const tailMesh = new THREE.Mesh(new THREE.TubeGeometry(curve, 14, 0.055, 8), style.points ? accent : fur)
  tailMesh.castShadow = true
  tail.add(tailMesh)
  cat.add(tail)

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
    head.rotation.y = Math.sin(t * 1.3 + style.base) * 0.15 * (1 - move01)
  }

  return { root, animate }
}
