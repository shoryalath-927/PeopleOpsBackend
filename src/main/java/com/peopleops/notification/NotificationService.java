package com.peopleops.notification;

import com.peopleops.employee.EmployeeRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Service
@RequiredArgsConstructor
@Slf4j
public class NotificationService {

    private final NotificationRepository repo;
    private final EmployeeRepository employeeRepository;

    public record NotificationDto(Long id, String type, String title, String body, String createdAt) {}

    /** Create a notification for a specific employee. */
    public void notify(Long employeeId, Long orgId, String type, String title, String body) {
        try {
            repo.save(Notification.builder()
                    .employeeId(employeeId).orgId(orgId)
                    .type(type).title(title).body(body).read(false)
                    .build());
        } catch (Exception e) {
            log.warn("Failed to save notification for employee {}: {}", employeeId, e.getMessage());
        }
    }

    /** Create a notification for every HR_ADMIN in the org, excluding the actor who triggered the event. */
    public void notifyHrAdmins(Long orgId, Long excludeEmployeeId, String type, String title, String body) {
        try {
            employeeRepository.findByOrgId(orgId).stream()
                    .filter(e -> "HR_ADMIN".equals(e.getRoleName())
                            && e.isActive()
                            && (excludeEmployeeId == null || !e.getId().equals(excludeEmployeeId)))
                    .forEach(e -> notify(e.getId(), orgId, type, title, body));
        } catch (Exception e) {
            log.warn("Failed to notify HR admins in org {}: {}", orgId, e.getMessage());
        }
    }

    /** Unread notifications for the given employee, newest first. */
    public List<NotificationDto> getUnread(Long employeeId) {
        return repo.findByEmployeeIdAndReadFalseOrderByCreatedAtDesc(employeeId)
                .stream()
                .map(n -> new NotificationDto(n.getId(), n.getType(), n.getTitle(), n.getBody(),
                        n.getCreatedAt() != null ? n.getCreatedAt().toString() : ""))
                .toList();
    }

    /** Mark all of this employee's unread notifications as read. */
    @Transactional
    public void markAllRead(Long employeeId) {
        repo.markAllRead(employeeId);
    }
}
