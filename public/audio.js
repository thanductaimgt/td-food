// Nhạc nền Noel tổng hợp bằng WebAudio (không cần file âm thanh):
// Jingle Bells + We Wish You a Merry Christmas (đều là nhạc dân gian/phổ thông, không bản quyền),
// âm hộp nhạc + chuông xe trượt tuyết + hợp âm nền. Tiếng "hô hô hô" của ông già Noel dùng đoạn âm thanh thật
// (audio/hohoho.mp3, nguồn: kênh YouTube "Royalty Beat SFX", video "Free Santa Sound Effect | Ho Ho Ho Merry Christmas",
// được tác giả đăng là royalty free); nếu không tải được thì dùng giọng tổng hợp.
const hz = m => 440 * Math.pow(2, (m - 69) / 12)
const BEAT = 0.5 // giây mỗi phách

// [nốt MIDI, số phách]
const JINGLE = [
  [[76, 1], [76, 1], [76, 2]], [[76, 1], [76, 1], [76, 2]], [[76, 1], [79, 1], [72, 1.5], [74, 0.5]], [[76, 4]],
  [[77, 1], [77, 1], [77, 1.5], [77, 0.5]], [[77, 1], [76, 1], [76, 1], [76, 0.5], [76, 0.5]], [[76, 1], [74, 1], [74, 1], [76, 1]], [[74, 2], [79, 2]],
  [[76, 1], [76, 1], [76, 2]], [[76, 1], [76, 1], [76, 2]], [[76, 1], [79, 1], [72, 1.5], [74, 0.5]], [[76, 4]],
  [[77, 1], [77, 1], [77, 1.5], [77, 0.5]], [[77, 1], [76, 1], [76, 1], [76, 0.5], [76, 0.5]], [[79, 1], [79, 1], [77, 1], [74, 1]], [[72, 4]],
]
const C = [60, 64, 67], F = [65, 69, 72], G = [67, 71, 74]
const JINGLE_CHORDS = [C, C, C, C, F, F, C, G, C, C, C, C, F, F, G, C]

const WISH = [
  [[74, 1]],
  [[79, 1], [79, 0.5], [81, 0.5], [79, 0.5], [78, 0.5]], [[76, 1], [76, 1], [76, 1]], [[81, 1], [81, 0.5], [83, 0.5], [81, 0.5], [79, 0.5]], [[78, 1], [74, 1], [74, 1]],
  [[83, 1], [83, 0.5], [84, 0.5], [83, 0.5], [81, 0.5]], [[79, 1], [76, 1], [74, 0.5], [74, 0.5]], [[76, 1], [81, 1], [78, 1]], [[79, 3]],
]
const Gm = [55, 59, 62], Cm = [60, 64, 67], Am = [57, 60, 64], Dm = [62, 66, 69]
const WISH_CHORDS = [null, Gm, Cm, Am, Dm, Gm, Cm, Dm, Gm]

function buildEvents() {
  const events = [] // { t: giây, type, ... }
  let beat = 0
  const bar = (notes, chord, bassRoot, sleigh) => {
    let b = beat
    notes.forEach(([m, d]) => {
      events.push({ t: b * BEAT, type: 'note', m, d: d * BEAT })
      b += d
    })
    const len = notes.reduce((s, n) => s + n[1], 0)
    if (chord) {
      events.push({ t: beat * BEAT, type: 'pad', chord, d: len * BEAT })
      events.push({ t: beat * BEAT, type: 'bass', m: chord[0] - 12, d: BEAT * 1.5 })
      if (len >= 3) events.push({ t: (beat + 2) * BEAT, type: 'bass', m: chord[0] - 12, d: BEAT * 1.5 })
    }
    if (sleigh) for (let i = 0; i < len; i += 0.5) events.push({ t: (beat + i) * BEAT, type: 'bell', accent: i % 1 === 0 })
    beat += len
  }
  JINGLE.forEach((notes, i) => bar(notes, JINGLE_CHORDS[i], true, true))
  beat += 1
  WISH.forEach((notes, i) => bar(notes, WISH_CHORDS[i], true, i > 0))
  beat += 2
  return { events, length: beat * BEAT }
}

export function createAudio() {
  let ctx = null
  let master = null
  let musicBus = null
  let reverbIn = null
  let noiseBuf = null
  let hohoBuf = null
  let hohoLoading = null
  let timer = null
  let muted = localStorage.getItem('mute') === '1'
  let cursor = 0
  let loopStart = 0
  const { events, length } = buildEvents()
  const listeners = []

  function ensure() {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext
      if (!AC) return false
      ctx = new AC()
      master = ctx.createGain()
      master.gain.value = muted ? 0 : 1
      master.connect(ctx.destination)
      musicBus = ctx.createGain()
      musicBus.gain.value = 0.55
      musicBus.connect(master)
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

  const out = (node, send = 0.6) => {
    node.connect(musicBus)
    if (send) {
      const s = ctx.createGain()
      s.gain.value = send
      node.connect(s)
      s.connect(reverbIn)
    }
  }

  // âm hộp nhạc / chuông nhỏ
  function note(m, when, dur) {
    const f = hz(m)
    const g = ctx.createGain()
    g.gain.setValueAtTime(0.0001, when)
    g.gain.exponentialRampToValueAtTime(0.32, when + 0.006)
    g.gain.exponentialRampToValueAtTime(0.0008, when + Math.max(0.5, dur * 2.2))
    ;[[f, 'sine', 1], [f * 2, 'sine', 0.28], [f * 3.01, 'sine', 0.1]].forEach(([fr, type, amp]) => {
      const o = ctx.createOscillator()
      o.type = type
      o.frequency.value = fr
      const og = ctx.createGain()
      og.gain.value = amp
      o.connect(og)
      og.connect(g)
      o.start(when)
      o.stop(when + Math.max(0.6, dur * 2.3))
    })
    out(g, 0.7)
  }

  function pad(chord, when, dur) {
    const g = ctx.createGain()
    const lp = ctx.createBiquadFilter()
    lp.type = 'lowpass'
    lp.frequency.value = 900
    g.gain.setValueAtTime(0.0001, when)
    g.gain.linearRampToValueAtTime(0.06, when + 0.12)
    g.gain.linearRampToValueAtTime(0.045, when + dur * 0.8)
    g.gain.linearRampToValueAtTime(0.0001, when + dur + 0.4)
    chord.forEach(m => {
      const o = ctx.createOscillator()
      o.type = 'triangle'
      o.frequency.value = hz(m - 12)
      o.connect(lp)
      o.start(when)
      o.stop(when + dur + 0.5)
    })
    lp.connect(g)
    out(g, 0.4)
  }

  function bass(m, when, dur) {
    const o = ctx.createOscillator()
    o.type = 'sine'
    o.frequency.value = hz(m)
    const g = ctx.createGain()
    g.gain.setValueAtTime(0.0001, when)
    g.gain.exponentialRampToValueAtTime(0.14, when + 0.02)
    g.gain.exponentialRampToValueAtTime(0.0008, when + dur)
    o.connect(g)
    o.start(when)
    o.stop(when + dur + 0.05)
    out(g, 0.1)
  }

  // chuông xe trượt tuyết
  function bell(when, accent) {
    const src = ctx.createBufferSource()
    src.buffer = noiseBuf
    const hp = ctx.createBiquadFilter()
    hp.type = 'highpass'
    hp.frequency.value = 5200
    const bp = ctx.createBiquadFilter()
    bp.type = 'bandpass'
    bp.frequency.value = 8200
    bp.Q.value = 2.2
    const g = ctx.createGain()
    g.gain.setValueAtTime(0.0001, when)
    g.gain.exponentialRampToValueAtTime(accent ? 0.13 : 0.06, when + 0.004)
    g.gain.exponentialRampToValueAtTime(0.0005, when + 0.09)
    src.connect(hp)
    hp.connect(bp)
    bp.connect(g)
    src.start(when, Math.random() * 0.5, 0.12)
    out(g, 0.3)
  }

  function schedule() {
    if (!ctx || muted) return
    const now = ctx.currentTime
    while (true) {
      const ev = events[cursor]
      const at = loopStart + ev.t
      if (at > now + 0.6) break
      if (at >= now - 0.05) {
        const when = Math.max(at, now + 0.005)
        if (ev.type === 'note') note(ev.m, when, ev.d)
        else if (ev.type === 'pad') pad(ev.chord, when, ev.d)
        else if (ev.type === 'bass') bass(ev.m, when, ev.d)
        else bell(when, ev.accent)
      }
      cursor++
      if (cursor >= events.length) {
        cursor = 0
        loopStart += length
      }
    }
  }

  function startMusic() {
    if (timer || !ctx) return
    cursor = 0
    loopStart = ctx.currentTime + 0.3
    timer = setInterval(schedule, 120)
  }

  function notify() {
    listeners.forEach(fn => fn(!!timer && !muted))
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
    musicBus.gain.cancelScheduledValues(t0)
    musicBus.gain.setTargetAtTime(0.18, t0, 0.15)
    musicBus.gain.setTargetAtTime(0.55, t0 + dur + 0.1, 0.5)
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
    musicBus.gain.cancelScheduledValues(t0)
    musicBus.gain.setTargetAtTime(0.2, t0, 0.15)
    musicBus.gain.setTargetAtTime(0.55, t0 + 1.9, 0.5)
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
    start() {
      if (muted) return
      if (ensure()) {
        startMusic()
        notify()
      }
    },
    // bấm nút nhạc: chưa phát thì bật; đang phát thì tắt/mở tiếng
    toggle() {
      if (!timer) {
        muted = false
        localStorage.setItem('mute', '0')
        if (ensure()) {
          master.gain.setTargetAtTime(1, ctx.currentTime, 0.05)
          startMusic()
        }
      } else {
        muted = !muted
        localStorage.setItem('mute', muted ? '1' : '0')
        master.gain.setTargetAtTime(muted ? 0 : 1, ctx.currentTime, 0.05)
      }
      notify()
    },
    isOn: () => !!timer && !muted,
    onChange: fn => listeners.push(fn),
    hohoho,
    // thời lượng đoạn "hô hô hô" (giây), để căn bong bóng chat
    get hohoDuration() {
      return hohoBuf ? hohoBuf.duration : 1.9
    },
  }
}
