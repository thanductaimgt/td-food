import * as THREE from 'three'
import { optimize } from './optimize.js'
import { clampPointSize } from './perf.js'

// Cảnh quanh chợ đêm: làng quê hẻo lánh phủ tuyết. Đồi tuyết ở chân trời, các cụm nhà nhỏ sáng đèn (cửa sổ
// phát sáng + quầng sáng), khói bếp, rừng thông và đường mòn, trải xa dọc theo con phố.
const std = (color, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.95, ...extra })

let seed = 20261130
const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296)
const range = (a, b) => a + rnd() * (b - a)

const WALLS = [0x8a6a55, 0x9a7458, 0x7f6a5a, 0xa07f62, 0x8c7766, 0x93705a]
const WINDOW_COLORS = [0xffc66b, 0xffd98f, 0xffb347, 0xffe0a8]

function glowTexture() {
  const c = document.createElement('canvas')
  c.width = c.height = 64
  const g = c.getContext('2d')
  const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32)
  grad.addColorStop(0, 'rgba(255,255,255,1)')
  grad.addColorStop(0.25, 'rgba(255,255,255,0.55)')
  grad.addColorStop(1, 'rgba(255,255,255,0)')
  g.fillStyle = grad
  g.fillRect(0, 0, 64, 64)
  return new THREE.CanvasTexture(c)
}

export function createVillages(scene) {
  const root = new THREE.Group()
  const windows = [] // { x, y, z, c, flick }
  const smokeSources = []

  // ---- đồi tuyết quanh chân trời ----
  const hillMat = std(0xc9d7ee, { roughness: 1 })
  for (let i = 0; i < 26; i++) {
    const a = (i / 26) * Math.PI * 2 + range(-0.1, 0.1)
    const r = range(170, 250)
    const hill = new THREE.Mesh(new THREE.SphereGeometry(1, 14, 8), hillMat)
    hill.scale.set(range(45, 80), range(10, 26), range(40, 70))
    hill.position.set(Math.sin(a) * r, -3, -60 + Math.cos(a) * r)
    root.add(hill)
  }
  // gò thấp gần hơn làm nền cho các làng
  for (let i = 0; i < 18; i++) {
    const side = i % 2 ? 1 : -1
    const hill = new THREE.Mesh(new THREE.SphereGeometry(1, 12, 6), hillMat)
    hill.scale.set(range(20, 40), range(2.5, 6), range(18, 34))
    hill.position.set(side * range(60, 140), -1.2, range(40, -200))
    root.add(hill)
  }

  // ---- các cụm nhà ----
  const clusters = []
  for (let i = 0; i < 20; i++) clusters.push({ x: (i % 2 ? 1 : -1) * range(36, 95), z: range(34, -175), n: 7 + Math.floor(rnd() * 7) }) // làng gần, hai bên phố
  for (let i = 0; i < 10; i++) clusters.push({ x: (i % 2 ? 1 : -1) * range(100, 190), z: range(40, -200), n: 8 + Math.floor(rnd() * 8) }) // làng xa
  for (let i = 0; i < 6; i++) clusters.push({ x: range(-80, 80), z: range(-185, -270), n: 8 + Math.floor(rnd() * 6) }) // làng phía cuối phố
  const houseSpots = []
  const treeSpots = []

  for (const cl of clusters) {
    // đèn đường giữa làng + đống lửa nhỏ
    windows.push({ x: cl.x, y: 2.2, z: cl.z, c: new THREE.Color(0xffd98f), flick: 1.5, phase: rnd() * 6, big: true })
    for (let h = 0; h < cl.n; h++) {
      const a = rnd() * Math.PI * 2
      const r = Math.sqrt(rnd()) * 16
      const x = cl.x + Math.cos(a) * r
      const z = cl.z + Math.sin(a) * r
      if (Math.abs(x) < 30) continue
      if (houseSpots.some(([hx, hz]) => Math.hypot(hx - x, hz - z) < 6)) continue
      houseSpots.push([x, z])
      const w = range(3.4, 5.4)
      const d = range(3.2, 4.8)
      const ht = range(2.2, 3.4)
      const rot = range(-0.5, 0.5)
      const house = new THREE.Group()
      house.position.set(x, 0, z)
      house.rotation.y = rot
      const wall = new THREE.Mesh(new THREE.BoxGeometry(w, ht, d), std(WALLS[Math.floor(rnd() * WALLS.length)]))
      wall.position.y = ht / 2
      house.add(wall)
      const roof = new THREE.Mesh(new THREE.ConeGeometry(0.75, 1, 4), std(0xf2f7ff))
      roof.scale.set(w * 1.08, range(1.5, 2.2), d * 1.12)
      roof.position.y = ht + roof.scale.y / 2
      roof.rotation.y = Math.PI / 4
      house.add(roof)
      if (rnd() < 0.85) {
        const chim = new THREE.Mesh(new THREE.BoxGeometry(0.5, 1.4, 0.5), std(0x4a4044))
        chim.position.set(w * 0.25, ht + 1.0, d * 0.1)
        house.add(chim)
        const cap = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.12, 0.65), std(0xf2f7ff))
        cap.position.set(w * 0.25, ht + 1.75, d * 0.1)
        house.add(cap)
        smokeSources.push({ house, lx: w * 0.25, ly: ht + 1.9, lz: d * 0.1 })
      }
      // cửa sổ: tấm sáng trên tường trước + sau, và điểm sáng cho quầng sáng
      const nWin = 3 + Math.floor(rnd() * 3)
      for (let k = 0; k < nWin; k++) {
        const side = k % 2 ? 1 : -1
        const lx = (k - (nWin - 1) / 2) * (w / nWin)
        const lit = rnd() < 0.9
        const color = WINDOW_COLORS[Math.floor(rnd() * WINDOW_COLORS.length)]
        const win = new THREE.Mesh(new THREE.PlaneGeometry(0.65, 0.8), new THREE.MeshBasicMaterial({ color: lit ? color : 0x23222a }))
        win.position.set(lx, ht * 0.55, (side * d) / 2 + side * 0.01)
        if (side < 0) win.rotation.y = Math.PI
        house.add(win)
        if (lit) {
          const p = new THREE.Vector3(lx, ht * 0.55, (side * d) / 2 + side * 0.3).applyEuler(new THREE.Euler(0, rot, 0)).add(new THREE.Vector3(x, 0, z))
          windows.push({ x: p.x, y: p.y, z: p.z, c: new THREE.Color(color), flick: rnd() < 0.25 ? 0.5 + rnd() * 2 : 0, phase: rnd() * 6 })
        }
      }
      root.add(house)
    }
  }

  // ---- rừng thông thưa (instanced), tránh nhà ----
  for (let i = 0; i < 360; i++) {
    const side = rnd() < 0.5 ? -1 : 1
    treeSpots.push([side * range(24, 140), range(34, -230), range(0.7, 1.45)])
  }
  const trees = treeSpots.filter(t => Math.abs(t[0]) > 24 && !houseSpots.some(([hx, hz]) => Math.hypot(hx - t[0], hz - t[1]) < 7))
  // gộp phần tĩnh (nhà, đồi) theo chất liệu
  optimize(root, { flatten: true })

  // ---- quầng sáng cửa sổ (Points, không bị sương mù làm mờ để thấy làng sáng đèn từ xa) ----
  const n = windows.length
  const positions = new Float32Array(n * 3)
  const colors = new Float32Array(n * 3)
  windows.forEach((w, i) => positions.set([w.x, w.y, w.z], i * 3))
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3))
  const colorAttr = new THREE.BufferAttribute(colors, 3)
  geo.setAttribute('color', colorAttr)
  const glow = new THREE.Points(geo, clampPointSize(new THREE.PointsMaterial({ size: 4.2, map: glowTexture(), vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, sizeAttenuation: true }), 72))
  glow.frustumCulled = false
  root.add(glow)

  // ---- khói bếp (hạt trắng bay lên, mờ dần) ----
  const SM = 4
  const smoke = []
  smokeSources.forEach(src => {
    const base = new THREE.Vector3(src.lx, src.ly, src.lz)
    src.house.updateMatrixWorld(true)
    src.house.localToWorld(base)
    for (let k = 0; k < SM; k++) smoke.push({ base, phase: k / SM })
  })
  const sPos = new Float32Array(smoke.length * 3)
  const sGeo = new THREE.BufferGeometry()
  sGeo.setAttribute('position', new THREE.BufferAttribute(sPos, 3))
  const smokeMat = new THREE.PointsMaterial({ size: 2.2, map: glowTexture(), color: 0xc8d0e0, transparent: true, depthWrite: false, opacity: 0.28 })
  const smokePoints = new THREE.Points(sGeo, smokeMat)
  smokePoints.frustumCulled = false
  root.add(smokePoints)

  scene.add(root)

  function update(t) {
    for (let i = 0; i < n; i++) {
      const w = windows[i]
      const k = (w.flick ? 0.78 + 0.22 * Math.sin(t * w.flick + w.phase) : 1) * (w.big ? 1.3 : 1)
      colors[i * 3] = w.c.r * k
      colors[i * 3 + 1] = w.c.g * k
      colors[i * 3 + 2] = w.c.b * k
    }
    colorAttr.needsUpdate = true
    for (let i = 0; i < smoke.length; i++) {
      const s = smoke[i]
      const u = (s.phase + t * 0.08) % 1
      sPos[i * 3] = s.base.x + Math.sin(u * 6 + i) * 0.6 + u * 2.2
      sPos[i * 3 + 1] = s.base.y + u * 5.5
      sPos[i * 3 + 2] = s.base.z + Math.cos(u * 5 + i) * 0.4
    }
    sGeo.attributes.position.needsUpdate = true
  }

  return { root, update, houses: n }
}
