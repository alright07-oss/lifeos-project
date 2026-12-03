const express = require('express');
const controller = require('./notes.controller');
const { requireAuth } = require('../../middlewares/auth.middleware');
const validate = require('../../middlewares/validate.middleware');
const {
  createNoteSchema,
  updateNoteSchema,
  listNotesSchema,
  noteIdSchema,
} = require('./notes.validator');

const router = express.Router();

router.use(requireAuth);

router.post('/', validate(createNoteSchema), controller.createNote);
router.get('/', validate(listNotesSchema), controller.listNotes);
router.get('/:id', validate(noteIdSchema), controller.getNote);
router.patch('/:id', validate(updateNoteSchema), controller.updateNote);
router.delete('/:id', validate(noteIdSchema), controller.deleteNote);

module.exports = router;
