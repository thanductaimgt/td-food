import * as THREE from 'three'
import { optimize } from './optimize.js'
import { nameTag } from './nametag.js'
import { add, logoTexture, decal, uniformMats, mat, SPHERE, SKIN } from './uniform.js'

// "ck iu mimi 😘": shipper ShopeeFood chạy theo nhân vật chính, mặc đồng phục tài xế ShopeeFood:
// mũ bảo hiểm nửa đầu màu cam (logo trắng, quai đen), áo khoác bomber cam (cổ/bo tay/bo gấu đen, dải phản quang xám
// ở vai và tay, logo ShopeeFood trắng trước ngực), quần đen, giày trắng, tay xách balo giữ nhiệt cam.
export function createCk() {
  const root = new THREE.Group()
  const body = new THREE.Group()
  body.scale.setScalar(0.88)
  root.add(body)

  const { orange, orangeDark, black, reflect } = uniformMats()
  const skin = mat(SKIN)
  const pants = mat(0x1b1b20)
  const white = mat(0xffffff)
  const sole = mat(0xb9bec6)
  const dark = new THREE.MeshBasicMaterial({ color: 0x2b1b14 })
  const shine = new THREE.MeshBasicMaterial({ color: 0xffffff })
  const hairMat = mat(0x1d1b22, { roughness: 0.5 })

  // chân (quần đen) + giày thể thao trắng
  const legs = [-1, 1].map(side => {
    const leg = new THREE.Group()
    leg.position.set(side * 0.15, 0.78, 0)
    add(leg, new THREE.CylinderGeometry(0.088, 0.078, 0.6, 10), pants, { y: -0.3 })
    add(leg, SPHERE, white, { y: -0.66, z: 0.07, sx: 0.125, sy: 0.09, sz: 0.23 })
    add(leg, new THREE.BoxGeometry(0.2, 0.04, 0.42), sole, { y: -0.73, z: 0.07 })
    body.add(leg)
    return leg
  })

  // thân áo khoác bomber: cam, bo gấu đen, cổ đứng đen, dải phản quang ở vai
  add(body, new THREE.CylinderGeometry(0.3, 0.27, 0.72, 20), orange, { y: 1.38 })
  add(body, new THREE.CylinderGeometry(0.285, 0.285, 0.1, 20), black, { y: 1.04 }) // bo gấu
  add(body, new THREE.CylinderGeometry(0.15, 0.17, 0.1, 16, 1, true), black, { y: 1.78 }) // cổ áo đứng
  add(body, new THREE.TorusGeometry(0.155, 0.045, 8, 20), black, { y: 1.76, rx: Math.PI / 2 })
  add(body, new THREE.BoxGeometry(0.012, 0.62, 0.012), black, { x: -0.005, y: 1.42, z: 0.303 }) // khoá kéo
  // dải phản quang: vắt ngang vai và quanh thân phía trên
  add(body, new THREE.CylinderGeometry(0.308, 0.302, 0.045, 20, 1, true), reflect, { y: 1.57 })
  add(body, new THREE.CylinderGeometry(0.285, 0.28, 0.04, 20, 1, true), reflect, { y: 1.2 })
  const chest = decal(logoTexture(300, 160, { stacked: true, fg: '#fff' }), 0.3, 0.16)
  chest.position.set(0.1, 1.45, 0.309)
  chest.rotation.y = 0.2
  body.add(chest)
  const back = decal(logoTexture(300, 160, { stacked: true, fg: '#fff' }), 0.4, 0.21)
  back.position.set(0, 1.45, -0.31)
  back.rotation.y = Math.PI
  body.add(back)
  add(body, new THREE.CylinderGeometry(0.065, 0.075, 0.12, 10), skin, { y: 1.83 }) // cổ

  // tay áo: cam, dải phản quang ở bắp tay, bo tay đen. Tay trái (side 1) vẫy nhịp, tay phải (side -1) xách balo.
  const arms = [-1, 1].map(side => {
    const arm = new THREE.Group()
    arm.position.set(side * 0.37, 1.66, 0)
    add(arm, new THREE.SphereGeometry(0.135, 12, 10), orange)
    add(arm, new THREE.CylinderGeometry(0.078, 0.072, 0.36, 10), orange, { y: -0.2 })
    add(arm, new THREE.CylinderGeometry(0.083, 0.083, 0.05, 10, 1, true), reflect, { y: -0.1 })
    add(arm, new THREE.CylinderGeometry(0.075, 0.075, 0.07, 10), black, { y: -0.4 }) // bo tay
    add(arm, new THREE.CylinderGeometry(0.052, 0.048, 0.1, 8), skin, { y: -0.48 })
    add(arm, SPHERE, skin, { y: -0.55, sx: 0.068, sy: 0.068, sz: 0.068 })
    arm.rotation.z = side * 0.1
    body.add(arm)
    return arm
  })

  // balo giữ nhiệt: hộp cam có viền đen, quai đen, logo ShopeeFood trắng ở hai mặt lớn (hai bên hông)
  const bag = new THREE.Group()
  add(bag, new THREE.BoxGeometry(0.44, 0.52, 0.6), orange)
  add(bag, new THREE.BoxGeometry(0.46, 0.06, 0.62), black, { y: 0.2 }) // viền nắp
  add(bag, new THREE.BoxGeometry(0.46, 0.05, 0.62), black, { y: -0.26 }) // đáy
  add(bag, new THREE.BoxGeometry(0.455, 0.015, 0.615), black, { y: 0.1 }) // đường khoá nắp
  ;[-1, 1].forEach(sx => [-1, 1].forEach(sz => add(bag, new THREE.BoxGeometry(0.04, 0.52, 0.04), black, { x: sx * 0.22, z: sz * 0.3 }))) // gân bốn góc
  add(bag, new THREE.TorusGeometry(0.15, 0.022, 6, 16, Math.PI), black, { y: 0.23, ry: Math.PI / 2 }) // quai xách
  const faceTex = logoTexture(300, 300, { icon: true, caption: true })
  ;[1, -1].forEach(side => {
    const d = decal(faceTex, 0.46, 0.42)
    d.position.set(side * 0.222, -0.06, 0)
    d.rotation.y = side * (Math.PI / 2)
    bag.add(d)
  })
  bag.position.set(-0.05, -0.8, 0.05)
  arms[0].add(bag)

  // đầu + mũ bảo hiểm nửa đầu cam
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
  add(head, new THREE.TorusGeometry(0.06, 0.012, 6, 14, Math.PI), dark, { y: -0.16, z: 0.375, rz: Math.PI }) // miệng cười
  add(head, new THREE.SphereGeometry(0.43, 24, 14, Math.PI, Math.PI, Math.PI * 0.3, Math.PI * 0.4), hairMat, { y: 0.0 }) // tóc mai phía sau và hai bên dưới mũ
  add(head, new THREE.SphereGeometry(0.47, 28, 18, 0, Math.PI * 2, 0, Math.PI * 0.5), orange, { y: 0.07, rx: -0.08 }) // vỏ mũ nửa đầu
  add(head, new THREE.TorusGeometry(0.466, 0.025, 8, 32), black, { y: 0.07, rx: Math.PI / 2 - 0.08 }) // viền mũ đen
  add(head, new THREE.CylinderGeometry(0.2, 0.3, 0.025, 14, 1, false, -Math.PI / 2 - 0.6, 1.2), orangeDark, { y: 0.2, z: 0.35, rx: 0.3 }) // lưỡi trai nhỏ
  // quai cằm đen
  ;[-1, 1].forEach(side => {
    add(head, new THREE.BoxGeometry(0.018, 0.34, 0.02), black, { x: side * 0.4, y: -0.12, z: 0.06, rz: side * -0.12 })
  })
  ;[-1, 1].forEach(side => {
    const logo = decal(logoTexture(160, 160, { icon: true }), 0.22, 0.22)
    logo.position.set(side * 0.452, 0.22, 0.03)
    logo.rotation.y = side * (Math.PI / 2)
    head.add(logo)
  })

  const tag = nameTag('ck iu mimi 😘', { width: 1.55, fontSize: 34 })
  tag.position.y = 2.42
  root.add(tag)

  optimize(root)

  function animate(phase, move01, t) {
    const swing = Math.sin(phase) * 0.8 * move01
    legs[0].rotation.x = swing
    legs[1].rotation.x = -swing
    arms[1].rotation.x = swing * 0.9
    arms[0].rotation.x = -swing * 0.25 - 0.08 // tay xách balo ít đung đưa
    bag.rotation.x = Math.sin(phase * 2) * 0.05 * move01
    body.position.y = Math.abs(Math.sin(phase)) * 0.09 * move01 + Math.sin(t * 2) * 0.008
    body.rotation.z = Math.sin(phase) * 0.04 * move01
  }

  return { root, animate, name: 'ck iu mimi 😘' }
}
