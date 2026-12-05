package com.revget.api.feature.qcm.dto;

import com.revget.api.feature.qcm.model.DifficultyLevel;
import com.revget.api.feature.qcm.model.QcmSourceType;
import com.revget.api.feature.qcm.model.Quiz;
import com.revget.api.feature.qcm.model.QuizMode;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

public record QuizResponseDto(
    UUID publicId,
    String title,
    String description,
    String subject,
    DifficultyLevel difficulty,
    QuizMode mode,
    QcmSourceType sourceType,
    Integer sessionDurationMinutes,
    UUID documentPublicId,
    int questionsCount,
    List<QuestionResponseDto> questions,
    Instant createdAt
) {
    public static QuizResponseDto fromEntity(Quiz quiz) {
        List<QuestionResponseDto> questionDtos = quiz.getQuestions().stream()
            .map(QuestionResponseDto::fromEntity)
            .toList();
        UUID docId = quiz.getDocument() != null ? quiz.getDocument().getPublicId() : null;
        return new QuizResponseDto(
            quiz.getPublicId(),
            quiz.getTitle(),
            quiz.getDescription(),
            quiz.getSubject(),
            quiz.getDifficulty(),
            quiz.getMode(),
            quiz.getSourceType(),
            quiz.getSessionDurationMinutes(),
            docId,
            questionDtos.size(),
            questionDtos,
            quiz.getCreatedAt()
        );
    }
}
