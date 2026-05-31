
"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Building2, ScrollText, Activity } from "lucide-react";
import { cn } from "@/lib/utils";

const nav = [
    { href: "/buildings", label: "Buildings", icon: Building2 },
    { href: "/rules", label: "Rules", icon: ScrollText },
    { href: "/events", label: "Live Events", icon: Activity },
];

export function AppSidebar() {
    const pathname = usePathname();
    return (
        <aside className="flex h-screen w-60 flex-col border-r bg-background">
            <div className="flex h-14 items-center border-b px-4">
                <span className="text-sm font-semibold tracking-tight">Context-RDL</span>
            </div>
            <nav className="flex flex-1 flex-col gap-1 p-2">
                {nav.map(({ href, label, icon: Icon }) => {
                    const active = pathname.startsWith(href);
                    return (
                        <Link
                            key={href}
                            href={href}
                            className={cn(
                                "flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium transition-colors",
                                active
                                    ? "bg-accent text-accent-foreground"
                                    : "text-muted-foreground hover:bg-accent/50 hover:text-foreground"
                            )}
                        >
                            <Icon className="h-4 w-4" />
                            {label}
                        </Link>
                    );
                })}
            </nav>
        </aside>
    );
}