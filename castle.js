import * as THREE from 'three'
import { optimize } from './optimize.js'

// Lâu đài kiểu Disneyland giữa hồ phun nước cầu vồng, có đèn sáng.
const RAINBOW = [0xff3b30, 0xff9500, 0xffd60a, 0x34c759, 0x32ade6, 0x5856d6, 0xbf5af2]
const SPHERE = new THREE.SphereGeometry(1, 14, 10)

const std = (color, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.7, ...extra })
const glowWindow = () => new THREE.MeshStandardMaterial({ color: 0xffe9a8, emissive: 0xffc94a, emissiveIntensity: 1.2, roughness: 0.4 })

function add(parent, geometry, material, { x = 0, y = 0, z = 0, sx = 1, sy = 1, sz = 1, rx = 0, ry = 0, rz = 0 } = {}) {
  const m = new THREE.Mesh(geometry, material)
  m.position.set(x, y, z)
  m.scale.set(sx, sy, sz)
  m.rotation.set(rx, ry, rz)
  m.castShadow = true
  parent.add(m)
  return m
}

function tower(parent, x, z, radius, height, roofColor, { y = 0, windows = 3 } = {}) {
  const g = new THREE.Group()
  g.position.set(x, y, z)
  add(g, new THREE.CylinderGeometry(radius, radius * 1.08, height, 14), std(0xfff1f6, { emissive: 0x331a24, emissiveIntensity: 0.4 }), { y: height / 2 })
  add(g, new THREE.TorusGeometry(radius * 1.02, 0.05, 6, 20), std(0xffd54f, { metalness: 0.4 }), { y: height, rx: Math.PI / 2 })
  add(g, new THREE.ConeGeometry(radius * 1.3, radius * 3.2, 14), std(roofColor, { emissive: roofColor, emissiveIntensity: 0.25 }), { y: height + radius * 1.6 })
  add(g, SPHERE, std(0xffd54f, { metalness: 0.6, emissive: 0xffb300, emissiveIntensity: 0.5 }), { y: height + radius * 3.25, sx: 0.12, sy: 0.12, sz: 0.12 })
  for (let i = 0; i < windows; i++) {
    const a = (i / windows) * Math.PI * 2 + 0.6
    add(g, new THREE.BoxGeometry(0.16, 0.3, 0.06), glowWindow(), { x: Math.sin(a) * radius * 0.98, y: height * (0.45 + 0.18 * (i % 2)), z: Math.cos(a) * radius * 0.98, ry: a })
  }
  parent.add(g)
  return g
}

export function createCastle() {
  const root = new THREE.Group()

  // hồ + viền
  add(root, new THREE.CylinderGeometry(3.6, 3.8, 0.5, 40), std(0xdff1ff, { emissive: 0x2a4a66, emissiveIntensity: 0.3 }), { y: 0.25 })
  add(root, new THREE.TorusGeometry(3.7, 0.16, 8, 48), std(0xffffff), { y: 0.5, rx: Math.PI / 2 })
  const waterMat = new THREE.MeshStandardMaterial({ color: 0x66ccff, emissive: 0x2299ff, emissiveIntensity: 0.9, roughness: 0.15 })
  add(root, new THREE.CylinderGeometry(3.45, 3.45, 0.06, 40), waterMat, { y: 0.52 }).userData.keep = true

  // bệ + thân lâu đài
  const castle = new THREE.Group()
  castle.position.y = 0.5
  root.add(castle)
  add(castle, new THREE.CylinderGeometry(2.1, 2.3, 0.7, 16), std(0xe8d9ff), { y: 0.35 })
  add(castle, new THREE.CylinderGeometry(1.15, 1.25, 3.2, 16), std(0xfff1f6, { emissive: 0x331a24, emissiveIntensity: 0.4 }), { y: 0.7 + 1.6 })
  add(castle, new THREE.ConeGeometry(1.5, 1.9, 16), std(0x4d8dff, { emissive: 0x4d8dff, emissiveIntensity: 0.3 }), { y: 0.7 + 3.2 + 0.95 })
  add(castle, SPHERE, std(0xffd54f, { metalness: 0.6, emissive: 0xffb300, emissiveIntensity: 0.6 }), { y: 0.7 + 3.2 + 2.0, sx: 0.16, sy: 0.16, sz: 0.16 })
  // cổng vòm sáng đèn ở mặt trước (+z)
  add(castle, new THREE.BoxGeometry(1.5, 1.2, 0.9), std(0xfff8ea), { y: 0.7 + 0.6, z: 1.55 })
  add(castle, new THREE.CylinderGeometry(0.4, 0.4, 0.25, 16, 1, false, 0, Math.PI), glowWindow(), { y: 0.7 + 0.5, z: 2.02, rx: Math.PI / 2, ry: 0, rz: 0 })
  add(castle, new THREE.BoxGeometry(0.8, 0.5, 0.25), glowWindow(), { y: 0.7 + 0.25, z: 2.02 })
  ;[-0.45, 0.45].forEach(x => add(castle, new THREE.BoxGeometry(0.18, 0.34, 0.06), glowWindow(), { x, y: 0.7 + 0.82, z: 2.0 }))
  // cửa sổ thân chính
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + 0.3
    add(castle, new THREE.BoxGeometry(0.22, 0.42, 0.06), glowWindow(), { x: Math.sin(a) * 1.2, y: 0.7 + 1.7 + (i % 2) * 0.5, z: Math.cos(a) * 1.2, ry: a })
  }
  // tháp phụ
  const roofs = [0xff6fa5, 0x7c6bff, 0xffb347, 0x4dd0c8]
  ;[[-1.6, 1.0], [1.6, 1.0], [-1.7, -0.9], [1.7, -0.9]].forEach(([x, z], i) => tower(castle, x, z, 0.5, 2.0 + (i % 2) * 0.5, roofs[i], { y: 0.45 }))
  tower(castle, 0, -1.7, 0.55, 2.6, 0xff4d6d, { y: 0.45 })

  // cờ nhỏ trên đỉnh tháp chính
  const flag = new THREE.Mesh(new THREE.PlaneGeometry(0.7, 0.4), new THREE.MeshBasicMaterial({ color: 0xff4d6d, side: THREE.DoubleSide }))
  flag.userData.keep = true
  flag.position.set(0.38, 0.7 + 3.2 + 2.4, 0)
  castle.add(flag)
  add(castle, new THREE.CylinderGeometry(0.02, 0.02, 0.9, 6), std(0xcccccc), { y: 0.7 + 3.2 + 2.3 })

  // đèn màu chiếu lên lâu đài
  const lights = [new THREE.PointLight(0xff7ac8, 22, 11, 2)]
  lights[0].position.set(0, 1.4, 3.0)
  lights.forEach(l => root.add(l))

  // tia nước cầu vồng: mỗi màu một vòng cung từ mép hồ vào gần lâu đài
  const PER = 46
  const N = RAINBOW.length * PER
  const pos = new Float32Array(N * 3)
  const col = new Float32Array(N * 3)
  const seeds = []
  const c = new THREE.Color()
  RAINBOW.forEach((hex, k) => {
    c.set(hex)
    const a = (k / RAINBOW.length) * Math.PI * 2
    for (let i = 0; i < PER; i++) {
      const idx = k * PER + i
      col.set([c.r, c.g, c.b], idx * 3)
      seeds.push({ a: a + (Math.random() - 0.5) * 0.12, u0: i / PER, r0: 3.3, r1: 2.3 + Math.random() * 0.2, h: 2.3 + (k % 3) * 0.35 })
    }
  })
  // vài tia cao ở giữa
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3))
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3))
  const dot = (() => {
    const cv = document.createElement('canvas')
    cv.width = cv.height = 32
    const g = cv.getContext('2d')
    const grad = g.createRadialGradient(16, 16, 0, 16, 16, 16)
    grad.addColorStop(0, 'rgba(255,255,255,1)')
    grad.addColorStop(0.5, 'rgba(255,255,255,0.5)')
    grad.addColorStop(1, 'rgba(255,255,255,0)')
    g.fillStyle = grad
    g.fillRect(0, 0, 32, 32)
    return new THREE.CanvasTexture(cv)
  })()
  const jets = new THREE.Points(geo, new THREE.PointsMaterial({ size: 0.32, map: dot, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }))
  jets.frustumCulled = false
  root.add(jets)

  optimize(root, { flatten: true })

  function update(t) {
    const p = geo.attributes.position.array
    for (let i = 0; i < N; i++) {
      const s = seeds[i]
      const u = (s.u0 + t * 0.35) % 1
      const r = s.r0 + (s.r1 - s.r0) * u
      const y = 0.55 + 4 * s.h * u * (1 - u)
      p[i * 3] = Math.sin(s.a) * r
      p[i * 3 + 1] = y
      p[i * 3 + 2] = Math.cos(s.a) * r
    }
    geo.attributes.position.needsUpdate = true
    // mặt hồ đổi màu cầu vồng chậm
    waterMat.emissive.setHSL((t * 0.08) % 1, 0.85, 0.45)
    waterMat.color.setHSL((t * 0.08 + 0.05) % 1, 0.7, 0.65)
    lights[0].color.setHSL((t * 0.1) % 1, 0.9, 0.65)
    flag.rotation.y = Math.sin(t * 3) * 0.5
  }

  return { root, update }
}
