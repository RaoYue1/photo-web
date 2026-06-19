/* ============================================================
   film-gallery 渲染逻辑
   职责：读取 data/albums.json，按"胶卷 / 摄影类型"双维度分组渲染，
   缩略图懒加载，点击弹出灯箱（支持左右切换 / 触摸滑动 / 键盘）。
   纯结构与行为，视觉由 css/style.css 接管。
   ============================================================ */

(function () {
    "use strict";

    var data = null;
    var apiBase = (window.PHOTO_API_BASE || "").replace(/\/$/, "");

    // 当前视图状态
    var state = {
        dimension: "roll", // 'roll' | 'type'
        activeId: null,     // 当前选中的分类 id
        current: [],        // 当前过滤出的照片列表
        lightboxIndex: -1   // 灯箱当前索引
    };

    // DOM 引用
    var el = {};

    function $(id) { return document.getElementById(id); }

    function cacheDom() {
        el.title = $("siteTitle");
        el.dimensionSwitch = $("dimensionSwitch");
        el.tabs = $("categoryTabs");
        el.grid = $("photoGrid");
        el.status = $("statusMsg");
        el.lightbox = $("lightbox");
        el.lightboxImg = $("lightboxImg");
        el.lightboxCaption = $("lightboxCaption");
        el.lightboxClose = $("lightboxClose");
        el.lightboxPrev = $("lightboxPrev");
        el.lightboxNext = $("lightboxNext");
        el.lightboxCounter = $("lightboxCounter");
        el.footerYear = $("footerYear");
    }

    // 取某照片"另一维度"的分类显示名（网格里按胶卷看时标类型，反之标胶卷）
    function secondaryTagName(photo) {
        var key = state.dimension === "roll" ? "type" : "roll";
        var list = key === "roll" ? data.rolls : data.types;
        for (var i = 0; i < list.length; i++) {
            if (list[i].id === photo[key]) return list[i].name;
        }
        return "";
    }

    function pad2(n) { return (n < 10 ? "0" : "") + n; }

    function showStatus(msg) {
        el.status.textContent = msg;
        el.status.hidden = !msg;
    }

    // ---- 数据加载（T005）----
    function loadData() {
        showStatus("加载中…");
        var apiUrl = apiBase ? apiBase + "/api/albums" : "/api/albums";
        return fetch(apiUrl)
            .then(function (res) {
                if (!res.ok) throw new Error("HTTP " + res.status);
                return res.json();
            })
            .then(function (json) {
                data = json;
                data.photos.forEach(function (photo) {
                    if (apiBase && photo.thumb && photo.thumb.charAt(0) === "/") photo.thumb = apiBase + photo.thumb;
                    if (apiBase && photo.full && photo.full.charAt(0) === "/") photo.full = apiBase + photo.full;
                });
                showStatus("");
            })
            .catch(function () {
                return fetch("data/albums.json").then(function (res) {
                    if (!res.ok) throw new Error("HTTP " + res.status);
                    return res.json();
                }).then(function (json) {
                    data = json;
                    showStatus("");
                });
            })
            .catch(function (err) {
                showStatus("相册数据加载失败，请确认后端服务已启动。(" + err.message + ")");
                throw err;
            });
    }

    // 当前维度对应的分类列表
    function categories() {
        return state.dimension === "roll" ? data.rolls : data.types;
    }

    // ---- 维度切换器（T006）----
    function renderDimensionSwitch() {
        var dims = [
            { id: "roll", name: "按胶卷" },
            { id: "type", name: "按类型" }
        ];
        el.dimensionSwitch.innerHTML = "";
        dims.forEach(function (d) {
            var btn = document.createElement("button");
            btn.type = "button";
            btn.textContent = d.name;
            btn.className = d.id === state.dimension ? "active" : "";
            btn.addEventListener("click", function () {
                if (state.dimension === d.id) return;
                state.dimension = d.id;
                state.activeId = categories()[0] ? categories()[0].id : null;
                renderDimensionSwitch();
                renderTabs();
                renderGrid();
            });
            el.dimensionSwitch.appendChild(btn);
        });
    }

    // ---- 子分类 tab（T007）----
    function renderTabs() {
        el.tabs.innerHTML = "";
        categories().forEach(function (cat) {
            var btn = document.createElement("button");
            btn.type = "button";
            btn.textContent = cat.name;
            btn.className = cat.id === state.activeId ? "active" : "";
            btn.addEventListener("click", function () {
                if (state.activeId === cat.id) return;
                state.activeId = cat.id;
                renderTabs();
                renderGrid();
            });
            el.tabs.appendChild(btn);
        });
    }

    // ---- 过滤（T008）----
    function filterPhotos() {
        var key = state.dimension; // 'roll' | 'type'
        return data.photos.filter(function (p) {
            return p[key] === state.activeId;
        });
    }

    // ---- 缩略图网格 + 懒加载（T009）----
    var io = null;
    function setupObserver() {
        if (!("IntersectionObserver" in window)) return null;
        return new IntersectionObserver(function (entries, obs) {
            entries.forEach(function (entry) {
                if (entry.isIntersecting) {
                    var img = entry.target;
                    if (img.dataset.src) {
                        img.src = img.dataset.src;
                        img.removeAttribute("data-src");
                    }
                    obs.unobserve(img);
                }
            });
        }, { rootMargin: "200px" });
    }

    function renderGrid() {
        state.current = filterPhotos();
        el.grid.innerHTML = "";
        if (!state.current.length) {
            showStatus("该分类暂无照片。");
            return;
        }
        showStatus("");
        if (!io) io = setupObserver();

        state.current.forEach(function (photo, index) {
            var card = document.createElement("div");
            card.className = "photo-card";
            card.style.animationDelay = (index * 60) + "ms";

            var frame = document.createElement("div");
            frame.className = "photo-frame";

            var num = document.createElement("span");
            num.className = "photo-index";
            num.textContent = pad2(index + 1);

            var img = document.createElement("img");
            img.alt = photo.caption || "";
            img.loading = "lazy"; // 原生懒加载
            if (io) {
                img.dataset.src = photo.thumb; // IntersectionObserver 兜底
            } else {
                img.src = photo.thumb;
            }

            frame.appendChild(num);
            frame.appendChild(img);

            var meta = document.createElement("div");
            meta.className = "photo-meta";
            var cap = document.createElement("span");
            cap.className = "photo-caption";
            cap.textContent = photo.caption || "";
            var tag = document.createElement("span");
            tag.className = "photo-tag";
            tag.textContent = secondaryTagName(photo);
            meta.appendChild(cap);
            meta.appendChild(tag);

            card.appendChild(frame);
            card.appendChild(meta);
            card.addEventListener("click", function () { openLightbox(index); });
            el.grid.appendChild(card);
            if (io) io.observe(img);
        });
    }

    // ---- 灯箱（T011 / T012）----
    function openLightbox(index) {
        state.lightboxIndex = index;
        updateLightbox();
        el.lightbox.hidden = false;
        el.lightbox.setAttribute("aria-hidden", "false");
    }

    function updateLightbox() {
        var photo = state.current[state.lightboxIndex];
        if (!photo) return;
        el.lightboxImg.src = photo.full;
        el.lightboxImg.alt = photo.caption || "";
        el.lightboxCaption.textContent = photo.caption || "";
        el.lightboxCounter.textContent =
            pad2(state.lightboxIndex + 1) + " / " + pad2(state.current.length);
    }

    function closeLightbox() {
        el.lightbox.hidden = true;
        el.lightbox.setAttribute("aria-hidden", "true");
        el.lightboxImg.src = "";
        state.lightboxIndex = -1;
    }

    function prev() {
        if (!state.current.length) return;
        state.lightboxIndex = (state.lightboxIndex - 1 + state.current.length) % state.current.length;
        updateLightbox();
    }

    function next() {
        if (!state.current.length) return;
        state.lightboxIndex = (state.lightboxIndex + 1) % state.current.length;
        updateLightbox();
    }

    function bindLightboxControls() {
        el.lightboxClose.addEventListener("click", closeLightbox);
        el.lightboxPrev.addEventListener("click", prev);
        el.lightboxNext.addEventListener("click", next);
        // 点空白关闭
        el.lightbox.addEventListener("click", function (e) {
            if (e.target === el.lightbox) closeLightbox();
        });
        // 键盘（桌面增强）
        document.addEventListener("keydown", function (e) {
            if (el.lightbox.hidden) return;
            if (e.key === "Escape") closeLightbox();
            else if (e.key === "ArrowLeft") prev();
            else if (e.key === "ArrowRight") next();
        });
    }

    // ---- 触摸滑动（T013）----
    function bindSwipe() {
        var startX = 0, startY = 0;
        el.lightbox.addEventListener("touchstart", function (e) {
            var t = e.changedTouches[0];
            startX = t.clientX; startY = t.clientY;
        }, { passive: true });
        el.lightbox.addEventListener("touchend", function (e) {
            var t = e.changedTouches[0];
            var dx = t.clientX - startX;
            var dy = t.clientY - startY;
            if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy)) {
                if (dx > 0) prev(); else next();
            }
        }, { passive: true });
    }

    // ---- 初始化（T010）----
    function init() {
        cacheDom();
        if (el.footerYear) el.footerYear.textContent = new Date().getFullYear();
        bindLightboxControls();
        bindSwipe();
        loadData().then(function () {
            if (data.title) {
                el.title.textContent = data.title;
                document.title = data.title;
            }
            state.dimension = "roll";
            state.activeId = categories()[0] ? categories()[0].id : null;
            renderDimensionSwitch();
            renderTabs();
            renderGrid();
        }).catch(function () { /* 错误已在 loadData 中提示 */ });
    }

    if (document.readyState === "loading") {
        document.addEventListener("DOMContentLoaded", init);
    } else {
        init();
    }
})();
