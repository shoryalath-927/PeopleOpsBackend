package com.peopleops.leave;

import com.peopleops.common.BaseEntity;
import jakarta.persistence.*;
import lombok.*;

@Entity
@Table(name = "leave_type")
@Getter @Setter
@Builder @NoArgsConstructor @AllArgsConstructor
public class LeaveType extends BaseEntity {

    @Column(name = "org_id", nullable = false)
    private Long orgId;

    /** Values: CASUAL / SICK / EARNED — stored as VARCHAR, not DB ENUM, so orgs can add custom types later. */
    @Column(nullable = false, length = 20)
    private String code;

    @Column(nullable = false, length = 100)
    private String name;

    @Column(name = "annual_quota", nullable = false)
    private int annualQuota;

    @Column(name = "max_consecutive_days", nullable = false)
    private int maxConsecutiveDays;

    @Column(name = "carry_forward_limit", nullable = false)
    private int carryForwardLimit;

    @Column(name = "allowed_in_probation", nullable = false)
    private boolean allowedInProbation;

    @Column(name = "requires_document_after_days")
    private Integer requiresDocumentAfterDays;

    /** MALE / FEMALE / OTHER — null means available to all genders. */
    @Column(name = "applicable_gender", length = 10)
    private String applicableGender;
}
