# Quick Reference Guide

## Complete Folder Structure

```
project/
├── .env                                 # Environment variables (Supabase credentials)
├── package.json                         # Frontend dependencies
├── vite.config.ts                       # Vite configuration
├── tailwind.config.js                   # Tailwind CSS configuration
├── tsconfig.json                        # TypeScript configuration
├── index.html                           # HTML entry point
│
├── src/                                 # React application source
│   ├── main.tsx                         # Application entry point
│   ├── App.tsx                          # Main App component with routing
│   ├── index.css                        # Global styles with Tailwind
│   │
│   ├── lib/
│   │   └── supabase.ts                  # Supabase client & TypeScript types
│   │
│   ├── contexts/
│   │   └── AuthContext.tsx              # Authentication context provider
│   │
│   └── components/
│       ├── auth/
│       │   ├── Login.tsx                # Login form
│       │   └── Signup.tsx               # Registration form
│       │
│       ├── layout/
│       │   └── Sidebar.tsx              # Main navigation sidebar
│       │
│       ├── dashboard/
│       │   └── Dashboard.tsx            # Dashboard with stats & recent alerts
│       │
│       ├── missing-persons/
│       │   ├── MissingPersonsList.tsx   # List view with filters
│       │   ├── MissingPersonCard.tsx    # Individual person card
│       │   └── AddMissingPersonModal.tsx # Registration modal form
│       │
│       ├── videos/
│       │   └── VideoAnalysis.tsx        # Video upload & processing UI
│       │
│       └── alerts/
│           └── AlertsList.tsx           # Alerts with review actions
│
├── supabase/
│   └── functions/                       # Supabase Edge Functions (deployed)
│       ├── process-video/
│       │   └── index.ts                 # Video processing & matching
│       │
│       ├── expire-cases/
│       │   └── index.ts                 # Auto-expire old cases
│       │
│       └── match-faces/
│           └── index.ts                 # Face embedding comparison
│
├── ai-service/                          # Python Flask AI Service
│   ├── app.py                           # Flask application
│   ├── requirements.txt                 # Python dependencies
│   └── README.md                        # AI service documentation
│
├── README.md                            # Main project documentation
├── ARCHITECTURE.md                      # System architecture details
└── QUICK_REFERENCE.md                   # This file
```

## Database Schema

### profiles
| Column       | Type        | Description                    |
|-------------|-------------|--------------------------------|
| id          | uuid        | Primary key, references auth.users |
| email       | text        | User email                     |
| full_name   | text        | Full name                      |
| role        | text        | 'admin' or 'ngo'              |
| organization| text        | NGO name (optional)            |
| created_at  | timestamptz | Account creation timestamp     |

### missing_persons
| Column              | Type        | Description                           |
|--------------------|-------------|---------------------------------------|
| id                 | uuid        | Primary key                           |
| name               | text        | Missing person's name                 |
| age                | integer     | Age                                   |
| gender             | text        | 'male', 'female', or 'other'         |
| height             | numeric     | Height in cm (optional)               |
| description        | text        | Physical description                  |
| last_seen_location | text        | Last known location                   |
| last_seen_date     | timestamptz | Last sighting date                    |
| image_urls         | text[]      | Array of image URLs                   |
| face_embeddings    | jsonb       | FaceNet embeddings (512-dim vectors)  |
| status             | text        | 'active', 'found', or 'expired'      |
| expiry_date        | timestamptz | Case expiration date                  |
| reported_by        | uuid        | References profiles(id)               |
| created_at         | timestamptz | Record creation timestamp             |
| updated_at         | timestamptz | Last update timestamp                 |

### videos
| Column            | Type        | Description                              |
|------------------|-------------|------------------------------------------|
| id               | uuid        | Primary key                              |
| video_url        | text        | Video URL                                |
| source           | text        | 'upload' or 'cctv'                      |
| location         | text        | Camera/video location                    |
| uploaded_by      | uuid        | References profiles(id)                  |
| processed        | boolean     | Processing complete flag                 |
| processing_status| text        | 'pending', 'processing', 'completed', 'failed' |
| frames_extracted | integer     | Number of frames extracted               |
| matches_found    | integer     | Number of matches detected               |
| uploaded_at      | timestamptz | Upload timestamp                         |
| processed_at     | timestamptz | Processing completion timestamp          |

### alerts
| Column            | Type        | Description                         |
|------------------|-------------|-------------------------------------|
| id               | uuid        | Primary key                         |
| missing_person_id| uuid        | References missing_persons(id)      |
| video_id         | uuid        | References videos(id)               |
| confidence_score | numeric     | Match confidence (0-1)              |
| matched_at       | timestamptz | Match detection timestamp           |
| frame_url        | text        | URL of matched frame                |
| location         | text        | Detection location                  |
| status           | text        | 'new', 'reviewed', 'false_positive' |
| reviewed_by      | uuid        | References profiles(id)             |
| created_at       | timestamptz | Alert creation timestamp            |

## API Endpoints

### Supabase Edge Functions

Base URL: `{SUPABASE_URL}/functions/v1`

#### 1. Process Video
```
POST /process-video
Authorization: Bearer {SUPABASE_ANON_KEY}
Content-Type: application/json

Request:
{
  "videoId": "uuid-string"
}

Response:
{
  "success": true,
  "framesExtracted": 45,
  "matchesFound": 2
}
```

#### 2. Expire Cases
```
POST /expire-cases
Authorization: Bearer {SUPABASE_ANON_KEY}

Response:
{
  "success": true,
  "expiredCount": 3,
  "expiredCases": [
    { "id": "uuid", "name": "John Doe" }
  ]
}
```

#### 3. Match Faces
```
POST /match-faces
Authorization: Bearer {SUPABASE_ANON_KEY}
Content-Type: application/json

Request:
{
  "embeddings": [0.123, -0.456, ...], // 512-dim array
  "threshold": 0.75  // optional, default 0.75
}

Response:
{
  "success": true,
  "matches": [
    {
      "person": { /* MissingPerson object */ },
      "similarity": 0.87,
      "confidence": 0.87
    }
  ],
  "totalMatches": 1
}
```

### AI Service Endpoints

Base URL: `http://localhost:5000` (development)

#### 1. Health Check
```
GET /health

Response:
{
  "status": "healthy",
  "service": "AI Face Detection"
}
```

#### 2. Detect Faces
```
POST /detect-faces
Content-Type: application/json

Request:
{
  "image": "base64-encoded-string"
  // OR
  "url": "https://example.com/image.jpg"
}

Response:
{
  "success": true,
  "faces_detected": 2,
  "faces": [
    {
      "box": [x, y, width, height],
      "confidence": 0.99,
      "keypoints": {
        "left_eye": [x, y],
        "right_eye": [x, y],
        "nose": [x, y],
        "mouth_left": [x, y],
        "mouth_right": [x, y]
      }
    }
  ]
}
```

#### 3. Generate Embedding
```
POST /generate-embedding
Content-Type: application/json

Request:
{
  "image": "base64-encoded-string"
  // OR
  "url": "https://example.com/image.jpg"
}

Response:
{
  "success": true,
  "embedding": [0.123, -0.456, ...], // 512-dimensional vector
  "dimension": 512
}
```

#### 4. Process Video Frame
```
POST /process-video-frame
Content-Type: application/json

Request:
{
  "frame": "base64-encoded-frame"
  // OR
  "url": "https://example.com/frame.jpg"
}

Response:
{
  "success": true,
  "faces_detected": 1,
  "embeddings": [
    {
      "box": [x, y, width, height],
      "confidence": 0.99,
      "embedding": [0.123, -0.456, ...]
    }
  ]
}
```

#### 5. Compare Faces
```
POST /compare-faces
Content-Type: application/json

Request:
{
  "embedding1": [0.123, -0.456, ...],
  "embedding2": [0.789, -0.012, ...]
}

Response:
{
  "success": true,
  "similarity": 0.87,
  "match": true  // true if similarity > 0.75
}
```

## Environment Variables

### Frontend (.env)
```
VITE_SUPABASE_URL=https://laxevlsltpelytaxtcfg.supabase.co
VITE_SUPABASE_ANON_KEY=eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
```

### Edge Functions (Auto-configured)
- SUPABASE_URL
- SUPABASE_SERVICE_ROLE_KEY
- SUPABASE_ANON_KEY
- SUPABASE_DB_URL

## Key Features Implementation

### 1. Authentication
- **Component**: `src/components/auth/Login.tsx`, `Signup.tsx`
- **Context**: `src/contexts/AuthContext.tsx`
- **Method**: Email/password with Supabase Auth
- **Roles**: Admin, NGO

### 2. Dashboard
- **Component**: `src/components/dashboard/Dashboard.tsx`
- **Data Sources**:
  - Count queries on all tables
  - Recent alerts with joins
- **Stats**: Total missing, active cases, alerts, videos processed

### 3. Missing Person Registration
- **Component**: `src/components/missing-persons/AddMissingPersonModal.tsx`
- **Fields**: Name, age, gender, height, description, location, dates, image
- **Process**: Form → Supabase → (Production: AI Service for embeddings)

### 4. Video Upload
- **Component**: `src/components/videos/VideoAnalysis.tsx`
- **Process**: URL → Database → Edge Function → AI Service → Matching → Alerts

### 5. Alerts
- **Component**: `src/components/alerts/AlertsList.tsx`
- **Features**: List view, filtering, status updates, confidence scores

### 6. Filters
- **Missing Persons**: Status, gender, name/location search
- **Alerts**: Status filter

### 7. Face Matching
- **Algorithm**: Cosine similarity
- **Threshold**: 0.75 (75%)
- **Formula**: `similarity = (A · B) / (||A|| × ||B||)`

### 8. Auto-Expiration
- **Function**: `supabase/functions/expire-cases/index.ts`
- **Trigger**: Manual or cron job
- **Process**: Find expired → Update status

## Common Tasks

### Add New Missing Person
1. Login → Missing Persons → Add Missing Person
2. Fill form → Submit
3. System stores in database

### Upload Video
1. Login → Video Analysis
2. Enter URL, source, location → Upload
3. Manually trigger processing or use auto-processing

### Review Alert
1. Login → Alerts
2. View alert details
3. Mark as Reviewed or False Positive

### Check Statistics
1. Login → Dashboard
2. View real-time stats and recent alerts

## Matching Workflow

```
1. Missing Person Registration
   ↓
2. Image → AI Service → Face Detection
   ↓
3. Generate 512-dim Embedding
   ↓
4. Store in database (face_embeddings)
   ↓
5. Video Upload
   ↓
6. Extract Frames (1-2 FPS)
   ↓
7. Each Frame → AI Service → Detect Faces
   ↓
8. Generate Embeddings for Detected Faces
   ↓
9. For Each Detected Face:
   - Compare with ALL stored embeddings
   - Calculate cosine similarity
   - If similarity > 0.75 → Create Alert
   ↓
10. Alert appears on Dashboard & Alerts page
   ↓
11. User reviews and takes action
```

## Development Commands

```bash
# Frontend
npm install          # Install dependencies
npm run dev          # Start dev server
npm run build        # Production build
npm run preview      # Preview production build

# AI Service
cd ai-service
python -m venv venv
source venv/bin/activate  # Windows: venv\Scripts\activate
pip install -r requirements.txt
python app.py        # Start Flask server
```

## Deployment Checklist

- [ ] Update environment variables for production
- [ ] Build frontend: `npm run build`
- [ ] Deploy frontend to Vercel/Netlify
- [ ] Edge Functions already deployed via Supabase
- [ ] Containerize AI service with Docker
- [ ] Deploy AI service to cloud (AWS/GCP/Azure)
- [ ] Configure CORS properly
- [ ] Set up SSL certificates
- [ ] Configure monitoring and logging
- [ ] Set up backup strategy for database
- [ ] Test end-to-end workflow
