import { useContext } from "react";
import { MapEditModeContext } from "../context/MapEditModeContext";

export function useMapEditMode() {
  const context = useContext(MapEditModeContext);
  if (context === undefined) {
    throw new Error("useMapEditMode must be used within a MapEditModeProvider");
  }
  return context;
}
