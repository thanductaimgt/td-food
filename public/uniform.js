import * as THREE from 'three'

// Đồng phục tài xế ShopeeFood (dùng chung cho ck và người bán hàng):
// mũ bảo hiểm nửa đầu màu cam (logo trắng, quai đen), áo khoác bomber cam (cổ/bo tay/bo gấu đen, dải phản quang xám
// ở vai và tay, logo ShopeeFood trắng trước ngực), quần đen, giày trắng, tay xách balo giữ nhiệt cam.
const ORANGE = 0xf4561f
const ORANGE_DARK = 0xd13f12
const BLACK = 0x17171b
const REFLECT = 0xc3c9d2
const SKIN = 0xf5cfae
const mat = (color, opts = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.7, ...opts })
const SPHERE = new THREE.SphereGeometry(1, 16, 12)

export function add(parent, geometry, material, { x = 0, y = 0, z = 0, sx = 1, sy = 1, sz = 1, rx = 0, ry = 0, rz = 0 } = {}) {
  const m = new THREE.Mesh(geometry, material)
  m.position.set(x, y, z)
  m.scale.set(sx, sy, sz)
  m.rotation.set(rx, ry, rz)
  m.castShadow = true
  parent.add(m)
  return m
}

// Biểu tượng ShopeeFood: túi trắng có dĩa và muỗng màu cam bên trong.
function drawIcon(g, cx, cy, s, bag = '#fff', ink = '#f4561f') {
  g.save()
  g.translate(cx, cy)
  g.fillStyle = bag
  g.beginPath()
  g.roundRect(-s * 0.5, -s * 0.38, s, s * 0.88, s * 0.14)
  g.fill()
  g.strokeStyle = bag
  g.lineWidth = s * 0.1
  g.beginPath()
  g.arc(0, -s * 0.38, s * 0.24, Math.PI, 0)
  g.stroke()
  g.fillStyle = ink
  g.strokeStyle = ink
  g.lineCap = 'round'
  // dĩa
  g.lineWidth = s * 0.05
  for (const dx of [-0.2, -0.1, 0]) {
    g.beginPath()
    g.moveTo(-s * 0.15 + s * dx * 0.5, -s * 0.2)
    g.lineTo(-s * 0.15 + s * dx * 0.5, s * 0.02)
    g.stroke()
  }
  g.lineWidth = s * 0.07
  g.beginPath()
  g.moveTo(-s * 0.15, 0)
  g.lineTo(-s * 0.15, s * 0.38)
  g.stroke()
  // muỗng
  g.beginPath()
  g.ellipse(s * 0.16, -s * 0.1, s * 0.07, s * 0.12, 0, 0, Math.PI * 2)
  g.fill()
  g.beginPath()
  g.moveTo(s * 0.16, 0)
  g.lineTo(s * 0.16, s * 0.38)
  g.stroke()
  g.restore()
}

function logoTexture(w, h, { stacked = false, bg = null, fg = '#fff', icon = true, caption = false } = {}) {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  const g = c.getContext('2d')
  if (bg) {
    g.fillStyle = bg
    g.fillRect(0, 0, w, h)
  }
  g.fillStyle = fg
  g.textBaseline = 'middle'
  if (stacked) {
    const s = h * 0.62
    if (icon) drawIcon(g, w * 0.3, h * 0.5, s, fg, '#f4561f')
    g.textAlign = 'left'
    g.font = `500 ${h * 0.3}px system-ui, sans-serif`
    g.fillText('Shopee', w * 0.5, h * 0.36)
    g.font = `800 ${h * 0.34}px system-ui, sans-serif`
    g.fillText('Food', w * 0.5, h * 0.68)
  } else {
    if (icon) drawIcon(g, w * 0.5, h * (caption ? 0.4 : 0.42), h * (caption ? 0.5 : 0.6), fg, '#f4561f')
    g.textAlign = 'center'
    if (caption) {
      g.font = `bold ${h * 0.1}px system-ui, sans-serif`
      g.fillText('CÓ TRÊN', w / 2, h * 0.82)
    }
  }
  const tex = new THREE.CanvasTexture(c)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = 4
  return tex
}

const decal = (map, w, h) => new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }))

export function uniformMats() {
  return {
    orange: mat(ORANGE, { emissive: 0x4a1608, emissiveIntensity: 0.55 }),
    orangeDark: mat(ORANGE_DARK, { emissive: 0x3a1004, emissiveIntensity: 0.5 }),
    black: mat(BLACK, { roughness: 0.8 }),
    reflect: mat(REFLECT, { roughness: 0.35, metalness: 0.2, emissive: 0x6a7078, emissiveIntensity: 0.55 }),
  }
}

export { logoTexture, decal, drawIcon, mat, SPHERE, ORANGE, ORANGE_DARK, BLACK, REFLECT, SKIN }

