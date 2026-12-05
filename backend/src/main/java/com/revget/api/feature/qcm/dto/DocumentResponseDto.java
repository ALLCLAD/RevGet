package com.revget.api.feature.qcm.dto;

import com.revget.api.feature.qcm.model.Document;
import com.revget.api.feature.qcm.model.DocumentStatus;
import com.revget.api.feature.qcm.model.DocumentCategory;
import com.revget.api.feature.qcm.model.QcmSourceType;

import java.time.Instant;
import java.util.UUID;

public record DocumentResponseDto(
    UUID publicId,
    String title,
    String originalName,
    Long fileSize,
    String mimeType,
    DocumentStatus status,
    String summary,
    boolean hasQuiz,
    UUID quizPublicId,
    int questionCount,
    DocumentCategory userCategory,
    QcmSourceType detectedType,
    int detectedQuestionCount,
    Instant createdAt
) {
    public static DocumentResponseDto fromEntity(Document doc) {
        return fromEntity(doc, false, null, 0);
    }

    public static DocumentResponseDto fromEntity(Document doc, boolean hasQuiz, UUID quizPublicId, int questionCount) {
        String cleanTitle = Document.cleanDocumentName(doc.getTitle());
        String cleanOriginalName = Document.cleanDocumentName(doc.getOriginalName());

        return new DocumentResponseDto(
            doc.getPublicId(),
            cleanTitle,
            cleanOriginalName,
            doc.getFileSize(),
            doc.getMimeType(),
            doc.getStatus(),
            doc.getSummary(),
            hasQuiz,
            quizPublicId,
            questionCount,
            doc.getUserCategory(),
            doc.getDetectedType() != null ? doc.getDetectedType() : QcmSourceType.COURSE_MATERIAL,
            doc.getDetectedQuestionCount() != null ? doc.getDetectedQuestionCount() : 0,
            doc.getCreatedAt()
        );
    }
}
