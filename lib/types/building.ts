export type BuildingStatus = "Processing" | "Ready";

export type Building = {
    id: string;
    name: string;
    status: BuildingStatus;
    uploadedAt: string;
    /** URL path to the building's IFC file, e.g. "/uploads/abc_model.ifc". */
    ifcPath: string | null;
};