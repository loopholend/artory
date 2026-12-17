import { createContext, useContext, useState, useEffect } from 'react';
import api from '../services/api';

const AuthContext = createContext(null);

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(() => {
    try {
      const stored = localStorage.getItem('artory_user');
      return stored ? JSON.parse(stored) : null;
    } catch {
      localStorage.removeItem('artory_user');
      return null;
    }
  });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const token = localStorage.getItem('artory_token');
    if (token) {
      api.get('/auth/me')
        .then(res => { setUser(res.data); localStorage.setItem('artory_user', JSON.stringify(res.data)); })
        .catch(() => { localStorage.removeItem('artory_token'); localStorage.removeItem('artory_user'); setUser(null); })
        .finally(() => setLoading(false));
    } else {
      setLoading(false);
    }
  }, []);

  const login = async (email, password) => {
    const cleanIdentifier = typeof email === 'string' ? email.trim() : '';
    const res = await api.post('/auth/login', { email: cleanIdentifier, password });
    localStorage.setItem('artory_token', res.data.token);
    localStorage.setItem('artory_user', JSON.stringify(res.data));
    setUser(res.data);
    return res.data;
  };

  const register = async (data) => {
    const payload = {
      ...data,
      username: typeof data?.username === 'string' ? data.username.trim() : '',
      email: typeof data?.email === 'string' ? data.email.trim().toLowerCase() : '',
    };
    const res = await api.post('/auth/register', payload);
    localStorage.setItem('artory_token', res.data.token);
    localStorage.setItem('artory_user', JSON.stringify(res.data));
    setUser(res.data);
    return res.data;
  };

  const logout = () => {
    localStorage.removeItem('artory_token');
    localStorage.removeItem('artory_user');
    setUser(null);
  };

  const updateUser = (updated) => {
    setUser(updated);
    localStorage.setItem('artory_user', JSON.stringify(updated));
  };

  return (
    <AuthContext.Provider value={{ user, loading, login, register, logout, updateUser }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);
