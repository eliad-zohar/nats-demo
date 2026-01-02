# NATS Microservices Example 📬

This project demonstrates how two Node.js services communicate using **NATS** messaging system.

## Architecture Overview

```
┌─────────────┐                              ┌─────────────┐
│  Service-1  │                              │  Service-2  │
│ (Inventory) │                              │ (Analytics) │
│  Port 3001  │                              │  Port 3002  │
└──────┬──────┘                              └──────┬──────┘
       │                                            │
       │         Publish/Subscribe + Request/Reply │
       │                                            │
       └──────────────┬─────────────────────────────┘
                      │
              ┌───────▼────────┐
              │  NATS Server   │
              │   Port 4222    │
              └────────────────┘
```

### Service-1 (Inventory Service) - Port 3001
Manages inventory and responds to NATS requests:
- **NATS Subjects:**
  - `inventory.get.all` - Get all inventory items
  - `inventory.get.byid` - Get specific item
  - `inventory.add` - Add new item
  - `inventory.updated` - Publishes event when inventory changes
- **HTTP API:**
  - GET /api/inventory
  - POST /api/inventory
  - GET /health

### Service-2 (Analytics Service) - Port 3002
Consumes data via NATS and provides analytics:
- **NATS Subscriptions:**
  - Subscribes to `inventory.updated` events
  - Requests data via `inventory.get.all` subject
- **HTTP API:**
  - GET /api/summary - Get inventory summary
  - GET /api/expensive - Filter expensive items
  - GET /api/low-stock - Check low stock alerts
  - POST /api/add-item - Add item via NATS
  - GET /api/events - View received events
  - GET /health

## How NATS Works

1. **NATS Server** acts as the message broker
2. **Service-1** subscribes to subjects and responds to requests
3. **Service-2** publishes requests and subscribes to events
4. Both services communicate via NATS (no direct HTTP between services!)
5. **Pub/Sub** for events + **Request/Reply** for data fetching

## Prerequisites

### Install NATS Server (without Docker)

**macOS:**
```bash
brew install nats-server
```

**Linux:**
```bash
curl -L https://github.com/nats-io/nats-server/releases/download/v2.10.7/nats-server-v2.10.7-linux-amd64.zip -o nats-server.zip
unzip nats-server.zip
sudo cp nats-server-v2.10.7-linux-amd64/nats-server /usr/local/bin
```

**Windows:**
```bash
choco install nats-server
```

## Setup & Run

### Step 1: Start NATS Server

```bash
nats-server
```

You should see:
```2 Analytics (uses NATS to fetch from Service-1)
```bash
# Get inventory summary (Service-2 requests from Service-1 via NATS)
curl http://localhost:3002/api/summary

# Get expensive items
curl http://localhost:3002/api/expensive

# Check low stock
curl http://localhost:3002/api/low-stock

# Add item via Service-2 (sends NATS request to Service-1)
curl -X POST http://localhost:3002/api/add-item \
  -H "Content-Type: application/json" \
  -d '{"type":"pistachio","quantity":150,"price":8.99}'

# View all events received by Service-2
curl http://localhost:3002/api/events
```

### Test Service-1 Directly (optional)
```bash
# Add item directly to Service-1 (will trigger NATS event)
curl -X POST http://localhost:3001/api/inventory \
  -H "Content-Type: application/json" \
  -d '{"type":"hazelnut","quantity":120,"price":6.49}'

# Get inventory
curl http://localhost:3001/api/inventory
```

### WatNATS Concepts Demonstrated

### 1. **Publish-Subscribe Pattern**
Service-1 publishes `inventory.updated` events, and Service-2 subscribes to them.
```
Service-1 → NATS → Service-2 (subscriber)
```

### 2. **Request-Reply Pattern**
Service-2 sends requests to subjects, Service-1 responds:
```
Service-2 (request) → NATS → Service-1 (reply)
```

### 3. **Decoupled Communication**
Services don't know about each other - they only know NATS subjects. This means:
- No hardcoded URLs
- Easy to add more services
- Services can come and go

### 4. **Event-Driven Architecture**
When inventory changes, Service-2 automatically receives notifications without polling.

### 5. **Lightweight & Fast**
NATS is extremely fast and lightweight:
- Written in Go
- Low latency (sub-millisecond)
- Small memory footprint
- No message persistence (by default)

## What Happens Behind the Scenes

When you call `http://localhost:3002/api/summary`:

1. Service-2 receives your HTTP request
2. SATS Subject Conventions

In this example, we use hierarchical subject naming:
- `inventory.get.all` - Get operations on inventory
- `inventory.get.byid` - Get specific item
- `inventory.add` - Add operation
- `inventory.updated` - Event notification

This allows for:
- **Wildcards**: `inventory.*` or `inventory.>`
- **Permission control**: Limit services to specific subjects
- **Monitoring**: Subscribe to all events with `>`

## Next Steps

To make this production-ready, consider:
- **JetStream** - NATS's persistence layer for guaranteed delivery
- **NATS Streaming** - For event sourcing and replay
- **Queue Groups** - Load balance requests across multiple instances
- **TLS** - Secure NATS connections
- **Authentication** - Add NATS user/password or tokens
- **Monitoring** - Use NATS monitoring endpoints
- **Environment variables** - Configure NATS URLs
- **Database** - Replace in-memory storage
- **Observability** - Add distributed tracingpi/expensive-nuts

# Check low stock
curl http://localhost:3002/api/low-stock

# Place an order
curl -X POST http://localhost:3002/api/order \
  -H "Content-Type: application/json" \
  -d '{"type":"hazelnut","quantity":120,"price":6.49}'
```

## Key Concepts Demonstrated

### 1. **Service Independence**
Each service runs in its own process with its own port. They can be started, stopped, and deployed independently.

### 2. **HTTP Communication**
Services communicate using standard HTTP/REST APIs, making them language-agnostic and easy to debug.

### 3. **Separation of Concerns**
- Service-1: Data storage and basic CRUD operations
- Service-2: Business logic and data aggregation

### 4. **Error Handling**
Service-2 includes try-catch blocks to handle cases where Service-1 might be unavailable.

### 5. **Service Discovery**
In this simple example, Service-2 has Service-1's URL hardcoded (`http://localhost:3001`). In production, you'd use:
- Environment variables
- Service mesh (like Istio)
- Service registry (like Consul or Eureka)

## What Happens Behind the Scenes

When you call `http://localhost:3002/api/inventory`:

1. Service-2 receives your request
2. Service-2 makes HTTP GET request to Service-1's `/api/nuts` endpoint
3. Service-1 returns raw nuts data
4. Service-2 calculates totals and creates summary
5. Service-2 returns enriched data to you

## Stopping the Services

Press `Ctrl+C` in each terminal window to stop the services.

## Next Steps

To make this production-ready, consider:
- Add environment variables for configuration
- Implement proper logging (Winston, Pino)
- Add authentication/authorization
- Include database instead of in-memory storage
- Add service monitoring and health checks
- Implement retry logic and circuit breakers
- Add API rate limiting
- Use process managers (PM2)
