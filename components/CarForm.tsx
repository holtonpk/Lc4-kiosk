"use client";
import {useEffect, useId, useRef, useState} from "react";
import {useRouter} from "next/navigation";
import Image from "next/image";
import {emptyCar, newCarId, saveCar, deleteCar, type Car, type CarSpec} from "@/lib/cars";
import {uploadCarImage, uploadCarVideo, deleteCarFile} from "@/lib/storage";
import {prepareHeroImage} from "@/lib/heroImage";
import {prepareGalleryImage} from "@/lib/galleryImage";
import {youTubeId, youTubeEmbed, youTubeWatchUrl} from "@/lib/youtube";
import ConfirmDialog from "@/components/ConfirmDialog";

type SpecKey = keyof CarSpec;
type FormData = Omit<Car, "id">;
type Note = {error: boolean; text: string};

const SPEC_SECTIONS: {key: SpecKey; label: string; placeholder: string}[] = [
  {key: "engine", label: "Engine", placeholder: "e.g. 3.0L Twin-Turbocharged Flat-Six"},
  {key: "drivetrain", label: "Drivetrain & Transmission", placeholder: "e.g. Rear-Wheel Drive"},
  {key: "performance", label: "Performance", placeholder: "e.g. 0–60 mph: 3.6 seconds"},
  {key: "dimensions", label: "Body & Dimensions", placeholder: "e.g. Length: 178.2 in"},
];

const INPUT =
  "w-full rounded-xl border border-zinc-300 bg-white px-4 py-3 text-body text-zinc-900 placeholder:text-zinc-400 focus:border-[#5B9BD5] focus:ring-2 focus:ring-[#5B9BD5]/30 focus:outline-none";
const LABEL = "block text-caption font-semibold text-zinc-700 mb-1.5";

function Section({
  title,
  help,
  children,
}: {
  title: string;
  help?: string;
  children: React.ReactNode;
}) {
  return (
    <section className="rounded-2xl bg-white p-6 shadow">
      <h2 className="text-2xl font-bold text-zinc-900">{title}</h2>
      {help && <p className="mt-1 text-caption text-zinc-500">{help}</p>}
      <div className="mt-5">{children}</div>
    </section>
  );
}

function Field({
  label,
  value,
  onChange,
  placeholder,
  type = "text",
  hint,
}: {
  label: string;
  value: string | number;
  onChange: (v: string) => void;
  placeholder?: string;
  type?: string;
  hint?: string;
}) {
  return (
    <label className="block">
      <span className={LABEL}>{label}</span>
      <input
        type={type}
        value={value}
        placeholder={placeholder}
        onChange={(e) => onChange(e.target.value)}
        className={INPUT}
      />
      {hint && <span className="block text-caption text-zinc-400 mt-1">{hint}</span>}
    </label>
  );
}

function NumberField({
  label,
  value,
  onChange,
  placeholder,
  step,
  hint,
}: {
  label: string;
  value: number | undefined;
  onChange: (v: number | undefined) => void;
  placeholder?: string;
  step?: string;
  hint?: string;
}) {
  return (
    <label className="block">
      <span className={LABEL}>{label}</span>
      <input
        type="number"
        inputMode="decimal"
        step={step}
        value={value ?? ""}
        placeholder={placeholder}
        onChange={(e) => onChange(e.target.value === "" ? undefined : Number(e.target.value))}
        className={INPUT}
      />
      {hint && <span className="block text-caption text-zinc-400 mt-1">{hint}</span>}
    </label>
  );
}

function Toggle({
  label,
  description,
  on,
  onChange,
}: {
  label: string;
  description: string;
  on: boolean;
  onChange: (on: boolean) => void;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      onClick={() => onChange(!on)}
      className="flex w-full items-center justify-between gap-4 text-left"
    >
      <span>
        <span className="block text-body font-bold text-zinc-900">{label}</span>
        <span className="block text-caption text-zinc-500">{description}</span>
      </span>
      <span className="flex flex-none items-center gap-3">
        <span className={`text-caption font-bold ${on ? "text-[#1B3A5C]" : "text-zinc-400"}`}>
          {on ? "ON" : "OFF"}
        </span>
        <span
          className={`relative h-8 w-14 rounded-full transition-colors ${on ? "bg-[#5B9BD5]" : "bg-zinc-300"}`}
        >
          <span
            className={`absolute top-1 left-1 h-6 w-6 rounded-full bg-white shadow transition-transform ${
              on ? "translate-x-6" : ""
            }`}
          />
        </span>
      </span>
    </button>
  );
}

// One big target for adding files: tap it to choose, or drag files onto it.
function DropZone({
  accept,
  multiple = false,
  onFiles,
  busy,
  className = "",
  children,
}: {
  accept: string;
  multiple?: boolean;
  onFiles: (files: File[]) => void;
  busy: boolean;
  className?: string;
  children: React.ReactNode;
}) {
  const id = useId();
  const [over, setOver] = useState(false);
  const kind = accept.split("/")[0];

  function take(list: FileList | null) {
    const files = Array.from(list || []).filter((f) => f.type.startsWith(`${kind}/`) || !f.type);
    if (files.length) onFiles(multiple ? files : files.slice(0, 1));
  }

  return (
    <label
      htmlFor={id}
      onDragOver={(e) => {
        e.preventDefault();
        setOver(true);
      }}
      onDragLeave={() => setOver(false)}
      onDrop={(e) => {
        e.preventDefault();
        setOver(false);
        if (!busy) take(e.dataTransfer.files);
      }}
      className={`relative flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed text-center transition-colors ${
        over ? "border-[#5B9BD5] bg-[#5B9BD5]/10" : "border-zinc-300 bg-zinc-50 hover:border-[#5B9BD5] hover:bg-[#5B9BD5]/5"
      } ${busy ? "pointer-events-none opacity-70" : ""} ${className}`}
    >
      <input
        id={id}
        type="file"
        accept={accept}
        multiple={multiple}
        disabled={busy}
        onChange={(e) => {
          take(e.target.files);
          e.target.value = "";
        }}
        className="sr-only"
      />
      {children}
    </label>
  );
}

function NoteLine({note}: {note: Note | null}) {
  if (!note) return null;
  return (
    <p className={`mt-3 text-caption font-semibold ${note.error ? "text-red-600" : "text-green-700"}`}>
      {note.text}
    </p>
  );
}

function ListEditor({
  label,
  placeholder,
  items,
  onChange,
}: {
  label: string;
  placeholder: string;
  items: string[];
  onChange: (items: string[]) => void;
}) {
  const listRef = useRef<HTMLDivElement>(null);

  function addLine() {
    onChange([...items, ""]);
    // Put the cursor in the new line once it exists.
    requestAnimationFrame(() => {
      const inputs = listRef.current?.querySelectorAll("input");
      inputs?.[inputs.length - 1]?.focus();
    });
  }

  return (
    <div>
      <span className={LABEL}>{label}</span>
      <div ref={listRef} className="flex flex-col gap-2">
        {items.map((item, i) => (
          <div key={i} className="flex gap-2">
            <input
              value={item}
              placeholder={placeholder}
              onChange={(e) => {
                const next = [...items];
                next[i] = e.target.value;
                onChange(next);
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  addLine();
                }
              }}
              className={INPUT}
            />
            <button
              type="button"
              onClick={() => onChange(items.filter((_, idx) => idx !== i))}
              className="w-12 flex-none rounded-xl border border-zinc-300 text-xl text-zinc-500 hover:bg-zinc-50"
              aria-label={`Remove this ${label} line`}
            >
              ×
            </button>
          </div>
        ))}
      </div>
      <button
        type="button"
        onClick={addLine}
        className="mt-2 rounded-xl border border-dashed border-zinc-300 px-4 text-caption font-semibold text-zinc-700 hover:border-[#5B9BD5] hover:text-[#1B3A5C]"
      >
        + Add a line
      </button>
    </div>
  );
}

function VideoEditor({
  videos,
  onChange,
  onUpload,
  onRemoveFile,
  uploadPercent,
  note,
}: {
  videos: {title: string; url: string}[];
  onChange: (videos: {title: string; url: string}[]) => void;
  onUpload: (file: File) => void;
  onRemoveFile: (url: string) => void;
  uploadPercent: number | null;
  note: Note | null;
}) {
  const [link, setLink] = useState("");
  const [linkError, setLinkError] = useState(false);
  const uploading = uploadPercent !== null;

  function removeAt(i: number) {
    const removed = videos[i];
    onChange(videos.filter((_, idx) => idx !== i));
    if (removed.url && !youTubeId(removed.url)) onRemoveFile(removed.url);
  }

  // Returns true when the text was a YouTube link and got added.
  function addLink(text: string): boolean {
    const ytId = youTubeId(text);
    if (!ytId) return false;
    const url = youTubeWatchUrl(ytId);
    if (!videos.some((v) => v.url === url)) onChange([...videos, {title: "", url}]);
    setLink("");
    setLinkError(false);
    return true;
  }

  return (
    <div>
      {videos.length > 0 && (
        <div className="mb-5 flex flex-col gap-4">
          {videos.map((v, i) => {
            const ytId = youTubeId(v.url);
            return (
              <div key={v.url || i} className="flex flex-col sm:flex-row gap-4 rounded-xl border border-zinc-200 p-3">
                {ytId ? (
                  <iframe
                    src={youTubeEmbed(ytId)}
                    title={v.title || "YouTube video"}
                    allow="encrypted-media; picture-in-picture; fullscreen"
                    allowFullScreen
                    className="w-full sm:w-64 aspect-video rounded-lg bg-black flex-none"
                  />
                ) : (
                  <video src={v.url} controls className="w-full sm:w-64 aspect-video rounded-lg bg-black flex-none" />
                )}
                <div className="flex-1 flex flex-col gap-2">
                  <label className="block">
                    <span className={LABEL}>Video name (shown on the kiosk)</span>
                    <input
                      value={v.title}
                      placeholder="e.g. Test Drive"
                      onChange={(e) => {
                        const next = [...videos];
                        next[i] = {...next[i], title: e.target.value};
                        onChange(next);
                      }}
                      className={INPUT}
                    />
                  </label>
                  <button
                    type="button"
                    onClick={() => removeAt(i)}
                    className="self-start rounded-lg border border-zinc-300 px-4 text-caption font-semibold text-zinc-600 hover:bg-zinc-50"
                  >
                    Remove this video
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <DropZone accept="video/*" onFiles={(files) => onUpload(files[0])} busy={uploading} className="min-h-40 p-5">
          {uploading ? (
            <>
              <span className="text-body font-bold text-zinc-900">Uploading video… {uploadPercent}%</span>
              <span className="mt-3 h-2 w-full max-w-xs overflow-hidden rounded-full bg-zinc-200">
                <span className="block h-full bg-[#5B9BD5] transition-all" style={{width: `${uploadPercent}%`}} />
              </span>
              <span className="mt-2 text-caption text-zinc-500">Keep this page open until it finishes.</span>
            </>
          ) : (
            <>
              <span className="text-body font-bold text-zinc-900">+ Upload a video</span>
              <span className="mt-1 text-caption text-zinc-500">Tap to choose a video, or drag one here.</span>
            </>
          )}
        </DropZone>

        <div className="flex min-h-40 flex-col justify-center rounded-2xl border-2 border-dashed border-zinc-300 bg-zinc-50 p-5">
          <span className="text-body font-bold text-zinc-900">Or use a YouTube video</span>
          <span className="mt-1 mb-3 text-caption text-zinc-500">Paste the link here and it&apos;s added right away.</span>
          <div className="flex gap-2">
            <input
              type="url"
              value={link}
              placeholder="https://youtube.com/watch?v=…"
              onChange={(e) => {
                setLink(e.target.value);
                setLinkError(false);
              }}
              onPaste={(e) => {
                if (addLink(e.clipboardData.getData("text"))) e.preventDefault();
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  if (!addLink(link)) setLinkError(true);
                }
              }}
              className={`${INPUT} min-w-0 ${linkError ? "border-red-500" : ""}`}
            />
            <button
              type="button"
              onClick={() => {
                if (!addLink(link)) setLinkError(true);
              }}
              disabled={!link.trim()}
              className="flex-none rounded-xl bg-zinc-900 px-5 text-body font-semibold text-white hover:bg-zinc-700 disabled:bg-zinc-300"
            >
              Add
            </button>
          </div>
          {linkError && (
            <p className="mt-2 text-caption font-semibold text-red-600">
              That doesn&apos;t look like a YouTube link. Copy it from the YouTube Share button.
            </p>
          )}
        </div>
      </div>
      <NoteLine note={note} />
    </div>
  );
}

export default function CarForm({mode, car, former = false}: {mode: "new" | "edit"; car?: Car; former?: boolean}) {
  const router = useRouter();
  const [id] = useState(() => car?.id ?? newCarId());
  const [initial] = useState<FormData>(() => {
    if (car) {
      const {id: _omit, ...rest} = car;
      return rest;
    }
    // New former residents start hidden so older kiosk builds skip them (see lib/carFilters.ts).
    return {...emptyCar(), former, hidden: former};
  });
  const [form, setForm] = useState<FormData>(initial);
  // What's on the kiosk right now, as text, so any difference means "unsaved".
  const [savedCopy, setSavedCopy] = useState(() => JSON.stringify(initial));
  const [saving, setSaving] = useState(false);
  const [justSaved, setJustSaved] = useState(false);
  const [saveError, setSaveError] = useState("");
  const [uploadingHero, setUploadingHero] = useState(false);
  const [heroNote, setHeroNote] = useState<Note | null>(null);
  const [photoProgress, setPhotoProgress] = useState<{done: number; total: number} | null>(null);
  const [photoNote, setPhotoNote] = useState<Note | null>(null);
  const [videoPercent, setVideoPercent] = useState<number | null>(null);
  const [videoNote, setVideoNote] = useState<Note | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [confirmLeave, setConfirmLeave] = useState(false);
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  // Replaced/removed files are deleted only after a successful save — until
  // then the live kiosk still shows them, so deleting early blanks it.
  const pendingDeletes = useRef<string[]>([]);
  // Files uploaded since the last save; thrown away again if changes are discarded.
  const freshUploads = useRef<string[]>([]);

  const dirty = JSON.stringify(form) !== savedCopy;
  const uploading = uploadingHero || photoProgress !== null || videoPercent !== null;
  const busy = saving || uploading;
  const isFormer = !!form.former;

  // Closing or reloading the tab with unsaved changes asks first.
  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  function deleteAfterSave(url: string) {
    pendingDeletes.current.push(url);
  }

  function change(patch: Partial<FormData>) {
    setForm((f) => ({...f, ...patch}));
    setJustSaved(false);
    setSaveError("");
  }

  function update<K extends keyof FormData>(key: K, value: FormData[K]) {
    change({[key]: value} as Partial<FormData>);
  }

  function updateSpec(key: SpecKey, items: string[]) {
    setForm((f) => ({...f, specs: {...f.specs, [key]: items}}));
    setJustSaved(false);
  }

  async function handleHero(file: File) {
    setUploadingHero(true);
    setHeroNote(null);
    try {
      // Trim and resize to the kiosk spec (2:1, ≤2000×1000, ≤~1 MB) before upload.
      const hero = await prepareHeroImage(file);
      const url = await uploadCarImage(id, hero.file);
      freshUploads.current.push(url);
      const oldUrl = form.heroImage;
      update("heroImage", url);
      if (oldUrl) deleteAfterSave(oldUrl);
      setHeroNote({error: false, text: "New main photo is ready. Press Save to put it on the kiosk."});
    } catch (err) {
      setHeroNote({error: true, text: err instanceof Error ? err.message : "Upload failed. Please try again."});
    } finally {
      setUploadingHero(false);
    }
  }

  async function handlePhotos(files: File[]) {
    setPhotoNote(null);
    setPhotoProgress({done: 0, total: files.length});
    const failed: string[] = [];
    let added = 0;
    for (const file of files) {
      try {
        const url = await uploadCarImage(id, await prepareGalleryImage(file));
        freshUploads.current.push(url);
        setForm((f) => ({...f, photos: [...f.photos, url]}));
        added++;
      } catch {
        failed.push(file.name);
      }
      setPhotoProgress((p) => p && {...p, done: p.done + 1});
    }
    setPhotoProgress(null);
    setJustSaved(false);
    if (failed.length) {
      setPhotoNote({
        error: true,
        text: `Couldn't add ${failed.join(", ")}. Use JPG or PNG photos and try again.`,
      });
    } else {
      setPhotoNote({
        error: false,
        text: `${added} photo${added === 1 ? "" : "s"} added. Press Save to put ${added === 1 ? "it" : "them"} on the kiosk.`,
      });
    }
  }

  function removePhoto(url: string) {
    update("photos", form.photos.filter((p) => p !== url));
    deleteAfterSave(url);
    setPhotoNote(null);
  }

  function movePhoto(i: number, by: -1 | 1) {
    const next = [...form.photos];
    const j = i + by;
    if (j < 0 || j >= next.length) return;
    [next[i], next[j]] = [next[j], next[i]];
    update("photos", next);
  }

  async function handleVideoUpload(file: File) {
    setVideoNote(null);
    setVideoPercent(0);
    try {
      const url = await uploadCarVideo(id, file, setVideoPercent);
      freshUploads.current.push(url);
      setForm((f) => ({...f, videos: [...f.videos, {title: "", url}]}));
      setJustSaved(false);
      setVideoNote({error: false, text: "Video added. Give it a name, then press Save."});
    } catch {
      setVideoNote({error: true, text: "That video didn't upload. Check the connection and try again."});
    } finally {
      setVideoPercent(null);
    }
  }

  async function handleSave(): Promise<boolean> {
    if (!form.shortName.trim()) {
      setSaveError("Give this vehicle a name before saving.");
      document.getElementById("car-name")?.scrollIntoView({behavior: "smooth", block: "center"});
      return false;
    }
    setSaving(true);
    setSaveError("");
    try {
      // Empty spec lines and untitled former names are tidied on the way out.
      const specs = Object.fromEntries(
        SPEC_SECTIONS.map((s) => [s.key, form.specs[s.key].map((l) => l.trim()).filter(Boolean)]),
      ) as unknown as CarSpec;
      const next: FormData = {...form, specs, model: form.model || form.shortName};
      await saveCar({id, ...next});
      const toDelete = pendingDeletes.current;
      pendingDeletes.current = [];
      freshUploads.current = [];
      await Promise.all(toDelete.map(deleteCarFile));
      setForm(next);
      setSavedCopy(JSON.stringify(next));
      setJustSaved(true);
      if (mode === "new") router.replace(`/admin/${id}`);
      return true;
    } catch {
      setSaveError("Couldn't save. Check the internet connection and press Save again.");
      return false;
    } finally {
      setSaving(false);
    }
  }

  function discard() {
    const kept = savedCopy;
    for (const url of freshUploads.current) {
      if (!kept.includes(url)) void deleteCarFile(url);
    }
    freshUploads.current = [];
    pendingDeletes.current = [];
    setForm(JSON.parse(kept) as FormData);
    setHeroNote(null);
    setPhotoNote(null);
    setVideoNote(null);
    setSaveError("");
    setConfirmDiscard(false);
  }

  function leave() {
    for (const url of freshUploads.current) {
      if (!savedCopy.includes(url)) void deleteCarFile(url);
    }
    router.push("/admin");
  }

  async function handleDelete() {
    setDeleting(true);
    await deleteCar(id);
    router.push("/admin");
  }

  return (
    <div className="pb-40">
      <button
        onClick={() => (dirty ? setConfirmLeave(true) : router.push("/admin"))}
        className="mb-6 rounded-xl border border-zinc-300 bg-white px-5 text-body font-semibold text-zinc-700 hover:bg-zinc-50"
      >
        ← Back to All Vehicles
      </button>

      <div className="flex flex-col gap-8">
        <Section title="The Basics">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="block" id="car-name">
              <span className={LABEL}>Name {isFormer ? "" : "(shown on the kiosk card)"}</span>
              <input
                value={form.shortName}
                placeholder="e.g. 911 GT3 RS"
                onChange={(e) => update("shortName", e.target.value)}
                className={`${INPUT} ${saveError && !form.shortName.trim() ? "border-red-500" : ""}`}
              />
            </label>
            <Field
              label="Model Year"
              type="number"
              value={form.year || ""}
              onChange={(v) => update("year", Number(v) || 0)}
              placeholder="e.g. 2022"
            />
            {isFormer ? (
              <NumberField
                label="Year Bought"
                value={form.yearBought}
                onChange={(v) => update("yearBought", v)}
                placeholder="e.g. 2020"
                hint="Former Residents are listed in this order."
              />
            ) : (
              <>
                <Field
                  label="Full Model Name"
                  value={form.model}
                  onChange={(v) => update("model", v)}
                  placeholder="Leave blank to use the name above"
                  hint="The big title on the car's own page."
                />
                <Field
                  label="Edition (optional)"
                  value={form.edition || ""}
                  onChange={(v) => update("edition", v)}
                  placeholder="e.g. Heritage Design Series"
                />
                <Field
                  label="Production Number (optional)"
                  value={form.productionNumber || ""}
                  onChange={(v) => update("productionNumber", v)}
                  placeholder="e.g. 123/1500"
                />
                <Field
                  label="US Count (optional)"
                  value={form.usCount || ""}
                  onChange={(v) => update("usCount", v)}
                  placeholder="e.g. ~300 in the United States"
                />
              </>
            )}
          </div>
          <label className="mt-4 block">
            <span className={LABEL}>Tagline</span>
            <textarea
              rows={3}
              value={form.tagline}
              placeholder="A sentence or two about this car"
              onChange={(e) => update("tagline", e.target.value)}
              className={`${INPUT} resize-y leading-relaxed`}
            />
          </label>

        </Section>

        <Section
          title="Main Photo"
          help="The picture of the car on the kiosk. A cut-out photo with no background looks best. It's trimmed and resized for you."
        >
          <DropZone accept="image/*" onFiles={(files) => handleHero(files[0])} busy={uploadingHero} className="p-5">
            <div className="relative w-full max-w-xl aspect-[2/1] rounded-xl bg-zinc-200/70 overflow-hidden">
              {form.heroImage ? (
                <Image src={form.heroImage} alt="" fill sizes="576px" className="object-contain" />
              ) : (
                <div className="absolute inset-0 flex items-center justify-center text-body text-zinc-400">
                  No photo yet
                </div>
              )}
            </div>
            <span className="mt-4 rounded-xl bg-zinc-900 px-6 py-3 text-body font-semibold text-white">
              {uploadingHero ? "Uploading…" : form.heroImage ? "Change Main Photo" : "+ Add Main Photo"}
            </span>
            <span className="mt-2 text-caption text-zinc-500">Tap to choose a photo, or drag one here.</span>
          </DropZone>
          <NoteLine note={heroNote} />
        </Section>

        <Section
          title="Photos"
          help="The gallery on the car's page. Add as many as you like at once. Big photos are shrunk automatically."
        >
          <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
            {form.photos.map((url, i) => (
              <div key={url} className="rounded-xl border border-zinc-200 bg-white overflow-hidden">
                <div className="relative aspect-video bg-zinc-100">
                  <Image src={url} alt="" fill sizes="320px" className="object-cover" />
                  <span className="absolute left-2 top-2 rounded-full bg-black/70 px-2.5 py-0.5 text-caption font-semibold text-white">
                    {i + 1}
                  </span>
                </div>
                <div className="flex items-center gap-2 p-2">
                  <button
                    type="button"
                    onClick={() => movePhoto(i, -1)}
                    disabled={i === 0}
                    aria-label="Move earlier"
                    className="rounded-lg border border-zinc-300 text-body text-zinc-700 hover:bg-zinc-50 disabled:opacity-30"
                  >
                    ←
                  </button>
                  <button
                    type="button"
                    onClick={() => movePhoto(i, 1)}
                    disabled={i === form.photos.length - 1}
                    aria-label="Move later"
                    className="rounded-lg border border-zinc-300 text-body text-zinc-700 hover:bg-zinc-50 disabled:opacity-30"
                  >
                    →
                  </button>
                  <button
                    type="button"
                    onClick={() => removePhoto(url)}
                    className="ml-auto rounded-lg border border-zinc-300 px-3 text-caption font-semibold text-zinc-600 hover:bg-zinc-50"
                  >
                    Remove
                  </button>
                </div>
              </div>
            ))}
            <DropZone
              accept="image/*"
              multiple
              onFiles={handlePhotos}
              busy={photoProgress !== null}
              className="min-h-44 p-4"
            >
              {photoProgress ? (
                <>
                  <span className="text-body font-bold text-zinc-900">
                    Uploading {Math.min(photoProgress.done + 1, photoProgress.total)} of {photoProgress.total}…
                  </span>
                  <span className="mt-3 h-2 w-full max-w-[12rem] overflow-hidden rounded-full bg-zinc-200">
                    <span
                      className="block h-full bg-[#5B9BD5] transition-all"
                      style={{width: `${(photoProgress.done / photoProgress.total) * 100}%`}}
                    />
                  </span>
                </>
              ) : (
                <>
                  <span className="text-4xl leading-none text-zinc-400">+</span>
                  <span className="mt-2 text-body font-bold text-zinc-900">Add Photos</span>
                  <span className="mt-1 text-caption text-zinc-500">Tap to choose, or drag photos here.</span>
                </>
              )}
            </DropZone>
          </div>
          <NoteLine note={photoNote} />
        </Section>

        <Section title="Videos" help="Upload a video file, or paste a YouTube link. Either works.">
          <VideoEditor
            videos={form.videos}
            onChange={(v) => update("videos", v)}
            onUpload={handleVideoUpload}
            onRemoveFile={deleteAfterSave}
            uploadPercent={videoPercent}
            note={videoNote}
          />
        </Section>

        <Section title="Performance Numbers" help="The three big numbers on the car's page. Just type the number.">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <NumberField
              label="Horsepower"
              value={form.horsepower}
              onChange={(v) => update("horsepower", v)}
              placeholder="e.g. 443"
              hint="hp"
            />
            <NumberField
              label="Top Speed"
              value={form.topSpeed}
              onChange={(v) => update("topSpeed", v)}
              placeholder="e.g. 182"
              hint="mph"
            />
            <NumberField
              label="0–60 mph"
              value={form.zeroToSixty}
              onChange={(v) => update("zeroToSixty", v)}
              placeholder="e.g. 3.6"
              step="0.1"
              hint="seconds"
            />
          </div>
        </Section>

        <Section
          title="Specifications"
          help="One fact per line. Press Enter to start the next line. Empty lines are ignored."
        >
          <div className="flex flex-col gap-6">
            {SPEC_SECTIONS.map((s) => (
              <ListEditor
                key={s.key}
                label={s.label}
                placeholder={s.placeholder}
                items={form.specs[s.key]}
                onChange={(items) => updateSpec(s.key, items)}
              />
            ))}
          </div>
        </Section>

        <Section title="Where It Appears">
          <div className="flex flex-col gap-6">
            {!isFormer && (
              <Toggle
                label="Show on Kiosk"
                description={
                  form.hidden
                    ? "Hidden. It stays here in the manager but isn't on the kiosk."
                    : "This vehicle appears in the garage."
                }
                on={!form.hidden}
                onChange={(visible) => update("hidden", !visible)}
              />
            )}
            <Toggle
              label="Former Resident"
              description={
                isFormer
                  ? "No longer owned. Listed under Former Residents on the kiosk."
                  : "Turn on when this car has been sold. It moves from the garage to Former Residents."
              }
              on={isFormer}
              // Former cars are saved hidden so older kiosk builds skip them (see lib/carFilters.ts).
              onChange={(on) => change({former: on, hidden: on})}
            />
          </div>
        </Section>

        {mode === "edit" && (
          <button
            type="button"
            onClick={() => setConfirmDelete(true)}
            className="self-start rounded-xl border border-red-200 px-5 text-caption font-semibold text-red-600 hover:bg-red-50"
          >
            Delete This Vehicle
          </button>
        )}
      </div>

      {/* Save bar: always in view, and loud whenever something isn't saved yet. */}
      <div
        className={`fixed bottom-0 left-0 right-0 z-30 border-t-4 px-6 py-4 transition-colors ${
          saveError
            ? "border-red-500 bg-red-50"
            : dirty
              ? "border-amber-400 bg-amber-50"
              : "border-zinc-200 bg-white"
        }`}
        role="status"
      >
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-4">
          <div className="min-w-0">
            {saveError ? (
              <p className="text-body font-bold text-red-700">{saveError}</p>
            ) : uploading ? (
              <p className="text-body font-bold text-zinc-900">Uploading… one moment.</p>
            ) : dirty ? (
              <>
                <p className="flex items-center gap-2 text-body font-bold text-amber-900">
                  <span className="h-3 w-3 flex-none rounded-full bg-amber-500 animate-pulse" />
                  You have unsaved changes
                </p>
                <p className="text-caption text-amber-800">
                  Nothing changes on the kiosk until you press {mode === "new" ? "Add Vehicle" : "Save Changes"}.
                </p>
              </>
            ) : justSaved ? (
              <p className="text-body font-bold text-green-700">✓ Saved. The kiosk is up to date.</p>
            ) : (
              <p className="text-body text-zinc-500">
                {mode === "new" ? "Fill in the details, then add the vehicle." : "Everything is saved."}
              </p>
            )}
          </div>
          <div className="flex flex-none items-center gap-3">
            {dirty && mode === "edit" && !busy && (
              <button
                type="button"
                onClick={() => setConfirmDiscard(true)}
                className="rounded-xl border border-zinc-300 bg-white px-5 text-body font-semibold text-zinc-700 hover:bg-zinc-50"
              >
                Undo Changes
              </button>
            )}
            <button
              onClick={handleSave}
              disabled={busy || !dirty}
              className={`rounded-xl px-10 py-4 text-body font-bold text-white transition-all ${
                dirty && !busy
                  ? "bg-[#1B3A5C] shadow-lg ring-4 ring-amber-300 hover:bg-[#5B9BD5]"
                  : "bg-zinc-300"
              }`}
            >
              {saving ? "Saving…" : mode === "new" ? "Add Vehicle" : dirty ? "Save Changes" : "Saved"}
            </button>
          </div>
        </div>
      </div>

      {confirmLeave && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-6"
          data-nav-scope
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-sm rounded-2xl bg-white p-6 shadow-2xl">
            <h2 className="text-xl font-bold text-zinc-900">Save your changes first?</h2>
            <p className="mt-2 text-body text-zinc-600 leading-relaxed">
              You&apos;ve changed things on this vehicle that aren&apos;t saved yet.
            </p>
            <div className="mt-6 flex flex-col gap-3">
              <button
                onClick={async () => {
                  setConfirmLeave(false);
                  if (await handleSave()) router.push("/admin");
                }}
                disabled={busy}
                className="w-full rounded-xl bg-[#1B3A5C] py-4 text-body font-semibold text-white hover:bg-[#5B9BD5] disabled:opacity-50"
              >
                Save and Go Back
              </button>
              <button
                onClick={leave}
                className="w-full rounded-xl border border-zinc-300 py-4 text-body font-semibold text-zinc-700 hover:bg-zinc-50"
              >
                Go Back Without Saving
              </button>
              <button
                onClick={() => setConfirmLeave(false)}
                className="w-full rounded-xl py-4 text-body font-semibold text-zinc-500 hover:bg-zinc-50"
              >
                Keep Editing
              </button>
            </div>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={confirmDiscard}
        title="Undo your changes?"
        message="Everything goes back to how it was the last time you saved."
        confirmLabel="Yes, Undo Them"
        cancelLabel="Keep Editing"
        onConfirm={discard}
        onCancel={() => setConfirmDiscard(false)}
      />

      <ConfirmDialog
        open={confirmDelete}
        title="Delete this vehicle?"
        message={`"${form.shortName || "This vehicle"}" will be permanently removed from the kiosk. This can't be undone.`}
        confirmLabel={deleting ? "Deleting…" : "Yes, Delete It"}
        danger
        onConfirm={handleDelete}
        onCancel={() => setConfirmDelete(false)}
      />
    </div>
  );
}
