/* 本地开发走 8080；线上默认由 Nginx 将同域 /api 与 /media 转发给后端。 */
window.PHOTO_API_BASE = /^(localhost|127\.0\.0\.1)$/.test(window.location.hostname)
    ? "http://localhost:8080"
    : "";
