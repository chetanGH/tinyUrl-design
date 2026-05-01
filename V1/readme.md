# TinyURL Infrastructure & Performance Lab

A high-performance monorepo exploring **PostgreSQL Leader-Based Replication**, **LocalStack AWS Emulation**, and **Load Testing** at scale.

## 1. System Architecture
- **API Gateway:** Traefik (Routing & Path Stripping)
- **Microservices:** Node.js (app-user, app-url)
- **Database:** PostgreSQL 15 (Bitnami)
  - `pg-primary`: Master node (Write operations)
  - `pg-replica-1`: Follower (Read operations)
  - `pg-replica-2`: Follower (Read operations)
- **Cloud Infra:** LocalStack (S3, Secrets Manager, Lambda) managed via **Terraform**.

## 2. Infrastructure Setup
### Docker Compose
The environment uses a custom Docker network `tinyurl-network`. Replicas are configured with unique volumes to prevent data corruption.
```bash
# Start the full stack
docker-compose up -d
```

### Terraform (LocalStack)
Provisioning AWS-equivalent resources locally for zero-cost development.
```bash
cd infra/terraform
terraform init
terraform apply -auto-approve
```

---

## 3. Load Test Investigation Report (100k Stress Test)
**Objective:** Simulate 100,000 user signups followed by an immediate login to test **Read-After-Write Consistency**.

### Executive Summary
The system reached its saturation point at **39.25 iterations/sec**, significantly below the 334 iters/s target. While the success rate remained high (99.93%), the system experienced severe latency degradation (Avg 6.1s).

### KPI Analysis

| Metric | Target | Actual | Result |
| :--- | :--- | :--- | :--- |
| **Total Iterations** | 100,000 | 12,175 | **12% Completed** |
| **Throughput** | 334 iters/s | 39.25 iters/s | ❌ Saturated |
| **P90 Latency** | < 500ms | 9,320ms | ❌ High Latency |
| **Replication Lag** | 0 failures | 9 failures | ⚠️ Eventual Consistency |

### Technical Findings
1. **Saturation & Backpressure:** 88,025 iterations were **dropped**. The system could not start new requests because all 500 Virtual Users (VUs) were blocked waiting for DB responses.
2. **Replication Micro-lag:** Measured **9 consistency failures**. In these cases, the User ID created on the Leader was not yet present on the Follower when queried (within <100ms).
3. **Database Bottleneck:** Latency spiked to 12s, indicating that the Postgres Primary was struggling with **I/O Wait** or **Lock Contention** during high-concurrency writes.

### Root Cause Analysis
- **Resource Contention:** Shared CPU/RAM between 3 DB nodes and the API.
- **Connection Overhead:** Constant opening/closing of DB connections without a pooler (e.g., PgBouncer).
- **Linearization:** Parallel requests were forced into a serial queue by DB row-level locking.

## 4. Next Steps
- [ ] **Implement PgBouncer:** To reduce connection overhead.
- [ ] **Tune Postgres Config:** Increase `max_connections` and `shared_buffers`.
- [ ] **Circuit Breaker:** Add logic in the API to handle 404s from replicas with a retry.

---