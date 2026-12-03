# LifeOS REST API v1 Documentation

Interactive OpenAPI / Swagger documentation is served at `/api-docs` (and raw JSON at `/api-docs.json`) when the backend server is running.

## Response Envelope

### Success
```json
{
  "success": true,
  "message": "Task created successfully",
  "data": {}
}
```

### Error
```json
{
  "success": false,
  "message": "Validation failed",
  "errors": [{ "field": "title", "message": "Required" }]
}
```

## Endpoints by Domain

| Module | Endpoints |
| :--- | :--- |
| **Auth** | `POST /auth/register`, `POST /auth/login`, `POST /auth/google`, `POST /auth/refresh`, `POST /auth/logout`, `POST /auth/logout-all`, `POST /auth/verify-email`, `POST /auth/resend-verification`, `POST /auth/forgot-password`, `POST /auth/reset-password`, `GET /auth/me`, `GET /auth/sessions`, `DELETE /auth/sessions/:sessionId` |
| **Users** | `GET /users/me`, `PATCH /users/me`, `POST /users/me/avatar`, `POST /users/change-password`, `DELETE /users/me` |
| **Dashboard** | `GET /dashboard` |
| **Tasks** | `POST /tasks`, `GET /tasks`, `GET /tasks/:id`, `PATCH /tasks/:id`, `POST /tasks/:id/complete`, `POST /tasks/:id/duplicate`, `POST /tasks/:id/archive`, `DELETE /tasks/:id`, `PATCH /tasks/bulk`, `POST /tasks/:id/subtasks`, `PATCH /tasks/:id/subtasks/:subtaskId`, `DELETE /tasks/:id/subtasks/:subtaskId` |
| **Goals** | `POST /goals`, `GET /goals`, `GET /goals/:id`, `PATCH /goals/:id`, `DELETE /goals/:id` |
| **Milestones** | `POST /milestones`, `GET /milestones`, `PATCH /milestones/:id`, `DELETE /milestones/:id` |
| **Habits** | `POST /habits`, `GET /habits`, `GET /habits/:id/stats`, `PATCH /habits/:id`, `DELETE /habits/:id`, `POST /habits/:id/complete`, `DELETE /habits/:id/complete` |
| **Habit Completions** | `GET /habit-completions`, `POST /habit-completions`, `DELETE /habit-completions/:id` |
| **Calendar** | `GET /calendar`, `GET /calendar/upcoming`, `POST /calendar`, `PATCH /calendar/:id`, `DELETE /calendar/:id`, `POST /calendar/schedule-task` |
| **Notes** | `POST /notes`, `GET /notes`, `GET /notes/:id`, `PATCH /notes/:id`, `DELETE /notes/:id` |
| **Focus** | `GET /focus/active`, `GET /focus/stats`, `GET /focus`, `POST /focus/start`, `POST /focus/:id/pause`, `POST /focus/:id/resume`, `POST /focus/:id/complete`, `POST /focus/:id/cancel` |
| **Finance** | `GET /finance/summary`, `POST /finance/transactions`, `GET /finance/transactions`, `PATCH /finance/transactions/:id`, `DELETE /finance/transactions/:id`, `POST /finance/budgets`, `GET /finance/budgets`, `DELETE /finance/budgets/:id` |
| **Journal** | `GET /journal/reflections`, `POST /journal`, `GET /journal`, `GET /journal/:id`, `PATCH /journal/:id`, `DELETE /journal/:id` |
| **Notifications** | `GET /notifications`, `PATCH /notifications/read-all`, `PATCH /notifications/:id/read`, `DELETE /notifications/:id` |
| **Analytics** | `GET /analytics?range=7d\|30d\|90d` |
| **Search** | `GET /search?q=...&type=ALL\|TASK\|GOAL\|NOTE\|JOURNAL\|EVENT` |
| **Health** | `GET /health` |
