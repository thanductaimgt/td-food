import * as THREE from 'three'

// Bảng tên nổi (sprite) phía trên đầu nhân vật / thú cưng.
export function nameTag(text, { width = 1.05, height = 0.3, fontSize = 34 } = {}) {
  const c = document.createElement('canvas')
  c.width = 384
  c.height = Math.round((384 * height) / width)
  const g = c.getContext('2d')
  g.fillStyle = 'rgba(16,20,48,0.78)'
  g.beginPath()
  g.roundRect(6, 6, c.width - 12, c.height - 12, c.height / 2 - 6)
  g.fill()
  g.fillStyle = '#fff'
  g.font = `bold ${fontSize}px system-ui, sans-serif`
  g.textAlign = 'center'
  g.textBaseline = 'middle'
  g.fillText(text, c.width / 2, c.height / 2 + 2)
  const tex = new THREE.CanvasTexture(c)
  tex.colorSpace = THREE.SRGBColorSpace
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false }))
  sprite.scale.set(width, height, 1)
  return sprite
}
