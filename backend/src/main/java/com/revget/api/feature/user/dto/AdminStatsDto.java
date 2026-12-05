package com.revget.api.feature.user.dto;

import java.util.List;

public record AdminStatsDto(
    long totalUsers,
    long totalDocuments,
    long totalQuizzes,
    long totalQuestions,
    long totalAttempts,
    List<String> groqModels,
    List<String> geminiModels
) {}
