/**
 * Webhook Test Helpers
 * Utilities for testing Stripe webhooks
 */

const crypto = require('crypto');

/**
 * Generate valid Stripe webhook signature
 * @param {Object} payload - Webhook event payload
 * @param {string} secret - Webhook secret
 * @param {number} timestamp - Optional timestamp (defaults to now)
 * @returns {string} Stripe signature header
 */
function generateWebhookSignature(payload, secret, timestamp = null) {
  const ts = timestamp || Math.floor(Date.now() / 1000);
  const payloadString = typeof payload === 'string' ? payload : JSON.stringify(payload);

  const signedPayload = `${ts}.${payloadString}`;
  const signature = crypto
    .createHmac('sha256', secret)
    .update(signedPayload)
    .digest('hex');

  return `t=${ts},v1=${signature}`;
}

/**
 * Create webhook event payload with proper structure
 * @param {string} type - Event type (e.g., 'checkout.session.completed')
 * @param {Object} data - Event data object
 * @returns {Object} Webhook event payload
 */
function createWebhookEvent(type, data) {
  return {
    id: `evt_test_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
    type: type,
    data: {
      object: data,
    },
    created: Math.floor(Date.now() / 1000),
    api_version: '2023-10-16',
    livemode: false,
  };
}

/**
 * Create webhook request payload and headers
 * @param {string} eventType - Event type
 * @param {Object} eventData - Event data
 * @param {string} webhookSecret - Webhook secret
 * @returns {Object} { payload, headers }
 */
function createWebhookRequest(eventType, eventData, webhookSecret) {
  const event = createWebhookEvent(eventType, eventData);
  const payload = JSON.stringify(event);
  const signature = generateWebhookSignature(event, webhookSecret);

  return {
    payload: event,
    rawPayload: payload,
    headers: {
      'stripe-signature': signature,
      'content-type': 'application/json',
    },
  };
}

/**
 * Simulate sending a webhook to Express app (for integration tests)
 * @param {Object} app - Express app instance
 * @param {string} eventType - Event type
 * @param {Object} eventData - Event data
 * @param {string} webhookSecret - Webhook secret
 * @returns {Object} Supertest request
 */
function simulateWebhook(request, eventType, eventData, webhookSecret) {
  const { payload, headers } = createWebhookRequest(eventType, eventData, webhookSecret);

  return request
    .post('/api/webhooks/stripe')
    .set(headers)
    .send(payload);
}

module.exports = {
  generateWebhookSignature,
  createWebhookEvent,
  createWebhookRequest,
  simulateWebhook,
};
