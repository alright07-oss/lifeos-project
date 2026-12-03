const swaggerJsdoc = require('swagger-jsdoc');
const env = require('./env');

const options = {
  definition: {
    openapi: '3.0.3',
    info: {
      title: 'LifeOS API',
      version: '1.0.0',
      description:
        'LifeOS – Personal Productivity Management System REST API. All personal resources require Bearer JWT authentication.',
    },
    servers: [
      {
        url: `${env.API_BASE_URL}/api/v1`,
        description: 'Primary API v1',
      },
    ],
    components: {
      securitySchemes: {
        bearerAuth: {
          type: 'http',
          scheme: 'bearer',
          bearerFormat: 'JWT',
        },
      },
      schemas: {
        ApiSuccess: {
          type: 'object',
          properties: {
            success: { type: 'boolean', example: true },
            message: { type: 'string' },
            data: { type: 'object' },
          },
        },
        ApiError: {
          type: 'object',
          properties: {
            success: { type: 'boolean', example: false },
            message: { type: 'string' },
            errors: { type: 'array', items: { type: 'object' } },
          },
        },
      },
    },
    security: [{ bearerAuth: [] }],
    paths: {
      '/auth/register': { post: { tags: ['Auth'], summary: 'Register a new user account' } },
      '/auth/login': { post: { tags: ['Auth'], summary: 'Authenticate and receive tokens' } },
      '/auth/refresh': { post: { tags: ['Auth'], summary: 'Rotate refresh token cookie and access JWT' } },
      '/auth/logout': { post: { tags: ['Auth'], summary: 'Revoke current refresh session' } },
      '/auth/google': { post: { tags: ['Auth'], summary: 'Sign in with Google ID token' } },
      '/auth/verify-email': { post: { tags: ['Auth'], summary: 'Verify user email with token' } },
      '/auth/forgot-password': { post: { tags: ['Auth'], summary: 'Queue password reset email' } },
      '/auth/reset-password': { post: { tags: ['Auth'], summary: 'Reset password using token' } },
      '/auth/sessions': { get: { tags: ['Auth'], summary: 'List active device sessions' } },
      '/users/me': {
        get: { tags: ['Users'], summary: 'Get authenticated profile' },
        patch: { tags: ['Users'], summary: 'Update profile and preferences' },
        delete: { tags: ['Users'], summary: 'Delete account permanently' },
      },
      '/dashboard': { get: { tags: ['Dashboard'], summary: 'Get cached personal dashboard summary' } },
      '/tasks': {
        get: { tags: ['Tasks'], summary: 'List filtered, sorted, paginated tasks' },
        post: { tags: ['Tasks'], summary: 'Create a task' },
      },
      '/tasks/bulk': { patch: { tags: ['Tasks'], summary: 'Bulk update, archive, or delete tasks' } },
      '/goals': {
        get: { tags: ['Goals'], summary: 'List goals with milestones' },
        post: { tags: ['Goals'], summary: 'Create goal with optional initial milestones' },
      },
      '/milestones': {
        get: { tags: ['Milestones'], summary: 'List milestones' },
        post: { tags: ['Milestones'], summary: 'Add milestone to a goal' },
      },
      '/habits': {
        get: { tags: ['Habits'], summary: 'List habits with 30d completion rates' },
        post: { tags: ['Habits'], summary: 'Create a habit' },
      },
      '/habit-completions': {
        get: { tags: ['Habits'], summary: 'List habit completion records' },
        post: { tags: ['Habits'], summary: 'Log a unique habit completion' },
      },
      '/calendar': {
        get: { tags: ['Calendar'], summary: 'List events and task deadlines in date range' },
        post: { tags: ['Calendar'], summary: 'Create a calendar event' },
      },
      '/notes': {
        get: { tags: ['Notes'], summary: 'List searchable notes' },
        post: { tags: ['Notes'], summary: 'Create a note' },
      },
      '/focus/start': { post: { tags: ['Focus'], summary: 'Start server-authoritative focus session' } },
      '/finance/summary': { get: { tags: ['Finance'], summary: 'Get monthly financial summary' } },
      '/finance/transactions': {
        get: { tags: ['Finance'], summary: 'List transactions' },
        post: { tags: ['Finance'], summary: 'Create income or expense transaction' },
      },
      '/finance/budgets': {
        get: { tags: ['Finance'], summary: 'List monthly budgets with utilization' },
        post: { tags: ['Finance'], summary: 'Create or update category budget' },
      },
      '/journal': {
        get: { tags: ['Journal'], summary: 'List private journal entries' },
        post: { tags: ['Journal'], summary: 'Create journal entry' },
      },
      '/notifications': {
        get: { tags: ['Notifications'], summary: 'List notifications and unread count' },
      },
      '/analytics': { get: { tags: ['Analytics'], summary: 'Get aggregated productivity & expense analytics' } },
      '/search': { get: { tags: ['Search'], summary: 'Global search across tasks, goals, notes, journal, events' } },
    },
  },
  apis: [],
};

const swaggerSpec = swaggerJsdoc(options);

module.exports = swaggerSpec;
