import * as THREE from 'three'

// Bầu trời đêm: dải ngân hà (texture tạo bằng nhiễu), sao nhấp nháy, trăng và sao băng.
// Cả bầu trời xoay rất chậm để có cảm giác chuyển động.
const R = 150
const IS_SMALL = window.matchMedia('(pointer: coarse)').matches

function hash3(x, y, z) {
  let h = (Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(z, 2147483629)) | 0
  h = Math.imul(h ^ (h >>> 13), 1274126177)
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295
}
const smooth = t => t * t * (3 - 2 * t)
function vnoise(x, y, z) {
  const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z)
  const u = smooth(x - xi), v = smooth(y - yi), w = smooth(z - zi)
  const l = (a, b, t) => a + (b - a) * t
  return l(
    l(l(hash3(xi, yi, zi), hash3(xi + 1, yi, zi), u), l(hash3(xi, yi + 1, zi), hash3(xi + 1, yi + 1, zi), u), v),
    l(l(hash3(xi, yi, zi + 1), hash3(xi + 1, yi, zi + 1), u), l(hash3(xi, yi + 1, zi + 1), hash3(xi + 1, yi + 1, zi + 1), u), v),
    w,
  )
}
function fbm(x, y, z, oct) {
  let a = 0.5, f = 1, s = 0
  for (let i = 0; i < oct; i++) {
    s += a * vnoise(x * f, y * f, z * f)
    a *= 0.5
    f *= 2.03
  }
  return s
}
const mix = (a, b, t) => a + (b - a) * t
const clamp01 = t => Math.min(1, Math.max(0, t))

function milkyWayCanvas(W = 768, H = 384) {
  const c = document.createElement('canvas')
  c.width = W
  c.height = H
  const g = c.getContext('2d')
  const img = g.createImageData(W, H)
  const d = img.data
  // mặt phẳng dải ngân hà nghiêng
  const nx = 0.35, ny = 0.85, nz = 0.4
  const nl = Math.hypot(nx, ny, nz)
  for (let y = 0; y < H; y++) {
    const lat = (0.5 - (y + 0.5) / H) * Math.PI
    const cl = Math.cos(lat), sl = Math.sin(lat)
    for (let x = 0; x < W; x++) {
      const lon = ((x + 0.5) / W) * Math.PI * 2
      const dx = cl * Math.cos(lon), dy = sl, dz = cl * Math.sin(lon)
      const dist = (dx * nx + dy * ny + dz * nz) / nl
      const band = Math.exp(-((dist / 0.2) ** 2))
      const f1 = fbm(dx * 3.2 + 5, dy * 3.2, dz * 3.2, 4)
      const f2 = fbm(dx * 7 + 20, dy * 7 + 20, dz * 7, 3)
      const dust = clamp01((fbm(dx * 5 + 40, dy * 5, dz * 5 + 40, 3) - 0.45) * 3.5)
      const inten = clamp01(band * (0.25 + 1.1 * f1 + 0.35 * f2) * (1 - 0.65 * dust))
      // nền trời: tối ở đỉnh, sáng dần về chân trời
      const hz = clamp01((0.35 - lat) / 0.9)
      let r = mix(5, 24, hz * hz), gg = mix(8, 30, hz * hz), b = mix(26, 72, hz)
      const warm = clamp01(inten * 1.4) ** 1.6
      r += mix(60, 255, warm) * inten * 0.7
      gg += mix(55, 215, warm) * inten * 0.7
      b += mix(190, 215, warm) * inten * 0.78
      const i = (y * W + x) * 4
      d[i] = Math.min(255, r)
      d[i + 1] = Math.min(255, gg)
      d[i + 2] = Math.min(255, b)
      d[i + 3] = 255
    }
  }
  g.putImageData(img, 0, 0)
  return c
}

function glowTexture(inner = 'rgba(255,255,255,1)', outer = 'rgba(255,255,255,0)') {
  const c = document.createElement('canvas')
  c.width = c.height = 128
  const g = c.getContext('2d')
  const grad = g.createRadialGradient(64, 64, 0, 64, 64, 64)
  grad.addColorStop(0, inner)
  grad.addColorStop(0.25, 'rgba(255,255,255,0.45)')
  grad.addColorStop(1, outer)
  g.fillStyle = grad
  g.fillRect(0, 0, 128, 128)
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  return t
}

export function createSky(scene, renderer) {
  const tilt = new THREE.Group()
  tilt.rotation.z = 0.35
  const spin = new THREE.Group()
  spin.rotation.y = 2.4 // góc ban đầu: dải ngân hà vắt ngang bầu trời
  tilt.add(spin)
  scene.add(tilt)

  // vòm trời + dải ngân hà (ban đầu là màu nền, texture nhiễu được tạo sau khung hình đầu tiên)
  const domeMat = new THREE.MeshBasicMaterial({ color: 0x0a1030, side: THREE.BackSide, fog: false, depthWrite: false })
  const dome = new THREE.Mesh(new THREE.SphereGeometry(R, 48, 32), domeMat)
  dome.renderOrder = -10
  spin.add(dome)
  let milkyReady = false
  // texture dải ngân hà tốn CPU (nhiễu từng điểm ảnh): chỉ tạo khi lần đầu cần dùng đến ban đêm
  function ensureMilky() {
    if (milkyReady) return
    milkyReady = true
    setTimeout(() => {
      const tex = new THREE.CanvasTexture(milkyWayCanvas(...(IS_SMALL ? [512, 256] : [768, 384])))
      tex.colorSpace = THREE.SRGBColorSpace
      domeMat.map = tex
      domeMat.color.set(0xffffff)
      domeMat.needsUpdate = true
    }, 60)
  }

  // sao sáng nhấp nháy
  const N = 2200
  const pos = new Float32Array(N * 3)
  const phase = new Float32Array(N)
  const size = new Float32Array(N)
  const tint = new Float32Array(N)
  for (let i = 0; i < N; i++) {
    let x, y, z
    do {
      x = Math.random() * 2 - 1
      y = Math.random() * 2 - 1
      z = Math.random() * 2 - 1
    } while (x * x + y * y + z * z > 1 || x * x + y * y + z * z < 0.05)
    const l = Math.hypot(x, y, z)
    pos.set([(x / l) * R * 0.97, (y / l) * R * 0.97, (z / l) * R * 0.97], i * 3)
    phase[i] = Math.random() * 6.28
    size[i] = 0.9 + Math.pow(Math.random(), 4) * 4.5
    tint[i] = Math.random()
  }
  const sg = new THREE.BufferGeometry()
  sg.setAttribute('position', new THREE.BufferAttribute(pos, 3))
  sg.setAttribute('aPhase', new THREE.BufferAttribute(phase, 1))
  sg.setAttribute('aSize', new THREE.BufferAttribute(size, 1))
  sg.setAttribute('aTint', new THREE.BufferAttribute(tint, 1))
  const starMat = new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uScale: { value: renderer.getPixelRatio() * 2.4 } },
    vertexShader: `
      attribute float aPhase; attribute float aSize; attribute float aTint;
      uniform float uTime; uniform float uScale;
      varying float vA; varying vec3 vC;
      void main() {
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * mv;
        float tw = 0.65 + 0.35 * sin(uTime * (0.8 + aPhase * 0.4) + aPhase * 20.0);
        gl_PointSize = aSize * tw * uScale;
        vA = tw;
        vC = mix(vec3(0.75, 0.86, 1.0), vec3(1.0, 0.92, 0.76), aTint);
      }`,
    fragmentShader: `
      varying float vA; varying vec3 vC;
      void main() {
        float d = length(gl_PointCoord - 0.5);
        float a = 1.0 - smoothstep(0.0, 0.5, d);
        gl_FragColor = vec4(vC * (0.7 + 0.8 * vA), a * a);
      }`,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    fog: false,
  })
  const stars = new THREE.Points(sg, starMat)
  stars.frustumCulled = false
  stars.renderOrder = -9
  spin.add(stars)

  // trăng (đứng yên so với camera) + quầng sáng
  const moonGroup = new THREE.Group()
  scene.add(moonGroup)
  const moonPos = new THREE.Vector3(-55, 66, -112)
  const moon = new THREE.Mesh(new THREE.SphereGeometry(5.5, 24, 16), new THREE.MeshBasicMaterial({ color: 0xfff6dc, fog: false }))
  moon.position.copy(moonPos)
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(), color: 0xbcc8ff, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, transparent: true, opacity: 0.55 }))
  halo.position.copy(moonPos)
  halo.scale.setScalar(60)
  moonGroup.add(moon, halo)

  // sao băng thỉnh thoảng
  const shootTex = (() => {
    const c = document.createElement('canvas')
    c.width = 256
    c.height = 16
    const g = c.getContext('2d')
    const grad = g.createLinearGradient(0, 0, 256, 0)
    grad.addColorStop(0, 'rgba(255,255,255,0)')
    grad.addColorStop(1, 'rgba(255,255,255,1)')
    g.fillStyle = grad
    g.fillRect(0, 6, 256, 4)
    const t = new THREE.CanvasTexture(c)
    t.colorSpace = THREE.SRGBColorSpace
    return t
  })()
  const shoot = new THREE.Sprite(new THREE.SpriteMaterial({ map: shootTex, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, transparent: true, opacity: 0 }))
  shoot.scale.set(26, 1.6, 1)
  const shootGroup = new THREE.Group()
  shootGroup.add(shoot)
  scene.add(shootGroup)
  const shootState = { t: 99, next: 5, vel: new THREE.Vector3(), life: 1.1 }

  const tmpA = new THREE.Vector3()
  const tmpB = new THREE.Vector3()
  function update(dt, t, camera) {
    tilt.position.copy(camera.position)
    moonGroup.position.copy(camera.position)
    shootGroup.position.copy(camera.position)
    spin.rotation.y += dt * 0.012
    starMat.uniforms.uTime.value = t
    starMat.uniforms.uScale.value = renderer.getPixelRatio() * 2.4

    shootState.t += dt
    if (shootState.t > shootState.next) {
      shootState.t = 0
      shootState.next = 7 + Math.random() * 7
      const az = (Math.random() - 0.5) * 1.6
      const el = 0.4 + Math.random() * 0.5
      shoot.position.set(Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el)).multiplyScalar(125)
      shootState.vel.set(-(Math.random() < 0.5 ? 1 : -1) * 70, -22, 0)
    }
    if (shootState.t < shootState.life) {
      shoot.position.addScaledVector(shootState.vel, dt)
      tmpA.copy(shoot.position).add(camera.position).project(camera)
      tmpB.copy(shoot.position).addScaledVector(shootState.vel, 0.05).add(camera.position).project(camera)
      shoot.material.rotation = Math.atan2(tmpB.y - tmpA.y, (tmpB.x - tmpA.x) * camera.aspect)
      const k = shootState.t / shootState.life
      shoot.material.opacity = Math.sin(Math.PI * k) * 0.95
    } else {
      shoot.material.opacity = 0
    }
  }

  // ---- bầu trời ban ngày: vòm xanh chuyển sắc, mặt trời, mây trôi ----
  const dayGroup = new THREE.Group()
  dayGroup.visible = false
  scene.add(dayGroup)
  const dayTex = (() => {
    const c = document.createElement('canvas')
    c.width = 8
    c.height = 256
    const g = c.getContext('2d')
    const grad = g.createLinearGradient(0, 0, 0, 256)
    grad.addColorStop(0, '#2f7fd8')
    grad.addColorStop(0.35, '#5aa6ee')
    grad.addColorStop(0.5, '#a9d4f8')
    grad.addColorStop(0.58, '#e3f1ff')
    grad.addColorStop(1, '#eef6ff')
    g.fillStyle = grad
    g.fillRect(0, 0, 8, 256)
    const t = new THREE.CanvasTexture(c)
    t.colorSpace = THREE.SRGBColorSpace
    return t
  })()
  const dayDome = new THREE.Mesh(new THREE.SphereGeometry(R, 32, 24), new THREE.MeshBasicMaterial({ map: dayTex, side: THREE.BackSide, fog: false, depthWrite: false }))
  dayDome.renderOrder = -10
  dayGroup.add(dayDome)
  const sunDir = new THREE.Vector3(-0.42, 0.55, -0.72).normalize()
  const sunDisc = new THREE.Mesh(new THREE.SphereGeometry(6, 20, 14), new THREE.MeshBasicMaterial({ color: 0xfffbe6, fog: false }))
  sunDisc.position.copy(sunDir).multiplyScalar(R * 0.9)
  const sunGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(), color: 0xffe9a8, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, transparent: true, opacity: 0.8 }))
  sunGlow.position.copy(sunDisc.position)
  sunGlow.scale.setScalar(95)
  dayGroup.add(sunDisc, sunGlow)
  // mây: nhiều cụm bông mềm, mép tan dần (không có vòng tròn rõ nét), đáy hơi xám xanh cho có khối
  const cloudTex = (() => {
    const c = document.createElement('canvas')
    c.width = 512
    c.height = 256
    const g = c.getContext('2d')
    let seed = 7
    const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296)
    const N = 18
    for (let i = 0; i < N; i++) {
      const t = i / (N - 1)
      const hump = Math.sin(t * Math.PI)
      const x = 90 + t * 332 + (rnd() - 0.5) * 18
      const y = 168 - hump * 42 + (rnd() - 0.5) * 16
      const r = 36 + hump * 40 + rnd() * 14
      const grad = g.createRadialGradient(x, y, 0, x, y, r)
      for (let k = 0; k <= 8; k++) {
        const f = k / 8
        grad.addColorStop(f, `rgba(255,255,255,${(0.8 * (1 - f * f) ** 2).toFixed(3)})`)
      }
      g.fillStyle = grad
      g.fillRect(x - r, y - r, r * 2, r * 2)
    }
    g.globalCompositeOperation = 'source-atop'
    const shade = g.createLinearGradient(0, 100, 0, 220)
    shade.addColorStop(0, 'rgba(200,214,234,0)')
    shade.addColorStop(1, 'rgba(176,194,222,0.55)')
    g.fillStyle = shade
    g.fillRect(0, 0, 512, 256)
    const t = new THREE.CanvasTexture(c)
    t.colorSpace = THREE.SRGBColorSpace
    t.anisotropy = 1
    return t
  })()
  const clouds = Array.from({ length: 9 }, (_, i) => {
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: cloudTex, depthWrite: false, fog: false, transparent: true, opacity: 0.92 }))
    const w = 60 + ((i * 37) % 50)
    dayGroup.add(sp)
    return { sp, w, az: (i / 9) * Math.PI * 2 + (i % 3) * 0.2, el: 0.14 + ((i * 53) % 30) / 100, speed: 0.004 + (i % 4) * 0.0015 }
  })
  let cloudK = 0

  function setDay(day) {
    dayGroup.visible = day
    tilt.visible = !day
    moonGroup.visible = !day
    shootGroup.visible = !day
    if (!day) ensureMilky()
  }
  const baseUpdate = update
  function updateAll(dt, t, camera) {
    if (dayGroup.visible) {
      dayGroup.position.copy(camera.position)
      // màn hình dọc (điện thoại) hẹp hơn nhiều so với bề ngang mây → thu nhỏ mây để thấy cả hình dạng, không bị phóng to thành mảng
      const k = camera.aspect < 1 ? 0.55 : 1
      if (k !== cloudK) {
        cloudK = k
        for (const c of clouds) c.sp.scale.set(c.w * k, c.w * 0.5 * k, 1)
      }
      for (const c of clouds) {
        c.az += dt * c.speed
        c.sp.position.set(Math.sin(c.az) * Math.cos(c.el), Math.sin(c.el), -Math.cos(c.az) * Math.cos(c.el)).multiplyScalar(R * 0.85)
      }
    } else baseUpdate(dt, t, camera)
  }

  return { update: updateAll, setDay, spin, moonDirection: moonPos.clone().normalize(), sunDirection: sunDir }
}
