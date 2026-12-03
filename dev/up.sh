#!/bin/sh
# Starts the mock database and the two static servers used by the tests.
cd "$(dirname "$0")/.."
pkill -f "dev/mockdb.js" 2>/dev/null; pkill -f "dev/serve.js" 2>/dev/null; sleep 0.3
nohup node dev/mockdb.js 9000 > /tmp/mockdb.log 2>&1 &
nohup node dev/serve.js 8080 "" > /tmp/serve.log 2>&1 &
nohup node dev/serve.js 8081 dist > /tmp/serve2.log 2>&1 &
sleep 0.8
