(function () {
    "use strict";

    var apiBase = (window.PHOTO_API_BASE || "").replace(/\/$/, "");
    var form = document.getElementById("uploadForm");
    var imageInput = document.getElementById("imageInput");
    var dropZone = document.getElementById("dropZone");
    var preview = document.getElementById("preview");
    var rollSelect = document.getElementById("rollSelect");
    var typeSelect = document.getElementById("typeSelect");
    var adminKey = document.getElementById("adminKey");
    var submitButton = document.getElementById("uploadButton");
    var status = document.getElementById("formStatus");
    var recentList = document.getElementById("recentList");
    var data = null;
    var previewUrl = null;

    function api(path) { return apiBase + path; }
    function media(path) { return path && path.charAt(0) === "/" ? apiBase + path : path; }

    function setStatus(message, kind) {
        status.textContent = message || "";
        status.className = "form-status" + (kind ? " " + kind : "");
    }

    function optionList(select, categories) {
        select.innerHTML = "";
        categories.forEach(function (category) {
            var option = document.createElement("option");
            option.value = category.id;
            option.textContent = category.name;
            select.appendChild(option);
        });
    }

    function renderRecent() {
        recentList.innerHTML = "";
        if (!data || !data.photos.length) {
            recentList.innerHTML = '<p class="recent-empty">暗房里还没有新作品。</p>';
            return;
        }
        data.photos.slice(0, 8).forEach(function (photo) {
            var item = document.createElement("article");
            item.className = "recent-item";

            var image = document.createElement("img");
            image.src = media(photo.thumb);
            image.alt = "";

            var copy = document.createElement("div");
            var title = document.createElement("strong");
            title.textContent = photo.caption;
            var detail = document.createElement("small");
            detail.textContent = photo.createdAt ? new Date(photo.createdAt).toLocaleDateString("zh-CN") : "已入库";
            copy.appendChild(title);
            copy.appendChild(detail);

            var remove = document.createElement("button");
            remove.type = "button";
            remove.className = "delete-button";
            remove.setAttribute("aria-label", "删除 " + photo.caption);
            remove.textContent = "×";
            remove.addEventListener("click", function () { deletePhoto(photo); });

            item.appendChild(image);
            item.appendChild(copy);
            item.appendChild(remove);
            recentList.appendChild(item);
        });
    }

    function loadAlbums() {
        return fetch(api("/api/albums"))
            .then(function (response) {
                if (!response.ok) throw new Error("无法连接后端 API");
                return response.json();
            })
            .then(function (json) {
                data = json;
                optionList(rollSelect, data.rolls);
                optionList(typeSelect, data.types);
                renderRecent();
            })
            .catch(function (error) { setStatus(error.message + "，请先启动 Java 服务。", "error"); });
    }

    function showPreview(file) {
        if (!file || !file.type.match(/^image\/(jpeg|png)$/)) {
            setStatus("请选择 JPEG 或 PNG 图片。", "error");
            return;
        }
        if (previewUrl) URL.revokeObjectURL(previewUrl);
        previewUrl = URL.createObjectURL(file);
        preview.src = previewUrl;
        preview.hidden = false;
        setStatus("");
    }

    imageInput.addEventListener("change", function () { showPreview(imageInput.files[0]); });
    ["dragenter", "dragover"].forEach(function (eventName) {
        dropZone.addEventListener(eventName, function (event) {
            event.preventDefault();
            dropZone.classList.add("dragging");
        });
    });
    ["dragleave", "drop"].forEach(function (eventName) {
        dropZone.addEventListener(eventName, function (event) {
            event.preventDefault();
            dropZone.classList.remove("dragging");
        });
    });
    dropZone.addEventListener("drop", function (event) {
        if (!event.dataTransfer.files.length) return;
        var transfer = new DataTransfer();
        transfer.items.add(event.dataTransfer.files[0]);
        imageInput.files = transfer.files;
        showPreview(imageInput.files[0]);
    });

    adminKey.value = sessionStorage.getItem("photoAdminKey") || "";

    form.addEventListener("submit", function (event) {
        event.preventDefault();
        if (!imageInput.files.length) return setStatus("请先选择图片。", "error");
        sessionStorage.setItem("photoAdminKey", adminKey.value);
        submitButton.disabled = true;
        setStatus("正在冲洗与生成缩略图…");

        var payload = new FormData(form);
        fetch(api("/api/photos"), {
            method: "POST",
            headers: { "X-Admin-Key": adminKey.value },
            body: payload
        }).then(function (response) {
            return response.json().catch(function () { return {}; }).then(function (body) {
                if (!response.ok) throw new Error(body.message || "上传失败");
                return body;
            });
        }).then(function (photo) {
            data.photos.unshift(photo);
            renderRecent();
            form.reset();
            adminKey.value = sessionStorage.getItem("photoAdminKey") || "";
            preview.hidden = true;
            if (previewUrl) URL.revokeObjectURL(previewUrl);
            previewUrl = null;
            setStatus("上传完成，作品已出现在相册中。", "success");
        }).catch(function (error) {
            setStatus(error.message, "error");
        }).finally(function () {
            submitButton.disabled = false;
        });
    });

    function deletePhoto(photo) {
        if (!window.confirm("确定删除《" + photo.caption + "》吗？原图也会被删除。")) return;
        var key = adminKey.value || sessionStorage.getItem("photoAdminKey") || "";
        fetch(api("/api/photos/" + encodeURIComponent(photo.id)), {
            method: "DELETE",
            headers: { "X-Admin-Key": key }
        }).then(function (response) {
            if (!response.ok) return response.json().catch(function () { return {}; }).then(function (body) {
                throw new Error(body.message || "删除失败");
            });
            data.photos = data.photos.filter(function (item) { return item.id !== photo.id; });
            renderRecent();
            setStatus("照片已删除。", "success");
        }).catch(function (error) { setStatus(error.message, "error"); });
    }

    loadAlbums();
})();
