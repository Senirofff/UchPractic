package ru.nekoplush;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.mock.web.MockHttpSession;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.transaction.annotation.Transactional;
import java.time.Instant;
import java.util.Map;
import java.util.UUID;
import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest @AutoConfigureMockMvc @ActiveProfiles("test") @Transactional
class ApiIntegrationTest {
    @Autowired MockMvc mvc;
    @Autowired ObjectMapper json;
    @Autowired Users users;
    @Autowired Payments payments;
    @Autowired Orders orders;
    private String email() { return UUID.randomUUID()+"@example.com"; }
    private MockHttpSession register(String email) throws Exception {
        var result=mvc.perform(post("/api/auth/register").with(csrf()).contentType("application/json")
            .content(json.writeValueAsString(Map.of("nickname","Тестовый кот","email",email,"password","Password123!"))))
            .andExpect(status().isCreated()).andExpect(jsonPath("$.user.nickname").value("Тестовый кот"))
            .andExpect(jsonPath("$.user.balance").value(10000))
            .andExpect(jsonPath("$.user.role").value("USER")).andExpect(jsonPath("$.user.passwordHash").doesNotExist()).andReturn();
        return (MockHttpSession)result.getRequest().getSession(false);
    }
    private JsonNode addItem(MockHttpSession session, int quantity) throws Exception {
        var result=mvc.perform(post("/api/cart/items").session(session).with(csrf()).contentType("application/json")
            .content("{\"serviceId\":1,\"quantity\":"+quantity+"}"))
            .andExpect(status().isOk()).andReturn();
        return json.readTree(result.getResponse().getContentAsString());
    }
    @Test void catalogAndAccessProtection() throws Exception {
        mvc.perform(get("/api/services")).andExpect(status().isOk()).andExpect(jsonPath("$[0].durationMinutes").value(180));
        mvc.perform(get("/api/products")).andExpect(status().isOk()).andExpect(jsonPath("$.length()").value(10))
            .andExpect(jsonPath("$[0].name").value("Венти")).andExpect(jsonPath("$[0].price").value(1490));
        mvc.perform(get("/api/cart")).andExpect(status().isUnauthorized());
        mvc.perform(post("/api/auth/register").contentType("application/json").content("{}"))
            .andExpect(status().isForbidden());
        mvc.perform(get("/api/auth/csrf")).andExpect(status().isOk()).andExpect(jsonPath("$.token").isString());
    }
    @Test void registrationValidationAndLogin() throws Exception {
        mvc.perform(post("/api/auth/register").with(csrf()).contentType("application/json")
            .content("{\"nickname\":\"\",\"email\":\"wrong\",\"password\":\"123\"}"))
            .andExpect(status().isBadRequest()).andExpect(jsonPath("$.fields.nickname").exists())
            .andExpect(jsonPath("$.fields.email").exists()).andExpect(jsonPath("$.fields.password").exists());
        String email=email(); var session=register(email);
        assertThat(users.findByEmail(email).orElseThrow().passwordHash).startsWith("$2");
        mvc.perform(post("/api/auth/register").with(csrf()).contentType("application/json")
            .content(json.writeValueAsString(Map.of("nickname","Другой","email",email.toUpperCase(),"password","Password123!"))))
            .andExpect(status().isConflict());
        mvc.perform(post("/api/auth/logout").session(session).with(csrf())).andExpect(status().isOk());
        mvc.perform(post("/api/auth/login").with(csrf()).contentType("application/json")
            .content(json.writeValueAsString(Map.of("email",email,"password","wrong"))))
            .andExpect(status().isUnauthorized());
        mvc.perform(post("/api/auth/login").with(csrf()).contentType("application/json")
            .content(json.writeValueAsString(Map.of("email",email.toUpperCase(),"password","Password123!"))))
            .andExpect(status().isOk()).andExpect(jsonPath("$.user.email").value(email));
    }
    @Test void cartOwnershipQuantityAndCheckout() throws Exception {
        var owner=register(email()); var other=register(email());
        var cart=addItem(owner,2); long itemId=cart.get("items").get(0).get("id").asLong();
        assertThat(cart.get("total").decimalValue()).isEqualByComparingTo("6980.00");
        mvc.perform(get("/api/cart").session(other)).andExpect(jsonPath("$.count").value(0));
        mvc.perform(delete("/api/cart/items/"+itemId).session(other).with(csrf())).andExpect(status().isNotFound());
        mvc.perform(patch("/api/cart/items/"+itemId).session(owner).with(csrf()).contentType("application/json").content("{\"quantity\":0}"))
            .andExpect(status().isBadRequest());
        mvc.perform(post("/api/appointments").session(owner).with(csrf()).contentType("application/json")
            .content("{\"scheduledAt\":\"2020-01-01T10:00:00Z\"}"))
            .andExpect(status().isBadRequest());
        String booking=json.writeValueAsString(Map.of("scheduledAt",Instant.now().plusSeconds(86400).toString()));
        var result=mvc.perform(post("/api/appointments").session(owner).with(csrf()).contentType("application/json").content(booking))
            .andExpect(status().isCreated()).andExpect(jsonPath("$.total").value(6980))
            .andExpect(jsonPath("$.items[0].quantity").value(2)).andExpect(jsonPath("$.payment.status").value("PENDING")).andReturn();
        long id=json.readTree(result.getResponse().getContentAsString()).get("id").asLong();
        mvc.perform(get("/api/cart").session(owner)).andExpect(jsonPath("$.count").value(0));
        mvc.perform(post("/api/appointments").session(owner).with(csrf()).contentType("application/json").content(booking)).andExpect(status().isBadRequest());
        mvc.perform(post("/api/appointments/"+id+"/payment").session(other).with(csrf())).andExpect(status().isNotFound());
        for (int i=0;i<2;i++) mvc.perform(post("/api/appointments/"+id+"/payment").session(owner).with(csrf()))
            .andExpect(status().isOk()).andExpect(jsonPath("$.payment.status").value("SUCCEEDED"))
            .andExpect(jsonPath("$.balance").value(3020)).andExpect(jsonPath("$.status").value("CONFIRMED"));
        assertThat(payments.findByAppointmentId(id)).isPresent();
        mvc.perform(get("/api/appointments").session(other)).andExpect(jsonPath("$.length()").value(0));
        mvc.perform(get("/api/appointments").session(owner)).andExpect(jsonPath("$[0].id").value(id));
    }
    @Test void cartSurvivesReloginAndCanBeDeleted() throws Exception {
        String email=email(); var session=register(email); var cart=addItem(session,1);
        long id=cart.get("items").get(0).get("id").asLong();
        mvc.perform(post("/api/auth/logout").session(session).with(csrf())).andExpect(status().isOk());
        var login=mvc.perform(post("/api/auth/login").with(csrf()).contentType("application/json")
            .content(json.writeValueAsString(Map.of("email",email,"password","Password123!")))).andExpect(status().isOk()).andReturn();
        var newSession=(MockHttpSession)login.getRequest().getSession(false);
        mvc.perform(get("/api/cart").session(newSession)).andExpect(jsonPath("$.count").value(1));
        mvc.perform(patch("/api/cart/items/"+id).session(newSession).with(csrf()).contentType("application/json").content("{\"quantity\":3}"))
            .andExpect(status().isOk()).andExpect(jsonPath("$.total").value(10470));
        mvc.perform(delete("/api/cart/items/"+id).session(newSession).with(csrf())).andExpect(status().isOk()).andExpect(jsonPath("$.count").value(0));
    }
    private JsonNode product(MockHttpSession session,int quantity) throws Exception {
        var result=mvc.perform(post("/api/cart/items").session(session).with(csrf()).contentType("application/json")
            .content("{\"productId\":1,\"quantity\":"+quantity+"}"))
            .andExpect(status().isOk()).andReturn();
        return json.readTree(result.getResponse().getContentAsString());
    }
    @Test void mixedCartKeepsFlowsSeparateAndDebitsOnlyOnce() throws Exception {
        var owner=register(email()); var other=register(email());
        addItem(owner,2); var mixed=product(owner,1);
        assertThat(mixed.get("productTotal").decimalValue()).isEqualByComparingTo("1490");
        assertThat(mixed.get("serviceTotal").decimalValue()).isEqualByComparingTo("6980");
        String purchase=json.writeValueAsString(Map.of("checkoutKey",UUID.randomUUID()));
        long before=orders.count();
        for (int i=0;i<2;i++) mvc.perform(post("/api/orders").session(owner).with(csrf()).contentType("application/json").content(purchase))
            .andExpect(status().isCreated()).andExpect(jsonPath("$.total").value(1490))
            .andExpect(jsonPath("$.balance").value(8510)).andExpect(jsonPath("$.status").value("PAID"));
        assertThat(orders.count()).isEqualTo(before+1);
        mvc.perform(get("/api/cart").session(owner)).andExpect(jsonPath("$.productCount").value(0))
            .andExpect(jsonPath("$.serviceCount").value(2));
        mvc.perform(get("/api/orders").session(other)).andExpect(jsonPath("$.length()").value(0));
        mvc.perform(get("/api/auth/me").session(other)).andExpect(jsonPath("$.user.balance").value(10000));
        var booking=mvc.perform(post("/api/appointments").session(owner).with(csrf()).contentType("application/json")
            .content(json.writeValueAsString(Map.of("scheduledAt",Instant.now().plusSeconds(86400).toString()))))
            .andExpect(status().isCreated()).andExpect(jsonPath("$.balance").value(8510)).andReturn();
        long id=json.readTree(booking.getResponse().getContentAsString()).get("id").asLong();
        for (int i=0;i<2;i++) mvc.perform(post("/api/appointments/"+id+"/payment").session(owner).with(csrf()))
            .andExpect(status().isOk()).andExpect(jsonPath("$.balance").value(1530));
        mvc.perform(get("/api/auth/me").session(owner)).andExpect(jsonPath("$.user.balance").value(1530));
    }
    @Test void insufficientProductFundsPreserveBalanceCartAndOrders() throws Exception {
        var session=register(email()); product(session,7);
        long beforeOrders=orders.count(); long beforePayments=payments.count();
        mvc.perform(post("/api/orders").session(session).with(csrf()).contentType("application/json")
            .content(json.writeValueAsString(Map.of("checkoutKey",UUID.randomUUID()))))
            .andExpect(status().isPaymentRequired()).andExpect(jsonPath("$.error").value(org.hamcrest.Matchers.startsWith("Недостаточно средств.")));
        mvc.perform(get("/api/auth/me").session(session)).andExpect(jsonPath("$.user.balance").value(10000));
        mvc.perform(get("/api/cart").session(session)).andExpect(jsonPath("$.productCount").value(7));
        assertThat(orders.count()).isEqualTo(beforeOrders); assertThat(payments.count()).isEqualTo(beforePayments);
    }
    @Test void insufficientServiceFundsKeepBookingUnpaidAndProductsInCart() throws Exception {
        var session=register(email()); addItem(session,3); product(session,1);
        var result=mvc.perform(post("/api/appointments").session(session).with(csrf()).contentType("application/json")
            .content(json.writeValueAsString(Map.of("scheduledAt",Instant.now().plusSeconds(86400).toString()))))
            .andExpect(status().isCreated()).andReturn();
        long id=json.readTree(result.getResponse().getContentAsString()).get("id").asLong();
        mvc.perform(get("/api/cart").session(session)).andExpect(jsonPath("$.productCount").value(1)).andExpect(jsonPath("$.serviceCount").value(0));
        mvc.perform(post("/api/appointments/"+id+"/payment").session(session).with(csrf())).andExpect(status().isPaymentRequired());
        mvc.perform(get("/api/auth/me").session(session)).andExpect(jsonPath("$.user.balance").value(10000));
        mvc.perform(get("/api/appointments").session(session)).andExpect(jsonPath("$[0].status").value("PENDING_PAYMENT"))
            .andExpect(jsonPath("$[0].payment.status").value("PENDING"));
    }
    @Test void exactBalanceAndInvalidCartSources() throws Exception {
        String email=email(); var session=register(email());
        for (String body : java.util.List.of("{\"quantity\":1}","{\"serviceId\":1,\"productId\":1,\"quantity\":1}","{\"productId\":1,\"quantity\":0}","{\"productId\":1,\"quantity\":100}"))
            mvc.perform(post("/api/cart/items").session(session).with(csrf()).contentType("application/json").content(body)).andExpect(status().isBadRequest());
        var exact=register(email); var user=users.findByEmail(email).orElseThrow(); user.balance=new java.math.BigDecimal("1490.00"); users.saveAndFlush(user);
        product(exact,1);
        mvc.perform(post("/api/orders").session(exact).with(csrf()).contentType("application/json")
            .content(json.writeValueAsString(Map.of("checkoutKey",UUID.randomUUID()))))
            .andExpect(status().isCreated()).andExpect(jsonPath("$.balance").value(0));
    }
}
