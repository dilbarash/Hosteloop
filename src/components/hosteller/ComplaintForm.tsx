"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import { ArrowLeft, Camera, Check, ChevronDown, Loader2, Minus, Plus } from "lucide-react";
import {
  ALLOWED_UPLOAD_MIME_TYPES,
  COMPLAINT_CATEGORIES,
  EMERGENCY_DISCLAIMER,
  HOSTEL_BLOCKS,
  MAX_ACTIVE_COMPLAINTS_PER_STUDENT,
  PRIORITIES,
  PRIORITY_LABELS,
} from "@/lib/constants";
import type {
  ComplaintCategory,
  ComplaintPriority,
  ComplaintView,
  PublicUser,
} from "@/types/hostelloop";
import { createComplaint, errorText, findDuplicates, uploadPhoto } from "./api";
import { clearDraft, readDraft, saveDraft, type ReportDraft } from "./draft";
import { DuplicateMatches } from "./DuplicateMatches";
import { JoinedPanel } from "./JoinedPanel";
import { CATEGORY_ICONS } from "./progress";
import { shrinkPhoto } from "./shrinkPhoto";
import { TicketPreview } from "./TicketPreview";
import {
  choiceClass,
  ErrorNote,
  fieldClass,
  labelClass,
  primaryButton,
  secondaryButton,
  textLink,
} from "./ui";

const legendClass = "text-lg font-bold text-[#142B50]";

const URGENCY_HINTS: Record<ComplaintPriority, string> = {
  LOW: "It's annoying, but you can live with it for now.",
  MEDIUM: "It gets in the way of daily life.",
  HIGH: "It's damaging something, or you can't use the room properly.",
};

type FieldName = "category" | "block" | "floor" | "room" | "title" | "description";
type FieldErrors = Partial<Record<FieldName, string>>;

interface ComplaintFormProps {
  user: PublicUser;
  /** A finished ticket to copy when the problem has come back. */
  source?: ComplaintView;
  activeCount: number;
  onCancel: () => void;
  onCreated: (complaint: ComplaintView) => void;
}

interface CheckResult {
  key: string;
  matches: ComplaintView[];
  failed: boolean;
}

function isValidFloor(floor: string): boolean {
  return /^\d{1,2}$/.test(floor) && Number(floor) <= 20;
}

function FieldError({ name, errors }: { name: FieldName; errors: FieldErrors }) {
  return errors[name] ? (
    <p id={`${name}-error`} className="mt-1.5 text-sm font-medium text-rose-700">
      {errors[name]}
    </p>
  ) : null;
}

export function ComplaintForm({
  user,
  source,
  activeCount,
  onCancel,
  onCreated,
}: ComplaintFormProps) {
  const [category, setCategory] = useState<string>(source?.category ?? "");
  const startBlock = source?.block ?? user.block ?? "";
  const [block, setBlock] = useState(
    (HOSTEL_BLOCKS as readonly string[]).includes(startBlock) ? startBlock : ""
  );
  const [floor, setFloor] = useState((source?.floor ?? user.floor)?.toString() ?? "");
  const [room, setRoom] = useState(source?.room_number ?? user.room_number ?? "");
  const [title, setTitle] = useState(source?.title ?? "");
  const [description, setDescription] = useState(
    source
      ? `This came back after ${source.ticket_code} was closed. ${source.description}`.slice(0, 2000)
      : ""
  );
  const [priority, setPriority] = useState<string>(source?.priority ?? "MEDIUM");
  const [isSensitive, setIsSensitive] = useState(source?.is_sensitive ?? false);

  const [photo, setPhoto] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const [shrinking, setShrinking] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [uploaded, setUploaded] = useState<{ file: File; url: string } | null>(null);
  const photoRequest = useRef(0);

  const [check, setCheck] = useState<CheckResult | null>(null);
  const [checkAttempt, setCheckAttempt] = useState(0);
  // Ticket IDs the student has said are not their problem.
  const [ruledOut, setRuledOut] = useState<readonly string[]>([]);
  const [joined, setJoined] = useState<ComplaintView | null>(null);

  const [savedDraft, setSavedDraft] = useState<ReportDraft | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});

  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  // Offer an unfinished report after hydration, since the server can't see it.
  useEffect(() => {
    if (source) return;
    const timer = setTimeout(() => setSavedDraft(readDraft(user.id)), 0);
    return () => clearTimeout(timer);
  }, [source, user.id]);

  const edited =
    title !== (source?.title ?? "") || (!source && description !== "");
  useEffect(() => {
    // Private reports are never written to browser storage.
    if (isSensitive) clearDraft(user.id);
    else if (edited) {
      saveDraft(user.id, { category, block, floor, room, title, description, priority });
    }
  }, [edited, isSensitive, user.id, category, block, floor, room, title, description, priority]);

  const checkKey =
    category && block && isValidFloor(floor)
      ? `${category}|${block}|${floor}|${checkAttempt}`
      : null;

  useEffect(() => {
    if (!checkKey) return;
    const controller = new AbortController();
    findDuplicates({ category, block, floor }, controller.signal)
      .then((matches) => {
        if (!controller.signal.aborted) setCheck({ key: checkKey, matches, failed: false });
      })
      .catch(() => {
        if (!controller.signal.aborted) setCheck({ key: checkKey, matches: [], failed: true });
      });
    return () => controller.abort();
  }, [checkKey, category, block, floor]);

  useEffect(() => {
    if (!previewUrl) return;
    return () => URL.revokeObjectURL(previewUrl);
  }, [previewUrl]);

  const current = check && check.key === checkKey ? check : null;
  const checking = checkKey !== null && current === null;
  const isRuledOut = (matches: ComplaintView[]) => matches.every((m) => ruledOut.includes(m.id));
  const atLimit = activeCount >= MAX_ACTIVE_COMPLAINTS_PER_STUDENT;

  /** Clears a field's error, and forgets duplicate answers when the place changes. */
  function touched(field: FieldName) {
    setFieldErrors((errors) => ({ ...errors, [field]: undefined }));
    if (field === "category" || field === "block" || field === "floor") setRuledOut([]);
  }

  function aria(field: FieldName) {
    return {
      "aria-invalid": fieldErrors[field] ? true : undefined,
      "aria-describedby": fieldErrors[field] ? `${field}-error` : undefined,
    };
  }

  function restoreDraft(draft: ReportDraft) {
    setCategory(draft.category);
    setBlock(draft.block);
    setFloor(draft.floor);
    setRoom(draft.room);
    setTitle(draft.title);
    setDescription(draft.description);
    setPriority(draft.priority);
    setRuledOut([]);
    setSavedDraft(null);
  }

  async function choosePhoto(file: File | null) {
    const request = ++photoRequest.current;
    setPhotoError(null);
    setShrinking(false);
    if (!file) {
      setPhoto(null);
      setPreviewUrl(null);
      return;
    }
    if (!(ALLOWED_UPLOAD_MIME_TYPES as readonly string[]).includes(file.type)) {
      setPhotoError("That photo can't be used. Choose a JPEG, PNG or WebP image.");
      return;
    }
    setShrinking(true);
    const ready = await shrinkPhoto(file);
    // A newer choice, or leaving the form, wins over this one.
    if (request !== photoRequest.current || !mounted.current) return;
    setShrinking(false);
    if (!ready) {
      setPhotoError("That photo is too large to send. Choose a smaller one.");
      return;
    }
    setPhoto(ready);
    setPreviewUrl(URL.createObjectURL(ready));
  }

  function stepFloor(delta: number) {
    const next = (Number(floor) || 0) + (floor === "" ? 0 : delta);
    setFloor(String(Math.min(20, Math.max(0, next))));
    touched("floor");
  }

  function validate(): FieldErrors {
    const errors: FieldErrors = {};
    if (!category) errors.category = "Choose the type of problem.";
    if (!block) errors.block = "Choose a block.";
    if (!isValidFloor(floor)) errors.floor = "Enter a floor from 0 to 20.";
    if (!room.trim()) errors.room = "Enter a room number.";
    if (title.trim().length < 3) errors.title = "Say what is wrong in at least 3 characters.";
    if (description.trim().length < 5) errors.description = "Add at least 5 characters of detail.";
    return errors;
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting) return;
    setError(null);

    const errors = validate();
    setFieldErrors(errors);
    const firstBad = Object.keys(errors)[0];
    if (firstBad) {
      const field = event.currentTarget.elements.namedItem(firstBad);
      const target = field instanceof RadioNodeList ? field[0] : field;
      if (target instanceof HTMLElement) target.focus();
      return;
    }

    const askAboutMatches = () =>
      setError(
        "Check the open tickets under “Where is it?” first. Join one, or tick “This is a separate problem”."
      );
    if (current && !isRuledOut(current.matches)) {
      askAboutMatches();
      return;
    }

    setSubmitting(true);
    try {
      // Someone may have reported this while the form was being filled in.
      const latest = await findDuplicates({ category, block, floor }).catch(() => null);
      if (!mounted.current) return;
      if (latest && checkKey) {
        setCheck({ key: checkKey, matches: latest, failed: false });
        if (!isRuledOut(latest)) {
          askAboutMatches();
          setSubmitting(false);
          return;
        }
      }

      let photoUrl: string | null = null;
      if (photo) {
        // Reuse a finished upload if only the ticket itself failed last time.
        photoUrl = uploaded?.file === photo ? uploaded.url : await uploadPhoto(photo);
        if (!mounted.current) return;
        setUploaded({ file: photo, url: photoUrl });
      }
      const complaint = await createComplaint({
        title: title.trim(),
        description: description.trim(),
        category,
        block,
        floor: Number(floor),
        room_number: room.trim(),
        priority,
        photo_url: photoUrl,
        is_sensitive: isSensitive,
      });
      clearDraft(user.id);
      // If the student already left, don't pull them to another screen.
      if (mounted.current) onCreated(complaint);
    } catch (err) {
      if (!mounted.current) return;
      setError(errorText(err));
      setSubmitting(false);
    }
  }

  const preview = (
    <TicketPreview
      category={category as ComplaintCategory | ""}
      block={block}
      floor={floor}
      room={room}
      title={title}
      urgency={PRIORITY_LABELS[priority as ComplaintPriority]}
      isPrivate={isSensitive}
      photoUrl={previewUrl}
      reporter={user.full_name}
    />
  );

  if (joined) {
    return (
      <JoinedPanel
        ticket={joined}
        onDone={() => {
          clearDraft(user.id);
          onCancel();
        }}
        onReportOther={() => setJoined(null)}
      />
    );
  }

  return (
    <div>
      <button
        type="button"
        onClick={onCancel}
        disabled={submitting}
        className={`${textLink} inline-flex min-h-11 items-center gap-1.5 disabled:opacity-60`}
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        My tickets
      </button>
      <div className="mt-1 flex flex-wrap items-end justify-between gap-x-6 gap-y-1">
        <h2 className="text-3xl font-bold tracking-tight text-[#142B50]">
          {source ? "Report this problem again" : "What needs fixing?"}
        </h2>
        <p className="text-sm font-medium text-[#43536B]">
          {activeCount} of {MAX_ACTIVE_COMPLAINTS_PER_STUDENT} open tickets used
        </p>
      </div>
      <p className="mt-1.5 max-w-2xl text-sm text-[#43536B]">
        {source ? `We copied the details from ${source.ticket_code}. Check them, then send. ` : ""}
        {EMERGENCY_DISCLAIMER}
      </p>

      {savedDraft && !edited ? (
        <div className="hl-rise mt-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-[#E8EEF8] p-4">
          <p className="min-w-0 text-sm break-words text-[#142B50]">
            <span className="font-semibold">You have an unfinished report.</span>{" "}
            {savedDraft.title}
          </p>
          <div className="flex gap-2">
            <button type="button" className={primaryButton} onClick={() => restoreDraft(savedDraft)}>
              Continue it
            </button>
            <button
              type="button"
              className={secondaryButton}
              onClick={() => {
                clearDraft(user.id);
                setSavedDraft(null);
              }}
            >
              Delete it
            </button>
          </div>
        </div>
      ) : null}

      {atLimit ? (
        <div className="mt-4">
          <ErrorNote>
            You have {activeCount} open tickets, and the limit is{" "}
            {MAX_ACTIVE_COMPLAINTS_PER_STUDENT}. You can send a new one after one of them closes.
            You can still join an existing ticket below.
          </ErrorNote>
        </div>
      ) : null}

      <div className="mt-6 grid items-start gap-8 xl:grid-cols-[minmax(0,1fr)_20rem]">
        <form
          onSubmit={handleSubmit}
          noValidate
          aria-busy={submitting}
          className="hl-rise rounded-3xl bg-white p-5 ring-1 ring-[#DCE4F0] sm:p-8"
        >
          {/* Locks every control, so what is sent is what the student sees. */}
          <fieldset disabled={submitting} className="min-w-0 space-y-9 disabled:opacity-70">
            <fieldset {...aria("category")}>
              <legend className={legendClass}>Type of problem</legend>
              <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3">
                {COMPLAINT_CATEGORIES.map((c) => {
                  const Icon = CATEGORY_ICONS[c];
                  return (
                    <label
                      key={c}
                      className={`${choiceClass} flex min-h-20 flex-col justify-between p-4 text-sm sm:min-h-24`}
                    >
                      <input
                        type="radio"
                        name="category"
                        value={c}
                        checked={category === c}
                        onChange={() => {
                          setCategory(c);
                          touched("category");
                        }}
                        className="sr-only"
                      />
                      <Icon className="h-6 w-6" aria-hidden="true" />
                      {c}
                    </label>
                  );
                })}
              </div>
              <FieldError name="category" errors={fieldErrors} />
            </fieldset>

            <fieldset>
              <legend className={legendClass}>Where is it?</legend>
              <div className="mt-3 grid gap-5 sm:grid-cols-2">
                <div
                  role="radiogroup"
                  aria-labelledby="block-label"
                  {...aria("block")}
                  className="sm:col-span-2"
                >
                  <span id="block-label" className={labelClass}>
                    Block
                  </span>
                  <div className="mt-1.5 grid grid-cols-4 gap-2">
                    {HOSTEL_BLOCKS.map((b) => (
                      <label
                        key={b}
                        className={`${choiceClass} flex min-h-12 items-center justify-center text-base`}
                      >
                        <input
                          type="radio"
                          name="block"
                          value={b}
                          checked={block === b}
                          onChange={() => {
                            setBlock(b);
                            touched("block");
                          }}
                          className="sr-only"
                        />
                        {b}
                      </label>
                    ))}
                  </div>
                  <FieldError name="block" errors={fieldErrors} />
                </div>
                <div>
                  <label htmlFor="floor" className={labelClass}>
                    Floor (0 is the ground floor)
                  </label>
                  <div className="mt-1.5 flex gap-2">
                    <button
                      type="button"
                      aria-label="One floor down"
                      disabled={floor === "" || Number(floor) <= 0}
                      onClick={() => stepFloor(-1)}
                      className={`${secondaryButton} w-12 shrink-0 px-0!`}
                    >
                      <Minus className="h-4 w-4" aria-hidden="true" />
                    </button>
                    <input
                      id="floor"
                      name="floor"
                      type="number"
                      inputMode="numeric"
                      min={0}
                      max={20}
                      step={1}
                      {...aria("floor")}
                      value={floor}
                      onChange={(e) => {
                        setFloor(e.target.value);
                        touched("floor");
                      }}
                      className={`${fieldClass} mt-0! [appearance:textfield] text-center font-semibold [&::-webkit-inner-spin-button]:appearance-none`}
                    />
                    <button
                      type="button"
                      aria-label="One floor up"
                      disabled={Number(floor) >= 20}
                      onClick={() => stepFloor(1)}
                      className={`${secondaryButton} w-12 shrink-0 px-0!`}
                    >
                      <Plus className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>
                  <FieldError name="floor" errors={fieldErrors} />
                </div>
                <div>
                  <label htmlFor="room" className={labelClass}>
                    Room, or nearest room
                  </label>
                  <input
                    id="room"
                    name="room"
                    maxLength={30}
                    {...aria("room")}
                    value={room}
                    onChange={(e) => {
                      setRoom(e.target.value);
                      touched("room");
                    }}
                    className={fieldClass}
                  />
                  <FieldError name="room" errors={fieldErrors} />
                </div>
              </div>

              <div aria-live="polite" className="mt-4">
                {checking ? (
                  <p className="flex items-center gap-2 text-sm text-[#5B6B82]">
                    <Loader2 className="h-4 w-4 motion-safe:animate-spin" aria-hidden="true" />
                    Looking for open tickets on this floor…
                  </p>
                ) : current?.failed ? (
                  <p className="text-sm text-[#43536B]">
                    Couldn&apos;t check for existing tickets. You can still send yours.{" "}
                    <button
                      type="button"
                      onClick={() => setCheckAttempt((n) => n + 1)}
                      className={textLink}
                    >
                      Check again
                    </button>
                  </p>
                ) : current && current.matches.length > 0 ? (
                  <DuplicateMatches
                    matches={current.matches}
                    userId={user.id}
                    confirmedDifferent={isRuledOut(current.matches)}
                    onConfirmDifferent={(value) => {
                      setRuledOut(value ? current.matches.map((m) => m.id) : []);
                      setError(null);
                    }}
                    onSupported={(id, affectedCount) => {
                      const update = (m: ComplaintView) =>
                        m.id === id
                          ? { ...m, has_supported: true, affected_count: affectedCount }
                          : m;
                      setCheck((prev) => prev && { ...prev, matches: prev.matches.map(update) });
                      const match = current.matches.find((m) => m.id === id);
                      if (match) setJoined(update(match));
                      window.scrollTo(0, 0);
                    }}
                  />
                ) : current ? (
                  <p className="flex items-center gap-2 text-sm text-[#43536B]">
                    <Check className="h-4 w-4 text-emerald-700" aria-hidden="true" />
                    No open {category.toLowerCase()} tickets on this floor, so yours is the first.
                  </p>
                ) : null}
              </div>
            </fieldset>

            <fieldset className="space-y-5">
              <legend className={legendClass}>Tell the maintainer</legend>
              <div>
                <label htmlFor="title" className={labelClass}>
                  What is wrong?
                </label>
                <input
                  id="title"
                  name="title"
                  maxLength={140}
                  placeholder="Tap in the washroom won't close"
                  {...aria("title")}
                  value={title}
                  onChange={(e) => {
                    setTitle(e.target.value);
                    touched("title");
                  }}
                  className={fieldClass}
                />
                <FieldError name="title" errors={fieldErrors} />
                {!isSensitive ? (
                  <p className="mt-1.5 text-sm text-[#5B6B82]">
                    Other students can see this line, so leave out names, phone numbers and your
                    room number.
                  </p>
                ) : null}
              </div>
              <div>
                <label htmlFor="description" className={labelClass}>
                  Details
                </label>
                <textarea
                  id="description"
                  name="description"
                  maxLength={2000}
                  rows={4}
                  placeholder="Where exactly, since when, and when you can be in the room"
                  {...aria("description")}
                  value={description}
                  onChange={(e) => {
                    setDescription(e.target.value);
                    touched("description");
                  }}
                  className={fieldClass}
                />
                <FieldError name="description" errors={fieldErrors} />
              </div>

              <div>
                <span className={labelClass}>Photo (optional)</span>
                <div
                  onDragOver={(e) => {
                    e.preventDefault();
                    setDragging(true);
                  }}
                  onDragLeave={() => setDragging(false)}
                  onDrop={(e) => {
                    e.preventDefault();
                    setDragging(false);
                    if (!submitting) void choosePhoto(e.dataTransfer.files[0] ?? null);
                  }}
                  className={`mt-1.5 rounded-xl border-2 border-dashed ${
                    dragging ? "border-[#1D4E89] bg-[#E8EEF8]" : "border-[#7388A6] bg-[#F7F9FC]"
                  }`}
                >
                  {shrinking ? (
                    <p role="status" className="flex items-center justify-center gap-2 px-4 py-10 text-sm text-[#43536B]">
                      <Loader2 className="h-4 w-4 motion-safe:animate-spin" aria-hidden="true" />
                      Getting your photo ready…
                    </p>
                  ) : photo && previewUrl ? (
                    <div className="flex items-center gap-4 p-3">
                      <Image
                        src={previewUrl}
                        alt="Your photo"
                        width={96}
                        height={96}
                        unoptimized
                        className="h-24 w-24 rounded-lg object-cover"
                      />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium text-[#142B50]">{photo.name}</p>
                        <button
                          type="button"
                          onClick={() => void choosePhoto(null)}
                          className={`${textLink} mt-1 min-h-11`}
                        >
                          Remove photo
                        </button>
                      </div>
                    </div>
                  ) : (
                    <label className="relative flex cursor-pointer flex-col items-center gap-1.5 rounded-xl px-4 py-7 text-center text-sm has-focus-visible:outline-2 has-focus-visible:outline-[#1D4E89]">
                      <Camera className="h-7 w-7 text-[#1D4E89]" aria-hidden="true" />
                      <span className="font-semibold text-[#142B50]">Take or choose a photo</span>
                      <span className="text-[#5B6B82]">
                        You can also drop one here. Large photos are made smaller for you.
                      </span>
                      <input
                        id="photo"
                        type="file"
                        accept={ALLOWED_UPLOAD_MIME_TYPES.join(",")}
                        onChange={(e) => {
                          void choosePhoto(e.target.files?.[0] ?? null);
                          e.target.value = "";
                        }}
                        className="sr-only"
                      />
                    </label>
                  )}
                </div>
                {photoError ? (
                  <div className="mt-2">
                    <ErrorNote>{photoError}</ErrorNote>
                  </div>
                ) : null}
              </div>

              <div role="radiogroup" aria-labelledby="priority-label" aria-describedby="priority-hint">
                <span id="priority-label" className={labelClass}>
                  Urgency
                </span>
                <div className="mt-1.5 grid grid-cols-3 gap-2">
                  {PRIORITIES.map((p) => (
                    <label
                      key={p}
                      className={`${choiceClass} flex min-h-12 items-center justify-center text-sm`}
                    >
                      <input
                        type="radio"
                        name="priority"
                        value={p}
                        checked={priority === p}
                        onChange={() => setPriority(p)}
                        className="sr-only"
                      />
                      {PRIORITY_LABELS[p]}
                    </label>
                  ))}
                </div>
                <p id="priority-hint" className="mt-1.5 text-sm text-[#5B6B82]">
                  {URGENCY_HINTS[priority as ComplaintPriority]}
                </p>
              </div>

              <div className="rounded-xl bg-[#F1F4F8] p-4 text-sm text-[#142B50]">
                <label className="flex cursor-pointer items-start gap-3">
                  <input
                    type="checkbox"
                    checked={isSensitive}
                    onChange={(e) => setIsSensitive(e.target.checked)}
                    className="mt-0.5 h-5 w-5 shrink-0 accent-[#142B50]"
                  />
                  <span>
                    <span className="font-semibold">Keep this ticket private</span>
                    <span className="mt-0.5 block text-[#43536B]">
                      Other students won&apos;t see it and it won&apos;t have a public link. The
                      warden and assigned maintainer still can.
                    </span>
                  </span>
                </label>
                {isSensitive && photo ? (
                  <p role="status" className="mt-3 rounded-lg bg-amber-50 p-3 ring-1 ring-amber-300">
                    <span className="font-semibold">The photo itself isn&apos;t protected.</span>{" "}
                    Anyone who gets its direct web address can open it. Remove it if it shows
                    something personal.
                  </p>
                ) : null}
              </div>
            </fieldset>

            <details className="group rounded-2xl bg-[#E8EEF8] xl:hidden">
              <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between rounded-2xl px-4 font-semibold text-[#142B50] focus-visible:outline-2 focus-visible:outline-[#1D4E89] [&::-webkit-details-marker]:hidden">
                Review your ticket
                <ChevronDown
                  className="h-5 w-5 transition-transform group-open:rotate-180 motion-reduce:transition-none"
                  aria-hidden="true"
                />
              </summary>
              <div className="p-4 pt-1">{preview}</div>
            </details>

            {error ? <ErrorNote>{error}</ErrorNote> : null}

            <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
              <button
                type="button"
                onClick={() => {
                  clearDraft(user.id);
                  onCancel();
                }}
                className={secondaryButton}
              >
                Discard
              </button>
              <button
                type="submit"
                disabled={checking || atLimit || shrinking}
                className={primaryButton}
              >
                {submitting ? (
                  <Loader2 className="h-4 w-4 motion-safe:animate-spin" aria-hidden="true" />
                ) : null}
                {submitting ? "Sending…" : "Send report"}
              </button>
            </div>
          </fieldset>
        </form>

        <aside aria-label="Preview of your ticket" className="hidden xl:sticky xl:top-28 xl:block">
          {preview}
        </aside>
      </div>
    </div>
  );
}
