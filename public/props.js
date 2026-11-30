import * as THREE from 'three'

// Mô hình 3D theo loại món, dựng từ khối cơ bản (~1.8 đơn vị). Gốc ở đáy, hướng +z là mặt trước.
const materials = new Map()
const mat = (color, opts = {}) => {
  const key = `${color}|${JSON.stringify(opts)}`
  if (!materials.has(key)) materials.set(key, new THREE.MeshStandardMaterial({ color, roughness: 0.65, ...opts }))
  return materials.get(key)
}
const glass = (color, opacity = 0.8) => mat(color, { transparent: true, opacity, roughness: 0.2 })
const geos = new Map()
const geo = (name, make) => {
  if (!geos.has(name)) geos.set(name, make())
  return geos.get(name)
}
const sphere = (r = 1) => geo(`s${r}`, () => new THREE.SphereGeometry(r, 16, 12))
const cyl = (rt, rb, h, seg = 20) => geo(`c${rt}|${rb}|${h}|${seg}`, () => new THREE.CylinderGeometry(rt, rb, h, seg))
const box = (w, h, d) => geo(`b${w}|${h}|${d}`, () => new THREE.BoxGeometry(w, h, d))
const torus = (r, t) => geo(`t${r}|${t}`, () => new THREE.TorusGeometry(r, t, 8, 24))

function add(group, geometry, material, { x = 0, y = 0, z = 0, sx = 1, sy = 1, sz = 1, rx = 0, ry = 0, rz = 0 } = {}) {
  const m = new THREE.Mesh(geometry, material)
  m.position.set(x, y, z)
  m.scale.set(sx, sy, sz)
  m.rotation.set(rx, ry, rz)
  group.add(m)
  return m
}

// bộ sinh số giả ngẫu nhiên cố định để mô hình giống nhau mỗi lần tải
const rng = seed => () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296)

function steam(g, y, color = 0xffffff) {
  ;[0, 1, 2].forEach(i => add(g, sphere(0.18 + i * 0.05), glass(color, 0.45 - i * 0.1), { x: 0.05 * i, y: y + i * 0.3, z: 0.03 * i }))
}

const builders = {
  fried_chicken(brand) {
    const g = new THREE.Group()
    const red = brand === 'jollibee' ? 0xe3151d : 0xd32f2f
    add(g, cyl(0.62, 0.46, 0.95), mat(red), { y: 0.48 })
    add(g, cyl(0.64, 0.64, 0.08), mat(0xffffff), { y: 0.97 })
    add(g, box(0.62, 0.42, 0.03), mat(brand === 'jollibee' ? 0xffc400 : 0xfff3e0), { y: 0.5, z: 0.55 })
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2
      const leg = new THREE.Group()
      add(leg, sphere(0.26), mat(0xe0a030, { roughness: 0.4 }), { y: 0.1, sx: 1, sy: 0.85, sz: 0.85 })
      add(leg, cyl(0.045, 0.045, 0.36, 8), mat(0xfff3e0), { y: -0.28 })
      add(leg, sphere(0.07), mat(0xfff3e0), { y: -0.46 })
      leg.position.set(Math.sin(a) * 0.3, 1.25, Math.cos(a) * 0.3)
      leg.rotation.set(Math.cos(a) * 0.7, 0, -Math.sin(a) * 0.7)
      g.add(leg)
    }
    return g
  },
  congee() {
    const g = new THREE.Group()
    add(g, cyl(0.72, 0.62, 0.7), mat(0x546e7a, { metalness: 0.4, roughness: 0.4 }), { y: 0.35 })
    add(g, torus(0.72, 0.06), mat(0x90a4ae, { metalness: 0.5 }), { y: 0.7, rx: Math.PI / 2 })
    add(g, cyl(0.68, 0.68, 0.04), mat(0xfff1d6), { y: 0.66 })
    ;[-0.78, 0.78].forEach(x => add(g, torus(0.12, 0.035), mat(0x37474f), { x, y: 0.5, ry: Math.PI / 2 }))
    for (let i = 0; i < 6; i++) add(g, sphere(0.05), mat(0x43a047), { x: Math.cos(i * 1.7) * 0.35, y: 0.7, z: Math.sin(i * 1.7) * 0.35 })
    steam(g, 0.95)
    return g
  },
  chicken_feet() {
    const g = new THREE.Group()
    add(g, cyl(0.85, 0.7, 0.14), mat(0xffffff), { y: 0.07 })
    const r = rng(7)
    for (let i = 0; i < 7; i++) {
      const foot = new THREE.Group()
      add(foot, sphere(0.14), mat(0xd9531e), { sy: 0.8, sz: 1.3 })
      ;[-0.5, 0, 0.5].forEach(a => add(foot, cyl(0.035, 0.03, 0.34, 6), mat(0xe8742f), { x: Math.sin(a) * 0.15, z: Math.cos(a) * 0.22, rx: Math.PI / 2, rz: -a }))
      foot.position.set((r() - 0.5) * 0.9, 0.22 + (i % 3) * 0.1, (r() - 0.5) * 0.7)
      foot.rotation.y = r() * Math.PI * 2
      g.add(foot)
    }
    add(g, sphere(0.2), mat(0xc62828), { x: 0.55, y: 0.18, z: 0.4, sy: 0.4 })
    return g
  },
  grilled_chicken() {
    const g = new THREE.Group()
    add(g, sphere(0.55), mat(0xb5651d, { roughness: 0.35 }), { y: 0.95, sx: 1.15, sy: 0.85, sz: 0.85 })
    add(g, sphere(0.2), mat(0xc77a2b), { x: 0.45, y: 0.75, z: 0.4 })
    add(g, sphere(0.2), mat(0xc77a2b), { x: -0.45, y: 0.75, z: 0.4 })
    add(g, cyl(0.025, 0.025, 1.9, 8), mat(0x90a4ae, { metalness: 0.7 }), { y: 0.95, rz: Math.PI / 2 })
    ;[-0.95, 0.95].forEach(x => add(g, cyl(0.03, 0.03, 1.0, 8), mat(0x78909c), { x, y: 0.5 }))
    ;[-0.35, 0, 0.35].forEach(x => add(g, geo('cone', () => new THREE.ConeGeometry(0.14, 0.4, 8)), mat(0xff6d00, { emissive: 0xff3d00, emissiveIntensity: 0.6 }), { x, y: 0.2 }))
    return g
  },
  stew_pot() {
    const g = new THREE.Group()
    add(g, cyl(0.75, 0.65, 0.75), mat(0xbf360c, { roughness: 0.35 }), { y: 0.38 })
    add(g, torus(0.75, 0.06), mat(0xffab91), { y: 0.76, rx: Math.PI / 2 })
    add(g, cyl(0.7, 0.7, 0.05), mat(0x6d3b1f), { y: 0.72 })
    for (let i = 0; i < 5; i++) add(g, box(0.18, 0.1, 0.14), mat(0x8d5524), { x: Math.cos(i * 1.3) * 0.35, y: 0.76, z: Math.sin(i * 1.3) * 0.35, ry: i })
    add(g, geo('capsule', () => new THREE.CapsuleGeometry(0.16, 0.9, 6, 12)), mat(0xf0d9a8), { x: 0.2, y: 1.1, z: 0.4, rz: Math.PI / 2.4 })
    steam(g, 1.0, 0xfff3e0)
    return g
  },
  japanese() {
    const g = new THREE.Group()
    add(g, box(1.9, 0.1, 1.0), mat(0xb98a5a), { y: 0.05 })
    ;[-0.55, 0.05].forEach((x, i) => {
      add(g, cyl(0.3, 0.3, 0.38), mat(0xf5f5f5), { x, y: 0.29, z: -0.15 })
      add(g, cyl(0.31, 0.31, 0.14), mat(0x263238), { x, y: 0.29, z: -0.15 })
      add(g, cyl(0.2, 0.2, 0.04), mat(i ? 0xff7043 : 0xffb74d), { x, y: 0.5, z: -0.15 })
    })
    ;[0.55, 0.9, 0.55, 0.9].forEach((x, i) => {
      add(g, sphere(0.2), mat(0xc58a3b), { x: x + 0.1 * (i > 1 ? 0 : 0), y: 0.28, z: i > 1 ? 0.3 : 0.05 })
      add(g, cyl(0.1, 0.1, 0.02, 8), mat(0x4e342e), { x, y: 0.47, z: i > 1 ? 0.3 : 0.05 })
    })
    return g
  },
  milk_tea() {
    const g = new THREE.Group()
    add(g, cyl(0.55, 0.4, 1.25), glass(0xfff0e0, 0.55), { y: 0.63 })
    add(g, cyl(0.5, 0.38, 0.85), mat(0xb97a4a, { transparent: true, opacity: 0.9 }), { y: 0.45 })
    const r = rng(11)
    for (let i = 0; i < 14; i++) add(g, sphere(0.07), mat(0x2b1b14), { x: (r() - 0.5) * 0.55, y: 0.12 + r() * 0.1, z: (r() - 0.5) * 0.55 })
    add(g, sphere(0.55), glass(0xffffff, 0.6), { y: 1.25, sy: 0.35 })
    add(g, cyl(0.045, 0.045, 1.0, 8), mat(0xff80ab), { x: 0.12, y: 1.55, rz: -0.18 })
    return g
  },
  egg() {
    const g = new THREE.Group()
    add(g, cyl(0.38, 0.3, 0.3), mat(0xffffff), { y: 0.15 })
    add(g, sphere(0.55), mat(0xe8cfa0, { roughness: 0.4 }), { y: 0.9, sx: 0.8, sy: 1.1, sz: 0.8 })
    add(g, sphere(0.3), mat(0xf3e3bf), { x: 0.75, y: 0.28, z: 0.2, sx: 0.8, sy: 1.1, sz: 0.8 })
    add(g, sphere(0.3), mat(0xf3e3bf), { x: -0.75, y: 0.28, z: 0.2, sx: 0.8, sy: 1.1, sz: 0.8 })
    ;[-0.2, 0.15, 0.4].forEach((x, i) => add(g, sphere(0.12), mat(0x2e7d32), { x: x + 0.55, y: 0.12, z: 0.55 + i * 0.1, sy: 0.3 }))
    return g
  },
  dessert() {
    const g = new THREE.Group()
    add(g, cyl(0.62, 0.62, 0.4), mat(0xf8bbd0), { y: 0.2 })
    add(g, cyl(0.62, 0.62, 0.06), mat(0xffffff), { y: 0.43 })
    add(g, cyl(0.62, 0.62, 0.4), mat(0x6d4c41), { y: 0.66 })
    add(g, cyl(0.62, 0.62, 0.06), mat(0xfff8e1), { y: 0.89 })
    add(g, sphere(0.1), mat(0xd50000, { roughness: 0.2 }), { y: 1.0 })
    add(g, cyl(0.28, 0.2, 0.34), mat(0xffffff), { x: 0.98, y: 0.17 })
    add(g, cyl(0.25, 0.25, 0.04), mat(0x4e342e), { x: 0.98, y: 0.34 })
    add(g, torus(0.1, 0.03), mat(0xffffff), { x: 1.25, y: 0.2, ry: Math.PI / 2 })
    return g
  },
  yogurt() {
    const g = new THREE.Group()
    ;[-0.55, 0.55].forEach((x, i) => {
      add(g, cyl(0.42, 0.3, 0.7), glass(0xffffff, 0.7), { x, y: 0.35 })
      add(g, cyl(0.4, 0.4, 0.5), mat(i ? 0xfff8e1 : 0xfce4ec), { x, y: 0.3 })
      add(g, sphere(0.4), mat(0xffffff), { x, y: 0.62, sy: 0.4 })
      add(g, sphere(0.1), mat(i ? 0xe53935 : 0x7b1fa2), { x, y: 0.78 })
      add(g, cyl(0.02, 0.02, 0.6, 6), mat(0xeeeeee), { x: x + 0.15, y: 0.95, rz: -0.25 })
    })
    return g
  },
  spicy_noodle() {
    const g = new THREE.Group()
    add(g, cyl(0.8, 0.45, 0.55), mat(0xffffff), { y: 0.28 })
    add(g, cyl(0.76, 0.76, 0.04), mat(0xb71c1c), { y: 0.55 })
    ;[0, 1, 2].forEach(i => add(g, torus(0.34 - i * 0.05, 0.08), mat(0xf4c542), { y: 0.62 + i * 0.1, rx: Math.PI / 2 }))
    for (let i = 0; i < 6; i++) add(g, geo('chili', () => new THREE.ConeGeometry(0.05, 0.28, 6)), mat(0xd50000), { x: Math.cos(i * 1.1) * 0.5, y: 0.62, z: Math.sin(i * 1.1) * 0.5, rz: 1.4, ry: i })
    ;[0.08, -0.08].forEach(z => add(g, cyl(0.015, 0.015, 1.2, 6), mat(0x8d6e63), { x: 0.3, y: 1.05, z: z + 0.5, rz: -0.9 }))
    steam(g, 1.0, 0xffe0b2)
    return g
  },
  skewers() {
    const g = new THREE.Group()
    add(g, cyl(0.7, 0.55, 0.45), mat(0xb0bec5, { metalness: 0.5 }), { y: 0.23 })
    const colors = [0xd7b98e, 0xf48fb1, 0x8d6e63, 0xffcc80, 0xd7b98e]
    for (let i = 0; i < 5; i++) {
      const s = new THREE.Group()
      add(s, cyl(0.02, 0.02, 1.5, 6), mat(0xc8a165), { y: 0.75 })
      for (let k = 0; k < 3; k++) add(s, sphere(0.14), mat(colors[(i + k) % 5]), { y: 0.65 + k * 0.28 })
      s.position.set((i - 2) * 0.22, 0.45, 0)
      s.rotation.z = (i - 2) * 0.13
      g.add(s)
    }
    return g
  },
  rice_chicken() {
    const g = new THREE.Group()
    add(g, cyl(0.78, 0.45, 0.5), mat(0xffffff), { y: 0.25 })
    add(g, torus(0.78, 0.04), mat(0x1565c0), { y: 0.5, rx: Math.PI / 2 })
    add(g, sphere(0.72), mat(0xfffdf5), { y: 0.5, sy: 0.55 })
    ;[-0.3, 0, 0.3].forEach((x, i) => add(g, box(0.3, 0.14, 0.4), mat(0xe9b44c, { roughness: 0.4 }), { x, y: 0.88 - Math.abs(x) * 0.2, z: 0.1, rz: -x * 0.8, ry: i * 0.3 }))
    ;[-0.2, 0.2].forEach(x => add(g, cyl(0.14, 0.14, 0.02, 12), mat(0x7cb342), { x, y: 0.72, z: 0.5 }))
    return g
  },
  milk() {
    const g = new THREE.Group()
    ;[[-0.5, 1.0], [0.1, 0.85], [0.65, 0.7]].forEach(([x, h]) => {
      add(g, cyl(0.26, 0.26, h), mat(0xffffff), { x, y: h / 2 })
      add(g, cyl(0.11, 0.26, 0.2), mat(0xffffff), { x, y: h + 0.1 })
      add(g, cyl(0.12, 0.12, 0.08), mat(0x1e88e5), { x, y: h + 0.24 })
      add(g, cyl(0.27, 0.27, h * 0.35), mat(0x64b5f6), { x, y: h * 0.4 })
    })
    return g
  },
  rice_paper() {
    const g = new THREE.Group()
    add(g, cyl(0.85, 0.6, 0.5), mat(0xffffff), { y: 0.25 })
    const r = rng(23)
    const bits = [0xfff8e1, 0xffffff, 0xd50000, 0x43a047, 0xe65100, 0xfff8e1]
    for (let i = 0; i < 24; i++) {
      const a = r() * Math.PI * 2
      const d = r() * 0.55
      add(g, box(0.18 + r() * 0.1, 0.05, 0.1 + r() * 0.1), mat(bits[i % bits.length]), { x: Math.cos(a) * d, y: 0.52 + r() * 0.3, z: Math.sin(a) * d, ry: r() * 3, rx: r() * 0.5 })
    }
    ;[0, 1, 2].forEach(i => add(g, sphere(0.1), mat(0xfffde7), { x: -0.3 + i * 0.3, y: 0.82, z: 0.15 }))
    add(g, geo('cone2', () => new THREE.ConeGeometry(0.28, 0.7, 14, 1, true)), mat(0xfffde7, { side: THREE.DoubleSide }), { x: 1.15, y: 0.35, z: 0.2, rz: Math.PI })
    return g
  },
  fruit() {
    const g = new THREE.Group()
    add(g, cyl(0.95, 0.8, 0.2), mat(0xc8a165), { y: 0.1 })
    ;[[-0.4, 0.4], [0.1, 0.5], [0.5, 0.1], [-0.1, -0.2]].forEach(([x, z], i) => add(g, sphere(0.3), mat(i % 2 ? 0xff8f00 : 0xef6c00, { roughness: 0.4 }), { x, y: 0.4, z }))
    add(g, sphere(0.42), mat(0x2e7d32), { x: 0.2, y: 0.78, z: -0.35, sy: 0.9 })
    add(g, sphere(0.36), mat(0xe53935), { x: 0.2, y: 1.16, z: -0.35, sy: 0.05 })
    add(g, sphere(0.4), mat(0xe53935, { roughness: 0.3 }), { x: -0.5, y: 0.35, z: -0.4, sy: 0.95 })
    for (let i = 0; i < 7; i++) add(g, sphere(0.1), mat(0x6a1b9a), { x: 0.65 + (i % 3) * 0.12, y: 0.32 + Math.floor(i / 3) * 0.18, z: 0.4 + (i % 2) * 0.1 })
    return g
  },
  tacos() {
    const g = new THREE.Group()
    ;[[-0.5, 0.15], [0.6, -0.15]].forEach(([x, z], i) => {
      const shell = geo('shell', () => new THREE.CylinderGeometry(0.5, 0.5, 1.2, 20, 1, true, 0, Math.PI))
      add(g, shell, mat(0xf2c14e, { side: THREE.DoubleSide }), { x, y: 0.62, z, rx: 0, rz: Math.PI / 2, ry: -Math.PI / 2 + i * 0.3 })
      for (let k = 0; k < 4; k++) add(g, sphere(0.16), mat([0x7cb342, 0xe53935, 0xffb300, 0x7cb342][k]), { x: x - 0.4 + k * 0.27, y: 0.7, z })
    })
    return g
  },
}

export function buildProp(type, brand) {
  const g = (builders[type] || builders.rice_paper)(brand)
  g.traverse(o => {
    if (o.isMesh) o.castShadow = false
  })
  return g
}

// màu chủ đạo của quầy theo loại món
export const TYPE_COLORS = {
  fried_chicken: 0xe53935, congee: 0x78909c, chicken_feet: 0xd84315, grilled_chicken: 0x8d4a1b, stew_pot: 0xbf360c,
  japanese: 0x3949ab, milk_tea: 0xec407a, egg: 0xc9a227, dessert: 0x8d6e63, yogurt: 0xab47bc, spicy_noodle: 0xc62828,
  skewers: 0xfb8c00, rice_chicken: 0x1e88e5, milk: 0x42a5f5, rice_paper: 0x43a047, fruit: 0xff7043, tacos: 0xf9a825,
}
