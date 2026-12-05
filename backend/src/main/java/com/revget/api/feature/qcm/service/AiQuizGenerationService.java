package com.revget.api.feature.qcm.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.revget.api.feature.qcm.dto.GenerateQuizRequestDto;
import com.revget.api.feature.qcm.model.Choice;
import com.revget.api.feature.qcm.model.QcmSourceType;
import com.revget.api.feature.qcm.model.Question;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestClient;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;

@Service
public class AiQuizGenerationService {

    private static final Logger log = LoggerFactory.getLogger(AiQuizGenerationService.class);
    private static final int MAX_QUESTIONS_PER_BATCH = 10;

    private final ObjectMapper objectMapper;
    private final RestClient restClient;
    private final DynamicAiModelService dynamicAiModelService;

    @Value("${GROQ_API_KEY:}")
    private String groqApiKey;

    @Value("${GEMINI_API_KEY:}")
    private String geminiApiKey;

    public AiQuizGenerationService(ObjectMapper objectMapper, DynamicAiModelService dynamicAiModelService) {
        this.objectMapper = objectMapper;
        this.restClient = RestClient.builder()
                .requestFactory(new SimpleClientHttpRequestFactory())
                .build();
        this.dynamicAiModelService = dynamicAiModelService;
    }

    /**
     * Génère une liste de questions de QCM (de 20 à 300) par lots avec gestion des 2 types de supports.
     */
    public List<Question> generateQuestions(GenerateQuizRequestDto request, String sourceText) {
        int targetCount = Math.max(10, Math.min(request.questionCount(), 300));

        // Découpage en lots (Batching) si targetCount > MAX_QUESTIONS_PER_BATCH
        int totalBatches = (int) Math.ceil((double) targetCount / MAX_QUESTIONS_PER_BATCH);
        log.info("Démarrage de la génération de {} questions en {} lot(s) (Source : {})",
                targetCount, totalBatches, request.sourceType());

        List<Question> allQuestions = new ArrayList<>();
        int currentGlobalOrder = 1;

        for (int batchIdx = 1; batchIdx <= totalBatches; batchIdx++) {
            int remaining = targetCount - allQuestions.size();
            int countForThisBatch = Math.min(remaining, MAX_QUESTIONS_PER_BATCH);

            log.info("Génération du lot {}/{} ({} questions ciblées)", batchIdx, totalBatches, countForThisBatch);

            List<Question> batchQuestions = generateSingleBatch(request, sourceText, batchIdx, totalBatches, countForThisBatch);

            for (Question q : batchQuestions) {
                q.setOrderIndex(currentGlobalOrder++);
                allQuestions.add(q);
                if (allQuestions.size() >= targetCount) {
                    break;
                }
            }

            if (allQuestions.size() >= targetCount) {
                break;
            }
        }

        log.info("Génération terminée avec succès : {} questions obtenues sur {} demandées.",
                allQuestions.size(), targetCount);

        return allQuestions;
    }

    private List<Question> generateSingleBatch(GenerateQuizRequestDto request, String sourceText,
                                               int batchIdx, int totalBatches, int count) {
        // 1. Tenter la génération via Groq avec cascade dynamique
        if (isGroqAvailable()) {
            List<String> groqModels = dynamicAiModelService.getAvailableGroqModels();
            for (String model : groqModels) {
                try {
                    log.info("Appel Groq API (modèle {}) pour le lot {}/{}...", model, batchIdx, totalBatches);
                    return generateViaGroq(request, sourceText, model, batchIdx, totalBatches, count);
                } catch (Exception e) {
                    log.warn("Échec Groq avec {}, bascule sur le modèle suivant : {}", model, e.getMessage());
                    dynamicAiModelService.markModelThrottled(model);
                }
            }
        }

        // 2. Tenter la génération via Gemini avec cascade dynamique
        if (isGeminiAvailable()) {
            List<String> geminiModels = dynamicAiModelService.getAvailableGeminiModels();
            for (String model : geminiModels) {
                try {
                    log.info("Appel Gemini API (modèle {}) pour le lot {}/{}...", model, batchIdx, totalBatches);
                    return generateViaGemini(request, sourceText, model, batchIdx, totalBatches, count);
                } catch (Exception e) {
                    log.warn("Échec Gemini avec {}, bascule sur le modèle suivant : {}", model, e.getMessage());
                    dynamicAiModelService.markModelThrottled(model);
                }
            }
        }

        // 3. Repli de secours : Générateur de démonstration si aucune API ou panne totale
        log.info("Utilisation du moteur de secours local pour le lot {}/{}", batchIdx, totalBatches);
        return generateMockQuestionsBatch(request, count, batchIdx);
    }

    private boolean isGroqAvailable() {
        return groqApiKey != null && !groqApiKey.isBlank() && !groqApiKey.startsWith("gsk_xxxx");
    }

    private boolean isGeminiAvailable() {
        return geminiApiKey != null && !geminiApiKey.isBlank() && !geminiApiKey.startsWith("AIzaxxxx");
    }

    private List<Question> generateViaGroq(GenerateQuizRequestDto request, String sourceText, String model,
                                           int batchIdx, int totalBatches, int count) throws Exception {
        String systemPrompt = buildSystemPrompt(request.sourceType());
        String userPrompt = buildUserPrompt(request, sourceText, batchIdx, totalBatches, count);

        Map<String, Object> body = Map.of(
            "model", model,
            "messages", List.of(
                Map.of("role", "system", "content", systemPrompt),
                Map.of("role", "user", "content", userPrompt)
            ),
            "response_format", Map.of("type", "json_object"),
            "temperature", 0.3,
            "max_tokens", 4096
        );

        String response = restClient.post()
            .uri("https://api.groq.com/openai/v1/chat/completions")
            .header(HttpHeaders.AUTHORIZATION, "Bearer " + groqApiKey)
            .contentType(MediaType.APPLICATION_JSON)
            .body(body)
            .retrieve()
            .body(String.class);

        JsonNode root = objectMapper.readTree(response);
        String jsonContent = root.path("choices").path(0).path("message").path("content").asText();
        return parseQuestionsFromJson(jsonContent);
    }

    private List<Question> generateViaGemini(GenerateQuizRequestDto request, String sourceText, String model,
                                             int batchIdx, int totalBatches, int count) throws Exception {
        String systemPrompt = buildSystemPrompt(request.sourceType());
        String userPrompt = buildUserPrompt(request, sourceText, batchIdx, totalBatches, count);
        String fullPrompt = systemPrompt + "\n\n" + userPrompt;

        Map<String, Object> body = Map.of(
            "contents", List.of(
                Map.of("parts", List.of(Map.of("text", fullPrompt)))
            ),
            "generationConfig", Map.of(
                "responseMimeType", "application/json",
                "maxOutputTokens", 8192
            )
        );

        String url = "https://generativelanguage.googleapis.com/v1beta/models/" + model + ":generateContent?key=" + geminiApiKey;

        String response = restClient.post()
            .uri(url)
            .contentType(MediaType.APPLICATION_JSON)
            .body(body)
            .retrieve()
            .body(String.class);

        JsonNode root = objectMapper.readTree(response);
        String jsonContent = root.path("candidates").path(0).path("content").path("parts").path(0).path("text").asText();
        return parseQuestionsFromJson(jsonContent);
    }

    private String buildSystemPrompt(QcmSourceType sourceType) {
        if (sourceType == QcmSourceType.EXISTING_MCQ_WITHOUT_ANSWERS) {
            return """
                Tu es un expert pédagogique universitaire.
                Le document fourni contient des questions d'annales ou d'examens existants SANS corrigé.
                Mission :
                1. Extrais fidèlement les questions et les choix existants depuis le texte.
                2. Résous rigoureusement chaque question : identifie la SEULE bonne réponse (isCorrect: true).
                3. Rédige une explication pédagogique globale et un retour spécifique pour chaque choix (pourquoi c'est correct ou incorrect).
                Format strict JSON :
                {
                  "questions": [
                    {
                      "prompt": "Énoncé fidèle extrait",
                      "explanation": "Justification de la solution",
                      "choices": [
                        { "content": "Option A", "isCorrect": true, "feedback": "Raison" },
                        { "content": "Option B", "isCorrect": false, "feedback": "Raison" },
                        { "content": "Option C", "isCorrect": false, "feedback": "Raison" },
                        { "content": "Option D", "isCorrect": false, "feedback": "Raison" }
                      ]
                    }
                  ]
                }
                """;
        } else if (sourceType == QcmSourceType.EXISTING_MCQ_WITH_ANSWERS) {
            return """
                Tu es un expert pédagogique universitaire.
                Le document fourni contient des questions d'annales avec leurs réponses officielles.
                Mission :
                1. Extrais scrupuleusement les questions et les choix.
                2. Valide la bonne réponse indiquée (isCorrect: true).
                3. Rédige une explication concise expliquant la réponse si elle était absente du corrigé d'origine.
                Format strict JSON :
                {
                  "questions": [
                    {
                      "prompt": "Énoncé extrait",
                      "explanation": "Explication pédagogique de la bonne réponse",
                      "choices": [
                        { "content": "Option A", "isCorrect": true, "feedback": "Explication" },
                        { "content": "Option B", "isCorrect": false, "feedback": "Explication" },
                        { "content": "Option C", "isCorrect": false, "feedback": "Explication" },
                        { "content": "Option D", "isCorrect": false, "feedback": "Explication" }
                      ]
                    }
                  ]
                }
                """;
        } else if (sourceType == QcmSourceType.EXISTING_MCQ_WITH_ANSWERS_AND_EXPLANATIONS) {
            return """
                Tu es un expert pédagogique universitaire.
                Le document fourni contient des questions d'annales ou un recueil de QCMs avec leurs réponses officielles et explications détaillées.
                Mission :
                1. Extrais fidèlement chaque question, l'ensemble de ses choix et la bonne réponse officielle (isCorrect: true).
                2. Conserve ou enrichis l'explication et le commentaire pédagogique pour chaque choix.
                Format strict JSON :
                {
                  "questions": [
                    {
                      "prompt": "Énoncé fidèle extrait",
                      "explanation": "Explication pédagogique détaillée extraite",
                      "choices": [
                        { "content": "Option A", "isCorrect": true, "feedback": "Justification de la solution" },
                        { "content": "Option B", "isCorrect": false, "feedback": "Justification de l'erreur" },
                        { "content": "Option C", "isCorrect": false, "feedback": "Justification de l'erreur" },
                        { "content": "Option D", "isCorrect": false, "feedback": "Justification de l'erreur" }
                      ]
                    }
                  ]
                }
                """;
        } else {
            // Support de cours (COURSE_MATERIAL)
            return """
                Tu es un enseignant universitaire d'excellence.
                Conçois un questionnaire à choix multiples (QCM) inédit, stimulant et rigoureux en français basé sur le cours.
                Chaque question DOIT avoir exactement 4 choix, dont UNE SEULE bonne réponse.
                Fournis une explication globale et un feedback pour chaque choix.
                Format strict JSON :
                {
                  "questions": [
                    {
                      "prompt": "Énoncé de la question",
                      "explanation": "Explication pédagogique globale",
                      "choices": [
                        { "content": "Option A", "isCorrect": true, "feedback": "Pourquoi c'est correct" },
                        { "content": "Option B", "isCorrect": false, "feedback": "Pourquoi c'est faux" },
                        { "content": "Option C", "isCorrect": false, "feedback": "Pourquoi c'est faux" },
                        { "content": "Option D", "isCorrect": false, "feedback": "Pourquoi c'est faux" }
                      ]
                    }
                  ]
                }
                """;
        }
    }

    private String buildUserPrompt(GenerateQuizRequestDto request, String sourceText,
                                   int batchIdx, int totalBatches, int count) {
        String batchContext = totalBatches > 1
                ? String.format("Il s'agit du lot %d sur %d. RÈGLE OBLIGATOIRE : Tu DOIS impérativement générer EXACTEMENT %d questions distinctes dans le tableau JSON 'questions', sans t'arrêter avant d'avoir produit les %d questions.\n", batchIdx, totalBatches, count, count)
                : String.format("RÈGLE OBLIGATOIRE : Tu DOIS impérativement générer EXACTEMENT %d questions distinctes dans le tableau JSON 'questions', sans t'arrêter avant d'avoir produit les %d questions.\n", count, count);

        return String.format(
            "%sThème : %s. Difficulté : %s. Source : %s.%s",
            batchContext,
            request.topic(),
            request.difficulty().name(),
            request.sourceType().name(),
            sourceText != null && !sourceText.isBlank()
                ? "\nTexte source :\n" + sourceText.substring(0, Math.min(sourceText.length(), 6000))
                : ""
        );
    }

    private List<Question> parseQuestionsFromJson(String json) throws Exception {
        JsonNode root = objectMapper.readTree(json);
        JsonNode questionsArray = root.path("questions");
        List<Question> list = new ArrayList<>();

        int order = 1;
        for (JsonNode qNode : questionsArray) {
            String promptText = qNode.path("prompt").asText();
            String explanation = qNode.path("explanation").asText();
            Question q = new Question(promptText, explanation, order++);

            int choiceOrder = 1;
            JsonNode choicesArray = qNode.path("choices");
            for (JsonNode cNode : choicesArray) {
                String content = cNode.path("content").asText();
                boolean isCorrect = cNode.path("isCorrect").asBoolean();
                String feedback = cNode.path("feedback").asText();
                Choice choice = new Choice(content, isCorrect, feedback, choiceOrder++);
                q.addChoice(choice);
            }
            list.add(q);
        }
        return list;
    }

    private List<Question> generateMockQuestionsBatch(GenerateQuizRequestDto request, int count, int batchIdx) {
        List<Question> questions = new ArrayList<>();
        String topic = request.topic();

        for (int i = 1; i <= count; i++) {
            int num = (batchIdx - 1) * 10 + i;
            Question q = new Question(
                String.format("Question %d : Concernant %s, quelle affirmation est rigoureusement exacte ?", num, topic),
                String.format("L'affirmation A est correcte selon les principes fondamentaux de %s.", topic),
                i
            );

            q.addChoice(new Choice(String.format("Principe fondamental validé de %s (Notion %d)", topic, num), true, "Correct ! C'est la règle standard.", 1));
            q.addChoice(new Choice("Hypothèse inverse réfutée par la théorie", false, "Incorrect : affirmation erronée.", 2));
            q.addChoice(new Choice("Cas particulier inapplicable au contexte général", false, "Incorrect : exception non pertinente.", 3));
            q.addChoice(new Choice("Notion obsolète remplacée par les normes récentes", false, "Incorrect : obsolète.", 4));

            questions.add(q);
        }
        return questions;
    }
}
