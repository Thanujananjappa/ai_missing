import os
import sys
import tempfile
import base64

import numpy as np
import cv2
import requests as req_lib
from flask import Flask, request, jsonify
from flask_cors import CORS

# Force UTF-8 output
sys.stdout.reconfigure(encoding='utf-8', errors='replace')

app = Flask(__name__)
CORS(app)

# --- Production Settings ---
MODEL_NAME = 'Facenet512'       # Best accuracy: Facenet512 or ArcFace
DETECTOR_BACKEND = 'mtcnn'      # Better for phone cameras: mtcnn, retinaface
SIMILARITY_THRESHOLD = 0.75     # Cosine similarity threshold (0-1)

print(f"[SAATHI] Loading AI model: {MODEL_NAME} with {DETECTOR_BACKEND} detector...")

from deepface import DeepFace

try:
    DeepFace.build_model(MODEL_NAME)
    print(f"[SAATHI] Model {MODEL_NAME} loaded successfully")
except Exception as e:
    print(f"[SAATHI] Model pre-load warning: {e}")


# ── Helpers ──────────────────────────────────────────────────────────────────

def decode_image(image_data: str) -> np.ndarray:
    """Decode base64 image string to numpy array."""
    if ',' in image_data:
        image_data = image_data.split(',', 1)[1]
    img_bytes = base64.b64decode(image_data)
    arr = np.frombuffer(img_bytes, np.uint8)
    img = cv2.imdecode(arr, cv2.IMREAD_COLOR)
    if img is None:
        raise ValueError("Failed to decode base64 image")
    return img


def load_image_from_url(url: str) -> np.ndarray:
    """Download image from URL and return as numpy array."""
    resp = req_lib.get(url, timeout=15, headers={'User-Agent': 'SAATHI-AI/1.0'})
    resp.raise_for_status()
    arr = np.frombuffer(resp.content, np.uint8)
    img = cv2.imdecode(arr, cv2.IMREAD_COLOR)
    if img is None:
        raise ValueError(f"Could not decode image from URL: {url}")
    return img


def save_temp(img: np.ndarray) -> str:
    """Write a numpy BGR image to a temp file. Returns the path."""
    fd, path = tempfile.mkstemp(suffix='.jpg')
    os.close(fd)
    cv2.imwrite(path, img)
    return path


def remove(path: str):
    try:
        if path and os.path.exists(path):
            os.unlink(path)
    except Exception:
        pass


def cosine_sim(a: list, b: list) -> float:
    va = np.array(a, dtype=np.float64)
    vb = np.array(b, dtype=np.float64)
    denom = np.linalg.norm(va) * np.linalg.norm(vb)
    return float(np.dot(va, vb) / denom) if denom else 0.0


def get_image(data: dict) -> np.ndarray:
    """Extract image from request dict using 'url' or 'image' key."""
    if 'url' in data and data['url']:
        return load_image_from_url(data['url'])
    if 'image' in data and data['image']:
        return decode_image(data['image'])
    raise ValueError("Request must contain 'url' or 'image' field")


# ── Routes ───────────────────────────────────────────────────────────────────

@app.route('/health', methods=['GET'])
def health():
    return jsonify({
        'status': 'healthy',
        'service': 'SAATHI AI Face Detection',
        'model': MODEL_NAME,
        'detector': DETECTOR_BACKEND,
        'threshold': SIMILARITY_THRESHOLD
    }), 200


@app.route('/generate-embedding', methods=['POST'])
def generate_embedding():
    """
    Generate a 512-dim face embedding from a photo.

    Request: { "url": "https://..." }  OR  { "image": "<base64>" }
    Response: { "success": true, "embedding": [...512 floats], "dimension": 512 }
    """
    tmp = None
    try:
        data = request.get_json(force=True) or {}
        img = get_image(data)
        tmp = save_temp(img)

        objs = DeepFace.represent(
            img_path=tmp,
            model_name=MODEL_NAME,
            detector_backend=DETECTOR_BACKEND,
            enforce_detection=True,
            align=True
        )

        if not objs:
            return jsonify({'error': 'No face detected in the image'}), 400

        embedding = objs[0]['embedding']
        return jsonify({'success': True, 'embedding': embedding, 'dimension': len(embedding)}), 200

    except Exception as e:
        msg = str(e)
        if 'Face could not be detected' in msg or 'no face' in msg.lower():
            return jsonify({'error': 'No face detected. Use a clear front-facing photo.'}), 400
        return jsonify({'error': msg}), 500
    finally:
        remove(tmp)


@app.route('/detect-faces', methods=['POST'])
def detect_faces():
    """Detect all faces in an image and return bounding boxes."""
    tmp = None
    try:
        data = request.get_json(force=True) or {}
        img = get_image(data)
        tmp = save_temp(img)

        faces_raw = DeepFace.extract_faces(
            img_path=tmp,
            detector_backend=DETECTOR_BACKEND,
            enforce_detection=False,
            align=True
        )

        faces = []
        for f in faces_raw:
            if f.get('confidence', 0) > 0.5:
                fa = f['facial_area']
                faces.append({
                    'box': [int(fa['x']), int(fa['y']), int(fa['w']), int(fa['h'])],
                    'confidence': round(float(f.get('confidence', 0.99)), 4)
                })

        return jsonify({'success': True, 'faces_detected': len(faces), 'faces': faces}), 200

    except Exception as e:
        return jsonify({'error': str(e)}), 500
    finally:
        remove(tmp)


@app.route('/compare-faces', methods=['POST'])
def compare_faces():
    """
    Compare two face embeddings.

    Request: { "embedding1": [...], "embedding2": [...] }
    Response: { "similarity": 0.92, "match": true }
    """
    try:
        data = request.get_json(force=True) or {}
        e1 = data.get('embedding1')
        e2 = data.get('embedding2')
        if not e1 or not e2:
            return jsonify({'error': 'embedding1 and embedding2 required'}), 400

        sim = cosine_sim(e1, e2)
        return jsonify({
            'success': True,
            'similarity': round(sim, 6),
            'match': sim >= SIMILARITY_THRESHOLD
        }), 200

    except Exception as e:
        return jsonify({'error': str(e)}), 500


@app.route('/process-frame', methods=['POST'])
def process_frame():
    """
    Process a camera frame and return all detected face embeddings.

    Request: { "url": "http://camera/snapshot.jpg" } or { "image": "<base64>" }
    """
    tmp = None
    try:
        data = request.get_json(force=True) or {}
        img = get_image(data)
        print(f"[process-frame] Image shape: {img.shape if img is not None else 'None'}")
        
        tmp = save_temp(img)

        try:
            print(f"[process-frame] Running DeepFace.represent with {MODEL_NAME}...")
            objs = DeepFace.represent(
                img_path=tmp,
                model_name=MODEL_NAME,
                detector_backend=DETECTOR_BACKEND,
                enforce_detection=False,
                align=True
            )
            print(f"[process-frame] DeepFace returned: {len(objs)} face(s)")
        except Exception as e:
            print(f"[process-frame] ❌ DeepFace ERROR: {str(e)}")
            import traceback
            traceback.print_exc()
            objs = []

        results = [{
            'embedding': o['embedding'],
            'facial_area': o.get('facial_area', {}),
            'confidence': round(float(o.get('face_confidence', 0.99)), 4)
        } for o in objs]

        print(f"[process-frame] ✅ Returning {len(results)} embeddings")
        return jsonify({'success': True, 'faces_detected': len(results), 'embeddings': results}), 200

    except Exception as e:
        print(f"[process-frame] ❌ FATAL ERROR: {str(e)}")
        import traceback
        traceback.print_exc()
        return jsonify({'success': False, 'faces_detected': 0, 'embeddings': [], 'error': str(e)}), 500
    finally:
        remove(tmp)


@app.route('/match', methods=['POST'])
def match_face():
    """
    CORE PRODUCTION ENDPOINT
    Match a person's stored embedding against a live camera snapshot.

    Request: {
        "frameUrl":  "http://camera-ip/snapshot.jpg",
        "embedding": [...512 floats...],
        "threshold":  0.75              (optional)
    }
    Response: {
        "match":         true/false,
        "confidence":    87,            <- integer 0-100
        "similarity":    0.874,
        "faces_checked": 3
    }
    """
    tmp = None
    try:
        data = request.get_json(force=True) or {}
        frame_url = data.get('frameUrl')
        stored = data.get('embedding')
        threshold = float(data.get('threshold', SIMILARITY_THRESHOLD))

        if not frame_url or not stored:
            return jsonify({'error': '"frameUrl" and "embedding" are required'}), 400

        img = load_image_from_url(frame_url)
        tmp = save_temp(img)

        try:
            objs = DeepFace.represent(
                img_path=tmp,
                model_name=MODEL_NAME,
                detector_backend=DETECTOR_BACKEND,
                enforce_detection=False,
                align=True
            )
        except Exception:
            objs = []

        if not objs:
            return jsonify({'match': False, 'confidence': 0, 'similarity': 0.0, 'faces_checked': 0}), 200

        best = max(cosine_sim(stored, o['embedding']) for o in objs)

        print(f"[MATCH] {len(objs)} face(s) checked | best similarity: {best:.4f} | threshold: {threshold} | matched: {best >= threshold}")

        return jsonify({
            'match':         best >= threshold,
            'confidence':    round(best * 100),
            'similarity':    round(best, 6),
            'faces_checked': len(objs)
        }), 200

    except Exception as e:
        return jsonify({'error': str(e)}), 500
    finally:
        remove(tmp)


# ── Clothing Color Detection ─────────────────────────────────────────────────

def extract_clothing_colors(img: np.ndarray) -> dict:
    """
    Extract clothing colors from the torso area of detected faces.
    Returns: {
        "upper_color": {"hex": "#FF0000", "hsv": [0, 255, 255], "name": "Red"},
        "upper_area": [x, y, w, h],
        "confidence": 0.85
    }
    """
    try:
        # Detect faces to identify torso region
        tmp_img = save_temp(img)
        try:
            faces_raw = DeepFace.extract_faces(
                img_path=tmp_img,
                detector_backend=DETECTOR_BACKEND,
                enforce_detection=False,
                align=True
            )
        except:
            faces_raw = []
        finally:
            remove(tmp_img)
        
        if not faces_raw:
            return None
        
        # Get largest face (primary person)
        best_face = max(faces_raw, key=lambda f: f['facial_area']['w'] * f['facial_area']['h'])
        fa = best_face['facial_area']
        
        # Define torso region (below neck, above waist)
        # Approx: y_start = face_bottom + 20px, height = face_height * 1.5
        face_top = fa['y']
        face_bottom = fa['y'] + fa['h']
        face_width = fa['w']
        
        torso_y_start = max(int(face_bottom + fa['h'] * 0.2), 0)
        torso_y_end = min(int(torso_y_start + fa['h'] * 2.5), img.shape[0])
        torso_x_start = max(int(fa['x'] - face_width * 0.3), 0)
        torso_x_end = min(int(fa['x'] + face_width * 1.3), img.shape[1])
        
        torso_roi = img[torso_y_start:torso_y_end, torso_x_start:torso_x_end]
        
        if torso_roi.size == 0:
            return None
        
        # Extract dominant color using k-means
        from sklearn.cluster import KMeans
        
        pixels = torso_roi.reshape(-1, 3).astype(np.float32)
        kmeans = KMeans(n_clusters=3, n_init=10, random_state=42)
        kmeans.fit(pixels)
        dominant_bgr = kmeans.cluster_centers_[0].astype(int)
        
        # Convert BGR to RGB
        dominant_rgb = [dominant_bgr[2], dominant_bgr[1], dominant_bgr[0]]
        
        # Convert RGB to HSV for better color naming
        img_hsv = cv2.cvtColor(torso_roi, cv2.COLOR_BGR2HSV)
        color_name = get_color_name(img_hsv, dominant_rgb)
        
        # Convert to hex
        hex_color = '#{:02x}{:02x}{:02x}'.format(dominant_rgb[0], dominant_rgb[1], dominant_rgb[2])
        
        return {
            "upper_color": {
                "hex": hex_color,
                "rgb": dominant_rgb,
                "hsv": [int(x) for x in [img_hsv.mean(axis=(0, 1))[i] for i in range(3)]],
                "name": color_name
            },
            "upper_area": [torso_x_start, torso_y_start, torso_x_end - torso_x_start, torso_y_end - torso_y_start],
            "confidence": 0.85
        }
    except Exception as e:
        print(f"Error extracting clothing: {e}")
        return None


def get_color_name(hsv_img: np.ndarray, rgb: list) -> str:
    """Convert RGB to common color name based on HSV values."""
    h, s, v = hsv_img.mean(axis=(0, 1))
    h = h * 2  # OpenCV H is 0-180, convert to 0-360
    
    if s < 30:
        return "Gray/White" if v > 200 else "Black"
    elif h < 15 or h > 345:
        return "Red"
    elif 15 <= h < 45:
        return "Orange"
    elif 45 <= h < 65:
        return "Yellow"
    elif 65 <= h < 160:
        return "Green"
    elif 160 <= h < 240:
        return "Blue"
    elif 240 <= h < 280:
        return "Purple"
    else:
        return "Pink"


def color_similarity(color1_rgb: list, color2_rgb: list) -> float:
    """Calculate similarity between two RGB colors (0-1 scale)."""
    dist = np.sqrt(sum((c1 - c2) ** 2 for c1, c2 in zip(color1_rgb, color2_rgb)))
    # Max distance in RGB space is sqrt(3 * 255^2) ≈ 441
    return max(0, 1 - (dist / 441))


@app.route('/extract-clothing', methods=['POST'])
def extract_clothing():
    """
    Extract clothing color from image.
    
    Request: { "url": "https://..." } or { "image": "<base64>" }
    Response: {
        "success": true,
        "clothing": {
            "upper_color": {"hex": "#FF0000", "rgb": [255, 0, 0], "name": "Red"},
            "upper_area": [x, y, w, h],
            "confidence": 0.85
        }
    }
    """
    tmp = None
    try:
        data = request.get_json(force=True) or {}
        img = get_image(data)
        tmp = save_temp(img)
        
        clothing = extract_clothing_colors(img)
        
        if not clothing:
            return jsonify({'success': False, 'error': 'Could not detect clothing'}), 400
        
        return jsonify({'success': True, 'clothing': clothing}), 200
    
    except Exception as e:
        return jsonify({'success': False, 'error': str(e)}), 500
    finally:
        remove(tmp)


@app.route('/compare-clothing', methods=['POST'])
def compare_clothing():
    """
    Compare two clothing color profiles.
    
    Request: {
        "color1": [255, 0, 0],
        "color2": [250, 10, 5]
    }
    Response: {
        "similarity": 0.98,
        "match": true
    }
    """
    try:
        data = request.get_json(force=True) or {}
        c1 = data.get('color1')
        c2 = data.get('color2')
        
        if not c1 or not c2:
            return jsonify({'error': 'color1 and color2 required'}), 400
        
        sim = color_similarity(c1, c2)
        
        return jsonify({
            'success': True,
            'similarity': round(sim, 4),
            'match': sim > 0.75
        }), 200
    
    except Exception as e:
        return jsonify({'error': str(e)}), 500


@app.route('/match-hybrid', methods=['POST'])
def match_hybrid():
    """
    HYBRID MATCHING: Face + Clothing combined
    
    Request: {
        "frameUrl": "http://camera/snapshot.jpg",
        "embedding": [...512 floats...],
        "storedColor": [255, 0, 0],
        "faceThreshold": 0.75,
        "clothingThreshold": 0.65
    }
    Response: {
        "face_match": true,
        "face_confidence": 87,
        "clothing_match": true,
        "clothing_similarity": 0.92,
        "hybrid_confidence": 92,
        "final_match": true
    }
    """
    tmp = None
    try:
        data = request.get_json(force=True) or {}
        frame_url = data.get('frameUrl')
        stored_embedding = data.get('embedding')
        stored_color = data.get('storedColor')
        face_threshold = float(data.get('faceThreshold', SIMILARITY_THRESHOLD))
        clothing_threshold = float(data.get('clothingThreshold', 0.65))
        
        if not frame_url or not stored_embedding:
            return jsonify({'error': 'frameUrl and embedding required'}), 400
        
        img = load_image_from_url(frame_url)
        tmp = save_temp(img)
        
        # Step 1: Face matching
        try:
            objs = DeepFace.represent(
                img_path=tmp,
                model_name=MODEL_NAME,
                detector_backend=DETECTOR_BACKEND,
                enforce_detection=False,
                align=True
            )
        except:
            objs = []
        
        face_match = False
        face_confidence = 0
        if objs:
            face_sim = max(cosine_sim(stored_embedding, o['embedding']) for o in objs)
            face_match = face_sim >= face_threshold
            face_confidence = round(face_sim * 100)
        
        # Step 2: Clothing matching
        clothing_match = False
        clothing_similarity = 0
        if stored_color:
            clothing_info = extract_clothing_colors(img)
            if clothing_info and clothing_info.get('upper_color'):
                detected_color = clothing_info['upper_color']['rgb']
                clothing_similarity = color_similarity(stored_color, detected_color)
                clothing_match = clothing_similarity > clothing_threshold
        
        # Step 3: Hybrid score (70% face + 30% clothing)
        hybrid_score = (face_confidence / 100 * 0.7) + (clothing_similarity * 0.3)
        hybrid_confidence = round(hybrid_score * 100)
        final_match = face_match or (clothing_match and face_confidence > 50)
        
        print(f"[HYBRID] Face: {face_confidence}% | Clothing: {round(clothing_similarity*100)}% | Hybrid: {hybrid_confidence}% | Final match: {final_match}")
        
        return jsonify({
            'success': True,
            'face_match': face_match,
            'face_confidence': face_confidence,
            'clothing_match': clothing_match,
            'clothing_similarity': round(clothing_similarity, 4),
            'hybrid_confidence': hybrid_confidence,
            'final_match': final_match
        }), 200
    
    except Exception as e:
        return jsonify({'error': str(e)}), 500
    finally:
        remove(tmp)


if __name__ == '__main__':
    print("=" * 55)
    print(" SAATHI AI Face Detection Service")
    print(f" Model    : {MODEL_NAME}")
    print(f" Detector : {DETECTOR_BACKEND}")
    print(f" Threshold: {SIMILARITY_THRESHOLD}")
    print(f" Port     : 5000")
    print("=" * 55)
    app.run(host='0.0.0.0', port=5000, debug=False, threaded=True)
