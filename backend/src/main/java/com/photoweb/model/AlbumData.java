package com.photoweb.model;

import java.util.List;

public record AlbumData(
        String title,
        List<Category> rolls,
        List<Category> types,
        List<Photo> photos
) {
    public AlbumData {
        rolls = rolls == null ? List.of() : List.copyOf(rolls);
        types = types == null ? List.of() : List.copyOf(types);
        photos = photos == null ? List.of() : List.copyOf(photos);
    }
}
