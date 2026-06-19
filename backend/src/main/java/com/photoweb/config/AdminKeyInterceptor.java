package com.photoweb.config;

import com.fasterxml.jackson.databind.ObjectMapper;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Component;
import org.springframework.web.servlet.HandlerInterceptor;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.Map;

@Component
public class AdminKeyInterceptor implements HandlerInterceptor {
    private final byte[] expectedKey;
    private final ObjectMapper mapper;

    public AdminKeyInterceptor(@Value("${photo-web.admin-key}") String adminKey, ObjectMapper mapper) {
        this.expectedKey = adminKey.getBytes(StandardCharsets.UTF_8);
        this.mapper = mapper;
    }

    @Override
    public boolean preHandle(HttpServletRequest request, HttpServletResponse response, Object handler) throws Exception {
        if ("OPTIONS".equalsIgnoreCase(request.getMethod())) return true;
        String supplied = request.getHeader("X-Admin-Key");
        byte[] suppliedBytes = supplied == null ? new byte[0] : supplied.getBytes(StandardCharsets.UTF_8);
        if (MessageDigest.isEqual(expectedKey, suppliedBytes)) return true;

        response.setStatus(HttpServletResponse.SC_UNAUTHORIZED);
        response.setContentType(MediaType.APPLICATION_JSON_VALUE);
        response.setCharacterEncoding(StandardCharsets.UTF_8.name());
        mapper.writeValue(response.getOutputStream(), Map.of("message", "管理密钥不正确"));
        return false;
    }
}
