#!/bin/bash

echo "Starting Shelf + Gallery App..."
echo ""
echo "Step 1: Starting Vite dev server..."
npm run dev:vite &
VITE_PID=$!

echo "Waiting for Vite to be ready..."
sleep 3

echo ""
echo "Step 2: Starting Electron..."
npm run dev:electron &
ELECTRON_PID=$!

echo ""
echo "App is starting! The Electron window should open shortly."
echo ""
echo "To stop the app, press Ctrl+C or run: kill $VITE_PID $ELECTRON_PID"
echo ""

wait
