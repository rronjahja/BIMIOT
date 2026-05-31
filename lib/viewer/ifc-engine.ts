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

type Callbacks = {
    onSelect: (info: SelectedInfo | null) => void;
    onModelLoaded: () => void;
};

const noop = () => { };

// Singleton engine: Components + FragmentsManager worker are created and
// initialized ONCE (per That Open's "init once per app" guidance) and reused
// across navigations. The component attaches/detaches; models are swapped.
export class IfcEngine {
    private components: OBC.Components | null = null;
    private world: any = null;
    private fragments: any = null;
    private ifcLoader: any = null;
    private clipper: any = null;
    private model: any = null;

    // Persistent host element the renderer lives in; moved between containers.
    private hostEl: HTMLElement;

    private initPromise: Promise<void> | null = null;
    private currentModelId: string | null = null;
    private attachToken = 0;

    private selectedLocalId: number | null = null;
    private highlightedMany: number[] = [];

    private onSelect: (info: SelectedInfo | null) => void = noop;
    private onModelLoaded: () => void = noop;

    private readonly mouse = new THREE.Vector2();
    private readonly highlightMaterial: FRAGS.MaterialDefinition = {
        color: new THREE.Color("gold"),
        renderedFaces: FRAGS.RenderedFaces.TWO,
        opacity: 1,
        transparent: false,
    };
    // Elements currently tinted by the coloring layer (separate from selection).
    private coloredIds: number[] = [];

    constructor() {
        this.hostEl = document.createElement("div");
        this.hostEl.style.width = "100%";
        this.hostEl.style.height = "100%";
        this.hostEl.addEventListener("click", this.handleClick);
        this.hostEl.addEventListener("dblclick", this.handleDoubleClick);
    }

    // One-time heavy setup. Safe to call repeatedly; only runs once.
    private ensureInit(): Promise<void> {
        if (this.initPromise) return this.initPromise;
        this.initPromise = (async () => {
            const components = new OBC.Components();
            this.components = components;

            const worlds = components.get(OBC.Worlds);
            const world = worlds.create<OBC.SimpleScene, OBC.OrthoPerspectiveCamera, OBC.SimpleRenderer>();
            this.world = world;

            world.scene = new OBC.SimpleScene(components);
            world.scene.setup();
            world.scene.three.background = null;

            world.renderer = new OBC.SimpleRenderer(components, this.hostEl);
            world.camera = new OBC.OrthoPerspectiveCamera(components);

            components.init();
            world.camera.controls.setLookAt(10, 10, 10, 0, 0, 0);

            this.ifcLoader = components.get(OBC.IfcLoader);
            await this.ifcLoader.setup({
                autoSetWasm: false,
                wasm: { path: WEB_IFC_CDN, absolute: true },
            });

            this.fragments = components.get(OBC.FragmentsManager);
            await this.fragments.init(FRAGMENTS_WORKER_PATH);
            const fragments = this.fragments;

            world.camera.controls.addEventListener("update", () =>
                fragments.core.update()
            );

            const casters = components.get(OBC.Raycasters);
            casters.get(world);
            this.clipper = components.get(OBC.Clipper);
            this.clipper.enabled = false;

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
        })();
        return this.initPromise;
    }

    // Point the engine at a React container and load a model into it.
    async attachAndLoad(
        container: HTMLElement,
        url: string,
        callbacks: Callbacks
    ) {
        const token = ++this.attachToken;
        this.onSelect = callbacks.onSelect;
        this.onModelLoaded = callbacks.onModelLoaded;

        container.appendChild(this.hostEl);
        await this.ensureInit();
        if (token !== this.attachToken) return; // detached/re-attached meanwhile

        // Nudge the renderer to size to the (now visible) container.
        window.dispatchEvent(new Event("resize"));

        await this.loadModel(url, token);
    }

    // Stop using the current container; keep the engine alive.
    detach() {
        this.attachToken++;
        this.onSelect = noop;
        this.onModelLoaded = noop;
        if (this.hostEl.parentElement) {
            this.hostEl.parentElement.removeChild(this.hostEl);
        }
    }

    private async loadModel(url: string, token: number) {
        if (!this.ifcLoader || !this.fragments) return;

        // Clear any previously loaded building.
        if (this.currentModelId) {
            const old = this.model;
            if (old?.object && this.world) {
                this.world.scene.three.remove(old.object);
            }
            try {
                if (this.fragments.core?.disposeModel) {
                    await this.fragments.core.disposeModel(this.currentModelId);
                } else if (this.fragments.disposeModel) {
                    await this.fragments.disposeModel(this.currentModelId);
                }
            } catch {
                // Best-effort cleanup; ignore.
            }
            this.model = null;
            this.currentModelId = null;
            this.selectedLocalId = null;
            this.highlightedMany = [];
        }

        const modelId = "model-" + Math.random().toString(36).slice(2);
        this.currentModelId = modelId;

        const res = await fetch(url);
        if (token !== this.attachToken) return;
        const buffer = new Uint8Array(await res.arrayBuffer());
        if (token !== this.attachToken) return;

        try {
            await this.ifcLoader.load(buffer, false, modelId, {
                processData: {},
            });
        } catch (err) {
            if (token === this.attachToken) console.error("IFC load failed:", err);
            return;
        }

        if (token !== this.attachToken) return;
        this.onModelLoaded();
    }

    private async applySelection(localId: number | null) {
        const { model, fragments } = this;
        if (!model || !fragments) return;

        if (this.highlightedMany.length) {
            await model.resetHighlight(this.highlightedMany);
            this.highlightedMany = [];
        }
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

    async highlightElements(localIds: number[]) {
        if (!this.model || !this.fragments) return;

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
    }

// Apply a persistent color to a set of elements. Uses a distinct customId
    // per color so this coexists with selection highlighting without collision.
    async colorElements(localIds: number[], color: THREE.Color) {
        if (!this.model || !this.fragments || localIds.length === 0) return;

        const material: FRAGS.MaterialDefinition = {
            customId: "temp-" + color.getHexString(),
            color,
            renderedFaces: FRAGS.RenderedFaces.TWO,
            opacity: 1,
            transparent: false,
        };

        await this.model.highlight(localIds, material);
        // Track them so clearColoring can reset exactly these.
        for (const id of localIds) {
            if (!this.coloredIds.includes(id)) this.coloredIds.push(id);
        }
        await this.fragments.core.update(true);
    }

    // Remove all coloring-layer tints, restoring normal appearance.
    // Does not disturb the current click-selection.
    async clearColoring() {
        if (!this.model || !this.fragments || this.coloredIds.length === 0) {
            this.coloredIds = [];
            return;
        }
        const toReset = this.coloredIds.filter(
            (id) => id !== this.selectedLocalId
        );
        if (toReset.length) {
            await this.model.resetHighlight(toReset);
        }
        this.coloredIds = [];
        await this.fragments.core.update(true);
    }

    async getSpatialTree(): Promise<SpatialNode[]> {
        if (!this.model) return [];

        let root: any;
        try {
            root = await this.model.getSpatialStructure();
        } catch {
            return [];
        }
        if (!root) return [];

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
                for (const data of dataArr ?? []) {
                    const id = (data as any)?._localId?.value;
                    const nm = (data as any)?.Name?.value;
                    if (id != null && nm) nameById.set(Number(id), String(nm));
                }
            } catch {
                // Names best-effort.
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

    setClippingEnabled(enabled: boolean): boolean {
        if (!this.clipper) return false;
        this.clipper.enabled = enabled;
        return enabled;
    }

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

    async hideSelected() {
        if (!this.model || this.selectedLocalId === null || !this.fragments) return;
        await this.model.setVisible([this.selectedLocalId], false);
        await this.fragments.core.update(true);
    }

    async isolateSelected() {
        if (!this.model || this.selectedLocalId === null || !this.fragments) return;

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

    async getSpaces(): Promise<{ localId: number; name: string }[]> {
        if (!this.model) return [];

        let localIds: number[] = [];
        try {
            const items = await this.model.getItemsOfCategories([/^IFCSPACE$/]);
            localIds = Object.values(items ?? {}).flat() as number[];
        } catch {
            return [];
        }

        if (localIds.length === 0) return [];

        const nameById = new Map<number, string>();
        try {
            const dataArr = await this.model.getItemsData(localIds, {
                attributesDefault: true,
            });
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
}

// Module-level singleton — created once for the whole app.
let engineInstance: IfcEngine | null = null;
export function getIfcEngine(): IfcEngine {
    if (!engineInstance) engineInstance = new IfcEngine();
    return engineInstance;
}