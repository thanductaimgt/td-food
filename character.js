import * as THREE from 'three'
import { santaHat, stripedMaterial } from './noel.js'
import { optimize } from './optimize.js'

// Nhân vật nữ chibi: váy hồng nhạt hoặc xanh băng, tóc nâu dài uốn lượn, giày trắng.
const mat = (color, opts = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.7, ...opts })
const SKIN = 0xffdcc2
const HAIR_A = 0x8a5a3b
const HAIR_B = 0x9b6844

export const DRESSES = {
  pink: { main: 0xf8c8dc, trim: 0xf48fb1, accent: 0xffffff },
  ice: { main: 0xbfe5f4, trim: 0x7cc4e4, accent: 0xffffff },
}

function add(parent, geometry, material, { x = 0, y = 0, z = 0, sx = 1, sy = 1, sz = 1, rx = 0, ry = 0, rz = 0 } = {}) {
  const m = new THREE.Mesh(geometry, material)
  m.position.set(x, y, z)
  m.scale.set(sx, sy, sz)
  m.rotation.set(rx, ry, rz)
  m.castShadow = true
  parent.add(m)
  return m
}

function tube(points, radius, material) {
  const curve = new THREE.CatmullRomCurve3(points.map(p => new THREE.Vector3(...p)))
  const m = new THREE.Mesh(new THREE.TubeGeometry(curve, 20, radius, 6), material)
  m.castShadow = true
  return m
}

export function createHero() {
  const root = new THREE.Group()
  const body = new THREE.Group()
  body.scale.setScalar(0.82)
  root.add(body)

  const skin = mat(SKIN)
  const white = mat(0xffffff)
  const dressMain = mat(DRESSES.pink.main)
  const dressTrim = mat(DRESSES.pink.trim)
  const tulle = mat(0xffffff, { transparent: true, opacity: 0.75 })
  const hairA = mat(HAIR_A, { roughness: 0.45 })
  const hairB = mat(HAIR_B, { roughness: 0.45 })
  const dark = new THREE.MeshBasicMaterial({ color: 0x2b1b14 })
  const shine = new THREE.MeshBasicMaterial({ color: 0xffffff })

  // chân + giày trắng
  const legs = [-1, 1].map(side => {
    const leg = new THREE.Group()
    leg.position.set(side * 0.16, 0.7, 0)
    add(leg, new THREE.CylinderGeometry(0.06, 0.055, 0.46, 10), skin, { y: -0.23 })
    add(leg, new THREE.CylinderGeometry(0.075, 0.075, 0.14, 10), white, { y: -0.43 })
    add(leg, new THREE.SphereGeometry(1, 16, 12), white, { y: -0.57, z: 0.05, sx: 0.14, sy: 0.1, sz: 0.25 })
    add(leg, new THREE.SphereGeometry(1, 8, 6), dressTrim, { y: -0.5, z: 0.17, sx: 0.05, sy: 0.04, sz: 0.05 }) // nơ nhỏ trên giày
    return leg
  })
  legs.forEach(l => body.add(l))

  // váy xòe + lớp ren + viền
  const skirt = new THREE.Group()
  body.add(skirt)
  add(skirt, new THREE.CylinderGeometry(0.3, 0.64, 0.75, 28), dressMain, { y: 1.0 })
  add(skirt, new THREE.CylinderGeometry(0.3, 0.7, 0.3, 28), tulle, { y: 0.78 })
  add(skirt, new THREE.TorusGeometry(0.67, 0.045, 8, 32), white, { y: 0.64, rx: Math.PI / 2 })

  // thân áo, eo, nơ sau lưng, cổ áo
  add(body, new THREE.CylinderGeometry(0.26, 0.29, 0.42, 20), dressMain, { y: 1.58 })
  add(body, new THREE.TorusGeometry(0.295, 0.04, 8, 24), dressTrim, { y: 1.37, rx: Math.PI / 2 })
  const bow = new THREE.Group()
  bow.position.set(0, 1.4, -0.3)
  add(bow, new THREE.SphereGeometry(1, 12, 8), dressTrim, { x: -0.13, sx: 0.13, sy: 0.1, sz: 0.06, rz: 0.4 })
  add(bow, new THREE.SphereGeometry(1, 12, 8), dressTrim, { x: 0.13, sx: 0.13, sy: 0.1, sz: 0.06, rz: -0.4 })
  add(bow, new THREE.SphereGeometry(0.05, 8, 8), dressTrim)
  add(bow, new THREE.BoxGeometry(0.06, 0.26, 0.02), dressTrim, { x: -0.06, y: -0.17, rz: 0.25 })
  add(bow, new THREE.BoxGeometry(0.06, 0.26, 0.02), dressTrim, { x: 0.06, y: -0.17, rz: -0.25 })
  body.add(bow)
  add(body, new THREE.TorusGeometry(0.17, 0.04, 8, 20), white, { y: 1.8, rx: Math.PI / 2 })
  add(body, new THREE.CylinderGeometry(0.07, 0.08, 0.14, 10), skin, { y: 1.84 })

  // tay (phồng tay áo)
  const arms = [-1, 1].map(side => {
    const arm = new THREE.Group()
    arm.position.set(side * 0.33, 1.68, 0)
    add(arm, new THREE.SphereGeometry(0.13, 12, 10), dressMain)
    add(arm, new THREE.CylinderGeometry(0.045, 0.04, 0.4, 8), skin, { y: -0.24 })
    add(arm, new THREE.SphereGeometry(0.06, 10, 8), skin, { y: -0.47 })
    arm.rotation.z = side * 0.12
    body.add(arm)
    return arm
  })

  // cây gậy bida vằn trắng đỏ (kẹo gậy Noel) cầm ở tay phải
  const cue = new THREE.Group()
  cue.position.set(0, -0.55, 0.02)
  cue.rotation.set(0.85, 0, 0.14)
  add(cue, new THREE.CylinderGeometry(0.03, 0.055, 2.0, 14), stripedMaterial(14), { y: 0.55 })
  add(cue, new THREE.CylinderGeometry(0.034, 0.034, 0.12, 12), mat(0xffd54f, { metalness: 0.6, roughness: 0.3 }), { y: 1.5 }) // đầu nối vàng
  add(cue, new THREE.CylinderGeometry(0.029, 0.034, 0.06, 12), mat(0x3a86ff), { y: 1.59 }) // đầu gậy bôi phấn xanh
  add(cue, new THREE.CylinderGeometry(0.06, 0.058, 0.12, 12), mat(0xb3202e), { y: -0.48 }) // đuôi gậy
  add(cue, new THREE.TorusGeometry(0.06, 0.018, 6, 14), mat(0xffd54f, { metalness: 0.6 }), { y: -0.34, rx: Math.PI / 2 })
  ;[-1, 1].forEach(sx => add(cue, new THREE.SphereGeometry(1, 10, 8), mat(0xd62839), { x: sx * 0.07, y: 0.22, z: 0.05, sx: 0.07, sy: 0.04, sz: 0.04, rz: sx * 0.3 })) // nơ đỏ ở chỗ cầm
  add(cue, new THREE.SphereGeometry(0.035, 8, 8), mat(0xd62839), { y: 0.22, z: 0.05 })
  arms[0].add(cue)
  arms[0].rotation.x = -0.55

  // đầu + khuôn mặt
  const head = new THREE.Group()
  head.position.y = 2.12
  body.add(head)
  add(head, new THREE.SphereGeometry(0.42, 28, 20), skin, { sy: 0.97, sz: 0.95 })
  ;[-1, 1].forEach(side => {
    add(head, new THREE.SphereGeometry(1, 12, 10), dark, { x: side * 0.15, y: -0.03, z: 0.375, sx: 0.065, sy: 0.1, sz: 0.04 })
    add(head, new THREE.SphereGeometry(0.022, 8, 8), shine, { x: side * 0.15 + 0.02, y: 0.01, z: 0.41 })
    add(head, new THREE.SphereGeometry(1, 10, 8), mat(0xff9fb5, { transparent: true, opacity: 0.7 }), { x: side * 0.255, y: -0.15, z: 0.31, sx: 0.075, sy: 0.04, sz: 0.03, ry: side * 0.7 })
    add(head, new THREE.BoxGeometry(0.1, 0.016, 0.016), hairA, { x: side * 0.15, y: 0.1, z: 0.385, rz: side * -0.15 })
  })
  add(head, new THREE.TorusGeometry(0.05, 0.011, 6, 14, Math.PI), dark, { y: -0.17, z: 0.395, rz: Math.PI })

  // tóc: nón tóc ngả ra sau, mái bằng, hai lọn mai, tóc dài sau lưng uốn lượn
  add(head, new THREE.SphereGeometry(0.455, 28, 18, 0, Math.PI * 2, 0, Math.PI * 0.58), hairA, { z: -0.03, rx: -0.55 })
  ;[-0.3, -0.15, 0, 0.15, 0.3].forEach((x, i) =>
    add(head, new THREE.SphereGeometry(1, 12, 8), i % 2 ? hairB : hairA, { x, y: 0.2 - 0.03 * Math.abs(x) * 3, z: 0.33, sx: 0.14, sy: 0.1, sz: 0.1, rz: -x * 1.6 }),
  )
  ;[-1, 1].forEach(side => {
    const lock = tube(
      [[side * 0.4, 0.1, 0.08], [side * 0.45, -0.15, 0.05], [side * 0.43, -0.42, 0.1], [side * 0.5, -0.62, 0.2]],
      0.075,
      hairA,
    )
    head.add(lock)
  })
  const backHair = new THREE.Group()
  head.add(backHair)
  for (let k = 0; k < 9; k++) {
    const u = (k - 4) / 4
    const wave = k % 2 ? 0.05 : -0.05
    const endY = -1.0 + 0.1 * Math.abs(u)
    backHair.add(
      tube(
        [
          [u * 0.3, 0.2, -0.3],
          [u * 0.38, -0.05, -0.45],
          [u * 0.41 + wave, -0.35, -0.5],
          [u * 0.43 - wave, -0.7, -0.5],
          [u * 0.5 + wave, endY, -0.44],
          [u * 0.62 + Math.sign(u || 1) * 0.08, endY - 0.07, -0.34], // đuôi tóc uốn cong ra ngoài
        ],
        0.09,
        k % 2 ? hairB : hairA,
      ),
    )
  }
  // mũ ông già Noel
  const hat = santaHat(1.45)
  hat.position.set(0.02, 0.36, -0.02)
  hat.rotation.set(-0.3, 0, 0.18)
  head.add(hat)
  // nơ cài tóc
  const hairBow = new THREE.Group()
  hairBow.position.set(-0.33, 0.28, 0.16)
  add(hairBow, new THREE.ConeGeometry(0.1, 0.2, 8), dressTrim, { x: -0.1, rz: Math.PI / 2 })
  add(hairBow, new THREE.ConeGeometry(0.1, 0.2, 8), dressTrim, { x: 0.1, rz: -Math.PI / 2 })
  add(hairBow, new THREE.SphereGeometry(0.05, 8, 8), white)
  head.add(hairBow)

  optimize(root)

  function setDress(name) {
    const d = DRESSES[name] ?? DRESSES.pink
    dressMain.color.set(d.main)
    dressTrim.color.set(d.trim)
  }

  // phase: pha bước chân, move01: 0 đứng yên → 1 đi, t: thời gian (giây)
  function animate(phase, move01, t) {
    const swing = Math.sin(phase) * 0.75 * move01
    legs[0].rotation.x = swing
    legs[1].rotation.x = -swing
    arms[0].rotation.x = -0.55 - swing * 0.12 // tay cầm gậy ít đung đưa
    arms[1].rotation.x = swing * 0.8
    skirt.rotation.z = Math.sin(phase * 0.5) * 0.05 * move01
    backHair.rotation.x = 0.04 + Math.abs(Math.cos(phase)) * 0.07 * move01 + Math.sin(t * 1.6) * 0.012
    backHair.rotation.z = Math.sin(phase * 0.5) * 0.05 * move01
    body.position.y = Math.abs(Math.sin(phase)) * 0.09 * move01 + Math.sin(t * 2) * 0.008
  }

  return { root, setDress, animate }
}
