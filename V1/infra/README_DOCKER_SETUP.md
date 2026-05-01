# TinyURL Docker Setup with Traefik API Gateway

## Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                    TRAEFIK API GATEWAY                      │
│                      Port 80, 443, 8080                     │
└──────────┬──────────────────────────────────────────────────┘
           │
       ┌───┴───────────────────────┬──────────────┐
       │                           │              │
┌──────▼────────┐        ┌─────────▼──────┐     │
│  app-user     │        │ app-url-svc    │     │
│  :3000        │        │ :5000          │     │
└──────┬────────┘        └────────┬───────┘     │
       │                          │              │
       └──────────────┬───────────┘              │
                      │                          │
            ┌─────────▼──────────────────────┐   │
            │   PostgreSQL Primary           │   │
            │   :5432                        │   │
            └───────────────┬────────────────┘   │
                            │                    │
                ┌───────────┴────────────┐       │
                │                        │       │
         ┌──────▼──────┐          ┌──────▼──────┐│
         │  Replica 1  │          │  Replica 2  ││
         │  :5433      │          │  :5434      ││
         └─────────────┘          └─────────────┘│
                                                 │
                                    Docker Network│
```

## Quick Start

### 1. Navigate to infra directory
```powershell
cd d:\Systems\tinyURL\infra
```

### 2. Start all services
```powershell
docker-compose up -d
```

### 3. Verify services are running
```powershell
docker-compose ps
```

### 4. Check Traefik dashboard
- Open browser: http://localhost:8080

## API Endpoints

### User Service
```
POST   http://localhost/api/user/register
POST   http://localhost/api/user/login
GET    http://localhost/api/user/profile/:id
```

### URL Service
```
POST   http://localhost/api/url/create
GET    http://localhost/api/url/:id
```

## Traefik Dashboard

- **URL**: http://localhost:8080
- View all routes, services, and middlewares
- Monitor traffic in real-time

## Service Details

| Service | Container | Port | Path Prefix |
|---------|-----------|------|------------|
| Traefik | api-gateway | 80, 443, 8080 | - |
| User API | app-user-service | 3000 | `/api/user` |
| URL Service | app-url-service | 5000 | `/api/url` |
| PostgreSQL Primary | pg-primary | 5432 | - |
| PostgreSQL Replica 1 | pg-replica | 5433 | - |
| PostgreSQL Replica 2 | pg-replica-2 | 5434 | - |

## Useful Commands

### View logs
```powershell
docker-compose logs -f app-user
docker-compose logs -f app-url-svc
docker-compose logs -f traefik
```

### Stop all services
```powershell
docker-compose down
```

### Rebuild images
```powershell
docker-compose up -d --build
```

### Access service terminal
```powershell
docker exec -it app-user-service sh
```

## Database Connection

From inside containers:
```
Host: pg-primary
Port: 5432
User: myuser
Password: mypassword
Database: mydatabase
```

From host machine:
```
Host: localhost
Port: 5432
User: myuser
Password: mypassword
Database: mydatabase
```

## Testing Load with K6

```powershell
cd d:\Systems\tinyURL\infra
Get-Content load_user.js | docker run --rm -i grafana/k6 run -
```

Update `load_user.js` to use:
```javascript
const BASE_URL = 'http://host.docker.internal/api/user';
```

## Troubleshooting

### Services not communicating
- Check network: `docker network ls`
- Verify service DNS: `docker exec app-user-service ping pg-primary`

### Traefik not routing traffic
- Check Traefik logs: `docker-compose logs traefik`
- Verify labels on services: `docker inspect app-user-service`

### Database connection failed
- Ensure pg-primary is healthy: `docker-compose ps`
- Check logs: `docker-compose logs pg-primary`

## Next Steps

1. Deploy your app_url_svc service (currently has placeholder code)
2. Add authentication/middleware to Traefik
3. Configure HTTPS with SSL certificates
4. Set up monitoring with Prometheus + Grafana
5. Add health checks to services
