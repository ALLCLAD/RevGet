package com.revget.api.feature.qcm.repository;

import com.revget.api.feature.qcm.model.Quiz;
import com.revget.api.feature.qcm.model.QuizAttempt;
import com.revget.api.feature.user.model.User;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Repository
public interface QuizAttemptRepository extends JpaRepository<QuizAttempt, Long> {
    Optional<QuizAttempt> findByPublicId(UUID publicId);
    List<QuizAttempt> findByUserOrderByCreatedAtDesc(User user);
    List<QuizAttempt> findByQuizOrderByCreatedAtDesc(Quiz quiz);
    void deleteByQuiz(Quiz quiz);
}
