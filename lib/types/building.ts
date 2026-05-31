 
export type BuildingStatus = "Processing" | "Ready";

export type Building = {
  id: string;
  name: string;
  status: BuildingStatus;
  uploadedAt: string;
  /** Path to the building's IFC file (set once we wire the backend). */
  ifcUrl?: string;
};