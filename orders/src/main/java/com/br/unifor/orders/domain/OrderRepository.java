package com.br.unifor.orders.domain;

import com.br.unifor.orders.domain.model.Order;
import com.br.unifor.orders.domain.model.OrderStatus;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import java.util.List;
import java.util.Optional;
import java.time.LocalDateTime;

public interface OrderRepository extends JpaRepository<Order, Long> {

    List<Order> findByUserId(String userId);

    boolean existsById(Long id);

    @Query("SELECT o FROM Order o WHERE o.id = :id AND o.status IN ('PENDING', 'PAID')")
    Optional<Order> findActiveById(@Param("id") Long id);

    List<Order> findByStatusAndUpdatedAtBefore(
            OrderStatus status, LocalDateTime limite);
}