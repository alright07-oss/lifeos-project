const express = require('express');
const { z } = require('zod');
const controller = require('./notifications.controller');
const { requireAuth } = require('../../middlewares/auth.middleware');
const validate = require('../../middlewares/validate.middleware');

const idParam = {
  params: z.object({ id: z.string().regex(/^[0-9a-fA-F]{24}$/, 'Invalid ID') }),
};

const listQuerySchema = {
  query: z.object({
    page: z.coerce.number().int().positive().optional(),
    limit: z.coerce.number().int().positive().max(100).optional(),
    isRead: z.enum(['true', 'false']).optional(),
  }),
};

const router = express.Router();

router.use(requireAuth);

router.get('/', validate(listQuerySchema), controller.listNotifications);
router.patch('/read-all', controller.markAllAsRead);
router.patch('/:id/read', validate(idParam), controller.markAsRead);
router.delete('/:id', validate(idParam), controller.deleteNotification);

module.exports = router;
