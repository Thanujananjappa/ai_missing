"""
SAATHI Webcam Frame Service  (port 5002)
----------------------------------------
Captures frames from laptop / USB camera and serves them via HTTP.
All face detection / embedding is delegated to the main AI service (app.py on port 5000).
This service does NOT load any ML model — it is intentionally lightweight.
"""

import sys
import base64
import threading
import time

import cv2
import requests as req_lib
from flask import Flask, Response, jsonify, request
from flask_cors import CORS

sys.stdout.reconfigure(encoding='utf-8', errors='replace')

app = Flask(__name__)
CORS(app, origins='*')

AI_URL = 'http://localhost:5000'

# ─── Shared State ─────────────────────────────────────────────────────────────
_cap          = None
_current_frame = None
_capturing    = False
_camera_index = 0
_frame_lock   = threading.Lock()
_cam_lock     = threading.Lock()


# ─── Camera helpers ───────────────────────────────────────────────────────────

def _capture_loop():
    global _current_frame, _capturing
    frame_count = 0
    while _capturing:
        with _cam_lock:
            if _cap is None or not _cap.isOpened():
                break
            ret, frame = _cap.read()
        if ret:
            frame = cv2.flip(frame, 1)          # mirror for natural feel
            with _frame_lock:
                _current_frame = frame
            frame_count += 1
            if frame_count % 100 == 0:
                print(f'[WebcamSvc] Captured {frame_count} frames', flush=True)
        time.sleep(0.04)                         # ~25 FPS cap
    _capturing = False
    print('[WebcamSvc] Capture loop stopped', flush=True)


def _open_camera(index: int) -> bool:
    global _cap
    # Try DirectShow first (faster init on Windows), fall back to default
    for backend in [cv2.CAP_DSHOW, cv2.CAP_ANY]:
        cap = cv2.VideoCapture(index, backend)
        if cap.isOpened():
            cap.set(cv2.CAP_PROP_FRAME_WIDTH, 640)
            cap.set(cv2.CAP_PROP_FRAME_HEIGHT, 480)
            cap.set(cv2.CAP_PROP_FPS, 25)
            # Test read
            ok, _ = cap.read()
            if ok:
                _cap = cap
                return True
            cap.release()
    return False


def start_capture(index: int = 0) -> bool:
    global _capturing, _camera_index, _current_frame, _cap

    stop_capture()   # stop any running capture first
    _camera_index = index

    if not _open_camera(index):
        return False

    _current_frame = None
    _capturing = True
    t = threading.Thread(target=_capture_loop, daemon=True)
    t.start()

    # Wait up to 2 s for first frame
    for _ in range(40):
        with _frame_lock:
            if _current_frame is not None:
                return True
        time.sleep(0.05)

    return True   # camera opened even if first frame hasn't arrived yet


def stop_capture():
    global _cap, _capturing, _current_frame
    _capturing = False
    time.sleep(0.1)
    with _cam_lock:
        if _cap is not None:
            _cap.release()
            _cap = None
    _current_frame = None


def _frame_to_jpeg(quality: int = 80) -> bytes | None:
    with _frame_lock:
        if _current_frame is None:
            return None
        _, buf = cv2.imencode('.jpg', _current_frame,
                              [cv2.IMWRITE_JPEG_QUALITY, quality])
        return buf.tobytes()


def _frame_to_base64(quality: int = 80) -> str | None:
    data = _frame_to_jpeg(quality)
    if data is None:
        return None
    return 'data:image/jpeg;base64,' + base64.b64encode(data).decode('utf-8')


# ─── Routes ───────────────────────────────────────────────────────────────────

@app.route('/health', methods=['GET'])
def health():
    with _frame_lock:
        has_frame = _current_frame is not None
    return jsonify({
        'status': 'healthy',
        'service': 'SAATHI Webcam Service',
        'port': 5002,
        'capturing': _capturing,
        'frame_available': has_frame,
        'camera_index': _camera_index,
    })


@app.route('/webcam/start', methods=['POST'])
def start_webcam():
    data  = request.get_json(force=True) or {}
    index = int(data.get('camera_index', 0))
    ok    = start_capture(index)
    if ok:
        return jsonify({'status': 'started', 'camera_index': index}), 200
    return jsonify({'error': f'Cannot open camera index {index}. '
                             'Check that the camera is connected and not used by another app.'}), 500


@app.route('/webcam/stop', methods=['POST'])
def stop_webcam():
    stop_capture()
    return jsonify({'status': 'stopped'}), 200


@app.route('/webcam/status', methods=['GET'])
def webcam_status():
    with _frame_lock:
        has_frame = _current_frame is not None
    return jsonify({
        'capturing': _capturing,
        'frame_available': has_frame,
        'camera_index': _camera_index,
    })


@app.route('/webcam/frame', methods=['GET'])
def get_frame():
    """Return current frame as a base64 JPEG (for the backend monitor job)."""
    b64 = _frame_to_base64(quality=80)
    if b64 is None:
        return jsonify({'error': 'No frame available. Call /webcam/start first.'}), 400
    return jsonify({'frame': b64, 'timestamp': time.time()})


@app.route('/webcam/stream')
def mjpeg_stream():
    """MJPEG stream — usable in an <img src=...> tag or VLC."""
    def generate():
        while True:
            data = _frame_to_jpeg(quality=70)
            if data:
                yield (b'--frame\r\nContent-Type: image/jpeg\r\n\r\n'
                       + data + b'\r\n')
            time.sleep(0.04)
    return Response(generate(),
                    mimetype='multipart/x-mixed-replace; boundary=frame')


@app.route('/webcam/detect', methods=['GET'])
def detect_faces_in_frame():
    """
    Detect faces in the current webcam frame.
    Delegates to the main AI service (app.py) — returns 512-dim Facenet512 embeddings.
    """
    b64 = _frame_to_base64(quality=85)
    if b64 is None:
        return jsonify({'success': False, 'error': 'No frame available',
                        'faces_detected': 0, 'embeddings': []}), 400
    try:
        resp = req_lib.post(f'{AI_URL}/process-frame',
                            json={'image': b64},
                            timeout=15)
        return jsonify(resp.json()), resp.status_code
    except req_lib.exceptions.ConnectionError:
        return jsonify({'success': False,
                        'error': f'AI service unreachable at {AI_URL}',
                        'faces_detected': 0, 'embeddings': []}), 503
    except Exception as e:
        return jsonify({'success': False, 'error': str(e),
                        'faces_detected': 0, 'embeddings': []}), 500


# ─── Entry point ──────────────────────────────────────────────────────────────
if __name__ == '__main__':
    print('=' * 55, flush=True)
    print(' SAATHI Webcam Frame Service', flush=True)
    print(' Port      : 5002', flush=True)
    print(' AI Service: http://localhost:5000', flush=True)
    print(' Endpoints :', flush=True)
    print('   POST /webcam/start    — open camera', flush=True)
    print('   POST /webcam/stop     — release camera', flush=True)
    print('   GET  /webcam/frame    — latest frame (base64)', flush=True)
    print('   GET  /webcam/stream   — MJPEG stream', flush=True)
    print('   GET  /webcam/detect   — faces in current frame', flush=True)
    print('=' * 55, flush=True)
    app.run(host='0.0.0.0', port=5002, debug=False, threaded=True)
