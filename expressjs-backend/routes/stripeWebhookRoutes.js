const express = require('express');
const stripeWebhookController = require('../controllers/stripeWebhookController');

const router = express.Router();

/**
 * Stripe Webhook Routes
 * IMPORTANT: Webhooks use raw body, not JSON parsed body
 * Stripe signature verification requires the raw request body
 */

// Stripe webhook endpoint - NO auth middleware, uses Stripe signature verification
// Raw body middleware is applied in server.js before this route
router.post('/stripe', stripeWebhookController.handleWebhook);

module.exports = router;
