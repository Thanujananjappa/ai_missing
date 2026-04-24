import { useState } from 'react';
import { Video as VideoIcon } from 'lucide-react';

export function VideoAnalysis() {
  return (
    <div className="p-8">
      <h1 className="text-3xl font-bold text-gray-800 mb-8">Video Analysis</h1>

      <div className="bg-white rounded-xl shadow-md p-6 mb-8">
        <h2 className="text-xl font-bold text-gray-800 mb-4">Upload Video for Analysis</h2>
        <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-6 text-center">
          <VideoIcon className="w-12 h-12 text-yellow-600 mx-auto mb-4" />
          <p className="text-yellow-800 font-semibold mb-2">Feature Coming Soon</p>
          <p className="text-yellow-700">
            Video upload and batch analysis will be available in the next update. 
            For now, use the real-time camera scanning or phone camera features.
          </p>
        </div>
      </div>

      <div className="bg-blue-50 border border-blue-200 rounded-xl p-6">
        <h3 className="font-bold text-blue-900 mb-2">Current Detection Methods:</h3>
        <ul className="text-sm text-blue-800 space-y-2">
          <li>✅ <strong>📱 Phone Camera:</strong> Real-time detection via your phone's camera</li>
          <li>✅ <strong>💻 Laptop Webcam:</strong> Continuous monitoring from your computer</li>
          <li>🔄 <strong>🎥 CCTV Feeds:</strong> Integration coming soon</li>
          <li>🔄 <strong>📹 Batch Video Upload:</strong> Upload and process videos (coming soon)</li>
        </ul>
      </div>

      <div className="bg-green-50 border border-green-200 rounded-xl p-6 mt-6">
        <h3 className="font-bold text-green-900 mb-2">How the System Works:</h3>
        <ul className="text-sm text-green-800 space-y-1">
          <li>1. Register missing persons with photos (clothing auto-extracted)</li>
          <li>2. Use phone camera or webcam for real-time face detection</li>
          <li>3. AI detects faces using face embeddings (FaceNet512)</li>
          <li>4. Hybrid matching: 70% face recognition + 30% clothing color</li>
          <li>5. Matches above 75% confidence generate alerts</li>
          <li>6. Alerts show with face confidence, clothing match, and final score</li>
        </ul>
      </div>
    </div>
  );
}
