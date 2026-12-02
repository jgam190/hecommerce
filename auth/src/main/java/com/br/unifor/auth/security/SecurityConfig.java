package com.br.unifor.auth.security; // Mantenha o package original do seu projeto

import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpMethod;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configuration.EnableWebSecurity;
import org.springframework.security.config.annotation.web.configurers.AbstractHttpConfigurer;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.web.SecurityFilterChain;

@Configuration
@EnableWebSecurity
public class SecurityConfig {

    @Bean
    public PasswordEncoder passwordEncoder() {
        return new BCryptPasswordEncoder();
    }

    @Bean
    public SecurityFilterChain securityFilterChain(HttpSecurity http) throws Exception {
        http
                .csrf(AbstractHttpConfigurer::disable)
                .cors(cors -> cors.configure(http))
                .authorizeHttpRequests(auth -> auth
                        .requestMatchers(
                                HttpMethod.GET,
                                "/actuator/health",
                                "/actuator/info",
                                "/actuator/metrics",
                                "/actuator/prometheus"
                        ).permitAll()
                        // Libera endpoints de autenticação públicos
                        .requestMatchers("/auth/**", "/register", "/login", "/me", "/error").permitAll()
                        // Estas rotas validam o token de sessão dentro do próprio UserController (Bearer + role).
                        // Sem liberar aqui, o Spring Security bloqueava com 403 antes de chegar ao controller.
                        .requestMatchers("/logout", "/permissions/**", "/users/admin/**").permitAll()
                        .anyRequest().denyAll()
                );

        return http.build();
    }
}