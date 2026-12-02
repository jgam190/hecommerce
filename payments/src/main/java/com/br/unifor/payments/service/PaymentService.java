package com.br.unifor.payments.service;

import com.br.unifor.payments.dto.PaymentRequest;
import com.br.unifor.payments.event.PagamentoProcessadoEvent;
import org.springframework.core.ParameterizedTypeReference;
import java.math.BigDecimal;
import java.util.Map;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.kafka.core.KafkaTemplate;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestClient;

import java.nio.charset.StandardCharsets;
import java.util.HashMap;
import java.util.UUID;

@Service
public class PaymentService {

    private final RestClient restClient;
    private final KafkaTemplate<String, PagamentoProcessadoEvent> kafkaTemplate;

    @Value("${mercadopago.access-token}")
    private String accessToken;

    @Value("${ORDERS_SERVICE_URL:http://orders:8080}")
    private String ordersUrl;

    public PaymentService(
            KafkaTemplate<String, PagamentoProcessadoEvent> kafkaTemplate) {
        this.kafkaTemplate = kafkaTemplate;
        this.restClient = RestClient.builder().build();
    }

    public Map<String, Object> processPayment(Long orderId, PaymentRequest request) {

        if (request.token() == null || request.token().isBlank()
                || request.paymentMethodId() == null
                || request.paymentMethodId().isBlank()
                || request.installments() == null
                || request.installments() < 1
                || request.payerEmail() == null
                || request.payerEmail().isBlank()) {
            throw new IllegalArgumentException("Dados de pagamento incompletos.");
        }

        // Consulta o pedido no serviço Orders.
        Map<String, Object> order = restClient.get()
                .uri(ordersUrl + "/orders/{id}", orderId)
                .retrieve()
                .body(new ParameterizedTypeReference<>() {});



        if (order == null || order.get("total") == null) {
            throw new IllegalStateException("Não foi possível consultar o pedido.");
        }

        String orderStatus = String.valueOf(order.get("status"));

        if (!"PENDING".equals(orderStatus)) {
            throw new IllegalStateException(
                    "O pedido não está aguardando pagamento."
            );
        }

        Object totalValue = order.get("total");

        if (!(totalValue instanceof Number)) {
            throw new IllegalStateException("Valor do pedido inválido.");
        }

        BigDecimal amount = new BigDecimal(totalValue.toString());

        if (amount.compareTo(BigDecimal.ZERO) <= 0) {
            throw new IllegalStateException("Valor do pedido inválido.");
        }

        // Monta a identificação do comprador, quando fornecida.
        Map<String, Object> payer = new HashMap<>();
        payer.put("email", request.payerEmail());

        if (request.identificationType() != null
                && request.identificationNumber() != null
                && !request.identificationType().isBlank()
                && !request.identificationNumber().isBlank()) {

            payer.put("identification", Map.of(
                    "type", request.identificationType(),
                    "number", request.identificationNumber()
            ));
        }

        Map<String, Object> body = new HashMap<>();
        body.put("transaction_amount", amount);
        body.put("token", request.token());
        body.put("description", "Pedido #" + orderId);
        body.put("installments", request.installments());
        body.put("payment_method_id", request.paymentMethodId());
        body.put("payer", payer);

        // A chave estável evita criar outra cobrança para o mesmo pedido
        // em caso de repetição da requisição.
        String idempotencyKey = UUID.nameUUIDFromBytes(
                ("pedido-" + orderId).getBytes(StandardCharsets.UTF_8)
        ).toString();

        Map<String, Object> response = restClient.post()
                .uri("https://api.mercadopago.com/v1/payments")
                .header(HttpHeaders.AUTHORIZATION, "Bearer " + accessToken)
                .header("X-Idempotency-Key", idempotencyKey)
                .contentType(MediaType.APPLICATION_JSON)
                .body(body)
                .retrieve()
                .body(new ParameterizedTypeReference<>() {});

        if (response == null) {
            throw new IllegalStateException(
                    "O Mercado Pago não retornou uma resposta."
            );
        }

        String mpStatus = String.valueOf(response.get("status"));

        String paymentStatus = switch (mpStatus) {
            case "approved" -> "APROVADO";
            case "rejected" -> "RECUSADO";
            default -> "PENDENTE";
        };

        String transactionId = String.valueOf(response.get("id"));

        PagamentoProcessadoEvent event = new PagamentoProcessadoEvent(
                orderId.toString(),
                paymentStatus,
                transactionId
        );

        kafkaTemplate.send(
                "pagamento-processado-topic",
                orderId.toString(),
                event
        );

        return response;
    }
}