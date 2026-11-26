package com.peopleops.security;

import com.peopleops.Roles.RoleModuleMappingRepository;
import com.peopleops.employee.Employee;
import io.jsonwebtoken.Claims;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.security.Keys;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import javax.crypto.SecretKey;
import java.nio.charset.StandardCharsets;
import java.util.Date;
import java.util.List;

@Service
@Slf4j
public class JwtService {

    private final SecretKey signingKey;
    private final long expirationMs;
    private final RoleModuleMappingRepository roleModuleMappingRepository;

    public JwtService(
            @Value("${jwt.secret}") String secret,
            @Value("${jwt.expiration-ms}") long expirationMs,
            RoleModuleMappingRepository roleModuleMappingRepository) {
        this.signingKey = Keys.hmacShaKeyFor(secret.getBytes(StandardCharsets.UTF_8));
        this.expirationMs = expirationMs;
        this.roleModuleMappingRepository = roleModuleMappingRepository;
    }

    public String generateToken(Employee employee) {
        List<String> permissions = loadPermissions(employee);
        return Jwts.builder()
                .subject(employee.getEmail())
                .claim("employeeId", employee.getId())
                .claim("orgId", employee.getOrgId())
                .claim("roleId", employee.getRole() != null ? employee.getRole().getId() : null)
                .claim("roleName", employee.getRoleName())
                .claim("permissions", permissions)
                .issuedAt(new Date())
                .expiration(new Date(System.currentTimeMillis() + expirationMs))
                .signWith(signingKey)
                .compact();
    }

    public AuthenticatedUser parseToken(String token) {
        Claims claims = Jwts.parser()
                .verifyWith(signingKey)
                .build()
                .parseSignedClaims(token)
                .getPayload();

        @SuppressWarnings("unchecked")
        List<String> permissions = claims.get("permissions", List.class);

        return new AuthenticatedUser(
                claims.get("employeeId", Long.class),
                claims.get("orgId", Long.class),
                claims.getSubject(),
                claims.get("roleId", Long.class),
                claims.get("roleName", String.class),
                permissions != null ? permissions : List.of()
        );
    }

    private List<String> loadPermissions(Employee employee) {
        if (employee.getRole() == null) return List.of();
        try {
            return roleModuleMappingRepository
                    .findByRoleId(employee.getRole().getId())
                    .stream()
                    .map(m -> m.getModule() != null ? m.getModule().getName() + ":" + m.getPrivilege().name() : null)
                    .toList();
        } catch (Exception e) {
            log.warn("Could not load permissions for role {}: {}", employee.getRole().getId(), e.getMessage());
            return List.of();
        }
    }
}
