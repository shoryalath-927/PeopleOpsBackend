package com.peopleops.leave;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.LocalDate;
import java.util.List;
import java.util.Set;

public interface HolidayRepository extends JpaRepository<Holiday, Long> {
    List<Holiday> findByOrgIdOrderByDateAsc(Long orgId);

    @Query("SELECT h.date FROM Holiday h WHERE h.orgId = :orgId AND h.date BETWEEN :from AND :to")
    Set<LocalDate> findDatesByOrgIdAndDateBetween(@Param("orgId") Long orgId,
                                                   @Param("from") LocalDate from,
                                                   @Param("to") LocalDate to);
}
