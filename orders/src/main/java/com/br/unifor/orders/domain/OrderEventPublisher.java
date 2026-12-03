package com.br.unifor.orders.domain;

import com.br.unifor.orders.domain.model.Order;

public interface OrderEventPublisher {
    void publishOrderCreated(Order order);
}