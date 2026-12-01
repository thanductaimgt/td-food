// Nhạc nền: phát qua YouTube IFrame API (video chính thức của các nghệ sĩ). Không lưu file nhạc có bản quyền trong repo.
// Trình phát YouTube được ẩn (vô hình, 1x1px) theo yêu cầu của chủ web. LƯU Ý: điều khoản YouTube yêu cầu trình phát phải nhìn thấy được,
// nên YouTube có thể chặn / đổi cách hoạt động của khung nhúng bất cứ lúc nào; khi đó nhạc sẽ không phát.
// Trình duyệt chặn tự phát âm thanh nên nhạc bắt đầu ở lần chạm / bấm phím đầu tiên.
export const TRACKS = [
  { id: 'aAkMkVFwAoo', title: 'All I Want for Christmas Is You', artist: 'Mariah Carey' }, // mặc định
  { id: 'ReK9MVrOq0w', title: 'Last Christmas', artist: 'Ariana Grande' },
  { id: 'DyDfgMOUjCI', title: 'bad guy', artist: 'Billie Eilish' },
  { id: 'V1Pl8CzNzCw', title: 'lovely (ft. Khalid)', artist: 'Billie Eilish' },
  { id: 'viimfQi_pUw', title: 'ocean eyes', artist: 'Billie Eilish' },
  { id: 'cW8VLC9nnTo', title: 'What Was I Made For?', artist: 'Billie Eilish' },
  { id: 'pbMwTqkKSps', title: "when the party's over", artist: 'Billie Eilish' },
  { id: 'EgBJmlPo8Xw', title: 'everything i wanted', artist: 'Billie Eilish' },
  { id: '5GJWxDKyk3A', title: 'Happier Than Ever', artist: 'Billie Eilish' },
  { id: 'qrO4YZeyl0I', title: 'Bad Romance', artist: 'Lady Gaga' },
  { id: 'bESGLojNYSo', title: 'Poker Face', artist: 'Lady Gaga' },
  { id: '2Abk1jAONjw', title: 'Just Dance (ft. Colby O\'Donis)', artist: 'Lady Gaga' },
  { id: 'bo_efYhYU2A', title: 'Shallow (ft. Bradley Cooper)', artist: 'Lady Gaga' },
  { id: 'wV1FrqwZyKw', title: 'Born This Way', artist: 'Lady Gaga' },
  { id: 'd2smz_1L2_0', title: 'Paparazzi', artist: 'Lady Gaga' },
  { id: 'niqrrmev4mA', title: 'Alejandro', artist: 'Lady Gaga' },
  { id: 'kPa7bsKwL-c', title: 'Die With A Smile (ft. Bruno Mars)', artist: 'Lady Gaga' },
  { id: 'vBynw9Isr28', title: 'Abracadabra', artist: 'Lady Gaga' },
]

let apiPromise = null
function loadApi() {
  if (apiPromise) return apiPromise
  apiPromise = new Promise((resolve, reject) => {
    if (window.YT?.Player) return resolve(window.YT)
    const prev = window.onYouTubeIframeAPIReady
    window.onYouTubeIframeAPIReady = () => {
      prev?.()
      resolve(window.YT)
    }
    const s = document.createElement('script')
    s.src = 'https://www.youtube.com/iframe_api'
    s.async = true
    s.onerror = () => reject(new Error('không tải được YouTube'))
    document.head.appendChild(s)
  })
  return apiPromise
}

export function createMusic({ mount }) {
  const listeners = []
  let index = Math.min(Math.max(Number(localStorage.getItem('track')) || 0, 0), TRACKS.length - 1)
  let player = null
  let ready = false
  let playing = false
  let wantPlay = false // người dùng muốn nhạc đang bật
  let userOff = localStorage.getItem('mute') === '1'
  let failed = 0
  let duckTimer = 0
  let lastStartAt = -1e9

  const notify = () => listeners.forEach(fn => fn())
  const track = () => TRACKS[index]

  mount.innerHTML = `<div class="music-title" id="music-title"></div><div id="yt"></div>`
  const titleEl = mount.querySelector('#music-title')
  const renderTitle = () => {
    titleEl.textContent = `🎵 ${track().title} · ${track().artist}`
  }
  renderTitle()

  function onState(e) {
    const S = window.YT.PlayerState
    if (e.data === S.PLAYING) {
      playing = true
      failed = 0
      disarm()
    } else if (e.data === S.PAUSED) playing = false
    else if (e.data === S.ENDED) {
      playing = false
      next()
      return
    }
    notify()
  }

  function onError() {
    // video không phát được (bị chặn / gỡ): thử bài kế, tránh lặp vô hạn khi tất cả đều lỗi
    playing = false
    if (++failed >= TRACKS.length) {
      wantPlay = false
      notify()
      return
    }
    setTimeout(next, 600)
  }

  loadApi()
    .then(YT => {
      player = new YT.Player('yt', {
        width: 200,
        height: 113,
        videoId: track().id,
        playerVars: { playsinline: 1, rel: 0, modestbranding: 1, controls: 0, disablekb: 1, fs: 0, iv_load_policy: 3 },
        events: {
          onReady: () => {
            ready = true
            if (wantPlay) player.playVideo()
          },
          onStateChange: onState,
          onError,
        },
      })
    })
    .catch(() => {
      titleEl.textContent = '🎵 Không tải được trình phát nhạc (YouTube)'
    })

  function load() {
    renderTitle()
    localStorage.setItem('track', String(index))
    if (ready) {
      if (wantPlay) player.loadVideoById(track().id)
      else player.cueVideoById(track().id)
    }
    notify()
  }
  function select(i) {
    index = (i + TRACKS.length) % TRACKS.length
    userOff = false
    wantPlay = true
    localStorage.setItem('mute', '0')
    failed = 0
    load()
  }
  const next = () => select(index + 1)
  const prev = () => select(index - 1)

  // cử chỉ đầu tiên của người dùng: bắt đầu phát (nếu họ chưa tắt nhạc). Gọi lặp lại cho tới khi thật sự phát được
  // (trình phát có thể chưa sẵn sàng ở lần chạm đầu; iOS chỉ cho phát ngay trong cử chỉ).
  function start() {
    if (userOff || playing) return
    wantPlay = true
    lastStartAt = performance.now()
    if (ready) player.playVideo()
    notify()
  }
  const gestures = ['pointerdown', 'keydown', 'touchend']
  const arm = () => gestures.forEach(g => window.addEventListener(g, start, { passive: true }))
  function disarm() {
    gestures.forEach(g => window.removeEventListener(g, start))
  }
  arm()

  function toggle() {
    if (playing || wantPlay) {
      wantPlay = false
      userOff = true
      localStorage.setItem('mute', '1')
      if (ready) player.pauseVideo()
      playing = false
    } else {
      wantPlay = true
      userOff = false
      localStorage.setItem('mute', '0')
      if (ready) player.playVideo()
    }
    notify()
  }

  // hạ nhỏ nhạc trong giây lát (ông già Noel hô hô hô)
  function duck(sec) {
    if (!ready || !playing) return
    player.setVolume(22)
    clearTimeout(duckTimer)
    duckTimer = setTimeout(() => player.setVolume(100), sec * 1000)
  }

  return {
    tracks: TRACKS,
    get index() { return index },
    get track() { return track() },
    get recentlyStarted() { return performance.now() - lastStartAt < 700 }, // lần chạm đầu tiên vừa bật nhạc
    isOn: () => wantPlay && !userOff,
    get userOff() { return userOff },
    start,
    toggle,
    select,
    next,
    prev,
    duck,
    onChange: fn => listeners.push(fn),
  }
}
