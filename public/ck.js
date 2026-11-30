import * as THREE from 'three'
import { optimize } from './optimize.js'
import { nameTag } from './nametag.js'

// "ck iu mimi 😘": shipper ShopeeFood chạy theo nhân vật chính. Đồng phục + mũ bảo hiểm cam,
// tay xách túi giữ nhiệt giao hàng đặc trưng (hình hộp cam, nắp, quai, chữ ShopeeFood).
const ORANGE = 0xee4d2d
const ORANGE_DARK = 0xc93a1c
const SKIN = 0xf5cfae
const mat = (color, opts = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.7, ...opts })
const SPHERE = new THREE.SphereGeometry(1, 16, 12)

function add(parent, geometry, material, { x = 0, y = 0, z = 0, sx = 1, sy = 1, sz = 1, rx = 0, ry = 0, rz = 0 } = {}) {
  const m = new THREE.Mesh(geometry, material)
  m.position.set(x, y, z)
  m.scale.set(sx, sy, sz)
  m.rotation.set(rx, ry, rz)
  m.castShadow = true
  parent.add(m)
  return m
}

function labelTexture(w, h, { bg = '#ee4d2d', fg = '#fff', text = 'ShopeeFood', border = false } = {}) {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  const g = c.getContext('2d')
  g.fillStyle = bg
  g.fillRect(0, 0, w, h)
  if (border) {
    g.strokeStyle = '#fff'
    g.lineWidth = Math.round(h * 0.06)
    g.strokeRect(g.lineWidth, g.lineWidth, w - 2 * g.lineWidth, h - 2 * g.lineWidth)
  }
  g.fillStyle = fg
  g.font = `bold ${Math.round(h * 0.32)}px system-ui, sans-serif`
  g.textAlign = 'center'
  g.textBaseline = 'middle'
  g.fillText(text, w / 2, h / 2 + 2)
  const tex = new THREE.CanvasTexture(c)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = 4
  return tex
}

export function createCk() {
  const root = new THREE.Group()
  const body = new THREE.Group()
  body.scale.setScalar(0.88)
  root.add(body)

  const skin = mat(SKIN)
  const orange = mat(ORANGE, { emissive: 0x5a1a08, emissiveIntensity: 0.7 }) // cam hơi tự phát sáng để nổi bật ban đêm
  const orangeDark = mat(ORANGE_DARK, { emissive: 0x4a1406, emissiveIntensity: 0.6 })
  const pants = mat(0x2b3050)
  const shoeMat = mat(0x3a3a44)
  const white = mat(0xffffff)
  const dark = new THREE.MeshBasicMaterial({ color: 0x2b1b14 })
  const shine = new THREE.MeshBasicMaterial({ color: 0xffffff })
  const hairMat = mat(0x1d1b22, { roughness: 0.5 })

  // chân + giày
  const legs = [-1, 1].map(side => {
    const leg = new THREE.Group()
    leg.position.set(side * 0.15, 0.78, 0)
    add(leg, new THREE.CylinderGeometry(0.085, 0.075, 0.6, 10), pants, { y: -0.3 })
    add(leg, SPHERE, shoeMat, { y: -0.66, z: 0.06, sx: 0.12, sy: 0.09, sz: 0.22 })
    add(leg, new THREE.BoxGeometry(0.2, 0.04, 0.4), white, { y: -0.72, z: 0.06 }) // đế giày
    body.add(leg)
    return leg
  })

  // thân áo đồng phục cam + khoá kéo + chữ ShopeeFood trước ngực và sau lưng
  add(body, new THREE.CylinderGeometry(0.3, 0.26, 0.72, 18), orange, { y: 1.38 })
  add(body, new THREE.CylinderGeometry(0.31, 0.31, 0.08, 18), orangeDark, { y: 1.04 })
  add(body, new THREE.BoxGeometry(0.02, 0.62, 0.02), white, { y: 1.4, z: 0.3 })
  const chest = new THREE.Mesh(new THREE.PlaneGeometry(0.34, 0.12), new THREE.MeshBasicMaterial({ map: labelTexture(256, 96, { text: 'ShopeeFood', bg: '#ee4d2d' }) }))
  chest.position.set(0.12, 1.58, 0.31)
  chest.rotation.y = 0.04
  body.add(chest)
  const back = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.2), new THREE.MeshBasicMaterial({ map: labelTexture(256, 100, { text: 'ShopeeFood', bg: '#ee4d2d', border: true }) }))
  back.position.set(0, 1.42, -0.305)
  back.rotation.y = Math.PI
  body.add(back)
  add(body, new THREE.TorusGeometry(0.17, 0.05, 8, 20), mat(0xd62839), { y: 1.74, rx: Math.PI / 2 }) // khăn Noel
  add(body, new THREE.CylinderGeometry(0.07, 0.08, 0.12, 10), skin, { y: 1.8 })

  // tay: tay trái đánh nhịp, tay phải xách túi giao hàng
  const arms = [-1, 1].map(side => {
    const arm = new THREE.Group()
    arm.position.set(side * 0.36, 1.66, 0)
    add(arm, new THREE.SphereGeometry(0.13, 12, 10), orange)
    add(arm, new THREE.CylinderGeometry(0.075, 0.07, 0.34, 10), orange, { y: -0.2 })
    add(arm, new THREE.CylinderGeometry(0.052, 0.048, 0.18, 8), skin, { y: -0.44 })
    add(arm, SPHERE, skin, { y: -0.55, sx: 0.065, sy: 0.065, sz: 0.065 })
    arm.rotation.z = side * 0.1
    body.add(arm)
    return arm
  })

  // túi giữ nhiệt giao hàng (xách ở tay phải của nhân vật = side -1)
  const bag = new THREE.Group()
  bag.position.set(-0.1, -0.92, 0.12)
  add(bag, new THREE.BoxGeometry(0.62, 0.46, 0.46), orange, { y: 0 })
  add(bag, new THREE.BoxGeometry(0.64, 0.09, 0.48), orangeDark, { y: 0.19 }) // nắp
  add(bag, new THREE.BoxGeometry(0.66, 0.025, 0.5), white, { y: 0.14 })
  const bagLabel = new THREE.Mesh(new THREE.PlaneGeometry(0.46, 0.2), new THREE.MeshBasicMaterial({ map: labelTexture(320, 140, { text: 'ShopeeFood', bg: '#ee4d2d', border: true }) }))
  bagLabel.position.set(0, -0.03, 0.235)
  bag.add(bagLabel)
  const bagLabel2 = bagLabel.clone()
  bagLabel2.position.set(0, -0.03, -0.235)
  bagLabel2.rotation.y = Math.PI
  bag.add(bagLabel2)
  add(bag, new THREE.TorusGeometry(0.17, 0.025, 6, 16, Math.PI), mat(0x2b2b2b), { y: 0.25, ry: 0 }) // quai xách
  ;[-1, 1].forEach(sx => add(bag, new THREE.BoxGeometry(0.03, 0.34, 0.03), mat(0x2b2b2b), { x: sx * 0.12, y: 0.05, z: 0.18 })) // đai ngang
  arms[0].add(bag)
  bag.position.set(-0.04, -0.72, 0.05)

  // đầu + mũ bảo hiểm cam
  const head = new THREE.Group()
  head.position.y = 2.1
  body.add(head)
  add(head, new THREE.SphereGeometry(0.4, 26, 18), skin, { sy: 0.98, sz: 0.95 })
  ;[-1, 1].forEach(side => {
    add(head, SPHERE, dark, { x: side * 0.15, y: -0.03, z: 0.355, sx: 0.06, sy: 0.092, sz: 0.04 })
    add(head, SPHERE, shine, { x: side * 0.15 + 0.02, y: 0.01, z: 0.39, sx: 0.02, sy: 0.02, sz: 0.02 })
    add(head, SPHERE, mat(0xff9fb5, { transparent: true, opacity: 0.6 }), { x: side * 0.25, y: -0.15, z: 0.3, sx: 0.07, sy: 0.04, sz: 0.03, ry: side * 0.7 })
    add(head, new THREE.BoxGeometry(0.11, 0.025, 0.02), hairMat, { x: side * 0.15, y: 0.1, z: 0.365, rz: side * -0.15 })
  })
  add(head, new THREE.TorusGeometry(0.05, 0.011, 6, 14, Math.PI), dark, { y: -0.17, z: 0.375, rz: Math.PI })
  add(head, new THREE.SphereGeometry(0.43, 24, 14, 0, Math.PI * 2, Math.PI * 0.5, Math.PI * 0.18), hairMat, { y: 0.0 }) // tóc ngắn dưới mũ
  add(head, new THREE.SphereGeometry(0.47, 28, 18, 0, Math.PI * 2, 0, Math.PI * 0.55), orange, { y: 0.03, rx: -0.12 }) // mũ bảo hiểm
  add(head, new THREE.BoxGeometry(0.09, 0.02, 0.9), white, { y: 0.5, rx: 0 })
  add(head, new THREE.CylinderGeometry(0.34, 0.4, 0.04, 20, 1, false, -Math.PI / 2 - 0.9, 1.8), orangeDark, { y: 0.2, z: 0.28, rx: 0.2 }) // lưỡi trai
  const logo = new THREE.Mesh(new THREE.PlaneGeometry(0.3, 0.1), new THREE.MeshBasicMaterial({ map: labelTexture(256, 86, { text: 'ShopeeFood', bg: '#c93a1c' }) }))
  logo.position.set(0, 0.3, 0.44)
  logo.rotation.x = -0.35
  head.add(logo)

  const tag = nameTag('ck iu mimi 😘', { width: 1.55, height: 0.34, fontSize: 34 })
  tag.position.y = 2.75
  root.add(tag)

  optimize(root)

  function animate(phase, move01, t) {
    const swing = Math.sin(phase) * 0.8 * move01
    legs[0].rotation.x = swing
    legs[1].rotation.x = -swing
    arms[1].rotation.x = swing * 0.9
    arms[0].rotation.x = -swing * 0.25 - 0.08 // tay xách túi ít đung đưa
    bag.rotation.x = Math.sin(phase * 2) * 0.05 * move01
    body.position.y = Math.abs(Math.sin(phase)) * 0.09 * move01 + Math.sin(t * 2) * 0.008
    body.rotation.z = Math.sin(phase) * 0.04 * move01
  }

  return { root, animate, name: 'ck iu mimi 😘' }
}
