package ru.nekoplush;

import com.fasterxml.jackson.databind.ObjectMapper;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.web.filter.OncePerRequestFilter;
import java.io.IOException;
import java.util.HashMap;
import java.util.Map;

final class AuthThrottle extends OncePerRequestFilter {
    private record Attempts(int count, long expires) {}
    private final Map<String,Attempts> attempts = new HashMap<>();
    private final ObjectMapper json;
    AuthThrottle(ObjectMapper json) { this.json=json; }
    @Override protected boolean shouldNotFilter(HttpServletRequest request) {
        return !request.getMethod().equals("POST") || !(request.getServletPath().equals("/api/auth/login") || request.getServletPath().equals("/api/auth/register"));
    }
    private synchronized boolean permitted(String address) {
        long now=System.currentTimeMillis();
        attempts.entrySet().removeIf(entry -> entry.getValue().expires()<=now);
        var old=attempts.get(address);
        if (old==null && attempts.size()>=4096) return false;
        var next=new Attempts(old==null ? 1 : old.count()+1,old==null ? now+900_000 : old.expires());
        attempts.put(address,next); return next.count()<=30;
    }
    @Override protected void doFilterInternal(HttpServletRequest req,HttpServletResponse res,FilterChain chain) throws ServletException,IOException {
        if (!permitted(req.getRemoteAddr())) {
            res.setStatus(429); res.setHeader("Retry-After","900"); res.setContentType("application/json;charset=UTF-8");
            json.writeValue(res.getWriter(),Map.of("error","Слишком много попыток. Попробуйте через 15 минут."));
            return;
        }
        chain.doFilter(req,res);
    }
}
