import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowDown,
  ArrowUp,
  Check,
  ChevronLeft,
  ChevronRight,
  Clapperboard,
  Clock,
  Copy,
  Download,
  Eye,
  ImagePlus,
  Link2,
  Megaphone,
  RotateCcw,
  Stamp,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import type { SampleSceneSlide, UploadedImageItem } from "../types/drama";

interface ImageLoaderWorkspaceProps {
  images: UploadedImageItem[];
  hasActiveCustomSlides: boolean;
  onAddImages: (items: UploadedImageItem[]) => void;
  onUpdateImage: (id: string, patch: Partial<UploadedImageItem>) => void;
  onMoveImage: (id: string, direction: "up" | "down") => void;
  onDuplicateImage: (id: string) => void;
  onRemoveImage: (id: string) => void;
  onClearAllImages: () => void;
  onApplyUniformDuration: (sec: number) => void;
  onSendImagesToStage: (options: {
    slides: SampleSceneSlide[];
    createCuesFromText: boolean;
    openExportAfter?: boolean;
  }) => void;
  onUseAsLogo: (item: UploadedImageItem) => void;
  onUseAsAdBanner: (item: UploadedImageItem) => void;
  onResetCustomSlides: () => void;
}

function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return "—";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function stripExt(name: string): string {
  return name.replace(/\.[^.]+$/, "").trim() || "រូបភាព";
}

function loadImageDimensions(url: string): Promise<{ width: number; height: number }> {
  return new Promise((resolve) => {
    const img = new Image();
    if (!url.startsWith("blob:") && !url.startsWith("data:")) {
      img.crossOrigin = "anonymous";
    }
    img.onload = () => {
      resolve({
        width: img.naturalWidth || 1920,
        height: img.naturalHeight || 1080,
      });
    };
    img.onerror = () => {
      resolve({ width: 0, height: 0 });
    };
    img.src = url;
  });
}

export const ImageLoaderWorkspace: React.FC<ImageLoaderWorkspaceProps> = ({
  images,
  hasActiveCustomSlides,
  onAddImages,
  onUpdateImage,
  onMoveImage,
  onDuplicateImage,
  onRemoveImage,
  onClearAllImages,
  onApplyUniformDuration,
  onSendImagesToStage,
  onUseAsLogo,
  onUseAsAdBanner,
  onResetCustomSlides,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [isDragActive, setIsDragActive] = useState(false);
  const [isLoadingFiles, setIsLoadingFiles] = useState(false);
  const [imageUrlInput, setImageUrlInput] = useState("");
  const [urlError, setUrlError] = useState<string | null>(null);
  const [createCuesFromText, setCreateCuesFromText] = useState(true);
  const [lightboxId, setLightboxId] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const totalDurationSec = useMemo(
    () =>
      Number(
        images.reduce((acc, item) => acc + Math.max(0.5, item.durationSec), 0).toFixed(1)
      ),
    [images]
  );

  const timelineSlides: SampleSceneSlide[] = useMemo(() => {
    let cursor = 0;
    return images.map((item, idx) => {
      const dur = Math.max(0.5, Number(item.durationSec) || 4);
      const startSec = Number(cursor.toFixed(2));
      const endSec = Number((cursor + dur).toFixed(2));
      cursor = endSec;
      return {
        id: `custom_slide_${item.id}_${idx}`,
        startSec,
        endSec,
        imageUrl: item.objectUrl,
        sceneTitle: item.sceneTitle.trim() || `រូបភាពទី ${idx + 1}`,
      };
    });
  }, [images]);

  const handleFilesSelected = useCallback(
    async (fileList: FileList | File[]) => {
      const files = Array.from(fileList).filter((f) => {
        if (f.type.startsWith("image/")) return true;
        return /\.(png|jpe?g|webp|gif|bmp|avif|svg)$/i.test(f.name);
      });
      if (files.length === 0) return;

      setIsLoadingFiles(true);
      setUrlError(null);
      try {
        const created: UploadedImageItem[] = [];
        const baseOrder = images.length;
        for (let i = 0; i < files.length; i++) {
          const file = files[i];
          const objectUrl = URL.createObjectURL(file);
          const dims = await loadImageDimensions(objectUrl);
          created.push({
            id: `img_${Date.now()}_${Math.random().toString(36).slice(2, 8)}_${i}`,
            fileName: file.name,
            objectUrl,
            width: dims.width,
            height: dims.height,
            sizeBytes: file.size,
            mimeType: file.type || "image/jpeg",
            sceneTitle: stripExt(file.name) || `រូបភាពទី ${baseOrder + i + 1}`,
            durationSec: 4,
            narrationKhmer: "",
            addedAt: Date.now() + i,
          });
        }
        onAddImages(created);
      } finally {
        setIsLoadingFiles(false);
      }
    },
    [images.length, onAddImages]
  );

  const handleAddFromUrl = useCallback(async () => {
    const trimmed = imageUrlInput.trim();
    if (!trimmed) return;
    let parsed: URL;
    try {
      parsed = new URL(trimmed);
    } catch {
      setUrlError("តំណភ្ជាប់ URL រូបភាពមិនត្រឹមត្រូវទេ (ត្រូវចាប់ផ្ដើមដោយ https://)");
      return;
    }
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
      setUrlError("អនុញ្ញាតតែតំណភ្ជាប់ http:// ឬ https:// ប៉ុណ្ណោះ");
      return;
    }

    setIsLoadingFiles(true);
    setUrlError(null);
    try {
      const dims = await loadImageDimensions(parsed.toString());
      if (dims.width === 0 || dims.height === 0) {
        setUrlError("មិនអាចផ្ទុករូបភាពពីតំណភ្ជាប់នេះបានទេ — សូមពិនិត្យ URL ម្ដងទៀត");
        return;
      }
      const rawName = parsed.pathname.split("/").filter(Boolean).pop() || "image";
      onAddImages([
        {
          id: `img_url_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
          fileName: rawName,
          objectUrl: parsed.toString(),
          width: dims.width,
          height: dims.height,
          sizeBytes: 0,
          mimeType: "image/url",
          sceneTitle: stripExt(rawName) || `រូបភាពទី ${images.length + 1}`,
          durationSec: 4,
          narrationKhmer: "",
          addedAt: Date.now(),
        },
      ]);
      setImageUrlInput("");
    } finally {
      setIsLoadingFiles(false);
    }
  }, [imageUrlInput, images.length, onAddImages]);

  // Allow Ctrl+V / Cmd+V image paste directly on the Image Loader workspace
  useEffect(() => {
    const handlePaste = (e: ClipboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.isContentEditable)
      ) {
        return;
      }
      const items = e.clipboardData?.items;
      if (!items) return;
      const imageFiles: File[] = [];
      for (let i = 0; i < items.length; i++) {
        const it = items[i];
        if (it.kind === "file" && it.type.startsWith("image/")) {
          const f = it.getAsFile();
          if (f) imageFiles.push(f);
        }
      }
      if (imageFiles.length > 0) {
        e.preventDefault();
        void handleFilesSelected(imageFiles);
      }
    };
    window.addEventListener("paste", handlePaste);
    return () => window.removeEventListener("paste", handlePaste);
  }, [handleFilesSelected]);

  const lightboxIndex = useMemo(
    () => (lightboxId ? images.findIndex((i) => i.id === lightboxId) : -1),
    [images, lightboxId]
  );
  const lightboxItem = lightboxIndex >= 0 ? images[lightboxIndex] : null;

  useEffect(() => {
    if (!lightboxItem) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setLightboxId(null);
      if (e.key === "ArrowLeft" && lightboxIndex > 0) {
        setLightboxId(images[lightboxIndex - 1].id);
      }
      if (e.key === "ArrowRight" && lightboxIndex < images.length - 1) {
        setLightboxId(images[lightboxIndex + 1].id);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [images, lightboxIndex, lightboxItem]);

  return (
    <main className="flex-1 w-full max-w-[1380px] mx-auto px-3 sm:px-5 pt-6 pb-8 space-y-6">
      <input
        ref={fileInputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp,image/gif,image/bmp,image/avif,image/svg+xml"
        multiple
        className="hidden"
        onChange={(e) => {
          if (e.target.files && e.target.files.length > 0) {
            void handleFilesSelected(e.target.files);
          }
          e.target.value = "";
        }}
      />

      {/* Top Header & Primary Studio Actions */}
      <section className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 pb-5 border-b border-white/10">
        <div className="space-y-1.5">
          <div className="flex items-center gap-2.5">
            <ImagePlus className="w-5 h-5 text-cyan-400 shrink-0" />
            <h1 className="text-xl sm:text-2xl font-display font-bold tracking-tight text-white">
              កម្មវិធីផ្ទុករូបភាពចូល (Image Studio)
            </h1>
          </div>
          <p className="text-sm text-slate-300 leading-relaxed max-w-2xl">
            ផ្ទុករូបភាពច្រើនសន្លឹក រៀបចំលំដាប់ កំណត់រយៈពេល ឬសរសេរអត្ថបទសម្រាយខ្មែរ រួចបញ្ជូនចូល Studio Stage ដើម្បីបញ្ចូលសំឡេង ApsaraVox និងនាំចេញជាវីដេអូ 1080p / 4K / 8K MP4។
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          {hasActiveCustomSlides && (
            <button
              type="button"
              onClick={onResetCustomSlides}
              className="px-3.5 py-2 rounded-lg border border-white/15 bg-white/5 hover:bg-white/10 text-xs font-medium text-slate-200 flex items-center gap-2 transition"
            >
              <RotateCcw className="w-3.5 h-3.5 text-slate-300" />
              <span>ត្រឡប់ទៅឈុតគំរូដើម</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="px-4 py-2 rounded-lg border border-cyan-400/40 bg-cyan-500/15 hover:bg-cyan-500/25 text-xs sm:text-sm font-semibold text-cyan-100 flex items-center gap-2 transition"
          >
            <Upload className="w-4 h-4 text-cyan-300" />
            <span>ជ្រើសរើសរូបភាព</span>
          </button>
          {images.length > 0 && (
            <button
              type="button"
              onClick={() =>
                onSendImagesToStage({
                  slides: timelineSlides,
                  createCuesFromText,
                  openExportAfter: false,
                })
              }
              className="px-4 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs sm:text-sm font-bold flex items-center gap-2 transition shadow-sm"
            >
              <Clapperboard className="w-4 h-4" />
              <span>បញ្ជូនចូល Studio ({images.length} រូប)</span>
            </button>
          )}
        </div>
      </section>

      {/* Dropzone + URL Loader */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setIsDragActive(true);
          }}
          onDragLeave={() => setIsDragActive(false)}
          onDrop={(e) => {
            e.preventDefault();
            setIsDragActive(false);
            if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
              void handleFilesSelected(e.dataTransfer.files);
            }
          }}
          onClick={() => fileInputRef.current?.click()}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              fileInputRef.current?.click();
            }
          }}
          className={`lg:col-span-7 rounded-xl border-2 border-dashed p-6 flex flex-col sm:flex-row items-center justify-between gap-4 cursor-pointer transition ${
            isDragActive
              ? "border-cyan-400 bg-cyan-500/15"
              : "border-white/15 bg-[#121722] hover:border-cyan-400/50 hover:bg-[#151c29]"
          }`}
        >
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 rounded-xl bg-cyan-500/15 border border-cyan-400/30 flex items-center justify-center shrink-0">
              <ImagePlus className="w-6 h-6 text-cyan-300" />
            </div>
            <div className="space-y-1 text-left">
              <div className="text-sm sm:text-base font-semibold text-white">
                {isLoadingFiles
                  ? "កំពុងអានរូបភាព..."
                  : "អូសរូបភាពទម្លាក់ទីនេះ ឬចុចដើម្បីជ្រើសរើស"}
              </div>
              <div className="text-xs text-slate-400">
                គាំទ្រ PNG, JPG, WebP, GIF, AVIF · អាចជ្រើសរើសច្រើនសន្លឹកព្រមគ្នា ឬចុច Ctrl+V ដើម្បីបិទភ្ជាប់រូបភាព
              </div>
            </div>
          </div>
          <span className="px-4 py-2 rounded-lg bg-white/10 text-xs font-semibold text-white whitespace-nowrap shrink-0">
            បន្ថែមរូបភាព
          </span>
        </div>

        <div className="lg:col-span-5 rounded-xl border border-white/10 bg-[#121722] p-5 flex flex-col justify-between gap-3">
          <div className="space-y-1">
            <label
              htmlFor="image-url-loader-input"
              className="text-xs font-semibold text-slate-200 flex items-center gap-2"
            >
              <Link2 className="w-3.5 h-3.5 text-amber-400" />
              <span>ផ្ទុករូបភាពតាមតំណភ្ជាប់ URL</span>
            </label>
            <p className="text-xs text-slate-400">
              បិទភ្ជាប់តំណភ្ជាប់រូបភាពផ្ទាល់ (https://...) ដើម្បីបន្ថែមចូលក្នុងបញ្ជី។
            </p>
          </div>
          <div className="flex items-center gap-2">
            <input
              id="image-url-loader-input"
              type="url"
              value={imageUrlInput}
              onChange={(e) => {
                setImageUrlInput(e.target.value);
                if (urlError) setUrlError(null);
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  void handleAddFromUrl();
                }
              }}
              placeholder="https://example.com/scene.jpg"
              className="flex-1 min-w-0 px-3 py-2 rounded-lg bg-[#0B0E14] border border-white/15 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-cyan-400"
            />
            <button
              type="button"
              onClick={() => void handleAddFromUrl()}
              disabled={!imageUrlInput.trim() || isLoadingFiles}
              className="px-3.5 py-2 rounded-lg bg-white/10 hover:bg-white/15 disabled:opacity-40 text-xs font-semibold text-white whitespace-nowrap transition"
            >
              ទាញចូល
            </button>
          </div>
          {urlError && <p className="text-xs text-rose-400">{urlError}</p>}
        </div>
      </section>

      {/* Loaded Images Controls & Sequencer */}
      {images.length === 0 ? (
        <section className="rounded-xl border border-white/10 bg-[#121722] px-6 py-12 text-center space-y-3">
          <p className="text-base font-semibold text-slate-200">
            មិនទាន់មានរូបភាពផ្ទុកចូលនៅឡើយទេ
          </p>
          <p className="text-xs sm:text-sm text-slate-400 max-w-lg mx-auto">
            ចុច «ជ្រើសរើសរូបភាព» ឬអូសរូបភាពពីកុំព្យូទ័ររបស់អ្នកចូលមកខាងលើ ដើម្បីរៀបចំឈុតរូបភាព, ប្រើជា Logo ឆានែល, Banner ផ្សាយពាណិជ្ជកម្ម ឬបង្កើតជាវីដេអូនិយាយភាសាខ្មែរ។
          </p>
        </section>
      ) : (
        <section className="space-y-4">
          {/* Toolbar above grid */}
          <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3 px-4 py-3 rounded-xl border border-white/10 bg-[#121722]">
            <div className="flex flex-wrap items-center gap-3 text-xs text-slate-300 font-mono-tabular">
              <span className="font-semibold text-white">
                {images.length} រូបភាព
              </span>
              <span aria-hidden="true" className="text-slate-600">·</span>
              <span className="flex items-center gap-1.5 text-cyan-300">
                <Clock className="w-3.5 h-3.5" />
                សរុប {totalDurationSec} វិនាទី
              </span>
              <span aria-hidden="true" className="text-slate-600">·</span>
              <label className="inline-flex items-center gap-2 cursor-pointer text-slate-200 font-sans">
                <input
                  type="checkbox"
                  checked={createCuesFromText}
                  onChange={(e) => setCreateCuesFromText(e.target.checked)}
                  className="rounded border-white/25 bg-[#0B0E14] text-amber-500 focus:ring-amber-500"
                />
                <span>បង្កើតឃ្លា Timeline តាមលំដាប់រូបភាព</span>
              </label>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs text-slate-400 mr-1">កំណត់រយៈពេលគ្រប់រូប៖</span>
              {[3, 4, 5, 8, 10].map((sec) => (
                <button
                  key={sec}
                  type="button"
                  onClick={() => onApplyUniformDuration(sec)}
                  className="px-2.5 py-1 rounded-md border border-white/10 bg-[#0B0E14] hover:border-cyan-400/50 hover:text-cyan-200 text-xs font-mono-tabular text-slate-300 transition"
                >
                  {sec}s
                </button>
              ))}
              <div className="w-px h-4 bg-white/10 mx-1" />
              <button
                type="button"
                onClick={onClearAllImages}
                className="px-3 py-1 rounded-md border border-rose-500/30 bg-rose-500/10 hover:bg-rose-500/20 text-xs font-medium text-rose-300 flex items-center gap-1.5 transition"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>លុបទាំងអស់</span>
              </button>
            </div>
          </div>

          {/* Image Cards List */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {images.map((item, idx) => {
              const slideTiming = timelineSlides[idx];
              return (
                <article
                  key={item.id}
                  className="rounded-xl border border-white/10 bg-[#121722] p-4 flex flex-col sm:flex-row gap-4"
                >
                  {/* Thumbnail with hover preview */}
                  <div className="relative w-full sm:w-44 aspect-video sm:aspect-[4/3] rounded-lg overflow-hidden bg-black border border-white/10 shrink-0 group">
                    <img
                      src={item.objectUrl}
                      alt={item.sceneTitle}
                      className="w-full h-full object-cover"
                    />
                    <button
                      type="button"
                      onClick={() => setLightboxId(item.id)}
                      className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 flex items-center justify-center gap-1.5 text-xs font-semibold text-white transition"
                      aria-label={`មើលរូបភាព ${item.sceneTitle}`}
                    >
                      <Eye className="w-4 h-4 text-cyan-300" />
                      <span>មើលធំ</span>
                    </button>
                  </div>

                  {/* Metadata & Controls */}
                  <div className="flex-1 min-w-0 flex flex-col justify-between gap-3">
                    <div className="space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <div className="text-xs text-slate-400 font-mono-tabular truncate">
                          <span>#{idx + 1}</span>
                          <span aria-hidden="true" className="mx-1.5">·</span>
                          <span>
                            {slideTiming
                              ? `${slideTiming.startSec.toFixed(1)}s–${slideTiming.endSec.toFixed(1)}s`
                              : `${item.durationSec}s`}
                          </span>
                          {item.width > 0 && item.height > 0 && (
                            <>
                              <span aria-hidden="true" className="mx-1.5">·</span>
                              <span>
                                {item.width}×{item.height}
                              </span>
                            </>
                          )}
                          {item.sizeBytes > 0 && (
                            <>
                              <span aria-hidden="true" className="mx-1.5">·</span>
                              <span>{formatBytes(item.sizeBytes)}</span>
                            </>
                          )}
                        </div>

                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => onMoveImage(item.id, "up")}
                            disabled={idx === 0}
                            title="រំកិលឡើង"
                            aria-label={`រំកិលរូបភាព ${item.sceneTitle} ឡើង`}
                            className="p-1.5 rounded-md border border-white/10 bg-[#0B0E14] text-slate-300 hover:text-white disabled:opacity-30 transition"
                          >
                            <ArrowUp className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onMoveImage(item.id, "down")}
                            disabled={idx === images.length - 1}
                            title="រំកិលចុះ"
                            aria-label={`រំកិលរូបភាព ${item.sceneTitle} ចុះ`}
                            className="p-1.5 rounded-md border border-white/10 bg-[#0B0E14] text-slate-300 hover:text-white disabled:opacity-30 transition"
                          >
                            <ArrowDown className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onDuplicateImage(item.id)}
                            title="ចម្លងរូបនេះបន្ថែម"
                            aria-label={`ចម្លងរូបភាព ${item.sceneTitle}`}
                            className="p-1.5 rounded-md border border-white/10 bg-[#0B0E14] text-slate-300 hover:text-white transition"
                          >
                            <Copy className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onRemoveImage(item.id)}
                            title="លុបរូបភាព"
                            aria-label={`លុបរូបភាព ${item.sceneTitle}`}
                            className="p-1.5 rounded-md border border-rose-500/25 bg-rose-500/10 text-rose-300 hover:bg-rose-500/20 transition"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
                        <input
                          type="text"
                          value={item.sceneTitle}
                          onChange={(e) =>
                            onUpdateImage(item.id, { sceneTitle: e.target.value })
                          }
                          placeholder={`ចំណងជើងឈុតទី ${idx + 1}`}
                          className="sm:col-span-3 px-2.5 py-1.5 rounded-lg bg-[#0B0E14] border border-white/15 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-cyan-400"
                        />
                        <div className="flex items-center gap-1 bg-[#0B0E14] border border-white/15 rounded-lg px-2 py-1.5">
                          <input
                            type="number"
                            min={0.5}
                            max={60}
                            step={0.5}
                            value={item.durationSec}
                            onChange={(e) => {
                              const nextVal = Math.max(
                                0.5,
                                Math.min(60, Number(e.target.value) || 0.5)
                              );
                              onUpdateImage(item.id, { durationSec: nextVal });
                            }}
                            aria-label="រយៈពេលជាវិនាទី"
                            className="w-full min-w-0 bg-transparent text-xs font-mono-tabular text-cyan-300 focus:outline-none"
                          />
                          <span className="text-[11px] text-slate-400 shrink-0">វិ</span>
                        </div>
                      </div>

                      <textarea
                        rows={2}
                        value={item.narrationKhmer}
                        onChange={(e) =>
                          onUpdateImage(item.id, { narrationKhmer: e.target.value })
                        }
                        placeholder="អត្ថបទខ្មែរសម្រាប់ឈុតរូបភាពនេះ (ជាជម្រើស — នឹងបង្ហាញលើ Subtitle & សំឡេង)..."
                        className="w-full px-2.5 py-1.5 rounded-lg bg-[#0B0E14] border border-white/15 text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-amber-400 resize-none"
                      />
                    </div>

                    {/* Direct single-image placement actions */}
                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => {
                          onUseAsLogo(item);
                          setCopiedId(`logo:${item.id}`);
                          window.setTimeout(() => setCopiedId(null), 1500);
                        }}
                        className="px-2.5 py-1 rounded-md border border-white/15 bg-white/5 hover:bg-white/10 text-[11px] font-medium text-slate-200 flex items-center gap-1.5 transition"
                      >
                        {copiedId === `logo:${item.id}` ? (
                          <Check className="w-3 h-3 text-emerald-400" />
                        ) : (
                          <Stamp className="w-3 h-3 text-amber-300" />
                        )}
                        <span>ប្រើជា Logo</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          onUseAsAdBanner(item);
                          setCopiedId(`ad:${item.id}`);
                          window.setTimeout(() => setCopiedId(null), 1500);
                        }}
                        className="px-2.5 py-1 rounded-md border border-white/15 bg-white/5 hover:bg-white/10 text-[11px] font-medium text-slate-200 flex items-center gap-1.5 transition"
                      >
                        {copiedId === `ad:${item.id}` ? (
                          <Check className="w-3 h-3 text-emerald-400" />
                        ) : (
                          <Megaphone className="w-3 h-3 text-sky-300" />
                        )}
                        <span>ប្រើជា Banner ផ្សាយ</span>
                      </button>

                      <a
                        href={item.objectUrl}
                        download={item.fileName || `image-${idx + 1}.png`}
                        className="px-2.5 py-1 rounded-md border border-white/15 bg-white/5 hover:bg-white/10 text-[11px] font-medium text-slate-300 flex items-center gap-1.5 transition ml-auto"
                      >
                        <Download className="w-3 h-3" />
                        <span>ទាញយករូប</span>
                      </a>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>

          {/* Bottom Send Action Bar */}
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pt-2">
            <p className="text-xs text-slate-400">
              បន្ទាប់ពីបញ្ជូនចូល Studio អ្នកអាចបន្ថែមសំឡេងនិយាយ ApsaraVox, កែសម្រួល Subtitle និងចុច Export MP4 (1080p–8K) បានភ្លាមៗ។
            </p>
            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={() =>
                  onSendImagesToStage({
                    slides: timelineSlides,
                    createCuesFromText,
                    openExportAfter: true,
                  })
                }
                className="px-4 py-2 rounded-lg border border-amber-400/40 bg-amber-500/15 hover:bg-amber-500/25 text-xs sm:text-sm font-semibold text-amber-200 flex items-center gap-2 transition"
              >
                <Download className="w-4 h-4" />
                <span>បញ្ជូន &amp; បើក Export MP4</span>
              </button>
              <button
                type="button"
                onClick={() =>
                  onSendImagesToStage({
                    slides: timelineSlides,
                    createCuesFromText,
                    openExportAfter: false,
                  })
                }
                className="px-5 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs sm:text-sm font-bold flex items-center gap-2 transition"
              >
                <Clapperboard className="w-4 h-4" />
                <span>បញ្ជូនរូបភាពចូល Studio Stage</span>
              </button>
            </div>
          </div>
        </section>
      )}

      {/* Lightbox Modal */}
      {lightboxItem && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={lightboxItem.sceneTitle}
          className="fixed inset-0 z-[150] bg-black/85 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setLightboxId(null)}
        >
          <div
            className="relative max-w-5xl w-full bg-[#0F141E] border border-white/15 rounded-2xl overflow-hidden shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-3 px-4 py-3 border-b border-white/10">
              <div className="text-xs sm:text-sm font-medium text-white truncate">
                {lightboxItem.sceneTitle}
                {lightboxItem.width > 0 && (
                  <span className="ml-2 text-slate-400 font-mono-tabular text-xs">
                    ({lightboxItem.width}×{lightboxItem.height})
                  </span>
                )}
              </div>
              <button
                type="button"
                onClick={() => setLightboxId(null)}
                className="p-1.5 rounded-lg hover:bg-white/10 text-slate-300 hover:text-white transition"
                aria-label="បិទ"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="relative bg-black flex items-center justify-center max-h-[75vh] min-h-[300px]">
              <img
                src={lightboxItem.objectUrl}
                alt={lightboxItem.sceneTitle}
                className="max-h-[75vh] w-auto object-contain"
              />
              {lightboxIndex > 0 && (
                <button
                  type="button"
                  onClick={() => setLightboxId(images[lightboxIndex - 1].id)}
                  className="absolute left-3 top-1/2 -translate-y-1/2 p-2.5 rounded-full bg-black/70 hover:bg-black text-white border border-white/20 transition"
                  aria-label="រូបមុន"
                >
                  <ChevronLeft className="w-5 h-5" />
                </button>
              )}
              {lightboxIndex < images.length - 1 && (
                <button
                  type="button"
                  onClick={() => setLightboxId(images[lightboxIndex + 1].id)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 p-2.5 rounded-full bg-black/70 hover:bg-black text-white border border-white/20 transition"
                  aria-label="រូបបន្ទាប់"
                >
                  <ChevronRight className="w-5 h-5" />
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </main>
  );
};
