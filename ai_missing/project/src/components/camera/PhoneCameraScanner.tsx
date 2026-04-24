import React, { useState, useRef, useEffect } from 'react';
import { Camera, Send, Loader2, AlertCircle, CheckCircle } from 'lucide-react';
import { API_BASE_URL } from '../../lib/api';
import { useAuth } from '../../contexts/AuthContext';

interface Match {
  personId: string;
  name: string;
  caseNumber: string;
  photoUrl: string | null;
  age: number;
  gender: string;
  faceConfidence: number;
  clothingMatch: boolean;
  clothingSimilarity: number;
  finalConfidence: number;
  matchType: 'face' | 'clothing' | 'hybrid';
}

export function PhoneCameraScanner() {
  const { user, token } = useAuth();
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const [cameraActive, setCameraActive] = useState(false);
  const [scanning, setScanning] = useState(false);
  const [matches, setMatches] = useState<Match[]>([]);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [lastFrameTime, setLastFrameTime] = useState(0);
  const [debug, setDebug] = useState({ facesDetected: 0, activeCases: 0 });

  // Request phone camera access
  const startCamera = async () => {
    try {
      setError('');
      const constraints = {
        video: {
          facingMode: 'user', // Front camera
          width: { ideal: 1280 },
          height: { ideal: 720 }
        },
        audio: false
      };

      const stream = await navigator.mediaDevices.getUserMedia(constraints);
      streamRef.current = stream;

      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        setCameraActive(true);
      }
    } catch (err: any) {
      setError(`Camera access denied: ${err.message}`);
      console.error('Camera error:', err);
    }
  };

  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(track => track.stop());
      streamRef.current = null;
    }
    setCameraActive(false);
    setMatches([]);
  };

  // Capture frame and send for analysis
  const captureAndAnalyze = async () => {
    if (!videoRef.current || !canvasRef.current) return;

    try {
      setScanning(true);
      setError('');
      setMatches([]);

      // Draw video frame to canvas
      const ctx = canvasRef.current.getContext('2d');
      if (!ctx) return;

      const videoWidth = videoRef.current.videoWidth;
      const videoHeight = videoRef.current.videoHeight;
      
      if (videoWidth === 0 || videoHeight === 0) {
        setError('❌ Video not loaded yet. Try again.');
        setScanning(false);
        return;
      }

      canvasRef.current.width = videoWidth;
      canvasRef.current.height = videoHeight;
      ctx.drawImage(videoRef.current, 0, 0);

      console.log(`📸 Captured frame: ${videoWidth}x${videoHeight}`);

      // Convert canvas to base64 with HIGH quality (0.95 for better face detection)
      const frameData = canvasRef.current.toDataURL('image/jpeg', 0.95);

      // Send to backend for analysis
      const response = await fetch(`${API_BASE_URL}/api/webcam/scan-frame`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token || localStorage.getItem('auth_token')}`,
        },
        body: JSON.stringify({
          frame: frameData,
          source: 'phone'
        })
      });

      if (!response.ok) {
        throw new Error(`API Error: ${response.statusText}`);
      }

      const result = await response.json();
      setDebug({
        facesDetected: result.faces_detected,
        activeCases: result.active_cases || 0
      });
      setMatches(result.matches || []);

      console.log(`✅ Frame analysis complete:`, result);
      if (result.faces_detected === 0) {
        console.log(`⚠️  No faces detected in frame`);
      }
      if (result.faces_detected > 0) {
        console.log(`✅ ${result.faces_detected} face(s) detected!`);
      }
      if (result.matches?.length > 0) {
        console.log(`🎯 ${result.matches.length} match(es) found!`);
        result.matches.forEach(m => console.log(`   → ${m.name}: ${m.finalConfidence}% (${m.matchType})`));
      }
      if (result.matches?.length === 0 && result.faces_detected > 0) {
        console.log(`ℹ️  Faces detected but no matches found`);
      }
      if (result.alerts_created > 0) {
        console.log(`✅ Created ${result.alerts_created} alert(s)`);
      }
    } catch (err: any) {
      setError(`Analysis failed: ${err.message}`);
      console.error('Analysis error:', err);
    } finally {
      setScanning(false);
      setLastFrameTime(Date.now());
    }
  };

  // Auto-capture at intervals
  useEffect(() => {
    if (!scanning && cameraActive) {
      const interval = setInterval(() => {
        captureAndAnalyze();
      }, 3000); // Scan every 3 seconds

      return () => clearInterval(interval);
    }
  }, [cameraActive, scanning]);

  return (
    <div className="w-full max-w-2xl mx-auto p-6 bg-white rounded-lg shadow-lg">
      <div className="flex items-center gap-3 mb-6">
        <Camera className="w-8 h-8 text-blue-600" />
        <h2 className="text-2xl font-bold">📱 Phone Camera Scanner</h2>
      </div>

      {error && (
        <div className="mb-4 p-3 bg-red-100 border border-red-300 rounded flex gap-2">
          <AlertCircle className="w-5 h-5 text-red-600 flex-shrink-0" />
          <span className="text-red-700">{error}</span>
        </div>
      )}

      {/* Video Preview */}
      <div className="mb-6 bg-black rounded-lg overflow-hidden">
        <video
          ref={videoRef}
          autoPlay
          playsInline
          className="w-full aspect-video object-cover"
        />
      </div>

      {/* Hidden Canvas for Frame Capture */}
      <canvas ref={canvasRef} className="hidden" />

      {/* Controls */}
      <div className="flex gap-3 mb-6">
        {!cameraActive ? (
          <button
            onClick={startCamera}
            className="flex-1 bg-blue-600 text-white px-4 py-3 rounded-lg hover:bg-blue-700 flex items-center justify-center gap-2"
          >
            <Camera className="w-5 h-5" />
            Start Camera
          </button>
        ) : (
          <>
            <button
              onClick={captureAndAnalyze}
              disabled={scanning}
              className="flex-1 bg-green-600 text-white px-4 py-3 rounded-lg hover:bg-green-700 disabled:bg-gray-400 flex items-center justify-center gap-2"
            >
              {scanning ? (
                <>
                  <Loader2 className="w-5 h-5 animate-spin" />
                  Scanning...
                </>
              ) : (
                <>
                  <Send className="w-5 h-5" />
                  Scan Now
                </>
              )}
            </button>

            <button
              onClick={stopCamera}
              className="flex-1 bg-red-600 text-white px-4 py-3 rounded-lg hover:bg-red-700"
            >
              Stop Camera
            </button>
          </>
        )}
      </div>

      {/* Status & Debug Info */}
      <div className="mb-6 grid grid-cols-2 gap-4">
        <div className="bg-blue-50 border border-blue-200 rounded-lg p-3">
          <div className="text-xs text-blue-600 font-semibold">FACES DETECTED</div>
          <div className="text-2xl font-bold text-blue-700">{debug.facesDetected}</div>
        </div>
        <div className="bg-purple-50 border border-purple-200 rounded-lg p-3">
          <div className="text-xs text-purple-600 font-semibold">MATCHING AGAINST</div>
          <div className="text-2xl font-bold text-purple-700">{debug.activeCases}</div>
          <div className="text-xs text-purple-500">active searches</div>
        </div>
      </div>

      {/* Matches Display */}
      {matches.length > 0 && (
        <div className="bg-green-50 border border-green-200 rounded-lg p-4 mb-6">
          <div className="flex items-center gap-2 mb-4">
            <CheckCircle className="w-6 h-6 text-green-600" />
            <h3 className="font-bold text-lg text-green-700">
              🎯 {matches.length} Match{matches.length !== 1 ? 'es' : ''} Found!
            </h3>
          </div>

          <div className="space-y-4">
            {matches.map((match, idx) => (
              <div key={idx} className="bg-white p-4 rounded border border-green-300">
                {/* Match Header */}
                <div className="flex gap-4 mb-3">
                  {match.photoUrl && (
                    <img
                      src={match.photoUrl}
                      alt={match.name}
                      className="w-16 h-16 rounded-lg object-cover"
                    />
                  )}
                  <div className="flex-1">
                    <h4 className="font-bold text-lg">{match.name}</h4>
                    <p className="text-sm text-gray-600">
                      Case: {match.caseNumber} | Age: {match.age} | Gender: {match.gender}
                    </p>
                  </div>
                </div>

                {/* Scores */}
                <div className="grid grid-cols-3 gap-2 text-center">
                  <div className="bg-blue-50 p-2 rounded">
                    <div className="text-sm text-gray-600">Face Match</div>
                    <div className="font-bold text-blue-600">{match.faceConfidence}%</div>
                  </div>

                  {match.clothingMatch && (
                    <div className="bg-purple-50 p-2 rounded">
                      <div className="text-sm text-gray-600">Clothing</div>
                      <div className="font-bold text-purple-600">
                        {Math.round(match.clothingSimilarity * 100)}%
                      </div>
                    </div>
                  )}

                  <div className={`p-2 rounded ${
                    match.matchType === 'hybrid' ? 'bg-green-100' : 'bg-yellow-50'
                  }`}>
                    <div className="text-sm text-gray-600">Final</div>
                    <div className={`font-bold ${
                      match.matchType === 'hybrid' ? 'text-green-600' : 'text-yellow-600'
                    }`}>
                      {match.finalConfidence}%
                    </div>
                  </div>
                </div>

                {/* Match Type Badge */}
                <div className="mt-3">
                  <span className={`inline-block px-3 py-1 rounded-full text-xs font-bold ${
                    match.matchType === 'hybrid' ? 'bg-green-200 text-green-800' :
                    match.matchType === 'clothing' ? 'bg-purple-200 text-purple-800' :
                    'bg-blue-200 text-blue-800'
                  }`}>
                    {match.matchType === 'hybrid' ? '👕 Face + Clothing' :
                     match.matchType === 'clothing' ? '👕 Clothing Match' :
                     '👤 Face Match'}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {cameraActive && matches.length === 0 && !scanning && (
        <div className="text-center text-gray-500 py-4 bg-gray-50 rounded-lg border border-gray-200">
          <div className="font-semibold mb-2">Camera Active • Auto-scanning</div>
          {debug.activeCases === 0 ? (
            <p className="text-red-600 font-semibold">⚠️ No active searches! Register a missing person first.</p>
          ) : (
            <p className="text-sm">Scanning every 3 seconds against {debug.activeCases} case(s)</p>
          )}
        </div>
      )}

      {/* Debug Panel - Show what's happening */}
      <div className="mt-6 bg-gray-100 rounded-lg p-4 border border-gray-300">
        <div className="font-bold text-sm mb-3 text-gray-700">🔍 DEBUG INFO</div>
        <div className="space-y-2 text-xs text-gray-600">
          <div>📊 Faces detected: <span className="font-bold">{debug.facesDetected}</span></div>
          <div>🔎 Search cases: <span className="font-bold">{debug.activeCases}</span></div>
          <div>🎯 Matches found: <span className="font-bold text-green-600">{matches.length}</span></div>
          {matches.length === 0 && debug.facesDetected > 0 && debug.activeCases > 0 && (
            <div className="text-yellow-600 font-semibold mt-2">
              ⚠️ Faces detected but NO MATCHES found
              <div className="text-gray-500 text-xs mt-1">
                Possible reasons:
                <ul className="list-disc list-inside mt-1">
                  <li>Missing person photo doesn't have embedding yet</li>
                  <li>Similarity below 75% threshold</li>
                  <li>Different lighting/angle</li>
                </ul>
              </div>
            </div>
          )}
          {matches.length > 0 && (
            <div className="text-green-600 font-semibold">✅ MATCHES FOUND - See green box above!</div>
          )}
        </div>
      </div>
    </div>
  );
}
