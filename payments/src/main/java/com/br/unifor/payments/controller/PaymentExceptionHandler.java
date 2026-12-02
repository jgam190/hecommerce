package com.br.unifor.payments.controller;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.client.RestClientResponseException;

import java.util.Map;

/**
 * Transforma as falhas do fluxo de pagamento em respostas legíveis.
 * Sem isso, qualquer erro (Mercado Pago, Orders, validação) vira um 500 sem explicação.
 */
@RestControllerAdvice
public class PaymentExceptionHandler {

    private static final Logger log = LoggerFactory.getLogger(PaymentExceptionHandler.class);

    // Erro devolvido por um serviço externo (Mercado Pago ou Orders).
    @ExceptionHandler(RestClientResponseException.class)
    public ResponseEntity<Map<String, Object>> handleExterno(RestClientResponseException ex) {
        log.error("Falha ao chamar serviço externo. status={} corpo={}",
                ex.getStatusCode().value(), ex.getResponseBodyAsString());

        return ResponseEntity.status(HttpStatus.BAD_GATEWAY).body(Map.of(
                "message", "Falha ao processar o pagamento (serviço respondeu "
                        + ex.getStatusCode().value() + ").",
                "detalhe", ex.getResponseBodyAsString()
        ));
    }

    @ExceptionHandler(IllegalArgumentException.class)
    public ResponseEntity<Map<String, Object>> handleDadosInvalidos(IllegalArgumentException ex) {
        log.warn("Requisição de pagamento inválida: {}", ex.getMessage());
        return ResponseEntity.badRequest().body(Map.of("message", ex.getMessage()));
    }

    @ExceptionHandler(IllegalStateException.class)
    public ResponseEntity<Map<String, Object>> handleEstadoInvalido(IllegalStateException ex) {
        log.warn("Pagamento não permitido: {}", ex.getMessage());
        return ResponseEntity.status(HttpStatus.CONFLICT).body(Map.of("message", ex.getMessage()));
    }

    @ExceptionHandler(Exception.class)
    public ResponseEntity<Map<String, Object>> handleGenerico(Exception ex) {
        log.error("Erro inesperado no pagamento", ex);
        return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR).body(Map.of(
                "message", "Erro interno ao processar o pagamento: " + ex.getClass().getSimpleName()
                        + (ex.getMessage() != null ? " - " + ex.getMessage() : "")
        ));
    }
}