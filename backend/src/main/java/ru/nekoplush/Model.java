package ru.nekoplush;

import jakarta.persistence.*;
import java.math.BigDecimal;
import java.time.Instant;

public final class Model {
    private Model() {}
    @Entity @Table(name="roles")
    public static class Role {
        @Id @GeneratedValue(strategy=GenerationType.IDENTITY) public Long id;
        public String name;
        protected Role() {}
    }
    @Entity(name="NekoUser") @Table(name="users")
    public static class User {
        @Id @GeneratedValue(strategy=GenerationType.IDENTITY) public Long id;
        public String nickname;
        public String email;
        @Column(precision=12,scale=2) public BigDecimal balance = new BigDecimal("10000.00");
        @Column(name="password_hash") public String passwordHash;
        @Column(name="role_id") public Long roleId;
        @Column(name="created_at") public Instant createdAt = Instant.now();
        public User() {}
    }
    @Entity @Table(name="services")
    public static class Service {
        @Id @GeneratedValue(strategy=GenerationType.IDENTITY) public Long id;
        public String name;
        public String description;
        @Column(name="duration_minutes") public int durationMinutes;
        @Column(precision=12,scale=2) public BigDecimal price;
        public String image;
        public boolean active;
        protected Service() {}
    }
    @Entity @Table(name="cart_items")
    public static class CartItem {
        @Id @GeneratedValue(strategy=GenerationType.IDENTITY) public Long id;
        @Column(name="user_id") public Long userId;
        @Column(name="service_id") public Long serviceId;
        @Column(name="product_id") public Long productId;
        public int quantity;
        public CartItem() {}
    }
    @Entity @Table(name="appointments")
    public static class Appointment {
        @Id @GeneratedValue(strategy=GenerationType.IDENTITY) public Long id;
        @Column(name="user_id") public Long userId;
        @Column(name="scheduled_at") public Instant scheduledAt;
        public String status;
        @Column(precision=12,scale=2) public BigDecimal total;
        @Column(name="created_at") public Instant createdAt = Instant.now();
        public Appointment() {}
    }
    @Entity @Table(name="appointment_items")
    public static class AppointmentItem {
        @Id @GeneratedValue(strategy=GenerationType.IDENTITY) public Long id;
        @Column(name="appointment_id") public Long appointmentId;
        @Column(name="service_id") public Long serviceId;
        public String name;
        @Column(name="duration_minutes") public int durationMinutes;
        @Column(precision=12,scale=2) public BigDecimal price;
        public int quantity;
        public AppointmentItem() {}
    }
    @Entity @Table(name="payments")
    public static class Payment {
        @Id @GeneratedValue(strategy=GenerationType.IDENTITY) public Long id;
        @Column(name="appointment_id") public Long appointmentId;
        @Column(name="order_id") public Long orderId;
        @Column(precision=12,scale=2) public BigDecimal amount;
        public String status;
        @Column(name="created_at") public Instant createdAt = Instant.now();
        public Payment() {}
    }
    @Entity @Table(name="products")
    public static class Product {
        @Id @GeneratedValue(strategy=GenerationType.IDENTITY) public Long id;
        public String name;
        public String description;
        @Column(precision=12,scale=2) public BigDecimal price;
        public String image;
        public boolean letterboxed;
        public boolean active;
        protected Product() {}
    }
    @Entity @Table(name="orders")
    public static class Order {
        @Id @GeneratedValue(strategy=GenerationType.IDENTITY) public Long id;
        @Column(name="user_id") public Long userId;
        @Column(name="checkout_key") public java.util.UUID checkoutKey;
        public String status;
        @Column(precision=12,scale=2) public BigDecimal total;
        @Column(name="created_at") public Instant createdAt = Instant.now();
        public Order() {}
    }
    @Entity @Table(name="order_items")
    public static class OrderItem {
        @Id @GeneratedValue(strategy=GenerationType.IDENTITY) public Long id;
        @Column(name="order_id") public Long orderId;
        @Column(name="product_id") public Long productId;
        public String name;
        @Column(precision=12,scale=2) public BigDecimal price;
        public int quantity;
        public OrderItem() {}
    }
}
