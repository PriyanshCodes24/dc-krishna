import React, { createContext, useContext, useEffect, useState } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { API_BASE_URL } from "../config/api";

const RESIDENT_STORAGE_KEY = "@dc_krishna_resident_session";

interface ResidentSession {
  token: string;
  plotNo: string;
  ownerName: string;
}

export interface PlotCheckResult {
  plotNo: string;
  ownerName: string;
  hasPassword: boolean;
}

interface AuthContextType {
  isAdmin: boolean;
  adminPin: string;
  residentToken: string;
  residentPlotNo: string | null;
  residentOwnerName: string;
  isResidentLoggedIn: boolean;
  isAuthLoading: boolean;
  selectedPlot: string | null;
  setSelectedPlot: (plot: string | null) => void;
  unlockAdmin: (pin: string) => Promise<boolean>;
  lockAdmin: () => void;
  checkPlot: (plotNo: string) => Promise<PlotCheckResult>;
  setupPlotPassword: (
    plotNo: string,
    phoneLast4: string,
    password: string,
  ) => Promise<void>;
  loginPlot: (plotNo: string, password: string) => Promise<void>;
  logoutPlot: () => Promise<void>;
  loginModalVisible: boolean;
  openLoginModal: () => void;
  closeLoginModal: () => void;
}

const AuthContext = createContext<AuthContextType>({
  isAdmin: false,
  adminPin: "",
  residentToken: "",
  residentPlotNo: null,
  residentOwnerName: "",
  isResidentLoggedIn: false,
  isAuthLoading: true,
  selectedPlot: null,
  setSelectedPlot: () => {},
  unlockAdmin: async () => false,
  lockAdmin: () => {},
  checkPlot: async () => ({ plotNo: "", ownerName: "", hasPassword: false }),
  setupPlotPassword: async () => {},
  loginPlot: async () => {},
  logoutPlot: async () => {},
  loginModalVisible: false,
  openLoginModal: () => {},
  closeLoginModal: () => {},
});

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [adminPin, setAdminPin] = useState("");
  const [residentSession, setResidentSession] =
    useState<ResidentSession | null>(null);
  const [isAuthLoading, setIsAuthLoading] = useState(true);
  const [selectedPlot, setSelectedPlot] = useState<string | null>(null);
  const [loginModalVisible, setLoginModalVisible] = useState(false);

  const baseUrl = API_BASE_URL.replace(/\/+$/, "");

  useEffect(() => {
    fetch(`${baseUrl}/health`).catch(() => {});

    AsyncStorage.getItem(RESIDENT_STORAGE_KEY)
      .then((raw) => {
        if (!raw) return;
        const parsed: ResidentSession = JSON.parse(raw);

        if (parsed?.token && parsed?.plotNo) {
          setResidentSession(parsed);
          setSelectedPlot(parsed.plotNo);
        }
      })
      .catch((err) => console.error("Failed to restore session:", err))
      .finally(() => setIsAuthLoading(false));
  }, [baseUrl]);

  const saveResidentSession = async (session: ResidentSession) => {
    setResidentSession(session);
    setSelectedPlot(session.plotNo);
    await AsyncStorage.setItem(RESIDENT_STORAGE_KEY, JSON.stringify(session));
  };

  const unlockAdmin = async (pin: string): Promise<boolean> => {
    const cleanPin = pin.trim();
    try {
      const res = await fetch(`${baseUrl}/auth/verify-pin`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ pin: cleanPin }),
      });

      if (res.ok) {
        setAdminPin(cleanPin);
        return true;
      }
      return false;
    } catch (err) {
      console.error("PIN verify network error:", err);
      return false;
    }
  };

  const lockAdmin = () => setAdminPin("");

  const checkPlot = async (plotNo: string): Promise<PlotCheckResult> => {
    const res = await fetch(`${baseUrl}/auth/check-plot`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ plotNo: plotNo.trim() }),
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error || "Unable to verify plot number.");
    }
    return data;
  };

  const loginPlot = async (plotNo: string, password: string) => {
    const res = await fetch(`${baseUrl}/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        plotNo: plotNo.trim(),
        password: password.trim(),
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error || "Invalid plot credentials.");
    }
    setLoginModalVisible(false);
    await saveResidentSession({
      token: data.token,
      plotNo: data.plotNo,
      ownerName: data.ownerName,
    });
  };

  const setupPlotPassword = async (
    plotNo: string,
    setupCode: string,
    password: string,
  ) => {
    const res = await fetch(`${baseUrl}/auth/setup-password`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ plotNo, setupCode, password }),
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error || "Failed to set up plot password.");
    }
    setLoginModalVisible(false);
    await saveResidentSession({
      token: data.token,
      plotNo: data.plotNo,
      ownerName: data.ownerName,
    });
  };

  const logoutPlot = async () => {
    setResidentSession(null);
    setSelectedPlot(null);
    setLoginModalVisible(false);
    await AsyncStorage.removeItem(RESIDENT_STORAGE_KEY);
  };

  return (
    <AuthContext.Provider
      value={{
        isAdmin: Boolean(adminPin),
        adminPin,
        residentToken: residentSession?.token || "",
        residentPlotNo: residentSession?.plotNo || null,
        residentOwnerName: residentSession?.ownerName || "",
        isResidentLoggedIn: Boolean(residentSession?.token),
        isAuthLoading,
        selectedPlot,
        setSelectedPlot,
        unlockAdmin,
        lockAdmin,
        checkPlot,
        setupPlotPassword,
        loginPlot,
        logoutPlot,
        loginModalVisible,
        openLoginModal: () => setLoginModalVisible(true),
        closeLoginModal: () => setLoginModalVisible(false),
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);
