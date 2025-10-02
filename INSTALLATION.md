# AI-Powered Study Planner - Installation Guide

## Prerequisites

Before installing the application, ensure you have the following installed on your system:

### Required Software
- **Node.js** (v16 or higher) - [Download](https://nodejs.org/)
- **Python** (v3.8 or higher) - [Download](https://python.org/)
- **MongoDB** (v4.4 or higher) - [Installation Guide](https://docs.mongodb.com/manual/installation/)
- **Git** - [Download](https://git-scm.com/)

### Optional but Recommended
- **Redis** (for session management) - [Installation Guide](https://redis.io/download)
- **PM2** (for production deployment) - `npm install -g pm2`

## Installation

### Method 1: Automated Setup (Recommended)

1. **Clone the repository:**
   ```bash
   git clone <repository-url>
   cd study_planner_app
   ```

2. **Run the setup script:**
   ```bash
   ./setup.sh
   ```

3. **Configure environment variables:**
   - Edit `backend/.env` with your configuration
   - Update database connection strings, JWT secrets, etc.

### Method 2: Manual Setup

#### 1. Backend Setup

```bash
cd backend
npm install
cp .env.example .env
# Edit .env file with your configuration
```

#### 2. AI Services Setup

```bash
cd ai_services
python3 -m venv venv
source venv/bin/activate  # On Windows: venv\Scripts\activate
pip install -r requirements.txt
python -m spacy download en_core_web_sm
```

#### 3. Frontend Setup

```bash
cd frontend
npm install
```

## Configuration

### Backend Configuration (.env file)

```bash
# Database
MONGODB_URI=mongodb://localhost:27017/study_planner

# JWT
JWT_SECRET=your_super_secret_jwt_key_change_this_in_production
JWT_EXPIRE=7d

# Server
NODE_ENV=development
PORT=5000
FRONTEND_URL=http://localhost:3000

# AI Service
AI_SERVICE_URL=http://localhost:5001

# Optional: Email notifications
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_USER=your_email@gmail.com
SMTP_PASS=your_email_password

# Optional: Redis for sessions
REDIS_URL=redis://localhost:6379
```

### AI Services Configuration

Create `ai_services/.env` file:

```bash
FLASK_DEBUG=true
PORT=5001
```

## Running the Application

### Development Mode

Start all services in separate terminals:

1. **Start MongoDB:**
   ```bash
   # Linux/macOS
   sudo systemctl start mongod
   # or
   mongod
   
   # macOS with Homebrew
   brew services start mongodb/brew/mongodb-community
   ```

2. **Start Backend Server:**
   ```bash
   cd backend
   npm run dev
   ```

3. **Start AI Services:**
   ```bash
   cd ai_services
   source venv/bin/activate
   python app.py
   ```

4. **Start Frontend:**
   ```bash
   cd frontend
   npm start
   ```

### Production Mode

1. **Build Frontend:**
   ```bash
   cd frontend
   npm run build
   ```

2. **Start with PM2:**
   ```bash
   # Backend
   cd backend
   pm2 start ecosystem.config.js

   # AI Services
   cd ai_services
   pm2 start app.py --interpreter python3
   ```

## Database Setup

The application will automatically create the necessary MongoDB collections when you start using it. No manual database setup is required.

### Optional: Create Indexes for Better Performance

Connect to MongoDB and run:

```javascript
use study_planner

// Create indexes for better query performance
db.users.createIndex({ "email": 1 })
db.users.createIndex({ "username": 1 })
db.users.createIndex({ "studyPlan.dailyPlans.date": 1 })
```

## Verification

After installation, verify that all services are running:

1. **Backend API:** http://localhost:5000/api/health
2. **AI Services:** http://localhost:5001/health
3. **Frontend:** http://localhost:3000

## Troubleshooting

### Common Issues

1. **Port conflicts:**
   - Backend (5000), AI Services (5001), Frontend (3000)
   - Change ports in respective configuration files

2. **MongoDB connection issues:**
   ```bash
   # Check if MongoDB is running
   pgrep mongod
   
   # Start MongoDB if not running
   sudo systemctl start mongod
   ```

3. **Python dependencies:**
   ```bash
   # If spaCy model download fails
   cd ai_services
   source venv/bin/activate
   python -m spacy download en_core_web_sm
   ```

4. **Node.js version issues:**
   ```bash
   # Check Node.js version
   node --version
   
   # Use Node Version Manager (nvm) if needed
   nvm use 16
   ```

5. **File upload issues:**
   ```bash
   # Ensure upload directory exists and has proper permissions
   mkdir -p backend/uploads/syllabus
   chmod 755 backend/uploads
   ```

### Performance Optimization

1. **Enable MongoDB authentication in production**
2. **Use Redis for session storage**
3. **Configure reverse proxy (Nginx) for production**
4. **Enable gzip compression**
5. **Set up SSL certificates**

## System Requirements

### Minimum Requirements
- **RAM:** 2GB
- **Storage:** 2GB free space
- **CPU:** Dual-core processor
- **OS:** Windows 10, macOS 10.14, Ubuntu 18.04 or equivalent

### Recommended Requirements
- **RAM:** 4GB+
- **Storage:** 5GB+ free space
- **CPU:** Quad-core processor
- **OS:** Latest versions of supported operating systems

## Support

If you encounter any issues during installation:

1. Check the logs in `logs/` directory
2. Ensure all prerequisites are properly installed
3. Verify all ports are available
4. Check file permissions for upload directories

## Next Steps

After successful installation:

1. Create an admin user account
2. Upload a sample syllabus to test the system
3. Generate your first study plan
4. Take a quiz to test the adaptive features
5. Review the progress tracking features

For deployment to production environments, refer to the [DEPLOYMENT.md](DEPLOYMENT.md) guide.