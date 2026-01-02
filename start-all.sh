#!/bin/bash

echo "📬 Starting NATS Microservices..."
echo ""

# Check if Node.js is installed
if ! command -v node &> /dev/null; then
    echo "❌ Node.js is not installed. Please install Node.js first."
    exit 1
fi

# Check if NATS server is installed
if ! command -v nats-server &> /dev/null; then
    echo "❌ NATS server is not installed."
    echo ""
    echo "Install NATS server:"
    echo "  macOS:   brew install nats-server"
    echo "  Linux:   Download from https://github.com/nats-io/nats-server/releases"
    echo "  Windows: choco install nats-server"
    exit 1
fi

echo "📦 Installing dependencies..."
echo ""

# Install Service-1 dependencies
echo "Installing Service-1 dependencies..."
cd service-1
npm install
cd ..

# Install Service-2 dependencies
echo "Installing Service-2 dependencies..."
cd service-2
npm install
cd ..

echo ""
echo "✅ Dependencies installed!"
echo ""
echo "🚀 Starting NATS server and services..."
echo ""

# Start NATS server in background
echo "Starting NATS server on port 4222..."
nats-server &
NATS_PID=$!

# Wait for NATS to start
sleep 2

echo "Starting Service-1 on http://localhost:3001..."
cd service-1
node index.js &
SERVICE1_PID=$!

# Wait for Service-1 to connect to NATS
sleep 2

echo "Starting Service-2 on http://localhost:3002..."
cd ../service-2
node index.js &
SERVICE2_PID=$!

# Wait for services to start
sleep 2

echo ""
echo "✅ All services are running!"
echo ""
echo "📬 NATS Server:  localhost:4222"
echo "📦 Service-1:    http://localhost:3001"
echo "🔔 Service-2:    http://localhost:3002"
echo ""
echo "Try these commands:"
echo "  curl http://localhost:3002/api/summary"
echo "  curl http://localhost:3002/api/expensive"
echo "  curl http://localhost:3002/api/events"
echo ""
echo "Press Ctrl+C to stop all services"
echo ""

# Trap Ctrl+C and kill all processes
trap "echo ''; echo 'Stopping services...'; kill $NATS_PID $SERVICE1_PID $SERVICE2_PID 2>/dev/null; exit 0" INT

# Wait for processes
wait
