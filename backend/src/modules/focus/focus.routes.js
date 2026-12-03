const express = require('express');
const controller = require('./focus.controller');
const { requireAuth } = require('../../middlewares/auth.middleware');
const validate = require('../../middlewares/validate.middleware');
const {
  startFocusSchema,
  sessionIdSchema,
  listFocusSchema,
} = require('./focus.validator');

const router = express.Router();

router.use(requireAuth);

router.get('/active', controller.getActive);
router.get('/stats', controller.getStats);
router.get('/', validate(listFocusSchema), controller.listSessions);
router.post('/start', validate(startFocusSchema), controller.startSession);
router.post('/:id/pause', validate(sessionIdSchema), controller.pauseSession);
router.post('/:id/resume', validate(sessionIdSchema), controller.resumeSession);
router.post('/:id/complete', validate(sessionIdSchema), controller.completeSession);
router.post('/:id/cancel', validate(sessionIdSchema), controller.cancelSession);

module.exports = router;
