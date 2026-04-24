# AI Missing Person Detection System - Architecture

## System Overview

A full-stack web application that uses AI to detect missing persons in video feeds and uploaded images.

## Tech Stack

### Frontend
- **React 18** with TypeScript
- **Tailwind CSS** for styling
- **Vite** as build tool
- **Lucide React** for icons

### Backend
- **Supabase** for database and authentication
- **Supabase Edge Functions** for serverless API
- **PostgreSQL** for data persistence

### AI Service
- **Python Flask** for AI API
- **MTCNN** for face detection
- **FaceNet** for face embedding generation
- **OpenCV** for image processing

## Database Schema

### Tables

#### 1. profiles
```sql
- id: uuid (references auth.users)
- email: text
- full_name: text
- role: text (admin | ngo)
- organization: text
- created_at: timestamptz
```

#### 2. missing_persons
```sql
- id: uuid
- name: text
- age: integer
- gender: text (male | female | other)
- height: numeric
- description: text
- last_seen_location: text
- last_seen_date: timestamptz
- image_urls: text[]
- face_embeddings: jsonb
- status: text (active | found | expired)
- expiry_date: timestamptz
- reported_by: uuid (references profiles)
- created_at: timestamptz
- updated_at: timestamptz
```

#### 3. videos
```sql
- id: uuid
- video_url: text
- source: text (upload | cctv)
- location: text
- uploaded_by: uuid (references profiles)
- processed: boolean
- processing_status: text (pending | processing | completed | failed)
- frames_extracted: integer
- matches_found: integer
- uploaded_at: timestamptz
- processed_at: timestamptz
```

#### 4. alerts
```sql
- id: uuid
- missing_person_id: uuid (references missing_persons)
- video_id: uuid (references videos)
- confidence_score: numeric (0-1)
- matched_at: timestamptz
- frame_url: text
- location: text
- status: text (new | reviewed | false_positive)
- reviewed_by: uuid (references profiles)
- created_at: timestamptz
```

## API Endpoints

### Edge Functions

#### 1. process-video
```typescript
POST /functions/v1/process-video
Body: { videoId: string }
```
- Updates video status to 'processing'
- Simulates frame extraction and face detection
- Generates random matches for demo
- Creates alerts for matches found
- Updates video with results

#### 2. expire-cases
```typescript
POST /functions/v1/expire-cases
```
- Finds all active cases past expiry date
- Updates their status to 'expired'
- Returns list of expired cases
- Can be triggered manually or via cron

#### 3. match-faces
```typescript
POST /functions/v1/match-faces
Body: { embeddings: number[], threshold?: number }
```
- Compares input embedding with all active missing persons
- Uses cosine similarity algorithm
- Returns matches above threshold (default: 0.75)
- Sorted by similarity score

### AI Service Endpoints

#### 1. Health Check
```
GET /health
```

#### 2. Detect Faces
```
POST /detect-faces
Body: { image: string | url: string }
```

#### 3. Generate Embedding
```
POST /generate-embedding
Body: { image: string | url: string }
```

#### 4. Process Video Frame
```
POST /process-video-frame
Body: { frame: string | url: string }
```

#### 5. Compare Faces
```
POST /compare-faces
Body: { embedding1: number[], embedding2: number[] }
```

## Features

### 1. Authentication & Authorization
- JWT-based authentication via Supabase
- Role-based access control (Admin/NGO)
- Row Level Security policies
- Protected routes

### 2. Dashboard
- Total missing persons count
- Active cases count
- Total alerts count
- Videos processed count
- Recent alerts list

### 3. Missing Person Registration
- Form with personal details
- Image URL upload (Pexels integration)
- Expiry date configuration
- Face embedding generation
- Search and filter capabilities

### 4. Video Processing
- Upload video URLs
- CCTV feed simulation
- Frame extraction
- Batch face detection
- Progress tracking

### 5. Alert System
- Real-time match detection
- Confidence score display
- Alert status management (new/reviewed/false_positive)
- Location tracking
- Review workflow

### 6. Filtering & Search
- Filter by status (active/found/expired)
- Filter by gender
- Search by name or location
- Alert status filtering

### 7. Agentic Features
- Auto-expire cases after expiry date
- Automated video processing
- Background face matching
- Alert generation

## Workflow

### Registering a Missing Person

1. User logs in (Admin/NGO)
2. Clicks "Add Missing Person"
3. Fills form with details and image URL
4. System saves to database
5. (In production) AI service generates face embedding
6. Embedding stored in `face_embeddings` field

### Processing Video

1. User uploads video URL
2. System creates video record (status: pending)
3. Edge function `process-video` is called
4. Frames are extracted at 1-2 FPS
5. Each frame sent to AI service for face detection
6. Detected faces compared with missing persons embeddings
7. Matches > 75% confidence create alerts
8. Video status updated to completed

### Alert Workflow

1. Match detected (similarity > 0.75)
2. Alert created with details:
   - Missing person reference
   - Video/frame reference
   - Confidence score
   - Location
   - Timestamp
3. Alert appears on dashboard and alerts page
4. Status: "new"
5. User reviews alert
6. User marks as "reviewed" or "false_positive"

### Auto-Expiration

1. Cron job or manual trigger calls `expire-cases`
2. Function finds cases where `expiry_date < now()`
3. Updates status to "expired"
4. Cases can be renewed by updating expiry date

## Security

### Row Level Security (RLS)

All tables have RLS enabled with policies:

- **Profiles**: Users can only view/update own profile
- **Missing Persons**: All authenticated users can view, only reporter can update
- **Videos**: All authenticated users can view, only uploader can update
- **Alerts**: All authenticated users can view and update

### Authentication

- Email/password authentication
- JWT tokens for session management
- Secure password hashing
- No plaintext credentials

## Folder Structure

```
project/
├── src/
│   ├── components/
│   │   ├── auth/
│   │   │   ├── Login.tsx
│   │   │   └── Signup.tsx
│   │   ├── dashboard/
│   │   │   └── Dashboard.tsx
│   │   ├── missing-persons/
│   │   │   ├── MissingPersonsList.tsx
│   │   │   ├── MissingPersonCard.tsx
│   │   │   └── AddMissingPersonModal.tsx
│   │   ├── videos/
│   │   │   └── VideoAnalysis.tsx
│   │   ├── alerts/
│   │   │   └── AlertsList.tsx
│   │   └── layout/
│   │       └── Sidebar.tsx
│   ├── contexts/
│   │   └── AuthContext.tsx
│   ├── lib/
│   │   └── supabase.ts
│   ├── App.tsx
│   └── main.tsx
├── supabase/
│   └── functions/
│       ├── process-video/
│       │   └── index.ts
│       ├── expire-cases/
│       │   └── index.ts
│       └── match-faces/
│           └── index.ts
├── ai-service/
│   ├── app.py
│   ├── requirements.txt
│   └── README.md
└── ARCHITECTURE.md
```

## Deployment

### Frontend
- Deploy to Vercel, Netlify, or similar
- Environment variables for Supabase URL and keys

### Edge Functions
- Automatically deployed via Supabase
- No additional configuration needed

### AI Service
- Deploy to AWS EC2, GCP Compute, or Azure VM
- Use Docker for containerization
- Configure GPU for better performance
- Set up load balancer for scaling

## Future Enhancements

1. Real-time CCTV integration
2. Mobile app (React Native)
3. Email/SMS notifications for alerts
4. Heatmap of sightings
5. Multi-language support
6. Advanced analytics dashboard
7. Export reports to PDF
8. Integration with law enforcement databases
9. Facial aging prediction
10. Crowd detection optimization
