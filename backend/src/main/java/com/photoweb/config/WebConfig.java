package com.photoweb.config;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Configuration;
import org.springframework.web.servlet.config.annotation.CorsRegistry;
import org.springframework.web.servlet.config.annotation.ResourceHandlerRegistry;
import org.springframework.web.servlet.config.annotation.WebMvcConfigurer;
import org.springframework.web.servlet.config.annotation.InterceptorRegistry;

import java.nio.file.Path;

@Configuration
public class WebConfig implements WebMvcConfigurer {
    private final String[] allowedOriginPatterns;
    private final Path mediaDirectory;
    private final AdminKeyInterceptor adminKeyInterceptor;

    public WebConfig(
            @Value("${photo-web.allowed-origin-patterns}") String[] allowedOriginPatterns,
            @Value("${photo-web.data-dir}") Path dataDirectory,
            AdminKeyInterceptor adminKeyInterceptor
    ) {
        this.allowedOriginPatterns = allowedOriginPatterns;
        this.mediaDirectory = dataDirectory.toAbsolutePath().normalize().resolve("media");
        this.adminKeyInterceptor = adminKeyInterceptor;
    }

    @Override
    public void addCorsMappings(CorsRegistry registry) {
        registry.addMapping("/api/**")
                .allowedOriginPatterns(allowedOriginPatterns)
                .allowedMethods("GET", "POST", "DELETE", "OPTIONS")
                .allowedHeaders("*")
                .maxAge(3600);
        registry.addMapping("/media/**")
                .allowedOriginPatterns(allowedOriginPatterns)
                .allowedMethods("GET", "HEAD", "OPTIONS")
                .maxAge(3600);
    }

    @Override
    public void addResourceHandlers(ResourceHandlerRegistry registry) {
        registry.addResourceHandler("/media/**")
                .addResourceLocations(mediaDirectory.toUri().toString())
                .setCachePeriod(86400);
    }

    @Override
    public void addInterceptors(InterceptorRegistry registry) {
        registry.addInterceptor(adminKeyInterceptor)
                .addPathPatterns("/api/photos", "/api/photos/**")
                .excludePathPatterns("/api/photos/**/media");
    }
}
