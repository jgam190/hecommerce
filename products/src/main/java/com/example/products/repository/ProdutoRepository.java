package com.example.products.repository;

import com.example.products.model.Produto;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.mongodb.repository.MongoRepository;
import org.springframework.stereotype.Repository;

import java.math.BigDecimal;
import java.util.List;
import java.util.Optional;

@Repository
public interface ProdutoRepository extends MongoRepository<Produto, String> {

    Page<Produto> findByAtivoTrue(Pageable pageable);

    List<Produto> findByNomeContainingIgnoreCase(String nome);

    List<Produto> findByPrecoBetween(BigDecimal menor, BigDecimal maior);

    boolean existsByNomeIgnoreCase(String nome);

    Optional<Produto> findByIdAndAtivoTrue(String id);
}
