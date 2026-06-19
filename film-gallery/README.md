# 我的胶片摄影集（film-gallery）

独立前端页面，按**胶卷**和**摄影类型**两种维度展示胶片照片，支持 Web 上传管理、大图灯箱与缩略图懒加载。数据优先从 Java API 获取；后端未启动时会降级读取 `data/albums.json`。

## 目录结构

```text
film-gallery/
├── index.html          # 入口页
├── admin.html          # 上传与删除管理页
├── css/style.css       # 样式（视觉设计在这里改）
├── css/admin.css       # 管理页样式
├── js/gallery.js       # 渲染逻辑
├── js/admin.js         # 上传管理逻辑
├── js/config.js        # API 地址
├── data/albums.json    # 照片清单 + 分类（内容只改这里）
└── images/
    ├── thumbs/         # 缩略图
    └── full/           # 原图
```

## 一、本地预览

先在另一个终端启动 `backend/` 下的 Java 服务，再启动前端静态服务器：

```bash
# 任选其一
python3 -m http.server 8000
# 然后浏览器打开 http://localhost:8000
```

- 相册：`http://localhost:8000/`
- 上传管理：`http://localhost:8000/admin.html`
- 默认管理密钥仅用于开发；请使用后端的 `PHOTO_WEB_ADMIN_KEY` 环境变量设置自己的密钥。

## 二、通过网页新增照片

打开 `admin.html`，选择 JPEG/PNG 图片、填写图说和分类，再输入启动后端时设置的管理密钥。后端会自动：

1. 校验图片格式和 20MB 大小限制。
2. 以 UUID 保存原图，避免文件名冲突和路径注入。
3. 生成最长边 1000px 的 JPEG 缩略图。
4. 原子更新 `backend/data/albums.json`。

也可继续使用下方手动方式作为静态降级数据。

## 三、手动新增静态照片

1. 把缩略图放到 `images/thumbs/`，原图放到 `images/full/`（建议缩略图压到较小尺寸，加载更快）。
2. 打开 `data/albums.json`，在 `photos` 数组里加一条：

```json
{
  "thumb": "images/thumbs/新图_缩略.jpg",
  "full": "images/full/新图_原图.jpg",
  "caption": "图说 · 年份",
  "roll": "kodak-portra-400",
  "type": "street"
}
```

- `roll` 必须是 `rolls` 列表里某一项的 `id`；`type` 必须是 `types` 列表里某一项的 `id`。
- 想加新胶卷/新类型：在 `rolls` 或 `types` 里加一条 `{ "id": "唯一英文id", "name": "显示名" }` 即可。

## 四、部署到云服务器（Nginx）

> 前提：你已有云服务器、公网 IP、可 SSH。把下文 `用户名`、`公网IP` 换成你自己的。

### 1. 上传文件

```bash
scp -r film-gallery/ 用户名@公网IP:/var/www/
cd backend && mvn clean package
scp target/photo-web-api-1.0.0.jar 用户名@公网IP:/opt/photo-web/
```

在服务器上启动后端（正式环境建议再配置为 systemd 服务）：

```bash
cd /opt/photo-web
PHOTO_WEB_ADMIN_KEY='替换为长随机密钥' \
PHOTO_WEB_DATA_DIR='/var/lib/photo-web' \
PHOTO_WEB_ALLOWED_ORIGINS='https://你的域名' \
java -jar photo-web-api-1.0.0.jar
```

### 2. 安装并配置 Nginx

在服务器上安装 Nginx（Ubuntu/Debian 为例）：

```bash
sudo apt update && sudo apt install -y nginx
```

新建站点配置 `/etc/nginx/conf.d/film-gallery.conf`：

```nginx
server {
    listen 80;
    server_name _;
    root /var/www/film-gallery;
    index index.html;

    location / {
        try_files $uri $uri/ =404;
    }

    location /api/ {
        proxy_pass http://127.0.0.1:8080;
        proxy_set_header Host $host;
        proxy_set_header X-Forwarded-Proto $scheme;
    }

    location /media/ {
        proxy_pass http://127.0.0.1:8080;
        proxy_set_header Host $host;
    }
}
```

重载 Nginx：

```bash
sudo nginx -t && sudo systemctl reload nginx
```

### 3. 放行 80 端口

在云厂商控制台的**安全组**里放行入方向 TCP **80** 端口。
> 打不开网页时，90% 是这一步没做。

### 4. 访问验证

浏览器打开 `http://公网IP`，能看到相册墙即成功。

## 五、生成二维码 + 发朋友圈

微信朋友圈**不支持可点击的网页链接**，所以用二维码分享：

1. 用任意二维码工具（如草料二维码 cli.im）把 `http://公网IP` 生成二维码图片。
2. 把二维码图片发到朋友圈，配文字说明。
3. 朋友**长按二维码 → 识别图中二维码**即可打开你的摄影集。

## 六、注意事项

- **固定 IP**：请确认服务器是固定公网 IP。若是动态 IP，重启后 IP 变化会导致已发出的二维码失效。
- **管理安全**：管理密钥会由浏览器发送给 API，正式环境必须使用 HTTPS，并设置长随机密钥。
- **数据备份**：定期备份 `PHOTO_WEB_DATA_DIR` 指向的整个目录，里面同时包含元数据与原图。
- **HTTPS**：建议使用域名与 SSL 证书；大陆服务器还需按实际情况完成备案。
