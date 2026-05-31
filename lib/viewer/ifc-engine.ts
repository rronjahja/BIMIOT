import * as THREE from "three";
import * as OBC from "@thatopen/components";
import * as FRAGS from "@thatopen/fragments";
import { WEB_IFC_CDN, FRAGMENTS_WORKER_PATH } from "@/lib/config";

export type SelectedInfo = {
    localId: number;
    attributes: { key: string; value: string }[];
};

export type SpatialNode = {
    localId: number | null;
    category: string;
    name: string | null;
    children: SpatialNode[];
};

// Framework-agnostic wrapper around the That Open engine.
export class IfcEngine {
    private components = new OBC.Components();
    private container: HTMLElement;
    private onSelect: (info: SelectedInfo | null) => void;
    private onModelLoaded: (() => void) | undefined;

    private disposed = false;
    private world: any = null;
    private fragments: any = null;
    private model: any = null;
    private clipper: any = null;
    private selectedLocalId: number | null = null;

    // Unique per engine instance so two dev-mode mounts never collide on one id.
    private readonly modelId = "model-" + Math.random().toString(36).slice(2);

    private readonly mouse = new THREE.Vector2();
    private readonly highlightMaterial: FRAGS.MaterialDefinition = {
        color: new THREE.Color("gold"),
        renderedFaces: FRAGS.RenderedFaces.TWO,
        opacity: 1,
        transparent: false,
    };

    constructor(
        container: HTMLElement,
        onSelect: (info: SelectedInfo | null) => void,
        onModelLoaded?: () => void
    ) {
        this.container = container;
        this.onSelect = onSelect;
        this.onModelLoaded = onModelLoaded;
        this.container.addEventListener("click", this.handleClick);
    }

    private async applySelection(localId: number | null) {
        const { model, fragments } = this;
        if (!model || !fragments) return;

        if (this.selectedLocalId !== null) {
            await model.resetHighlight([this.selectedLocalId]);
        }

        if (localId === null) {
            this.selectedLocalId = null;
            this.onSelect(null);
            await fragments.core.update(true);
            return;
        }

        this.selectedLocalId = localId;
        await model.highlight([localId], this.highlightMaterial);
        await fragments.core.update(true);

        const [data] = await model.getItemsData([localId], {
            attributesDefault: true,
        });
        const attributes: { key: string; value: string }[] = [];
        for (const [key, val] of Object.entries(data ?? {})) {
            if (
                val &&
                typeof val === "object" &&
                "value" in (val as any) &&
                !Array.isArray(val)
            ) {
                attributes.push({ key, value: String((val as any).value) });
            }
        }
        this.onSelect({ localId, attributes });
    }

    private handleClick = async (event: MouseEvent) => {
        const { model, world } = this;
        if (!model || !world) return;

        this.mouse.x = event.clientX;
        this.mouse.y = event.clientY;

        const result = await model.raycast({
            camera: world.camera.three,
            mouse: this.mouse,
            dom: world.renderer.three.domElement,
        });

        await this.applySelection(result ? result.localId : null);
    };

    selectElement(localId: number) {
        this.applySelection(localId);
    }

    async loadModel(url: string) {
        const components = this.components;
        const container = this.container;

        const worlds = components.get(OBC.Worlds);
        this.world = worlds.create<OBC.SimpleScene, OBC.OrthoPerspectiveCamera, OBC.SimpleRenderer>();
        const world = this.world;

        world.scene = new OBC.SimpleScene(components);
        world.scene.setup();
        world.scene.three.background = null;

        world.renderer = new OBC.SimpleRenderer(components, container);
        world.camera = new OBC.OrthoPerspectiveCamera(components);

        components.init();
        world.camera.controls.setLookAt(10, 10, 10, 0, 0, 0);

        const ifcLoader = components.get(OBC.IfcLoader);
        await ifcLoader.setup({
            autoSetWasm: false,
            wasm: { path: WEB_IFC_CDN, absolute: true },
        });
        if (this.disposed) return;

        this.fragments = components.get(OBC.FragmentsManager);
        const fragments = this.fragments;
        fragments.init(FRAGMENTS_WORKER_PATH);

        world.camera.controls.addEventListener("update", () =>
            fragments.core.update()
        );

        // Clipping (section planes) needs a raycaster registered for this world.
        const casters = components.get(OBC.Raycasters);
        casters.get(world);
        this.clipper = components.get(OBC.Clipper);
        this.clipper.enabled = false;

        // Double-click drops a section plane on the face under the cursor.
        this.container.addEventListener("dblclick", this.handleDoubleClick);

        fragments.list.onItemSet.add(({ value: m }: any) => {
            this.model = m;
            m.useCamera(world.camera.three);
            world.scene.three.add(m.object);
            fragments.core.update(true);

            const box = new THREE.Box3().setFromObject(m.object);
            const c = box.getCenter(new THREE.Vector3());
            const s = box.getSize(new THREE.Vector3());
            const d = (Math.max(s.x, s.y, s.z) || 10) * 1.5;
            world.camera.controls.setLookAt(
                c.x + d, c.y + d, c.z + d, c.x, c.y, c.z, true
            );
        });

        const res = await fetch(url);
        if (this.disposed) return;
        const buffer = new Uint8Array(await res.arrayBuffer());
        if (this.disposed) return;
        await ifcLoader.load(buffer, false, this.modelId, {
            processData: {
                // progressCallback: (p: number) => console.log("converting", p),
            },
        });

        // The model is now fully converted and registered in the worker.
        if (this.disposed) return;
        this.onModelLoaded?.();
    }

    async getSpatialTree(): Promise<SpatialNode[]> {
        if (this.disposed || !this.model) return [];

        let root: any;
        try {
            root = await this.model.getSpatialStructure();
        } catch {
            return [];
        }
        if (this.disposed || !root) return [];

        const ids: number[] = [];
        const walk = (n: any) => {
            if (n.localId !== null && n.localId !== undefined) ids.push(n.localId);
            (n.children ?? []).forEach(walk);
        };
        walk(root);

        const nameById = new Map<number, string>();
        if (ids.length) {
            try {
                const dataArr = await this.model.getItemsData(ids, {
                    attributesDefault: true,
                });
                if (this.disposed) return [];
                for (const data of dataArr ?? []) {
                    const id = (data as any)?._localId?.value;
                    const nm = (data as any)?.Name?.value;
                    if (id != null && nm) nameById.set(Number(id), String(nm));
                }
            } catch {
                // Names are best-effort.
            }
        }

        const normalize = (n: any): SpatialNode => ({
            localId: n.localId ?? null,
            category: String(n.category ?? "Unknown"),
            name: n.localId != null ? nameById.get(n.localId) ?? null : null,
            children: (n.children ?? []).map(normalize),
        });

        return [normalize(root)];
    }

    private handleDoubleClick = () => {
        if (this.clipper?.enabled && this.world) {
            this.clipper.create(this.world);
        }
    };

    // Turn section-plane mode on/off. Returns the new state.
    setClippingEnabled(enabled: boolean): boolean {
        if (!this.clipper) return false;
        this.clipper.enabled = enabled;
        return enabled;
    }

    // Remove all section planes.
    clearClippingPlanes() {
        this.clipper?.deleteAll();
    }




    fitToModel() {
        if (!this.model || !this.world) return;
        const box = new THREE.Box3().setFromObject(this.model.object);
        const c = box.getCenter(new THREE.Vector3());
        const s = box.getSize(new THREE.Vector3());
        const d = (Math.max(s.x, s.y, s.z) || 10) * 1.5;
        this.world.camera.controls.setLookAt(
            c.x + d, c.y + d, c.z + d, c.x, c.y, c.z, true
        );
    }

    // Toggle the left mouse button between orbit (rotate) and pan (truck).
    // Returns the new mode so the UI can reflect it.
    setPanMode(pan: boolean): "pan" | "orbit" {
        if (!this.world) return pan ? "pan" : "orbit";
        const controls = this.world.camera.controls;
        const ACTION = (controls?.constructor as any)?.ACTION;
        if (!ACTION) return pan ? "pan" : "orbit";
        controls.mouseButtons.left = pan ? ACTION.TRUCK : ACTION.ROTATE;
        return pan ? "pan" : "orbit";
    }

    resetCamera() {
        if (!this.world) return;
        this.world.camera.controls.setLookAt(10, 10, 10, 0, 0, 0, true);
    }

    // Hide the currently selected element.
    async hideSelected() {
        if (!this.model || this.selectedLocalId === null || !this.fragments) return;
        await this.model.setVisible([this.selectedLocalId], false);
        await this.fragments.core.update(true);
    }

    // Show only the selected element; hide everything else.
    async isolateSelected() {
        if (!this.model || this.selectedLocalId === null || !this.fragments) return;

        // Collect every localId from the spatial structure.
        let root: any;
        try {
            root = await this.model.getSpatialStructure();
        } catch {
            return;
        }
        if (!root) return;

        const others: number[] = [];
        const walk = (n: any) => {
            if (
                n.localId !== null &&
                n.localId !== undefined &&
                n.localId !== this.selectedLocalId
            ) {
                others.push(n.localId);
            }
            (n.children ?? []).forEach(walk);
        };
        walk(root);

        await this.model.setVisible(others, false);
        await this.model.setVisible([this.selectedLocalId], true);
        await this.fragments.core.update(true);
    }

    // Restore visibility of all elements (force everything visible).
    async showAll() {
        if (!this.model || !this.fragments) return;

        let root: any;
        try {
            root = await this.model.getSpatialStructure();
        } catch {
            return;
        }
        if (!root) return;

        const all: number[] = [];
        const walk = (n: any) => {
            if (n.localId !== null && n.localId !== undefined) all.push(n.localId);
            (n.children ?? []).forEach(walk);
        };
        walk(root);

        await this.model.setVisible(all, true);
        await this.fragments.core.update(true);
    }

    // Resolve the durable IFC GUID for a localId (best-effort; null if unavailable).
    async getGuid(localId: number): Promise<string | null> {
        if (!this.model) return null;
        try {
            const guids = await this.model.getGuidsByLocalIds([localId]);
            const g = Array.isArray(guids) ? guids[0] : null;
            return g ?? null;
        } catch {
            return null;
        }
    }

    // Return all IfcSpace (room) nodes from the model, with names resolved.

    // Return all IfcSpace (room) entities, with names resolved.
    // Uses getItemsOfCategories (which yields real localIds), not the spatial
    // structure tree (where space nodes have null localId in some models).
    async getSpaces(): Promise<{ localId: number; name: string }[]> {
        if (this.disposed || !this.model) return [];

        let localIds: number[] = [];
        try {
            const items = await this.model.getItemsOfCategories([/^IFCSPACE$/]);
            localIds = Object.values(items ?? {}).flat() as number[];
        } catch {
            return [];
        }


        if (this.disposed || localIds.length === 0) return [];

        const nameById = new Map<number, string>();
        try {
            const dataArr = await this.model.getItemsData(localIds, {
                attributesDefault: true,
            });
            if (this.disposed) return [];
            for (const data of dataArr ?? []) {
                const id = (data as any)?._localId?.value;
                const nm = (data as any)?.Name?.value;
                if (id != null) nameById.set(Number(id), nm ? String(nm) : `Space ${id}`);
            }
        } catch {
            // Names best-effort.
        }

        return localIds.map((id) => ({
            localId: id,
            name: nameById.get(id) ?? `Space ${id}`,
        }));
    }

    // Highlight a set of elements (e.g. everything under a tree node).
    private highlightedMany: number[] = [];
    async highlightElements(localIds: number[]) {
        if (!this.model || !this.fragments) return;

        // Clear any previous multi-highlight and any single selection highlight.
        if (this.highlightedMany.length) {
            await this.model.resetHighlight(this.highlightedMany);
        }
        if (this.selectedLocalId !== null) {
            await this.model.resetHighlight([this.selectedLocalId]);
            this.selectedLocalId = null;
        }

        this.highlightedMany = localIds;
        if (localIds.length) {
            await this.model.highlight(localIds, this.highlightMaterial);
        }
        await this.fragments.core.update(true);
        // Clear any group highlight from the tree before single selection.
        if (this.highlightedMany.length) {
            await this.model.resetHighlight(this.highlightedMany);
            this.highlightedMany = [];
        }
    }


    dispose() {
        this.disposed = true;
        this.container.removeEventListener("click", this.handleClick);
        this.container.removeEventListener("dblclick", this.handleDoubleClick);
        this.components.dispose();
    }
}