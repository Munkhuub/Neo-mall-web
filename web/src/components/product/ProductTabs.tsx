"use client";

import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

export type ProductTab = { id: string; label: string; content: React.ReactNode };

/** Underlined tab strip for the product page; content is rendered on the server. */
export function ProductTabs({ tabs }: { tabs: ProductTab[] }) {
  if (!tabs.length) return null;
  return (
    <Tabs defaultValue={tabs[0].id} className="gap-0">
      <TabsList className="h-auto w-full justify-start gap-1 overflow-x-auto rounded-none border-b bg-transparent p-0">
        {tabs.map((t) => (
          <TabsTrigger
            key={t.id}
            value={t.id}
            className="h-11 flex-none rounded-none border-0 border-b-2 border-transparent px-4 text-sm text-gray-600 data-[state=active]:border-primary data-[state=active]:bg-transparent data-[state=active]:text-primary-ink data-[state=active]:shadow-none"
          >
            {t.label}
          </TabsTrigger>
        ))}
      </TabsList>
      {tabs.map((t) => (
        <TabsContent key={t.id} value={t.id} className="pt-5">
          {t.content}
        </TabsContent>
      ))}
    </Tabs>
  );
}
