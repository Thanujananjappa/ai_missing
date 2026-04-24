# AI Face Detection Service

This is a Python Flask-based AI service for face detection and embedding generation using MTCNN and FaceNet.

## Features

- Face detection using MTCNN (Multi-task Cascaded Convolutional Networks)
- Face embedding generation using FaceNet
- Video frame processing
- Face similarity comparison using cosine similarity
- RESTful API endpoints

## Installation

### Prerequisites

- Python 3.8 or higher
- pip package manager

### Setup

1. Create a virtual environment:
```bash
cd ai-service
python -m venv venv
```

2. Activate the virtual environment:

**Windows:**
```bash
venv\Scripts\activate
```

**Mac/Linux:**
```bash
source venv/bin/activate
```

3. Install dependencies:
```bash
pip install -r requirements.txt
```

## Running the Service

```bash
python app.py
```

The service will start on `http://localhost:5000`

## API Endpoints

### 1. Health Check
```
GET /health
```

Response:
```json
{
  "status": "healthy",
  "service": "AI Face Detection"
}
```

### 2. Detect Faces
```
POST /detect-faces
```

Request Body:
```json
{
  "image": "base64_encoded_image",
  // OR
  "url": "https://example.com/image.jpg"
}
```

Response:
```json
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

### 3. Generate Embedding
```
POST /generate-embedding
```

Request Body:
```json
{
  "image": "base64_encoded_image",
  // OR
  "url": "https://example.com/image.jpg"
}
```

Response:
```json
{
  "success": true,
  "embedding": [0.123, -0.456, ...], // 512-dimensional vector
  "dimension": 512
}
```

### 4. Process Video Frame
```
POST /process-video-frame
```

Request Body:
```json
{
  "frame": "base64_encoded_frame",
  // OR
  "url": "https://example.com/frame.jpg"
}
```

Response:
```json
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

### 5. Compare Faces
```
POST /compare-faces
```

Request Body:
```json
{
  "embedding1": [0.123, -0.456, ...],
  "embedding2": [0.789, -0.012, ...]
}
```

Response:
```json
{
  "success": true,
  "similarity": 0.87,
  "match": true
}
```

## Integration with Main Application

### Workflow

1. **Register Missing Person**
   - Upload photo of missing person
   - Send to `/generate-embedding`
   - Store embedding in database

2. **Process CCTV/Video**
   - Extract frames from video
   - Send each frame to `/process-video-frame`
   - Get embeddings for all detected faces

3. **Match Faces**
   - For each detected face embedding
   - Compare with all stored missing person embeddings
   - Use cosine similarity (threshold: 0.75)
   - Generate alert if match found

## Matching Algorithm

The system uses cosine similarity to compare face embeddings:

```python
similarity = dot(embedding1, embedding2) / (norm(embedding1) * norm(embedding2))
```

- Similarity > 0.75: Match
- Similarity 0.60-0.75: Possible match (requires review)
- Similarity < 0.60: No match

## Performance Considerations

- MTCNN is accurate but slower
- For production, consider using YOLO for faster detection
- Process video frames at 1-2 FPS (not every frame)
- Use GPU acceleration for better performance

## Alternative Models

### Using YOLO for Face Detection (Faster)
```bash
pip install ultralytics
```

### Using DeepFace (Alternative)
```bash
pip install deepface
```

## Deployment

For production deployment:

1. Use Gunicorn instead of Flask dev server:
```bash
pip install gunicorn
gunicorn -w 4 -b 0.0.0.0:5000 app:app
```

2. Use Docker:
```dockerfile
FROM python:3.9-slim
WORKDIR /app
COPY requirements.txt .
RUN pip install -r requirements.txt
COPY . .
CMD ["gunicorn", "-w", "4", "-b", "0.0.0.0:5000", "app:app"]
```

3. Deploy to cloud (AWS, GCP, Azure)

## Error Handling

All endpoints return appropriate HTTP status codes:
- 200: Success
- 400: Bad request (no image, no face detected)
- 500: Server error

## Security Notes

- Add API key authentication for production
- Implement rate limiting
- Validate input sizes
- Use HTTPS in production
