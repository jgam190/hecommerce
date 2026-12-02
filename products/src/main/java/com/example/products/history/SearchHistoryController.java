package com.example.products.history;

import tools.jackson.databind.ObjectMapper;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;
import org.springframework.web.server.ResponseStatusException;

import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/products/history")
public class SearchHistoryController {
    private static final int MAX_HISTORY = 30;
    private final StringRedisTemplate redis;
    private final RestClient authClient;
    private final ObjectMapper mapper;

    public SearchHistoryController(StringRedisTemplate redis, ObjectMapper mapper,
                                  @Value("${services.auth.base-url:http://localhost:8083}") String authUrl) {
        this.redis = redis;
        this.mapper = mapper;
        this.authClient = RestClient.create(authUrl);
    }

    public record SearchEntry(String term, String searchedAt) {}
    public record SearchRequest(String term) {}
    private record UserView(String id, String nome, String email, String role) {}

    private String userId(String authorization) {
        if (authorization == null || !authorization.startsWith("Bearer ")) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Faça login para ver seu histórico");
        }
        try {
            UserView user = authClient.get().uri("/me").header("Authorization", authorization)
                    .retrieve().body(UserView.class);
            if (user == null || user.id() == null) throw new ResponseStatusException(HttpStatus.UNAUTHORIZED);
            return user.id();
        } catch (RestClientException ex) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Sessão inválida ou expirada");
        }
    }

    private String key(String userId) { return "search-history:" + userId; }

    @GetMapping
    public List<SearchEntry> getHistory(@RequestHeader(value = "Authorization", required = false) String authorization) {
        String key = key(userId(authorization));
        List<String> values = redis.opsForList().range(key, 0, MAX_HISTORY - 1);
        if (values == null || values.isEmpty()) return List.of();
        List<SearchEntry> result = new ArrayList<>();
        for (String value : values) {
            try { result.add(mapper.readValue(value, SearchEntry.class)); }
            catch (Exception ignored) { /* ignora registro inválido */ }
        }
        return result;
    }

    @PostMapping
    public ResponseEntity<Void> addSearch(@RequestHeader(value = "Authorization", required = false) String authorization,
                                         @RequestBody SearchRequest request) {
        String userId = userId(authorization);
        if (request == null || request.term() == null || request.term().isBlank()) return ResponseEntity.badRequest().build();
        String term = request.term().trim();
        String key = key(userId);
        List<String> current = redis.opsForList().range(key, 0, MAX_HISTORY - 1);
        if (current != null) {
            for (String raw : current) {
                try {
                    SearchEntry old = mapper.readValue(raw, SearchEntry.class);
                    if (old.term().equalsIgnoreCase(term)) redis.opsForList().remove(key, 0, raw);
                } catch (Exception ignored) {}
            }
        }
        try {
            redis.opsForList().leftPush(key, mapper.writeValueAsString(new SearchEntry(term, Instant.now().toString())));
            redis.opsForList().trim(key, 0, MAX_HISTORY - 1);
            redis.expire(key, java.time.Duration.ofDays(180));
        } catch (Exception ex) {
            throw new ResponseStatusException(HttpStatus.INTERNAL_SERVER_ERROR, "Não foi possível registrar a pesquisa");
        }
        return ResponseEntity.accepted().build();
    }

    @DeleteMapping
    public ResponseEntity<Void> clearHistory(@RequestHeader(value = "Authorization", required = false) String authorization) {
        redis.delete(key(userId(authorization)));
        return ResponseEntity.noContent().build();
    }
}
