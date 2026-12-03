const express = require('express');
const controller = require('./habits.controller');
const { requireAuth } = require('../../middlewares/auth.middleware');
const validate = require('../../middlewares/validate.middleware');
const {
  createCompletionSchema,
  listCompletionsSchema,
  completionIdSchema,
} = require('./habits.validator');

const router = express.Router();

router.use(requireAuth);

router.get('/', validate(listCompletionsSchema), controller.listCompletions);
router.post('/', validate(createCompletionSchema), controller.createCompletion);
router.delete('/:id', validate(completionIdSchema), controller.deleteCompletion);

module.exports = router;
