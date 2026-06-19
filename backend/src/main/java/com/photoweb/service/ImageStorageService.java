package com.photoweb.service;

import com.photoweb.model.Photo;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;

import javax.imageio.ImageIO;
import javax.imageio.ImageReader;
import javax.imageio.stream.ImageInputStream;
import java.awt.Color;
import java.awt.Graphics2D;
import java.awt.RenderingHints;
import java.awt.image.BufferedImage;
import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.StandardCopyOption;
import java.time.Instant;
import java.util.Iterator;
import java.util.Locale;
import java.util.Set;
import java.util.UUID;

@Service
public class ImageStorageService {
    private static final Set<String> SUPPORTED_FORMATS = Set.of("jpeg", "jpg", "png");
    private static final int THUMBNAIL_MAX_EDGE = 1000;

    private final Path fullDirectory;
    private final Path thumbnailDirectory;

    public ImageStorageService(@Value("${photo-web.data-dir}") Path dataDir) throws IOException {
        Path media = dataDir.toAbsolutePath().normalize().resolve("media");
        this.fullDirectory = media.resolve("full");
        this.thumbnailDirectory = media.resolve("thumbs");
        Files.createDirectories(fullDirectory);
        Files.createDirectories(thumbnailDirectory);
    }

    public Photo store(MultipartFile file, String caption, String roll, String type) throws IOException {
        if (file == null || file.isEmpty()) throw new IllegalArgumentException("请选择图片");
        String format = detectFormat(file);
        BufferedImage source = ImageIO.read(file.getInputStream());
        if (source == null) throw new IllegalArgumentException("无法读取该图片");

        String id = UUID.randomUUID().toString();
        String extension = format.equals("png") ? "png" : "jpg";
        Path fullPath = fullDirectory.resolve(id + "." + extension);
        Path thumbPath = thumbnailDirectory.resolve(id + ".jpg");

        try {
            Files.copy(file.getInputStream(), fullPath, StandardCopyOption.REPLACE_EXISTING);
            writeThumbnail(source, thumbPath);
        } catch (Exception exception) {
            Files.deleteIfExists(fullPath);
            Files.deleteIfExists(thumbPath);
            throw exception;
        }

        return new Photo(
                id,
                "/media/thumbs/" + thumbPath.getFileName(),
                "/media/full/" + fullPath.getFileName(),
                caption.strip(),
                roll,
                type,
                Instant.now()
        );
    }

    public void deleteFiles(Photo photo) {
        deleteMediaPath(photo.full());
        deleteMediaPath(photo.thumb());
    }

    private void deleteMediaPath(String urlPath) {
        try {
            String relative = urlPath.replaceFirst("^/media/", "");
            Path mediaRoot = fullDirectory.getParent();
            Path target = mediaRoot.resolve(relative).normalize();
            if (target.startsWith(mediaRoot)) Files.deleteIfExists(target);
        } catch (IOException ignored) {
            // 元数据已经删除时，不因残留文件阻断请求。
        }
    }

    private static String detectFormat(MultipartFile file) throws IOException {
        try (ImageInputStream input = ImageIO.createImageInputStream(file.getInputStream())) {
            if (input == null) throw new IllegalArgumentException("无法读取该图片");
            Iterator<ImageReader> readers = ImageIO.getImageReaders(input);
            if (!readers.hasNext()) throw new IllegalArgumentException("仅支持 JPEG 和 PNG 图片");
            String format = readers.next().getFormatName().toLowerCase(Locale.ROOT);
            if (!SUPPORTED_FORMATS.contains(format)) throw new IllegalArgumentException("仅支持 JPEG 和 PNG 图片");
            return format;
        }
    }

    private static void writeThumbnail(BufferedImage source, Path target) throws IOException {
        double ratio = Math.min(1.0, THUMBNAIL_MAX_EDGE / (double) Math.max(source.getWidth(), source.getHeight()));
        int width = Math.max(1, (int) Math.round(source.getWidth() * ratio));
        int height = Math.max(1, (int) Math.round(source.getHeight() * ratio));
        BufferedImage thumbnail = new BufferedImage(width, height, BufferedImage.TYPE_INT_RGB);
        Graphics2D graphics = thumbnail.createGraphics();
        try {
            graphics.setColor(new Color(11, 14, 18));
            graphics.fillRect(0, 0, width, height);
            graphics.setRenderingHint(RenderingHints.KEY_INTERPOLATION, RenderingHints.VALUE_INTERPOLATION_BICUBIC);
            graphics.setRenderingHint(RenderingHints.KEY_RENDERING, RenderingHints.VALUE_RENDER_QUALITY);
            graphics.drawImage(source, 0, 0, width, height, null);
        } finally {
            graphics.dispose();
        }
        if (!ImageIO.write(thumbnail, "jpg", target.toFile())) throw new IOException("缩略图生成失败");
    }
}
