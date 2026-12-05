package com.revget.api.feature.qcm.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpHeaders;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestClient;

import java.time.Duration;
import java.time.Instant;
import java.util.*;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.CopyOnWriteArrayList;

/**
 * Service de découverte dynamique autonome des modèles IA (Groq et Gemini).
 * Évite d'avoir à modifier manuellement les variables d'environnement lors de dépréciations de modèles.
 */
@Service
public class DynamicAiModelService {

    private static final Logger log = LoggerFactory.getLogger(DynamicAiModelService.class);
    private static final Duration CACHE_DURATION = Duration.ofHours(24);

    private final ObjectMapper objectMapper;
    private final RestClient restClient;

    @Value("${GROQ_API_KEY:}")
    private String groqApiKey;

    @Value("${GEMINI_API_KEY:}")
    private String geminiApiKey;

    // Cache thread-safe des modèles découverts
    private final List<String> cachedGroqModels = new CopyOnWriteArrayList<>();
    private final List<String> cachedGeminiModels = new CopyOnWriteArrayList<>();
    private final Set<String> throttledModels = ConcurrentHashMap.newKeySet();

    private Instant lastGroqRefresh = Instant.EPOCH;
    private Instant lastGeminiRefresh = Instant.EPOCH;

    // Fallbacks robustes par défaut
    private static final List<String> DEFAULT_GROQ_MODELS = List.of(
            "llama-3.3-70b-versatile",
            "llama-3.1-8b-instant",
            "llama3-70b-8192",
            "mixtral-8x7b-32768"
    );

    private static final List<String> DEFAULT_GEMINI_MODELS = List.of(
            "gemini-1.5-flash",
            "gemini-1.5-flash-8b",
            "gemini-2.0-flash",
            "gemini-1.5-pro"
    );

    public DynamicAiModelService(ObjectMapper objectMapper) {
        this.objectMapper = objectMapper;
        this.restClient = RestClient.builder()
                .requestFactory(new SimpleClientHttpRequestFactory())
                .build();
    }

    /**
     * Retourne la liste ordonnée des modèles Groq vivants et utilisables.
     */
    public List<String> getAvailableGroqModels() {
        if (cachedGroqModels.isEmpty() || isExpired(lastGroqRefresh)) {
            refreshGroqModels();
        }
        return filterActiveModels(cachedGroqModels, DEFAULT_GROQ_MODELS);
    }

    /**
     * Retourne la liste ordonnée des modèles Gemini vivants et utilisables.
     */
    public List<String> getAvailableGeminiModels() {
        if (cachedGeminiModels.isEmpty() || isExpired(lastGeminiRefresh)) {
            refreshGeminiModels();
        }
        return filterActiveModels(cachedGeminiModels, DEFAULT_GEMINI_MODELS);
    }

    /**
     * Marque un modèle comme temporairement indisponible (quota 429 ou 404).
     */
    public void markModelThrottled(String modelId) {
        log.warn("Marquage du modèle IA {} comme indisponible temporairement.", modelId);
        throttledModels.add(modelId);
    }

    private boolean isExpired(Instant timestamp) {
        return Duration.between(timestamp, Instant.now()).compareTo(CACHE_DURATION) > 0;
    }

    private synchronized void refreshGroqModels() {
        if (groqApiKey == null || groqApiKey.isBlank() || groqApiKey.startsWith("gsk_xxxx")) {
            log.info("Clé Groq non configurée : utilisation de la liste de repli par défaut.");
            cachedGroqModels.clear();
            cachedGroqModels.addAll(DEFAULT_GROQ_MODELS);
            lastGroqRefresh = Instant.now();
            return;
        }

        try {
            log.info("Auto-Discovery Groq : interrogation de https://api.groq.com/openai/v1/models...");
            String response = restClient.get()
                    .uri("https://api.groq.com/openai/v1/models")
                    .header(HttpHeaders.AUTHORIZATION, "Bearer " + groqApiKey)
                    .retrieve()
                    .body(String.class);

            JsonNode root = objectMapper.readTree(response);
            JsonNode data = root.path("data");

            List<String> discovered = new ArrayList<>();
            for (JsonNode modelNode : data) {
                boolean active = modelNode.path("active").asBoolean(true);
                String id = modelNode.path("id").asText();

                if (active && isSuitableGroqModel(id)) {
                    discovered.add(id);
                }
            }

            if (!discovered.isEmpty()) {
                // Trier pour prioriser les 70B (puissance), puis 8B (vitesse)
                discovered.sort((m1, m2) -> {
                    int p1 = getGroqPriority(m1);
                    int p2 = getGroqPriority(m2);
                    return Integer.compare(p2, p1); // Ordre décroissant de priorité
                });

                cachedGroqModels.clear();
                cachedGroqModels.addAll(discovered);
                lastGroqRefresh = Instant.now();
                log.info("Auto-Discovery Groq réussi : {} modèles découverts. Modèle principal : {}",
                        cachedGroqModels.size(), cachedGroqModels.get(0));
                return;
            }
        } catch (Exception e) {
            log.warn("Échec de l'auto-discovery Groq, repli sur la liste par défaut : {}", e.getMessage());
        }

        cachedGroqModels.clear();
        cachedGroqModels.addAll(DEFAULT_GROQ_MODELS);
        lastGroqRefresh = Instant.now();
    }

    private synchronized void refreshGeminiModels() {
        if (geminiApiKey == null || geminiApiKey.isBlank() || geminiApiKey.startsWith("AIzaxxxx")) {
            log.info("Clé Gemini non configurée : utilisation de la liste de repli par défaut.");
            cachedGeminiModels.clear();
            cachedGeminiModels.addAll(DEFAULT_GEMINI_MODELS);
            lastGeminiRefresh = Instant.now();
            return;
        }

        try {
            log.info("Auto-Discovery Gemini : interrogation de l'API Google GenAI...");
            String url = "https://generativelanguage.googleapis.com/v1beta/models?key=" + geminiApiKey;
            String response = restClient.get()
                    .uri(url)
                    .retrieve()
                    .body(String.class);

            JsonNode root = objectMapper.readTree(response);
            JsonNode modelsArray = root.path("models");

            List<String> discovered = new ArrayList<>();
            for (JsonNode mNode : modelsArray) {
                String fullName = mNode.path("name").asText(); // ex: models/gemini-1.5-flash
                String cleanName = fullName.replace("models/", "");

                JsonNode methods = mNode.path("supportedGenerationMethods");
                boolean supportsGenerate = false;
                for (JsonNode method : methods) {
                    if ("generateContent".equalsIgnoreCase(method.asText())) {
                        supportsGenerate = true;
                        break;
                    }
                }

                if (supportsGenerate && isSuitableGeminiModel(cleanName)) {
                    discovered.add(cleanName);
                }
            }

            if (!discovered.isEmpty()) {
                // Prioriser flash (vitesse et multimodalité), puis pro
                discovered.sort((m1, m2) -> {
                    int p1 = getGeminiPriority(m1);
                    int p2 = getGeminiPriority(m2);
                    return Integer.compare(p2, p1);
                });

                cachedGeminiModels.clear();
                cachedGeminiModels.addAll(discovered);
                lastGeminiRefresh = Instant.now();
                log.info("Auto-Discovery Gemini réussi : {} modèles découverts. Modèle principal : {}",
                        cachedGeminiModels.size(), cachedGeminiModels.get(0));
                return;
            }
        } catch (Exception e) {
            log.warn("Échec de l'auto-discovery Gemini, repli sur la liste par défaut : {}", e.getMessage());
        }

        cachedGeminiModels.clear();
        cachedGeminiModels.addAll(DEFAULT_GEMINI_MODELS);
        lastGeminiRefresh = Instant.now();
    }

    private boolean isSuitableGroqModel(String id) {
        String lower = id.toLowerCase();
        return !lower.contains("whisper")
                && !lower.contains("guard")
                && !lower.contains("embed")
                && !lower.contains("tool-use-preview");
    }

    private int getGroqPriority(String id) {
        String lower = id.toLowerCase();
        if (lower.contains("70b")) return 100;
        if (lower.contains("8b")) return 80;
        if (lower.contains("mixtral")) return 60;
        return 40;
    }

    private boolean isSuitableGeminiModel(String name) {
        String lower = name.toLowerCase();
        return !lower.contains("embedding")
                && !lower.contains("aqa")
                && !lower.contains("imagen");
    }

    private int getGeminiPriority(String name) {
        String lower = name.toLowerCase();
        if (lower.contains("1.5-flash") && !lower.contains("8b")) return 100;
        if (lower.contains("2.0-flash")) return 95;
        if (lower.contains("1.5-flash-8b")) return 85;
        if (lower.contains("1.5-pro")) return 70;
        return 50;
    }

    private List<String> filterActiveModels(List<String> list, List<String> defaultList) {
        List<String> result = new ArrayList<>();
        for (String m : list) {
            if (!throttledModels.contains(m)) {
                result.add(m);
            }
        }
        if (result.isEmpty()) {
            // Si tous les modèles découverts sont temporairement bridés, réinitialiser la liste
            throttledModels.clear();
            return new ArrayList<>(list.isEmpty() ? defaultList : list);
        }
        return result;
    }
}
