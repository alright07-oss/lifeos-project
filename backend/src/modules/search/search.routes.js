const express = require('express');
const { z } = require('zod');
const controller = require('./search.controller');
const { requireAuth } = require('../../middlewares/auth.middleware');
const validate = require('../../middlewares/validate.middleware');

const searchSchema = {
  query: z.object({
    q: z.string().trim().max(120).optional().default(''),
    type: z.enum(['ALL', 'TASK', 'GOAL', 'NOTE', 'JOURNAL', 'EVENT']).optional().default('ALL'),
    category: z.string().trim().optional(),
    status: z.string().trim().optional(),
    from: z.string().optional(),
    to: z.string().optional(),
    page: z.coerce.number().int().positive().optional(),
    limit: z.coerce.number().int().positive().max(100).optional(),
  }),
};

const router = express.Router();
router.use(requireAuth);
router.get('/', validate(searchSchema), controller.search);

module.exports = router;
