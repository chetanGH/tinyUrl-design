# TinyURL Complete Setup Guide

## Overview

The system consists of:
- **Traefik API Gateway** (Route all traffic through a single entry point)
- **app-user service** (User registration, login, profile management)
- **app-url-svc service** (URL shortening service)
- **PostgreSQL Primary + 2 Replicas** (Database with replication)

---

## 1. Database Schema

### Tables Created:
- `tiny_u.Users` - User accounts with JWT authentication
- `tiny_u.URLs` - Shortened URL mappings
- `tiny_u.AccessLogs` - Track URL access patterns

### Columns:

**Users Table:**
```
id: BIGSERIAL (Primary Key)
username: VARCHAR(255) (Optional)
email: VARCHAR(255) (Unique)
password_hash: VARCHAR(255)
created_at: TIMESTAMP
```

**URLs Table:**
```
id: BIGSERIAL (Primary Key)
user_id: BIGINT (Foreign Key → Users)
original_url: TEXT (The full URL to shorten)
short_code: VARCHAR(10) (Unique code, e.g., "aBc123")
created_at: TIMESTAMP
```

**AccessLogs Table:**
```
id: BIGSERIAL (Primary Key)
url_id: BIGINT (Foreign Key → URLs)
access_time: TIMESTAMP
ip_address: VARCHAR(45)
user_agent: TEXT
```

---

## 2. Setup Instructions

### Prerequisites
- Docker Desktop with Kubernetes enabled (optional, using Docker Compose here)
- Docker Compose
- Git

### Step 1: Start All Services

```powershell
cd d:\Systems\tinyURL\infra
docker-compose up -d --build
```

### Step 2: Verify Services

```powershell
# Check all containers
docker-compose ps

# Check Traefik status
curl http://localhost/health

# Access Traefik Dashboard
# Open browser: http://localhost:8080
```

### Step 3: Verify Database Initialization

```powershell
# Connect to PostgreSQL
docker exec -it pg-primary psql -U myuser -d mydatabase

# Inside psql shell:
\dt tiny_u.*
\d tiny_u.Users
\d tiny_u.URLs
\d tiny_u.AccessLogs
\q
```

---

## 3. API Endpoints

### User Service Endpoints

**Register User**
```bash
POST http://localhost/api/user/register
Content-Type: application/json

{
  "username": "john_doe",
  "email": "john@example.com",
  "password": "SecurePass123!"
}

Response:
{
  "id": 1
}
```

**Login User**
```bash
POST http://localhost/api/user/login
Content-Type: application/json

{
  "email": "john@example.com",
  "password": "SecurePass123!"
}

Response:
{
  "id": 1
}
```

**Get Profile**
```bash
GET http://localhost/api/user/profile/1

Response:
[
  {
    "id": 1,
    "username": "john_doe",
    "email": "john@example.com",
    "created_at": "2026-04-26T10:00:00.000Z"
  }
]
```

---

### URL Service Endpoints

**Generate Short URL**
```bash
POST http://localhost/api/url/generate_url
Content-Type: application/json
Authorization: Bearer <JWT_TOKEN>

{
  "url": "https://www.example.com/very/long/url/path"
}

Response:
{
  "tiny_url": "http://localhost/aBc123",
  "short_code": "aBc123"
}
```

**Redirect Short URL**
```bash
GET http://localhost/api/url/aBc123

Response: 302 Redirect to original URL
```

---

## 4. Testing Workflow

### Manual Testing with cURL

```powershell
# 1. Register
$registerResp = curl -X POST http://localhost/api/user/register `
  -H "Content-Type: application/json" `
  -d '{"username":"test","email":"test@example.com","password":"Pass123!"}'

# Extract user ID (e.g., 1)
$userId = 1

# 2. Login (get JWT token if implemented)
$loginResp = curl -X POST http://localhost/api/user/login `
  -H "Content-Type: application/json" `
  -d '{"email":"test@example.com","password":"Pass123!"}'

# 3. Generate short URL
$urlResp = curl -X POST http://localhost/api/url/generate_url `
  -H "Content-Type: application/json" `
  -H "Authorization: Bearer YOUR_JWT_TOKEN" `
  -d '{"url":"https://github.com/user/repo"}'

# 4. Test redirect
curl -L http://localhost/api/url/SHORTCODE
```

---

## 5. Load Testing with K6

Update [load_user.js](load_user.js) to test the gateway:

```javascript
const BASE_URL = 'http://host.docker.internal/api/user';

// For URL shortening, you'll need to update load_url.js
```

Run load test:
```powershell
cd d:\Systems\tinyURL\infra
Get-Content load_user.js | docker run --rm -i grafana/k6 run -
```

---

## 6. Monitoring & Debugging

### View Logs

```powershell
# All services
docker-compose logs -f

# Specific service
docker-compose logs -f app-user
docker-compose logs -f app-url-svc
docker-compose logs -f traefik
docker-compose logs -f pg-primary
```

### Database Access

```powershell
# Interactive shell
docker exec -it pg-primary psql -U myuser -d mydatabase

# Query tables
SELECT * FROM tiny_u.Users;
SELECT * FROM tiny_u.URLs;
SELECT * FROM tiny_u.AccessLogs;

# Check replication status
SELECT * FROM pg_stat_replication;
```

### Service Health

```powershell
# Check if services are healthy
docker exec app-user-service curl http://localhost:3000/health
docker exec app-url-service curl http://localhost:5000/url/health
```

---

## 7. Troubleshooting

### Services Can't Connect to Database

```powershell
# Check PostgreSQL is running
docker exec pg-primary psql -U myuser -d mydatabase -c "SELECT 1"

# Check app logs for connection errors
docker-compose logs pg-primary
docker-compose logs app-user
```

### Schema Not Created

```powershell
# Manually run DDL
docker exec -it pg-primary psql -U myuser -d mydatabase -f /docker-entrypoint-initdb.d/DDL.sql

# Or use Docker Compose to reinitialize:
docker-compose down -v
docker-compose up -d
```

### Traefik Not Routing

1. Check Traefik dashboard: http://localhost:8080
2. Verify service labels in docker-compose.yml
3. Ensure services are healthy: `docker-compose ps`
4. Check Traefik logs: `docker-compose logs traefik`

### Database Replication Issues

```powershell
# Check replication status on primary
docker exec pg-primary psql -U myuser -d mydatabase -c "SELECT * FROM pg_stat_replication;"

# Check replica status
docker exec pg-replica psql -U myuser -d mydatabase -c "SELECT * FROM pg_stat_wal_receiver;"
```

---

## 8. Performance Metrics

After running load tests, check:

| Metric | Target | Command |
|--------|--------|---------|
| Success Rate | >99% | `docker-compose logs app-user \| grep "200\|201"` |
| Avg Response Time | <100ms | k6 output |
| P95 Response Time | <500ms | k6 output |
| Database Throughput | >1000 req/s | Check pg logs |
| Replication Lag | <100ms | `SELECT * FROM pg_stat_replication` |

---

## 9. Cleanup

```powershell
# Stop all services
docker-compose down

# Remove volumes (WARNING: Deletes data!)
docker-compose down -v

# Remove images
docker-compose down --rmi all
```

---

## 10. Next Steps

1. ✅ Implement JWT token generation in user service
2. ✅ Add access logging to URL redirects
3. ✅ Implement rate limiting per user
4. ✅ Add metrics collection (Prometheus)
5. ✅ Set up monitoring dashboards (Grafana)
6. ✅ Configure HTTPS with SSL certificates
7. ✅ Add request validation and sanitization
8. ✅ Implement caching layer (Redis)
9. ✅ Add comprehensive error handling
10. ✅ Set up CI/CD pipeline

---

## Files Structure

```
tinyURL/
├── infra/
│   ├── docker-compose.yml      # Complete stack definition
│   ├── traefik.yml             # Traefik configuration
│   ├── DDL.sql                 # Database schema
│   ├── load_user.js            # K6 load test
│   ├── .env                    # Environment variables
│   └── README_DOCKER_SETUP.md  # This file
├── app_user/
│   ├── Dockerfile
│   ├── index.js                # User service
│   └── package.json
└── app_url_svc/
    ├── Dockerfile
    ├── index.js                # URL shortening service
    └── package.json
```

---

**Last Updated:** 2026-04-26
