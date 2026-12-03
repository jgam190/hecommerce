package com.br.unifor.payments.event; // e também no package de dto do payments

import com.fasterxml.jackson.annotation.JsonAlias;

public record PagamentoProcessadoEvent(
        @JsonAlias({"orderId", "pedidoId", "id"})
        String pedidoId,

        @JsonAlias({"status", "statusPagamento", "paymentStatus"})
        String statusPagamento,

        @JsonAlias({"transactionId", "transacaoId"})
        String transacaoId
) {}