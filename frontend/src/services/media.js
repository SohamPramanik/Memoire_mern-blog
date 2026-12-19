import { useState, useEffect } from "react";
import API, { mediaUrl } from "./api";

export const formats = [
  "image/jpeg",
  "image/jpg",
  "image/webp",
  "image/png",
  "image/gif",
  "video/mp4",
  "video/webm",
  "video/quicktime",
];
export const isVideo = (item) =>
  item?.type === "video" ||
  item?.type?.startsWith("video/") ||
  /\.(mp4|mov|webm|ogg)(\?|$)/i.test(mediaUrl(item));
export function attachments(post) {
  if (post?.attachments?.length) return post.attachments;
  return mediaUrl(post?.media)
    ? [
        {
          ...(typeof post.media === "string"
            ? { url: post.media }
            : post.media),
          _id: post._id,
        },
      ]
    : [];
}
let pending;
export function useLimits() {
  const [limits, set] = useState({ files: 5, fileMB: 20, avatarMB: 5 });
  useEffect(() => {
    pending ??= API.get("/media-limits").then((r) => r.data);
    pending.then(set).catch(() => {
      pending = null;
    });
  }, []);
  return limits;
}

export function validateFile(file, mb, imageOnly = false) {
  if (
    !formats.includes(file.type) ||
    (imageOnly && !file.type.startsWith("image/"))
  )
    return imageOnly
      ? "Choose a JPG, PNG, GIF or WebP photo."
      : "Choose JPG, PNG, WebP, GIF, MP4, WebM or MOV.";
  if (!file.size || file.size > mb * 1024 * 1024)
    return "Each file must be non-empty and at most " + mb + " MB.";
}
export function appendGallery(form, items, version) {
  let index = 0;
  const order = items.map((item) => {
    if (!item.file) return item._id;
    form.append("media", item.file);
    return "new:" + index++;
  });
  form.append("mediaOrder", JSON.stringify(order));
  form.append("mediaVersion", String(version ?? 0));
}
