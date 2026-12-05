package com.revget.api.feature.qcm.service;

import com.revget.api.core.exception.QuotaExceededException;
import com.revget.api.core.exception.ResourceNotFoundException;
import com.revget.api.feature.qcm.dto.GenerateQuizRequestDto;
import com.revget.api.feature.qcm.dto.QuizAttemptResponseDto;
import com.revget.api.feature.qcm.dto.QuizResponseDto;
import com.revget.api.feature.qcm.dto.SubmitQuizAttemptRequestDto;
import com.revget.api.feature.qcm.model.Document;
import com.revget.api.feature.qcm.model.Question;
import com.revget.api.feature.qcm.model.Quiz;
import com.revget.api.feature.qcm.model.QuizAttempt;
import com.revget.api.feature.qcm.repository.QuizAttemptRepository;
import com.revget.api.feature.qcm.repository.QuizRepository;
import com.revget.api.feature.user.dto.UserResponseDto;
import com.revget.api.feature.user.model.User;
import com.revget.api.feature.user.repository.UserRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.UUID;

@Service
public class QuizService {

    private static final Logger log = LoggerFactory.getLogger(QuizService.class);

    private final QuizRepository quizRepository;
    private final QuizAttemptRepository quizAttemptRepository;
    private final UserRepository userRepository;
    private final AiQuizGenerationService aiQuizGenerationService;
    private final DocumentService documentService;

    public QuizService(QuizRepository quizRepository,
                       QuizAttemptRepository quizAttemptRepository,
                       UserRepository userRepository,
                       AiQuizGenerationService aiQuizGenerationService,
                       DocumentService documentService) {
        this.quizRepository = quizRepository;
        this.quizAttemptRepository = quizAttemptRepository;
        this.userRepository = userRepository;
        this.aiQuizGenerationService = aiQuizGenerationService;
        this.documentService = documentService;
    }

    @Transactional
    public QuizResponseDto generateAndSaveQuiz(GenerateQuizRequestDto request, User user) {
        // Vérification du quota journalier de générations
        if (!user.canGenerate(UserResponseDto.DEFAULT_DAILY_LIMIT)) {
            throw new QuotaExceededException(String.format(
                "Quota journalier atteint (%d générations par jour). Réessayez demain ou poursuivez vos révisions sur vos QCM existants de façon illimitée.",
                UserResponseDto.DEFAULT_DAILY_LIMIT
            ));
        }

        String sourceText = request.courseContent();
        Document document = null;

        if (request.documentPublicId() != null) {
            document = documentService.getDocumentByPublicId(request.documentPublicId(), user);
            if (sourceText == null || sourceText.isBlank()) {
                sourceText = document.getExtractedText();
            }
        }

        List<Question> questions = aiQuizGenerationService.generateQuestions(request, sourceText);

        Quiz quiz = new Quiz(
            request.topic(),
            String.format("Session de révision (%s) générée par IA", request.sourceType().name()),
            request.topic(),
            request.difficulty(),
            request.mode(),
            user
        );

        quiz.setSourceType(request.sourceType());
        quiz.setSessionDurationMinutes(request.sessionDurationMinutes());

        if (document != null) {
            quiz.setDocument(document);
        }

        for (Question q : questions) {
            quiz.addQuestion(q);
        }

        Quiz saved = quizRepository.save(quiz);

        // Décrémenter le quota journalier et sauvegarder l'utilisateur
        user.incrementDailyGeneration();
        userRepository.save(user);

        log.info("Quiz créé avec succès ID: {} avec {} questions pour {} (Quota restant: {})",
            saved.getPublicId(), saved.getQuestions().size(), user.getEmail(),
            user.getRemainingGenerations(UserResponseDto.DEFAULT_DAILY_LIMIT));

        return QuizResponseDto.fromEntity(saved);
    }

    @Transactional(readOnly = true)
    public List<QuizResponseDto> getUserQuizzes(User user) {
        return quizRepository.findByOwnerOrderByCreatedAtDesc(user).stream()
            .map(QuizResponseDto::fromEntity)
            .toList();
    }

    @Transactional(readOnly = true)
    public QuizResponseDto getQuizByPublicId(UUID publicId, User user) {
        Quiz quiz = quizRepository.findByPublicId(publicId)
            .filter(q -> q.getOwner().getId().equals(user.getId()))
            .orElseThrow(() -> new ResourceNotFoundException("Quiz introuvable avec l'identifiant : " + publicId));
        return QuizResponseDto.fromEntity(quiz);
    }

    /**
     * Enregistre une tentative de révision et crédite l'XP de l'étudiant.
     */
    @Transactional
    public QuizAttemptResponseDto submitQuizAttempt(UUID quizPublicId, SubmitQuizAttemptRequestDto request, User user) {
        Quiz quiz = quizRepository.findByPublicId(quizPublicId)
            .filter(q -> q.getOwner().getId().equals(user.getId()))
            .orElseThrow(() -> new ResourceNotFoundException("Quiz introuvable pour validation : " + quizPublicId));

        QuizAttempt attempt = new QuizAttempt(
            quiz,
            user,
            request.score(),
            request.totalQuestions(),
            request.correctAnswersCount(),
            request.accuracyPercentage(),
            request.durationSeconds(),
            request.xpEarned()
        );

        QuizAttempt savedAttempt = quizAttemptRepository.save(attempt);

        // Mise à jour de l'XP et calcul du niveau utilisateur (1 niveau tous les 500 XP)
        long updatedXp = user.getXpTotal() + request.xpEarned();
        user.setXpTotal(updatedXp);
        user.setCurrentLevel((int) (updatedXp / 500) + 1);
        userRepository.save(user);

        log.info("Tentative de révision enregistrée pour {} sur le quiz {}. XP total : {}, Niveau : {}",
            user.getEmail(), quiz.getTitle(), user.getXpTotal(), user.getCurrentLevel());

        return QuizAttemptResponseDto.fromEntity(savedAttempt);
    }

    @Transactional(readOnly = true)
    public List<QuizAttemptResponseDto> getQuizAttempts(UUID quizPublicId, User user) {
        Quiz quiz = quizRepository.findByPublicId(quizPublicId)
            .filter(q -> q.getOwner().getId().equals(user.getId()))
            .orElseThrow(() -> new ResourceNotFoundException("Quiz introuvable : " + quizPublicId));

        return quizAttemptRepository.findByQuizOrderByCreatedAtDesc(quiz).stream()
            .map(QuizAttemptResponseDto::fromEntity)
            .toList();
    }

    @Transactional(readOnly = true)
    public List<QuizAttemptResponseDto> getUserAttempts(User user) {
        return quizAttemptRepository.findByUserOrderByCreatedAtDesc(user).stream()
            .map(QuizAttemptResponseDto::fromEntity)
            .toList();
    }

    @Transactional(readOnly = true)
    public QuizResponseDto getLatestQuizByDocument(UUID documentPublicId, User user) {
        Document doc = documentService.getDocumentByPublicId(documentPublicId, user);

        Quiz quiz = quizRepository.findFirstByDocumentOrderByCreatedAtDesc(doc)
            .orElseThrow(() -> new ResourceNotFoundException("Aucun quiz n'a encore été généré pour ce document."));

        return QuizResponseDto.fromEntity(quiz);
    }
}
