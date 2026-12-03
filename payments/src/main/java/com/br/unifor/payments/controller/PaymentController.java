
package com.br.unifor.payments.controller;

import com.br.unifor.payments.dto.PaymentRequest;
import com.br.unifor.payments.service.PaymentService;

import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

@RestController
@RequestMapping("/payments")
public class PaymentController {

    private final PaymentService paymentService;

    public PaymentController(PaymentService paymentService) {
        this.paymentService = paymentService;
    }

    @PostMapping("/{orderId}")
    public ResponseEntity<Map<String, Object>> processPayment(
            @PathVariable Long orderId,
            @RequestBody PaymentRequest request) {

        Map<String, Object> response =
                paymentService.processPayment(orderId, request);

        return ResponseEntity.ok(response);
    }
}
