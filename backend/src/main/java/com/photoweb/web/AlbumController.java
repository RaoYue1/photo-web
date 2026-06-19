package com.photoweb.web;

import com.photoweb.model.AlbumData;
import com.photoweb.model.Photo;
import com.photoweb.service.AlbumStore;
import com.photoweb.service.ImageStorageService;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.validation.annotation.Validated;

import java.io.IOException;
import java.util.Map;

@RestController
@RequestMapping("/api")
@Validated
public class AlbumController {
    private final AlbumStore albumStore;
    private final ImageStorageService imageStorage;

    public AlbumController(AlbumStore albumStore, ImageStorageService imageStorage) {
        this.albumStore = albumStore;
        this.imageStorage = imageStorage;
    }

    @GetMapping("/albums")
    public AlbumData albums() {
        return albumStore.get();
    }

    @GetMapping("/health")
    public Map<String, String> health() {
        return Map.of("status", "ok");
    }

    @PostMapping(value = "/photos", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @ResponseStatus(HttpStatus.CREATED)
    public Photo upload(
            @RequestParam MultipartFile image,
            @RequestParam @NotBlank @Size(max = 100) String caption,
            @RequestParam @NotBlank String roll,
            @RequestParam @NotBlank String type
    ) throws IOException {
        if (!albumStore.hasRoll(roll)) throw new IllegalArgumentException("胶卷分类不存在");
        if (!albumStore.hasType(type)) throw new IllegalArgumentException("摄影类型不存在");

        Photo photo = imageStorage.store(image, caption, roll, type);
        try {
            return albumStore.add(photo);
        } catch (IOException exception) {
            imageStorage.deleteFiles(photo);
            throw exception;
        }
    }

    @DeleteMapping("/photos/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@PathVariable String id) throws IOException {
        Photo photo = albumStore.remove(id);
        if (photo == null) throw new ResponseStatusException(HttpStatus.NOT_FOUND, "照片不存在");
        imageStorage.deleteFiles(photo);
    }
}
