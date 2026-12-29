import { createContext, useState, type ReactNode } from "react";

interface MapEditModeContextType {
  editing: boolean;
  setEditing: (editing: boolean) => void;
}

const MapEditModeContext = createContext<MapEditModeContextType | undefined>(undefined);

export function MapEditModeProvider({ children }: { children: ReactNode }) {
  const [editing, setEditing] = useState(false);

  return (
    <MapEditModeContext.Provider value={{ editing, setEditing }}>
      {children}
    </MapEditModeContext.Provider>
  );
}

export { MapEditModeContext };
