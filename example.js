
import { CircuitBreaker } from './circuitBreaker.js';

// Initialise once per downstream service
const paymentServiceCB = new CircuitBreaker({
    failureThreshold: 3,       // trip after 3 consecutive failures
    cooldownMs: 10_000,        // wait 10 seconds before probing
    halfOpenMaxRequests: 2     // 2 successful probes required to recover
});

async function callPaymentService(orderId) {
    // 1. Check if requests are allowed
    if (!paymentServiceCB.canRequest()) {
        console.log("Circuit OPEN — returning fallback response");
        return { success: false, error: "Payment service temporarily unavailable" };
    }

    try {
        // 2. Make the actual service call
        const result = await fetch(`https://payment-service/charge/${orderId}`);
        const data = await result.json();

        // 3. Record success
        paymentServiceCB.recordSuccess();
        return data;
    } 
    catch (error) {
        // 4. Record failure
        paymentServiceCB.recordFailure();
        return { success: false, error: "Payment failed" };
    }
}

// Health check endpoint
function getCircuitStatus() {
    return paymentServiceCB.getSnapshot();
}
