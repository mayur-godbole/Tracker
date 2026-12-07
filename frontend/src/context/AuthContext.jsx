import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { setTokenProvider, setUnauthorizedHandler } from "../services/apiClient";
import {
  fetchCurrentUser,
  loginUser,
  logoutUser,
  registerUser,
} from "../services/authService";
import { AuthContext } from "./authContextValue";

const TOKEN_STORAGE_KEY = "expense_tracker_access_token";

function readStoredToken() {
  try {
    return window.sessionStorage.getItem(TOKEN_STORAGE_KEY);
  } catch {
    return null;
  }
}

function writeStoredToken(token) {
  try {
    if (token) {
      window.sessionStorage.setItem(TOKEN_STORAGE_KEY, token);
    } else {
      window.sessionStorage.removeItem(TOKEN_STORAGE_KEY);
    }
  } catch {
    // Ignore storage unavailability
  }
}

export function AuthProvider({ children }) {
  const [token, setToken] = useState(() => readStoredToken());
  const [user, setUser] = useState(null);
  const [isLoading, setIsLoading] = useState(() => Boolean(readStoredToken()));
  const tokenRef = useRef(token);

  useEffect(() => {
    tokenRef.current = token;
    writeStoredToken(token);
  }, [token]);

  const clearAuth = useCallback(() => {
    tokenRef.current = null;
    writeStoredToken(null);
    setToken(null);
    setUser(null);
    setIsLoading(false);
  }, []);

  useEffect(() => {
    setTokenProvider(() => tokenRef.current);
    setUnauthorizedHandler(() => {
      clearAuth();
    });
    return () => {
      setTokenProvider(() => null);
      setUnauthorizedHandler(null);
    };
  }, [clearAuth]);

  useEffect(() => {
    if (!token) return undefined;

    let cancelled = false;
    fetchCurrentUser()
      .then((data) => {
        if (!cancelled) {
          setUser(data?.user || null);
        }
      })
      .catch(() => {
        if (!cancelled) {
          clearAuth();
        }
      })
      .finally(() => {
        if (!cancelled) {
          setIsLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [token, clearAuth]);

  const login = useCallback(async (credentials) => {
    const data = await loginUser(credentials);
    tokenRef.current = data.access_token;
    writeStoredToken(data.access_token);
    setToken(data.access_token);
    setUser(data.user);
    setIsLoading(false);
    return data.user;
  }, []);

  const register = useCallback(async (payload) => {
    return registerUser(payload);
  }, []);

  const logout = useCallback(async () => {
    try {
      if (tokenRef.current) {
        await logoutUser();
      }
    } catch {
      // Clear local session even if token already expired
    } finally {
      clearAuth();
    }
  }, [clearAuth]);

  const value = useMemo(
    () => ({
      user,
      token,
      isAuthenticated: Boolean(token && user),
      isLoading,
      login,
      register,
      logout,
      setUser,
    }),
    [user, token, isLoading, login, register, logout]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
