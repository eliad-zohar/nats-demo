const express = require('express');
const { connect, StringCodec } = require('nats');
const app = express();
const PORT = 3001;

app.use(express.json());
const sc = StringCodec();

// In-memory data store
let inventory = [
  { id: 1, type: 'almond', quantity: 100, price: 5.99 },
  { id: 2, type: 'cashew', quantity: 75, price: 7.99 },
  { id: 3, type: 'peanut', quantity: 200, price: 3.99 },
  { id: 4, type: 'walnut', quantity: 50, price: 6.99 }
];

let natsConnection;

// Connect to NATS
async function connectToNATS() {
  try {
    natsConnection = await connect({ servers: 'localhost:4222' });
    console.log('✅ Connected to NATS server');
    
    // Subscribe to requests
    setupSubscriptions();
  } catch (error) {
    console.error('❌ Failed to connect to NATS:', error.message);
    console.log('   Make sure NATS server is running: nats-server');
    process.exit(1);
  }
}

// Setup NATS subscriptions (request/reply pattern)
function setupSubscriptions() {
  // Get all inventory
  natsConnection.subscribe('inventory.get.all', {
    callback: (err, msg) => {
      console.log('[Service-1] 📨 Received request: inventory.get.all');
      const response = JSON.stringify(inventory);
      msg.respond(sc.encode(response));
    }
  });

  // Get inventory by id
  natsConnection.subscribe('inventory.get.byid', {
    callback: (err, msg) => {
      const request = JSON.parse(sc.decode(msg.data));
      console.log(`[Service-1] 📨 Received request: inventory.get.byid - ID: ${request.id}`);
      
      const item = inventory.find(i => i.id === request.id);
      const response = JSON.stringify(item || { error: 'Not found' });
      msg.respond(sc.encode(response));
    }
  });

  // Add new inventory item
  natsConnection.subscribe('inventory.add', {
    callback: (err, msg) => {
      const newItem = JSON.parse(sc.decode(msg.data));
      newItem.id = inventory.length + 1;
      inventory.push(newItem);
      
      console.log(`[Service-1] 📨 Added new item: ${newItem.type}`);
      
      // Publish event that inventory was updated
      natsConnection.publish('inventory.updated', sc.encode(JSON.stringify(newItem)));
      
      msg.respond(sc.encode(JSON.stringify(newItem)));
    }
  });

  console.log('👂 Listening on NATS subjects:');
  console.log('   - inventory.get.all');
  console.log('   - inventory.get.byid');
  console.log('   - inventory.add');
}

// REST API endpoints (trigger NATS messages)
app.get('/api/inventory', async (req, res) => {
  console.log('[Service-1] HTTP GET /api/inventory');
  res.json(inventory);
});

app.post('/api/inventory', async (req, res) => {
  const newItem = req.body;
  newItem.id = inventory.length + 1;
  inventory.push(newItem);
  
  console.log(`[Service-1] HTTP POST - Added: ${newItem.type}`);
  
  // Publish event
  natsConnection.publish('inventory.updated', sc.encode(JSON.stringify(newItem)));
  
  res.status(201).json(newItem);
});

app.get('/health', (req, res) => {
  res.json({ 
    status: 'healthy', 
    service: 'service-1',
    nats: natsConnection ? 'connected' : 'disconnected',
    timestamp: new Date() 
  });
});

app.listen(PORT, () => {
  console.log(`📦 Service-1 (Inventory Service) running on http://localhost:${PORT}`);
});

connectToNATS();
