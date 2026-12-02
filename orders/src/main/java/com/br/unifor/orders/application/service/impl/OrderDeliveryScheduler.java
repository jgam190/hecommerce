package com.br.unifor.orders.application.service.impl;

import com.br.unifor.orders.domain.OrderRepository;
import com.br.unifor.orders.domain.model.Order;
import com.br.unifor.orders.domain.model.OrderStatus;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.time.temporal.ChronoUnit;

/**
 * Simula as etapas de entrega após a aprovação do pagamento.
 * Os prazos são calculados a partir de updatedAt, persistido no PostgreSQL.
 */
@Component
public class OrderDeliveryScheduler {

    private static final Logger log = LoggerFactory.getLogger(OrderDeliveryScheduler.class);

    // Altere estes valores para modificar os tempos da simulação.
    private static final long MINUTOS_ATE_SAIR_PARA_ENTREGA = 2;
    private static final long MINUTOS_ATE_ENTREGA = 2;

    private final OrderRepository orderRepository;

    public OrderDeliveryScheduler(OrderRepository orderRepository) {
        this.orderRepository = orderRepository;
    }

    // Verifica os pedidos a cada 5 segundos; não cria uma thread por pedido.
    @Scheduled(fixedDelay = 5000)
    @Transactional
    public void atualizarEtapasDeEntrega() {
        LocalDateTime agora = LocalDateTime.now();

        LocalDateTime limiteParaEnvio = agora.minus(MINUTOS_ATE_SAIR_PARA_ENTREGA, ChronoUnit.MINUTES);
        for (Order order : orderRepository.findByStatusAndUpdatedAtBefore(OrderStatus.PAID, limiteParaEnvio)) {
            order.setStatus(OrderStatus.SHIPPED);
            orderRepository.save(order);
            log.info("Pedido {} atualizado automaticamente para SHIPPED", order.getId());
        }

        LocalDateTime limiteParaEntrega = agora.minus(MINUTOS_ATE_ENTREGA, ChronoUnit.MINUTES);
        for (Order order : orderRepository.findByStatusAndUpdatedAtBefore(OrderStatus.SHIPPED, limiteParaEntrega)) {
            order.setStatus(OrderStatus.DELIVERED);
            orderRepository.save(order);
            log.info("Pedido {} atualizado automaticamente para DELIVERED", order.getId());
        }
    }
}
