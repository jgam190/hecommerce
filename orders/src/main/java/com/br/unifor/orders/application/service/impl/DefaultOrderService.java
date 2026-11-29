package com.br.unifor.orders.application.service.impl;

import com.br.unifor.orders.application.service.OrderService;
import com.br.unifor.orders.domain.model.Order;
import com.br.unifor.orders.domain.OrderRepository;
import com.br.unifor.orders.domain.ProductClient;
import com.br.unifor.orders.domain.OrderEventPublisher;
import com.br.unifor.orders.domain.model.OrderItem;
import com.br.unifor.orders.domain.model.OrderRequest;
import com.br.unifor.orders.domain.model.OrderResponse;
import com.br.unifor.orders.domain.model.OrderItemResponse;
import com.br.unifor.orders.domain.model.ProdutoDto;
import com.br.unifor.orders.domain.model.OrderItemRequest;
import com.br.unifor.orders.domain.model.OrderStatus;
import io.micrometer.core.instrument.Counter;
import io.micrometer.core.instrument.MeterRegistry;
import io.micrometer.core.instrument.Timer;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.stereotype.Service;
import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.List;

@Service
public class DefaultOrderService implements OrderService {

    private final OrderRepository orderRepository;
    private final ProductClient productClient;
    private final OrderEventPublisher orderEventPublisher;
        private final MeterRegistry meterRegistry;
        private final Counter ordersCreated;
        private final Counter orderCreationFailures;
        private final Timer successfulOrderCreationTimer;
        private final Timer failedOrderCreationTimer;

    public DefaultOrderService(OrderRepository orderRepository,
                               ProductClient productClient,
                       OrderEventPublisher orderEventPublisher,
                       MeterRegistry meterRegistry) {
        this.orderRepository = orderRepository;
        this.productClient = productClient;
        this.orderEventPublisher = orderEventPublisher;
        this.meterRegistry = meterRegistry;
        this.ordersCreated = Counter.builder("orders.created")
            .description("Total de pedidos criados")
            .register(meterRegistry);
        this.orderCreationFailures = Counter.builder("orders.creation.failed")
            .description("Total de falhas na criação de pedidos")
            .register(meterRegistry);
        this.successfulOrderCreationTimer = Timer.builder("orders.creation.duration")
            .description("Duração da criação de pedidos")
            .tag("outcome", "success")
            .register(meterRegistry);
        this.failedOrderCreationTimer = Timer.builder("orders.creation.duration")
            .description("Duração da criação de pedidos")
            .tag("outcome", "failure")
            .register(meterRegistry);
    }

    @Override
    @Transactional
    public OrderResponse createOrder(OrderRequest request) {
        Timer.Sample sample = Timer.start(meterRegistry);
        try {
            OrderResponse response = createOrderInternal(request);
            ordersCreated.increment();
            sample.stop(successfulOrderCreationTimer);
            return response;
        } catch (RuntimeException exception) {
            orderCreationFailures.increment();
            sample.stop(failedOrderCreationTimer);
            throw exception;
        }
    }

    private OrderResponse createOrderInternal(OrderRequest request) {
        if (request == null || request.getUserId() == null || request.getUserId().isBlank()) {
            throw new IllegalArgumentException("Usuário do pedido é obrigatório");
        }

        List<OrderItemRequest> items = request.getItems();
        if (items == null || items.isEmpty()) {
            throw new IllegalArgumentException("O pedido deve conter ao menos um item");
        }

        BigDecimal total = BigDecimal.ZERO;
        List<OrderItem> orderItems = new ArrayList<>();

        for (OrderItemRequest itemRequest : items) {
            if (itemRequest == null || itemRequest.getProductId() == null
                    || itemRequest.getProductId().isBlank()) {
                throw new IllegalArgumentException("ID do produto é obrigatório");
            }
            Integer quantidade = itemRequest.getQuantity();
            if (quantidade == null || quantidade <= 0) {
                throw new IllegalArgumentException("Quantidade inválida para produto: " + itemRequest.getProductId());
            }

            ProdutoDto produto = productClient.findProductById(itemRequest.getProductId());


            if (produto == null) {
                throw new IllegalArgumentException("Produto não encontrado: " + itemRequest.getProductId());
            }


            if ("Produto indisponível temporariamente".equals(produto.getNome()) || produto.getPreco() == null || produto.getPreco().compareTo(BigDecimal.ZERO) <= 0) {
                throw new IllegalStateException("O catálogo de produtos está temporariamente indisponível. Não foi possível concluir a criação do pedido.");
            }


            if (!produto.isAtivo()) {
                throw new IllegalArgumentException("Produto inativo: " + itemRequest.getProductId());
            }

            BigDecimal precoUnitario = produto.getPreco();
            BigDecimal subtotal = precoUnitario.multiply(BigDecimal.valueOf(quantidade));
            total = total.add(subtotal);

            OrderItem orderItem = new OrderItem();
            orderItem.setProductId(itemRequest.getProductId());
            orderItem.setQuantity(quantidade);
            orderItem.setUnitPrice(precoUnitario);
            orderItem.setSubtotal(subtotal);
            orderItems.add(orderItem);
        }

        Order order = new Order();
        order.setUserId(request.getUserId());
        order.setStatus(OrderStatus.PENDING);
        order.setTotal(total);
        for (OrderItem item : orderItems) {
            item.setOrder(order);
        }
        order.setItems(orderItems);

        Order saved = orderRepository.save(order);
        orderEventPublisher.publishOrderCreated(saved);
        return toResponse(saved);
    }

    @Override
    @Transactional(readOnly = true)
    public OrderResponse getOrderById(Long id) {
        Order order = orderRepository.findById(id)
                .orElseThrow(() -> new IllegalArgumentException("Pedido não encontrado: " + id));
        return toResponse(order);
    }

    @Override
    @Transactional(readOnly = true)
    public List<OrderResponse> getOrdersByUser(String userId) {
        List<Order> orders = orderRepository.findByUserId(userId);
        return orders.stream().map(DefaultOrderService::toResponse).toList();
    }

    private static OrderResponse toResponse(Order order) {
        OrderResponse response = new OrderResponse();
        response.setId(order.getId());
        response.setUserId(order.getUserId());
        response.setStatus(order.getStatus());
        response.setTotal(order.getTotal());
        response.setCreatedAt(order.getCreatedAt());
        response.setItems(order.getItems().stream().map(item -> {
            OrderItemResponse itemResponse = new OrderItemResponse();
            itemResponse.setProductId(item.getProductId());
            itemResponse.setQuantity(item.getQuantity());
            itemResponse.setUnitPrice(item.getUnitPrice());
            itemResponse.setSubtotal(item.getSubtotal());
            return itemResponse;
        }).toList());
        return response;
    }
}