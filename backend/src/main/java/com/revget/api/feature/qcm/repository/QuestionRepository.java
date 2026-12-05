package com.revget.api.feature.qcm.repository;

import com.revget.api.feature.qcm.model.Question;
import com.revget.api.feature.qcm.model.Quiz;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Repository
public interface QuestionRepository extends JpaRepository<Question, Long> {

    Optional<Question> findByPublicId(UUID publicId);

    List<Question> findByQuizOrderByOrderIndexAsc(Quiz quiz);
}
