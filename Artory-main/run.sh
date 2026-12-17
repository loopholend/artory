#!/usr/bin/env bash
set -e

echo "=================================================="
echo "🎨 Starting Artory Setup & Launch"
echo "=================================================="

# 1. Navigate to Project Directory
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]:-$PWD}")" 2>/dev/null && pwd)"
PROJECT_DIR="$SCRIPT_DIR"
cd "$PROJECT_DIR"
echo "📂 Working directory: $(pwd)"

# 2. Ensure MongoDB Service is Running
echo "🔍 Checking MongoDB status..."
if ! mongosh --quiet --eval "db.runCommand({ ping: 1 })" &>/dev/null; then
  echo "🚀 Starting MongoDB..."
  sudo systemctl start mongod 2>/dev/null || sudo /usr/local/bin/mongod --dbpath /var/lib/mongodb --logpath /var/log/mongodb/mongod.log --bind_ip_all --fork 2>/dev/null || true
  sleep 2
fi

if mongosh --quiet --eval "db.runCommand({ ping: 1 })" &>/dev/null; then
  echo "✅ MongoDB is running on port 27017."
else
  echo "⚠️ Warning: Could not verify MongoDB on port 27017. Proceeding anyway..."
fi

# 3. Ensure Environment Files Exist
if [ ! -f "server/.env" ]; then
  echo "⚙️ Creating server/.env..."
  GENERATED_JWT="$(openssl rand -hex 32 2>/dev/null || echo 'change_this_local_jwt_secret')"
  LOCAL_ADMIN_PASS="${ADMIN_PASSWORD:-change_me_local}"
  cat << EOF > server/.env
PORT=5000
NODE_ENV=development
MONGO_URI=mongodb://localhost:27017/artory
LOCAL_MONGO_URI=mongodb://localhost:27017/artory
JWT_SECRET=${GENERATED_JWT}
ADMIN_USERNAME=${ADMIN_USERNAME:-admin}
ADMIN_EMAIL=${ADMIN_EMAIL:-admin@artory.com}
ADMIN_PASSWORD=${LOCAL_ADMIN_PASS}
CLIENT_URL=http://localhost:5173
RATE_LIMIT_MAX=100000
EOF
fi

if [ ! -f "client/.env" ]; then
  echo "⚙️ Creating client/.env..."
  cat << 'EOF' > client/.env
VITE_API_URL=http://localhost:5000/api
VITE_SOCKET_URL=http://localhost:5000
EOF
fi

if [ ! -f ".env" ]; then
  cp server/.env .env
fi

# 4. Check & Install Dependencies
if [ ! -d "server/node_modules" ]; then
  echo "📦 Installing server dependencies..."
  npm --prefix server install
fi

if [ ! -d "client/node_modules" ]; then
  echo "📦 Installing client dependencies..."
  npm --prefix client install
fi

# 5. Check Database Seed Status
USER_COUNT=$(mongosh artory --quiet --eval "db.users.countDocuments()" 2>/dev/null || echo "0")
if [ "$USER_COUNT" -lt 9000 ]; then
  echo "🌱 Importing PainterPalette.csv (90% Users / 10% Mentors)..."
  npm --prefix server run seed:palette
else
  echo "✅ Database already populated ($USER_COUNT users present)."
fi

# 6. Free Ports 5000 and 5173 if currently occupied
fuser -k 5000/tcp 5173/tcp 2>/dev/null || true
sleep 1

# 7. Start Backend and Frontend
echo "🚀 Starting Backend Server (Port 5000)..."
(cd server && node server.js) &
SERVER_PID=$!

echo "🚀 Starting Frontend Client (Port 5173)..."
(cd client && npm run dev -- --host 0.0.0.0 --port 5173) &
CLIENT_PID=$!

# 8. Wait for servers to initialize
sleep 2

echo ""
echo "=================================================="
echo "🎉 ARTORY IS RUNNING SUCCESSFULLY!"
echo "=================================================="
echo "➜ Frontend Application : http://localhost:5173"
echo "➜ Backend API          : http://localhost:5000/api"
echo "➜ MongoDB Compass URI  : mongodb://localhost:27017/artory"
echo "=================================================="
echo "Press Ctrl+C to stop both servers."
echo ""

# Handle graceful shutdown on Ctrl+C or kill
trap 'echo -e "\n🛑 Stopping Artory servers..."; kill $SERVER_PID $CLIENT_PID 2>/dev/null; exit 0' INT TERM

wait $SERVER_PID $CLIENT_PID
