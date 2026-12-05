package com.revget.api.feature.qcm.service;

import com.revget.api.core.exception.ResourceNotFoundException;
import com.revget.api.feature.qcm.dto.DocumentResponseDto;
import com.revget.api.feature.qcm.model.Document;
import com.revget.api.feature.qcm.model.DocumentStatus;
import com.revget.api.feature.qcm.model.DocumentCategory;
import com.revget.api.feature.qcm.model.QcmSourceType;
import com.revget.api.feature.qcm.repository.DocumentRepository;
import com.revget.api.feature.user.model.User;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Service
public class DocumentService {

    private static final Logger log = LoggerFactory.getLogger(DocumentService.class);

    private final DocumentRepository documentRepository;
    private final DocumentParsingService documentParsingService;
    private final com.revget.api.feature.qcm.repository.QuizRepository quizRepository;
    private final com.revget.api.feature.qcm.repository.QuizAttemptRepository quizAttemptRepository;

    public DocumentService(
        DocumentRepository documentRepository,
        DocumentParsingService documentParsingService,
        com.revget.api.feature.qcm.repository.QuizRepository quizRepository,
        com.revget.api.feature.qcm.repository.QuizAttemptRepository quizAttemptRepository
    ) {
        this.documentRepository = documentRepository;
        this.documentParsingService = documentParsingService;
        this.quizRepository = quizRepository;
        this.quizAttemptRepository = quizAttemptRepository;
    }

    @Transactional
    public DocumentResponseDto uploadAndParseDocument(MultipartFile file, String category, User user) {
        if (file.isEmpty()) {
            throw new IllegalArgumentException("Le fichier envoyé est vide.");
        }

        try {
            byte[] bytes = file.getBytes();
            String checksum = documentParsingService.calculateChecksumSha256(bytes);

            // Vérification si ce même fichier a déjà été importé par cet utilisateur
            if (checksum != null) {
                Optional<Document> existing = documentRepository.findByOwnerAndChecksumSha256(user, checksum);
                if (existing.isPresent()) {
                    log.info("Document déjà existant pour l'utilisateur {} (ID: {})", user.getEmail(), existing.get().getPublicId());
                    return DocumentResponseDto.fromEntity(existing.get());
                }
            }

            // Extraction du texte
            String extractedText = documentParsingService.extractText(file);

            // Détection automatique de la nature du document et du nombre de QCMs existants
            DocumentParsingService.DocumentNatureDetection detection = documentParsingService.detectDocumentNature(extractedText);

            String rawOriginalName = file.getOriginalFilename() != null ? file.getOriginalFilename() : "document";
            String originalName = Document.cleanDocumentName(rawOriginalName);
            String storedFileName = UUID.randomUUID() + "_" + originalName;

            Document document = new Document(
                storedFileName,
                originalName,
                file.getSize(),
                file.getContentType() != null ? file.getContentType() : "application/octet-stream",
                checksum,
                user
            );

            // Set category if provided
            if (category != null && !category.isBlank()) {
                try {
                    DocumentCategory cat = DocumentCategory.valueOf(category);
                    document.setUserCategory(cat);
                } catch (IllegalArgumentException e) {
                    log.warn("Invalid document category '{}' supplied, ignoring.", category);
                }
            }

            document.setExtractedText(extractedText);
            document.setStatus(DocumentStatus.PARSED);
            document.setDetectedType(detection.detectedType());
            document.setDetectedQuestionCount(detection.questionCount());

            // Génération d'un résumé court (les 300 premiers caractères)
            if (extractedText != null && !extractedText.isBlank()) {
                String summaryPreview = extractedText.length() > 300
                    ? extractedText.substring(0, 300).trim() + "..."
                    : extractedText;
                document.setSummary(summaryPreview);
            }

            // Nettoyage du nom d'origine pour en faire un titre lisible par défaut (enlève l'extension)
            String cleanTitle = originalName.replaceFirst("[.][^.]+$", "").trim();
            document.setTitle(cleanTitle.isBlank() ? originalName : cleanTitle);

            Document saved = documentRepository.save(document);
            log.info("Document '{}' extrait avec succès ({} caractères) pour l'utilisateur {}",
                originalName, extractedText != null ? extractedText.length() : 0, user.getEmail());

            return mapToDto(saved);
        } catch (Exception e) {
            log.error("Échec de l'upload ou parsing du fichier", e);
            throw new RuntimeException("Erreur de traitement du document : " + e.getMessage(), e);
        }
    }

    @Transactional(readOnly = true)
    public List<DocumentResponseDto> getUserDocuments(User user) {
        return documentRepository.findByOwnerOrderByCreatedAtDesc(user).stream()
            .map(this::mapToDto)
            .toList();
    }

    @Transactional(readOnly = true)
    public Document getDocumentByPublicId(UUID publicId, User user) {
        return documentRepository.findByPublicId(publicId)
            .filter(doc -> doc.getOwner().getId().equals(user.getId()))
            .orElseThrow(() -> new ResourceNotFoundException("Document introuvable avec l'identifiant : " + publicId));
    }

    @Transactional
    public DocumentResponseDto updateDocumentCategory(UUID publicId, DocumentCategory category, User user) {
        Document doc = getDocumentByPublicId(publicId, user);
        if (category != null) {
            doc.setUserCategory(category);
            Document saved = documentRepository.save(doc);
            return mapToDto(saved);
        }
        return mapToDto(doc);
    }

    @Transactional
    public DocumentResponseDto updateDocumentTitle(UUID publicId, String newTitle, User user) {
        Document doc = getDocumentByPublicId(publicId, user);
        if (newTitle != null && !newTitle.isBlank()) {
            doc.setTitle(newTitle.trim());
            Document saved = documentRepository.save(doc);
            return mapToDto(saved);
        }
        return mapToDto(doc);
    }

    @Transactional
    public void deleteDocument(UUID publicId, User user) {
        Document doc = getDocumentByPublicId(publicId, user);
        List<com.revget.api.feature.qcm.model.Quiz> quizzes = quizRepository.findByDocumentOrderByCreatedAtDesc(doc);
        for (com.revget.api.feature.qcm.model.Quiz q : quizzes) {
            quizAttemptRepository.deleteByQuiz(q);
            quizRepository.delete(q);
        }
        documentRepository.delete(doc);
        log.info("Document {} et ses {} quiz supprimés pour {}", publicId, quizzes.size(), user.getEmail());
    }

    public DocumentResponseDto mapToDto(Document doc) {
        int questionCount = doc.getDetectedQuestionCount() != null ? doc.getDetectedQuestionCount() : 0;
        QcmSourceType curType = doc.getDetectedType() != null ? doc.getDetectedType() : com.revget.api.feature.qcm.model.QcmSourceType.COURSE_MATERIAL;
        if (questionCount == 0 && curType == com.revget.api.feature.qcm.model.QcmSourceType.COURSE_MATERIAL
                && doc.getExtractedText() != null && !doc.getExtractedText().isBlank()) {
            DocumentParsingService.DocumentNatureDetection detection = documentParsingService.detectDocumentNature(doc.getExtractedText());
            if (detection.detectedType() != com.revget.api.feature.qcm.model.QcmSourceType.COURSE_MATERIAL) {
                doc.setDetectedType(detection.detectedType());
                doc.setDetectedQuestionCount(detection.questionCount());
                try {
                    documentRepository.save(doc);
                } catch (Exception ignored) {}
            }
        }

        Optional<com.revget.api.feature.qcm.model.Quiz> quizOpt = quizRepository.findFirstByDocumentOrderByCreatedAtDesc(doc);
        if (quizOpt.isPresent()) {
            com.revget.api.feature.qcm.model.Quiz q = quizOpt.get();
            return DocumentResponseDto.fromEntity(doc, true, q.getPublicId(), q.getQuestions().size());
        }
        return DocumentResponseDto.fromEntity(doc, false, null, 0);
    }
}
