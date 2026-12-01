import * as THREE from 'three'

// Gộp các mesh tĩnh cùng chất liệu trong từng Group thành một mesh để giảm số lần vẽ (draw call).
// Chỉ gộp các mesh con trực tiếp của mỗi Group (Group con vẫn giữ nguyên để còn animate: chân, tay, đuôi, đầu...).
// Mesh có userData.keep, mesh dùng mảng chất liệu, Sprite, Points, đèn không bị gộp.
const matKey = m =>
  [m.type, m.color?.getHex(), m.roughness, m.metalness, m.emissive?.getHex(), m.emissiveIntensity, m.transparent, m.opacity, m.side, m.map?.uuid, m.depthWrite, m.blending, m.alphaTest, m.vertexColors].join('|')

function mergeGeometries(geos) {
  let vCount = 0
  let iCount = 0
  for (const g of geos) {
    vCount += g.attributes.position.count
    iCount += g.index ? g.index.count : g.attributes.position.count
  }
  const position = new Float32Array(vCount * 3)
  const normal = new Float32Array(vCount * 3)
  const uv = new Float32Array(vCount * 2)
  const withColor = geos.some(g => g.attributes.color)
  const color = withColor ? new Float32Array(vCount * 3).fill(1) : null
  const index = new (vCount > 65535 ? Uint32Array : Uint16Array)(iCount)
  let vo = 0
  let io = 0
  for (const g of geos) {
    const n = g.attributes.position.count
    position.set(g.attributes.position.array, vo * 3)
    if (g.attributes.normal) normal.set(g.attributes.normal.array, vo * 3)
    if (g.attributes.uv) uv.set(g.attributes.uv.array, vo * 2)
    if (color && g.attributes.color) color.set(g.attributes.color.array, vo * 3)
    if (g.index) {
      for (let i = 0; i < g.index.count; i++) index[io + i] = g.index.array[i] + vo
      io += g.index.count
    } else {
      for (let i = 0; i < n; i++) index[io + i] = vo + i
      io += n
    }
    vo += n
  }
  const out = new THREE.BufferGeometry()
  out.setAttribute('position', new THREE.BufferAttribute(position, 3))
  out.setAttribute('normal', new THREE.BufferAttribute(normal, 3))
  out.setAttribute('uv', new THREE.BufferAttribute(uv, 2))
  if (color) out.setAttribute('color', new THREE.BufferAttribute(color, 3))
  out.setIndex(new THREE.BufferAttribute(index, 1))
  return out
}

const isPlainGroup = o => o.isGroup && !o.isLight && !o.userData.keepGroup

// flatten = true: gộp cả mesh nằm trong các Group con tĩnh (đã tính cộng dồn phép biến đổi). Chỉ dùng cho vật không có phần chuyển động.
export function optimize(root, { flatten = false } = {}) {
  const buckets = new Map()
  const consumed = []
  const add = (mesh, matrix) => {
    const key = matKey(mesh.material)
    let b = buckets.get(key)
    if (!b) buckets.set(key, (b = { material: mesh.material, geos: [], cast: false, receive: false }))
    b.geos.push(mesh.geometry.clone().applyMatrix4(matrix))
    b.cast ||= mesh.castShadow
    b.receive ||= mesh.receiveShadow
    consumed.push(mesh)
  }
  const mergeable = c => c.isMesh && !c.isInstancedMesh && !c.userData.keep && !Array.isArray(c.material) && c.geometry?.attributes?.position
  const walk = (node, matrix) => {
    for (const child of [...node.children]) {
      child.updateMatrix()
      if (mergeable(child)) add(child, matrix.clone().multiply(child.matrix))
      else if (flatten && isPlainGroup(child)) walk(child, matrix.clone().multiply(child.matrix))
      else if (!flatten && child.children.length && !child.isSprite && !child.isPoints && !child.isLight) optimize(child)
    }
  }
  walk(root, new THREE.Matrix4())
  consumed.forEach(c => c.parent.remove(c))
  for (const b of buckets.values()) {
    const geometry = mergeGeometries(b.geos)
    b.geos.forEach(g => g.dispose())
    const mesh = new THREE.Mesh(geometry, b.material)
    mesh.castShadow = b.cast
    mesh.receiveShadow = b.receive
    root.add(mesh)
  }
  return root
}
