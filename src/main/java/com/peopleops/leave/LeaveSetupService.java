package com.peopleops.leave;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.util.List;

@Service
@RequiredArgsConstructor
@Slf4j
public class LeaveSetupService {

    private final LeaveTypeRepository leaveTypeRepository;
    private final LeaveBalanceRepository leaveBalanceRepository;

    @Transactional
    public void setupDefaultLeaveTypes(Long orgId) {
        if (!leaveTypeRepository.findByOrgId(orgId).isEmpty()) return;

        List<LeaveType> defaults = List.of(
            build(orgId, "CASUAL",     "Casual Leave",       12,  3,   0,  false, null),
            build(orgId, "SICK",       "Sick Leave",         12,  5,   0,  true,  2),
            build(orgId, "EARNED",     "Earned Leave",       15,  10,  30, false, null),
            build(orgId, "COMP_OFF",   "Compensatory Off",   10,  5,   0,  true,  null),
            build(orgId, "MATERNITY",  "Maternity Leave",    180, 180, 0,  false, 1),
            build(orgId, "PATERNITY",  "Paternity Leave",    15,  15,  0,  false, null),
            build(orgId, "BEREAVEMENT","Bereavement Leave",  5,   5,   0,  true,  1),
            build(orgId, "PERSONAL",   "Personal Leave",     3,   2,   0,  false, null)
        );
        leaveTypeRepository.saveAll(defaults);
        log.info("Created {} default leave types for org {}", defaults.size(), orgId);
    }

    @Transactional
    public void setupLeaveBalances(Long orgId, Long employeeId) {
        int year = LocalDate.now().getYear();
        List<LeaveType> types = leaveTypeRepository.findByOrgId(orgId);
        List<LeaveBalance> existing = leaveBalanceRepository
                .findByOrgIdAndEmployeeIdAndYear(orgId, employeeId, year);

        types.stream()
            .filter(t -> existing.stream().noneMatch(b -> b.getLeaveTypeId().equals(t.getId())))
            .forEach(t -> leaveBalanceRepository.save(LeaveBalance.builder()
                .orgId(orgId).employeeId(employeeId).leaveTypeId(t.getId())
                .year(year).allocated(t.getAnnualQuota()).used(0).carriedForward(0)
                .build()));

        log.info("Created leave balances for employee {} in org {}", employeeId, orgId);
    }

    private LeaveType build(Long orgId, String code, String name, int quota,
                            int maxDays, int carryForward, boolean probation, Integer docAfterDays) {
        return LeaveType.builder()
                .orgId(orgId).code(code).name(name)
                .annualQuota(quota).maxConsecutiveDays(maxDays)
                .carryForwardLimit(carryForward).allowedInProbation(probation)
                .requiresDocumentAfterDays(docAfterDays)
                .build();
    }
}
