import { createContext, useCallback, useRef, useState, type ReactNode } from "react";

interface MapEditModeContextType {
  editing: boolean;
  setEditing: (editing: boolean) => void;
  requestAddMap: () => void;
  registerAddMapHandler: (handler: (() => void) | null) => void;
}

const MapEditModeContext = createContext<MapEditModeContextType | undefined>(undefined);

export function MapEditModeProvider({ children }: { children: ReactNode }) {
  const [editing, setEditing] = useState(false);
  const addMapHandlerRef = useRef<(() => void) | null>(null);

  const registerAddMapHandler = useCallback((handler: (() => void) | null) => {
    addMapHandlerRef.current = handler;
  }, []);

  const requestAddMap = useCallback(() => {
    addMapHandlerRef.current?.();
  }, []);

  return (
    <MapEditModeContext.Provider
      value={{ editing, setEditing, requestAddMap, registerAddMapHandler }}
    >
      {children}
    </MapEditModeContext.Provider>
  );
}

export { MapEditModeContext };
