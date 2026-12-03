const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const compression = require('compression');
const cookieParser = require('cookie-parser');
const pinoHttp = require('pino-http');
const swaggerUi = require('swagger-ui-express');

const env = require('./config/env');
const logger = require('./config/logger');
const swaggerSpec = require('./config/swagger');
const { getDBStatus } = require('./config/db');
const { isRedisReady } = require('./config/redis');
const ApiError = require('./utils/ApiError');
const { sanitizeRequest } = require('./middlewares/sanitize.middleware');
const { apiLimiter } = require('./middlewares/rateLimit.middleware');
const { notFoundHandler, errorHandler } = require('./middlewares/error.middleware');

const authRoutes = require('./modules/auth/auth.routes');
const usersRoutes = require('./modules/users/users.routes');
const dashboardRoutes = require('./modules/dashboard/dashboard.routes');
const tasksRoutes = require('./modules/tasks/tasks.routes');
const goalsRoutes = require('./modules/goals/goals.routes');
const milestonesRoutes = require('./modules/milestones/milestones.routes');
const habitsRoutes = require('./modules/habits/habits.routes');
const habitCompletionsRoutes = require('./modules/habits/habitCompletions.routes');
const calendarRoutes = require('./modules/calendar/calendar.routes');
const notesRoutes = require('./modules/notes/notes.routes');
const focusRoutes = require('./modules/focus/focus.routes');
const financeRoutes = require('./modules/finance/finance.routes');
const journalRoutes = require('./modules/journal/journal.routes');
const notificationsRoutes = require('./modules/notifications/notifications.routes');
const analyticsRoutes = require('./modules/analytics/analytics.routes');
const searchRoutes = require('./modules/search/search.routes');

function createApp() {
  const app = express();
  app.set('trust proxy', 1);

  const allowedOrigins = env.CLIENT_URL.split(',').map((o) => o.trim().replace(/\/$/, ''));

  app.use(helmet());
  app.use(
    cors({
      origin(origin, callback) {
        const normalized = origin ? origin.replace(/\/$/, '') : origin;
        if (!normalized || allowedOrigins.includes(normalized)) {
          return callback(null, true);
        }
        return callback(ApiError.forbidden('Not allowed by CORS'));
      },
      credentials: true,
    })
  );
  app.use(compression());
  app.use(cookieParser());
  app.use(express.json({ limit: '1mb' }));
  app.use(express.urlencoded({ extended: true, limit: '1mb' }));
  app.use(sanitizeRequest);

  if (env.NODE_ENV !== 'test') {
    app.use(
      pinoHttp({
        logger,
        autoLogging: {
          ignore: (req) => req.url === '/health',
        },
      })
    );
  }

  app.get('/health', (req, res) => {
    const db = getDBStatus();
    const redis = env.REDIS_ENABLED ? isRedisReady() : 'disabled';
    const healthy = db.connected;
    return res.status(healthy ? 200 : 503).json({
      success: healthy,
      status: healthy ? 'ok' : 'degraded',
      uptimeSeconds: Math.round(process.uptime()),
      timestamp: new Date().toISOString(),
      dependencies: {
        mongodb: db.connected ? 'connected' : 'disconnected',
        redis: redis === true ? 'connected' : redis === 'disabled' ? 'disabled' : 'disconnected',
      },
    });
  });

  app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(swaggerSpec));
  app.get('/api-docs.json', (req, res) => res.json(swaggerSpec));

  const v1Router = express.Router();
  v1Router.use(apiLimiter());

  v1Router.use('/auth', authRoutes);
  v1Router.use('/users', usersRoutes);
  v1Router.use('/dashboard', dashboardRoutes);
  v1Router.use('/tasks', tasksRoutes);
  v1Router.use('/goals', goalsRoutes);
  v1Router.use('/milestones', milestonesRoutes);
  v1Router.use('/habits', habitsRoutes);
  v1Router.use('/habit-completions', habitCompletionsRoutes);
  v1Router.use('/calendar', calendarRoutes);
  v1Router.use('/notes', notesRoutes);
  v1Router.use('/focus', focusRoutes);
  v1Router.use('/finance', financeRoutes);
  v1Router.use('/journal', journalRoutes);
  v1Router.use('/notifications', notificationsRoutes);
  v1Router.use('/analytics', analyticsRoutes);
  v1Router.use('/search', searchRoutes);

  app.use('/api/v1', v1Router);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}

module.exports = createApp;
