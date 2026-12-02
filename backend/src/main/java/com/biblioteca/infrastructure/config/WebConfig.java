package com.biblioteca.infrastructure.config;

import org.springframework.context.annotation.Configuration;
import org.springframework.web.servlet.config.annotation.CorsRegistry;
import org.springframework.web.servlet.config.annotation.WebMvcConfigurer;

@Configuration
public class WebConfig implements WebMvcConfigurer {
    private final com.biblioteca.infrastructure.security.GestionCatalogoInterceptor catalogo;
    private final com.biblioteca.infrastructure.security.AuditoriaInterceptor auditoria;
    public WebConfig(com.biblioteca.infrastructure.security.GestionCatalogoInterceptor catalogo,
            com.biblioteca.infrastructure.security.AuditoriaInterceptor auditoria) { this.catalogo=catalogo; this.auditoria=auditoria; }
    @Override
    public void addInterceptors(org.springframework.web.servlet.config.annotation.InterceptorRegistry registry) {
        registry.addInterceptor(auditoria).addPathPatterns("/api/v1/**");
        registry.addInterceptor(catalogo).addPathPatterns("/api/v1/catalogo/**", "/api/v1/inventario/**");
    }

    @Override
    public void addCorsMappings(CorsRegistry registry) {
        registry.addMapping("/api/**")
                .allowedOrigins("http://localhost:5173", "http://127.0.0.1:5173")
                .allowedMethods("GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS")
                .exposedHeaders("X-Operacion-Id")
                .allowedHeaders("*");
    }
}
