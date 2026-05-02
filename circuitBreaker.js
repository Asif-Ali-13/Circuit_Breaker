
/**
 * Circuit Breaker States
 */
export const CircuitBreakerState = Object.freeze({
    CLOSED: "CLOSED",         // Normal operation — requests flow freely
    OPEN: "OPEN",             // Failure detected — all requests blocked
    HALF_OPEN: "HALF_OPEN"    // Recovery test — limited requests allowed
});

export class CircuitBreaker {

    constructor(options = {}) {
        // Configurable thresholds 
        this.failureThreshold = options.failureThreshold ?? 5;
        this.cooldownMs = options.cooldownMs ?? 30_000;
        this.halfOpenMaxRequests = options.halfOpenMaxRequests ?? 3;

        // Internal state 
        this.currentState = CircuitBreakerState.CLOSED;
        this.failureCount = 0;
        this.lastFailureTimestamp = 0;

        this.halfOpenRequestCount = 0;
        this.halfOpenSuccessCount = 0;
    }

    /**
     * Checks if the cooldown period has passed since the last failure
     */
    isCooldownComplete() {
        return Date.now() - this.lastFailureTimestamp >= this.cooldownMs;
    }

    /**
     * Central method for transitioning between states
     * Resets HALF_OPEN counters whenever entering that state
     */
    transitionTo(newState) {
        const prevState = this.currentState;
        this.currentState = newState;
        console.log(`[CB] ${prevState} -> ${newState}`);

        if (newState === CircuitBreakerState.HALF_OPEN) {
            this.halfOpenRequestCount = 0;
            this.halfOpenSuccessCount = 0;
        }
    }

    /**
     * Trips the circuit to OPEN state
     * Called when failure threshold is exceeded OR a probe fails in HALF_OPEN
     */
    tripCircuit() {
        this.lastFailureTimestamp = Date.now();
        this.transitionTo(CircuitBreakerState.OPEN);
    }

    /**
     * Resets everything back to healthy CLOSED state
     * Called when HALF_OPEN probes all succeed
     */
    resetCircuit() {
        this.currentState = CircuitBreakerState.CLOSED;
        this.failureCount = 0;
        this.halfOpenRequestCount = 0;
        this.halfOpenSuccessCount = 0;
        console.log("[CB] Circuit RESET -> CLOSED");
    }

    /**
     * Returns the current state.
     * Automatically transitions OPEN -> HALF_OPEN once cooldown has elapsed.
     */
    get state() {
        if (
            this.currentState === CircuitBreakerState.OPEN &&
            this.isCooldownComplete()
        ) {
            this.transitionTo(CircuitBreakerState.HALF_OPEN);
        }
        return this.currentState;
    }

    /**
     * Call this before making any request.
     * Returns true if the request is allowed, false if it should be blocked.
     */
    canRequest() {
        // triggers OPEN->HALF_OPEN if cooldown complete
        const state = this.state;  

        if (state === CircuitBreakerState.CLOSED) return true;
        if (state === CircuitBreakerState.OPEN) return false;

        // HALF_OPEN: allow only up to the probe limit
        if (state === CircuitBreakerState.HALF_OPEN) {
            if (this.halfOpenRequestCount < this.halfOpenMaxRequests) {
                this.halfOpenRequestCount++;
                return true;
            }
            return false;
        }
        return false;
    }

    /**
     * Call this when a request succeeds.
     */
    recordSuccess() {
        if (this.currentState === CircuitBreakerState.HALF_OPEN) {
            this.halfOpenSuccessCount++;

            // Only close once ALL probe requests have succeeded
            if (this.halfOpenSuccessCount >= this.halfOpenMaxRequests) {
                this.resetCircuit();
            }
            return;
        }

        // In CLOSED state: reset failure count on success
        if (this.failureCount > 0) {
            this.failureCount = 0;
        }
    }

    /**
     * Call this when a request fails.
     */
    recordFailure() {
        // Any failure in HALF_OPEN immediately re-opens the circuit
        if (this.currentState === CircuitBreakerState.HALF_OPEN) {
            this.tripCircuit();
            return;
        }

        // In CLOSED state: increment and check threshold
        this.failureCount++;
        this.lastFailureTimestamp = Date.now();
        if (this.failureCount >= this.failureThreshold) {
            this.tripCircuit();
        }
    }

    /**
     * Returns a snapshot of the full circuit breaker state.
     * Use this for logging, health checks, or dashboards.
     */
    getSnapshot() {
        return {
            state: this.state,
            failureCount: this.failureCount,
            lastFailureTimestamp: this.lastFailureTimestamp,
            halfOpenRequestCount: this.halfOpenRequestCount,
            halfOpenSuccessCount: this.halfOpenSuccessCount,
            config: {
                failureThreshold: this.failureThreshold,
                cooldownMs: this.cooldownMs,
                halfOpenMaxRequests: this.halfOpenMaxRequests
            }
        };
    }
}

