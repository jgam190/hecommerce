package com.br.unifor.notifications.mensageria;

import com.br.unifor.notifications.mensageria.dto.NotificationModel;
import com.br.unifor.notifications.mensageria.dto.PedidoEvent;
import io.micrometer.core.instrument.Counter;
import io.micrometer.core.instrument.MeterRegistry;
import io.micrometer.core.instrument.Timer;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;

import java.util.List;
import java.util.UUID;
import java.util.concurrent.CopyOnWriteArrayList;
import java.util.stream.Collectors;

@Service
public class NotificationService {

    private static final Logger log = LoggerFactory.getLogger(NotificationService.class);
    private final List<NotificationModel> notificacoesEmMemoria = new CopyOnWriteArrayList<>();
    private final MeterRegistry meterRegistry;
    private final Counter eventsProcessed;
    private final Counter eventProcessingFailures;
    private final Timer successfulProcessingTimer;
    private final Timer failedProcessingTimer;

    public NotificationService(MeterRegistry meterRegistry) {
        this.meterRegistry = meterRegistry;
        this.eventsProcessed = Counter.builder("notifications.events.processed")
                .description("Total de eventos de pedido processados")
                .register(meterRegistry);
        this.eventProcessingFailures = Counter.builder("notifications.events.failed")
                .description("Total de falhas no processamento de eventos de pedido")
                .register(meterRegistry);
        this.successfulProcessingTimer = Timer.builder("notifications.processing.duration")
                .description("Duração do processamento de eventos de pedido")
                .tag("outcome", "success")
                .register(meterRegistry);
        this.failedProcessingTimer = Timer.builder("notifications.processing.duration")
                .description("Duração do processamento de eventos de pedido")
                .tag("outcome", "failure")
                .register(meterRegistry);
    }

    public void processarNotificacao(PedidoEvent evento) {
        Timer.Sample sample = Timer.start(meterRegistry);
        try {
            processarNotificacaoInternamente(evento);
            eventsProcessed.increment();
            sample.stop(successfulProcessingTimer);
        } catch (RuntimeException exception) {
            eventProcessingFailures.increment();
            sample.stop(failedProcessingTimer);
            throw exception;
        }
    }

    private void processarNotificacaoInternamente(PedidoEvent evento) {
        log.info("[NOTIFICAÇÃO] Processando evento do Pedido ID: {}", evento.orderId());

        NotificationModel novaNotificacao = new NotificationModel(
                UUID.randomUUID().toString(),
                evento.orderId(),
                evento.clienteId(),
                evento.status(),
                evento.valorTotal() != null ? evento.valorTotal().doubleValue() : 0.0
        );

        notificacoesEmMemoria.add(0, novaNotificacao); // Adiciona no início da lista (mais recentes primeiro)
    }

    public List<NotificationModel> obterTodasNotificacoes() {
        return notificacoesEmMemoria;
    }

    public List<NotificationModel> obterPorCliente(String clienteId) {
        return notificacoesEmMemoria.stream()
                .filter(n -> n.getClienteId() != null && n.getClienteId().equalsIgnoreCase(clienteId))
                .collect(Collectors.toList());
    }

    public void marcarComoLida(String id) {
        notificacoesEmMemoria.stream()
                .filter(n -> n.getId().equals(id))
                .findFirst()
                .ifPresent(n -> n.setLida(true));
    }
}