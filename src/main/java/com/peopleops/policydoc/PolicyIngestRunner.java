package com.peopleops.policydoc;

import com.peopleops.employee.EmployeeRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.stereotype.Component;

@Component
@RequiredArgsConstructor
@Slf4j
public class PolicyIngestRunner implements ApplicationRunner {

    private final PolicyChunkRepository chunkRepo;
    private final RagService ragService;
    private final EmployeeRepository employeeRepository;

    @Override
    public void run(ApplicationArguments args) {
        // Auto-ingest for all orgs that have no chunks yet
        employeeRepository.findAll().stream()
                .map(e -> e.getOrgId())
                .distinct()
                .forEach(orgId -> {
                    long count = chunkRepo.findByOrgId(orgId).size();
                    if (count == 0) {
                        log.info("Auto-ingesting policy handbook for org {}", orgId);
                        // Find first HR_ADMIN employee as uploader
                        employeeRepository.findByOrgId(orgId).stream()
                                .filter(e -> "HR_ADMIN".equals(e.getRoleName()))
                                .findFirst()
                                .ifPresent(hr -> {
                                    try {
                                        ragService.ingestHandbook(orgId, hr.getId());
                                    } catch (Exception ex) {
                                        log.warn("Auto-ingest failed for org {}: {}", orgId, ex.getMessage());
                                    }
                                });
                    }
                });
    }
}
