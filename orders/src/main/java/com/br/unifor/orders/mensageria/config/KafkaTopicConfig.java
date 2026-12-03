package com.br.unifor.orders.mensageria.config;

import org.apache.kafka.clients.admin.NewTopic;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.kafka.config.TopicBuilder;

@Configuration
public class KafkaTopicConfig {

    @Bean
    public NewTopic pedidoCriadoTopic() {
        return TopicBuilder.name("pedido-criado-topic")
                .partitions(3)
                .replicas(1)
                .build();
    }

    @Bean
    public NewTopic pagamentoProcessadoTopic() {
        return TopicBuilder.name("pagamento-processado-topic")
                .partitions(3)
                .replicas(1)
                .build();
    }

    @Bean
    public NewTopic statusPedidosTopic() {
        return TopicBuilder.name("status-pedidos-topic")
                .partitions(3)
                .replicas(1)
                .build();
    }
}