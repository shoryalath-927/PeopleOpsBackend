package com.peopleops.common;

import lombok.Getter;

@Getter
public class PolicyViolationException extends RuntimeException {

    private final String policyCode;

    public PolicyViolationException(String policyCode, String message) {
        super(message);
        this.policyCode = policyCode;
    }
}
