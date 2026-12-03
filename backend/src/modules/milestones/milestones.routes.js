const express = require('express');
const controller = require('./milestones.controller');
const { requireAuth } = require('../../middlewares/auth.middleware');
const validate = require('../../middlewares/validate.middleware');
const {
  createMilestoneSchema,
  updateMilestoneSchema,
  listMilestonesSchema,
  milestoneIdSchema,
} = require('./milestones.validator');

const router = express.Router();

router.use(requireAuth);

router.post('/', validate(createMilestoneSchema), controller.createMilestone);
router.get('/', validate(listMilestonesSchema), controller.listMilestones);
router.patch('/:id', validate(updateMilestoneSchema), controller.updateMilestone);
router.delete('/:id', validate(milestoneIdSchema), controller.deleteMilestone);

module.exports = router;
