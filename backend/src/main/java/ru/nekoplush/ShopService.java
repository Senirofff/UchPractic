package ru.nekoplush;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;
import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.UUID;

@Service @Transactional
public class ShopService {
    private final Users users;
    private final Services services;
    private final Products products;
    private final CartItems cart;
    private final Appointments appointments;
    private final AppointmentItems appointmentItems;
    private final Payments payments;
    private final Orders orders;
    private final OrderItems orderItems;
    public ShopService(Users users, Services services, Products products, CartItems cart, Appointments appointments, AppointmentItems appointmentItems, Payments payments, Orders orders, OrderItems orderItems) {
        this.users=users; this.services=services; this.cart=cart; this.appointments=appointments; this.appointmentItems=appointmentItems; this.payments=payments;
        this.products=products; this.orders=orders; this.orderItems=orderItems;
    }
    public record ServiceView(Long id,String name,String description,int durationMinutes,BigDecimal price,String image) {}
    public record ProductView(Long id,String name,String description,BigDecimal price,String image,boolean letterboxed) {}
    public record CartLine(Long id,String type,Long serviceId,Long productId,String name,String description,Integer durationMinutes,BigDecimal price,String image,boolean letterboxed,int quantity,BigDecimal subtotal) {}
    public record CartView(List<CartLine> items,int count,BigDecimal total,int productCount,BigDecimal productTotal,int serviceCount,BigDecimal serviceTotal) {}
    public record ItemView(String name,int durationMinutes,BigDecimal price,int quantity) {}
    public record PaymentView(Long id,BigDecimal amount,String status) {}
    public record AppointmentView(Long id,Instant scheduledAt,String status,BigDecimal total,Instant createdAt,List<ItemView> items,PaymentView payment,BigDecimal balance) {}
    public record OrderItemView(String name,BigDecimal price,int quantity) {}
    public record OrderView(Long id,String status,BigDecimal total,Instant createdAt,List<OrderItemView> items,PaymentView payment,BigDecimal balance) {}
    @Transactional(readOnly=true)
    public List<ServiceView> catalog() {
        return services.findByActiveTrueOrderById().stream().map(s -> new ServiceView(s.id,s.name,s.description,s.durationMinutes,s.price,s.image)).toList();
    }
    @Transactional(readOnly=true)
    public List<ProductView> products() {
        return products.findByActiveTrueOrderById().stream().map(p -> new ProductView(p.id,p.name,p.description,p.price,p.image,p.letterboxed)).toList();
    }
    @Transactional(readOnly=true)
    public CartView cart(Long userId) {
        var items=cart.findByUserIdOrderById(userId).stream().map(i -> {
            if (i.productId!=null) {
                var p=products.findById(i.productId).orElseThrow();
                return new CartLine(i.id,"PRODUCT",null,p.id,p.name,p.description,null,p.price,p.image,p.letterboxed,i.quantity,p.price.multiply(BigDecimal.valueOf(i.quantity)));
            }
            var s=services.findById(i.serviceId).orElseThrow();
            return new CartLine(i.id,"SERVICE",s.id,null,s.name,s.description,s.durationMinutes,s.price,s.image,false,i.quantity,s.price.multiply(BigDecimal.valueOf(i.quantity)));
        }).toList();
        var productLines=items.stream().filter(i -> i.type().equals("PRODUCT")).toList();
        var serviceLines=items.stream().filter(i -> i.type().equals("SERVICE")).toList();
        return new CartView(items,count(items),sum(items),count(productLines),sum(productLines),count(serviceLines),sum(serviceLines));
    }
    public CartView add(Long userId,Long serviceId,Long productId,int quantity) {
        lock(userId);
        if ((serviceId==null)==(productId==null)) throw bad("Выберите товар или услугу.");
        if (serviceId!=null) activeService(serviceId); else activeProduct(productId);
        var found=serviceId!=null ? cart.findByUserIdAndServiceId(userId,serviceId) : cart.findByUserIdAndProductId(userId,productId);
        var item=found.orElseGet(() -> {
            var i=new Model.CartItem(); i.userId=userId; i.serviceId=serviceId; i.productId=productId; return i;
        });
        if (quantity<1 || quantity>99 || item.quantity+quantity>99) throw bad("Количество в одной позиции: от 1 до 99.");
        item.quantity+=quantity; cart.saveAndFlush(item); return cart(userId);
    }
    public CartView change(Long userId,Long id,int quantity) {
        lock(userId);
        var item=cart.findByIdAndUserId(id,userId).orElseThrow(() -> missing("Позиция не найдена."));
        if (quantity<1 || quantity>99) throw bad("Количество в одной позиции: от 1 до 99.");
        if (item.serviceId!=null) activeService(item.serviceId); else activeProduct(item.productId);
        item.quantity=quantity; cart.saveAndFlush(item); return cart(userId);
    }
    public CartView remove(Long userId,Long id) {
        lock(userId);
        var item=cart.findByIdAndUserId(id,userId).orElseThrow(() -> missing("Позиция не найдена."));
        cart.delete(item); cart.flush(); return cart(userId);
    }
    public AppointmentView create(Long userId,Instant scheduledAt) {
        lock(userId);
        if (!scheduledAt.isAfter(Instant.now())) throw bad("Выберите дату и время в будущем.");
        var source=cart.findByUserIdOrderById(userId).stream().filter(i -> i.serviceId!=null).toList();
        if (source.isEmpty()) throw bad("Добавьте услуги в корзину.");
        var appointment=new Model.Appointment(); appointment.userId=userId; appointment.scheduledAt=scheduledAt;
        appointment.status="PENDING_PAYMENT"; appointment.total=BigDecimal.ZERO;
        var snapshots=source.stream().map(i -> {
            var s=activeService(i.serviceId); var snapshot=new Model.AppointmentItem();
            snapshot.serviceId=s.id; snapshot.name=s.name; snapshot.durationMinutes=s.durationMinutes; snapshot.price=s.price; snapshot.quantity=i.quantity;
            return snapshot;
        }).toList();
        appointment.total=snapshots.stream().map(i -> i.price.multiply(BigDecimal.valueOf(i.quantity))).reduce(BigDecimal.ZERO,BigDecimal::add);
        appointments.saveAndFlush(appointment);
        snapshots.forEach(i -> i.appointmentId=appointment.id); appointmentItems.saveAll(snapshots);
        var payment=new Model.Payment(); payment.appointmentId=appointment.id; payment.amount=appointment.total; payment.status="PENDING"; payments.save(payment);
        cart.deleteAll(source); return view(appointment);
    }
    @Transactional(readOnly=true)
    public List<AppointmentView> history(Long userId) { return appointments.findByUserIdOrderByCreatedAtDesc(userId).stream().map(this::view).toList(); }
    public AppointmentView pay(Long userId,Long id) {
        var user=lock(userId);
        var appointment=appointments.findByIdAndUserId(id,userId).orElseThrow(() -> missing("Запись не найдена."));
        var payment=payments.findByAppointmentId(id).orElseThrow();
        if (payment.status.equals("SUCCEEDED")) return view(appointment);
        debit(user,payment.amount);
        payment.status="SUCCEEDED"; appointment.status="CONFIRMED";
        return view(appointment);
    }
    private AppointmentView view(Model.Appointment a) {
        var items=appointmentItems.findByAppointmentIdOrderById(a.id).stream().map(i -> new ItemView(i.name,i.durationMinutes,i.price,i.quantity)).toList();
        var p=payments.findByAppointmentId(a.id).orElseThrow();
        return new AppointmentView(a.id,a.scheduledAt,a.status,a.total,a.createdAt,items,new PaymentView(p.id,p.amount,p.status),users.findById(a.userId).orElseThrow().balance);
    }
    public OrderView purchase(Long userId,UUID checkoutKey) {
        var user=lock(userId);
        var previous=orders.findByUserIdAndCheckoutKey(userId,checkoutKey);
        if (previous.isPresent()) return orderView(previous.get(),user.balance);
        var source=cart.findByUserIdOrderById(userId).stream().filter(i -> i.productId!=null).toList();
        if (source.isEmpty()) throw bad("Добавьте игрушки в корзину.");
        var snapshots=source.stream().map(i -> {
            var p=activeProduct(i.productId); var snapshot=new Model.OrderItem();
            snapshot.productId=p.id; snapshot.name=p.name; snapshot.price=p.price; snapshot.quantity=i.quantity; return snapshot;
        }).toList();
        var total=snapshots.stream().map(i -> i.price.multiply(BigDecimal.valueOf(i.quantity))).reduce(BigDecimal.ZERO,BigDecimal::add);
        debit(user,total);
        var order=new Model.Order(); order.userId=userId; order.checkoutKey=checkoutKey; order.status="PAID"; order.total=total;
        orders.saveAndFlush(order);
        snapshots.forEach(i -> i.orderId=order.id); orderItems.saveAll(snapshots);
        var payment=new Model.Payment(); payment.orderId=order.id; payment.amount=total; payment.status="SUCCEEDED"; payments.save(payment);
        cart.deleteAll(source);
        return orderView(order,user.balance);
    }
    @Transactional(readOnly=true)
    public List<OrderView> orders(Long userId) {
        var balance=users.findById(userId).orElseThrow().balance;
        return orders.findByUserIdOrderByCreatedAtDesc(userId).stream().map(o -> orderView(o,balance)).toList();
    }
    private OrderView orderView(Model.Order o,BigDecimal balance) {
        var items=orderItems.findByOrderIdOrderById(o.id).stream().map(i -> new OrderItemView(i.name,i.price,i.quantity)).toList();
        var p=payments.findByOrderId(o.id).orElseThrow();
        return new OrderView(o.id,o.status,o.total,o.createdAt,items,new PaymentView(p.id,p.amount,p.status),balance);
    }
    private void debit(Model.User user,BigDecimal amount) {
        if (user.balance.compareTo(amount)<0) throw new ResponseStatusException(HttpStatus.PAYMENT_REQUIRED,"Недостаточно средств. На балансе "+user.balance.toPlainString()+" ₽, к оплате "+amount.toPlainString()+" ₽.");
        user.balance=user.balance.subtract(amount);
    }
    private int count(List<CartLine> items) { return items.stream().mapToInt(CartLine::quantity).sum(); }
    private BigDecimal sum(List<CartLine> items) { return items.stream().map(CartLine::subtotal).reduce(BigDecimal.ZERO,BigDecimal::add); }
    private Model.Product activeProduct(Long id) {
        return products.findById(id).filter(p -> p.active).orElseThrow(() -> missing("Товар недоступен."));
    }
    private Model.Service activeService(Long id) {
        return services.findById(id).filter(s -> s.active).orElseThrow(() -> missing("Услуга недоступна."));
    }
    private Model.User lock(Long userId) { return users.lockById(userId).orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED,"Войдите повторно.")); }
    private ResponseStatusException bad(String text) { return new ResponseStatusException(HttpStatus.BAD_REQUEST,text); }
    private ResponseStatusException missing(String text) { return new ResponseStatusException(HttpStatus.NOT_FOUND,text); }
}
