"use client";

import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import * as OBC from "@thatopen/components";
import * as FRAGS from "@thatopen/fragments";
import { WEB_IFC_CDN, FRAGMENTS_WORKER_PATH } from "@/lib/config";

type SelectedInfo = {
    localId: number;
    attributes: { key: string; value: string }[];
};

export function IfcViewer({ url }: { url: string | null }) {
    const containerRef = useRef<HTMLDivElement>(null);
    const [selected, setSelected] = useState<SelectedInfo | null>(null);

    useEffect(() => {
        const container = containerRef.current;
        if (!container || !url) return;

        const components = new OBC.Components();
        let disposed = false;

        // shared refs used by the click handler
        let world: any = null;
        let fragments: any = null;
        let model: any = null;
        let selectedLocalId: number | null = null;

        const highlightMaterial: FRAGS.MaterialDefinition = {
            color: new THREE.Color("gold"),
            renderedFaces: FRAGS.RenderedFaces.TWO,
            opacity: 1,
            transparent: false,
        };

        const mouse = new THREE.Vector2();

        const onClick = async (event: MouseEvent) => {
            if (!model || !world || !fragments) return;
            mouse.x = event.clientX;
            mouse.y = event.clientY;

            const result = await model.raycast({
                camera: world.camera.three,
                mouse,
                dom: world.renderer.three.domElement,
            });

            // clear the previous highlight
            if (selectedLocalId !== null) {
                await model.resetHighlight([selectedLocalId]);
            }

            if (!result) {
                selectedLocalId = null;
                setSelected(null);
                await fragments.core.update(true);
                return;
            }

            selectedLocalId = result.localId;
            await model.highlight([result.localId], highlightMaterial);
            await fragments.core.update(true);

            const [data] = await model.getItemsData([result.localId], {
                attributesDefault: true,
            });
            const attributes: { key: string; value: string }[] = [];
            for (const [key, val] of Object.entries(data ?? {})) {
                if (val && typeof val === "object" && "value" in (val as any) && !Array.isArray(val)) {
                    attributes.push({ key, value: String((val as any).value) });
                }
            }
            setSelected({ localId: result.localId, attributes });
        };

        container.addEventListener("click", onClick);

        async function start() {
            const worlds = components.get(OBC.Worlds);
            world = worlds.create<OBC.SimpleScene, OBC.OrthoPerspectiveCamera, OBC.SimpleRenderer>();

            world.scene = new OBC.SimpleScene(components);
            world.scene.setup();
            world.scene.three.background = null;

            world.renderer = new OBC.SimpleRenderer(components, container!);
            world.camera = new OBC.OrthoPerspectiveCamera(components);

            components.init();
            world.camera.controls.setLookAt(10, 10, 10, 0, 0, 0);

            const ifcLoader = components.get(OBC.IfcLoader);
            await ifcLoader.setup({
                autoSetWasm: false,
                wasm: { path: WEB_IFC_CDN, absolute: true },
            });
            if (disposed) return;

            fragments = components.get(OBC.FragmentsManager);
            fragments.init(FRAGMENTS_WORKER_PATH);

            world.camera.controls.addEventListener("update", () => fragments.core.update());

            fragments.list.onItemSet.add(({ value: m }: any) => {
                model = m;
                m.useCamera(world.camera.three);
                world.scene.three.add(m.object);
                fragments.core.update(true);

                const box = new THREE.Box3().setFromObject(m.object);
                const c = box.getCenter(new THREE.Vector3());
                const s = box.getSize(new THREE.Vector3());
                const d = (Math.max(s.x, s.y, s.z) || 10) * 1.5;
                world.camera.controls.setLookAt(c.x + d, c.y + d, c.z + d, c.x, c.y, c.z, true);
            });

            const res = await fetch(url!);
            if (disposed) return;
            const buffer = new Uint8Array(await res.arrayBuffer());
            if (disposed) return;
            await ifcLoader.load(buffer, false, "model", {
                processData: {
                    progressCallback: (p: number) => console.log("converting", p),
                },
            });
        }

        start();

        return () => {
            disposed = true;
            container.removeEventListener("click", onClick);
            components.dispose();
        };
    }, [url]);

    return (
        <div className="relative h-full w-full">
            <div ref={containerRef} className="h-full w-full" />
            {selected && (
                <div className="absolute right-3 top-3 max-h-[90%] w-72 overflow-auto rounded-md border bg-background/95 p-3 shadow-sm backdrop-blur">
                    <div className="mb-2 flex items-center justify-between">
                        <span className="text-sm font-semibold">Element</span>
                        <button
                            onClick={() => setSelected(null)}
                            className="text-xs text-muted-foreground hover:text-foreground"
                        >
                            Close
                        </button>
                    </div>
                    <div className="mb-2 text-xs text-muted-foreground">
                        ID: <span className="font-mono">{selected.localId}</span>
                    </div>
                    {selected.attributes.length === 0 ? (
                        <p className="text-xs text-muted-foreground">No attributes found.</p>
                    ) : (
                        <dl className="space-y-1">
                            {selected.attributes.map((a) => (
                                <div key={a.key} className="grid grid-cols-3 gap-2 text-xs">
                                    <dt className="col-span-1 truncate text-muted-foreground">{a.key}</dt>
                                    <dd className="col-span-2 break-words font-medium">{a.value}</dd>
                                </div>
                            ))}
                        </dl>
                    )}
                </div>
            )}
        </div>
    );
}