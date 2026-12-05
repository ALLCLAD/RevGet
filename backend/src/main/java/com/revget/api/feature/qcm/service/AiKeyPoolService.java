package com.revget.api.feature.qcm.service;

import jakarta.annotation.PostConstruct;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

import java.time.Instant;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.atomic.AtomicInteger;

/**
 * Service that holds pools of API keys for Groq and Gemini.
 * <p>
 * Keys are supplied via the environment (backend/.env) as comma‑separated
 * values in {@code GROQ_API_KEYS} and {@code GEMINI_API_KEYS}. The service
 * provides round‑robin rotation and simple back‑off handling:
 * <ul>
 *   <li>On HTTP 429 (rate‑limit) the offending key is paused for the duration
 *       indicated by {@code Retry‑After} (or 60 seconds default).</li>
 *   <li>On HTTP 401/403 (invalid or revoked) the key is quarantined for the
 *       remainder of the application run.</li>
 * </ul>
 * All keys are logged only in masked form (first 4 and last 4 characters).
 */
@Component
public class AiKeyPoolService {
    private static final Logger log = LoggerFactory.getLogger(AiKeyPoolService.class);

    @Value("${GROQ_API_KEYS:}")
    private String groqKeysRaw;

    @Value("${GEMINI_API_KEYS:}")
    private String geminiKeysRaw;

    private final List<String> groqKeys = Collections.synchronizedList(new ArrayList<>());
    private final List<String> geminiKeys = Collections.synchronizedList(new ArrayList<>());

    // Indexes for round‑robin rotation
    private final AtomicInteger groqIndex = new AtomicInteger(0);
    private final AtomicInteger geminiIndex = new AtomicInteger(0);

    // Map of key → epoch‑millis when the key becomes usable again
    private final Map<String, Long> pausedKeys = new ConcurrentHashMap<>();

    @PostConstruct
    public void init() {
        loadKeys(groqKeysRaw, groqKeys, "Groq");
        loadKeys(geminiKeysRaw, geminiKeys, "Gemini");
        if (groqKeys.isEmpty()) {
            log.warn("No Groq API keys configured – AI features will be unavailable.");
        }
        if (geminiKeys.isEmpty()) {
            log.warn("No Gemini API keys configured – AI features will be unavailable.");
        }
    }

    private void loadKeys(String raw, List<String> target, String provider) {
        if (raw == null || raw.isBlank()) {
            return;
        }
        String[] parts = raw.split(",");
        for (String p : parts) {
            String k = p.strip();
            if (!k.isEmpty() && !target.contains(k)) {
                target.add(k);
            }
        }
        log.info("Loaded {} {} API key(s).", target.size(), provider);
    }

    private String mask(String key) {
        if (key == null || key.length() <= 8) return "****";
        return key.substring(0, 4) + "..." + key.substring(key.length() - 4);
    }

    public String getNextGroqKey() {
        return getNextKey(groqKeys, groqIndex);
    }

    public String getNextGeminiKey() {
        return getNextKey(geminiKeys, geminiIndex);
    }

    private String getNextKey(List<String> keys, AtomicInteger idx) {
        if (keys.isEmpty()) return null;
        int attempts = 0;
        int size = keys.size();
        while (attempts < size) {
            int i = Math.floorMod(idx.getAndIncrement(), size);
            String key = keys.get(i);
            Long resume = pausedKeys.get(key);
            long now = Instant.now().toEpochMilli();
            if (resume == null || resume <= now) {
                log.debug("Providing {} API key {}.", keys == groqKeys ? "Groq" : "Gemini", mask(key));
                return key;
            }
            attempts++;
        }
        // All keys are currently paused – return the one that will be available soonest
        String soonest = null;
        long earliest = Long.MAX_VALUE;
        for (String k : keys) {
            Long resume = pausedKeys.getOrDefault(k, 0L);
            if (resume < earliest) {
                earliest = resume;
                soonest = k;
            }
        }
        log.warn("All {} keys are paused; returning soonest‑available key {}.", keys == groqKeys ? "Groq" : "Gemini", mask(soonest));
        return soonest;
    }

    /**
     * Record a failure for a given key.
     *
     * @param key the API key that caused the failure
     * @param statusCode HTTP status code received
     * @param retryAfterSeconds optional retry‑after duration (0 if not provided)
     */
    public void markKeyFailure(String key, int statusCode, long retryAfterSeconds) {
        if (key == null) return;
        if (statusCode == 429) { // rate limit
            long pause = retryAfterSeconds > 0 ? retryAfterSeconds : 60L;
            long resumeAt = Instant.now().toEpochMilli() + pause * 1000L;
            pausedKeys.put(key, resumeAt);
            log.info("Rate‑limit on key {} – pausing for {} seconds.", mask(key), pause);
        } else if (statusCode == 401 || statusCode == 403) { // invalid / forbidden
            // Quarantine for the rest of the session by setting a far‑future pause
            pausedKeys.put(key, Long.MAX_VALUE);
            log.warn("Key {} flagged as invalid (status {}). It will be ignored for the remainder of the session.", mask(key), statusCode);
        } else {
            // Other errors – no special handling
            log.debug("Key {} error status {} recorded (no back‑off).", mask(key), statusCode);
        }
    }
}
