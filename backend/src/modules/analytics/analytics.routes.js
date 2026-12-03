const express = require('express');
const { z } = require('zod');
const controller = require('./analytics.controller');
const { requireAuth } = require('../../middlewares/auth.middleware');
const validate = require('../../middlewares/validate.middleware');

const querySchema = {
  query: z.object({
    range: z.enum(['7d', '30d', '90d']).optional().default('30d'),
  }),
};

const router = express.Router();
router.use(requireAuth);
router.get('/', validate(querySchema), controller.getOverview);

module.exports = router;
