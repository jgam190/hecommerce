package com.br.unifor.payments.dto;

/**
 * Dados do cartão de TESTE informados no formulário do front-end.
 * Ambiente de simulação: nada é enviado a gateways externos e os dados
 * do cartão não são armazenados nem registrados em log.
 */
public record PaymentRequest(
        String cardNumber,
        String cardHolderName,
        String expirationDate,
        String securityCode
) {}
