// 游戏主逻辑（与地图 API 解耦，核心玩法可独立运行）
(function () {
  "use strict";
  const cfg = window.APP_CONFIG;
  const $ = (id) => document.getElementById(id);

  // DOM
  const configTip = $("configTip");
  const mapOverlay = $("mapOverlay");
  const roundDots = $("roundDots");
  const roundNow = $("roundNow");
  const roundTotal = $("roundTotal");
  const scoreTotal = $("scoreTotal");
  const qTag = $("qTag");
  const qName = $("qName");
  const qHint = $("qHint");
  const resultPanel = $("resultPanel");
  const resultComment = $("resultComment");
  const resultDistance = $("resultDistance");
  const resultScore = $("resultScore");
  const resultAnswer = $("resultAnswer");
  const resultFact = $("resultFact");
  const nextBtn = $("nextBtn");
  const finalOverlay = $("finalOverlay");
  const finalStars = $("finalStars");
  const finalScore = $("finalScore");
  const finalLabel = $("finalLabel");
  const finalSub = $("finalSub");
  const finalReview = $("finalReview");
  const replayBtn = $("replayBtn");
  const closeBtn = $("closeBtn");
  const confirmBtn = $("confirmBtn");
  const startOverlay = $("startOverlay");
  const startBtn = $("startBtn");

  // 状态
  let map = null;
  let questions = [];
  let roundIndex = 0;
  let totalScore = 0;
  let answered = false;
  let currentPlace = null;
  let rounds = [];
  let answerReveal = null; // { destroy() }
  let selectedPoint = null; // 玩家选点（未确认时）
  let pickMarker = null;    // 蓝色选点标记
  let blueIcon = null;      // 蓝色图钉 icon（懒初始化）
  const DIFFICULTY = {
    normal: { stepKm: 200, label: "普通模式" },
    hard: { stepKm: 100, label: "困难模式" },
    expert: { stepKm: 50, label: "专家模式" },
  };
  let currentMode = "normal";

  // ---------- HUD / UI ----------
  function renderRoundDots() {
    roundDots.innerHTML = "";
    for (let i = 0; i < cfg.rounds; i++) {
      const li = document.createElement("li");
      if (i < roundIndex) li.className = "done";
      else if (i === roundIndex) li.className = "current";
      roundDots.appendChild(li);
    }
  }
  function renderHud() {
    roundNow.textContent = Math.min(roundIndex + 1, cfg.rounds);
    roundTotal.textContent = cfg.rounds;
    scoreTotal.textContent = totalScore;
    renderRoundDots();
  }
  function renderQuestion(p) {
    qTag.textContent = p.category === "event" ? "历史事件" : "历史景点";
    qName.textContent = p.name;
    qHint.textContent = p.hint;
  }
  function showResultPanel(dist, score, p) {
    const c = window.distanceComment(dist);
    resultComment.textContent = c.text;
    resultComment.className = "result-comment tone-" + c.tone;
    resultDistance.textContent = "误差 " + window.formatKm(dist);
    resultScore.textContent = (score > 0 ? "+" : "") + score;
    resultAnswer.textContent = p.name + "（" + p.province + "·" + p.city + "）";
    resultFact.textContent = p.fact || "";
    resultPanel.classList.add("show");
  }
  function hideResultPanel() { resultPanel.classList.remove("show"); }

  // ---------- 游戏流程 ----------
  function startGame() {
    questions = window.pickQuestions(cfg.rounds);
    rounds = [];
    totalScore = 0;
    roundIndex = 0;
    answered = false;
    finalOverlay.classList.remove("show");
    renderHud();
    showRound();
  }
  function showRound() {
    currentPlace = questions[roundIndex];
    answered = false;
    selectedPoint = null;
    clearRoundOverlays();
    clearPickMarker();
    clearAnswerReveal();
    confirmBtn.classList.remove("show");
    renderQuestion(currentPlace);
    hideResultPanel();
    renderHud();
    nextBtn.textContent = (roundIndex === cfg.rounds - 1) ? "结束" : "下一题";
  }
  function handleMapClick(p) {
    if (answered || !currentPlace) return;
    selectedPoint = { lng: p.lng, lat: p.lat };
    updatePickMarker(p);
    confirmBtn.classList.add("show");
  }
  function confirmAnswer() {
    if (answered || !selectedPoint || !currentPlace) return;
    answered = true;
    const dist = window.haversineKm(selectedPoint, currentPlace.coord);
    const score = window.scoreForDistance(dist);
    totalScore += score;
    rounds.push({ place: currentPlace, distance: dist, score: score });
    drawRoundResult(selectedPoint, dist);
    renderHud();
    confirmBtn.classList.remove("show");
    showResultPanel(dist, score, currentPlace);
  }
  function nextRound() {
    roundIndex++;
    if (roundIndex >= cfg.rounds) { finishGame(); return; }
    showRound();
  }
  function finishGame() {
    clearAnswerReveal();
    const r = window.ratingForTotal(totalScore);
    finalStars.textContent = r.stars;
    finalScore.textContent = totalScore;
    finalLabel.textContent = r.label;
    finalLabel.className = "final-label " + (r.pass ? "pass" : "fail");
    finalSub.textContent = r.pass
      ? "你对中华地标的熟悉程度令人刮目相看"
      : "差一点就成功了，再来一局试试手气？";
    finalReview.innerHTML = "";
    rounds.forEach((item, i) => {
      const li = document.createElement("li");
      const nm = document.createElement("span");
      nm.className = "r-name";
      nm.textContent = (i + 1) + ". " + item.place.name;
      const sc = document.createElement("span");
      sc.className = "r-score" + (item.score === 0 ? " zero" : "");
      sc.textContent = "+" + item.score;
      li.appendChild(nm);
      li.appendChild(sc);
      finalReview.appendChild(li);
    });
    finalOverlay.classList.add("show");
  }

  // ---------- 地图（接入 AK 后按 bmap-jsapi-v4 skill 核对 API） ----------
  function initMap() {
    if (!cfg.baiduAK) { configTip.classList.add("show"); return; }
    // 地图引导脚本在 index.html 中以 document.write 注入，getscript 异步加载，轮询等待 BMap 就绪
    let tries = 0;
    const timer = setInterval(() => {
      if (window.BMap) {
        clearInterval(timer);
        initBMap();
      } else if (++tries > 50) { // 约 10 秒超时
        clearInterval(timer);
        console.error("百度地图脚本加载超时");
        configTip.classList.add("show");
      }
    }, 200);
  }
  function initBMap() {
    try {
      // 题库坐标统一 GCJ02，地图配置为 GCJ02 对齐（须在地图创建前设置）
      BMap.coordType = window.BMAP_COORD_GCJ02 || "BMAP_COORD_GCJ02";
      map = new BMap.Map("mapContainer");
      map.centerAndZoom(new BMap.Point(cfg.center.lng, cfg.center.lat), cfg.zoom);
      map.enableScrollWheelZoom(true);
      applyBlankStyle();
      map.addEventListener("click", (e) => {
        const p = e.latlng || e.point;
        if (p) handleMapClick({ lng: p.lng, lat: p.lat });
      });
    } catch (err) {
      console.error("地图初始化失败：", err);
      configTip.classList.add("show");
    }
  }
  function applyBlankStyle() {
    // 隐藏地名/道路/POI，保留行政区划边界，做成「空白底图」
    // TODO: 亦可用控制台「个性化地图」生成的 styleId 替换：map.setMapStyle({ styleId: 'xxx' })
    try {
      map.setMapStyle({ styleJson: BLANK_STYLE });
    } catch (e) {
      /* 样式失败不影响游戏，回退默认底图 */
    }
  }
  function clearRoundOverlays() {
    if (map) { try { map.clearOverlays(); } catch (e) {} }
  }
  function updatePickMarker(p) {
    if (!map) return;
    const point = new BMap.Point(p.lng, p.lat);
    if (pickMarker) {
      try { pickMarker.setPosition(point); } catch (e) { /* 忽略 */ }
    } else {
      try {
        if (!blueIcon) {
          blueIcon = new BMap.Icon(BLUE_PIN_SVG, new BMap.Size(30, 38), { anchor: new BMap.Size(15, 38) });
        }
        pickMarker = new BMap.Marker(point, { icon: blueIcon });
      } catch (e) {
        pickMarker = new BMap.Marker(point); // 降级：默认红色
      }
      map.addOverlay(pickMarker);
    }
  }
  function clearPickMarker() {
    if (pickMarker && map) { try { map.removeOverlay(pickMarker); } catch (e) {} }
    pickMarker = null;
  }
  function clearAnswerReveal() {
    if (answerReveal) { try { answerReveal.destroy(); } catch (e) {} answerReveal = null; }
  }
  function showAnswerReveal(place) {
    if (!map || !place) return;
    clearAnswerReveal();
    const target = new BMap.Point(place.coord.lng, place.coord.lat);

    const root = document.createElement("div");
    root.className = "answer-reveal";
    root.innerHTML =
      '<span class="ripple-core"></span>' +
      '<span class="ripple-wave"></span>' +
      '<span class="ripple-wave w2"></span>' +
      '<span class="ripple-wave w3"></span>';

    const info = document.createElement("div");
    info.className = "answer-info right";
    const badge = place.category === "event" ? "历史事件" : "历史景点";
    const imgHtml = place.image
      ? '<img class="info-img" src="' + place.image + '" alt="' + place.name + '" loading="lazy" onerror="this.style.display=\'none\'">'
      : '';
    info.innerHTML =
      '<div class="info-head"><span class="info-name"></span>' +
      '<div class="info-actions"><span class="info-badge">' + badge + '</span>' +
      '<button class="info-close" type="button" aria-label="关闭简介">×</button></div></div>' +
      imgHtml +
      '<p class="info-text"></p><p class="info-source"></p>';
    info.querySelector(".info-name").textContent = place.name;
    info.querySelector(".info-text").textContent = place.fact || "";
    info.querySelector(".info-source").textContent = "来源：" + (place.source || "百度百科");
    info.querySelector(".info-close").addEventListener("click", function (ev) {
      ev.stopPropagation();
      info.style.display = "none";
    });
    root.appendChild(info);
    mapOverlay.appendChild(root);

    // pointToPixel 已验证返回 {x,y}；moveend/zoomend 为地图标准事件，用于跟随地图移动
    function update() {
      let px;
      try { px = map.pointToPixel(target); } catch (e) { return; }
      if (!px) return;
      root.style.left = px.x + "px";
      root.style.top = px.y + "px";
      const infoW = 290;
      const vw = mapOverlay.clientWidth || window.innerWidth;
      if (px.x + infoW > vw - 8) {
        info.classList.add("left");
        info.classList.remove("right");
        info.style.left = "auto";
        info.style.right = "22px";
      } else {
        info.classList.add("right");
        info.classList.remove("left");
        info.style.right = "auto";
        info.style.left = "22px";
      }
    }
    update();
    map.addEventListener("zooming", update);
    map.addEventListener("center_changed", update);
    map.addEventListener("moveend", update);
    map.addEventListener("zoomend", update);

    answerReveal = {
      destroy: function () {
        map.removeEventListener("zooming", update);
        map.removeEventListener("center_changed", update);
        map.removeEventListener("moveend", update);
        map.removeEventListener("zoomend", update);
        if (root.parentNode) root.parentNode.removeChild(root);
      },
    };
  }
  function drawRoundResult(playerPoint, dist) {
    if (!map) return;
    try {
      const target = new BMap.Point(currentPlace.coord.lng, currentPlace.coord.lat);
      const picked = new BMap.Point(playerPoint.lng, playerPoint.lat);
      map.addOverlay(new BMap.Circle(target, cfg.stepKm * 1000, {
        strokeColor: "#d4ad4e", strokeWeight: 2, strokeOpacity: 0.9,
        fillColor: "#d4ad4e", fillOpacity: 0.12,
      }));
      map.addOverlay(new BMap.Polyline([target, picked], {
        strokeColor: "#f3ecdd", strokeWeight: 1.5,
        strokeOpacity: 0.7, strokeStyle: "dashed",
      }));
      // 视野调整到包含两点
      map.setViewport([target, picked]);
    } catch (e) {
      console.warn("绘制结果覆盖物失败：", e);
    }
    showAnswerReveal(currentPlace);
  }

  // 蓝色选点图钉（SVG data URI，懒初始化为 BMap.Icon）
  const BLUE_PIN_SVG = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" width="30" height="38" viewBox="0 0 30 38">' +
    '<path d="M15 1C7.8 1 2 6.8 2 14c0 9.7 13 23 13 23s13-13.3 13-23C28 6.8 22.2 1 15 1z" fill="#2f80ed" stroke="#ffffff" stroke-width="1.5"/>' +
    '<circle cx="15" cy="14" r="5" fill="#ffffff"/>' +
    '</svg>'
  );

  // 空白底图样式：隐藏地名/行政区标注/POI/道路/建筑（上线前肉眼确认空白效果）
  const BLANK_STYLE = [
    { featureType: "label", elementType: "all", stylers: { visibility: "off" } },
    { featureType: "districtlabel", elementType: "all", stylers: { visibility: "off" } },
    { featureType: "poi", elementType: "all", stylers: { visibility: "off" } },
    { featureType: "road", elementType: "all", stylers: { visibility: "off" } },
    { featureType: "building", elementType: "all", stylers: { visibility: "off" } },
  ];

  // ---------- 事件绑定 ----------
  nextBtn.addEventListener("click", nextRound);
  confirmBtn.addEventListener("click", confirmAnswer);
  document.querySelectorAll(".diff-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      document.querySelectorAll(".diff-btn").forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      currentMode = btn.dataset.mode;
    });
  });
  startBtn.addEventListener("click", () => {
    cfg.stepKm = DIFFICULTY[currentMode].stepKm;
    startOverlay.classList.remove("show");
    startGame();
  });
  replayBtn.addEventListener("click", () => {
    finalOverlay.classList.remove("show");
    startOverlay.classList.add("show"); // 回到开始界面重新选难度
  });
  closeBtn.addEventListener("click", () => {
    finalOverlay.classList.remove("show");
    startOverlay.classList.add("show"); // 关闭结算回到开始界面
  });

  // ---------- 启动 ----------
  renderHud();
  initMap();
  startOverlay.classList.add("show"); // 先显示开始界面
})();
