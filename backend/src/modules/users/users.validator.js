const { z } = require('zod');
const { isValidTimeZone } = require('../../utils/date');

const updateProfileSchema = {
  body: z
    .object({
      name: z.string().trim().min(2).max(80).optional(),
      timezone: z
        .string()
        .trim()
        .refine((tz) => isValidTimeZone(tz), 'Invalid IANA timezone')
        .optional(),
      preferences: z
        .object({
          theme: z.enum(['light', 'dark', 'system']).optional(),
          emailNotifications: z.boolean().optional(),
          dailyDigestHour: z.number().int().min(0).max(23).optional(),
          pomodoroFocusMinutes: z.number().int().min(5).max(180).optional(),
          pomodoroBreakMinutes: z.number().int().min(1).max(60).optional(),
        })
        .optional(),
    })
    .refine((data) => Object.keys(data).length > 0, {
      message: 'At least one field must be provided to update profile',
    }),
};

const changePasswordSchema = {
  body: z.object({
    currentPassword: z.string().min(1, 'Current password is required'),
    newPassword: z
      .string()
      .min(8, 'New password must be at least 8 characters')
      .max(128)
      .regex(/[A-Z]/, 'Password must contain at least one uppercase letter')
      .regex(/[a-z]/, 'Password must contain at least one lowercase letter')
      .regex(/[0-9]/, 'Password must contain at least one number'),
  }),
};

const deleteAccountSchema = {
  body: z
    .object({
      password: z.string().optional(),
      confirmText: z.string().optional(),
    })
    .optional(),
};

module.exports = {
  updateProfileSchema,
  changePasswordSchema,
  deleteAccountSchema,
};
