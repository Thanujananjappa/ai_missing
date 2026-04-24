/**
 * API Configuration
 */

const fallbackApiBaseUrl =
  typeof window !== 'undefined'
    ? `${window.location.protocol}//${window.location.hostname}:5001`
    : 'http://127.0.0.1:5001';

export const API_BASE_URL = import.meta.env.VITE_API_URL || fallbackApiBaseUrl;

/**
 * Fetch wrapper with auth token
 */
export const apiFetch = async (endpoint: string, options?: RequestInit) => {
  const token = localStorage.getItem('auth_token');
  
  const headers: HeadersInit = {
    'Content-Type': 'application/json',
    ...options?.headers,
  };

  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  const response = await fetch(`${API_BASE_URL}${endpoint}`, {
    ...options,
    headers,
  });

  if (!response.ok) {
    throw new Error(`API Error: ${response.statusText}`);
  }

  return response.json();
};

/**
 * API Endpoints
 */
export const API = {
  // Auth
  auth: {
    login: '/api/auth/login',
    signup: '/api/auth/register',
    me: '/api/auth/me',
  },

  // Missing Persons
  persons: {
    list: '/api/persons',
    create: '/api/persons',
    get: (id: string) => `/api/persons/${id}`,
    update: (id: string) => `/api/persons/${id}`,
  },

  // Webcam
  webcam: {
    scanFrame: '/api/webcam/scan-frame',
    start: '/api/webcam/start',
    stop: '/api/webcam/stop',
    status: '/api/webcam/status',
    monitorStart: '/api/webcam/monitor/start',
    monitorStop: '/api/webcam/monitor/stop',
  },

  // Alerts
  alerts: {
    list: '/api/alerts',
    get: (id: string) => `/api/alerts/${id}`,
    update: (id: string) => `/api/alerts/${id}`,
  },

  // Search
  search: {
    start: (personId: string) => `/api/search/start/${personId}`,
    stop: (personId: string) => `/api/search/stop/${personId}`,
    renew: (personId: string) => `/api/search/renew/${personId}`,
  },

  // Cameras
  cameras: {
    list: '/api/cameras',
    nearby: '/api/cameras/nearby',
  },
};

export default API;
