import * as THREE from 'three'
import { santaHat, NOEL_RED, NOEL_GOLD } from './noel.js'
import { optimize } from './optimize.js'

// Xe trượt tuyết của ông già Noel do 4 chú chó kéo, bay ngang qua phố thỉnh thoảng.
const SPHERE = new THREE.SphereGeometry(1, 14, 10)
const mats = new Map()
const mat = (color, extra = {}) => {
  const key = `${color}|${JSON.stringify(extra)}`
  if (!mats.has(key)) mats.set(key, new THREE.MeshStandardMaterial({ color, roughness: 0.7, ...extra }))
  return mats.get(key)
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

// chú chó đang chạy, hướng +z
function createDog({ base, patch, ear }) {
  const g = new THREE.Group()
  const body = new THREE.Group()
  g.add(body)
  const fur = mat(base)
  add(body, SPHERE, fur, { y: 0.55, sx: 0.28, sy: 0.27, sz: 0.55 })
  if (patch) add(body, SPHERE, mat(patch), { x: 0.1, y: 0.7, z: -0.05, sx: 0.2, sy: 0.1, sz: 0.28 })
  const head = new THREE.Group()
  head.position.set(0, 0.8, 0.5)
  body.add(head)
  add(head, SPHERE, fur, { sx: 0.2, sy: 0.19, sz: 0.2 })
  add(head, SPHERE, mat(0xf3e6d3), { y: -0.05, z: 0.19, sx: 0.12, sy: 0.1, sz: 0.16 }) // mõm
  add(head, SPHERE, mat(0x1a1a1a), { y: -0.01, z: 0.34, sx: 0.045, sy: 0.04, sz: 0.04 }) // mũi
  ;[-1, 1].forEach(s => {
    add(head, SPHERE, mat(0x111111), { x: s * 0.08, y: 0.06, z: 0.16, sx: 0.03, sy: 0.035, sz: 0.02 })
    add(head, SPHERE, mat(ear ?? base), { x: s * 0.17, y: 0.05, z: -0.02, sx: 0.06, sy: 0.15, sz: 0.1, rz: s * 0.4 }) // tai cụp
  })
  // mũ Noel nhỏ + vòng cổ có chuông
  const hat = santaHat(0.38)
  hat.position.set(0, 0.17, -0.02)
  head.add(hat)
  add(body, new THREE.TorusGeometry(0.17, 0.035, 6, 14), mat(NOEL_RED), { y: 0.78, z: 0.4, ry: Math.PI / 2, rx: 0.2 })
  add(body, SPHERE, mat(NOEL_GOLD, { metalness: 0.7 }), { y: 0.6, z: 0.44, sx: 0.045, sy: 0.045, sz: 0.045 })
  // đuôi
  const tail = new THREE.Group()
  tail.position.set(0, 0.62, -0.52)
  add(tail, new THREE.CylinderGeometry(0.03, 0.05, 0.3, 6), fur, { y: 0.1, rx: -0.9 })
  body.add(tail)
  const legs = [[-0.13, 0.32], [0.13, 0.32], [-0.13, -0.3], [0.13, -0.3]].map(([x, z]) => {
    const leg = new THREE.Group()
    leg.position.set(x, 0.45, z)
    add(leg, new THREE.CylinderGeometry(0.05, 0.045, 0.45, 6), fur, { y: -0.22 })
    add(leg, SPHERE, mat(0xf3e6d3), { y: -0.46, z: 0.03, sx: 0.06, sy: 0.04, sz: 0.09 })
    g.add(leg)
    return leg
  })
  function animate(phase) {
    const s = Math.sin(phase) * 1.0
    legs[0].rotation.x = s
    legs[3].rotation.x = s
    legs[1].rotation.x = -s
    legs[2].rotation.x = -s
    body.position.y = Math.abs(Math.sin(phase)) * 0.12
    body.rotation.x = Math.sin(phase) * 0.06
    tail.rotation.z = Math.sin(phase * 2) * 0.5
    head.rotation.x = Math.sin(phase + 1) * 0.08
  }
  return { group: g, animate }
}

function bubbleSprite(text) {
  const c = document.createElement('canvas')
  c.width = 512
  c.height = 160
  const g = c.getContext('2d')
  g.fillStyle = 'rgba(255,255,255,0.95)'
  g.beginPath()
  g.roundRect(10, 10, 492, 110, 44)
  g.fill()
  g.beginPath()
  g.moveTo(230, 118)
  g.lineTo(256, 152)
  g.lineTo(280, 118)
  g.fill()
  g.fillStyle = '#c62828'
  g.font = 'bold 66px system-ui, sans-serif'
  g.textAlign = 'center'
  g.textBaseline = 'middle'
  g.fillText(text, 256, 66)
  const tex = new THREE.CanvasTexture(c)
  tex.colorSpace = THREE.SRGBColorSpace
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, opacity: 0 }))
  sprite.scale.set(6, 1.9, 1)
  return sprite
}

export function createSleigh() {
  const root = new THREE.Group()
  const rig = new THREE.Group() // hướng +z là phía trước
  root.add(rig)
  rig.scale.setScalar(1.7)

  // thân xe
  const sleigh = new THREE.Group()
  rig.add(sleigh)
  add(sleigh, new THREE.BoxGeometry(1.2, 0.5, 1.8), mat(NOEL_RED, { roughness: 0.4 }), { y: 0.7 })
  add(sleigh, new THREE.BoxGeometry(1.26, 0.1, 1.86), mat(NOEL_GOLD, { metalness: 0.5, roughness: 0.3 }), { y: 0.97 })
  add(sleigh, new THREE.CylinderGeometry(0.6, 0.6, 0.5, 14, 1, false, 0, Math.PI), mat(NOEL_RED, { roughness: 0.4 }), { y: 0.7, z: 0.9, rz: Math.PI / 2, ry: Math.PI / 2 })
  add(sleigh, new THREE.BoxGeometry(1.2, 0.7, 0.14), mat(NOEL_RED, { roughness: 0.4 }), { y: 1.2, z: -0.85, rx: -0.25 })
  ;[-1, 1].forEach(s => {
    add(sleigh, new THREE.TorusGeometry(0.75, 0.05, 6, 16, Math.PI * 0.8), mat(NOEL_GOLD, { metalness: 0.7, roughness: 0.25 }), { x: s * 0.5, y: 0.38, z: 0.2, ry: Math.PI / 2, rz: Math.PI * 0.55 })
    add(sleigh, new THREE.CylinderGeometry(0.03, 0.03, 0.35, 5), mat(NOEL_GOLD, { metalness: 0.7 }), { x: s * 0.5, y: 0.52, z: 0.2 })
  })
  // ông già Noel
  const santa = new THREE.Group()
  santa.position.set(0, 0.95, -0.1)
  sleigh.add(santa)
  add(santa, new THREE.CapsuleGeometry(0.3, 0.35, 6, 14), mat(NOEL_RED), { y: 0.45 })
  add(santa, new THREE.CylinderGeometry(0.31, 0.31, 0.08, 14), mat(0x222222), { y: 0.35 })
  add(santa, new THREE.BoxGeometry(0.12, 0.1, 0.03), mat(NOEL_GOLD, { metalness: 0.6 }), { y: 0.35, z: 0.31 })
  add(santa, SPHERE, mat(0xffd9b8), { y: 1.0, sx: 0.23, sy: 0.22, sz: 0.22 })
  ;[-0.17, 0, 0.17].forEach((x, i) => add(santa, SPHERE, mat(0xffffff, { roughness: 0.95 }), { x, y: 0.82 - (i === 1 ? 0.08 : 0), z: 0.17, sx: 0.12, sy: 0.14, sz: 0.1 })) // râu
  add(santa, SPHERE, mat(0xffffff), { y: 0.93, z: 0.22, sx: 0.12, sy: 0.04, sz: 0.04 }) // ria mép
  add(santa, SPHERE, mat(0xff8a80), { y: 0.97, z: 0.22, sx: 0.04, sy: 0.04, sz: 0.04 })
  ;[-0.08, 0.08].forEach(x => add(santa, SPHERE, mat(0x111111), { x, y: 1.05, z: 0.2, sx: 0.025, sy: 0.025, sz: 0.02 }))
  const hat = santaHat(0.85)
  hat.position.set(0, 1.18, -0.02)
  santa.add(hat)
  ;[-1, 1].forEach(s => add(santa, new THREE.CapsuleGeometry(0.07, 0.35, 4, 8), mat(NOEL_RED), { x: s * 0.33, y: 0.55, z: 0.25, rx: 1.2, rz: s * 0.2 }))
  // bao quà phía sau
  const sack = new THREE.Group()
  sack.position.set(0, 1.0, -0.85)
  sleigh.add(sack)
  add(sack, SPHERE, mat(0x8d5b3a, { roughness: 0.9 }), { y: 0.4, sx: 0.55, sy: 0.6, sz: 0.5 })
  add(sack, new THREE.TorusGeometry(0.28, 0.05, 6, 14), mat(NOEL_GOLD), { y: 0.95, rx: Math.PI / 2 })
  ;[[-0.2, 1.05, 0.05, 0x3a86ff], [0.15, 1.1, -0.05, 0x2ecc71], [0.0, 1.2, 0.1, 0xff7ac8]].forEach(([x, y, z, c], i) => {
    add(sack, new THREE.BoxGeometry(0.28, 0.28, 0.28), mat(c, { roughness: 0.5 }), { x, y, z, ry: i, rz: 0.2 * (i - 1) })
    add(sack, new THREE.BoxGeometry(0.3, 0.05, 0.05), mat(0xffffff), { x, y: y + 0.14, z, ry: i })
  })
  ;[[0.5, 0.95, -0.55, 0xffc83d], [-0.5, 0.9, -0.6, 0xef476f]].forEach(([x, y, z, c], i) => add(sleigh, new THREE.BoxGeometry(0.3, 0.3, 0.3), mat(c, { roughness: 0.5 }), { x, y, z, ry: i * 0.6 }))

  // 4 chú chó kéo xe, dây cương nối vào xe
  const dogSpecs = [
    { base: 0xc88a4a, ear: 0x7a4b22 }, { base: 0xfafafa, patch: 0x222222 }, { base: 0x2b2b2e, ear: 0x111111 }, { base: 0xe0b060, patch: 0xfafafa },
  ]
  const dogs = dogSpecs.map((spec, i) => {
    const dog = createDog(spec)
    const row = Math.floor(i / 2)
    dog.group.position.set(i % 2 ? 0.5 : -0.5, 0, 2.4 + row * 1.3)
    rig.add(dog.group)
    return dog
  })
  ;[-0.5, 0.5].forEach(x => add(rig, new THREE.CylinderGeometry(0.012, 0.012, 3.0, 4), mat(0x5d4037), { x, y: 0.7, z: 1.7, rx: Math.PI / 2 }))

  optimize(root)

  const bubble = bubbleSprite('Hô hô hô! 🎅')
  bubble.position.set(0, 4.6, 0)
  root.add(bubble)

  // trạng thái chuyến bay
  const state = { active: false, t: 0, dir: 1, x0: 0, z: 0, y: 0, shouted: false, nextIn: 14, onShout: null, speed: 12, span: 90, shoutT: 0, shoutDur: 4.6 }
  root.visible = false

  function start(heroPos) {
    state.active = true
    state.t = 0
    state.dir = Math.random() < 0.5 ? 1 : -1
    state.x0 = heroPos.x - state.dir * state.span / 2
    state.z = heroPos.z - 12
    state.y = 6.9
    state.shouted = false
    state.shoutT = 0
    root.visible = true
  }

  function update(dt, time, heroPos) {
    if (!state.active) {
      state.nextIn -= dt
      if (state.nextIn <= 0) start(heroPos)
      return
    }
    state.t += dt
    const x = state.x0 + state.dir * state.speed * state.t
    const y = state.y + Math.sin(state.t * 1.6) * 0.6
    root.position.set(x, y, state.z)
    rig.rotation.y = state.dir > 0 ? Math.PI / 2 : -Math.PI / 2
    rig.rotation.z = Math.sin(state.t * 1.6 + 1) * 0.04
    const phase = state.t * 11
    dogs.forEach((d, i) => d.animate(phase + i * 0.9))
    // hô hô hô khi bay ngang qua trước mặt nhân vật
    if (!state.shouted && Math.abs(x - heroPos.x) < 9) {
      state.shouted = true
      state.shoutT = 0
      state.onShout?.()
    }
    if (state.shouted) {
      state.shoutT += dt
      bubble.material.opacity = THREE.MathUtils.clamp(Math.min(state.shoutT * 4, (state.shoutDur - state.shoutT) * 3), 0, 1)
    }
    bubble.position.set(0, 4.8, 0)
    if (state.t * state.speed > state.span + 6) {
      state.active = false
      root.visible = false
      bubble.material.opacity = 0
      state.nextIn = 40 + Math.random() * 40
    }
  }

  return { root, update, start, state }
}
