import * as THREE from 'three'

// Bảng tên nổi (sprite) kiểu ô thoại truyện tranh: ôm sát chữ, có mũi nhọn chỉ xuống đầu nhân vật / thú cưng.
// `width` giữ nguyên ý nghĩa cũ: chiều rộng sprite của canvas 384px, dùng để quy đổi cỡ chữ ra đơn vị thế giới.
// Gốc của sprite là mũi nhọn (sprite.center = (0.5, 0)), nên đặt position.y = độ cao của mũi nhọn.
export function nameTag(text, { width = 1.05, fontSize = 34 } = {}) {
  const worldPerPx = width / 384
  const font = `bold ${fontSize}px system-ui, sans-serif`
  const measure = document.createElement('canvas').getContext('2d')
  measure.font = font
  const textW = Math.ceil(measure.measureText(text).width)
  const padX = Math.round(fontSize * 0.42)
  const bodyH = Math.round(fontSize * 1.38)
  const tailH = Math.round(fontSize * 0.42)
  const tailW = Math.round(fontSize * 0.55)
  const m = 4 // lề cho nét viền
  const w = textW + padX * 2 + m * 2
  const h = bodyH + tailH + m * 2
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  const g = c.getContext('2d')
  const r = bodyH / 2
  const x0 = m
  const y0 = m
  const bw = w - m * 2
  g.beginPath()
  g.roundRect(x0, y0, bw, bodyH, r)
  g.moveTo(w / 2 - tailW / 2, y0 + bodyH - 1)
  g.quadraticCurveTo(w / 2 - 1, y0 + bodyH + tailH * 0.35, w / 2 + 1, y0 + bodyH + tailH)
  g.quadraticCurveTo(w / 2 + 2, y0 + bodyH + tailH * 0.35, w / 2 + tailW / 2, y0 + bodyH - 1)
  g.closePath()
  g.fillStyle = 'rgba(16,20,48,0.86)'
  g.fill()
  g.lineWidth = 2.5
  g.strokeStyle = 'rgba(255,255,255,0.55)'
  g.stroke()
  g.fillStyle = '#fff'
  g.font = font
  g.textAlign = 'center'
  g.textBaseline = 'middle'
  g.fillText(text, w / 2, y0 + bodyH / 2 + 2)
  const tex = new THREE.CanvasTexture(c)
  tex.colorSpace = THREE.SRGBColorSpace
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false }))
  sprite.center.set(0.5, 0)
  sprite.scale.set(w * worldPerPx, h * worldPerPx, 1)
  return sprite
}
