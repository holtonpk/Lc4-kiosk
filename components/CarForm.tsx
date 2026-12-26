"use client";
import {useRef, useState} from "react";
import {useRouter} from "next/navigation";
import Image from "next/image";
import {emptyCar, newCarId, saveCar, deleteCar, type Car, type CarSpec} from "@/lib/cars";
import {uploadCarImage, uploadCarVideo, deleteCarFile} from "@/lib/storage";
import {prepareHeroImage} from "@/lib/heroImage";
import {youTubeId, youTubeEmbed, youTubeWatchUrl} from "@/lib/youtube";
import {PAINTS, paintHex} from "@/lib/paint";
import ConfirmDialog from "@/components/ConfirmDialog";

type SpecKey = keyof CarSpec;

const SPEC_SECTIONS: {key: SpecKey; label: string; placeholder: string}[] = [
  {key: "engine", label: "Engine", placeholder: "e.g. 3.0L Twin-Turbocharged Flat-Six"},
  {
    key: "drivetrain",
    label: "Drivetrain & Transmission",
    placeholder: "e.g. Rear-Wheel Drive",
  },
  {key: "performance", label: "Performance", placeholder: "e.g. 0–60 mph: 3.6 seconds"},
  {key: "dimensions", label: "Body & Dimensions", placeholder: "e.g. Length: 178.2 in"},
];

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
      <span className="block text-caption font-semibold text-zinc-700 mb-1.5">{label}</span>
      <input
        type={type}
        value={value}
        placeholder={placeholder}
        onChange={(e) => onChange(e.target.value)}
        className="w-full rounded-xl border border-zinc-300 px-4 py-3 text-body text-zinc-900 focus:border-zinc-900 focus:outline-none"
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
      <span
        className={`relative h-8 w-14 flex-none rounded-full transition-colors ${
          on ? "bg-[#5B9BD5]" : "bg-zinc-300"
        }`}
      >
        <span
          className={`absolute top-1 left-1 h-6 w-6 rounded-full bg-white shadow transition-transform ${
            on ? "translate-x-6" : ""
          }`}
        />
      </span>
    </button>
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
      <span className="block text-caption font-semibold text-zinc-700 mb-1.5">{label}</span>
      <input
        type="number"
        step={step}
        value={value ?? ""}
        placeholder={placeholder}
        onChange={(e) => onChange(e.target.value === "" ? undefined : Number(e.target.value))}
        className="w-full rounded-xl border border-zinc-300 px-4 py-3 text-body text-zinc-900 focus:border-zinc-900 focus:outline-none"
      />
      {hint && <span className="block text-caption text-zinc-400 mt-1">{hint}</span>}
    </label>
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
  return (
    <div>
      <span className="block text-caption font-semibold text-zinc-700 mb-1.5">{label}</span>
      <div className="flex flex-col gap-2">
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
              className="flex-1 rounded-xl border border-zinc-300 px-4 py-3 text-body text-zinc-900 focus:border-zinc-900 focus:outline-none"
            />
            <button
              type="button"
              onClick={() => onChange(items.filter((_, idx) => idx !== i))}
              className="w-11 rounded-xl border border-zinc-300 text-zinc-500 hover:bg-zinc-50"
              aria-label="Remove"
            >
              ×
            </button>
          </div>
        ))}
      </div>
      <button
        type="button"
        onClick={() => onChange([...items, ""])}
        className="mt-2 text-caption font-semibold text-zinc-700 hover:text-zinc-900"
      >
        + Add Detail
      </button>
    </div>
  );
}

function VideoEditor({
  videos,
  onChange,
  onUpload,
  onRemoveFile,
  uploading,
}: {
  videos: {title: string; url: string}[];
  onChange: (videos: {title: string; url: string}[]) => void;
  onUpload: (file: File) => void;
  onRemoveFile: (url: string) => void;
  uploading: boolean;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [link, setLink] = useState("");
  const [linkError, setLinkError] = useState(false);

  function removeAt(i: number) {
    const removed = videos[i];
    onChange(videos.filter((_, idx) => idx !== i));
    if (removed.url && !youTubeId(removed.url)) onRemoveFile(removed.url);
  }

  function addLink() {
    const ytId = youTubeId(link);
    if (!ytId) {
      setLinkError(true);
      return;
    }
    onChange([...videos, {title: "", url: youTubeWatchUrl(ytId)}]);
    setLink("");
  }

  return (
    <div>
      <div className="flex flex-col gap-4">
        {videos.map((v, i) => {
          const ytId = youTubeId(v.url);
          return (
            <div key={v.url || i} className="flex flex-col sm:flex-row gap-3 rounded-xl border border-zinc-200 p-3">
              {ytId ? (
                <iframe
                  src={youTubeEmbed(ytId)}
                  title={v.title || "YouTube video"}
                  allow="encrypted-media; picture-in-picture; fullscreen"
                  allowFullScreen
                  className="w-full sm:w-56 aspect-video rounded-lg bg-black flex-none"
                />
              ) : (
                <video src={v.url} controls className="w-full sm:w-56 aspect-video rounded-lg bg-black flex-none" />
              )}
              <div className="flex-1 flex flex-col gap-2">
                <span className="text-caption font-semibold uppercase tracking-wider text-zinc-400">
                  {ytId ? "YouTube" : "Uploaded"}
                </span>
                <input
                  value={v.title}
                  placeholder="Video title, e.g. Test Drive"
                  onChange={(e) => {
                    const next = [...videos];
                    next[i] = {...next[i], title: e.target.value};
                    onChange(next);
                  }}
                  className="rounded-lg border border-zinc-300 px-3 py-2.5 text-body text-zinc-900 focus:border-zinc-900 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => removeAt(i)}
                  className="self-start rounded-lg border border-zinc-300 text-zinc-500 px-3 py-1.5 text-caption hover:bg-zinc-50"
                >
                  Remove Video
                </button>
              </div>
            </div>
          );
        })}
      </div>
      <div className="mt-4 flex flex-col sm:flex-row gap-3">
        <input
          ref={inputRef}
          type="file"
          accept="video/*"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) onUpload(file);
            if (inputRef.current) inputRef.current.value = "";
          }}
          className="hidden"
          id="video-upload"
        />
        <label
          htmlFor="video-upload"
          className="flex-none cursor-pointer rounded-xl bg-zinc-900 px-5 py-3 text-body font-semibold text-white hover:bg-zinc-700"
        >
          {uploading ? "Uploading…" : "+ Upload Video"}
        </label>
        <div className="flex-1 flex gap-2">
          <input
            type="url"
            value={link}
            placeholder="Paste a YouTube link"
            onChange={(e) => {
              setLink(e.target.value);
              setLinkError(false);
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                addLink();
              }
            }}
            className={`flex-1 min-w-0 rounded-xl border px-3 py-2.5 text-body text-zinc-900 focus:outline-none ${
              linkError ? "border-red-500 focus:border-red-500" : "border-zinc-300 focus:border-zinc-900"
            }`}
          />
          <button
            type="button"
            onClick={addLink}
            disabled={!link.trim()}
            className="flex-none rounded-xl border border-zinc-900 px-5 py-3 text-body font-semibold text-zinc-900 hover:bg-zinc-50 disabled:border-zinc-300 disabled:text-zinc-400"
          >
            + Add Link
          </button>
        </div>
      </div>
      {linkError && (
        <p className="mt-2 text-caption text-red-600">That doesn&apos;t look like a YouTube video link.</p>
      )}
    </div>
  );
}

export default function CarForm({mode, car, former = false}: {mode: "new" | "edit"; car?: Car; former?: boolean}) {
  const router = useRouter();
  const [id] = useState(() => car?.id ?? newCarId());
  const [form, setForm] = useState<Omit<Car, "id">>(() => {
    if (car) {
      const {id: _omit, ...rest} = car;
      return rest;
    }
    // New former residents start hidden so older kiosk builds skip them (see lib/carFilters.ts).
    return {...emptyCar(), former, hidden: former};
  });
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [uploadingHero, setUploadingHero] = useState(false);
  const [heroNote, setHeroNote] = useState<{error: boolean; text: string} | null>(null);
  const [uploadingPhotos, setUploadingPhotos] = useState(false);
  const [uploadingVideo, setUploadingVideo] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const heroInputRef = useRef<HTMLInputElement>(null);
  const photosInputRef = useRef<HTMLInputElement>(null);
  // Replaced/removed files are deleted only after a successful save — until
  // then the live kiosk still shows them, so deleting early blanks it.
  const pendingDeletes = useRef<string[]>([]);

  function deleteAfterSave(url: string) {
    pendingDeletes.current.push(url);
  }

  function update<K extends keyof Omit<Car, "id">>(key: K, value: Omit<Car, "id">[K]) {
    setForm((f) => ({...f, [key]: value}));
    setSaved(false);
  }

  function updateSpec(key: SpecKey, items: string[]) {
    setForm((f) => ({...f, specs: {...f.specs, [key]: items}}));
    setSaved(false);
  }

  async function handleHeroChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingHero(true);
    setHeroNote(null);
    try {
      // Trim and resize to the kiosk spec (2:1, ≤2000×1000, ≤~1 MB) before upload.
      const hero = await prepareHeroImage(file);
      const url = await uploadCarImage(id, hero.file);
      const oldUrl = form.heroImage;
      update("heroImage", url);
      if (oldUrl) deleteAfterSave(oldUrl);
      setHeroNote({
        error: false,
        text: `${hero.trimmed ? "Trimmed and resized" : "Resized"} to ${hero.width}×${hero.height}, ${Math.round(hero.file.size / 1000)} KB`,
      });
    } catch (err) {
      setHeroNote({error: true, text: err instanceof Error ? err.message : "Upload failed. Please try again."});
    } finally {
      setUploadingHero(false);
      if (heroInputRef.current) heroInputRef.current.value = "";
    }
  }

  async function handlePhotosAdd(e: React.ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;
    setUploadingPhotos(true);
    const urls = await Promise.all(files.map((f) => uploadCarImage(id, f)));
    setForm((f) => ({...f, photos: [...f.photos, ...urls]}));
    setSaved(false);
    setUploadingPhotos(false);
    if (photosInputRef.current) photosInputRef.current.value = "";
  }

  async function removePhoto(url: string) {
    setForm((f) => ({...f, photos: f.photos.filter((p) => p !== url)}));
    setSaved(false);
    deleteAfterSave(url);
  }

  async function handleVideoUpload(file: File) {
    setUploadingVideo(true);
    const url = await uploadCarVideo(id, file);
    setForm((f) => ({...f, videos: [...f.videos, {title: "", url}]}));
    setSaved(false);
    setUploadingVideo(false);
  }

  async function handleSave() {
    setSaving(true);
    // Former residents only have a short name; keep the full name in step.
    await saveCar({id, ...form, model: form.former ? form.model || form.shortName : form.model});
    const toDelete = pendingDeletes.current;
    pendingDeletes.current = [];
    await Promise.all(toDelete.map(deleteCarFile));
    setSaving(false);
    setSaved(true);
    if (mode === "new") router.replace(`/admin/${id}`);
  }

  async function handleDelete() {
    setDeleting(true);
    await deleteCar(id);
    router.push("/admin");
  }

  const busy = saving || uploadingHero || uploadingPhotos || uploadingVideo;

  return (
    <div className="pb-32">
      <button
        onClick={() => router.push("/admin")}
        className="mb-6 text-caption font-semibold text-zinc-500 hover:text-zinc-900"
      >
        ← Back to All Vehicles
      </button>

      <div className="flex flex-col gap-8">
        {/* Visibility */}
        <section className="rounded-2xl bg-white p-6 shadow flex flex-col gap-6">
          <Toggle
            label="Former Resident"
            description={
              form.former
                ? "No longer owned. Listed under Former Residents on the kiosk."
                : "Turn on when this car has been sold. It moves from the garage to Former Residents."
            }
            on={!!form.former}
            onChange={(on) => update("former", on)}
          />
          {!form.former && (
            <Toggle
              label="Show on Kiosk"
              description={
                form.hidden
                  ? "Hidden from the garage. It stays here in the admin for later."
                  : "This vehicle appears in the garage."
              }
              on={!form.hidden}
              onChange={(visible) => update("hidden", !visible)}
            />
          )}
        </section>

        {/* Former resident details */}
        {form.former && (
          <section className="rounded-2xl bg-white p-6 shadow">
            <h2 className="text-body font-bold text-zinc-900 mb-4">Former Resident Details</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Field
                label="Name"
                value={form.shortName}
                onChange={(v) => update("shortName", v)}
                placeholder="e.g. 911 GT3 RS"
              />
              <Field
                label="Model Year"
                type="number"
                value={form.year}
                onChange={(v) => update("year", Number(v) || 0)}
              />
              <NumberField
                label="Year Bought"
                value={form.yearBought}
                onChange={(v) => update("yearBought", v)}
                placeholder="e.g. 2020"
                hint="Former Residents are listed in this order."
              />
              <Field
                label="Color (for your reference, not shown on the kiosk)"
                value={form.color || ""}
                onChange={(v) => {
                  update("color", v);
                  const hex = paintHex(v);
                  if (hex) update("colorHex", hex);
                }}
                placeholder="e.g. Lizard Green"
              />
            </div>
            <div className="mt-4">
              <span className="block text-caption font-semibold text-zinc-700 mb-1.5">Color Swatch</span>
              <div className="flex flex-wrap items-center gap-2">
                {PAINTS.map((paint) => (
                  <button
                    key={paint.name}
                    type="button"
                    onClick={() => {
                      update("color", paint.name);
                      update("colorHex", paint.hex);
                    }}
                    className={`flex items-center gap-2 rounded-full border px-3 text-caption font-semibold text-zinc-700 hover:bg-zinc-50 ${
                      form.colorHex === paint.hex ? "border-zinc-900" : "border-zinc-300"
                    }`}
                  >
                    <span
                      className="h-5 w-5 flex-none rounded-full border border-zinc-300"
                      style={{backgroundColor: paint.hex}}
                    />
                    {paint.name}
                  </button>
                ))}
                <label className="flex items-center gap-2 rounded-full border border-zinc-300 px-3 text-caption font-semibold text-zinc-700">
                  <input
                    type="color"
                    value={form.colorHex || "#888888"}
                    onChange={(e) => update("colorHex", e.target.value)}
                    className="h-8 w-8 min-h-0 flex-none cursor-pointer border-0 bg-transparent p-0"
                    style={{minHeight: 0}}
                  />
                  Custom
                </label>
              </div>
            </div>
          </section>
        )}

        {/* Everything below is for cars in the garage; a former resident keeps it saved but unused. */}
        {!form.former && (
          <>

        {/* Basic info */}
        <section className="rounded-2xl bg-white p-6 shadow">
          <h2 className="text-body font-bold text-zinc-900 mb-4">Basic Info</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field
              label="Short Name (shown on kiosk cards)"
              value={form.shortName}
              onChange={(v) => update("shortName", v)}
              placeholder="e.g. 911 Spirit 70"
            />
            <Field
              label="Full Model Name"
              value={form.model}
              onChange={(v) => update("model", v)}
              placeholder="e.g. 911 Spirit 70"
            />
            <Field
              label="Year"
              type="number"
              value={form.year}
              onChange={(v) => update("year", Number(v) || 0)}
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
          </div>
          <div className="mt-4">
            <Field
              label="Tagline"
              value={form.tagline}
              onChange={(v) => update("tagline", v)}
              placeholder="A short line about this car"
            />
          </div>
        </section>

        {/* Performance stats */}
        <section className="rounded-2xl bg-white p-6 shadow">
          <h2 className="text-body font-bold text-zinc-900 mb-4">Performance Stats</h2>
          <p className="text-caption text-zinc-500 mb-4">
            These power the animated stat pills shown on the kiosk vehicle page.
          </p>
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
        </section>

          </>
        )}

        {/* Hero image — garage cards and the Former Residents timeline both use it */}
        <section className="rounded-2xl bg-white p-6 shadow">
          <h2 className="text-body font-bold text-zinc-900 mb-4">Main Photo</h2>
          <div className="flex items-center gap-5">
            <div className="relative w-56 aspect-[2/1] rounded-xl bg-zinc-100 overflow-hidden flex-none">
              {form.heroImage ? (
                <Image src={form.heroImage} alt="" fill className="object-contain" />
              ) : (
                <div className="absolute inset-0 flex items-center justify-center text-caption text-zinc-400 text-center px-2">
                  No photo yet
                </div>
              )}
            </div>
            <div>
              <input
                ref={heroInputRef}
                type="file"
                accept="image/*"
                onChange={handleHeroChange}
                className="hidden"
                id="hero-upload"
              />
              <label
                htmlFor="hero-upload"
                className="inline-block cursor-pointer rounded-xl bg-zinc-900 px-5 py-3 text-body font-semibold text-white hover:bg-zinc-700"
              >
                {uploadingHero ? "Uploading…" : "Change Main Photo"}
              </label>
              <p className={`mt-2 text-caption ${heroNote?.error ? "text-red-600" : "text-zinc-500"}`}>
                {heroNote?.text ?? "Cut-out PNG works best. It's trimmed to the car and resized for the kiosk automatically."}
              </p>
            </div>
          </div>
        </section>

        {!form.former && (
          <>
        {/* Specs */}
        <section className="rounded-2xl bg-white p-6 shadow flex flex-col gap-6">
          <h2 className="text-body font-bold text-zinc-900">Specifications</h2>
          {SPEC_SECTIONS.map((s) => (
            <ListEditor
              key={s.key}
              label={s.label}
              placeholder={s.placeholder}
              items={form.specs[s.key]}
              onChange={(items) => updateSpec(s.key, items)}
            />
          ))}
        </section>

        {/* Videos */}
        <section className="rounded-2xl bg-white p-6 shadow">
          <h2 className="text-body font-bold text-zinc-900 mb-4">Videos</h2>
          <VideoEditor
            videos={form.videos}
            onChange={(v) => update("videos", v)}
            onUpload={handleVideoUpload}
            onRemoveFile={deleteAfterSave}
            uploading={uploadingVideo}
          />
        </section>

        {/* Photos */}
        <section className="rounded-2xl bg-white p-6 shadow">
          <h2 className="text-body font-bold text-zinc-900 mb-4">Photos</h2>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 mb-4">
            {form.photos.map((url) => (
              <div key={url} className="relative aspect-video rounded-xl bg-zinc-100 overflow-hidden group">
                <Image src={url} alt="" fill className="object-cover" />
                <button
                  type="button"
                  onClick={() => removePhoto(url)}
                  className="absolute top-2 right-2 w-8 h-8 rounded-full bg-black/70 text-white text-body flex items-center justify-center hover:bg-black"
                  aria-label="Remove photo"
                >
                  ×
                </button>
              </div>
            ))}
          </div>
          <input
            ref={photosInputRef}
            type="file"
            accept="image/*"
            multiple
            onChange={handlePhotosAdd}
            className="hidden"
            id="photos-upload"
          />
          <label
            htmlFor="photos-upload"
            className="inline-block cursor-pointer rounded-xl bg-zinc-900 px-5 py-3 text-body font-semibold text-white hover:bg-zinc-700"
          >
            {uploadingPhotos ? "Uploading…" : "+ Add Photos"}
          </label>
        </section>

          </>
        )}

        {mode === "edit" && (
          <button
            type="button"
            onClick={() => setConfirmDelete(true)}
            className="self-start text-caption font-semibold text-red-600 hover:text-red-700"
          >
            Delete This Vehicle
          </button>
        )}
      </div>

      {/* Sticky save bar */}
      <div className="fixed bottom-0 left-0 right-0 bg-white border-t border-zinc-200 px-6 py-4 flex items-center justify-end gap-4 z-30">
        {saved && !busy && (
          <span className="text-green-600 font-semibold">Saved ✓</span>
        )}
        <button
          onClick={handleSave}
          disabled={busy}
          className="rounded-xl bg-[#5B9BD5] px-8 py-4 text-body font-semibold text-white shadow hover:bg-[#1B3A5C] transition-colors disabled:opacity-50"
        >
          {saving ? "Saving…" : "Save Changes"}
        </button>
      </div>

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
