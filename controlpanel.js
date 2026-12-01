import * as THREE from 'three'

// Bảng điều khiển 3D: lơ lửng phía trên đỉnh lâu đài Disneyland, được "chiếu" lên từ đỉnh tháp bằng một chùm sáng
// như máy chiếu hologram. Các nút vẽ trên canvas; chạm / bấm vào nút được xác định bằng raycast.
const W = 1024
const H = 690
const PANEL_W = 5.5
const PANEL_H = (PANEL_W * H) / W
const GAP = 0.9 // khoảng hở giữa đỉnh lâu đài và mép dưới bảng (thấp để bảng nằm gọn trong khung hình)

export function createControlPanel({ anchor, getState, actions }) {
  const group = new THREE.Group()
  group.position.copy(anchor)
  group.visible = false

  const canvas = document.createElement('canvas')
  canvas.width = W
  canvas.height = H
  const g = canvas.getContext('2d')
  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = 4

  // vị trí các nút (toạ độ canvas)
  const buttons = [
    { id: 'sound', x: 50, y: 125, w: 450, h: 104 },
    { id: 'dress', x: 524, y: 125, w: 450, h: 104 },
    { id: 'random', x: 50, y: 243, w: 450, h: 104 },
    { id: 'list', x: 524, y: 243, w: 450, h: 104 },
    { id: 'song-prev', x: 50, y: 361, w: 120, h: 104 },
    { id: 'song-list', x: 188, y: 361, w: 648, h: 104 },
    { id: 'song-next', x: 854, y: 361, w: 120, h: 104 },
    { id: 'theme-auto', x: 50, y: 534, w: 296, h: 104 },
    { id: 'theme-day', x: 364, y: 534, w: 296, h: 104 },
    { id: 'theme-night', x: 678, y: 534, w: 296, h: 104 },
  ]
  let pressed = null

  function label(b, s) {
    switch (b.id) {
      case 'sound': return s.sound ? '🔊 Nhạc: bật' : '🔇 Nhạc: tắt'
      case 'dress': return `👗 Váy: ${s.dress === 'pink' ? 'hồng' : 'xanh băng'}`
      case 'random': return '🎲 Random quán'
      case 'list': return '📋 Danh sách quán'
      case 'song-prev': return '◀'
      case 'song-next': return '▶'
      case 'song-list': return `🎵 ${s.songTitle}`
      case 'theme-auto': return '🕒 Tự động'
      case 'theme-day': return '☀️ Ban ngày'
      default: return '🌙 Ban đêm'
    }
  }
  function selected(b, s) {
    if (b.id === 'theme-auto') return s.themeMode === 'auto'
    if (b.id === 'theme-day') return s.themeMode === 'day'
    if (b.id === 'theme-night') return s.themeMode === 'night'
    return false
  }

  function redraw() {
    const s = getState()
    g.clearRect(0, 0, W, H)
    // nền kính tối + viền neon
    const bg = g.createLinearGradient(0, 0, 0, H)
    bg.addColorStop(0, 'rgba(18,26,66,0.9)')
    bg.addColorStop(1, 'rgba(10,14,40,0.9)')
    g.fillStyle = bg
    g.beginPath()
    g.roundRect(10, 10, W - 20, H - 20, 44)
    g.fill()
    g.save()
    g.strokeStyle = '#7fe0ff'
    g.shadowColor = '#4fc8ff'
    g.shadowBlur = 22
    g.lineWidth = 6
    g.stroke()
    g.restore()
    g.fillStyle = '#ffb199'
    g.font = 'bold 66px system-ui, sans-serif'
    g.textAlign = 'center'
    g.textBaseline = 'middle'
    g.fillText('🏰 Bảng điều khiển', W / 2, 70)
    g.fillStyle = '#a9b2de'
    g.font = '36px system-ui, sans-serif'
    g.textAlign = 'left'
    g.fillText(`Giao diện: ${s.themeDay ? 'ban ngày' : 'ban đêm'}${s.themeMode === 'auto' ? ' (tự động)' : ' (đã chọn, đặt lại sau 0h)'}`, 56, 506)
    for (const b of buttons) {
      const sel = selected(b, s)
      const down = pressed === b.id
      g.beginPath()
      g.roundRect(b.x, b.y, b.w, b.h, 28)
      g.fillStyle = sel || down ? '#ff7a59' : 'rgba(255,122,89,0.16)'
      g.fill()
      g.lineWidth = 4
      g.strokeStyle = '#ff7a59'
      g.stroke()
      g.fillStyle = sel || down ? '#1b0f0a' : '#fff0e8'
      const size = b.id.startsWith('theme') ? 36 : b.id === 'song-list' ? 36 : 40
      g.font = `bold ${size}px system-ui, sans-serif`
      g.textAlign = 'center'
      let text = label(b, s)
      while (text.length > 4 && g.measureText(text).width > b.w - 14) text = text.slice(0, -2).trimEnd() + '…' // tên bài dài thì cắt bớt
      g.fillText(text, b.x + b.w / 2, b.y + b.h / 2 + 3)
    }
    tex.needsUpdate = true
  }
  redraw()

  // tấm bảng (shader: quét sáng bottom-up khi hiện ra, vạch quét nhẹ như hình chiếu)
  const panelMat = new THREE.ShaderMaterial({
    uniforms: { map: { value: tex }, uTime: { value: 0 }, uAppear: { value: 0 } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    fragmentShader: `
      uniform sampler2D map; uniform float uTime; uniform float uAppear; varying vec2 vUv;
      void main(){
        vec4 t = texture2D(map, vUv);
        float edge = uAppear * 1.12;
        float mask = 1.0 - smoothstep(edge - 0.06, edge, vUv.y);
        float line = smoothstep(0.035, 0.0, abs(vUv.y - edge + 0.03)) * step(vUv.y, edge + 0.03) * (1.0 - step(1.0, uAppear));
        float scan = 0.93 + 0.07 * sin(vUv.y * 260.0 + uTime * 5.0);
        float flick = 0.97 + 0.03 * sin(uTime * 31.0);
        vec3 col = t.rgb * scan * flick + vec3(0.3, 0.8, 1.0) * line;
        gl_FragColor = vec4(col, max(t.a * mask, line * 0.9) * min(1.0, uAppear * 1.6));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
  })
  const panel = new THREE.Mesh(new THREE.PlaneGeometry(PANEL_W, PANEL_H), panelMat)
  panel.position.y = GAP + PANEL_H / 2
  panel.renderOrder = 6
  group.add(panel)

  // chùm sáng máy chiếu: từ đỉnh tháp loe rộng dần lên mép dưới bảng
  const beamH = GAP + 0.05
  const beamMat = new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uAppear: { value: 0 } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    fragmentShader: `
      uniform float uTime; uniform float uAppear; varying vec2 vUv;
      void main(){
        float up = vUv.y;
        float stripes = 0.65 + 0.35 * sin(up * 38.0 - uTime * 6.0);
        float rays = 0.75 + 0.25 * sin(vUv.x * 80.0 + uTime * 0.7);
        float a = (0.95 - 0.5 * up) * stripes * rays * uAppear;
        gl_FragColor = vec4(vec3(0.45, 0.88, 1.0) * a, a);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
  })
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(PANEL_W * 0.4, 0.3, beamH, 40, 1, true), beamMat)
  beam.position.y = beamH / 2
  beam.renderOrder = 5
  group.add(beam)

  // thấu kính máy chiếu trên đỉnh tháp
  const lensTex = (() => {
    const c = document.createElement('canvas')
    c.width = c.height = 64
    const x = c.getContext('2d')
    const gr = x.createRadialGradient(32, 32, 0, 32, 32, 32)
    gr.addColorStop(0, 'rgba(255,255,255,1)')
    gr.addColorStop(0.3, 'rgba(120,220,255,0.7)')
    gr.addColorStop(1, 'rgba(120,220,255,0)')
    x.fillStyle = gr
    x.fillRect(0, 0, 64, 64)
    return new THREE.CanvasTexture(c)
  })()
  const lens = new THREE.Sprite(new THREE.SpriteMaterial({ map: lensTex, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, fog: false }))
  lens.scale.setScalar(1.2)
  group.add(lens)

  let appear = 0
  const ray = new THREE.Raycaster()
  const ndc = new THREE.Vector2()

  function update(dt, t, camera, show) {
    appear += ((show ? 1 : 0) - appear) * Math.min(1, dt * (show ? 2.6 : 4))
    if (!show && appear < 0.01) appear = 0
    group.visible = appear > 0.003
    if (!group.visible) return
    panelMat.uniforms.uTime.value = beamMat.uniforms.uTime.value = t
    panelMat.uniforms.uAppear.value = THREE.MathUtils.smoothstep(appear, 0, 1)
    beamMat.uniforms.uAppear.value = Math.min(1, appear * 1.5)
    lens.material.opacity = 0.6 + 0.4 * appear + 0.15 * Math.sin(t * 7)
    lens.scale.setScalar(1.0 + 0.25 * Math.sin(t * 5))
    // bảng luôn quay mặt về phía camera (chỉ quanh trục đứng)
    panel.rotation.y = Math.atan2(camera.position.x - group.position.x, camera.position.z - group.position.z)
  }

  // trả về id nút nếu toạ độ màn hình (clientX/Y) trúng một nút
  function pick(clientX, clientY, camera, rect) {
    if (!group.visible || appear < 0.85) return null
    camera.updateMatrixWorld()
    group.updateMatrixWorld(true)
    ndc.set(((clientX - rect.left) / rect.width) * 2 - 1, -((clientY - rect.top) / rect.height) * 2 + 1)
    ray.setFromCamera(ndc, camera)
    const hit = ray.intersectObject(panel, false)[0]
    if (!hit?.uv) return null
    const px = hit.uv.x * W
    const py = (1 - hit.uv.y) * H
    const pad = 14 // dễ bấm hơn
    const b = buttons.find(b => px >= b.x - pad && px <= b.x + b.w + pad && py >= b.y - pad && py <= b.y + b.h + pad)
    return b ? b.id : null
  }

  function press(id) {
    pressed = id
    redraw()
    setTimeout(() => {
      pressed = null
      redraw()
    }, 160)
    const [kind, arg] = id.split('-')
    if (kind === 'theme') actions.theme(arg)
    else actions[kind]?.(arg)
  }

  return {
    group,
    update,
    pick,
    press,
    redraw,
    get visible() { return group.visible },
    topY: anchor.y + GAP + PANEL_H,
  }
}
