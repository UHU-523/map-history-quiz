// 球面距离计算（Haversine），输入输出单位为公里
// a, b 均为 { lng, lat }（GCJ02，全国范围误差可忽略）
window.haversineKm = function (a, b) {
  if (!a || !b) return NaN;
  const R = 6371.0088; // 地球平均半径 km
  const toRad = (d) => (d * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const lat1 = toRad(a.lat);
  const lat2 = toRad(b.lat);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
};

// 格式化距离：<1000km 显示 km，>=1000km 保留一位小数
window.formatKm = function (d) {
  if (d == null || isNaN(d)) return "—";
  if (d >= 1000) return (d / 1000).toFixed(1) + " 千公里";
  return Math.round(d) + " 公里";
};
