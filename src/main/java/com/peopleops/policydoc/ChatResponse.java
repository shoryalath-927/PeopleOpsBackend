package com.peopleops.policydoc;

import java.util.List;

public record ChatResponse(
        String answer,
        List<String> sources
) {}
