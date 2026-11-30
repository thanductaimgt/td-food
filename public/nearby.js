export const HOME = { name: 'Vincom Center Đồng Khởi', lat: 10.7782, lng: 106.7019 }

const haversineKm = (lat1, lng1, lat2, lng2) => {
  const rad = d => (d * Math.PI) / 180
  const a =
    Math.sin(rad(lat2 - lat1) / 2) ** 2 +
    Math.cos(rad(lat1)) * Math.cos(rad(lat2)) * Math.sin(rad(lng2 - lng1) / 2) ** 2
  return 6371 * 2 * Math.asin(Math.sqrt(a))
}

// Ưu tiên server (dữ liệu mới); nếu không có server (ví dụ GitHub Pages) thì dùng bản chụp tĩnh.
export async function fetchNearby(radiusKm) {
  try {
    const res = await fetch(`api/nearby?radius=${radiusKm}`)
    if (res.ok && (res.headers.get('content-type') || '').includes('json')) return await res.json()
  } catch {}
  const res = await fetch('data/district-1.json')
  if (!res.ok) throw new Error('Không tải được dữ liệu quán')
  const snapshot = await res.json()
  const shops = snapshot.shops
    .map(s => ({ ...s, distanceKm: haversineKm(HOME.lat, HOME.lng, s.lat, s.lng) }))
    .filter(s => s.distanceKm <= radiusKm)
    .sort((a, b) => a.distanceKm - b.distanceKm)
  return { radiusKm, fetchedAt: snapshot.at, snapshot: true, totalInDistrict: snapshot.shops.length, shops }
}
