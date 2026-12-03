package com.br.unifor.auth.security;

import com.br.unifor.auth.model.AppUser;
import com.br.unifor.auth.repository.UserRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.CommandLineRunner;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;

import java.util.Locale;


@Component
public class AdminBootstrap implements CommandLineRunner {

    private static final Logger log = LoggerFactory.getLogger(AdminBootstrap.class);

    private final UserRepository users;
    private final PasswordEncoder encoder;

    @Value("${ADMIN_EMAIL:}")
    private String adminEmail;

    @Value("${ADMIN_PASSWORD:}")
    private String adminPassword;

    public AdminBootstrap(UserRepository users, PasswordEncoder encoder) {
        this.users = users;
        this.encoder = encoder;
    }

    @Override
    public void run(String... args) {
        String email = adminEmail == null ? "" : adminEmail.trim().toLowerCase(Locale.ROOT);

        if (email.isEmpty() || adminPassword == null || adminPassword.isBlank()) {
            log.info("ADMIN_EMAIL/ADMIN_PASSWORD não definidos: nenhum administrador inicial será criado.");
            return;
        }
        if (adminPassword.length() < 8) {
            log.warn("ADMIN_PASSWORD precisa ter pelo menos 8 caracteres: administrador inicial não criado.");
            return;
        }

        AppUser existente = users.findByEmail(email).orElse(null);

        if (existente == null) {
            users.save(new AppUser(null, "Administrador", email, encoder.encode(adminPassword), "ADMIN"));
            log.info("Administrador inicial criado: {}", email);
            return;
        }

        if (!"ADMIN".equals(existente.getRole())) {
            existente.setRole("ADMIN");
            users.save(existente);
            log.info("Usuário existente promovido a administrador: {}", email);
        }
    }
}