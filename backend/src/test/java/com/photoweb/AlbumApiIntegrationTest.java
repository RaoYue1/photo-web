package com.photoweb;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.context.SpringBootTest.WebEnvironment;
import org.springframework.http.MediaType;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.web.servlet.MockMvc;

import javax.imageio.ImageIO;
import java.awt.Color;
import java.awt.Graphics2D;
import java.awt.image.BufferedImage;
import java.io.ByteArrayOutputStream;
import java.nio.file.Files;
import java.nio.file.Path;

import static org.hamcrest.Matchers.isA;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.multipart;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest(webEnvironment = WebEnvironment.MOCK)
@AutoConfigureMockMvc
class AlbumApiIntegrationTest {
    @TempDir
    static Path temporaryDirectory;

    @DynamicPropertySource
    static void properties(DynamicPropertyRegistry registry) {
        registry.add("photo-web.data-dir", () -> temporaryDirectory.toString());
        registry.add("photo-web.admin-key", () -> "test-secret");
    }

    @Autowired
    MockMvc mockMvc;

    @Test
    void albumDataIsPublic() throws Exception {
        mockMvc.perform(get("/api/albums"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.title").value("我的胶片摄影集"))
                .andExpect(jsonPath("$.photos", isA(java.util.List.class)));
    }

    @Test
    void uploadRequiresAdminKey() throws Exception {
        mockMvc.perform(multipart("/api/photos")
                        .file(testImage())
                        .param("caption", "测试照片")
                        .param("roll", "kodak-portra-400")
                        .param("type", "street"))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.message").value("管理密钥不正确"));
    }

    @Test
    void uploadCreatesOriginalThumbnailAndMetadata() throws Exception {
        mockMvc.perform(multipart("/api/photos")
                        .file(testImage())
                        .param("caption", "测试照片 · 2026")
                        .param("roll", "kodak-portra-400")
                        .param("type", "street")
                        .header("X-Admin-Key", "test-secret"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.caption").value("测试照片 · 2026"))
                .andExpect(jsonPath("$.thumb").value(org.hamcrest.Matchers.startsWith("/media/thumbs/")));

        try (var files = Files.walk(temporaryDirectory.resolve("media"))) {
            org.assertj.core.api.Assertions.assertThat(files.filter(Files::isRegularFile).count()).isEqualTo(2);
        }
    }

    private static MockMultipartFile testImage() throws Exception {
        BufferedImage image = new BufferedImage(120, 90, BufferedImage.TYPE_INT_RGB);
        Graphics2D graphics = image.createGraphics();
        graphics.setColor(new Color(197, 138, 69));
        graphics.fillRect(0, 0, image.getWidth(), image.getHeight());
        graphics.dispose();
        ByteArrayOutputStream bytes = new ByteArrayOutputStream();
        ImageIO.write(image, "png", bytes);
        return new MockMultipartFile("image", "test.png", MediaType.IMAGE_PNG_VALUE, bytes.toByteArray());
    }
}
