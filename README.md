# Circuit Breaker

A small Node.js example of the circuit breaker pattern for protecting calls to an unreliable downstream service.

The implementation lives in [circuitBreaker.js](circuitBreaker.js), with:

- A configurable breaker class
- Three circuit states: `CLOSED`, `OPEN`, and `HALF_OPEN`
- A small simulation script for local testing
- A usage example that wraps a payment service call

## What It Does

This circuit breaker helps prevent repeated calls to a failing dependency.

- `CLOSED`: requests are allowed as normal
- `OPEN`: requests are blocked after too many failures
- `HALF_OPEN`: a limited number of probe requests are allowed after the cooldown period

If all probe requests succeed in `HALF_OPEN`, the breaker resets back to `CLOSED`. If any probe fails, it immediately returns to `OPEN`.

## Project Files

- [circuitBreaker.js](circuitBreaker.js): core implementation
- [example.js](example.js): example usage with a payment service
- [simulate.js](simulate.js): local simulation of breaker transitions
- [package.json](package.json): package configuration

## Requirements

- Node.js 18+ recommended

## Install

There are no external dependencies.

```bash
npm install
```

## Run The Simulation

From the `circuit_breaker` directory:

```bash
npm test
```

This runs `simulate.js`, which:

1. Records 3 failures
2. Trips the circuit to `OPEN`
3. Waits for the cooldown window
4. Allows probe requests in `HALF_OPEN`
5. Resets to `CLOSED` after successful probes

## Usage

Create one circuit breaker per downstream service:

```js
import { CircuitBreaker } from './circuitBreaker.js';

const paymentServiceCB = new CircuitBreaker({
  failureThreshold: 3,
  cooldownMs: 10_000,
  halfOpenMaxRequests: 2
});
```

Before making a request, check whether the breaker allows it:

```js
if (!paymentServiceCB.canRequest()) {
  return { success: false, error: 'Service temporarily unavailable' };
}
```

After the request:

```js
paymentServiceCB.recordSuccess();
```

Or on failure:

```js
paymentServiceCB.recordFailure();
```

To inspect the current state:

```js
const status = paymentServiceCB.getSnapshot();
console.log(status);
```

## API

### `new CircuitBreaker(options)`

Creates a new circuit breaker.

Options:

- `failureThreshold` (default: `5`): number of failures before opening the circuit
- `cooldownMs` (default: `30000`): how long to wait before moving from `OPEN` to `HALF_OPEN`
- `halfOpenMaxRequests` (default: `3`): number of successful probe requests required to recover

### `canRequest()`

Returns `true` if a request is allowed, otherwise `false`.

Important behavior:

- In `OPEN`, requests are blocked until the cooldown completes
- Once the cooldown expires, the breaker automatically transitions to `HALF_OPEN`
- In `HALF_OPEN`, only a limited number of probe requests are allowed

### `recordSuccess()`

Call this after a successful downstream request.

- In `CLOSED`, it clears the failure count
- In `HALF_OPEN`, it tracks successful probes
- Once enough probes succeed, the circuit resets to `CLOSED`

### `recordFailure()`

Call this after a failed downstream request.

- In `CLOSED`, it increments the failure count
- Once the threshold is reached, the circuit opens
- In `HALF_OPEN`, any failure immediately re-opens the circuit

### `state`

Getter that returns the current breaker state.

Accessing `state` can also trigger the `OPEN -> HALF_OPEN` transition if the cooldown period has already elapsed.

### `getSnapshot()`

Returns a full snapshot object:

```js
{
  state,
  failureCount,
  lastFailureTimestamp,
  halfOpenRequestCount,
  halfOpenSuccessCount,
  config
}
```

This is useful for logging, health checks, and dashboards.

## Example Flow

The example in [example.js](example.js) wraps a payment service call like this:

1. Check `canRequest()`
2. Return a fallback response if the circuit is open
3. Call the downstream service
4. Record success or failure
5. Expose `getSnapshot()` for monitoring

## Notes

- This implementation tracks consecutive failures in normal operation
- Successful requests in `CLOSED` reset the failure count to `0`
- State transitions are logged with `console.log(...)`
- This is a clean learning/demo implementation and can be extended with retries, metrics, or custom fallback handlers
