package ru.nekoplush;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import jakarta.persistence.LockModeType;
import java.util.List;
import java.util.Optional;

interface Users extends JpaRepository<Model.User, Long> {
    Optional<Model.User> findByEmail(String email);
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select u from NekoUser u where u.id = :id")
    Optional<Model.User> lockById(Long id);
}
interface Roles extends JpaRepository<Model.Role, Long> { Optional<Model.Role> findByName(String name); }
interface Services extends JpaRepository<Model.Service, Long> { List<Model.Service> findByActiveTrueOrderById(); }
interface Products extends JpaRepository<Model.Product, Long> { List<Model.Product> findByActiveTrueOrderById(); }
interface CartItems extends JpaRepository<Model.CartItem, Long> {
    List<Model.CartItem> findByUserIdOrderById(Long userId);
    Optional<Model.CartItem> findByUserIdAndServiceId(Long userId, Long serviceId);
    Optional<Model.CartItem> findByUserIdAndProductId(Long userId, Long productId);
    Optional<Model.CartItem> findByIdAndUserId(Long id, Long userId);
    void deleteByUserId(Long userId);
}
interface Appointments extends JpaRepository<Model.Appointment, Long> {
    List<Model.Appointment> findByUserIdOrderByCreatedAtDesc(Long userId);
    Optional<Model.Appointment> findByIdAndUserId(Long id, Long userId);
}
interface AppointmentItems extends JpaRepository<Model.AppointmentItem, Long> { List<Model.AppointmentItem> findByAppointmentIdOrderById(Long appointmentId); }
interface Payments extends JpaRepository<Model.Payment, Long> {
    Optional<Model.Payment> findByAppointmentId(Long appointmentId);
    Optional<Model.Payment> findByOrderId(Long orderId);
}
interface Orders extends JpaRepository<Model.Order, Long> {
    List<Model.Order> findByUserIdOrderByCreatedAtDesc(Long userId);
    Optional<Model.Order> findByUserIdAndCheckoutKey(Long userId, java.util.UUID checkoutKey);
}
interface OrderItems extends JpaRepository<Model.OrderItem, Long> { List<Model.OrderItem> findByOrderIdOrderById(Long orderId); }
