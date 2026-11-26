package com.peopleops.audit;

import com.peopleops.config.ApiResponse;
import com.peopleops.employee.EmployeeRepository;
import com.peopleops.security.AuthenticatedUser;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

@RestController
@RequestMapping("/api/audit")
@RequiredArgsConstructor
public class AuditLogController {

    private final AuditLogRepository auditLogRepository;
    private final EmployeeRepository employeeRepository;

    public record AuditLogDto(
            Long id,
            String createdAt,
            Long actorId,
            String actorName,
            String action,
            Long targetId,
            String targetName,
            String outcome,
            String source,
            String reason
    ) {}

    @GetMapping
    @PreAuthorize("hasRole('HR_ADMIN')")
    public ResponseEntity<ApiResponse<List<AuditLogDto>>> list(
            @AuthenticationPrincipal AuthenticatedUser user) {

        List<AuditLog> logs = auditLogRepository.findByOrgIdOrderByCreatedAtDesc(user.orgId());

        Map<Long, String> nameById = employeeRepository.findByOrgId(user.orgId())
                .stream().collect(Collectors.toMap(e -> e.getId(), e -> e.getName()));

        List<AuditLogDto> dtos = logs.stream().map(l -> new AuditLogDto(
                l.getId(),
                l.getCreatedAt() != null ? l.getCreatedAt().toString() : "",
                l.getActorEmployeeId(),
                nameById.getOrDefault(l.getActorEmployeeId(), "Employee #" + l.getActorEmployeeId()),
                l.getAction(),
                l.getTargetEmployeeId(),
                l.getTargetEmployeeId() != null
                        ? nameById.getOrDefault(l.getTargetEmployeeId(), "Employee #" + l.getTargetEmployeeId())
                        : null,
                l.getOutcome() != null ? l.getOutcome().name() : null,
                l.getSource() != null ? l.getSource().name() : null,
                l.getReason()
        )).toList();

        return ResponseEntity.ok(ApiResponse.ok(dtos));
    }
}
