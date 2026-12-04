import axios from 'axios';

const PRODUCTION_API_URL = 'https://teamflow-ygj0.onrender.com/api';
const LOCAL_API_URL = 'http://localhost:5000/api';

const resolveApiBaseUrl = () => {
  const envUrl = (
    import.meta.env.VITE_API_BASE_URL ||
    import.meta.env.VITE_API_URL ||
    ''
  ).trim();

  const isLocalhost = /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?(\/|$)/i.test(envUrl);
  let raw = envUrl;

  if (!raw || (import.meta.env.PROD && isLocalhost)) {
    raw = import.meta.env.PROD ? PRODUCTION_API_URL : LOCAL_API_URL;
  }

  raw = raw.replace(/\/+$/, '');
  return raw.endsWith('/api') ? raw : `${raw}/api`;
};

const axiosClient = axios.create({
  baseURL: resolveApiBaseUrl(),
  headers: {
    'Content-Type': 'application/json',
  },
});

// Request interceptor to attach JWT token
axiosClient.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('teamflow_token') || localStorage.getItem('token');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => {
    return Promise.reject(error);
  }
);

// Response interceptor to handle errors globally
axiosClient.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response && error.response.status === 401) {
      localStorage.removeItem('teamflow_token');
      localStorage.removeItem('token');
      if (window.location.pathname !== '/login' && window.location.pathname !== '/register') {
        window.location.href = '/login';
      }
    }
    return Promise.reject(error);
  }
);

export default axiosClient;
