package com.br.unifor.payments.dto;

public record PaymentRequest(
        String token,
        String paymentMethodId,
        Integer installments,
        String payerEmail,
        String identificationType,
        String identificationNumber
) {}