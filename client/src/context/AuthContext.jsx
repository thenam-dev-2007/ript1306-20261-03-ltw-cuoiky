import { useCallback, useEffect, useMemo, useState } from "react";
import { authService } from "../services/authService";
import {
  setUnauthorizedHandler,
  TOKEN_KEY,
} from "../services/api";
import { disconnectSocket } from "../services/socket";
import AuthContext from "./AuthContext";

const LEGACY_REFRESH_TOKEN_KEY = "refreshToken";

const clearStoredSession = () => {
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(LEGACY_REFRESH_TOKEN_KEY);
};

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(Boolean(localStorage.getItem(TOKEN_KEY)));

  const clearSession = useCallback(() => {
    clearStoredSession();
    disconnectSocket(); // tránh socket cũ còn sống với phiên đã đăng xuất
    setUser(null);
  }, []);

  useEffect(() => {
    localStorage.removeItem(LEGACY_REFRESH_TOKEN_KEY);
    setUnauthorizedHandler(clearSession);
    return () => setUnauthorizedHandler(null);
  }, [clearSession]);

  useEffect(() => {
    if (!localStorage.getItem(TOKEN_KEY)) {
      return;
    }

    let active = true;
    authService.getMe()
      .then(({ user: currentUser }) => {
        if (active) setUser(currentUser);
      })
      .catch(() => {
        if (active) clearSession();
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [clearSession]);

  const login = useCallback(async (credentials) => {
    const result = await authService.login(credentials);
    localStorage.setItem(TOKEN_KEY, result.accessToken);
    setUser(result.user);
    return result;
  }, []);

  const register = useCallback((payload) => authService.register(payload), []);

  const logout = useCallback(async () => {
    try {
      await authService.logout();
    } finally {
      clearSession();
    }
  }, [clearSession]);

  const value = useMemo(() => ({
    user,
    loading,
    isAuthenticated: Boolean(user),
    login,
    logout,
    register,
    clearSession,
    updateUser: setUser,
  }), [user, loading, login, logout, register, clearSession]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};
