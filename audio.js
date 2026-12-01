// Hiệu ứng âm thanh (WebAudio): tiếng "hô hô hô" của ông già Noel dùng đoạn âm thanh thật
// (audio/hohoho.mp3, nguồn: kênh YouTube "Royalty Beat SFX", video "Free Santa Sound Effect | Ho Ho Ho Merry Christmas",
// được tác giả đăng là royalty free); nếu không tải được thì dùng giọng tổng hợp.
// Nhạc nền nằm ở music.js (phát qua YouTube).

export function createAudio() {
  let ctx = null
  let master = null
  let reverbIn = null
  let noiseBuf = null
  let hohoBuf = null
  let hohoLoading = null
  let muted = localStorage.getItem('mute') === '1' // đồng bộ với nút bật / tắt nhạc
  let onHoho = null

  function ensure() {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext
      if (!AC) return false
      ctx = new AC()
      master = ctx.createGain()
      master.gain.value = muted ? 0 : 1
      master.connect(ctx.destination)
      const conv = ctx.createConvolver()
      const len = Math.floor(ctx.sampleRate * 2)
      const buf = ctx.createBuffer(2, len, ctx.sampleRate)
      for (let ch = 0; ch < 2; ch++) {
        const d = buf.getChannelData(ch)
        for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.6)
      }
      conv.buffer = buf
      reverbIn = ctx.createGain()
      reverbIn.gain.value = 0.35
      const wet = ctx.createGain()
      wet.gain.value = 0.5
      reverbIn.connect(conv)
      conv.connect(wet)
      wet.connect(master)
      loadHohoho()
      noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate)
      const nd = noiseBuf.getChannelData(0)
      for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1
    }
    if (ctx.state === 'suspended') ctx.resume()
    return true
  }

  // tải sẵn đoạn "hô hô hô" thật ngay khi bật âm thanh
  function loadHohoho() {
    if (hohoLoading) return hohoLoading
    hohoLoading = fetch('audio/hohoho.mp3')
      .then(r => (r.ok ? r.arrayBuffer() : Promise.reject(new Error('không tải được'))))
      .then(b => ctx.decodeAudioData(b))
      .then(buf => {
        hohoBuf = buf
      })
      .catch(() => {})
    return hohoLoading
  }

  function playHohohoSample() {
    const t0 = ctx.currentTime + 0.03
    const dur = hohoBuf.duration
    onHoho?.(dur + 0.3)
    const src = ctx.createBufferSource()
    src.buffer = hohoBuf
    const g = ctx.createGain()
    g.gain.value = 0.75
    src.connect(g)
    g.connect(master)
    const send = ctx.createGain()
    send.gain.value = 0.18
    g.connect(send)
    send.connect(reverbIn)
    src.start(t0)
  }

  // "Hô hô hô!": đoạn âm thanh thật; nếu chưa tải được thì dùng giọng trầm tổng hợp
  function hohoho() {
    if (muted || !ensure()) return
    if (hohoBuf) return playHohohoSample()
    const t0 = ctx.currentTime + 0.05
    onHoho?.(2.2)
    ;[118, 110, 100].forEach((f0, i) => {
      const when = t0 + i * 0.48
      const dur = 0.36
      const osc = ctx.createOscillator()
      osc.type = 'sawtooth'
      osc.frequency.setValueAtTime(f0, when)
      osc.frequency.exponentialRampToValueAtTime(f0 * 0.66, when + dur)
      const vib = ctx.createOscillator()
      vib.frequency.value = 6.5
      const vg = ctx.createGain()
      vg.gain.value = 3
      vib.connect(vg)
      vg.connect(osc.frequency)
      const f1 = ctx.createBiquadFilter()
      f1.type = 'bandpass'
      f1.frequency.value = 500
      f1.Q.value = 4
      const f2 = ctx.createBiquadFilter()
      f2.type = 'bandpass'
      f2.frequency.value = 880
      f2.Q.value = 5
      const g = ctx.createGain()
      g.gain.setValueAtTime(0.0001, when)
      g.gain.linearRampToValueAtTime(1.1, when + 0.04)
      g.gain.exponentialRampToValueAtTime(0.0006, when + dur)
      const g2 = ctx.createGain()
      g2.gain.value = 0.7
      osc.connect(f1)
      f1.connect(g)
      osc.connect(f2)
      f2.connect(g2)
      g2.connect(g)
      g.connect(master)
      const send = ctx.createGain()
      send.gain.value = 0.5
      g.connect(send)
      send.connect(reverbIn)
      osc.start(when)
      vib.start(when)
      osc.stop(when + dur + 0.05)
      vib.stop(when + dur + 0.05)
      // hơi "h" đầu âm
      const n = ctx.createBufferSource()
      n.buffer = noiseBuf
      const nf = ctx.createBiquadFilter()
      nf.type = 'bandpass'
      nf.frequency.value = 1600
      nf.Q.value = 0.8
      const ng = ctx.createGain()
      ng.gain.setValueAtTime(0.0001, when - 0.04)
      ng.gain.linearRampToValueAtTime(0.28, when)
      ng.gain.exponentialRampToValueAtTime(0.0006, when + 0.09)
      n.connect(nf)
      nf.connect(ng)
      ng.connect(master)
      n.start(when - 0.04, 0, 0.14)
    })
  }

  return {
    // gọi trong cử chỉ người dùng (chạm / phím) vì trình duyệt chặn tự phát âm thanh
    unlock() {
      ensure()
    },
    setMuted(m) {
      muted = m
      if (master) master.gain.setTargetAtTime(m ? 0 : 1, ctx.currentTime, 0.05)
    },
    // gọi khi ông già Noel "hô hô hô" để hạ nhỏ nhạc nền trong giây lát (nhận số giây)
    onHoho: fn => {
      onHoho = fn
    },
    hohoho,
    // thời lượng đoạn "hô hô hô" (giây), để căn bong bóng chat
    get hohoDuration() {
      return hohoBuf ? hohoBuf.duration : 1.9
    },
  }
}
