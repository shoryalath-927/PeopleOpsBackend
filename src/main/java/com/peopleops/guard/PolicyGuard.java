package com.peopleops.guard;

import com.peopleops.leave.ApplyLeaveCommand;
import com.peopleops.security.AuthenticatedUser;

/**
 * Deterministic policy guard — every leave action passes through here before execution.
 *
 * <p><strong>Contract for Member 3:</strong>
 * <ul>
 *   <li>Implement this interface as {@code DefaultPolicyGuard} in this package.</li>
 *   <li>The default bean is registered via {@code @Component}.</li>
 *   <li>Use the constructor to inject repositories — no static state.</li>
 *   <li>Never throw exceptions; return {@link GuardResult#block} with a machine-readable code.</li>
 * </ul>
 *
 * <p>LeaveService calls this, then writes an {@code audit_log} row regardless of outcome.
 */
public interface PolicyGuard {

    /**
     * Checks whether {@code user} is allowed to apply for leave with the given command.
     *
     * @param user the authenticated employee (orgId and employeeId from JWT)
     * @param cmd  the leave application details
     * @return {@link GuardResult#allow()} or {@link GuardResult#block(String, String)}
     */
    GuardResult checkApplyLeave(AuthenticatedUser user, ApplyLeaveCommand cmd);
}
