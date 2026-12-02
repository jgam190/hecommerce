
package com.br.unifor.orders.mensageria;

import com.br.unifor.orders.domain.OrderRepository;
import com.br.unifor.orders.domain.model.Order;
import com.br.unifor.orders.domain.model.OrderStatus;
import com.br.unifor.orders.mensageria.dto.PagamentoProcessadoEvent;

import org.springframework.kafka.annotation.KafkaListener;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

@Component
public class PaymentResultConsumer {

    private final OrderRepository orderRepository;

    public PaymentResultConsumer(OrderRepository orderRepository) {
        this.orderRepository = orderRepository;
    }

    @KafkaListener(
            topics = "pagamento-processado-topic",
            groupId = "orders-payment-group"
    )
    @Transactional
    public void consumirResultadoPagamento(PagamentoProcessadoEvent event) {

        System.out.println(
                "Resultado recebido para o pedido: " + event.pedidoId()
        );

        Long pedidoId;

        try {
            pedidoId = Long.valueOf(event.pedidoId());
        } catch (NumberFormatException e) {
            throw new IllegalArgumentException(
                    "ID de pedido inválido: " + event.pedidoId(), e
            );
        }

        Order order = orderRepository.findById(pedidoId)
                .orElseThrow(() -> new IllegalArgumentException(
                        "Pedido não encontrado: " + pedidoId
                ));

        if ("APROVADO".equalsIgnoreCase(event.statusPagamento())) {

            order.setStatus(OrderStatus.PAID);

        } else if ("RECUSADO".equalsIgnoreCase(event.statusPagamento())) {

            order.setStatus(OrderStatus.CANCELLED);

        } else if ("PENDENTE".equalsIgnoreCase(event.statusPagamento())) {

            System.out.println(
                    "Pagamento ainda pendente para o pedido: " + pedidoId
            );

            return;

        } else {

            throw new IllegalArgumentException(
                    "Status de pagamento desconhecido: "
                            + event.statusPagamento()
            );
        }

        orderRepository.save(order);

        System.out.println(
                "Pedido " + pedidoId
                        + " atualizado para: " + order.getStatus()
        );
    }
}
