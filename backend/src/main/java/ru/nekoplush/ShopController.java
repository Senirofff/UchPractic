package ru.nekoplush;

import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;
import java.security.Principal;
import java.time.Instant;
import java.util.List;
import java.util.UUID;

@RestController @RequestMapping("/api")
public class ShopController {
    private final ShopService shop;
    public ShopController(ShopService shop) { this.shop=shop; }
    record Add(@Positive Long serviceId, @Positive Long productId, @Min(1) @Max(99) int quantity) {}
    record Purchase(@NotNull UUID checkoutKey) {}
    record Quantity(@Min(1) @Max(99) int quantity) {}
    record Booking(@NotNull(message="Выберите дату и время.") @Future(message="Выберите дату и время в будущем.") Instant scheduledAt) {}
    @GetMapping("/services") List<ShopService.ServiceView> services() { return shop.catalog(); }
    @GetMapping("/products") List<ShopService.ProductView> products() { return shop.products(); }
    @GetMapping("/cart") ShopService.CartView cart(Principal p) { return shop.cart(id(p)); }
    @PostMapping("/cart/items") ShopService.CartView add(Principal p,@Valid @RequestBody Add body) { return shop.add(id(p),body.serviceId(),body.productId(),body.quantity()); }
    @PatchMapping("/cart/items/{itemId}") ShopService.CartView quantity(Principal p,@PathVariable Long itemId,@Valid @RequestBody Quantity body) { return shop.change(id(p),itemId,body.quantity()); }
    @DeleteMapping("/cart/items/{itemId}") ShopService.CartView remove(Principal p,@PathVariable Long itemId) { return shop.remove(id(p),itemId); }
    @GetMapping("/appointments") List<ShopService.AppointmentView> history(Principal p) { return shop.history(id(p)); }
    @PostMapping("/appointments") @ResponseStatus(HttpStatus.CREATED)
    ShopService.AppointmentView book(Principal p,@Valid @RequestBody Booking body) { return shop.create(id(p),body.scheduledAt()); }
    @PostMapping("/appointments/{appointmentId}/payment") ShopService.AppointmentView pay(Principal p,@PathVariable Long appointmentId) { return shop.pay(id(p),appointmentId); }
    @GetMapping("/orders") List<ShopService.OrderView> orders(Principal p) { return shop.orders(id(p)); }
    @PostMapping("/orders") @ResponseStatus(HttpStatus.CREATED)
    ShopService.OrderView purchase(Principal p,@Valid @RequestBody Purchase body) { return shop.purchase(id(p),body.checkoutKey()); }
    private Long id(Principal p) { return Long.valueOf(p.getName()); }
}
