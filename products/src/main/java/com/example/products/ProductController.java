package com.example.products;

import com.example.products.model.Produto;
import com.example.products.repository.ProdutoRepository;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.cache.annotation.Cacheable;
import org.springframework.cache.annotation.CacheEvict;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.client.HttpClientErrorException;
import org.springframework.web.client.RestClient;
import org.springframework.web.server.ResponseStatusException;

import java.math.BigDecimal;
import java.util.List;


@RestController
@RequestMapping("/products")
public class ProductController {

    private final ProdutoRepository produtoRepository;
    private final RestClient authClient;

    public ProductController(ProdutoRepository produtoRepository,
                             @Value("${services.auth.base-url:http://localhost:8083}") String authUrl) {
        this.produtoRepository = produtoRepository;
        this.authClient = RestClient.create(authUrl);
    }

    private void requireAdmin(String authorization) {
        if (authorization == null || !authorization.startsWith("Bearer ")) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Faça login para continuar");
        }
        try {
            authClient.get()
                    .uri("/permissions/admin")
                    .header("Authorization", authorization)
                    .retrieve()
                    .toBodilessEntity();
        } catch (HttpClientErrorException.Unauthorized ex) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Sessão inválida ou expirada");
        } catch (HttpClientErrorException.Forbidden ex) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Apenas administradores podem alterar produtos");
        } catch (Exception ex) {
            throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE, "Não foi possível validar as permissões");
        }
    }

    @GetMapping

    public ResponseEntity<List<Produto>> getAllProdutos(@RequestParam(defaultValue = "1") int page,
                                                        @RequestParam(defaultValue = "10") int size) {
        Page<Produto> pageResult = produtoRepository.findAll(PageRequest.of(page - 1, size));
        return ResponseEntity.ok(pageResult.getContent());
    }

    @GetMapping("/active")

    public ResponseEntity<Page<Produto>> getAllAtivos(Pageable pageable) {
        return ResponseEntity.ok(produtoRepository.findByAtivoTrue(pageable));
    }

    @GetMapping("/{id}")

    public ResponseEntity<Produto> getProdutoById(@PathVariable String id) {
        Produto produto = produtoRepository.findById(id)
                .orElse(null);
        if (produto == null || !produto.isAtivo()) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND).build();
        }
        return ResponseEntity.ok(produto);
    }

    @GetMapping("/search")

    public ResponseEntity<List<Produto>> searchProdutos(@RequestParam String nome) {
        List<Produto> resultados = produtoRepository.findByNomeContainingIgnoreCase(nome);
        return ResponseEntity.ok(resultados);
    }

    @GetMapping("/price-range")
    public ResponseEntity<List<Produto>> findByPrecoRange(@RequestParam BigDecimal menor,
                                                          @RequestParam BigDecimal maior) {
        return ResponseEntity.ok(produtoRepository.findByPrecoBetween(menor, maior));
    }

    @PostMapping
    @CacheEvict(cacheNames = {"productList", "activeProducts", "productById", "productSearch", "productPriceRange"}, allEntries = true)
    public ResponseEntity<Produto> createProduto(@RequestBody Produto produto,
                                                 @RequestHeader(value = "Authorization", required = false) String authorization) {
        requireAdmin(authorization);
        if (produto.getPreco() == null || produto.getPreco().compareTo(BigDecimal.ZERO) <= 0) {
            return ResponseEntity.badRequest().build();
        }
        if (produto.getEstoque() == null || produto.getEstoque() < 0) {
            return ResponseEntity.badRequest().build();
        }
        Produto salvo = produtoRepository.save(produto);
        return ResponseEntity.status(HttpStatus.CREATED).body(salvo);
    }

    @PutMapping("/{id}")
    @CacheEvict(cacheNames = {"productList", "activeProducts", "productById", "productSearch", "productPriceRange"}, allEntries = true)
    public ResponseEntity<Produto> updateProduto(@PathVariable String id,
                                                 @RequestBody Produto produtoAtualizado,
                                                 @RequestHeader(value = "Authorization", required = false) String authorization) {
        requireAdmin(authorization);
        return produtoRepository.findById(id)
                .map(produto -> {
                    produto.setNome(produtoAtualizado.getNome());
                    produto.setDescricao(produtoAtualizado.getDescricao());
                    produto.setPreco(produtoAtualizado.getPreco());
                    produto.setEstoque(produtoAtualizado.getEstoque());
                    produto.setAtivo(produtoAtualizado.isAtivo());
                    Produto salvo = produtoRepository.save(produto);
                    return ResponseEntity.ok(salvo);
                })
                .orElse(ResponseEntity.status(HttpStatus.NOT_FOUND).build());
    }

    @DeleteMapping("/{id}")
    @CacheEvict(cacheNames = {"productList", "activeProducts", "productById", "productSearch", "productPriceRange"}, allEntries = true)
    public ResponseEntity<Void> deleteProduto(@PathVariable String id,
                                              @RequestHeader(value = "Authorization", required = false) String authorization) {
        requireAdmin(authorization);
        if (!produtoRepository.existsById(id)) {
            return ResponseEntity.notFound().build();
        }
        produtoRepository.findById(id).ifPresent(produto -> {
            produto.setAtivo(false);
            produtoRepository.save(produto);
        });
        return ResponseEntity.noContent().build();
    }

    @PutMapping("/{id}/restore")
    @CacheEvict(cacheNames = {"productList", "activeProducts", "productById", "productSearch", "productPriceRange"}, allEntries = true)
    public ResponseEntity<Produto> restoreProduto(@PathVariable String id,
                                                  @RequestHeader(value = "Authorization", required = false) String authorization) {
        requireAdmin(authorization);
        return produtoRepository.findById(id)
                .map(produto -> {
                    produto.setAtivo(true);
                    Produto salvo = produtoRepository.save(produto);
                    return ResponseEntity.ok(salvo);
                })
                .orElse(ResponseEntity.status(HttpStatus.NOT_FOUND).build());
    }
}