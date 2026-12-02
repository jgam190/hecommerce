package com.br.unifor.auth.security;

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
    public SecurityFilterChain securityFilterChain(
            HttpSecurity http) throws Exception {

        http
            .csrf(AbstractHttpConfigurer::disable)
            .authorizeHttpRequests(auth -> auth

                // Monitoramento
                .requestMatchers(
                    HttpMethod.GET,
                    "/actuator/health",
                    "/actuator/info",
                    "/actuator/metrics",
                    "/actuator/prometheus"
                ).permitAll()

                // Cadastro e login
                .requestMatchers(
                    "/register",
                    "/login",
                    "/error"
                ).permitAll()

                // Endpoints que validam o token no controller
                .requestMatchers(
                    "/me",
                    "/logout",
                    "/permissions/admin",
                    "/users/admin/**"
                ).permitAll()

                .anyRequest().denyAll()
            );

        return http.build();
    }
}