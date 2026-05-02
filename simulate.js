
import { CircuitBreaker } from './circuitBreaker.js';

const cb = new CircuitBreaker({
    failureThreshold: 3,
    cooldownMs: 5_000,  // short cooldown for testing
    halfOpenMaxRequests: 2
});

console.log("=== Simulating Circuit Breaker ===");

// Trigger 3 failures -> should trip OPEN
console.log("\n=== Recording 3 failures ===\n");
cb.recordFailure(); // 1
cb.recordFailure(); // 2
cb.recordFailure(); // 3 -> OPEN

console.log("Can request (should be false):", cb.canRequest());
console.log("Snapshot:", cb.getSnapshot());

// Wait for cooldown then probe
console.log("\n=== Waiting for cooldown (5s) ===\n");
setTimeout(() => {
    console.log("Can request :", cb.canRequest()); // HALF_OPEN
    cb.recordSuccess(); // probe 1 success
    cb.recordSuccess(); // probe 2 success -> CLOSED

    console.log("State after recovery:", cb.state); // CLOSED
    console.log("Final snapshot:", cb.getSnapshot());
}, 6_000);