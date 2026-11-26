package com.peopleops.ticket;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface SupportTicketRepository extends JpaRepository<SupportTicket, Long> {
    List<SupportTicket> findByOrgIdAndEmployeeIdOrderByCreatedAtDesc(Long orgId, Long employeeId);
    List<SupportTicket> findByOrgIdOrderByCreatedAtDesc(Long orgId);
    List<SupportTicket> findByOrgIdAndStatusOrderByCreatedAtDesc(Long orgId, SupportTicket.Status status);
}
