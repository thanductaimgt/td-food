import * as THREE from 'three'
import { logoTexture, decal, ORANGE, BLACK, REFLECT } from './uniform.js'
import { optimize } from './optimize.js'

// Người bán hàng đứng sau quầy: nam hoặc nữ (ngẫu nhiên theo quán), mặc áo khoác đồng phục ShopeeFood cam
// (cổ/bo tay đen, dải phản quang) và đội mũ lưỡi trai cam có logo, đeo tạp dề màu quầy.
// Toàn bộ thân dùng một chất liệu tô màu theo đỉnh nên mỗi người chỉ tốn vài lượt vẽ.
const bodyMat = new THREE.MeshStandardMaterial({ color: 0xffffff, vertexColors: true, roughness: 0.72 })
const faceMat = new THREE.MeshBasicMaterial({ color: 0xffffff, vertexColors: true })
const SPHERE = new THREE.SphereGeometry(1, 14, 10)
const CYL = new THREE.CylinderGeometry(1, 1, 1, 12)

let chestTex = null
let capTex = null

const SKINS = [0xf5cfae, 0xeebf9a, 0xe0a982, 0xf8d9bf]
const HAIRS = [0x1d1b22, 0x2b1d17, 0x4a3022, 0x6b4a32]

function part(parent, geo, hex, mat, { x = 0, y = 0, z = 0, sx = 1, sy = 1, sz = 1, rx = 0, ry = 0, rz = 0 } = {}) {
  const g = geo.clone()
  const n = g.attributes.position.count
  const c = new THREE.Color(hex)
  const col = new Float32Array(n * 3)
  for (let i = 0; i < n; i++) col.set([c.r, c.g, c.b], i * 3)
  g.setAttribute('color', new THREE.BufferAttribute(col, 3))
  const m = new THREE.Mesh(g, mat)
  m.position.set(x, y, z)
  m.scale.set(sx, sy, sz)
  m.rotation.set(rx, ry, rz)
  m.castShadow = true
  parent.add(m)
  return m
}

export function createSeller({ female = false, apron = 0xffffff, seed = 1 } = {}) {
  chestTex ??= logoTexture(300, 160, { stacked: true })
  capTex ??= logoTexture(160, 160, { icon: true })
  const rnd = (() => {
    let s = seed * 9301 + 49297
    return () => ((s = (s * 233280 + 1) % 4294967296) / 4294967296)
  })()
  const skin = SKINS[Math.floor(rnd() * SKINS.length)]
  const hair = HAIRS[Math.floor(rnd() * HAIRS.length)]

  const root = new THREE.Group()
  const rig = new THREE.Group()
  rig.scale.setScalar(0.92)
  root.add(rig)

  // chân (quần đen) + thân áo + tạp dề
  ;[-1, 1].forEach(s => part(rig, CYL, 0x1b1b20, bodyMat, { x: s * 0.14, y: 0.4, sx: 0.085, sy: 0.8, sz: 0.085 }))
  part(rig, CYL, ORANGE, bodyMat, { y: 1.38, sx: 0.29, sy: 0.72, sz: 0.27 })
  part(rig, CYL, BLACK, bodyMat, { y: 1.04, sx: 0.285, sy: 0.1, sz: 0.265 })
  part(rig, CYL, BLACK, bodyMat, { y: 1.78, sx: 0.16, sy: 0.1, sz: 0.15 })
  part(rig, CYL, REFLECT, bodyMat, { y: 1.57, sx: 0.3, sy: 0.045, sz: 0.28 })
  part(rig, new THREE.BoxGeometry(1, 1, 1), apron, bodyMat, { y: 1.18, z: 0.275, sx: 0.4, sy: 0.4, sz: 0.03 })
  part(rig, CYL, skin, bodyMat, { y: 1.83, sx: 0.07, sy: 0.12, sz: 0.07 })
  const chest = decal(chestTex, 0.28, 0.15)
  chest.position.set(0.0, 1.5, 0.282)
  rig.add(chest)

  // tay: sleeve cam + bo tay đen + bàn tay
  const arms = [-1, 1].map(side => {
    const arm = new THREE.Group()
    arm.position.set(side * 0.36, 1.66, 0)
    part(arm, SPHERE, ORANGE, bodyMat, { sx: 0.13, sy: 0.13, sz: 0.13 })
    part(arm, CYL, ORANGE, bodyMat, { y: -0.2, sx: 0.075, sy: 0.36, sz: 0.075 })
    part(arm, CYL, REFLECT, bodyMat, { y: -0.1, sx: 0.082, sy: 0.05, sz: 0.082 })
    part(arm, CYL, BLACK, bodyMat, { y: -0.4, sx: 0.075, sy: 0.07, sz: 0.075 })
    part(arm, SPHERE, skin, bodyMat, { y: -0.5, sx: 0.07, sy: 0.07, sz: 0.07 })
    arm.rotation.z = side * 0.12
    rig.add(arm)
    return arm
  })

  // đầu: mặt, tóc, mũ lưỡi trai cam
  const head = new THREE.Group()
  head.position.y = 2.1
  rig.add(head)
  part(head, SPHERE, skin, faceMat, { sx: 0.4, sy: 0.39, sz: 0.38 })
  ;[-1, 1].forEach(s => {
    part(head, SPHERE, 0x2b1b14, faceMat, { x: s * 0.15, y: -0.03, z: 0.35, sx: 0.06, sy: 0.09, sz: 0.04 })
    part(head, SPHERE, 0xffffff, faceMat, { x: s * 0.15 + 0.02, y: 0.01, z: 0.385, sx: 0.02, sy: 0.02, sz: 0.02 })
    part(head, SPHERE, 0xff9fb5, faceMat, { x: s * 0.25, y: -0.14, z: 0.29, sx: 0.07, sy: 0.04, sz: 0.03 })
  })
  part(head, new THREE.TorusGeometry(1, 0.2, 6, 12, Math.PI), 0x8a3b3b, faceMat, { y: -0.15, z: 0.37, sx: 0.06, sy: 0.05, sz: 0.05, rz: Math.PI })
  // tóc: nam thì ngắn, nữ thì dài buộc đuôi ngựa
  part(head, SPHERE, hair, faceMat, { y: 0.06, z: -0.05, sx: 0.43, sy: 0.4, sz: 0.4 })
  if (female) {
    part(head, SPHERE, hair, faceMat, { y: -0.2, z: -0.38, sx: 0.14, sy: 0.3, sz: 0.12, rx: 0.3 })
    ;[-1, 1].forEach(s => part(head, SPHERE, hair, faceMat, { x: s * 0.38, y: -0.1, z: 0.0, sx: 0.07, sy: 0.3, sz: 0.2 }))
  }
  // mũ lưỡi trai cam
  part(head, new THREE.SphereGeometry(1, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.5), ORANGE, faceMat, { y: 0.1, sx: 0.46, sy: 0.4, sz: 0.46 })
  part(head, CYL, ORANGE, faceMat, { y: 0.28, z: 0.4, sx: 0.3, sy: 0.03, sz: 0.2, rx: 0.15 })
  const cap = decal(capTex, 0.2, 0.2)
  cap.position.set(0, 0.33, 0.43)
  cap.rotation.x = -0.35
  head.add(cap)

  optimize(root)

  // t: giây; phase: lệch pha riêng của từng người
  function animate(t, phase) {
    const k = t * 1.8 + phase
    root.children[0].position.y = Math.sin(k) * 0.012
    arms[0].rotation.x = -0.25 + Math.sin(k * 1.3) * 0.18
    arms[1].rotation.x = -0.25 + Math.sin(k * 1.3 + 1.7) * 0.18
    head.rotation.y = Math.sin(t * 0.8 + phase * 2) * 0.35
    head.rotation.x = Math.sin(t * 1.1 + phase) * 0.04
  }

  return { root, animate, female }
}
