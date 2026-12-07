// next/image loader: lets Cloudinary pick format/quality and resize to the requested width.
export default function cloudinaryLoader({ src, width, quality }: { src: string; width: number; quality?: number }) {
  const marker = "/image/upload/";
  if (src.includes("res.cloudinary.com") && src.includes(marker)) {
    const [head, tail] = src.split(marker);
    const params = ["f_auto", `q_${quality ?? "auto"}`, `w_${width}`, "c_limit"].join(",");
    return `${head}${marker}${params}/${tail}`;
  }
  // Other hosts (e.g. seed placeholders) are served as-is.
  return `${src}${src.includes("?") ? "&" : "?"}w=${width}`;
}
