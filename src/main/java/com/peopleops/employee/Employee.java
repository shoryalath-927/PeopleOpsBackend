package com.peopleops.employee;

import com.peopleops.Roles.Role;
import com.peopleops.common.BaseEntity;
import jakarta.persistence.*;
import lombok.*;

import java.time.LocalDate;

@Entity
@Table(name = "employee")
@Getter @Setter
@Builder @NoArgsConstructor @AllArgsConstructor
public class Employee extends BaseEntity {

    @Column(name = "org_id", nullable = false)
    private Long orgId;

    @Column(name = "emp_code", nullable = false, length = 50)
    private String empCode;

    @Column(nullable = false, length = 200)
    private String name;

    @Column(nullable = false, length = 255)
    private String email;

    @Column(name = "password_hash", nullable = false, length = 255)
    private String passwordHash;

    @ManyToOne(fetch = FetchType.EAGER)
    @JoinColumn(name = "role_id", nullable = false)
    private Role role;

    @Column(name = "manager_id")
    private Long managerId;

    @Column(length = 100)
    private String department;

    @Column(name = "joining_date", nullable = false)
    private LocalDate joiningDate;

    @Column(name = "probation_end_date")
    private LocalDate probationEndDate;

    @Column(nullable = false)
    private boolean active = true;

    @Column(name = "profile_image_url", length = 500)
    private String profileImageUrl;

    /** MALE / FEMALE / OTHER — nullable; used to gate gender-restricted leave types. */
    @Column(length = 10)
    private String gender;

    public boolean isOnProbation() {
        return probationEndDate != null && LocalDate.now().isBefore(probationEndDate);
    }

    public String getRoleName() {
        return role != null ? role.getRoleName() : null;
    }
}
