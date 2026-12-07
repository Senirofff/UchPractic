package ru.nekoplush;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import org.springframework.http.HttpStatus;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.web.context.SecurityContextRepository;
import org.springframework.security.web.csrf.CsrfToken;
import org.springframework.transaction.support.TransactionTemplate;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;
import java.nio.charset.StandardCharsets;
import java.security.Principal;
import java.util.*;

@RestController @RequestMapping("/api/auth")
public class AuthController {
    private final Users users;
    private final Roles roles;
    private final PasswordEncoder encoder;
    private final SecurityContextRepository contexts;
    private final TransactionTemplate transactions;
    private final String dummyHash;
    public AuthController(Users users, Roles roles, PasswordEncoder encoder, SecurityContextRepository contexts, TransactionTemplate transactions) {
        this.users=users; this.roles=roles; this.encoder=encoder; this.contexts=contexts; this.transactions=transactions;
        this.dummyHash=encoder.encode(UUID.randomUUID().toString());
    }
    record Register(
        @NotBlank(message="Введите никнейм.") @Size(min=2,max=60,message="Никнейм: от 2 до 60 символов.") String nickname,
        @NotBlank(message="Введите email.") @Email(message="Введите корректный email.") @Size(max=254,message="Email слишком длинный.") String email,
        @NotBlank(message="Введите пароль.") @Size(min=8,max=72,message="Пароль: от 8 до 72 символов.") String password) {}
    record Login(
        @NotBlank(message="Введите email.") @Email(message="Введите корректный email.") @Size(max=254) String email,
        @NotBlank(message="Введите пароль.") @Size(max=72) String password) {}
    record PublicUser(Long id, String nickname, String email, String role, java.math.BigDecimal balance) {}
    @GetMapping("/csrf") Map<String,String> csrf(CsrfToken token) { return Map.of("token",token.getToken(),"headerName",token.getHeaderName()); }
    @GetMapping("/me") Map<String,Object> me(Principal principal) {
        var result = new HashMap<String,Object>();
        result.put("user", principal == null ? null : publicUser(current(principal)));
        return result;
    }
    @PostMapping("/register") @ResponseStatus(HttpStatus.CREATED)
    Map<String,PublicUser> register(@Valid @RequestBody Register body, HttpServletRequest req, HttpServletResponse res) {
        String nickname=body.nickname().strip();
        if (nickname.length()<2) throw new ResponseStatusException(HttpStatus.BAD_REQUEST,"Никнейм: от 2 до 60 символов.");
        validatePassword(body.password());
        String email=body.email().strip().toLowerCase(Locale.ROOT);
        if (users.findByEmail(email).isPresent()) throw new ResponseStatusException(HttpStatus.CONFLICT,"Эта почта уже зарегистрирована. Войдите в аккаунт.");
        String hash=encoder.encode(body.password());
        var user=transactions.execute(status -> {
            var value=new Model.User(); value.nickname=nickname; value.email=email; value.passwordHash=hash;
            value.roleId=roles.findByName("USER").orElseThrow().id;
            return users.saveAndFlush(value);
        });
        startSession(user,req,res);
        return Map.of("user",publicUser(user));
    }
    @PostMapping("/login") Map<String,PublicUser> login(@Valid @RequestBody Login body, HttpServletRequest req, HttpServletResponse res) {
        validatePassword(body.password());
        var user=users.findByEmail(body.email().strip().toLowerCase(Locale.ROOT)).orElse(null);
        boolean matches=encoder.matches(body.password(),user==null ? dummyHash : user.passwordHash);
        if (user==null || !matches) throw new ResponseStatusException(HttpStatus.UNAUTHORIZED,"Неверная почта или пароль.");
        startSession(user,req,res);
        return Map.of("user",publicUser(user));
    }
    private void validatePassword(String password) {
        if (password.getBytes(StandardCharsets.UTF_8).length>72)
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,"Пароль должен занимать не более 72 байт UTF-8. Сократите его.");
    }
    private void startSession(Model.User user, HttpServletRequest req, HttpServletResponse res) {
        req.getSession(); req.changeSessionId();
        var context=SecurityContextHolder.createEmptyContext();
        var role=roles.findById(user.roleId).orElseThrow().name;
        context.setAuthentication(UsernamePasswordAuthenticationToken.authenticated(user.id.toString(),null,List.of(new SimpleGrantedAuthority("ROLE_"+role))));
        SecurityContextHolder.setContext(context); contexts.saveContext(context,req,res);
    }
    private PublicUser publicUser(Model.User user) { return new PublicUser(user.id,user.nickname,user.email,roles.findById(user.roleId).orElseThrow().name,user.balance); }
    private Model.User current(Principal principal) { return users.findById(Long.valueOf(principal.getName())).orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED,"Войдите повторно.")); }
}
