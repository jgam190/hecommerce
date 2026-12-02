package com.br.unifor.notifications.mensageria;

import com.br.unifor.notifications.mensageria.dto.PedidoEvent;
import io.micrometer.core.instrument.simple.SimpleMeterRegistry;
import org.junit.jupiter.api.Test;

import java.math.BigDecimal;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;

class NotificationServiceTest {

    private final SimpleMeterRegistry meterRegistry = new SimpleMeterRegistry();
    private final NotificationService notificationService = new NotificationService(meterRegistry);

    @Test
    void recordsSuccessfullyProcessedEvents() {
        notificationService.processarNotificacao(new PedidoEvent("order-1", "customer-1", "PENDING", BigDecimal.TEN));

        assertEquals(1.0, meterRegistry.counter("notifications.events.processed").count());
        assertEquals(1, meterRegistry.timer("notifications.processing.duration", "outcome", "success").count());
    }

    @Test
    void recordsFailedEventProcessing() {
        assertThrows(NullPointerException.class, () -> notificationService.processarNotificacao(null));

        assertEquals(1.0, meterRegistry.counter("notifications.events.failed").count());
        assertEquals(1, meterRegistry.timer("notifications.processing.duration", "outcome", "failure").count());
    }
}