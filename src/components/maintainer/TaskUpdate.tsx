"use client";

import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  CheckCircle2,
  Info,
  Loader2,
  PauseCircle,
  PenLine,
  Wrench,
  type LucideIcon,
} from "lucide-react";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { STATUS_LABELS } from "@/lib/constants";
import type { ComplaintDetailView } from "@/types/hostelloop";
import { ApiError, errorText, uploadPhoto } from "./api";
import { canKeepDrafts, clearDraft, readDraft, saveDraft, type Draft } from "./drafts";
import { nearbyText } from "./LocationPlanner";
import { PhotoField, PhotoPreview, type PhotoState } from "./PhotoField";
import { usePreferences } from "./preferences";
import { BackLink, LoadError, LoadingBlocks } from "./states";
import { usePortal, useTaskDetail } from "./store";
import {
  changesBetween,
  currentFacts,
  DAY_MS,
  isWorkable,
  placeOf,
  recommend,
  REMARKS_LIMIT,
  updateTask,
  type WorkChoice,
} from "./tasks";
import {
  cardClass,
  choiceClass,
  ErrorNote,
  fieldClass,
  formatDate,
  headingClass,
  labelClass,
  primaryButton,
  secondaryButton,
  suggestionClass,
  textLink,
} from "./ui";
import { CHECKS, composeNote, dayInput, HOLD_REASONS, onlyPrompts, suggestions } from "./workNote";

const CHOICES: { key: WorkChoice; label: string; hint: string; icon: LucideIcon; ask: string }[] = [
  {
    key: "progress",
    label: "In Progress",
    hint: "You've started, or have news to share.",
    icon: Wrench,
    ask: "Checked the pipe, going to fetch a new washer",
  },
  {
    key: "complete",
    label: "Mark fixed",
    hint: "Moves it to Awaiting Verification.",
    icon: CheckCircle2,
    ask: "Replaced the washer and tested the tap for 5 minutes",
  },
  {
    key: "hold",
    label: "Put on hold",
    hint: "Stays In Progress, with your reason on record.",
    icon: PauseCircle,
    ask: "The new valve should arrive tomorrow",
  },
];

const DONE: Record<WorkChoice, string> = {
  progress: "Work update saved.",
  complete: "Repair sent for student verification.",
  hold: "Task placed on hold. Your reason has been recorded.",
};

/** Moves the keyboard and screen reader to a heading that has just replaced the form. */
const focusHeading = (heading: HTMLElement | null) => heading?.focus({ preventScroll: true });

/** What was sent, kept so a lost answer can be checked against the task. */
interface Sent {
  choice: WorkChoice;
  note: string;
  version: number;
  knownUpdates: string[];
  photoUrl: string | null;
}

type FormErrors = Partial<Record<"choice" | "remarks" | "holdReason" | "followUp", string>>;

export function TaskUpdate({ id, userId }: { id: string; userId: string }) {
  const { store, task, now, error: loadError, reload } = useTaskDetail(userId, id);
  const { tasks, facts } = usePortal(userId);
  const { drafts: wantsDrafts } = usePreferences(userId);
  const [storageWorks] = useState(() => typeof window !== "undefined" && canKeepDrafts());
  const keepDrafts = wantsDrafts && storageWorks;
  const wanted = useSearchParams().get("choose");
  const asked = CHOICES.find((c) => c.key === wanted)?.key ?? null;
  const fieldId = useId();

  const [picked, setPicked] = useState<WorkChoice | null>(null);
  const [remarks, setRemarks] = useState("");
  const [holdReason, setHoldReason] = useState("");
  const [followUp, setFollowUp] = useState("");
  const [checks, setChecks] = useState<string[]>([]);
  const [photo, setPhoto] = useState<PhotoState>({ status: "none" });

  const [seen, setSeen] = useState<ComplaintDetailView | null>(null);
  const [oldDraft, setOldDraft] = useState(false);
  const [offer, setOffer] = useState<Draft | null | undefined>(undefined);
  const [reviewing, setReviewing] = useState(false);
  const [saving, setSaving] = useState<string | null>(null);
  const [unsure, setUnsure] = useState<Sent | null>(null);
  const [done, setDone] = useState<{ choice: WorkChoice; late: boolean } | null>(null);
  const [errors, setErrors] = useState<FormErrors>({});
  const [error, setError] = useState<string | null>(null);

  const busy = useRef(false);
  const uploaded = useRef<{ file: File; url: string } | null>(null);
  const wasDirty = useRef(false);
  const form = useRef<HTMLFormElement>(null);

  const choice = picked ?? asked;
  const dirty =
    picked !== null ||
    remarks.trim() !== "" ||
    holdReason !== "" ||
    checks.length > 0 ||
    photo.status !== "none";

  // Until something is typed there is nothing to protect, so follow the latest version.
  if (task && task !== seen && (!seen || !dirty || task.version === seen.version)) setSeen(task);
  if (task && offer === undefined) {
    setOffer(task.is_sensitive || !keepDrafts ? null : readDraft(userId, id, now));
  }
  const changed = Boolean(task && seen && task.version !== seen.version) || (oldDraft && dirty);

  // Next keeps this page after leaving it, so don't greet people with an old result.
  useLayoutEffect(() => () => setDone(null), []);

  const isPrivate = task?.is_sensitive ?? true;
  const version = seen?.version ?? 0;
  const undecided = Boolean(offer);
  useEffect(() => {
    // The older draft stays untouched until the maintainer restores or discards it.
    if (undecided) return;
    if (dirty && !isPrivate && keepDrafts) {
      saveDraft(userId, id, {
        version,
        savedAt: Date.now(),
        choice,
        remarks,
        holdReason,
        followUp,
        checks,
      });
    } else if (wasDirty.current) {
      clearDraft(userId, id);
    }
    wasDirty.current = dirty;
  }, [userId, id, undecided, dirty, isPrivate, keepDrafts, version, choice, remarks, holdReason, followUp, checks]);

  // Warns before losing text that has no saved copy, and blocks leaving mid-save.
  const isSaving = saving !== null;
  const unkept = dirty && (isPrivate || !keepDrafts || undecided);
  useEffect(() => {
    if (!isSaving && !dirty) return;
    const onUnload = (event: BeforeUnloadEvent) => {
      if (isSaving || unkept) event.preventDefault();
    };
    const onClick = (event: MouseEvent) => {
      if (!(event.target instanceof Element) || !event.target.closest("a[href]")) return;
      if (isSaving || (unkept && !window.confirm("Leave without sending? Your update isn't saved on this device."))) {
        event.preventDefault();
        event.stopPropagation();
      }
    };
    window.addEventListener("beforeunload", onUnload);
    document.addEventListener("click", onClick, true);
    return () => {
      window.removeEventListener("beforeunload", onUnload);
      document.removeEventListener("click", onClick, true);
    };
  }, [isSaving, dirty, unkept]);

  const back = <BackLink href={`/maintainer/tasks/${id}`}>Task details</BackLink>;

  if (!task || !seen) {
    return (
      <div>
        {back}
        <div className="mt-3">
          {loadError ? (
            <LoadError message={loadError} onRetry={() => void reload()} />
          ) : (
            <LoadingBlocks label="Loading task" />
          )}
        </div>
        {!task && remarks ? <UnsentText text={remarks} /> : null}
      </div>
    );
  }

  const note = composeNote({ choice, remarks, holdReason, followUp, checks });
  const added = note.length - remarks.trim().length;
  const selected = CHOICES.find((c) => c.key === choice);
  const today = dayInput(now);

  function resetForm() {
    setPicked(null);
    setRemarks("");
    setHoldReason("");
    setFollowUp("");
    setChecks([]);
    setPhoto({ status: "none" });
    setErrors({});
    setError(null);
    setReviewing(false);
    setOldDraft(false);
    setOffer(null);
    uploaded.current = null;
    clearDraft(userId, id);
  }

  function finish(finished: WorkChoice, late: boolean) {
    resetForm();
    setUnsure(null);
    setDone({ choice: finished, late });
    window.scrollTo(0, 0);
  }

  function restore(draft: Draft) {
    setPicked(draft.choice);
    setRemarks(draft.remarks);
    setHoldReason(draft.holdReason);
    setFollowUp(draft.followUp);
    setChecks(draft.checks);
    setOldDraft(draft.version !== task?.version);
    setOffer(null);
  }

  function findProblems(): FormErrors {
    const found: FormErrors = {};
    if (!choice) found.choice = "Choose what happened with this task.";
    if (choice === "hold" && !holdReason) found.holdReason = "Choose why the work is paused.";
    if (choice === "hold" && followUp && (followUp < today || followUp > dayInput(now + 365 * DAY_MS))) {
      found.followUp = "Choose a date from today up to a year ahead.";
    }
    if (remarks.trim().length < 3) found.remarks = "Describe the work in at least 3 characters.";
    else if (choice === "complete" && onlyPrompts(remarks)) {
      found.remarks = "Finish the sentence: say what you repaired, replaced or tested.";
    } else if (choice !== "hold" && /^\s*on hold:/i.test(remarks)) {
      found.remarks = "To pause this task, choose On Hold above. Otherwise start your note differently.";
    } else if (note.length > REMARKS_LIMIT) {
      found.remarks = `Shorten your note by ${note.length - REMARKS_LIMIT} characters.`;
    }
    return found;
  }

  /** After a lost answer, looks at the task itself instead of sending again. */
  async function checkOutcome(sent: Sent) {
    setSaving("Checking whether it was saved…");
    try {
      const latest = await store.loadDetail(id);
      const recorded = latest?.task_updates.some(
        (u) =>
          !sent.knownUpdates.includes(u.id) &&
          u.author_id === userId &&
          u.remarks === sent.note &&
          (u.status_after === "AWAITING_VERIFICATION") === (sent.choice === "complete") &&
          (u.photo_url || null) === sent.photoUrl
      );
      if (recorded) {
        void store.refresh(true);
        return finish(sent.choice, true);
      }
      setUnsure(null);
      setError(
        latest?.version === sent.version
          ? "The connection dropped and your update doesn't appear to have been saved. Your text is still here, so you can send it again."
          : "The connection dropped. The task has changed, but your note isn't in its history. Check the task details before sending it again."
      );
    } catch {
      setUnsure(sent);
    }
  }

  async function send() {
    if (busy.current || !task || !choice || changed) return;
    busy.current = true;
    setError(null);
    const sent: Sent = {
      choice,
      note,
      version: task.version,
      knownUpdates: task.task_updates.map((u) => u.id),
      photoUrl: null,
    };
    let patching = false;
    try {
      if (photo.status === "ready" && !task.is_sensitive) {
        if (uploaded.current?.file !== photo.file) {
          setSaving("Uploading photo…");
          uploaded.current = { file: photo.file, url: await uploadPhoto(photo.file) };
        }
        sent.photoUrl = uploaded.current.url;
      }
      setSaving("Saving work update…");
      patching = true;
      const saved = await updateTask(id, {
        version: sent.version,
        choice,
        remarks: note,
        photoUrl: sent.photoUrl,
      });
      store.accept(saved, true);
      finish(choice, false);
    } catch (err) {
      const status = err instanceof ApiError ? err.status : -1;
      setReviewing(false);
      // Every message about a failed save shows at the top.
      window.scrollTo(0, 0);
      if (patching && (status === 0 || status >= 500)) {
        await checkOutcome(sent);
      } else if (patching && [400, 403, 404, 409].includes(status)) {
        // Someone else changed the task. Load it so the change can be shown.
        if (status !== 409) setError(errorText(err));
        try {
          await store.loadDetail(id);
        } catch (reloadError) {
          setError(
            `This task changed, so nothing was saved. The latest version didn't load: ${errorText(reloadError)} Your text is still here.`
          );
        }
      } else {
        setError(patching ? errorText(err) : `Your photo didn't upload. ${errorText(err)}`);
      }
    } finally {
      busy.current = false;
      setSaving(null);
    }
  }

  function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (busy.current || changed || photo.status === "preparing" || photo.status === "failed") return;
    const found = findProblems();
    setErrors(found);
    const first = Object.keys(found)[0];
    if (first) {
      form.current?.querySelector<HTMLElement>(`[data-field="${first}"]`)?.focus();
      return;
    }
    if (choice === "complete") {
      setReviewing(true);
      window.scrollTo(0, 0);
      return;
    }
    void send();
  }

  if (done) {
    const open = recommend(
      (tasks ?? []).filter((t) => isWorkable(t) && t.id !== id && !currentFacts(t, facts)?.hold),
      facts,
      now
    );
    const nearby = nearbyText(task, open);
    return (
      <div className="mx-auto max-w-2xl">
        <section role="status" className="hl-rise rounded-lg bg-[#142322] p-6 text-white sm:p-8">
          <CheckCircle2 className="hl-pop h-12 w-12 text-[#7FA6A2]" aria-hidden="true" />
          <h2 ref={focusHeading} tabIndex={-1} className="mt-3 text-2xl font-bold outline-none">{DONE[done.choice]}</h2>
          <p className="mt-1 text-[#B7C2C0]">
            {task.ticket_code}, {task.title}
          </p>
          {done.choice === "complete" ? (
            <p className="mt-3 text-sm text-[#B7C2C0]">
              The student checks it next. They close the ticket, or send it back to you.
            </p>
          ) : null}
          {done.late ? (
            <p className="mt-3 text-sm text-[#B7C2C0]">
              The connection dropped while saving, but your update is in the task&apos;s history.
            </p>
          ) : null}
        </section>
        {open[0] ? (
          <section className={`${cardClass} mt-4`}>
            <h3 className={headingClass}>Next recommended task</h3>
            <p className="mt-2 font-semibold break-words text-[#161618]">{open[0].title}</p>
            <p className="text-sm text-[#5C5C62]">{placeOf(open[0])}</p>
            <Link href={`/maintainer/tasks/${open[0].id}`} className={`${primaryButton} mt-4 w-full sm:w-auto`}>
              Open next task
            </Link>
          </section>
        ) : null}
        <div className="mt-4 flex flex-col gap-3 sm:flex-row">
          {nearby ? (
            <Link
              href={`/maintainer/tasks?view=location&block=${encodeURIComponent(task.block)}`}
              className={secondaryButton}
            >
              More tasks in Block {task.block}
            </Link>
          ) : null}
          <Link href={`/maintainer/tasks/${id}`} className={secondaryButton}>
            View this task
          </Link>
          {isWorkable(task) ? (
            <button type="button" onClick={() => setDone(null)} className={secondaryButton}>
              Add another update
            </button>
          ) : (
            <Link href="/maintainer" className={secondaryButton}>
              Dashboard
            </Link>
          )}
        </div>
      </div>
    );
  }

  const summary = (
    <div className="mt-1 rounded-lg border border-[#253634] bg-[#142322] p-5 text-white sm:p-6">
      <div className="flex flex-wrap items-center gap-2">
        <span className="font-mono text-base font-semibold tracking-tight">{task.ticket_code}</span>
        <span className="rounded-md border border-white/20 bg-white/10 px-2 py-0.5 font-mono text-xs text-[#EBF1F0]">
          {task.block} · F{task.floor} · {task.room_number}
        </span>
        <StatusBadge status={task.status} />
      </div>
      <h2 className="mt-2 text-lg font-semibold tracking-tight break-words">{task.title}</h2>
      <p className="mt-1 font-mono text-xs text-[#B7C2C0]">{placeOf(task)}</p>
    </div>
  );

  if (!isWorkable(task) && !isSaving) {
    return (
      <div className="mx-auto max-w-2xl">
        {back}
        {summary}
        <div className={`${cardClass} mt-4`}>
          <p className="text-[#161618]">
            {task.status === "AWAITING_VERIFICATION"
              ? "This task is with the student to check, so it can't be updated now. If they send it back, you can update it again."
              : `This task is ${STATUS_LABELS[task.status].toLowerCase()}, so it can't be updated.`}
          </p>
          <Link href="/maintainer/tasks" className={`${secondaryButton} mt-4`}>
            Back to my tasks
          </Link>
        </div>
        {remarks ? <UnsentText text={remarks} /> : null}
      </div>
    );
  }

  const changes = changesBetween(seen, task, (status) => STATUS_LABELS[status]);
  const alerts = (
    <>
      {error ? (
        <div className="mt-4">
          <ErrorNote>{error}</ErrorNote>
        </div>
      ) : null}
      {changed && !isSaving ? (
        <div role="alert" className="mt-4 rounded-lg border border-amber-300 bg-amber-50 p-5 text-sm text-[#161618]">
          <p className="font-semibold">This task changed while you were writing</p>
          {changes.length > 0 ? (
            <ul className="mt-2 list-disc space-y-1 pl-5 break-words">
              {changes.map((line) => (
                <li key={line}>{line}</li>
              ))}
            </ul>
          ) : (
            <p className="mt-1">
              It&apos;s now {STATUS_LABELS[task.status]}, last changed {formatDate(task.updated_at)}.
            </p>
          )}
          <p className="mt-2">Your update hasn&apos;t been saved. Your text is still here.</p>
          <button
            type="button"
            onClick={() => {
              setSeen(task);
              setOldDraft(false);
              setError(null);
            }}
            className={`${secondaryButton} mt-3`}
          >
            I&apos;ve checked, keep my text
          </button>
        </div>
      ) : null}
      {unsure ? (
        <div role="alert" className="mt-4 rounded-lg border border-amber-300 bg-amber-50 p-5 text-sm text-[#161618]">
          <p className="font-semibold">We can&apos;t tell yet if your update was saved</p>
          <p className="mt-1">
            The connection dropped before an answer arrived. Check first, so it isn&apos;t recorded
            twice.
          </p>
          <button
            type="button"
            disabled={saving !== null}
            onClick={async () => {
              if (busy.current) return;
              busy.current = true;
              await checkOutcome(unsure);
              busy.current = false;
              setSaving(null);
            }}
            className={`${secondaryButton} mt-3`}
          >
            {saving ?? "Check now"}
          </button>
        </div>
      ) : null}
    </>
  );

  if (reviewing && choice === "complete") {
    const facts = [
      ["Task", `${task.ticket_code}, ${task.title}`],
      ["Location", placeOf(task)],
      ["Outcome", "Work completed"],
      ["Note that will be saved", note],
      ["Next step", "The student checks your work"],
    ];
    return (
      <div className="mx-auto max-w-2xl">
        <h2 ref={focusHeading} tabIndex={-1} className="text-xl font-bold text-[#161618] outline-none">Check before you send</h2>
        {alerts}
        <section aria-busy={saving !== null} className={`${cardClass} mt-4`}>
          <dl className="space-y-4">
            {facts.map(([term, value]) => (
              <div key={term}>
                <dt className="text-sm text-[#5C5C62]">{term}</dt>
                <dd className="font-medium break-words whitespace-pre-line text-[#161618]">{value}</dd>
              </div>
            ))}
            <div>
              <dt className="text-sm text-[#5C5C62]">Photo</dt>
              <dd className="font-medium text-[#161618]">
                {photo.status === "ready" ? (
                  <PhotoPreview file={photo.file} className="mt-1.5 aspect-[4/3] w-full max-w-xs rounded-md" />
                ) : (
                  "No photo"
                )}
              </dd>
            </div>
          </dl>
          <div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
            <button
              type="button"
              disabled={saving !== null}
              onClick={() => setReviewing(false)}
              className={secondaryButton}
            >
              <PenLine className="h-4 w-4" aria-hidden="true" />
              Edit
            </button>
            <button
              type="button"
              disabled={saving !== null || changed}
              onClick={() => void send()}
              className={`${primaryButton} min-h-12`}
            >
              {saving ? <Loader2 className="h-4 w-4 motion-safe:animate-spin" aria-hidden="true" /> : null}
              <span aria-live="polite">{saving ?? "Send for verification"}</span>
            </button>
          </div>
        </section>
      </div>
    );
  }

  const fieldError = (key: keyof FormErrors) =>
    errors[key] ? (
      <p id={`${fieldId}-${key}`} className="mt-1.5 text-sm font-medium text-rose-700">
        {errors[key]}
      </p>
    ) : null;
  const clearError = (key: keyof FormErrors) => setErrors((all) => ({ ...all, [key]: undefined }));

  return (
    <div className="mx-auto max-w-2xl">
      {back}
      {summary}
      {alerts}

      {offer ? (
        <div className="mt-4 rounded-lg bg-[#F0EFEA] p-5 text-sm text-[#161618]">
          <p className="font-semibold">An unfinished work update was found.</p>
          <p className="mt-1">
            Written {formatDate(offer.savedAt)} on this device. It hasn&apos;t been sent. Photos
            aren&apos;t kept.{dirty ? " Restoring it replaces what you've typed now." : ""}
          </p>
          <div className="mt-3 flex gap-3">
            <button type="button" onClick={() => restore(offer)} className={primaryButton}>
              Restore
            </button>
            <button
              type="button"
              onClick={() => {
                clearDraft(userId, id);
                setOffer(null);
              }}
              className={secondaryButton}
            >
              Discard
            </button>
          </div>
        </div>
      ) : null}

      <form
        ref={form}
        onSubmit={handleSubmit}
        noValidate
        aria-busy={saving !== null}
        className={`${cardClass} mt-4`}
      >
        <fieldset disabled={saving !== null || unsure !== null} className="min-w-0 space-y-7 disabled:opacity-70">
          <fieldset aria-describedby={errors.choice ? `${fieldId}-choice` : undefined}>
            <legend className={headingClass}>What happened?</legend>
            <div className="mt-3 grid gap-3 sm:grid-cols-3">
              {CHOICES.map(({ key, label, hint, icon: Icon }, i) => (
                <label key={key} className={`${choiceClass} group flex gap-3 p-4 sm:flex-col`}>
                  <input
                    type="radio"
                    name={`${fieldId}-choice`}
                    value={key}
                    data-field={i === 0 ? "choice" : undefined}
                    checked={choice === key}
                    onChange={() => {
                      setPicked(key);
                      setErrors({});
                    }}
                    className="sr-only"
                  />
                  <Icon className="h-6 w-6 shrink-0" aria-hidden="true" />
                  <span>
                    <span className="block text-sm font-semibold">{label}</span>
                    <span className="mt-0.5 block text-sm font-normal text-[#5C5C62] group-has-checked:text-[#B7C2C0]">
                      {hint}
                    </span>
                  </span>
                </label>
              ))}
            </div>
            {fieldError("choice")}
            <p className="mt-3 flex gap-2 rounded-md bg-[#F0EFEA] p-3.5 text-sm text-[#161618]">
              <Info className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              Marking complete sends the ticket for student verification — only the student can close
              it.
            </p>
          </fieldset>

          {choice === "hold" ? (
            <div className="hl-rise space-y-5">
              <fieldset aria-describedby={errors.holdReason ? `${fieldId}-holdReason` : undefined}>
                <legend className={labelClass}>Why is it paused?</legend>
                <div className="mt-2 flex flex-wrap gap-2">
                  {HOLD_REASONS.map((reason, i) => (
                    <label key={reason} className={`${choiceClass} inline-flex min-h-11 items-center px-4 text-sm`}>
                      <input
                        type="radio"
                        name={`${fieldId}-reason`}
                        value={reason}
                        data-field={i === 0 ? "holdReason" : undefined}
                        checked={holdReason === reason}
                        onChange={() => {
                          setHoldReason(reason);
                          clearError("holdReason");
                        }}
                        className="sr-only"
                      />
                      {reason}
                    </label>
                  ))}
                </div>
                {fieldError("holdReason")}
              </fieldset>
              <div>
                <label htmlFor={`${fieldId}-date`} className={labelClass}>
                  Expected follow-up date (optional)
                </label>
                <input
                  id={`${fieldId}-date`}
                  type="date"
                  min={today}
                  value={followUp}
                  data-field="followUp"
                  onChange={(e) => {
                    setFollowUp(e.target.value);
                    clearError("followUp");
                  }}
                  aria-invalid={errors.followUp ? true : undefined}
                  aria-describedby={`${fieldId}-date-help${errors.followUp ? ` ${fieldId}-followUp` : ""}`}
                  className={`${fieldClass} sm:max-w-56`}
                />
                <p id={`${fieldId}-date-help`} className="mt-1.5 text-sm text-[#5C5C62]">
                  Written into your note and shown on your dashboard. HostelLoop won&apos;t send a reminder.
                </p>
                {fieldError("followUp")}
              </div>
            </div>
          ) : null}

          <div>
            <label htmlFor={`${fieldId}-text`} className={labelClass}>
              Work Update / Remarks
            </label>
            <div className="mt-2 flex flex-wrap gap-2">
              {suggestions(choice, task.category).map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => {
                    setRemarks((text) => `${text.trimEnd()}${text.trim() ? " " : ""}${s}`);
                    clearError("remarks");
                    document.getElementById(`${fieldId}-text`)?.focus();
                  }}
                  className={suggestionClass}
                >
                  {s.trim()}
                </button>
              ))}
            </div>
            <textarea
              id={`${fieldId}-text`}
              data-field="remarks"
              rows={4}
              required
              maxLength={Math.max(0, REMARKS_LIMIT - added)}
              value={remarks}
              onChange={(e) => {
                setRemarks(e.target.value);
                clearError("remarks");
              }}
              placeholder={selected?.ask ?? "What did you do or find?"}
              aria-invalid={errors.remarks ? true : undefined}
              aria-describedby={`${fieldId}-count${errors.remarks ? ` ${fieldId}-remarks` : ""}`}
              className={fieldClass}
            />
            <div className="flex justify-between gap-4 text-sm">
              <div>{fieldError("remarks")}</div>
              <span
                id={`${fieldId}-count`}
                className={`mt-1.5 shrink-0 tabular-nums ${
                  note.length >= REMARKS_LIMIT ? "font-semibold text-rose-700" : "text-[#5C5C62]"
                }`}
              >
                {note.length}/{REMARKS_LIMIT}
              </span>
            </div>
          </div>

          {choice === "complete" ? (
            <fieldset className="hl-rise">
              <legend className={labelClass}>Before you leave (optional)</legend>
              <div className="mt-1.5 divide-y divide-[#F0EFEA] rounded-md border border-[#E2E0DA] px-4">
                {CHECKS[task.category].map((check) => (
                  <label key={check} className="flex min-h-12 cursor-pointer items-center gap-3 text-sm text-[#161618]">
                    <input
                      type="checkbox"
                      checked={checks.includes(check)}
                      onChange={(e) =>
                        setChecks((all) =>
                          // Keeps the list order whatever order they're ticked in.
                          CHECKS[task.category].filter((c) =>
                            c === check ? e.target.checked : all.includes(c)
                          )
                        )
                      }
                      className="h-5 w-5 accent-[#161618]"
                    />
                    {check}
                  </label>
                ))}
              </div>
              <p className="mt-1.5 text-sm text-[#5C5C62]">
                Ticked items are added to your note. They aren&apos;t saved separately.
              </p>
            </fieldset>
          ) : null}

          {added > 0 && remarks.trim() ? (
            <div className="rounded-md bg-[#F6F5F1] p-4 text-sm">
              <p className="font-semibold text-[#161618]">Note that will be saved</p>
              <p className="mt-1 break-words whitespace-pre-line text-[#161618]">{note}</p>
            </div>
          ) : null}

          {task.is_sensitive ? (
            <p className="rounded-md bg-[#F0EFEA] p-3.5 text-sm text-[#161618]">
              Photos are turned off for this private task, because uploaded photos get a public web
              address. Describe the result in your note instead.
            </p>
          ) : (
            <PhotoField photo={photo} onChange={setPhoto} />
          )}

          <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
            <Link
              href={`/maintainer/tasks/${id}`}
              aria-disabled={saving !== null}
              className={`${secondaryButton} ${saving ? "pointer-events-none" : ""}`}
            >
              Cancel
            </Link>
            <button
              type="submit"
              disabled={photo.status === "preparing" || photo.status === "failed" || changed}
              className={`${primaryButton} min-h-12`}
            >
              {saving ? <Loader2 className="h-4 w-4 motion-safe:animate-spin" aria-hidden="true" /> : null}
              <span aria-live="polite">
                {saving ?? (choice === "complete" ? "Review and send" : "Save update")}
              </span>
            </button>
          </div>
          {dirty && !unkept ? (
            <p className="text-sm text-[#5C5C62]">
              Your text is kept on this device until you send it. Photos aren&apos;t.
            </p>
          ) : null}
        </fieldset>
      </form>
    </div>
  );
}

function UnsentText({ text }: { text: string }) {
  return (
    <div className={`${cardClass} mt-4`}>
      <p className={headingClass}>Your unsent text</p>
      <p className="mt-1 break-words whitespace-pre-line text-[#161618]">{text}</p>
      <button
        type="button"
        onClick={() => void navigator.clipboard?.writeText(text)}
        className={`${textLink} mt-2 min-h-11`}
      >
        Copy text
      </button>
    </div>
  );
}
