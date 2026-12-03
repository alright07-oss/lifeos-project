const express = require('express');
const controller = require('./users.controller');
const { requireAuth } = require('../../middlewares/auth.middleware');
const validate = require('../../middlewares/validate.middleware');
const upload = require('../../middlewares/upload.middleware');
const {
  updateProfileSchema,
  changePasswordSchema,
  deleteAccountSchema,
} = require('./users.validator');

const router = express.Router();

router.use(requireAuth);

router.get('/me', controller.getMe);
router.patch('/me', validate(updateProfileSchema), controller.updateMe);
router.post('/me/avatar', upload.single('avatar'), controller.updateAvatar);
router.post('/change-password', validate(changePasswordSchema), controller.changePassword);
router.delete('/me', validate(deleteAccountSchema), controller.deleteMe);

module.exports = router;
