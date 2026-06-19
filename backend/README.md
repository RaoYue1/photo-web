# Photo Web API

基于 Java 21、Spring Boot 3.5 的独立后端，负责相册数据、图片上传、缩略图生成和删除。

## 本地启动

```bash
cd backend
PHOTO_WEB_ADMIN_KEY='换成你自己的管理密钥' mvn spring-boot:run
```

默认监听 `http://localhost:8080`，可用以下地址检查：

```bash
curl http://localhost:8080/api/health
curl http://localhost:8080/api/albums
```

上传后的数据保存在 `backend/data/`：

```text
data/
├── albums.json
└── media/
    ├── full/
    └── thumbs/
```

## 环境变量

| 名称 | 默认值 | 说明 |
|---|---|---|
| `PHOTO_WEB_ADMIN_KEY` | `change-this-before-deploy` | 上传、删除时使用的管理密钥 |
| `PHOTO_WEB_DATA_DIR` | `./data` | 元数据与图片存储目录 |
| `PHOTO_WEB_ALLOWED_ORIGINS` | `http://localhost:*,http://127.0.0.1:*` | 允许访问 API 的前端来源模式，逗号分隔 |
| `PORT` | `8080` | HTTP 端口 |
| `SERVER_ADDRESS` | `127.0.0.1` | 后端监听地址；默认仅供本机 Nginx 访问 |

生产环境必须设置一个足够长的 `PHOTO_WEB_ADMIN_KEY`，并通过 HTTPS 访问管理页面。

## 在 IntelliJ IDEA 中启动

1. 在项目树右键 `backend/pom.xml`，选择 **Add as Maven Project**。
2. 等待 Maven 依赖刷新完成，`backend/src/main/java` 会自动变成蓝色源码目录。
3. 打开 `PhotoWebApplication.java`，点击 `main` 方法左侧绿色三角运行。
4. 右键 `film-gallery/admin.html`，选择 **Open In → Browser**。必须使用 IDEA 给出的 `http://localhost:63342/...` 地址，不要使用 `file://`。

默认开发管理密钥为 `change-this-before-deploy`。需要自定义时，在 IDEA 的运行配置中添加环境变量 `PHOTO_WEB_ADMIN_KEY`。

## REST API

- `GET /api/albums`：读取分类与照片列表。
- `POST /api/photos`：上传图片；`multipart/form-data`，字段为 `image`、`caption`、`roll`、`type`，请求头需携带 `X-Admin-Key`。
- `DELETE /api/photos/{id}`：删除图片与元数据，请求头需携带 `X-Admin-Key`。
- `GET /media/**`：读取原图或缩略图。

## 构建与测试

```bash
mvn test
mvn clean package
java -jar target/photo-web-api-1.0.0.jar
```
