package com.br.unifor.orders.mensageria.dto;

import com.fasterxml.jackson.annotation.JsonAlias;
import com.fasterxml.jackson.annotation.JsonProperty;

public record PagamentoProcessadoEvent(
        @JsonProperty("pedidoId")
        @JsonAlias({"orderId", "id"})
        String pedidoId,

        @JsonProperty("statusPagamento")
        @JsonAlias({"status", "paymentStatus"})
        String statusPagamento,

        @JsonProperty("transacaoId")
        @JsonAlias({"transactionId"})
        String transacaoId
) {}