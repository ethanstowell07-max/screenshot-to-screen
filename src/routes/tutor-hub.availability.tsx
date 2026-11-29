import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeft, CalendarClock, Pencil, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { EmptyState, PageHeader, RoleGate } from "@/components/campus/shared";
import { runAction, useCampus } from "@/lib/campus/store";
import { useNow } from "@/lib/campus/use-now";
import { addWindows, removeWindow, updateWindow } from "@/lib/campus/actions";
import { sessionsInWindow, windowsFor } from "@/lib/campus/scheduling";
import { WEEKDAYS, formatMinutes, formatRange, weekdayName } from "@/lib/campus/time";
import type { AvailabilityWindow, Weekday } from "@/lib/campus/types";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/tutor-hub/availability")({
  head: () => ({
    meta: [
      { title: "Manage Availability · CampusConnect" },
      {
        name: "description",
        content: "Set the weekly hours when students can book tutoring sessions with you.",
      },
      { property: "og:title", content: "Manage Availability · CampusConnect" },
      {
        property: "og:description",
        content: "Set the weekly hours when students can book tutoring sessions with you.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: () => (
    <RoleGate role="tutor">
      <ManageAvailability />
    </RoleGate>
  ),
});

const DAY_START = 7 * 60;
const DAY_END = 22 * 60;
const HOUR_PX = 44;
const HOURS = Array.from({ length: (DAY_END - DAY_START) / 60 }, (_, i) => DAY_START + i * 60);
/** Half-hour options from 7 AM to 10 PM. */
const TIME_OPTIONS = Array.from(
  { length: (DAY_END - DAY_START) / 30 + 1 },
  (_, i) => DAY_START + i * 30,
);

type Editor =
  | { mode: "add"; days: Weekday[]; start: number; end: number }
  | { mode: "edit"; id: string; day: Weekday; start: number; end: number };

function ManageAvailability() {
  const state = useCampus();
  const now = useNow();
  const tutorId = state.currentTutorId;
  const windows = windowsFor(state, tutorId);
  const [editor, setEditor] = useState<Editor | null>(null);
  const [toRemove, setToRemove] = useState<AvailabilityWindow | null>(null);

  const totalHours = windows.reduce((sum, w) => sum + (w.end - w.start) / 60, 0);

  const openAdd = (day?: Weekday, start = 15 * 60) =>
    setEditor({
      mode: "add",
      days: day === undefined ? [] : [day],
      start,
      end: Math.min(start + 120, DAY_END),
    });
  const openEdit = (w: AvailabilityWindow) =>
    setEditor({ mode: "edit", id: w.id, day: w.weekday, start: w.start, end: w.end });

  const save = () => {
    if (!editor) return;
    if (editor.mode === "add") {
      const drafts = editor.days.map((weekday) => ({
        tutorId,
        weekday,
        start: editor.start,
        end: editor.end,
      }));
      const res = runAction((s) => addWindows(s, drafts));
      if (!res.ok) {
        toast.error("Couldn't add time", { description: res.error });
        return;
      }
      toast.success(`Added ${drafts.length} time slot${drafts.length === 1 ? "" : "s"}`, {
        description: `${formatRange(editor.start, editor.end)} is now open for booking.`,
      });
    } else {
      const res = runAction((s) =>
        updateWindow(s, editor.id, {
          tutorId,
          weekday: editor.day,
          start: editor.start,
          end: editor.end,
        }),
      );
      if (!res.ok) {
        toast.error("Couldn't save changes", { description: res.error });
        return;
      }
      toast.success("Availability updated");
    }
    setEditor(null);
  };

  const confirmRemove = () => {
    if (!toRemove) return;
    const res = runAction((s) => removeWindow(s, toRemove.id));
    if (res.ok) {
      toast.success("Time slot removed", {
        description: `${weekdayName(toRemove.weekday)} ${formatRange(toRemove.start, toRemove.end)}`,
      });
    } else {
      toast.error("Couldn't remove", { description: res.error });
    }
    setToRemove(null);
    setEditor(null);
  };

  const removeImpact = toRemove ? sessionsInWindow(state, toRemove, now) : [];

  return (
    <div>
      <Link
        to="/tutor-hub"
        className="mb-4 inline-flex items-center gap-1.5 text-sm font-semibold text-primary-soft hover:underline"
      >
        <ArrowLeft className="h-4 w-4" /> Back to dashboard
      </Link>
      <PageHeader
        eyebrow="Manage availability"
        title="Your weekly hours"
        description={`Students can book 1-hour sessions during these times each week. You're open ${totalHours} hour${totalHours === 1 ? "" : "s"} a week.`}
        actions={
          <Button onClick={() => openAdd()}>
            <Plus /> Add time
          </Button>
        }
      />

      {windows.length === 0 && (
        <div className="mb-6">
          <EmptyState
            icon={CalendarClock}
            title="You haven't added any hours yet"
            description="Add the times you're free each week and students will be able to book them."
          />
        </div>
      )}

      {/* Desktop: week grid */}
      <div className="card-surface hidden overflow-hidden md:block">
        <div className="grid grid-cols-[4rem_repeat(7,1fr)] border-b border-border bg-muted">
          <span />
          {WEEKDAYS.map((d) => (
            <span key={d.value} className="py-3 text-center text-sm font-bold">
              {d.short}
            </span>
          ))}
        </div>
        <div className="grid grid-cols-[4rem_repeat(7,1fr)]">
          <div className="relative" style={{ height: HOURS.length * HOUR_PX }}>
            {HOURS.map((m, i) => (
              <span
                key={m}
                className="absolute right-2 -translate-y-1/2 text-[11px] font-semibold text-muted-foreground"
                style={{ top: i * HOUR_PX }}
              >
                {i === 0 ? "" : formatMinutes(m)}
              </span>
            ))}
          </div>
          {WEEKDAYS.map((d) => (
            <div
              key={d.value}
              className="relative border-l border-border"
              style={{ height: HOURS.length * HOUR_PX }}
            >
              {HOURS.map((m, i) => (
                <button
                  key={m}
                  type="button"
                  aria-label={`Add time on ${d.long} at ${formatMinutes(m)}`}
                  onClick={() => openAdd(d.value, m)}
                  className="absolute inset-x-0 border-t border-border/60 transition-colors hover:bg-sky-wash"
                  style={{ top: i * HOUR_PX, height: HOUR_PX }}
                />
              ))}
              {windows
                .filter((w) => w.weekday === d.value)
                .map((w) => {
                  const booked = sessionsInWindow(state, w, now).length;
                  return (
                    <button
                      key={w.id}
                      type="button"
                      onClick={() => openEdit(w)}
                      aria-label={`Edit ${d.long} ${formatRange(w.start, w.end)}`}
                      className="absolute inset-x-1 z-10 overflow-hidden rounded-xl bg-primary p-2 text-left text-primary-foreground shadow-card transition-shadow hover:shadow-lift"
                      style={{
                        top: ((w.start - DAY_START) / 60) * HOUR_PX + 2,
                        height: ((w.end - w.start) / 60) * HOUR_PX - 4,
                      }}
                    >
                      <span className="block text-xs font-bold">{formatRange(w.start, w.end)}</span>
                      {booked > 0 && (
                        <span className="mt-0.5 block text-[10px] font-semibold text-sky">
                          {booked} booked
                        </span>
                      )}
                    </button>
                  );
                })}
            </div>
          ))}
        </div>
      </div>

      {/* Mobile: list by day */}
      <div className="space-y-3 md:hidden">
        {WEEKDAYS.map((d) => {
          const list = windows.filter((w) => w.weekday === d.value);
          return (
            <div key={d.value} className="card-surface p-4">
              <div className="flex items-center justify-between">
                <p className="font-bold">{d.long}</p>
                <Button variant="ghost" size="sm" onClick={() => openAdd(d.value)}>
                  <Plus /> Add
                </Button>
              </div>
              {list.length === 0 ? (
                <p className="mt-1 text-sm text-muted-foreground">Not available</p>
              ) : (
                <ul className="mt-2 space-y-2">
                  {list.map((w) => (
                    <li key={w.id}>
                      <button
                        type="button"
                        onClick={() => openEdit(w)}
                        className="flex w-full items-center justify-between rounded-xl bg-secondary px-3 py-2.5 text-left text-sm font-semibold text-secondary-foreground"
                      >
                        {formatRange(w.start, w.end)}
                        <Pencil className="h-4 w-4" />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          );
        })}
      </div>

      <Dialog open={!!editor} onOpenChange={(o) => !o && setEditor(null)}>
        <DialogContent className="rounded-2xl">
          {editor && (
            <>
              <DialogHeader>
                <DialogTitle>
                  {editor.mode === "add" ? "Add available time" : "Edit available time"}
                </DialogTitle>
                <DialogDescription>
                  {editor.mode === "add"
                    ? "Pick one or more days. This time will repeat every week."
                    : "Sessions already booked in this slot will stay on your calendar."}
                </DialogDescription>
              </DialogHeader>

              <div className="space-y-5">
                <div className="space-y-2">
                  <Label>{editor.mode === "add" ? "Days" : "Day"}</Label>
                  <div className="flex flex-wrap gap-2">
                    {WEEKDAYS.map((d) => {
                      const checked =
                        editor.mode === "add"
                          ? editor.days.includes(d.value)
                          : editor.day === d.value;
                      const toggle = () =>
                        setEditor((e) =>
                          !e
                            ? e
                            : e.mode === "add"
                              ? {
                                  ...e,
                                  days: e.days.includes(d.value)
                                    ? e.days.filter((x) => x !== d.value)
                                    : [...e.days, d.value],
                                }
                              : { ...e, day: d.value },
                        );
                      return editor.mode === "add" ? (
                        <label
                          key={d.value}
                          className={cn(
                            "flex cursor-pointer items-center gap-2 rounded-full border px-3 py-1.5 text-sm font-semibold transition-colors",
                            checked ? "border-primary bg-secondary text-primary" : "border-input",
                          )}
                        >
                          <Checkbox checked={checked} onCheckedChange={toggle} />
                          {d.short}
                        </label>
                      ) : (
                        <button
                          key={d.value}
                          type="button"
                          onClick={toggle}
                          aria-pressed={checked}
                          className={cn(
                            "rounded-full border px-3 py-1.5 text-sm font-semibold transition-colors",
                            checked
                              ? "border-primary bg-primary text-primary-foreground"
                              : "border-input",
                          )}
                        >
                          {d.short}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <TimeSelect
                    label="Start"
                    value={editor.start}
                    options={TIME_OPTIONS.slice(0, -2)}
                    onChange={(start) =>
                      setEditor(
                        (e) =>
                          e && {
                            ...e,
                            start,
                            end: e.end - start < 60 ? Math.min(start + 60, DAY_END) : e.end,
                          },
                      )
                    }
                  />
                  <TimeSelect
                    label="End"
                    value={editor.end}
                    options={TIME_OPTIONS.filter((m) => m >= editor.start + 60)}
                    onChange={(end) => setEditor((e) => e && { ...e, end })}
                  />
                </div>
                <p className="text-sm text-muted-foreground">
                  That's {Math.floor((editor.end - editor.start) / 60)} bookable 1-hour session
                  {Math.floor((editor.end - editor.start) / 60) === 1 ? "" : "s"} per day.
                </p>
              </div>

              <DialogFooter className="gap-2 sm:justify-between">
                {editor.mode === "edit" ? (
                  <Button
                    variant="destructive-soft"
                    onClick={() => setToRemove(windows.find((w) => w.id === editor.id) ?? null)}
                  >
                    <Trash2 /> Remove
                  </Button>
                ) : (
                  <span />
                )}
                <div className="flex gap-2">
                  <Button variant="outline" onClick={() => setEditor(null)}>
                    Cancel
                  </Button>
                  <Button
                    onClick={save}
                    disabled={editor.mode === "add" && editor.days.length === 0}
                  >
                    {editor.mode === "add" ? "Add time" : "Save changes"}
                  </Button>
                </div>
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>

      <Dialog open={!!toRemove} onOpenChange={(o) => !o && setToRemove(null)}>
        <DialogContent className="rounded-2xl">
          <DialogHeader>
            <DialogTitle>Remove this time slot?</DialogTitle>
            <DialogDescription>
              {toRemove &&
                `${weekdayName(toRemove.weekday)}, ${formatRange(toRemove.start, toRemove.end)}. Students won't be able to book it anymore.`}
            </DialogDescription>
          </DialogHeader>
          {removeImpact.length > 0 && (
            <p className="rounded-xl bg-warning-soft p-3 text-sm text-warning-foreground">
              You have {removeImpact.length} upcoming session{removeImpact.length === 1 ? "" : "s"}{" "}
              in this slot.
              {removeImpact.length === 1 ? " It stays" : " They stay"} on your calendar — cancel
              from your dashboard if you can't make it.
            </p>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setToRemove(null)}>
              Keep it
            </Button>
            <Button variant="destructive" onClick={confirmRemove}>
              Remove
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function TimeSelect({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: number;
  options: number[];
  onChange: (v: number) => void;
}) {
  const id = `time-${label.toLowerCase()}`;
  return (
    <div className="space-y-2">
      <Label htmlFor={id}>{label}</Label>
      <Select value={String(value)} onValueChange={(v) => onChange(Number(v))}>
        <SelectTrigger id={id}>
          <SelectValue />
        </SelectTrigger>
        <SelectContent className="max-h-64">
          {options.map((m) => (
            <SelectItem key={m} value={String(m)}>
              {formatMinutes(m)}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}
