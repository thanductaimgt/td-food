// Tiện ích hiệu năng: giới hạn cỡ hạt (point sprite) và tự hạ độ phân giải khi máy yếu.

// Giới hạn cỡ hạt tối đa (px). Hạt ở gần camera sẽ phóng rất to, tốn fill-rate trên GPU di động.
export function clampPointSize(material, maxPx) {
  const prev = material.onBeforeCompile
  material.onBeforeCompile = (shader, renderer) => {
    prev?.(shader, renderer)
    shader.vertexShader = shader.vertexShader.replace('#include <logdepthbuf_vertex>', `gl_PointSize = min(gl_PointSize, ${maxPx.toFixed(1)});\n#include <logdepthbuf_vertex>`)
  }
  material.customProgramCacheKey = () => `clamp${maxPx}`
  return material
}

// Tự điều chỉnh pixelRatio: đo thời gian khung hình, chậm kéo dài thì hạ xuống, thoải mái kéo dài thì nâng lại.
export function createAdaptiveQuality({ renderer, max, min, onChange }) {
  let ratio = max
  let acc = 0
  let frames = 0
  let slow = 0
  let fast = 0
  let cooldown = 3 // giây đầu bỏ qua (nạp texture, biên dịch shader)
  renderer.setPixelRatio(ratio)
  return {
    get ratio() { return ratio },
    tick(dt) {
      if (cooldown > 0) {
        cooldown -= dt
        return
      }
      acc += dt
      frames++
      if (acc < 1) return
      const avg = acc / frames
      acc = frames = 0
      if (avg > 1 / 42) {
        slow++
        fast = 0
      } else if (avg < 1 / 57) {
        fast++
        slow = 0
      } else slow = fast = 0
      let next = ratio
      if (slow >= 2) next = Math.max(min, ratio - 0.25)
      else if (fast >= 8) next = Math.min(max, ratio + 0.25)
      if (next !== ratio) {
        ratio = next
        slow = fast = 0
        cooldown = 1.5
        renderer.setPixelRatio(ratio)
        onChange?.(ratio)
      }
    },
  }
}
