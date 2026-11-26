package com.peopleops.chat;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.domain.Pageable;

import java.util.List;

public interface ChatSessionRepository extends JpaRepository<ChatSession, String> {
    List<ChatSession> findByEmployeeIdOrderByUpdatedAtDesc(Long employeeId, Pageable pageable);
}
