package com.peopleops.leave;

import com.peopleops.common.BaseEntity;
import jakarta.persistence.*;
import lombok.*;

@Entity
@Table(name = "leave_balance")
@Getter @Setter
@Builder @NoArgsConstructor @AllArgsConstructor
public class LeaveBalance extends BaseEntity {

    @Column(name = "org_id", nullable = false)
    private Long orgId;

    @Column(name = "employee_id", nullable = false)
    private Long employeeId;

    @Column(name = "leave_type_id", nullable = false)
    private Long leaveTypeId;

    @Column(nullable = false)
    private int year;

    @Column(nullable = false)
    private int allocated;

    /** Incremented only on APPROVE, not when a request is submitted. */
    @Column(nullable = false)
    private int used;

    @Column(name = "carried_forward", nullable = false)
    private int carriedForward;

    /** Total available = allocated + carriedForward - used */
    public int available() {
        return allocated + carriedForward - used;
    }
}
