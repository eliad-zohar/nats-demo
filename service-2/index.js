const express = require('express');
const { connect, StringCodec } = require('nats');
const app = express();
const PORT = 3002;

app.use(express.json());
const sc = StringCodec();

let natsConnection;
let eventLog = [];

// Connect to NATS
async function connectToNATS() {
  try {
    natsConnection = await connect({ servers: 'localhost:4222' });
    console.log('✅ Connected to NATS server');
    
    // Subscribe to events
    setupEventSubscriptions();
  } catch (error) {
    console.error('❌ Failed to connect to NATS:', error.message);
    console.log('   Make sure NATS server is running: nats-server');
    process.exit(1);
  }
}

// Subscribe to inventory events
function setupEventSubscriptions() {
  // Listen to inventory updates
  natsConnection.subscribe('inventory.updated', {
    callback: (err, msg) => {
      const item = JSON.parse(sc.decode(msg.data));
      console.log(`[Service-2] 🔔 Event received: inventory.updated - ${item.type}`);
      eventLog.push({
        timestamp: new Date(),
        event: 'inventory.updated',
        data: item
      });
    }
  });

  console.log('👂 Subscribed to NATS events:');
  console.log('   - inventory.updated');
}

// Get inventory summary (using NATS request/reply)
app.get('/api/summary', async (req, res) => {
  try {
    console.log('[Service-2] 📤 Requesting inventory via NATS...');
    
    // Request data from Service-1 via NATS
    const response = await natsConnection.request('inventory.get.all', sc.encode('{}'), { timeout: 2000 });
    const inventory = JSON.parse(sc.decode(response.data));
    
    // Calculate summary
    const summary = {
      totalTypes: inventory.length,
      totalQuantity: inventory.reduce((sum, item) => sum + item.quantity, 0),
      totalValue: inventory.reduce((sum, item) => sum + (item.quantity * item.price), 0).toFixed(2),
      items: inventory
    };
    
    console.log('[Service-2] ✅ Summary calculated');
    res.json(summary);
  } catch (error) {
    console.error('[Service-2] ❌ Error:', error.message);
    res.status(500).json({ error: 'Failed to fetch inventory', details: error.message });
  }
});

// Get expensive items (price > $5)
app.get('/api/expensive', async (req, res) => {
  try {
    console.log('[Service-2] 📤 Requesting expensive items via NATS...');
    
    const response = await natsConnection.request('inventory.get.all', sc.encode('{}'), { timeout: 2000 });
    const inventory = JSON.parse(sc.decode(response.data));
    const expensive = inventory.filter(item => item.price > 5);
    
    console.log(`[Service-2] ✅ Found ${expensive.length} expensive items`);
    res.json(expensive);
  } catch (error) {
    console.error('[Service-2] ❌ Error:', error.message);
    res.status(500).json({ error: 'Failed to fetch data', details: error.message });
  }
});

// Get low stock alerts (quantity < 100)
app.get('/api/low-stock', async (req, res) => {
  try {
    console.log('[Service-2] 📤 Checking low stock via NATS...');
    
    const response = await natsConnection.request('inventory.get.all', sc.encode('{}'), { timeout: 2000 });
    const inventory = JSON.parse(sc.decode(response.data));
    const lowStock = inventory.filter(item => item.quantity < 100);
    
    console.log(`[Service-2] ✅ Found ${lowStock.length} low stock items`);
    res.json({
      alert: lowStock.length > 0 ? 'Low stock detected!' : 'All items well stocked',
      count: lowStock.length,
      items: lowStock
    });
  } catch (error) {
    console.error('[Service-2] ❌ Error:', error.message);
    res.status(500).json({ error: 'Failed to check stock', details: error.message });
  }
});

// Add new item (using NATS request/reply)
app.post('/api/add-item', async (req, res) => {
  try {
    const { type, quantity, price } = req.body;
    console.log(`[Service-2] 📤 Adding item via NATS: ${type}`);
    
    const newItem = { type, quantity, price };
    const response = await natsConnection.request(
      'inventory.add', 
      sc.encode(JSON.stringify(newItem)),
      { timeout: 2000 }
    );
    
    const addedItem = JSON.parse(sc.decode(response.data));
    console.log('[Service-2] ✅ Item added successfully');
    
    res.status(201).json({
      message: 'Item added via NATS',
      item: addedItem
    });
  } catch (error) {
    console.error('[Service-2] ❌ Error:', error.message);
    res.status(500).json({ error: 'Failed to add item', details: error.message });
  }
});

// Get event log
app.get('/api/events', (req, res) => {
  res.json({
    total: eventLog.length,
    events: eventLog
  });
});

// Health check
app.get('/health', (req, res) => {
  res.json({ 
    status: 'healthy', 
    service: 'service-2',
    nats: natsConnection ? 'connected' : 'disconnected',
    eventsReceived: eventLog.length,
    timestamp: new Date() 
  });
});

app.listen(PORT, () => {
  console.log(`🔔 Service-2 (Analytics/Events Service) running on http://localhost:${PORT}`);
  console.log(`   - GET  http://localhost:${PORT}/api/summary`);
  console.log(`   - GET  http://localhost:${PORT}/api/expensive`);
  console.log(`   - GET  http://localhost:${PORT}/api/low-stock`);
  console.log(`   - POST http://localhost:${PORT}/api/add-item`);
  console.log(`   - GET  http://localhost:${PORT}/api/events`);
  console.log(`   - GET  http://localhost:${PORT}/health`);
});

connectToNATS();
