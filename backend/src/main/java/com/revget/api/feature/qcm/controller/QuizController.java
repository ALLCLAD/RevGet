package com.revget.api.feature.qcm.controller;

import com.revget.api.feature.qcm.dto.GenerateQuizRequestDto;
import com.revget.api.feature.qcm.dto.QuizAttemptResponseDto;
import com.revget.api.feature.qcm.dto.QuizResponseDto;
import com.revget.api.feature.qcm.dto.SubmitQuizAttemptRequestDto;
import com.revget.api.feature.qcm.service.QuizService;
import com.revget.api.feature.user.model.User;
import com.revget.api.feature.user.service.UserService;
import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/quizzes")
public class QuizController {

    private final QuizService quizService;
    private final UserService userService;

    public QuizController(QuizService quizService, UserService userService) {
        this.quizService = quizService;
        this.userService = userService;
    }

    @PostMapping("/generate")
    public ResponseEntity<QuizResponseDto> generateQuiz(
            @Valid @RequestBody GenerateQuizRequestDto request,
            @AuthenticationPrincipal Jwt jwt
    ) {
        User user = userService.processGoogleUser(jwt);
        QuizResponseDto response = quizService.generateAndSaveQuiz(request, user);
        return ResponseEntity.ok(response);
    }

    @GetMapping
    public ResponseEntity<List<QuizResponseDto>> getUserQuizzes(
            @AuthenticationPrincipal Jwt jwt
    ) {
        User user = userService.processGoogleUser(jwt);
        List<QuizResponseDto> response = quizService.getUserQuizzes(user);
        return ResponseEntity.ok(response);
    }

    @GetMapping("/{publicId}")
    public ResponseEntity<QuizResponseDto> getQuiz(
            @PathVariable UUID publicId,
            @AuthenticationPrincipal Jwt jwt
    ) {
        User user = userService.processGoogleUser(jwt);
        QuizResponseDto response = quizService.getQuizByPublicId(publicId, user);
        return ResponseEntity.ok(response);
    }

    @GetMapping("/by-document/{documentPublicId}")
    public ResponseEntity<QuizResponseDto> getQuizByDocument(
            @PathVariable UUID documentPublicId,
            @AuthenticationPrincipal Jwt jwt
    ) {
        User user = userService.processGoogleUser(jwt);
        QuizResponseDto response = quizService.getLatestQuizByDocument(documentPublicId, user);
        return ResponseEntity.ok(response);
    }

    @PostMapping("/{publicId}/attempts")
    public ResponseEntity<QuizAttemptResponseDto> submitAttempt(
            @PathVariable UUID publicId,
            @Valid @RequestBody SubmitQuizAttemptRequestDto request,
            @AuthenticationPrincipal Jwt jwt
    ) {
        User user = userService.processGoogleUser(jwt);
        QuizAttemptResponseDto response = quizService.submitQuizAttempt(publicId, request, user);
        return ResponseEntity.ok(response);
    }

    @GetMapping("/{publicId}/attempts")
    public ResponseEntity<List<QuizAttemptResponseDto>> getQuizAttempts(
            @PathVariable UUID publicId,
            @AuthenticationPrincipal Jwt jwt
    ) {
        User user = userService.processGoogleUser(jwt);
        List<QuizAttemptResponseDto> response = quizService.getQuizAttempts(publicId, user);
        return ResponseEntity.ok(response);
    }

    @GetMapping("/attempts/me")
    public ResponseEntity<List<QuizAttemptResponseDto>> getAllUserAttempts(
            @AuthenticationPrincipal Jwt jwt
    ) {
        User user = userService.processGoogleUser(jwt);
        List<QuizAttemptResponseDto> response = quizService.getUserAttempts(user);
        return ResponseEntity.ok(response);
    }
}
