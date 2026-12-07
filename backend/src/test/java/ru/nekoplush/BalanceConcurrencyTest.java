package ru.nekoplush;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.transaction.support.TransactionTemplate;
import org.springframework.web.server.ResponseStatusException;
import java.math.BigDecimal;
import java.time.Instant;
import java.util.UUID;
import java.util.concurrent.*;
import static org.assertj.core.api.Assertions.assertThat;

@SpringBootTest @ActiveProfiles("test")
class BalanceConcurrencyTest {
    @Autowired Users users;
    @Autowired Roles roles;
    @Autowired ShopService shop;
    @Autowired Payments payments;
    @Autowired Appointments appointments;
    @Autowired AppointmentItems items;
    @Autowired TransactionTemplate tx;
    @Test void concurrentPaymentsCannotOverspendOrChargeTwice() throws Exception {
        var user=tx.execute(status -> {
            var u=new Model.User(); u.nickname="Concurrent test"; u.email=UUID.randomUUID()+"@example.com"; u.passwordHash="not-a-login-fixture";
            u.roleId=roles.findByName("USER").orElseThrow().id; return users.saveAndFlush(u);
        });
        Long first=null; Long second=null;
        try {
            shop.add(user.id,1L,null,2); first=shop.create(user.id,Instant.now().plusSeconds(86400)).id();
            shop.add(user.id,1L,null,2); second=shop.create(user.id,Instant.now().plusSeconds(172800)).id();
            var pool=Executors.newFixedThreadPool(2);
            try {
                var start=new CountDownLatch(1);
                Long a=first; Long b=second;
                var one=pool.submit(() -> payAfter(start,user.id,a)); var two=pool.submit(() -> payAfter(start,user.id,b));
                start.countDown();
                assertThat(java.util.List.of(one.get(15,TimeUnit.SECONDS),two.get(15,TimeUnit.SECONDS))).containsExactlyInAnyOrder(200,402);
                assertThat(users.findById(user.id).orElseThrow().balance).isEqualByComparingTo("3020.00");
                Long paid=payments.findByAppointmentId(first).orElseThrow().status.equals("SUCCEEDED") ? first : second;
                var replay=new CountDownLatch(1);
                var retryOne=pool.submit(() -> payAfter(replay,user.id,paid)); var retryTwo=pool.submit(() -> payAfter(replay,user.id,paid));
                replay.countDown();
                assertThat(retryOne.get(15,TimeUnit.SECONDS)).isEqualTo(200); assertThat(retryTwo.get(15,TimeUnit.SECONDS)).isEqualTo(200);
                assertThat(users.findById(user.id).orElseThrow().balance).isEqualByComparingTo(new BigDecimal("3020.00"));
            } finally { pool.shutdownNow(); }
        } finally {
            Long a=first; Long b=second;
            tx.executeWithoutResult(status -> {
                for (Long id : new Long[]{a,b}) if (id!=null) {
                    payments.findByAppointmentId(id).ifPresent(payments::delete);
                    items.deleteAll(items.findByAppointmentIdOrderById(id)); appointments.deleteById(id);
                }
                users.deleteById(user.id);
            });
        }
    }
    private int payAfter(CountDownLatch start,Long userId,Long appointmentId) throws Exception {
        start.await(5,TimeUnit.SECONDS);
        try { shop.pay(userId,appointmentId); return 200; }
        catch (ResponseStatusException ex) { return ex.getStatusCode().value(); }
    }
}
