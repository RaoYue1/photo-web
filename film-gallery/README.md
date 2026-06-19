# 我的胶片摄影集（film-gallery）

纯静态网页（零构建），按**胶卷**和**摄影类型**两种维度展示胶片照片，支持大图灯箱与缩略图懒加载，移动端优先。部署到自有云服务器后，生成二维码发朋友圈即可分享。

## 目录结构

```text
film-gallery/
├── index.html          # 入口页
├── css/style.css       # 样式（视觉设计在这里改）
├── js/gallery.js       # 渲染逻辑
├── data/albums.json    # 照片清单 + 分类（内容只改这里）
└── images/
    ├── thumbs/         # 缩略图
    └── full/           # 原图
```

## 一、本地预览

因为页面用 `fetch` 读取 `albums.json`，不能直接双击 `index.html`（会被浏览器同源策略拦截）。在 `film-gallery/` 目录下起一个本地静态服务器即可：

```bash
# 任选其一
python3 -m http.server 8000
# 然后浏览器打开 http://localhost:8000
```

## 二、新增照片（不需要改代码）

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

## 三、部署到云服务器（Nginx）

> 前提：你已有云服务器、公网 IP、可 SSH。把下文 `用户名`、`公网IP` 换成你自己的。

### 1. 上传文件

```bash
scp -r film-gallery/ 用户名@公网IP:/var/www/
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

## 四、生成二维码 + 发朋友圈

微信朋友圈**不支持可点击的网页链接**，所以用二维码分享：

1. 用任意二维码工具（如草料二维码 cli.im）把 `http://公网IP` 生成二维码图片。
2. 把二维码图片发到朋友圈，配文字说明。
3. 朋友**长按二维码 → 识别图中二维码**即可打开你的摄影集。

## 五、注意事项

- **固定 IP**：请确认服务器是固定公网 IP。若是动态 IP，重启后 IP 变化会导致已发出的二维码失效。
- **HTTPS 提示**：`http://公网IP` 在微信内置浏览器可能提示"非官方网页"，属正常现象，可继续访问。
- **升级路径（不在本次范围）**：如果以后想要 HTTPS、想让链接更稳/可点击，需要购买域名并完成大陆备案，再为 Nginx 配置 SSL 证书。