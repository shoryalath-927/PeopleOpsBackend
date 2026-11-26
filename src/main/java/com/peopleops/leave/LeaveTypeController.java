package com.peopleops.leave;

import com.peopleops.common.EntityNotFoundException;
import com.peopleops.config.ApiResponse;
import com.peopleops.security.AuthenticatedUser;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/leave-types")
@RequiredArgsConstructor
public class LeaveTypeController {

    private final LeaveTypeRepository leaveTypeRepository;

    public record CreateLeaveTypeRequest(
            @NotBlank String code,
            @NotBlank String name,
            @NotNull Integer annualQuota,
            @NotNull Integer maxConsecutiveDays,
            int carryForwardLimit,
            boolean allowedInProbation,
            Integer requiresDocumentAfterDays
    ) {}

    @GetMapping
    public ResponseEntity<ApiResponse<List<LeaveType>>> list(
            @AuthenticationPrincipal AuthenticatedUser user) {
        return ResponseEntity.ok(ApiResponse.ok(leaveTypeRepository.findByOrgId(user.orgId())));
    }

    @PostMapping
    @PreAuthorize("hasRole('HR_ADMIN')")
    public ResponseEntity<ApiResponse<LeaveType>> create(
            @Valid @RequestBody CreateLeaveTypeRequest req,
            @AuthenticationPrincipal AuthenticatedUser user) {
        if (leaveTypeRepository.existsByCodeAndOrgId(req.code(), user.orgId())) {
            throw new IllegalArgumentException("Leave type code already exists: " + req.code());
        }
        LeaveType lt = LeaveType.builder()
                .orgId(user.orgId()).code(req.code().toUpperCase()).name(req.name())
                .annualQuota(req.annualQuota()).maxConsecutiveDays(req.maxConsecutiveDays())
                .carryForwardLimit(req.carryForwardLimit()).allowedInProbation(req.allowedInProbation())
                .requiresDocumentAfterDays(req.requiresDocumentAfterDays())
                .build();
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.ok(leaveTypeRepository.save(lt), "Leave type created"));
    }

    @DeleteMapping("/{id}")
    @PreAuthorize("hasRole('HR_ADMIN')")
    public ResponseEntity<ApiResponse<Void>> delete(
            @PathVariable Long id,
            @AuthenticationPrincipal AuthenticatedUser user) {
        leaveTypeRepository.findByIdAndOrgId(id, user.orgId())
                .orElseThrow(() -> new EntityNotFoundException("LeaveType", id));
        leaveTypeRepository.deleteById(id);
        return ResponseEntity.ok(ApiResponse.ok(null, "Deleted"));
    }
}
