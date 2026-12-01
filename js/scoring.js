// 计分规则（见 docs/计分规则.md）
// 单轮得分 = max(0, baseScore - floor(distance / stepKm))
window.scoreForDistance = function (dKm) {
  const cfg = window.APP_CONFIG;
  if (dKm == null || isNaN(dKm)) return 0;
  return Math.max(0, cfg.baseScore - Math.floor(dKm / cfg.stepKm));
};

// 结算等级（成功线 = passScore）
window.ratingForTotal = function (total) {
  if (total >= 26) return { level: 5, stars: "★★★★★", label: "史地宗师", pass: true };
  if (total >= 23) return { level: 4, stars: "★★★★", label: "定位高手", pass: true };
  if (total >= 20) return { level: 3, stars: "★★★", label: "挑战成功", pass: true };
  if (total >= 12) return { level: 2, stars: "★★", label: "渐入佳境", pass: false };
  return { level: 1, stars: "★", label: "再接再厉", pass: false };
};

// 距离等级文案（作答反馈用）
window.distanceComment = function (dKm) {
  const s = (window.APP_CONFIG && window.APP_CONFIG.stepKm) || 300;
  if (dKm < s) return { text: "精准命中！", tone: "great" };
  if (dKm < s * 2) return { text: "相当接近", tone: "good" };
  if (dKm < s * 3) return { text: "方向大致对", tone: "ok" };
  if (dKm < s * 5) return { text: "偏差较大", tone: "far" };
  return { text: "相去甚远", tone: "miss" };
};
