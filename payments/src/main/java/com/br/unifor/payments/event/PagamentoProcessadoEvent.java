package com.br.unifor.payments.event;

import java.io.Serializable;

public record PagamentoProcessadoEvent(
String pedidoId,
String statusPagamento,
String transacaoId
) implements Serializable {}