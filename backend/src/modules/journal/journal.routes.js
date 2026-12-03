const express = require('express');
const controller = require('./journal.controller');
const { requireAuth } = require('../../middlewares/auth.middleware');
const validate = require('../../middlewares/validate.middleware');
const {
  createJournalSchema,
  updateJournalSchema,
  listJournalSchema,
  journalIdSchema,
} = require('./journal.validator');

const router = express.Router();

router.use(requireAuth);

router.get('/reflections', controller.getReflections);
router.post('/', validate(createJournalSchema), controller.createEntry);
router.get('/', validate(listJournalSchema), controller.listEntries);
router.get('/:id', validate(journalIdSchema), controller.getEntry);
router.patch('/:id', validate(updateJournalSchema), controller.updateEntry);
router.delete('/:id', validate(journalIdSchema), controller.deleteEntry);

module.exports = router;
