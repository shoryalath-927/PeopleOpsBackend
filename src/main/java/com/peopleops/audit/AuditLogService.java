package com.peopleops.audit;

import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

@Service
@RequiredArgsConstructor
public class AuditLogService {

    private final AuditLogRepository auditLogRepository;

    public void log(Long orgId, Long actorId, String action, Long targetId,
                    String payloadJson, AuditLog.Outcome outcome, String reason) {
        auditLogRepository.save(AuditLog.builder()
                .orgId(orgId)
                .actorEmployeeId(actorId)
                .action(action)
                .targetEmployeeId(targetId)
                .payloadJson(payloadJson)
                .outcome(outcome)
                .reason(reason)
                .source(AuditLog.Source.API)
                .build());
    }
}
