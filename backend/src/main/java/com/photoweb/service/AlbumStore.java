package com.photoweb.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.SerializationFeature;
import com.fasterxml.jackson.datatype.jsr310.JavaTimeModule;
import com.photoweb.model.AlbumData;
import com.photoweb.model.Category;
import com.photoweb.model.Photo;
import jakarta.annotation.PostConstruct;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.StandardCopyOption;
import java.util.ArrayList;
import java.util.List;

@Service
public class AlbumStore {
    private final Path dataFile;
    private final ObjectMapper mapper;
    private AlbumData data;

    public AlbumStore(@Value("${photo-web.data-dir}") Path dataDir, ObjectMapper sourceMapper) {
        this.dataFile = dataDir.toAbsolutePath().normalize().resolve("albums.json");
        this.mapper = sourceMapper.copy()
                .registerModule(new JavaTimeModule())
                .enable(SerializationFeature.INDENT_OUTPUT)
                .disable(SerializationFeature.WRITE_DATES_AS_TIMESTAMPS);
    }

    @PostConstruct
    synchronized void initialize() throws IOException {
        Files.createDirectories(dataFile.getParent());
        if (Files.notExists(dataFile)) {
            data = defaultData();
            persist();
        } else {
            data = mapper.readValue(dataFile.toFile(), AlbumData.class);
        }
    }

    public synchronized AlbumData get() {
        return data;
    }

    public synchronized Photo add(Photo photo) throws IOException {
        List<Photo> photos = new ArrayList<>(data.photos());
        photos.add(0, photo);
        data = new AlbumData(data.title(), data.rolls(), data.types(), photos);
        persist();
        return photo;
    }

    public synchronized Photo remove(String id) throws IOException {
        Photo found = data.photos().stream().filter(photo -> photo.id().equals(id)).findFirst().orElse(null);
        if (found == null) return null;
        List<Photo> photos = data.photos().stream().filter(photo -> !photo.id().equals(id)).toList();
        data = new AlbumData(data.title(), data.rolls(), data.types(), photos);
        persist();
        return found;
    }

    public synchronized boolean hasRoll(String id) {
        return data.rolls().stream().anyMatch(category -> category.id().equals(id));
    }

    public synchronized boolean hasType(String id) {
        return data.types().stream().anyMatch(category -> category.id().equals(id));
    }

    private void persist() throws IOException {
        Path temporary = dataFile.resolveSibling(dataFile.getFileName() + ".tmp");
        mapper.writeValue(temporary.toFile(), data);
        try {
            Files.move(temporary, dataFile, StandardCopyOption.ATOMIC_MOVE, StandardCopyOption.REPLACE_EXISTING);
        } catch (java.nio.file.AtomicMoveNotSupportedException ignored) {
            Files.move(temporary, dataFile, StandardCopyOption.REPLACE_EXISTING);
        }
    }

    private static AlbumData defaultData() {
        return new AlbumData(
                "我的胶片摄影集",
                List.of(
                        new Category("kodak-portra-400", "Portra 400 · 夏日"),
                        new Category("fuji-c200", "Fuji C200 · 日常")
                ),
                List.of(
                        new Category("street", "扫街"),
                        new Category("landscape", "风景"),
                        new Category("portrait", "人像")
                ),
                List.of()
        );
    }
}
