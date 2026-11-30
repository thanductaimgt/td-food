import * as THREE from 'three'
import { santaHat } from './noel.js'
import { optimize } from './optimize.js'
import { nameTag } from './nametag.js'

// Pet "rồng Nam Mỹ" (iguana xanh lá): thân dài, mào gai sống lưng, yếm dưới cằm, đuôi dài vằn xanh đậm bò theo sóng.
const mats = new Map()
const mat = (color, opts = {}) => {
  const key = `${color}|${JSON.stringify(opts)}`
  if (!mats.has(key)) mats.set(key, new THREE.MeshStandardMaterial({ color, roughness: 0.78, ...opts }))
  return mats.get(key)
}
const SPHERE = new THREE.SphereGeometry(1, 18, 14)
const GREEN = 0x58bd35
const GREEN_DARK = 0x2f8a2a
const GREEN_LIGHT = 0xa9dc6a
const BELLY = 0xd6eba3

function add(parent, geometry, material, { x = 0, y = 0, z = 0, sx = 1, sy = 1, sz = 1, rx = 0, ry = 0, rz = 0 } = {}) {
  const m = new THREE.Mesh(geometry, material)
  m.position.set(x, y, z)
  m.scale.set(sx, sy, sz)
  m.rotation.set(rx, ry, rz)
  m.castShadow = true
  parent.add(m)
  return m
}

export function createIguana() {
  const root = new THREE.Group()
  const rig = new THREE.Group()
  rig.scale.setScalar(0.95)
  root.add(rig)

  const green = mat(GREEN)
  const dark = mat(GREEN_DARK)
  const light = mat(GREEN_LIGHT)
  const belly = mat(BELLY)
  const eye = new THREE.MeshBasicMaterial({ color: 0xf3b82a })
  const pupil = new THREE.MeshBasicMaterial({ color: 0x111111 })
  const shine = new THREE.MeshBasicMaterial({ color: 0xffffff })

  const bodyY = 0.3
  const body = new THREE.Group()
  rig.add(body)
  add(body, SPHERE, green, { y: bodyY, sx: 0.2, sy: 0.17, sz: 0.4 })
  add(body, SPHERE, belly, { y: bodyY - 0.06, sx: 0.15, sy: 0.12, sz: 0.34 })
  // vằn ngang xanh đậm trên lưng
  for (let i = 0; i < 4; i++) add(body, new THREE.CylinderGeometry(0.19, 0.19, 0.05, 12), dark, { y: bodyY + 0.02, z: -0.22 + i * 0.16, rx: Math.PI / 2, sx: 1, sy: 1, sz: 0.88 })
  // mào gai sống lưng
  for (let i = 0; i < 11; i++) {
    const z = 0.38 - i * 0.075
    const h = 0.1 - Math.abs(i - 3) * 0.006
    add(body, new THREE.ConeGeometry(0.03, h, 5), light, { y: bodyY + 0.2 - i * 0.004, z, rx: -0.2 })
  }

  // đầu: cổ nâng cao, mõm dài, mắt vàng to, má tròn sáng, yếm dưới cằm
  const head = new THREE.Group()
  head.position.set(0, bodyY + 0.12, 0.42)
  body.add(head)
  add(head, SPHERE, green, { y: 0.06, z: 0.1, sx: 0.13, sy: 0.12, sz: 0.2 })
  add(head, SPHERE, green, { y: 0.03, z: 0.27, sx: 0.085, sy: 0.07, sz: 0.12 }) // mõm
  add(head, SPHERE, belly, { y: -0.02, z: 0.2, sx: 0.09, sy: 0.04, sz: 0.2 }) // hàm dưới sáng
  ;[-1, 1].forEach(side => {
    add(head, SPHERE, eye, { x: side * 0.1, y: 0.12, z: 0.13, sx: 0.045, sy: 0.05, sz: 0.04 })
    add(head, SPHERE, pupil, { x: side * 0.122, y: 0.12, z: 0.145, sx: 0.015, sy: 0.034, sz: 0.018 })
    add(head, SPHERE, shine, { x: side * 0.118, y: 0.14, z: 0.158, sx: 0.009, sy: 0.009, sz: 0.009 })
    add(head, new THREE.CylinderGeometry(0.052, 0.052, 0.02, 14), light, { x: side * 0.122, y: 0.02, z: 0.04, rz: Math.PI / 2 }) // má tròn
    add(head, SPHERE, dark, { x: side * 0.03, y: 0.06, z: 0.375, sx: 0.012, sy: 0.012, sz: 0.012 }) // lỗ mũi
    add(head, new THREE.ConeGeometry(0.018, 0.05, 4), light, { x: side * 0.045, y: 0.2, z: 0.07, rx: -0.2 }) // gai nhỏ trên đầu
  })
  add(head, new THREE.ConeGeometry(0.02, 0.06, 4), light, { y: 0.19, z: 0.19, rx: 0.3 }) // sừng nhỏ trên mõm
  const dewlap = add(head, new THREE.SphereGeometry(1, 14, 10), mat(0x8ed14e), { y: -0.1, z: 0.08, sx: 0.012, sy: 0.12, sz: 0.1 }) // yếm
  dewlap.rotation.x = 0.1

  const hat = santaHat(0.5)
  hat.position.set(0.0, 0.17, 0.02)
  hat.rotation.set(-0.35, 0, 0.12)
  head.add(hat)

  // 4 chân: đùi chếch ra ngoài, cẳng, bàn chân 3 ngón
  const legs = [[-1, 0.26], [1, 0.26], [-1, -0.22], [1, -0.22]].map(([side, z]) => {
    const leg = new THREE.Group()
    leg.position.set(side * 0.17, bodyY - 0.02, z)
    add(leg, new THREE.CylinderGeometry(0.045, 0.038, 0.2, 7), green, { x: side * 0.07, y: -0.07, rz: side * 0.9 })
    const low = new THREE.Group()
    low.position.set(side * 0.14, -0.14, 0)
    leg.add(low)
    add(low, new THREE.CylinderGeometry(0.036, 0.03, 0.16, 7), green, { y: -0.06, rz: -side * 0.3 })
    add(low, SPHERE, dark, { y: -0.15, z: 0.04, sx: 0.05, sy: 0.025, sz: 0.075 })
    ;[-1, 0, 1].forEach(k => add(low, new THREE.CylinderGeometry(0.01, 0.006, 0.06, 4), dark, { x: k * 0.026, y: -0.15, z: 0.1, rx: Math.PI / 2 }))
    rig.add(leg)
    return { leg, side }
  })

  // đuôi dài: chuỗi đốt nhỏ dần, vằn xanh sáng/xanh đậm xen kẽ
  const SEG = 11
  const tailSegs = []
  let parent = rig
  for (let i = 0; i < SEG; i++) {
    const g = new THREE.Group()
    const k = i / (SEG - 1)
    const len = 0.17
    g.position.set(0, i === 0 ? bodyY : 0, i === 0 ? -0.36 : -len)
    const r0 = 0.115 * (1 - k * 0.85) + 0.012
    const r1 = 0.115 * (1 - (k + 1 / (SEG - 1)) * 0.85) + 0.012
    const cyl = add(g, new THREE.CylinderGeometry(r1, r0, len, 8), i % 3 === 2 ? dark : green, { z: -len / 2, rx: -Math.PI / 2 })
    cyl.scale.set(1, 1, 0.82)
    if (i < SEG - 3) add(g, new THREE.ConeGeometry(0.018, 0.05, 4), light, { y: r0 * 0.8 + 0.01, z: -len / 2, rx: -0.2 })
    parent.add(g)
    tailSegs.push(g)
    parent = g
  }

  const tag = nameTag('Rồng Nam Mỹ', { width: 1.2, fontSize: 30 })
  tag.position.y = 0.95
  root.add(tag)

  optimize(root)

  function animate(phase, move01, t) {
    const sw = Math.sin(phase) * 0.7 * move01
    legs[0].leg.rotation.x = sw
    legs[3].leg.rotation.x = sw
    legs[1].leg.rotation.x = -sw
    legs[2].leg.rotation.x = -sw
    body.rotation.y = Math.sin(phase) * 0.1 * move01
    body.position.y = Math.abs(Math.sin(phase)) * 0.015 * move01
    const idle = 1 - move01
    tailSegs.forEach((s, i) => {
      s.rotation.y = Math.sin(phase * 1 - i * 0.55) * 0.2 * move01 + Math.sin(t * 1.6 - i * 0.5) * 0.12 * idle
      s.rotation.x = i === 0 ? 0.12 : 0.03
    })
    head.rotation.y = -Math.sin(phase) * 0.12 * move01 + Math.sin(t * 0.9) * 0.18 * idle
    head.rotation.x = Math.sin(t * 1.2) * 0.03
    dewlap.scale.y = 0.12 + Math.sin(t * 2.2) * 0.008
  }

  return { root, animate, scale: 0.95, name: 'Rồng Nam Mỹ' }
}
