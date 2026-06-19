package com.photoweb.model;

import java.time.Instant;

public record Photo(
        String id,
        String thumb,
        String full,
        String caption,
        String roll,
        String type,
        Instant createdAt
) {}
