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
    var photoCount = document.getElementById("photoCount");
    var libraryStatus = document.getElementById("libraryStatus");
    var taxonomyStatus = document.getElementById("taxonomyStatus");
    var rollForm = document.getElementById("rollForm");
    var typeForm = document.getElementById("typeForm");
    var rollName = document.getElementById("rollName");
    var typeName = document.getElementById("typeName");
    var rollList = document.getElementById("rollList");
    var typeList = document.getElementById("typeList");
    var rollCount = document.getElementById("rollCount");
    var typeCount = document.getElementById("typeCount");
    var data = null;
    var previewUrl = null;

    function api(path) { return apiBase + path; }
    function media(path) { return path && path.charAt(0) === "/" ? apiBase + path : path; }

    function setStatus(message, kind) {
        status.textContent = message || "";
        status.className = "form-status" + (kind ? " " + kind : "");
    }

    function setPanelStatus(element, message, kind) {
        element.textContent = message || "";
        element.className = "panel-status" + (kind ? " " + kind : "");
    }

    function rememberAdminKey() {
        sessionStorage.setItem("photoAdminKey", adminKey.value);
        return adminKey.value;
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

    function categoryName(kind, id) {
        var match = data[kind].find(function (category) { return category.id === id; });
        return match ? match.name : "未分类";
    }

    function renderPhotos() {
        recentList.innerHTML = "";
        photoCount.textContent = data ? data.photos.length : 0;
        if (!data || !data.photos.length) {
            recentList.innerHTML = '<p class="recent-empty">暗房里还没有作品。</p>';
            return;
        }
        data.photos.forEach(function (photo) {
            var item = document.createElement("article");
            item.className = "recent-item";

            var image = document.createElement("img");
            image.src = media(photo.thumb);
            image.alt = "";

            var copy = document.createElement("div");
            var title = document.createElement("strong");
            title.textContent = photo.caption;
            var categoryLine = document.createElement("small");
            categoryLine.textContent = categoryName("rolls", photo.roll) + " · " + categoryName("types", photo.type);
            var dateLine = document.createElement("small");
            dateLine.textContent = photo.createdAt ? new Date(photo.createdAt).toLocaleDateString("zh-CN") : "已入库";
            copy.appendChild(title);
            copy.appendChild(categoryLine);
            copy.appendChild(dateLine);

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

    function renderTaxonomy(kind) {
        var list = kind === "rolls" ? rollList : typeList;
        var counter = kind === "rolls" ? rollCount : typeCount;
        list.innerHTML = "";
        counter.textContent = data[kind].length + (kind === "rolls" ? " 卷" : " 类");
        data[kind].forEach(function (category) {
            var chip = document.createElement("span");
            chip.className = "taxonomy-chip";
            chip.appendChild(document.createTextNode(category.name));

            var remove = document.createElement("button");
            remove.type = "button";
            remove.textContent = "×";
            remove.setAttribute("aria-label", "删除 " + category.name);
            remove.addEventListener("click", function () { deleteCategory(kind, category); });
            chip.appendChild(remove);
            list.appendChild(chip);
        });
    }

    function renderTaxonomies() {
        renderTaxonomy("rolls");
        renderTaxonomy("types");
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
                renderTaxonomies();
                renderPhotos();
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

    function createCategory(kind, input) {
        var name = input.value.trim();
        if (!name) return;
        setPanelStatus(taxonomyStatus, "正在写入档案…");
        fetch(api("/api/" + kind), {
            method: "POST",
            headers: {
                "X-Admin-Key": rememberAdminKey(),
                "Content-Type": "application/x-www-form-urlencoded;charset=UTF-8"
            },
            body: new URLSearchParams({ name: name }).toString()
        }).then(function (response) {
            return response.json().catch(function () { return {}; }).then(function (body) {
                if (!response.ok) throw new Error(body.message || "新增分类失败");
                return body;
            });
        }).then(function (category) {
            data[kind].push(category);
            input.value = "";
            optionList(kind === "rolls" ? rollSelect : typeSelect, data[kind]);
            renderTaxonomy(kind);
            setPanelStatus(taxonomyStatus, "分类已加入档案。", "success");
        }).catch(function (error) {
            setPanelStatus(taxonomyStatus, error.message, "error");
        });
    }

    function deleteCategory(kind, category) {
        if (!window.confirm("确定删除“" + category.name + "”吗？")) return;
        fetch(api("/api/" + kind + "/" + encodeURIComponent(category.id)), {
            method: "DELETE",
            headers: { "X-Admin-Key": rememberAdminKey() }
        }).then(function (response) {
            if (!response.ok) return response.json().catch(function () { return {}; }).then(function (body) {
                throw new Error(body.message || "删除分类失败");
            });
            data[kind] = data[kind].filter(function (item) { return item.id !== category.id; });
            optionList(kind === "rolls" ? rollSelect : typeSelect, data[kind]);
            renderTaxonomy(kind);
            setPanelStatus(taxonomyStatus, "分类已删除。", "success");
        }).catch(function (error) {
            setPanelStatus(taxonomyStatus, error.message, "error");
        });
    }

    function deletePhoto(photo) {
        if (!window.confirm("确定删除《" + photo.caption + "》吗？原图也会被删除。")) return;
        fetch(api("/api/photos/" + encodeURIComponent(photo.id)), {
            method: "DELETE",
            headers: { "X-Admin-Key": rememberAdminKey() }
        }).then(function (response) {
            if (!response.ok) return response.json().catch(function () { return {}; }).then(function (body) {
                throw new Error(body.message || "删除失败");
            });
            data.photos = data.photos.filter(function (item) { return item.id !== photo.id; });
            renderPhotos();
            setPanelStatus(libraryStatus, "照片与原始文件已删除。", "success");
        }).catch(function (error) {
            setPanelStatus(libraryStatus, error.message, "error");
        });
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
    adminKey.addEventListener("change", rememberAdminKey);
    rollForm.addEventListener("submit", function (event) {
        event.preventDefault();
        createCategory("rolls", rollName);
    });
    typeForm.addEventListener("submit", function (event) {
        event.preventDefault();
        createCategory("types", typeName);
    });

    form.addEventListener("submit", function (event) {
        event.preventDefault();
        if (!imageInput.files.length) return setStatus("请先选择图片。", "error");
        rememberAdminKey();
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
            renderPhotos();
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

    loadAlbums();
})();
