package com.peopleops.Modules;

import com.peopleops.Roles.Module;
import com.peopleops.Roles.ModuleRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

import java.util.List;


@Service
@RequiredArgsConstructor
public class ModuleService {
    private final ModuleRepository moduleRepository;
    public List<Module> getAllModules(){
        try {
            return moduleRepository.findAll();
        }catch (Exception e){
            e.printStackTrace();
            return null;
        }
    }
}
