import { useState, useEffect } from 'react';
import { AlertCircle, CheckCircle, XCircle, RefreshCw } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';

const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:5001';

interface Alert {
  _id: string;
  status: string;
  missingPersonId: any;
  faceConfidence: number;
  clothingMatch: boolean;
  clothingSimilarity?: number;
  confidenceScore: number;
  matchType: string;
  createdAt: string;
}

export function AlertsList() {
  const { token } = useAuth();
  const [alerts, setAlerts] = useState<Alert[]>([]);
  const [loading, setLoading] = useState(true);
  const [filterStatus, setFilterStatus] = useState<string>('all');

  useEffect(() => {
    fetchAlerts();
  }, [filterStatus]);

  const fetchAlerts = async () => {
    if (!token) return;
    try {
      setLoading(true);
      const params = filterStatus !== 'all' ? `?status=${filterStatus}` : '';
      const res = await fetch(`${API_BASE_URL}/api/alerts${params}`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (res.ok) {
        const data = await res.json();
        setAlerts(data);
      }
    } catch (error) {
      console.error('Error fetching alerts:', error);
    } finally {
      setLoading(false);
    }
  };

  const updateAlertStatus = async (alertId: string, newStatus: 'reviewed' | 'false_positive', isAccurate?: boolean) => {
    if (!token) return;
    try {
      const body: any = { status: newStatus };
      
      // Add feedback for model learning
      if (isAccurate !== undefined) {
        body.isAccurate = isAccurate;
        body.improvementSuggestion = isAccurate 
          ? 'Confirmed accurate match - helps improve face recognition'
          : 'False positive detected - threshold may need adjustment';
      }
      
      const res = await fetch(`${API_BASE_URL}/api/alerts/${alertId}`, {
        method: 'PATCH',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(body)
      });
      if (res.ok) {
        const updatedAlert = await res.json();
        console.log('✅ Alert updated with feedback:', updatedAlert);
        fetchAlerts();
      }
    } catch (error) {
      console.error('Error updating alert:', error);
    }
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'new':
        return <AlertCircle className="w-5 h-5 text-red-600" />;
      case 'reviewed':
        return <CheckCircle className="w-5 h-5 text-green-600" />;
      case 'false_positive':
        return <XCircle className="w-5 h-5 text-gray-600" />;
      default:
        return <AlertCircle className="w-5 h-5 text-gray-600" />;
    }
  };

  return (
    <div className="p-8">
      <div className="flex items-center justify-between mb-8">
        <h1 className="text-3xl font-bold text-gray-800">Alerts</h1>
        <button
          onClick={fetchAlerts}
          className="flex items-center gap-2 text-blue-600 hover:text-blue-700 font-medium"
        >
          <RefreshCw className="w-5 h-5" />
          Refresh
        </button>
      </div>

      <div className="bg-white rounded-xl shadow-md p-6 mb-6">
        <div className="flex gap-4">
          <select
            value={filterStatus}
            onChange={(e) => setFilterStatus(e.target.value)}
            aria-label="Filter alerts by status"
            className="px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none"
          >
            <option value="all">All Alerts</option>
            <option value="new">New</option>
            <option value="reviewed">Reviewed</option>
            <option value="false_positive">False Positive</option>
          </select>
        </div>
      </div>

      {loading ? (
        <div className="text-center py-12 text-gray-500">Loading alerts...</div>
      ) : alerts.length === 0 ? (
        <div className="bg-white rounded-xl shadow-md p-12 text-center">
          <AlertCircle className="w-16 h-16 text-gray-300 mx-auto mb-4" />
          <p className="text-gray-500">No alerts found</p>
        </div>
      ) : (
        <div className="space-y-4">
          {alerts.map((alert) => (
            <div
              key={alert._id}
              className="bg-white rounded-xl shadow-md p-6 hover:shadow-lg transition"
            >
              <div className="flex items-start gap-6">
                <div className="flex-shrink-0">
                  {alert.missingPersonId?.photoUrl ? (
                    <img
                      src={alert.missingPersonId.photoUrl}
                      alt={alert.missingPersonId.name}
                      className="w-24 h-24 rounded-lg object-cover"
                    />
                  ) : (
                    <div className="w-24 h-24 bg-gray-200 rounded-lg flex items-center justify-center">
                      <AlertCircle className="w-12 h-12 text-gray-400" />
                    </div>
                  )}
                </div>

                <div className="flex-1">
                  <div className="flex items-start justify-between mb-4">
                    <div>
                      <h3 className="text-xl font-bold text-gray-800">
                        Match Found: {alert.missingPersonId?.name || 'Unknown'}
                      </h3>
                      <p className="text-sm text-gray-500 mt-1">
                        {alert.missingPersonId?.age} years old • {alert.missingPersonId?.gender}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      {getStatusIcon(alert.status)}
                      <span
                        className={`px-3 py-1 rounded-full text-xs font-semibold ${
                          alert.status === 'new'
                            ? 'bg-red-100 text-red-700'
                            : alert.status === 'reviewed'
                            ? 'bg-green-100 text-green-700'
                            : 'bg-gray-100 text-gray-700'
                        }`}
                      >
                        {alert.status.toUpperCase()}
                      </span>
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-4 mb-4">
                    <div>
                      <p className="text-sm text-gray-500">Face Confidence</p>
                      <p className="text-lg font-bold text-blue-600">
                        {Number(alert.faceConfidence || 0).toFixed(1)}%
                      </p>
                    </div>
                    <div>
                      <p className="text-sm text-gray-500">Clothing Match</p>
                      <p className="text-lg font-bold text-purple-600">
                        {alert.clothingMatch ? `${Math.round((alert.clothingSimilarity || 0) * 100)}%` : 'No'}
                      </p>
                    </div>
                    <div>
                      <p className="text-sm text-gray-500">Final Score</p>
                      <p className="text-lg font-bold text-green-600">
                        {Number(alert.confidenceScore || 0).toFixed(1)}%
                      </p>
                    </div>
                  </div>

                  <div className="mb-4">
                    <p className="text-sm text-gray-500">Match Type</p>
                    <p className="text-lg font-semibold text-gray-800">{alert.matchType}</p>
                  </div>

                  <div className="mb-4">
                    <p className="text-sm text-gray-500">Detected At</p>
                    <p className="text-lg font-semibold text-gray-800">
                        {new Date(alert.createdAt).toLocaleString()}
                    </p>
                  </div>

                  {alert.status === 'new' && (
                    <div className="flex gap-3 mt-4">
                      <button
                        onClick={() => updateAlertStatus(alert._id, 'reviewed', true)}
                        className="flex items-center gap-2 px-4 py-2 bg-green-600 text-white rounded-lg font-semibold hover:bg-green-700 transition"
                        title="Mark as reviewed - this helps the model learn"
                      >
                        <CheckCircle className="w-4 h-4" />
                        ✓ Reviewed
                      </button>
                      <button
                        onClick={() => updateAlertStatus(alert._id, 'false_positive', false)}
                        className="flex items-center gap-2 px-4 py-2 bg-gray-600 text-white rounded-lg font-semibold hover:bg-gray-700 transition"
                        title="Mark as false positive - this improves accuracy"
                      >
                        <XCircle className="w-4 h-4" />
                        ✗ False Positive
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
