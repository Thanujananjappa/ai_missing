# 🚀 Quick Start Guide - Webcam CCTV Integration

## 5-Minute Setup

### Step 1: Install Python Dependencies (2 min)
```bash
cd project/ai-service
pip install -r requirements.txt
```

### Step 2: Start All Services (1 min)
```bash
cd backend
node start-all.js
```

Wait for all windows to open and show "ONLINE" status.

### Step 3: Verify Services (1 min)
```bash
# Check AI Service
curl http://localhost:5000/health

# Check Webcam Service  
curl http://localhost:5001/webcam/status

# Check Backend
curl http://localhost:5001/api/health
```

### Step 4: Test Webcam (1 min)
```bash
# Start webcam capture
curl -X POST http://localhost:5001/webcam/start

# Detect faces in current frame
curl http://localhost:5001/webcam/detect

# Stop webcam
curl -X POST http://localhost:5001/webcam/stop
```

✅ **Done! System is now ready to use.**

---

## API Commands - Copy & Paste

### Authentication
First, login and get your JWT token:
```bash
# Replace with your email/password
curl -X POST http://localhost:5001/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"police@example.com","password":"password123"}'

# You'll get a response with a token
# Copy the token and use in headers below
```

### Missing Person Management

**Register missing person:**
```bash
curl -X POST http://localhost:5001/api/persons \
  -H "Authorization: Bearer YOUR_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "name":"John Doe",
    "age":12,
    "gender":"male",
    "category":"child",
    "height":150,
    "weight":45,
    "complexion":"fair",
    "physicalDescription":"Wearing red shirt",
    "photoUrl":"https://example.com/photo.jpg",
    "lastSeenLocation":{
      "address":"Main Street Market",
      "lat":13.0827,
      "lng":80.2707
    },
    "lastSeenDate":"2026-04-02T10:00:00Z"
  }'
```

**Get all missing persons:**
```bash
curl http://localhost:5001/api/persons \
  -H "Authorization: Bearer YOUR_TOKEN"
```

**Get specific person:**
```bash
curl http://localhost:5001/api/persons/PERSON_ID \
  -H "Authorization: Bearer YOUR_TOKEN"
```

**Update person:**
```bash
curl -X PUT http://localhost:5001/api/persons/PERSON_ID \
  -H "Authorization: Bearer YOUR_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"status":"found"}'
```

### Search Case Management

**Start search (trigger cameras in 2km radius):**
```bash
curl -X POST http://localhost:5001/api/search/start/PERSON_ID \
  -H "Authorization: Bearer YOUR_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "lat":13.0827,
    "lng":80.2707,
    "radius":2000,
    "days":7
  }'
```

**Stop/pause search:**
```bash
curl -X POST http://localhost:5001/api/search/stop/PERSON_ID \
  -H "Authorization: Bearer YOUR_TOKEN"
```

**Get search case:**
```bash
curl http://localhost:5001/api/search/PERSON_ID \
  -H "Authorization: Bearer YOUR_TOKEN"
```

**Re-activate expired case:**
```bash
curl -X POST http://localhost:5001/api/persons/PERSON_ID/activate \
  -H "Authorization: Bearer YOUR_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"days":7}'
```

### Webcam Monitoring ⭐ (THE NEW FEATURE!)

**Start webcam capture:**
```bash
curl -X POST http://localhost:5001/webcam/start \
  -H "Authorization: Bearer YOUR_TOKEN"
```

**Start real-time face matching (every 2 seconds):**
```bash
curl -X POST http://localhost:5001/api/webcam/monitor/start \
  -H "Authorization: Bearer YOUR_TOKEN"

# Response:
# {
#   "status": "monitoring-started",
#   "message": "Webcam monitoring started...",
#   "monitoring": true
# }
```

**Get webcam + monitoring status:**
```bash
curl http://localhost:5001/api/webcam/status \
  -H "Authorization: Bearer YOUR_TOKEN"
```

**Stop real-time monitoring:**
```bash
curl -X POST http://localhost:5001/api/webcam/monitor/stop \
  -H "Authorization: Bearer YOUR_TOKEN"
```

**Stop webcam capture:**
```bash
curl -X POST http://localhost:5001/webcam/stop \
  -H "Authorization: Bearer YOUR_TOKEN"
```

### Alert Management

**Get all alerts:**
```bash
curl http://localhost:5001/api/alerts \
  -H "Authorization: Bearer YOUR_TOKEN"
```

**Get unreviewed alerts:**
```bash
curl "http://localhost:5001/api/alerts?status=new" \
  -H "Authorization: Bearer YOUR_TOKEN"
```

**Mark alert as reviewed:**
```bash
curl -X PUT http://localhost:5001/api/alerts/ALERT_ID \
  -H "Authorization: Bearer YOUR_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"status":"reviewed"}'
```

**Mark alert as false positive:**
```bash
curl -X PUT http://localhost:5001/api/alerts/ALERT_ID \
  -H "Authorization: Bearer YOUR_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"status":"false_positive"}'
```

### Camera Management

**Get all cameras:**
```bash
curl http://localhost:5001/api/cameras \
  -H "Authorization: Bearer YOUR_TOKEN"
```

**Add new camera:**
```bash
curl -X POST http://localhost:5001/api/cameras \
  -H "Authorization: Bearer YOUR_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "name":"Market Entrance",
    "type":"government",
    "lat":13.0827,
    "lng":80.2707,
    "address":"Main Street Market",
    "rtspUrl":"rtsp://192.168.1.100:554/stream"
  }'
```

### Contributor Management

**Get all contributors:**
```bash
curl http://localhost:5001/api/contributors \
  -H "Authorization: Bearer YOUR_TOKEN"
```

**Create contributor (citizen with camera):**
```bash
curl -X POST http://localhost:5001/api/contributors \
  -H "Authorization: Bearer YOUR_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "name":"Ramesh",
    "phone":"9876543210",
    "email":"ramesh@example.com",
    "address":"Apartment 5B, Tower A"
  }'
```

---

## 🧪 Complete Workflow Test

Follow this exact sequence to test the entire system:

### 1. Login (5 sec)
```bash
# Get token
TOKEN=$(curl -s -X POST http://localhost:5001/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"police@example.com","password":"police123"}' | grep -o '"token":"[^"]*' | cut -d'"' -f4)

echo "Token: $TOKEN"
```

### 2. Register yourself as missing (5 sec)
```bash
curl -X POST http://localhost:5001/api/persons \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "name":"Test Person",
    "age":30,
    "gender":"male",
    "category":"other",
    "height":175,
    "weight":70,
    "photoUrl":"https://example.com/your-face.jpg",
    "lastSeenLocation":{"address":"Test Location","lat":13.0827,"lng":80.2707},
    "lastSeenDate":"2026-04-02T00:00:00Z"
  }'

# Copy the returned ID
```

### 3. Start search (2 sec)
```bash
curl -X POST http://localhost:5001/api/search/start/PERSON_ID \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"radius":2000,"days":7}'
```

### 4. Start webcam monitoring (2 sec)
```bash
curl -X POST http://localhost:5001/api/webcam/monitor/start \
  -H "Authorization: Bearer $TOKEN"

# Should show: "monitoring-started"
```

### 5. Show your face to webcam (10-30 sec)
- Position camera 30-50cm from your face
- Ensure good lighting
- Hold still for 5 seconds
- **Wait for alert in 10-30 seconds**

### 6. Check alerts (2 sec)
```bash
curl http://localhost:5001/api/alerts \
  -H "Authorization: Bearer $TOKEN"

# Should see your face with >75% confidence score
```

### 7. Stop monitoring (2 sec)
```bash
curl -X POST http://localhost:5001/api/webcam/monitor/stop \
  -H "Authorization: Bearer $TOKEN"
```

---

## 📊 Expected Output Examples

### Successful Face Detection
```json
{
  "success": true,
  "faces_detected": 1,
  "faces": [
    {
      "box": [100, 50, 150, 200],
      "confidence": 0.98,
      "embedding": [-0.12, 0.34, ..., 0.56]  // 512 dimensions
    }
  ],
  "timestamp": 1712065234.567
}
```

### Successful Alert
```json
{
  "_id": "507f1f77bcf86cd799439011",
  "missingPersonId": {
    "_id": "507f1f77bcf86cd799439012",
    "name": "John Doe",
    "photoUrl": "https://example.com/photo.jpg",
    "caseNumber": "MP20260001"
  },
  "cameraId": {
    "name": "Laptop Webcam",
    "address": "Laptop",
    "cameraId": "WEBCAM_001"
  },
  "confidenceScore": 92,
  "matchType": "face",
  "location": {
    "address": "Laptop Webcam",
    "lat": 0,
    "lng": 0
  },
  "status": "new",
  "createdAt": "2026-04-02T10:30:45.123Z"
}
```

---

## 🐛 Troubleshooting

**Test failed? Try:**

1. **Verify services running:**
   ```bash
   netstat -ano | findstr "5000\|5001\|5173"
   ```

2. **Check service logs:**
   - Look at each terminal for error messages
   - Search for 🔴 ❌ or errors

3. **Restart everything:**
   ```bash
   # Kill all processes on ports
   netstat -ano | findstr "5000\|5001" | findstr LISTENING
   # Note PID and run: taskkill /PID <PID> /F
   
   # Start fresh
   node backend/start-all.js
   ```

4. **Test AI Service directly:**
   ```bash
   curl -X POST http://localhost:5000/detect-faces \
     -H "Content-Type: application/json" \
     -d '{"image":"data:image/jpeg;base64,..."}'
   ```

---

## 💡 Pro Tips

1. **Keep token in variable:**
   ```bash
   TOKEN="your-jwt-token"
   # Then use: -H "Authorization: Bearer $TOKEN"
   ```

2. **Pretty print JSON:**
   ```bash
   curl ... | json_pp
   # or
   curl ... | python -m json.tool
   ```

3. **Monitor in real-time:**
   ```bash
   watch -n 1 'curl http://localhost:5001/api/alerts'
   ```

4. **Check matching quality:**
   - Test with your own photo first
   - Good lighting improves accuracy
   - Face must be 30-50cm from camera
   - Multiple angles work better

---

**Status: ✅ Ready to go!**

Start with `node backend/start-all.js` and follow the workflow test above.

Good luck! 🚀
