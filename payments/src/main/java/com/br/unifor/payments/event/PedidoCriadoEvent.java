
package com.br.unifor.payments.event;

import java.math.BigDecimal;
import java.io.Serializable;

public record PedidoCriadoEvent(
        String orderId,
        String clienteId,
        String status,
        BigDecimal valorTotal
) implements Serializable {}
