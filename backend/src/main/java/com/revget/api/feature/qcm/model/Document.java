package com.revget.api.feature.qcm.model;

import com.revget.api.core.config.BaseAuditableEntity;
import com.revget.api.feature.user.model.User;
import com.revget.api.feature.qcm.model.DocumentCategory;
import jakarta.persistence.*;
import java.util.Objects;
import java.util.UUID;

@Entity
@Table(name = "documents", indexes = {
    @Index(name = "idx_documents_public_id", columnList = "public_id", unique = true),
    @Index(name = "idx_documents_owner_id", columnList = "owner_id")
})
public class Document extends BaseAuditableEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "public_id", nullable = false, updatable = false, unique = true)
    private UUID publicId = UUID.randomUUID();

    @Column(name = "file_name", nullable = false)
    private String fileName;

    @Column(name = "original_name", nullable = false)
    private String originalName;

    @Column(name = "title")
    private String title;

    @Column(name = "file_size", nullable = false)
    private Long fileSize;

    @Column(name = "mime_type", nullable = false)
    private String mimeType;

    @Column(name = "checksum_sha256", length = 64)
    private String checksumSha256;

    @Enumerated(EnumType.STRING)
    @Column(name = "status", nullable = false, length = 20)
    private DocumentStatus status = DocumentStatus.PENDING;

    @Column(name = "extracted_text", columnDefinition = "TEXT")
    private String extractedText;

    @Column(name = "summary", columnDefinition = "TEXT")
    private String summary;

    @Enumerated(EnumType.STRING)
    @Column(name = "detected_type", length = 60)
    private QcmSourceType detectedType = QcmSourceType.COURSE_MATERIAL;

    @Enumerated(EnumType.STRING)
    @Column(name = "user_category", length = 30)
    private DocumentCategory userCategory = DocumentCategory.COURSE_MATERIAL;

    @Column(name = "detected_question_count")
    private Integer detectedQuestionCount = 0;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "owner_id", nullable = false)
    private User owner;

    public DocumentCategory getUserCategory() {
        return userCategory;
    }

    public void setUserCategory(DocumentCategory userCategory) {
        this.userCategory = userCategory;
    }

    public Document(String fileName, String originalName, Long fileSize, String mimeType, String checksumSha256, User owner) {
        this.fileName = fileName;
        this.originalName = originalName;
        this.fileSize = fileSize;
        this.mimeType = mimeType;
        this.checksumSha256 = checksumSha256;
        this.owner = owner;
        this.status = DocumentStatus.PENDING;
    }

    public Long getId() {
        return id;
    }

    public UUID getPublicId() {
        return publicId;
    }

    public String getFileName() {
        return fileName;
    }

    public void setFileName(String fileName) {
        this.fileName = fileName;
    }

    public String getOriginalName() {
        return originalName;
    }

    public void setOriginalName(String originalName) {
        this.originalName = originalName;
    }

    public static String cleanDocumentName(String raw) {
        if (raw == null || raw.isBlank()) {
            return "Document de cours";
        }
        // Supprime tout préfixe technique UUID ou hash (ex: 02cda61e-0157-4301-a08c-5baeaec1e2d9_ ou n'importe quel hexadécimal avec séparateur)
        String cleaned = raw.replaceAll("^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}[_-]*", "")
                            .replaceAll("^[0-9a-zA-Z]{16,}[_-]+", "");
        return cleaned.trim().isEmpty() ? "Document de cours" : cleaned.trim();
    }

    public String getTitle() {
        String base = (title != null && !title.isBlank()) ? title : (originalName != null ? originalName : "Document");
        return cleanDocumentName(base);
    }

    public void setTitle(String title) {
        this.title = title != null ? cleanDocumentName(title) : null;
    }

    public Long getFileSize() {
        return fileSize;
    }

    public void setFileSize(Long fileSize) {
        this.fileSize = fileSize;
    }

    public String getMimeType() {
        return mimeType;
    }

    public void setMimeType(String mimeType) {
        this.mimeType = mimeType;
    }

    public String getChecksumSha256() {
        return checksumSha256;
    }

    public void setChecksumSha256(String checksumSha256) {
        this.checksumSha256 = checksumSha256;
    }

    public DocumentStatus getStatus() {
        return status;
    }

    public void setStatus(DocumentStatus status) {
        this.status = status;
    }

    public String getExtractedText() {
        return extractedText;
    }

    public void setExtractedText(String extractedText) {
        this.extractedText = extractedText;
    }

    public String getSummary() {
        return summary;
    }

    public void setSummary(String summary) {
        this.summary = summary;
    }

    public QcmSourceType getDetectedType() {
        return detectedType != null ? detectedType : QcmSourceType.COURSE_MATERIAL;
    }

    public void setDetectedType(QcmSourceType detectedType) {
        this.detectedType = detectedType;
    }

    public Integer getDetectedQuestionCount() {
        return detectedQuestionCount != null ? detectedQuestionCount : 0;
    }

    public void setDetectedQuestionCount(Integer detectedQuestionCount) {
        this.detectedQuestionCount = detectedQuestionCount != null ? Math.max(0, detectedQuestionCount) : 0;
    }

    public User getOwner() {
        return owner;
    }

    public void setOwner(User owner) {
        this.owner = owner;
    }

    @Override
    public boolean equals(Object o) {
        if (this == o) return true;
        if (!(o instanceof Document document)) return false;
        return Objects.equals(publicId, document.publicId);
    }

    @Override
    public int hashCode() {
        return Objects.hash(publicId);
    }
}
