package com.br.unifor.orders.domain;

import com.br.unifor.orders.domain.model.ProdutoDto;

public interface ProductClient {
    ProdutoDto findProductById(String productId);
}