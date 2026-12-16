"use client";

import { Plus, X } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import InfinitePosts from "~/components/InfinitePosts.client";
import { IconButton } from "~/components/ui/icon-button";

type Collection = {
  id: string;
  name: string;
  itemCount: number;
};

export function SavedClient() {
  const [collections, setCollections] = useState<Collection[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [newName, setNewName] = useState("");
  const [error, setError] = useState<string | null>(null);

  const loadCollections = useCallback(async () => {
    const res = await fetch("/api/collections");
    if (!res.ok) return;
    const data = (await res.json()) as { collections: Collection[] };
    setCollections(data.collections);
  }, []);

  useEffect(() => {
    void loadCollections();
  }, [loadCollections]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    setError(null);
    const res = await fetch("/api/collections", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: newName }),
    });
    if (!res.ok) {
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      setError(data.error ?? "Nu s-a putut crea colecția.");
      return;
    }
    setNewName("");
    await loadCollections();
  };

  const handleDelete = async (collectionId: string) => {
    if (!window.confirm("Ștergi această colecție?")) return;
    const res = await fetch("/api/collections/delete", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ collectionId }),
    });
    if (res.ok) {
      if (selectedId === collectionId) setSelectedId(null);
      await loadCollections();
    }
  };

  return (
    <div className="flex w-full max-w-[650px] flex-col items-center gap-4">
      <div className="flex w-full flex-col gap-3 rounded-lg border border-primary/30 p-4">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setSelectedId(null)}
            className={`rounded-md px-3 py-1.5 text-sm font-semibold ${
              selectedId === null
                ? "bg-primary text-background"
                : "border border-primary/40"
            }`}
          >
            Toate salvate
          </button>
          {collections.map((collection) => (
            <div key={collection.id} className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => setSelectedId(collection.id)}
                className={`rounded-md px-3 py-1.5 text-sm font-semibold ${
                  selectedId === collection.id
                    ? "bg-primary text-background"
                    : "border border-primary/40"
                }`}
              >
                {collection.name} ({collection.itemCount})
              </button>
              <IconButton
                label={`Șterge colecția ${collection.name}`}
                variant="ghost"
                size="sm"
                className="h-6 w-6 text-red-400 hover:bg-red-500/10"
                onClick={() => void handleDelete(collection.id)}
              >
                <X />
              </IconButton>
            </div>
          ))}
        </div>
        <form onSubmit={(e) => void handleCreate(e)} className="flex gap-2">
          <input
            placeholder="Nume colecție nouă"
            value={newName}
            maxLength={50}
            onChange={(e) => setNewName(e.target.value)}
            className="flex-1 rounded-md border border-primary/40 bg-background px-3 py-1.5 text-sm outline-none"
          />
          <IconButton
            type="submit"
            label="Creează"
            variant="primary"
            size="md"
          >
            <Plus />
          </IconButton>
        </form>
        {error && <p className="text-sm text-error">{error}</p>}
      </div>
      <InfinitePosts
        key={selectedId ?? "all"}
        saved={!selectedId}
        collectionId={selectedId ?? undefined}
      />
    </div>
  );
}
