"use client";

import React, { useState, useRef } from "react";
import Image from "next/image";
import {
  Plus,
  Trash2,
  UploadCloud,
  Check,
  X,
  ArrowLeft,
  ArrowRight,
  Eye,
  EyeOff,
  Images,
  Link2,
  CheckSquare,
  Square,
  Loader2,
} from "lucide-react";
import { GALLERY_CATEGORIES, type GalleryPhotoData } from "@/types/gallery";

interface AdminGalleryManagementClientProps {
  initialPhotos: GalleryPhotoData[];
}

export function AdminGalleryManagementClient({
  initialPhotos,
}: AdminGalleryManagementClientProps) {
  const [photos, setPhotos] = useState<GalleryPhotoData[]>(initialPhotos);
  const [filterCategory, setFilterCategory] = useState<string>("All");
  const [uploadCategory, setUploadCategory] = useState<string>("Exteriors");
  const [uploadingCount, setUploadingCount] = useState(0);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [deletingIds, setDeletingIds] = useState<string[]>([]);
  const [savingOrder, setSavingOrder] = useState(false);

  const [isUrlModalOpen, setIsUrlModalOpen] = useState(false);
  const [urlForm, setUrlForm] = useState({
    url: "",
    title: "",
    category: "Exteriors",
  });
  const [submittingUrl, setSubmittingUrl] = useState(false);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState("");
  const [editCategory, setEditCategory] = useState("Exteriors");

  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);

  const showFeedback = (type: "success" | "error", text: string) => {
    setFeedback({ type, text });
    setTimeout(() => setFeedback(null), 4000);
  };

  // Multi-file upload directly to Cloudinary -> save to MongoDB
  const handleMultiFileUpload = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;

    const validFiles = files.filter((f) => {
      if (f.size > 10 * 1024 * 1024) {
        showFeedback("error", `${f.name} exceeds the 10MB size limit.`);
        return false;
      }
      return true;
    });

    if (validFiles.length === 0) {
      if (fileInputRef.current) fileInputRef.current.value = "";
      return;
    }

    setUploadingCount(validFiles.length);
    const uploadedPayloads: Array<{
      url: string;
      publicId: string;
      title: string;
      category: string;
    }> = [];

    try {
      for (const file of validFiles) {
        const fd = new FormData();
        fd.append("file", file);
        fd.append("category", "gallery");

        const res = await fetch("/api/admin/cloudinary/upload", {
          method: "POST",
          body: fd,
        });
        const data = await res.json();
        if (!res.ok || !data.success) {
          throw new Error(data.error || `Failed uploading ${file.name}`);
        }

        const uploadedUrl = data.url || data.image?.url;
        const uploadedPublicId = data.publicId || data.image?.publicId || "";
        if (uploadedUrl) {
          uploadedPayloads.push({
            url: uploadedUrl,
            publicId: uploadedPublicId,
            title: file.name.replace(/\.[^/.]+$/, "").replace(/[-_]+/g, " "),
            category: uploadCategory,
          });
        }
      }

      if (uploadedPayloads.length > 0) {
        const saveRes = await fetch("/api/admin/gallery", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ photos: uploadedPayloads }),
        });
        const saveData = await saveRes.json();
        if (!saveRes.ok) {
          throw new Error(saveData.error || "Failed to save gallery photos");
        }
        setPhotos((prev) => [...prev, ...(saveData.photos || [])]);
        showFeedback(
          "success",
          `${uploadedPayloads.length} photo${uploadedPayloads.length > 1 ? "s" : ""} added to Daranga Gallery.`
        );
      }
    } catch (err) {
      showFeedback(
        "error",
        err instanceof Error ? err.message : "Upload failed"
      );
    } finally {
      setUploadingCount(0);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  // Add single photo by external/local URL
  const handleAddByUrl = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!urlForm.url.trim()) {
      showFeedback("error", "Please enter an image URL.");
      return;
    }

    setSubmittingUrl(true);
    try {
      const res = await fetch("/api/admin/gallery", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          url: urlForm.url.trim(),
          title: urlForm.title.trim(),
          category: urlForm.category,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to add photo");

      setPhotos((prev) => [...prev, ...(data.photos || [])]);
      setUrlForm({ url: "", title: "", category: uploadCategory });
      setIsUrlModalOpen(false);
      showFeedback("success", "Gallery photo added.");
    } catch (err) {
      showFeedback(
        "error",
        err instanceof Error ? err.message : "Failed to add photo"
      );
    } finally {
      setSubmittingUrl(false);
    }
  };

  // Toggle active/hidden status
  const handleToggleActive = async (photo: GalleryPhotoData) => {
    const nextActive = !photo.isActive;
    setPhotos((prev) =>
      prev.map((p) => (p.id === photo.id ? { ...p, isActive: nextActive } : p))
    );

    try {
      const res = await fetch(`/api/admin/gallery/${photo.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isActive: nextActive }),
      });
      if (!res.ok) throw new Error("Update failed");
    } catch {
      setPhotos((prev) =>
        prev.map((p) =>
          p.id === photo.id ? { ...p, isActive: photo.isActive } : p
        )
      );
      showFeedback("error", "Failed to update visibility.");
    }
  };

  // Save inline edit (title + category)
  const handleSaveEdit = async (id: string) => {
    try {
      const res = await fetch(`/api/admin/gallery/${id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: editTitle.trim(),
          category: editCategory,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Update failed");

      setPhotos((prev) => prev.map((p) => (p.id === id ? data.photo : p)));
      setEditingId(null);
      showFeedback("success", "Photo details updated.");
    } catch (err) {
      showFeedback(
        "error",
        err instanceof Error ? err.message : "Failed to update photo"
      );
    }
  };

  // Move photo earlier/later in display order
  const handleMove = async (index: number, direction: -1 | 1) => {
    const targetIdx = index + direction;
    if (targetIdx < 0 || targetIdx >= photos.length) return;

    const reordered = [...photos];
    const [moved] = reordered.splice(index, 1);
    reordered.splice(targetIdx, 0, moved);
    const updated = reordered.map((p, idx) => ({ ...p, order: idx }));

    setPhotos(updated);
    setSavingOrder(true);
    try {
      const res = await fetch("/api/admin/gallery", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ photos: updated }),
      });
      if (!res.ok) throw new Error("Failed to save order");
    } catch {
      showFeedback("error", "Could not save new display order.");
    } finally {
      setSavingOrder(false);
    }
  };

  // Single photo delete
  const handleDeleteSingle = async (id: string) => {
    setDeletingIds((prev) => [...prev, id]);
    try {
      const res = await fetch(`/api/admin/gallery/${id}`, {
        method: "DELETE",
      });
      if (!res.ok) throw new Error("Delete failed");

      setPhotos((prev) => prev.filter((p) => p.id !== id));
      setSelectedIds((prev) => prev.filter((sid) => sid !== id));
      showFeedback("success", "Photo removed from gallery.");
    } catch (err) {
      showFeedback(
        "error",
        err instanceof Error ? err.message : "Failed to delete photo"
      );
    } finally {
      setDeletingIds((prev) => prev.filter((did) => did !== id));
    }
  };

  // Multi-select bulk delete
  const handleBulkDelete = async () => {
    if (selectedIds.length === 0) return;
    setDeletingIds(selectedIds);
    try {
      const res = await fetch("/api/admin/gallery", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ids: selectedIds }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Bulk delete failed");

      setPhotos((prev) => prev.filter((p) => !selectedIds.includes(p.id)));
      setSelectedIds([]);
      showFeedback("success", data.message || "Selected photos deleted.");
    } catch (err) {
      showFeedback(
        "error",
        err instanceof Error ? err.message : "Bulk delete failed"
      );
    } finally {
      setDeletingIds([]);
    }
  };

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const displayedPhotos =
    filterCategory === "All"
      ? photos
      : photos.filter((p) => p.category === filterCategory);

  return (
    <div className="space-y-5">
      {/* Feedback Toast */}
      {feedback && (
        <div
          className={`px-4 py-3 rounded-xl border text-xs sm:text-sm font-medium flex items-center justify-between gap-3 ${
            feedback.type === "success"
              ? "bg-[#3F7658]/10 border-[#3F7658]/30 text-[#3F7658]"
              : "bg-[#C94A4A]/10 border-[#C94A4A]/30 text-[#C94A4A]"
          }`}
        >
          <span>{feedback.text}</span>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            className="p-1 opacity-70 hover:opacity-100"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Action Toolbar */}
      <div className="p-4 sm:p-5 rounded-2xl bg-white dark:bg-[#202020] border border-[#E8E6E2] dark:border-[#383633] shadow-xs space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <Images className="w-4 h-4 text-[#EFA1AA]" />
              <h2 className="font-serif text-xl sm:text-2xl text-[#202020] dark:text-[#FCFBF8]">
                Daranga Gallery Photos
              </h2>
              <span className="px-2 py-0.5 rounded-full bg-[#F7F6F3] dark:bg-[#171717] text-[11px] font-medium text-[#66635F] dark:text-[#BDB8B0] tabular-nums">
                {photos.length}
              </span>
            </div>
            <p className="text-xs text-[#66635F] dark:text-[#BDB8B0]">
              Upload single or multiple photos to display on the homepage gallery.
            </p>
          </div>

          {/* Upload & URL Controls */}
          <div className="flex flex-wrap items-center gap-2.5">
            <select
              value={uploadCategory}
              onChange={(e) => setUploadCategory(e.target.value)}
              aria-label="Default category for uploads"
              className="px-3 py-2 rounded-xl border border-[#DCDCDC] dark:border-[#383633] bg-[#FCFBF9] dark:bg-[#171717] text-xs font-medium text-[#202020] dark:text-white"
            >
              {GALLERY_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>

            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              multiple
              onChange={handleMultiFileUpload}
              className="hidden"
            />

            <button
              type="button"
              disabled={uploadingCount > 0}
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#202020] dark:bg-white text-white dark:text-[#202020] text-xs font-semibold hover:opacity-90 disabled:opacity-50 transition-all cursor-pointer"
            >
              {uploadingCount > 0 ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Uploading ({uploadingCount})...</span>
                </>
              ) : (
                <>
                  <UploadCloud className="w-4 h-4 text-[#EFA1AA]" />
                  <span>Upload Photos</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => {
                setUrlForm({ url: "", title: "", category: uploadCategory });
                setIsUrlModalOpen(true);
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[#DCDCDC] dark:border-[#383633] bg-[#FCFBF9] dark:bg-[#171717] text-xs font-semibold text-[#202020] dark:text-white hover:border-[#202020] transition-all cursor-pointer"
            >
              <Link2 className="w-3.5 h-3.5" />
              <span>Add URL</span>
            </button>
          </div>
        </div>

        {/* Category Filter Tabs + Multi-Select Bulk Actions */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-3 border-t border-[#E8E6E2] dark:border-[#383633]">
          <div className="flex flex-wrap items-center gap-1.5">
            {["All", ...GALLERY_CATEGORIES].map((cat) => {
              const active = filterCategory === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setFilterCategory(cat)}
                  className={`px-3 py-1.5 rounded-full text-xs font-medium transition-all cursor-pointer ${
                    active
                      ? "bg-[#202020] dark:bg-white text-white dark:text-[#202020]"
                      : "bg-[#F7F6F3] dark:bg-[#171717] text-[#66635F] dark:text-[#BDB8B0] hover:text-[#202020]"
                  }`}
                >
                  {cat}
                </button>
              );
            })}
          </div>

          {photos.length > 0 && (
            <div className="flex items-center gap-2 self-end sm:self-auto">
              {selectedIds.length > 0 ? (
                <>
                  <button
                    type="button"
                    onClick={() => setSelectedIds([])}
                    className="px-3 py-1.5 rounded-lg text-xs font-medium text-[#66635F] hover:text-[#202020] cursor-pointer"
                  >
                    Clear ({selectedIds.length})
                  </button>
                  <button
                    type="button"
                    onClick={handleBulkDelete}
                    disabled={deletingIds.length > 0}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#C94A4A] text-white text-xs font-semibold hover:bg-[#b53d3d] disabled:opacity-50 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Delete Selected ({selectedIds.length})</span>
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  onClick={() =>
                    setSelectedIds(displayedPhotos.map((p) => p.id))
                  }
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#DCDCDC] dark:border-[#383633] text-xs font-medium text-[#66635F] dark:text-[#BDB8B0] hover:text-[#202020] cursor-pointer"
                >
                  <CheckSquare className="w-3.5 h-3.5" />
                  <span>Select All</span>
                </button>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Empty State */}
      {displayedPhotos.length === 0 ? (
        <div className="py-14 px-6 text-center rounded-2xl border border-dashed border-[#DCDCDC] dark:border-[#383633] bg-white dark:bg-[#202020] space-y-3">
          <div className="w-12 h-12 rounded-full bg-[#EFA1AA]/15 text-[#EFA1AA] flex items-center justify-center mx-auto">
            <Images className="w-6 h-6" />
          </div>
          <h3 className="font-serif text-xl text-[#202020] dark:text-white">
            {photos.length === 0
              ? "No gallery photos added yet"
              : `No photos in "${filterCategory}"`}
          </h3>
          <p className="text-xs sm:text-sm text-[#66635F] dark:text-[#BDB8B0] max-w-md mx-auto">
            Upload photos using the button above to curate the Daranga Gallery showcase on your homepage. Until you upload custom photos, your homepage displays villa photos as a fallback.
          </p>
        </div>
      ) : (
        /* Responsive Photo Cards Grid */
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {displayedPhotos.map((photo) => {
            const globalIndex = photos.findIndex((p) => p.id === photo.id);
            const isSelected = selectedIds.includes(photo.id);
            const isDeleting = deletingIds.includes(photo.id);
            const isEditing = editingId === photo.id;

            return (
              <div
                key={photo.id}
                className={`rounded-2xl overflow-hidden bg-white dark:bg-[#202020] border transition-all flex flex-col ${
                  isSelected
                    ? "border-[#EFA1AA] ring-2 ring-[#EFA1AA]/30"
                    : "border-[#E8E6E2] dark:border-[#383633]"
                }`}
              >
                {/* Image Preview */}
                <div className="relative aspect-[4/3] w-full bg-[#171717] overflow-hidden">
                  <Image
                    src={photo.url}
                    alt={photo.title || "Daranga Gallery Photo"}
                    fill
                    unoptimized
                    sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 25vw"
                    className={`object-cover transition-opacity ${
                      photo.isActive ? "opacity-100" : "opacity-45"
                    }`}
                  />

                  {/* Top Left Multi-Select Checkbox */}
                  <button
                    type="button"
                    onClick={() => toggleSelect(photo.id)}
                    aria-label="Select photo"
                    className="absolute top-2.5 left-2.5 w-7 h-7 rounded-lg bg-black/65 backdrop-blur-xs text-white border border-white/20 flex items-center justify-center cursor-pointer"
                  >
                    {isSelected ? (
                      <CheckSquare className="w-4 h-4 text-[#EFA1AA]" />
                    ) : (
                      <Square className="w-4 h-4 text-white/80" />
                    )}
                  </button>

                  {/* Top Right Status Toggle */}
                  <button
                    type="button"
                    onClick={() => handleToggleActive(photo)}
                    className={`absolute top-2.5 right-2.5 px-2.5 py-1 rounded-full text-[10px] font-semibold backdrop-blur-xs border flex items-center gap-1 cursor-pointer ${
                      photo.isActive
                        ? "bg-black/65 border-white/20 text-white"
                        : "bg-[#C94A4A]/90 border-[#C94A4A] text-white"
                    }`}
                  >
                    {photo.isActive ? (
                      <>
                        <Eye className="w-3 h-3 text-[#EFA1AA]" />
                        <span>Visible</span>
                      </>
                    ) : (
                      <>
                        <EyeOff className="w-3 h-3" />
                        <span>Hidden</span>
                      </>
                    )}
                  </button>

                  {/* Bottom Left Category Badge */}
                  <span className="absolute bottom-2.5 left-2.5 px-2.5 py-0.5 rounded-full bg-black/65 backdrop-blur-xs border border-white/15 text-[10px] font-medium text-white">
                    {photo.category}
                  </span>
                </div>

                {/* Details & Mobile-Friendly Actions */}
                <div className="p-3.5 flex-1 flex flex-col justify-between gap-3">
                  {isEditing ? (
                    <div className="space-y-2">
                      <input
                        type="text"
                        value={editTitle}
                        onChange={(e) => setEditTitle(e.target.value)}
                        placeholder="Photo caption (optional)"
                        className="w-full px-2.5 py-1.5 rounded-lg border border-[#DCDCDC] dark:border-[#383633] bg-[#FCFBF9] dark:bg-[#171717] text-xs text-[#202020] dark:text-white"
                      />
                      <select
                        value={editCategory}
                        onChange={(e) => setEditCategory(e.target.value)}
                        className="w-full px-2.5 py-1.5 rounded-lg border border-[#DCDCDC] dark:border-[#383633] bg-[#FCFBF9] dark:bg-[#171717] text-xs text-[#202020] dark:text-white"
                      >
                        {GALLERY_CATEGORIES.map((c) => (
                          <option key={c} value={c}>
                            {c}
                          </option>
                        ))}
                      </select>
                      <div className="flex items-center justify-end gap-1.5 pt-1">
                        <button
                          type="button"
                          onClick={() => setEditingId(null)}
                          className="px-2.5 py-1 rounded-lg border border-[#DCDCDC] dark:border-[#383633] text-xs text-[#66635F] cursor-pointer"
                        >
                          Cancel
                        </button>
                        <button
                          type="button"
                          onClick={() => handleSaveEdit(photo.id)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#202020] dark:bg-white text-white dark:text-[#202020] text-xs font-semibold cursor-pointer"
                        >
                          <Check className="w-3 h-3" />
                          <span>Save</span>
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div
                      onClick={() => {
                        setEditingId(photo.id);
                        setEditTitle(photo.title || "");
                        setEditCategory(photo.category || "Exteriors");
                      }}
                      className="cursor-pointer group"
                    >
                      <p className="text-xs font-semibold text-[#202020] dark:text-white truncate group-hover:text-[#EFA1AA] transition-colors">
                        {photo.title || "Untitled Photo"}
                      </p>
                      <p className="text-[11px] text-[#777777] mt-0.5">
                        Tap to edit caption or category
                      </p>
                    </div>
                  )}

                  {/* Reorder + Delete Row */}
                  <div className="flex items-center justify-between pt-2.5 border-t border-[#E8E6E2] dark:border-[#383633]">
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        disabled={globalIndex <= 0 || savingOrder}
                        onClick={() => handleMove(globalIndex, -1)}
                        aria-label="Move earlier"
                        className="p-1.5 rounded-lg border border-[#E8E6E2] dark:border-[#383633] text-[#66635F] dark:text-[#BDB8B0] disabled:opacity-35 hover:text-[#202020] cursor-pointer"
                      >
                        <ArrowLeft className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={
                          globalIndex === -1 ||
                          globalIndex >= photos.length - 1 ||
                          savingOrder
                        }
                        onClick={() => handleMove(globalIndex, 1)}
                        aria-label="Move later"
                        className="p-1.5 rounded-lg border border-[#E8E6E2] dark:border-[#383633] text-[#66635F] dark:text-[#BDB8B0] disabled:opacity-35 hover:text-[#202020] cursor-pointer"
                      >
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    <button
                      type="button"
                      disabled={isDeleting}
                      onClick={() => handleDeleteSingle(photo.id)}
                      aria-label="Delete photo"
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium text-[#C94A4A] hover:bg-[#C94A4A]/10 disabled:opacity-40 transition-colors cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Delete</span>
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Add Photo by URL Modal */}
      {isUrlModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-2xl bg-white dark:bg-[#202020] border border-[#E8E6E2] dark:border-[#383633] p-5 sm:p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-serif text-xl text-[#202020] dark:text-white flex items-center gap-2">
                <Plus className="w-4 h-4 text-[#EFA1AA]" />
                Add Photo by URL
              </h3>
              <button
                type="button"
                onClick={() => setIsUrlModalOpen(false)}
                className="p-1.5 rounded-lg text-[#66635F] hover:text-[#202020]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleAddByUrl} className="space-y-3">
              <div>
                <label className="block text-xs font-medium text-[#66635F] dark:text-[#BDB8B0] mb-1">
                  Image URL *
                </label>
                <input
                  type="url"
                  required
                  value={urlForm.url}
                  onChange={(e) =>
                    setUrlForm((prev) => ({ ...prev, url: e.target.value }))
                  }
                  placeholder="https://..."
                  className="w-full px-3 py-2 rounded-xl border border-[#DCDCDC] dark:border-[#383633] bg-[#FCFBF9] dark:bg-[#171717] text-xs sm:text-sm text-[#202020] dark:text-white"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#66635F] dark:text-[#BDB8B0] mb-1">
                  Caption (Optional)
                </label>
                <input
                  type="text"
                  value={urlForm.title}
                  onChange={(e) =>
                    setUrlForm((prev) => ({ ...prev, title: e.target.value }))
                  }
                  placeholder="Infinity pool overlooking Aravalli hills"
                  className="w-full px-3 py-2 rounded-xl border border-[#DCDCDC] dark:border-[#383633] bg-[#FCFBF9] dark:bg-[#171717] text-xs sm:text-sm text-[#202020] dark:text-white"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#66635F] dark:text-[#BDB8B0] mb-1">
                  Category
                </label>
                <select
                  value={urlForm.category}
                  onChange={(e) =>
                    setUrlForm((prev) => ({ ...prev, category: e.target.value }))
                  }
                  className="w-full px-3 py-2 rounded-xl border border-[#DCDCDC] dark:border-[#383633] bg-[#FCFBF9] dark:bg-[#171717] text-xs sm:text-sm text-[#202020] dark:text-white"
                >
                  {GALLERY_CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsUrlModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-[#DCDCDC] dark:border-[#383633] text-xs font-medium text-[#66635F] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submittingUrl}
                  className="px-4 py-2 rounded-xl bg-[#202020] dark:bg-white text-white dark:text-[#202020] text-xs font-semibold disabled:opacity-50 cursor-pointer"
                >
                  {submittingUrl ? "Saving..." : "Add Photo"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
