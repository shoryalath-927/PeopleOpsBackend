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

import java.time.LocalDate;
import java.util.List;

@RestController
@RequestMapping("/api/holidays")
@RequiredArgsConstructor
public class HolidayController {

    private final HolidayRepository holidayRepository;

    public record CreateHolidayRequest(
            @NotNull LocalDate date,
            @NotBlank String name
    ) {}

    @GetMapping
    public ResponseEntity<ApiResponse<List<Holiday>>> list(
            @AuthenticationPrincipal AuthenticatedUser user) {
        return ResponseEntity.ok(ApiResponse.ok(holidayRepository.findByOrgIdOrderByDateAsc(user.orgId())));
    }

    @PostMapping
    @PreAuthorize("hasRole('HR_ADMIN')")
    public ResponseEntity<ApiResponse<Holiday>> create(
            @Valid @RequestBody CreateHolidayRequest req,
            @AuthenticationPrincipal AuthenticatedUser user) {
        Holiday h = Holiday.builder()
                .orgId(user.orgId()).date(req.date()).name(req.name()).build();
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.ok(holidayRepository.save(h), "Holiday created"));
    }

    @DeleteMapping("/{id}")
    @PreAuthorize("hasRole('HR_ADMIN')")
    public ResponseEntity<ApiResponse<Void>> delete(
            @PathVariable Long id,
            @AuthenticationPrincipal AuthenticatedUser user) {
        Holiday h = holidayRepository.findById(id)
                .filter(holiday -> holiday.getOrgId().equals(user.orgId()))
                .orElseThrow(() -> new EntityNotFoundException("Holiday", id));
        holidayRepository.deleteById(h.getId());
        return ResponseEntity.ok(ApiResponse.ok(null, "Deleted"));
    }
}
