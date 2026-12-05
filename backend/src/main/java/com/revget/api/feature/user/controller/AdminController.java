package com.revget.api.feature.user.controller;

import com.revget.api.feature.qcm.repository.DocumentRepository;
import com.revget.api.feature.qcm.repository.QuizAttemptRepository;
import com.revget.api.feature.qcm.repository.QuizRepository;
import com.revget.api.feature.qcm.service.DynamicAiModelService;
import com.revget.api.feature.user.dto.AdminStatsDto;
import com.revget.api.feature.user.model.Role;
import com.revget.api.feature.user.model.User;
import com.revget.api.feature.user.repository.UserRepository;
import com.revget.api.feature.user.service.UserService;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/api/admin")
public class AdminController {

    private final UserRepository userRepository;
    private final DocumentRepository documentRepository;
    private final QuizRepository quizRepository;
    private final QuizAttemptRepository quizAttemptRepository;
    private final DynamicAiModelService dynamicAiModelService;
    private final UserService userService;

    public AdminController(
            UserRepository userRepository,
            DocumentRepository documentRepository,
            QuizRepository quizRepository,
            QuizAttemptRepository quizAttemptRepository,
            DynamicAiModelService dynamicAiModelService,
            UserService userService
    ) {
        this.userRepository = userRepository;
        this.documentRepository = documentRepository;
        this.quizRepository = quizRepository;
        this.quizAttemptRepository = quizAttemptRepository;
        this.dynamicAiModelService = dynamicAiModelService;
        this.userService = userService;
    }

    @GetMapping("/stats")
    public ResponseEntity<AdminStatsDto> getAdminStats(@AuthenticationPrincipal Jwt jwt) {
        User user = userService.processGoogleUser(jwt);
        if (user.getRole() != Role.ADMIN) {
            throw new AccessDeniedException("Accès réservé aux administrateurs de la plateforme.");
        }

        long totalUsers = userRepository.count();
        long totalDocs = documentRepository.count();
        long totalQuizzes = quizRepository.count();
        long totalAttempts = quizAttemptRepository.count();

        long totalQuestions = quizRepository.findAll().stream()
                .mapToLong(q -> q.getQuestions().size())
                .sum();

        List<String> groq = dynamicAiModelService.getAvailableGroqModels();
        List<String> gemini = dynamicAiModelService.getAvailableGeminiModels();

        return ResponseEntity.ok(new AdminStatsDto(
                totalUsers,
                totalDocs,
                totalQuizzes,
                totalQuestions,
                totalAttempts,
                groq,
                gemini
        ));
    }
}
