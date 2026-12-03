const express = require('express');
const controller = require('./calendar.controller');
const { requireAuth } = require('../../middlewares/auth.middleware');
const validate = require('../../middlewares/validate.middleware');
const {
  createEventSchema,
  updateEventSchema,
  listEventsSchema,
  scheduleTaskSchema,
  eventIdSchema,
  upcomingEventsSchema,
} = require('./calendar.validator');

const router = express.Router();

router.use(requireAuth);

router.get('/upcoming', validate(upcomingEventsSchema), controller.getUpcoming);
router.post('/schedule-task', validate(scheduleTaskSchema), controller.scheduleTask);
router.post('/', validate(createEventSchema), controller.createEvent);
router.get('/', validate(listEventsSchema), controller.listEvents);
router.patch('/:id', validate(updateEventSchema), controller.updateEvent);
router.delete('/:id', validate(eventIdSchema), controller.deleteEvent);

module.exports = router;
