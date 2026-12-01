// 全局配置（改动后刷新页面生效）
window.APP_CONFIG = {
  // 百度地图开放平台「JS API 浏览器类型」AK（开发时填入；上线由官方替换官方 AK，此处留空）
  baiduAK: "",

  // 地图初始视野：中国中心
  center: { lng: 104.0, lat: 35.6 },
  zoom: 5,

  // 坐标系：题库坐标统一使用 GCJ02（国测局），与高德/天地图一致
  // 百度 JSAPI 4.0 支持以 GCJ02 配置地图，避免整体偏移
  coordSystem: "gcj02",

  // 玩法规则
  rounds: 6,        // 总轮数
  baseScore: 5,     // 满分（200km 内）
  stepKm: 200,      // 每档距离
  passScore: 20,    // 成功线
};
