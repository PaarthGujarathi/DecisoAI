import { useContext } from "react";
import {
  DatasetContext,
  type DatasetContextValue,
} from "../context/datasetContextStore";

export function useDataset(): DatasetContextValue {
  const ctx = useContext(DatasetContext);
  if (!ctx) {
    throw new Error("useDataset must be used within a DatasetProvider");
  }
  return ctx;
}
