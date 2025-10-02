# Deployment Guide

## Production Deployment

This guide covers deploying the AI-Powered Study Planner to production environments.

## Prerequisites

- **Server**: Linux server (Ubuntu 20.04+ recommended)
- **Domain**: Registered domain name with SSL certificate
- **Database**: MongoDB Atlas or self-hosted MongoDB
- **Node.js**: Version 16 or higher
- **Python**: Version 3.8 or higher
- **Reverse Proxy**: Nginx or Apache
- **Process Manager**: PM2

## Deployment Steps

### 1. Server Setup

#### Install Dependencies
```bash
# Update system
sudo apt update && sudo apt upgrade -y

# Install Node.js
curl -fsSL https://deb.nodesource.com/setup_18.x | sudo -E bash -
sudo apt-get install -y nodejs

# Install Python and pip
sudo apt install python3 python3-pip python3-venv -y

# Install PM2 globally
sudo npm install -g pm2

# Install Nginx
sudo apt install nginx -y

# Install MongoDB (if self-hosting)
wget -qO - https://www.mongodb.org/static/pgp/server-5.0.asc | sudo apt-key add -
echo "deb [ arch=amd64,arm64 ] https://repo.mongodb.org/apt/ubuntu focal/mongodb-org/5.0 multiverse" | sudo tee /etc/apt/sources.list.d/mongodb-org-5.0.list
sudo apt-get update
sudo apt-get install -y mongodb-org
```

#### Create Application User
```bash
sudo adduser studyai
sudo usermod -aG sudo studyai
su - studyai
```

### 2. Application Deployment

#### Clone and Setup
```bash
# Clone repository
git clone <your-repo-url> /home/studyai/study-planner
cd /home/studyai/study-planner

# Install backend dependencies
cd backend
npm ci --production
cp .env.example .env

# Install AI service dependencies
cd ../ai_services
python3 -m venv venv
source venv/bin/activate
pip install -r requirements.txt
python -m spacy download en_core_web_sm

# Build frontend
cd ../frontend
npm ci
npm run build
```

#### Configure Environment Variables

Edit `backend/.env`:
```bash
NODE_ENV=production
PORT=5000
MONGODB_URI=mongodb://localhost:27017/study_planner_prod
JWT_SECRET=your_production_jwt_secret_here
FRONTEND_URL=https://yourdomain.com
AI_SERVICE_URL=http://localhost:5001

# Email configuration
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_USER=your_email@gmail.com
SMTP_PASS=your_app_password

# Optional: Redis for sessions
REDIS_URL=redis://localhost:6379
```

Create `ai_services/.env`:
```bash
FLASK_ENV=production
PORT=5001
```

### 3. Process Management with PM2

#### Create PM2 Ecosystem File
Create `ecosystem.config.js` in the root directory:

```javascript
module.exports = {
  apps: [
    {
      name: 'study-planner-api',
      cwd: './backend',
      script: 'server.js',
      instances: 'max',
      exec_mode: 'cluster',
      env: {
        NODE_ENV: 'production',
        PORT: 5000
      },
      error_file: '/home/studyai/logs/api-error.log',
      out_file: '/home/studyai/logs/api-out.log',
      log_file: '/home/studyai/logs/api.log',
      time: true
    },
    {
      name: 'study-planner-ai',
      cwd: './ai_services',
      script: 'app.py',
      interpreter: './venv/bin/python',
      instances: 1,
      env: {
        FLASK_ENV: 'production',
        PORT: 5001
      },
      error_file: '/home/studyai/logs/ai-error.log',
      out_file: '/home/studyai/logs/ai-out.log',
      log_file: '/home/studyai/logs/ai.log',
      time: true
    }
  ]
};
```

#### Start Applications
```bash
# Create logs directory
mkdir -p /home/studyai/logs

# Start applications
pm2 start ecosystem.config.js

# Save PM2 configuration
pm2 save

# Setup PM2 startup script
pm2 startup
# Follow the instructions provided by the command above
```

### 4. Nginx Configuration

#### Create Nginx Configuration
Create `/etc/nginx/sites-available/study-planner`:

```nginx
server {
    listen 80;
    server_name yourdomain.com www.yourdomain.com;
    return 301 https://$server_name$request_uri;
}

server {
    listen 443 ssl http2;
    server_name yourdomain.com www.yourdomain.com;

    # SSL Configuration
    ssl_certificate /path/to/your/certificate.crt;
    ssl_certificate_key /path/to/your/private.key;
    ssl_protocols TLSv1.2 TLSv1.3;
    ssl_ciphers ECDHE-RSA-AES256-GCM-SHA512:DHE-RSA-AES256-GCM-SHA512:ECDHE-RSA-AES256-GCM-SHA384:DHE-RSA-AES256-GCM-SHA384;
    ssl_prefer_server_ciphers off;

    # Security headers
    add_header X-Frame-Options "SAMEORIGIN" always;
    add_header X-XSS-Protection "1; mode=block" always;
    add_header X-Content-Type-Options "nosniff" always;
    add_header Referrer-Policy "no-referrer-when-downgrade" always;
    add_header Content-Security-Policy "default-src 'self' http: https: data: blob: 'unsafe-inline'" always;

    # Gzip compression
    gzip on;
    gzip_vary on;
    gzip_min_length 1024;
    gzip_proxied expired no-cache no-store private must-revalidate auth;
    gzip_types text/plain text/css text/xml text/javascript application/javascript application/xml+rss application/json;

    # Serve static files
    location / {
        root /home/studyai/study-planner/frontend/build;
        index index.html index.htm;
        try_files $uri $uri/ /index.html;
    }

    # API proxy
    location /api/ {
        proxy_pass http://localhost:5000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_cache_bypass $http_upgrade;
        proxy_read_timeout 60s;
        proxy_connect_timeout 60s;
        proxy_send_timeout 60s;
    }

    # File upload size
    client_max_body_size 10M;

    # Static file caching
    location ~* \.(js|css|png|jpg|jpeg|gif|ico|svg)$ {
        expires 1y;
        add_header Cache-Control "public, immutable";
    }
}
```

#### Enable Site
```bash
sudo ln -s /etc/nginx/sites-available/study-planner /etc/nginx/sites-enabled/
sudo nginx -t
sudo systemctl restart nginx
```

### 5. SSL Certificate (Let's Encrypt)

```bash
# Install Certbot
sudo apt install certbot python3-certbot-nginx -y

# Obtain certificate
sudo certbot --nginx -d yourdomain.com -d www.yourdomain.com

# Test auto-renewal
sudo certbot renew --dry-run
```

### 6. Database Setup

#### MongoDB Production Configuration

For MongoDB Atlas (recommended):
1. Create a cluster on MongoDB Atlas
2. Whitelist your server IP
3. Update `MONGODB_URI` in `.env`

For self-hosted MongoDB:
```bash
# Enable authentication
sudo nano /etc/mongod.conf

# Add these lines:
security:
  authorization: enabled

# Restart MongoDB
sudo systemctl restart mongod

# Create admin user
mongo
> use admin
> db.createUser({
    user: "admin",
    pwd: "your_secure_password",
    roles: [ { role: "userAdminAnyDatabase", db: "admin" } ]
  })

# Create application user
> use study_planner_prod
> db.createUser({
    user: "studyapp",
    pwd: "app_secure_password",
    roles: [ { role: "readWrite", db: "study_planner_prod" } ]
  })

# Update connection string
MONGODB_URI=mongodb://studyapp:app_secure_password@localhost:27017/study_planner_prod
```

### 7. Monitoring and Logging

#### Setup Log Rotation
Create `/etc/logrotate.d/study-planner`:

```
/home/studyai/logs/*.log {
    daily
    missingok
    rotate 52
    compress
    delaycompress
    notifempty
    create 644 studyai studyai
    postrotate
        pm2 reload all
    endscript
}
```

#### Monitor with PM2
```bash
# View status
pm2 status

# View logs
pm2 logs

# Monitor resources
pm2 monit

# Restart services
pm2 restart all
```

### 8. Backup Strategy

#### Database Backup Script
Create `/home/studyai/scripts/backup.sh`:

```bash
#!/bin/bash
BACKUP_DIR="/home/studyai/backups"
DATE=$(date +%Y%m%d_%H%M%S)
DB_NAME="study_planner_prod"

mkdir -p $BACKUP_DIR

# MongoDB backup
mongodump --db $DB_NAME --out $BACKUP_DIR/mongo_$DATE

# Compress backup
tar -czf $BACKUP_DIR/backup_$DATE.tar.gz $BACKUP_DIR/mongo_$DATE
rm -rf $BACKUP_DIR/mongo_$DATE

# Keep only last 30 days of backups
find $BACKUP_DIR -name "backup_*.tar.gz" -mtime +30 -delete

echo "Backup completed: backup_$DATE.tar.gz"
```

#### Setup Cron Job
```bash
chmod +x /home/studyai/scripts/backup.sh
crontab -e

# Add daily backup at 2 AM
0 2 * * * /home/studyai/scripts/backup.sh
```

### 9. Security Checklist

- [ ] Firewall configured (UFW recommended)
- [ ] SSH key authentication enabled
- [ ] Regular security updates scheduled
- [ ] MongoDB authentication enabled
- [ ] Environment variables secured
- [ ] SSL certificate installed
- [ ] Security headers configured
- [ ] File upload restrictions in place
- [ ] Rate limiting enabled
- [ ] Log monitoring setup

#### Configure Firewall
```bash
sudo ufw enable
sudo ufw allow ssh
sudo ufw allow 'Nginx Full'
sudo ufw status
```

### 10. Performance Optimization

#### Enable Redis (Optional)
```bash
sudo apt install redis-server -y
sudo systemctl enable redis-server

# Update .env
REDIS_URL=redis://localhost:6379
```

#### Database Indexing
```javascript
// Connect to MongoDB and create indexes
db.users.createIndex({ "email": 1 })
db.users.createIndex({ "username": 1 })
db.users.createIndex({ "studyPlan.dailyPlans.date": 1 })
```

## Maintenance

### Regular Tasks
- Monitor application logs
- Check disk space
- Update dependencies
- Renew SSL certificates
- Review performance metrics
- Test backup restoration

### Update Deployment
```bash
# Pull latest changes
git pull origin main

# Update backend
cd backend
npm ci --production

# Update AI services
cd ../ai_services
source venv/bin/activate
pip install -r requirements.txt

# Build frontend
cd ../frontend
npm ci
npm run build

# Restart services
pm2 restart all
```

### Troubleshooting

Common issues and solutions:

1. **Application won't start**: Check logs with `pm2 logs`
2. **Database connection issues**: Verify MongoDB status and credentials
3. **File upload fails**: Check Nginx client_max_body_size
4. **SSL certificate issues**: Run `sudo certbot renew`
5. **High memory usage**: Monitor with `pm2 monit` and adjust instances

## Scaling

For high-traffic deployments:

1. **Load Balancing**: Use multiple server instances
2. **Database Sharding**: Implement MongoDB sharding
3. **CDN**: Use CloudFlare or AWS CloudFront
4. **Caching**: Implement Redis caching layer
5. **Monitoring**: Use tools like New Relic or DataDog