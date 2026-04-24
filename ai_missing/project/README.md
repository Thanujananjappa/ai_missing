# AI Missing Person Detection System

A comprehensive full-stack web application that uses AI to detect and match missing persons from video feeds and uploaded images. The system leverages face detection and recognition technology to automate the search process and generate real-time alerts.

## Features

### Authentication & User Management
- Secure email/password authentication
- Role-based access control (Admin/NGO)
- User profiles with organization tracking
- JWT-based session management

### Dashboard
- Real-time statistics overview
- Total missing persons count
- Active cases tracking
- Alert monitoring
- Video processing status
- Recent alerts feed

### Missing Person Management
- Comprehensive registration form
  - Personal details (name, age, gender, height)
  - Physical description
  - Last seen location and date
  - Image upload support
  - Expiry date configuration
- Advanced filtering
  - By status (active/found/expired)
  - By gender
  - By age range
- Search functionality
- Auto-expiration system
- Case renewal capability

### Video Processing
- Upload video URLs or simulate CCTV feeds
- Automated frame extraction
- Face detection on each frame
- Real-time processing status
- Location tracking
- Processing metrics (frames extracted, matches found)

### Alert System
- Automatic match detection
- Confidence score calculation (cosine similarity)
- Threshold-based alerting (>75% match)
- Alert status management
  - New alerts
  - Reviewed alerts
  - False positive marking
- Location and timestamp tracking
- Quick review actions

### AI Integration
- Face detection using MTCNN/YOLO
- Face embedding generation with FaceNet
- Cosine similarity matching
- Batch processing capability
- REST API for AI operations

## Tech Stack

### Frontend
- React 18 with TypeScript
- Tailwind CSS for styling
- Vite for fast development
- Lucide React for icons
- Supabase client for backend integration

### Backend
- Supabase for database and authentication
- PostgreSQL with Row Level Security
- Edge Functions for serverless API
- Real-time subscriptions

### AI Service (Python)
- Flask REST API
- MTCNN for face detection
- FaceNet for embeddings
- OpenCV for image processing
- NumPy for vector operations

## Project Structure

```
project/
├── src/                          # React frontend
│   ├── components/
│   │   ├── auth/                # Authentication components
│   │   ├── dashboard/           # Dashboard views
│   │   ├── missing-persons/     # Missing person management
│   │   ├── videos/              # Video processing UI
│   │   ├── alerts/              # Alert management
│   │   └── layout/              # Layout components
│   ├── contexts/                # React contexts
│   ├── lib/                     # Utilities and configs
│   └── main.tsx                 # App entry point
├── supabase/
│   └── functions/               # Edge Functions
│       ├── process-video/       # Video processing API
│       ├── expire-cases/        # Auto-expiration service
│       └── match-faces/         # Face matching algorithm
├── ai-service/                  # Python AI service
│   ├── app.py                   # Flask application
│   ├── requirements.txt         # Python dependencies
│   └── README.md               # AI service documentation
└── ARCHITECTURE.md              # System architecture docs
```

## Getting Started

### Prerequisites
- Node.js 18+ and npm
- Python 3.8+ (for AI service)
- Supabase account

### Installation

1. Clone the repository
```bash
git clone <repository-url>
cd project
```

2. Install frontend dependencies
```bash
npm install
```

3. Configure environment variables
The `.env` file is already configured with Supabase credentials.

4. Run the development server
```bash
npm run dev
```

### Setting Up the AI Service

1. Navigate to AI service directory
```bash
cd ai-service
```

2. Create virtual environment
```bash
python -m venv venv
source venv/bin/activate  # On Windows: venv\Scripts\activate
```

3. Install dependencies
```bash
pip install -r requirements.txt
```

4. Run the AI service
```bash
python app.py
```

The AI service will be available at `http://localhost:5000`

## Database Schema

### Tables
- **profiles**: User information and roles
- **missing_persons**: Missing person records with embeddings
- **videos**: Video upload and processing tracking
- **alerts**: Match alerts with confidence scores

See `ARCHITECTURE.md` for detailed schema information.

## API Documentation

### Edge Functions

#### Process Video
```
POST /functions/v1/process-video
Authorization: Bearer <token>
Content-Type: application/json

{
  "videoId": "uuid"
}
```

#### Expire Cases
```
POST /functions/v1/expire-cases
Authorization: Bearer <token>
```

#### Match Faces
```
POST /functions/v1/match-faces
Authorization: Bearer <token>
Content-Type: application/json

{
  "embeddings": [0.123, -0.456, ...],
  "threshold": 0.75
}
```

### AI Service API

See `ai-service/README.md` for complete API documentation.

## Usage Guide

### Registering a Missing Person

1. Log in with your account
2. Navigate to "Missing Persons" section
3. Click "Add Missing Person"
4. Fill in all required details:
   - Name, age, gender
   - Height (optional)
   - Description
   - Last seen location and date
   - Expiry date
   - Image URL (use Pexels or other sources)
5. Submit the form
6. System automatically generates face embeddings (in production)

### Uploading Video for Analysis

1. Go to "Video Analysis" section
2. Enter video URL
3. Select source type (Upload or CCTV)
4. Add location information
5. Click "Upload Video"
6. System will:
   - Extract frames
   - Detect faces
   - Generate embeddings
   - Compare with database
   - Create alerts for matches

### Reviewing Alerts

1. Navigate to "Alerts" section
2. View all alerts with confidence scores
3. Review alert details:
   - Missing person information
   - Match confidence
   - Location and timestamp
4. Take action:
   - Mark as "Reviewed" if legitimate
   - Mark as "False Positive" if incorrect

### Managing Expired Cases

Cases automatically expire based on expiry date. To renew:
1. Update the expiry date in the database
2. Status will change back to "active"

Or manually trigger expiration:
- Call the `expire-cases` Edge Function

## How It Works

### Face Matching Algorithm

1. **Registration Phase**
   - User uploads photo of missing person
   - AI service detects face in image
   - FaceNet generates 512-dimensional embedding
   - Embedding stored in database

2. **Detection Phase**
   - Video uploaded or CCTV feed connected
   - Frames extracted at 1-2 FPS
   - Each frame processed for face detection
   - Embeddings generated for all detected faces

3. **Matching Phase**
   - Each detected embedding compared with database
   - Cosine similarity calculated
   - If similarity > 0.75 (75%), alert created
   - Alert includes confidence score and location

4. **Alert Phase**
   - Alert appears on dashboard
   - User notified (can be extended with email/SMS)
   - User reviews and takes action
   - Status updated accordingly

### Cosine Similarity Formula

```
similarity = (A · B) / (||A|| × ||B||)
```

Where:
- A and B are face embeddings
- · is dot product
- ||A|| is the magnitude of vector A

## Security

### Row Level Security (RLS)
All database tables are protected with RLS policies:
- Users can only access their own data
- Missing persons visible to all authenticated users
- Only original reporter can update their reports
- Alerts can be viewed and updated by all authenticated users

### Authentication
- Passwords are hashed and salted
- JWT tokens for session management
- Tokens expire after configured period
- No sensitive data in client-side storage

## Performance Considerations

- Video processing is asynchronous
- Frames processed at optimal rate (1-2 FPS)
- Face detection optimized for speed vs accuracy
- Database queries optimized with indexes
- Edge Functions auto-scale based on load

## Production Deployment

### Frontend
```bash
npm run build
# Deploy dist/ folder to Vercel, Netlify, etc.
```

### Edge Functions
Already deployed to Supabase automatically.

### AI Service
Use Docker for deployment:
```dockerfile
FROM python:3.9-slim
WORKDIR /app
COPY ai-service/requirements.txt .
RUN pip install -r requirements.txt
COPY ai-service/ .
CMD ["gunicorn", "-w", "4", "-b", "0.0.0.0:5000", "app:app"]
```

Deploy to:
- AWS EC2 with GPU
- Google Cloud Compute
- Azure Virtual Machines
- DigitalOcean Droplets

## Contributing

1. Fork the repository
2. Create feature branch
3. Make changes
4. Submit pull request

## License

MIT License

## Support

For issues and questions, please open an issue on GitHub.

## Acknowledgments

- MTCNN for face detection
- FaceNet for face embeddings
- Supabase for backend infrastructure
- React community for excellent tools
