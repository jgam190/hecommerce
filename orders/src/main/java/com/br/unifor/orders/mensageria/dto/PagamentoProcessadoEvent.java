
package com.br.unifor.orders.mensageria.dto;

public record PagamentoProcessadoEvent(
        String pedidoId,
        String statusPagamento,
        String transacaoId
) {}
