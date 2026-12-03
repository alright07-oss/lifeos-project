const express = require('express');
const controller = require('./dashboard.controller');
const { requireAuth } = require('../../middlewares/auth.middleware');

const router = express.Router();

router.use(requireAuth);
router.get('/', controller.getDashboard);

module.exports = router;
