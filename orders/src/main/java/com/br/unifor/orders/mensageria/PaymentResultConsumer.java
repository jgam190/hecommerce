package com.br.unifor.orders.mensageria;

import com.br.unifor.orders.domain.OrderRepository;
import com.br.unifor.orders.domain.model.Order;
import com.br.unifor.orders.domain.model.OrderStatus;
import com.br.unifor.orders.mensageria.dto.PagamentoProcessadoEvent;

import org.springframework.kafka.annotation.KafkaListener;
import org.springframework.kafka.core.KafkaTemplate;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

@Component
public class PaymentResultConsumer {

    private final OrderRepository orderRepository;
    private final KafkaTemplate<String, Object> kafkaTemplate;

    public PaymentResultConsumer(OrderRepository orderRepository, KafkaTemplate<String, Object> kafkaTemplate) {
        this.orderRepository = orderRepository;
        this.kafkaTemplate = kafkaTemplate;
    }

    @KafkaListener(
            topics = "pagamento-processado-topic",
            groupId = "orders-payment-group"
    )
    @Transactional
    public void consumirResultadoPagamento(PagamentoProcessadoEvent event) {
        if (event == null || event.pedidoId() == null) {
            System.err.println("ERRO: Evento ou pedidoId veio nulo!");
            return;
        }

        System.out.println("Resultado de pagamento recebido para o pedido: " + event.pedidoId());

        Long pedidoId;
        try {
            pedidoId = Long.valueOf(event.pedidoId());
        } catch (NumberFormatException e) {
            System.err.println("ID de pedido inválido: " + event.pedidoId());
            return;
        }

        Order order = orderRepository.findById(pedidoId)
                .orElseThrow(() -> new IllegalArgumentException("Pedido não encontrado: " + pedidoId));

        String status = event.statusPagamento() != null ? event.statusPagamento().toUpperCase() : "";

        if ("APROVADO".equals(status) || "APPROVED".equals(status) || "PAID".equals(status)) {
            order.setStatus(OrderStatus.PAID);
        } else if ("RECUSADO".equals(status) || "REJECTED".equals(status) || "CANCELLED".equals(status)) {
            order.setStatus(OrderStatus.CANCELLED);
        } else {
            System.err.println("Status de pagamento mantido/desconhecido: " + status);
            return;
        }

        orderRepository.save(order);
        System.out.println("Pedido " + pedidoId + " atualizado no banco para status: " + order.getStatus());

        kafkaTemplate.send("status-pedidos-topic", pedidoId.toString(), order.getStatus().name());
    }
}