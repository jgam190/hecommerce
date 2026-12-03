package com.br.unifor.payments.service;

import com.br.unifor.payments.dto.PaymentRequest;
import com.br.unifor.payments.event.PagamentoProcessadoEvent;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.ParameterizedTypeReference;
import org.springframework.kafka.core.KafkaTemplate;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestClient;

import java.math.BigDecimal;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.UUID;
import java.util.regex.Pattern;


@Service
public class PaymentService {

    private static final Pattern VALIDADE = Pattern.compile("^(0[1-9]|1[0-2])/(\\d{2})$");

    private final RestClient restClient;
    private final KafkaTemplate<String, PagamentoProcessadoEvent> kafkaTemplate;

    @Value("${ORDERS_SERVICE_URL:http://orders-service:8082}")
    private String ordersUrl;

    public PaymentService(KafkaTemplate<String, PagamentoProcessadoEvent> kafkaTemplate) {
        this.kafkaTemplate = kafkaTemplate;
        this.restClient = RestClient.builder().build();
    }

    public Map<String, Object> processPayment(Long orderId, PaymentRequest request) {

        validarCartao(request);

        // Consulta o pedido no serviço Orders.
        Map<String, Object> order;
        try {
            order = restClient.get()
                    .uri(ordersUrl + "/api/orders/{id}", orderId)
                    .retrieve()
                    .body(new ParameterizedTypeReference<>() {});
        } catch (Exception e) {
            // Fallback caso a rota no orders-service não use o prefixo /api
            order = restClient.get()
                    .uri(ordersUrl + "/orders/{id}", orderId)
                    .retrieve()
                    .body(new ParameterizedTypeReference<>() {});
        }

        if (order == null || order.get("total") == null) {
            throw new IllegalStateException("Não foi possível consultar o pedido.");
        }

        String statusAtual = String.valueOf(order.get("status"));
        if (!"PENDING".equalsIgnoreCase(statusAtual) && !"PENDENTE".equalsIgnoreCase(statusAtual)) {
            throw new IllegalStateException("O pedido não está aguardando pagamento. Status atual: " + statusAtual);
        }

        if (!(order.get("total") instanceof Number)
                || new BigDecimal(order.get("total").toString()).compareTo(BigDecimal.ZERO) <= 0) {
            throw new IllegalStateException("Valor do pedido inválido.");
        }

        String transactionId = "SIM-" + UUID.randomUUID();

        // Pagamento de teste: sempre aprovado (envia evento com 3 parâmetros)
        kafkaTemplate.send(
                "pagamento-processado-topic",
                orderId.toString(),
                new PagamentoProcessadoEvent(orderId.toString(), "APROVADO", transactionId)
        );

        String numero = request.cardNumber().replaceAll("\\s", "");

        Map<String, Object> resposta = new LinkedHashMap<>();
        resposta.put("status", "approved");
        resposta.put("id", transactionId);
        resposta.put("orderId", orderId);
        resposta.put("cardLastDigits", numero.substring(numero.length() - 4));
        resposta.put("simulated", true);
        return resposta;
    }

    private void validarCartao(PaymentRequest r) {
        if (r == null
                || isBlank(r.cardNumber())
                || isBlank(r.cardHolderName())
                || isBlank(r.expirationDate())
                || isBlank(r.securityCode())) {
            throw new IllegalArgumentException("Dados do cartão incompletos.");
        }

        String numero = r.cardNumber().replaceAll("\\s", "");
        if (!numero.matches("\\d{13,19}")) {
            throw new IllegalArgumentException("Número do cartão inválido.");
        }

        if (!r.securityCode().matches("\\d{3,4}")) {
            throw new IllegalArgumentException("Código de segurança inválido.");
        }

        var m = VALIDADE.matcher(r.expirationDate().trim());
        if (!m.matches()) {
            throw new IllegalArgumentException("Validade inválida. Use o formato MM/AA.");
        }
    }

    private boolean isBlank(String s) {
        return s == null || s.isBlank();
    }
}