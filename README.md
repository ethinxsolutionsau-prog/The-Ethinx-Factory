# ETHINX - Sovereign Operations Cockpit

A modern SaaS control plane for designing, running, and monitoring agent-driven workflows (automation, content, design, distribution) from a single, human-centered dashboard.

## 🚀 Features

### Authentication & Access
- ✅ Email + password authentication
- ✅ JWT-based secure sessions
- ✅ Protected routes (no anonymous access)
- ✅ Password reset flow (token-based)
- ✅ Single-tenant architecture (multi-tenant ready)

### Main Cockpit Dashboard
- ✅ Real-time workflow status tiles (running, idle, failed, queued)
- ✅ Recent runs display (last 10 executions with timestamps)
- ✅ Alerts & Errors panel (failed runs, integration issues)
- ✅ Quick actions bar (Create workflow, Run workflow, View logs)
- ✅ Activity feed (timeline of recent events)
- ✅ Auto-refresh every 10 seconds

### Workflows & Agents
**Workflows List View:**
- ✅ Table/list with name, status, last run time, last run result
- ✅ Filter and search capabilities
- ✅ Quick actions (Run, Edit, Delete)

**Workflow Detail View:**
- ✅ Full workflow information
- ✅ Description, tags, and categorization
- ✅ Step-by-step workflow builder
- ✅ Run history with detailed logs

**Workflow Builder/Editor:**
- ✅ Visual step sequencer
- ✅ Support for multiple step types:
  - **AI Step**: Call AI models (OpenAI, Anthropic) with prompt templates
  - **HTTP Step**: Make API requests with full configuration
  - **Log Step**: Write messages to execution logs
  - **Transform Step**: Data transformation between steps
- ✅ Variable substitution (`{step_N_output}`)
- ✅ Step reordering (drag/move up/down)
- ✅ Configuration forms for each step type

### Run Engine & Logs
- ✅ Sequential step execution
- ✅ Persistent run history with full details:
  - Start/end timestamps
  - Duration tracking
  - Per-step status and outputs
  - Error capture and reporting
- ✅ Real-time status updates (auto-refresh every 3-5 seconds)
- ✅ Detailed step-by-step execution logs
- ✅ Input/output capture for each step

### Integrations & Connectors
**AI Connector:**
- ✅ OpenAI integration
- ✅ Anthropic integration support
- ✅ Secure API key storage (encrypted)
- ✅ Configurable models and parameters

**HTTP Connector:**
- ✅ Full REST API support (GET, POST, PUT, PATCH, DELETE)
- ✅ Custom headers and body
- ✅ Response capture

**Logging Connector:**
- ✅ Console logging
- ✅ Workflow execution logs

### Settings & Configuration
**Profile & Account:**
- ✅ Name and email management
- ✅ Password change functionality
- ✅ Secure authentication

**API Keys / Integrations:**
- ✅ Encrypted storage for API keys
- ✅ Masked display of sensitive keys
- ✅ Support for multiple providers
- ✅ Easy key management UI

**System Settings:**
- ✅ Timezone configuration
- ✅ Notification preferences
- ✅ Theme settings (dark mode default)

## 🎨 Design & UX

### Visual Style
- ✅ Modern, minimal, high-clarity SaaS dashboard
- ✅ **Dark mode as default** (light mode ready)
- ✅ Cockpit/control center aesthetic
- ✅ Subtle cyberpunk accents with glows and gradients

### Color System
- **Primary**: Cyan/Teal (#06B6D4) - for main actions and accents
- **Background**: Deep charcoal/dark gray (#0A0E14, #111827)
- **Status Colors**:
  - ✅ Green (#10B981) - Success
  - ⚠️ Amber (#F59E0B) - Warning/Queued
  - ❌ Red (#EF4444) - Error/Failed
  - ℹ️ Blue (#3B82F6) - Info/Running

### UX Principles
- ✅ Plain language labels (no jargon)
- ✅ Clear visual hierarchy
- ✅ Generous spacing and large typography
- ✅ Every screen answers: "What's happening?" and "What can I do next?"
- ✅ Comprehensive test IDs for all interactive elements

## 🛠 Technical Stack

### Frontend
- **Framework**: React 19
- **Routing**: React Router DOM v7
- **Styling**: Tailwind CSS 3.4
- **UI Components**: Radix UI primitives
- **Icons**: Lucide React
- **HTTP Client**: Axios
- **Date Handling**: date-fns 4.1

### Backend
- **Framework**: FastAPI 0.110
- **Database**: MongoDB with Motor (async driver)
- **Authentication**: JWT with bcrypt password hashing
- **Encryption**: Cryptography (Fernet) for API keys
- **HTTP Client**: httpx for external API calls
- **Validation**: Pydantic v2

### Database Schema
```javascript
// MongoDB Collections
Users: {
  id: UUID,
  email: string,
  password_hash: string,
  name: string,
  created_at: datetime
}

Workflows: {
  id: UUID,
  user_id: UUID,
  name: string,
  description: string,
  tags: string[],
  steps: WorkflowStep[],
  status: 'active' | 'inactive',
  created_at: datetime,
  updated_at: datetime,
  last_run: datetime?,
  last_run_status: string?
}

Runs: {
  id: UUID,
  workflow_id: UUID,
  workflow_name: string,
  user_id: UUID,
  status: 'queued' | 'running' | 'success' | 'failed',
  start_time: datetime?,
  end_time: datetime?,
  duration: float?,
  steps_log: StepLog[],
  error: string?
}

Settings: {
  id: UUID,
  user_id: UUID,
  api_keys: { [key: string]: encrypted_string },
  preferences: {
    timezone: string,
    notifications_enabled: boolean,
    theme: string
  }
}

ActivityLogs: {
  id: UUID,
  user_id: UUID,
  action: string,
  entity_type: string,
  entity_id: UUID,
  timestamp: datetime,
  details: object
}
```

## 📁 Project Structure

```
/app/
├── backend/
│   ├── server.py           # Main FastAPI application
│   ├── requirements.txt    # Python dependencies
│   └── .env               # Environment variables
├── frontend/
│   ├── src/
│   │   ├── components/
│   │   │   ├── Layout.js           # Main layout with sidebar
│   │   │   └── ProtectedRoute.js   # Auth route guard
│   │   ├── context/
│   │   │   └── AuthContext.js      # Authentication state
│   │   ├── lib/
│   │   │   ├── api.js              # API client
│   │   │   └── utils.js            # Utility functions
│   │   ├── pages/
│   │   │   ├── Login.js            # Login page
│   │   │   ├── Register.js         # Registration page
│   │   │   ├── Cockpit.js          # Main dashboard
│   │   │   ├── Workflows.js        # Workflows list
│   │   │   ├── WorkflowEditor.js   # Workflow builder
│   │   │   ├── Runs.js             # Runs list
│   │   │   ├── RunDetail.js        # Run detail view
│   │   │   ├── Settings.js         # Settings page
│   │   │   └── Activity.js         # Activity log
│   │   ├── App.js                  # Main app with routing
│   │   ├── App.css                 # Global styles
│   │   └── index.js                # Entry point
│   ├── package.json
│   ├── tailwind.config.js
│   └── .env
└── README.md
```

## 🚦 Getting Started

### Prerequisites
- Node.js 18+ and Yarn
- Python 3.11+
- MongoDB

### Environment Variables

**Backend (.env):**
```env
MONGO_URL=mongodb://localhost:27017
DB_NAME=ethinx_db
CORS_ORIGINS=*
JWT_SECRET_KEY=your-secret-key-change-in-production
ENCRYPTION_KEY=your-fernet-key-32-bytes-base64
```

**Frontend (.env):**
```env
REACT_APP_BACKEND_URL=https://your-app.preview.emergentagent.com
WDS_SOCKET_PORT=443
ENABLE_HEALTH_CHECK=false
```

### Installation

1. **Install Backend Dependencies:**
```bash
cd /app/backend
pip install -r requirements.txt
```

2. **Install Frontend Dependencies:**
```bash
cd /app/frontend
yarn install
```

3. **Start Services:**
```bash
# Using supervisor (recommended)
sudo supervisorctl restart all

# Or manually
# Backend (terminal 1)
cd /app/backend
uvicorn server:app --host 0.0.0.0 --port 8001 --reload

# Frontend (terminal 2)
cd /app/frontend
yarn start
```

4. **Access the Application:**
- Frontend: http://localhost:3000
- Backend API: http://localhost:8001
- API Docs: http://localhost:8001/docs
- Health Check: http://localhost:8001/api/health

## 📖 API Endpoints

### Authentication
- `POST /api/auth/register` - Create new account
- `POST /api/auth/login` - Login
- `GET /api/auth/me` - Get current user
- `POST /api/auth/password-reset-request` - Request password reset
- `POST /api/auth/password-reset` - Reset password

### Profile
- `PUT /api/profile` - Update profile

### Workflows
- `GET /api/workflows` - List all workflows
- `POST /api/workflows` - Create workflow
- `GET /api/workflows/{id}` - Get workflow
- `PUT /api/workflows/{id}` - Update workflow
- `DELETE /api/workflows/{id}` - Delete workflow

### Runs
- `GET /api/runs` - List all runs
- `POST /api/runs` - Create/start a run
- `GET /api/runs/{id}` - Get run details

### Settings
- `GET /api/settings` - Get settings
- `PUT /api/settings/api-keys` - Update API keys
- `PUT /api/settings/preferences` - Update preferences

### Dashboard
- `GET /api/dashboard` - Get dashboard data

### Health
- `GET /api/health` - Health check

## 🔒 Security Features

- ✅ JWT-based authentication with secure token generation
- ✅ Bcrypt password hashing
- ✅ Fernet encryption for API keys at rest
- ✅ Protected API routes with middleware
- ✅ CORS configuration
- ✅ Input validation with Pydantic
- ✅ SQL injection prevention (NoSQL with parameterized queries)
- ✅ XSS protection (React auto-escaping)

## 🧪 Testing

### Backend Testing
```bash
# Health check
curl http://localhost:8001/api/health

# Register
curl -X POST http://localhost:8001/api/auth/register \
  -H "Content-Type: application/json" \
  -d '{"email":"test@example.com","password":"test123","name":"Test User"}'

# Create workflow
curl -X POST http://localhost:8001/api/workflows \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer YOUR_TOKEN" \
  -d '{"name":"Test","description":"Test workflow","tags":[],"steps":[]}'
```

### Frontend Testing
All interactive elements have `data-testid` attributes for automated testing:
- `login-email-input`, `login-password-input`, `login-submit-button`
- `workflow-name-input`, `add-step-button`, `save-workflow-button`
- `run-workflow-button`, `nav-cockpit`, `nav-workflows`, etc.

## 🎯 User Flows

### 1. First Time User
1. Navigate to the app
2. Click "Sign up" → Register page
3. Enter name, email, password → Create account
4. Redirect to Cockpit (dashboard)
5. Click "Create Workflow" → Workflow editor
6. Design workflow with steps
7. Save and run workflow
8. View results in Runs page

### 2. Creating a Workflow
1. Go to Workflows page
2. Click "Create Workflow"
3. Enter name, description, tags
4. Add steps (AI, HTTP, Log, Transform)
5. Configure each step
6. Save workflow
7. Run workflow from detail view

### 3. Running & Monitoring
1. Select workflow from list
2. Click "Run" button
3. View real-time status on Cockpit
4. Click run to see detailed logs
5. Review step-by-step execution
6. Check outputs and errors

## 📈 Future Enhancements

- [ ] Multi-tenant support
- [ ] Real-time WebSocket updates
- [ ] Workflow scheduling/cron
- [ ] Email integration for password reset
- [ ] More AI providers (Gemini, etc.)
- [ ] Workflow templates library
- [ ] Team collaboration features
- [ ] Advanced analytics and charts
- [ ] Export/import workflows
- [ ] Workflow versioning

## 🐛 Known Issues & Notes

1. **Async Workflow Execution**: The workflow execution engine uses `asyncio.create_task()` which may need refinement for production use. Consider using Celery or similar task queue for robust background job processing.

2. **Password Reset**: Currently logs reset tokens to console. Integrate email service (SendGrid, Resend) for production.

3. **Error Handling**: Dashboard aggregation needs additional error handling for edge cases.

## 📝 License

Proprietary - ETHINX Operations Cockpit

---

**Built with ❤️ for modern operators and automation enthusiasts**

For support or questions, contact: [support@ethinx.com]
