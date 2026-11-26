package com.peopleops.Modules;

import com.peopleops.Roles.Module;
import com.peopleops.config.ApiResponse;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequiredArgsConstructor
@RequestMapping("/api/modules")
public class ModuleController {

    private final ModuleService moduleService;

    @GetMapping
//    @PreAuthorize("hasAnyAuthority('MODULES_READ','MODULES_WRITE')")
    public ResponseEntity<ApiResponse<List<Module>>> getAllModules() {
        return ResponseEntity.ok(ApiResponse.success(moduleService.getAllModules(), "Modules fetched successfully"));
    }
}
