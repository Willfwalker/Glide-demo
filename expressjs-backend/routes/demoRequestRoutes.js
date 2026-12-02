const express = require('express');
const router = express.Router();
const demoRequestController = require('../controllers/demoRequestController');

// POST /api/demo-request - Submit a demo request
router.post('/', demoRequestController.submitDemoRequest);

module.exports = router;
