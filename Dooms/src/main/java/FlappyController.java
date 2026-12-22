
package dev.Bala.Dooms;

import org.springframework.web.bind.annotation.*;
import java.util.Map;

@RestController
@RequestMapping("/api/flappy")
@CrossOrigin
public class FlappyController {

    private static int bestScore = 0;

    // GET: Retrieve best score
    @GetMapping("/best")
    public synchronized Map<String, Object> getBestScore() {

        return Map.of(
                "bestScore", bestScore,
                "message", "Best score retrieved successfully"
        );
    }

    // POST: Save new score
    @PostMapping("/score")
    public synchronized Map<String, Object> saveScore(
            @RequestBody Map<String, Integer> request) {

        Integer score = request.get("score");

        if (score == null || score < 0 || score > 100000) {
            return Map.of(
                    "message", "Invalid score",
                    "bestScore", bestScore
            );
        }

        if (score > bestScore) {
            bestScore = score;
        }

        return Map.of(
                "message", "Score saved successfully",
                "score", score,
                "bestScore", bestScore
        );
    }
}
