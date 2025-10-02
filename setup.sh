#!/bin/bash

# AI-Powered Study Planner Setup Script
echo "🚀 Setting up AI-Powered Study Planner Application..."

# Check if Node.js is installed
if ! command -v node &> /dev/null; then
    echo "❌ Node.js is not installed. Please install Node.js 16+ first."
    echo "Visit: https://nodejs.org/"
    exit 1
fi

# Check if Python is installed
if ! command -v python3 &> /dev/null; then
    echo "❌ Python 3 is not installed. Please install Python 3.8+ first."
    echo "Visit: https://python.org/"
    exit 1
fi

# Check if MongoDB is running
if ! pgrep -x "mongod" > /dev/null; then
    echo "⚠️  MongoDB is not running. Please start MongoDB first."
    echo "Install MongoDB: https://docs.mongodb.com/manual/installation/"
    echo "Start MongoDB: sudo systemctl start mongod (Linux) or brew services start mongodb/brew/mongodb-community (macOS)"
fi

echo "📦 Installing dependencies..."

# Setup Backend
echo "🔧 Setting up Backend (Node.js)..."
cd backend

# Install backend dependencies
npm install

# Create .env file if it doesn't exist
if [ ! -f .env ]; then
    echo "📝 Creating backend .env file..."
    cp .env.example .env
    echo "✅ Please edit backend/.env with your configuration"
fi

# Go back to root directory
cd ..

# Setup AI Services
echo "🤖 Setting up AI Services (Python)..."
cd ai_services

# Create virtual environment
if [ ! -d "venv" ]; then
    python3 -m venv venv
    echo "✅ Created Python virtual environment"
fi

# Activate virtual environment
source venv/bin/activate

# Install Python dependencies
pip install -r requirements.txt

# Download spaCy model
python -m spacy download en_core_web_sm

echo "✅ AI Services setup complete"

# Go back to root directory
cd ..

# Setup Frontend
echo "🎨 Setting up Frontend (React)..."
cd frontend

# Install frontend dependencies
npm install

# Build Tailwind CSS
npm run build:css 2>/dev/null || echo "Tailwind CSS will be built during start"

echo "✅ Frontend setup complete"

# Go back to root directory
cd ..

# Create necessary directories
echo "📁 Creating necessary directories..."
mkdir -p backend/uploads/syllabus
mkdir -p logs

echo "🎉 Setup complete!"
echo ""
echo "🚀 To start the application:"
echo "1. Start MongoDB (if not already running)"
echo "2. Start the backend server:"
echo "   cd backend && npm run dev"
echo "3. Start the AI services (in a new terminal):"
echo "   cd ai_services && source venv/bin/activate && python app.py"
echo "4. Start the frontend (in a new terminal):"
echo "   cd frontend && npm start"
echo ""
echo "📖 Visit http://localhost:3000 to access the application"
echo ""
echo "📝 Don't forget to:"
echo "   - Configure your .env files"
echo "   - Ensure MongoDB is running"
echo "   - Check that all ports (3000, 5000, 5001) are available"