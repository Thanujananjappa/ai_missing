import { useEffect, useState } from 'react';
import { Users, AlertCircle, Video, TrendingUp } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';

interface Stats {
  totalMissing: number;
  activeCases: number;
  totalAlerts: number;
  videosProcessed: number;
}

const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:5001';

export function Dashboard() {
  const { token } = useAuth();
  const [stats, setStats] = useState<Stats>({
    totalMissing: 0,
    activeCases: 0,
    totalAlerts: 0,
    videosProcessed: 0,
  });
  const [loading, setLoading] = useState(true);
  const [recentAlerts, setRecentAlerts] = useState<any[]>([]);

  useEffect(() => {
    if (token) {
      fetchStats();
      fetchRecentAlerts();
    }
  }, [token]);

  const fetchStats = async () => {
    if (!token) return;
    try {
      const [personRes, alertRes] = await Promise.all([
        fetch(`${API_BASE_URL}/api/persons`, {
          headers: { 'Authorization': `Bearer ${token}` }
        }),
        fetch(`${API_BASE_URL}/api/alerts`, {
          headers: { 'Authorization': `Bearer ${token}` }
        })
      ]);

      const persons = personRes.ok ? await personRes.json() : [];
      const alerts = alertRes.ok ? await alertRes.json() : [];

      const activeCases = persons.filter((p: any) => p.status === 'active').length;

      setStats({
        totalMissing: persons.length,
        activeCases,
        totalAlerts: alerts.length,
        videosProcessed: 0, // Not tracked in current backend
      });
    } catch (error) {
      console.error('Error fetching stats:', error);
    } finally {
      setLoading(false);
    }
  };

  const fetchRecentAlerts = async () => {
    if (!token) return;
    try {
      const res = await fetch(`${API_BASE_URL}/api/alerts`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (res.ok) {
        const data = await res.json();
        setRecentAlerts(data.slice(0, 5));
      }
    } catch (error) {
      console.error('Error fetching recent alerts:', error);
    }
  };

  const statCards = [
    { label: 'Total Missing', value: stats.totalMissing, icon: Users, color: 'bg-blue-500' },
    { label: 'Active Cases', value: stats.activeCases, icon: TrendingUp, color: 'bg-green-500' },
    { label: 'Total Alerts', value: stats.totalAlerts, icon: AlertCircle, color: 'bg-red-500' },
    { label: 'Videos Processed', value: stats.videosProcessed, icon: Video, color: 'bg-orange-500' },
  ];

  if (loading) {
    return (
      <div className="flex items-center justify-center h-full">
        <div className="text-gray-500">Loading dashboard...</div>
      </div>
    );
  }

  return (
    <div className="p-8">
      <h1 className="text-3xl font-bold text-gray-800 mb-8">Dashboard Overview</h1>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
        {statCards.map((stat) => {
          const Icon = stat.icon;
          return (
            <div key={stat.label} className="bg-white rounded-xl shadow-md p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-gray-500 text-sm font-medium">{stat.label}</p>
                  <p className="text-3xl font-bold text-gray-800 mt-2">{stat.value}</p>
                </div>
                <div className={`${stat.color} p-3 rounded-lg`}>
                  <Icon className="w-6 h-6 text-white" />
                </div>
              </div>
            </div>
          );
        })}
      </div>

      <div className="bg-white rounded-xl shadow-md p-6">
        <h2 className="text-xl font-bold text-gray-800 mb-4">Recent Alerts</h2>

        {recentAlerts.length === 0 ? (
          <p className="text-gray-500 text-center py-8">No alerts yet</p>
        ) : (
          <div className="space-y-4">
            {recentAlerts.map((alert) => (
              <div
                key={alert.id}
                className="flex items-center justify-between p-4 border border-gray-200 rounded-lg hover:bg-gray-50 transition"
              >
                <div className="flex items-center gap-4">
                  <div className="bg-red-100 p-2 rounded-lg">
                    <AlertCircle className="w-5 h-5 text-red-600" />
                  </div>
                  <div>
                    <p className="font-semibold text-gray-800">
                      Match Found: {alert.missingPersonId?.name || 'Unknown'}
                    </p>
                    <p className="text-sm text-gray-500">
                      Confidence: {(alert.finalConfidence * 100).toFixed(1)}% • Match: {alert.matchType}
                    </p>
                  </div>
                </div>
                <span className={`px-3 py-1 rounded-full text-xs font-medium ${
                  alert.status === 'new' ? 'bg-red-100 text-red-700' :
                  alert.status === 'reviewed' ? 'bg-green-100 text-green-700' :
                  'bg-gray-100 text-gray-700'
                }`}>
                  {alert.status}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
