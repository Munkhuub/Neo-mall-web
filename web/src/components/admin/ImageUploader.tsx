"use client";

import Image from "next/image";
import axios from "axios";
import { useRef, useState } from "react";
import { ChevronLeft, Loader2, Trash2, Upload } from "lucide-react";
import { toast } from "sonner";
import { api, errorMessage } from "@/lib/api";

const isImageLink = (s: string) => {
  if (/^\/(?!\/)\S*$/.test(s)) return true;
  try {
    return ["http:", "https:"].includes(new URL(s).protocol);
  } catch {
    return false;
  }
};

type Signature = { cloudName: string; apiKey: string; timestamp: number; folder: string; signature: string };

/** Signed upload: the API signs, the browser uploads straight to Cloudinary. */
async function uploadToCloudinary(file: File) {
  const { data: sig } = await api.post<Signature>("/upload/signature");
  const form = new FormData();
  form.append("file", file);
  form.append("api_key", sig.apiKey);
  form.append("timestamp", String(sig.timestamp));
  form.append("folder", sig.folder);
  form.append("signature", sig.signature);
  const { data } = await axios.post(`https://api.cloudinary.com/v1_1/${sig.cloudName}/image/upload`, form);
  return data.secure_url as string;
}

export function ImageUploader({ value, onChange, multiple = true }: { value: string[]; onChange: (urls: string[]) => void; multiple?: boolean }) {
  const [uploading, setUploading] = useState(false);
  const [url, setUrl] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);

  const onFiles = async (files: FileList | null) => {
    if (!files?.length) return;
    setUploading(true);
    try {
      const urls: string[] = [];
      for (const file of Array.from(files)) urls.push(await uploadToCloudinary(file));
      onChange(multiple ? [...value, ...urls] : urls.slice(0, 1));
    } catch (e) {
      toast.error(errorMessage(e, "Зураг хуулж чадсангүй"));
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  };

  const addUrl = () => {
    const link = url.trim();
    // Same rule as the API's `linkOrUrl`: http(s) URLs or site paths. `new URL()` alone
    // let `javascript:` through and refused `/placeholder?…` paths the API accepts.
    if (!isImageLink(link)) {
      toast.error("Хаяг буруу байна (https://… эсвэл /…)");
      return;
    }
    onChange(multiple ? [...value, link] : [link]);
    setUrl("");
  };

  const move = (i: number) => {
    const next = [...value];
    [next[i - 1], next[i]] = [next[i], next[i - 1]];
    onChange(next);
  };

  return (
    <div className="space-y-3">
      {value.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {value.map((src, i) => (
            <div key={src + i} className="group relative size-24 overflow-hidden rounded-lg border bg-gray-50">
              <Image src={src} alt="" fill sizes="96px" className="object-contain p-1" />
              {i === 0 && multiple && <span className="absolute left-1 top-1 rounded bg-primary px-1 text-[10px] text-primary-foreground">Үндсэн</span>}
              <div className="absolute inset-x-0 bottom-0 flex justify-between bg-black/50 p-1 opacity-0 transition group-hover:opacity-100 group-focus-within:opacity-100">
                {i > 0 ? (
                  <button type="button" onClick={() => move(i)} aria-label="Урагш" className="text-white"><ChevronLeft className="size-4" /></button>
                ) : <span />}
                <button type="button" onClick={() => onChange(value.filter((_, j) => j !== i))} aria-label="Устгах" className="text-white"><Trash2 className="size-4" /></button>
              </div>
            </div>
          ))}
        </div>
      )}
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" onClick={() => fileRef.current?.click()} disabled={uploading} className="inline-flex items-center gap-2 rounded-md border bg-white px-3 py-2 text-sm">
          {uploading ? <Loader2 className="size-4 animate-spin" /> : <Upload className="size-4" />} Зураг хуулах
        </button>
        <input ref={fileRef} type="file" accept="image/*" multiple={multiple} hidden onChange={(e) => onFiles(e.target.files)} />
        <span className="text-xs text-gray-400">эсвэл</span>
        <input value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://… зургийн URL" className="h-9 min-w-48 flex-1 rounded-md border px-3 text-sm" />
        <button type="button" onClick={addUrl} disabled={!url} className="rounded-md border bg-white px-3 py-2 text-sm disabled:opacity-50">Нэмэх</button>
      </div>
    </div>
  );
}
