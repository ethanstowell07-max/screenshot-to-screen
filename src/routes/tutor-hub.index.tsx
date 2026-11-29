import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import {
  CalendarCheck,
  CalendarClock,
  Check,
  Inbox,
  MessageSquare,
  Star,
  Users,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { AppointmentCard } from "@/components/campus/AppointmentCard";
import {
  EmptyState,
  PageHeader,
  RoleGate,
  SectionTitle,
  TextLink,
} from "@/components/campus/shared";
import { runAction, useCampus } from "@/lib/campus/store";
import { useNow } from "@/lib/campus/use-now";
import { cancelAppointment, respondToRequest } from "@/lib/campus/actions";
import { isUpcoming, sortByDate, windowsFor } from "@/lib/campus/scheduling";
import { formatDateLong, formatMinutes, formatRange, weekdayName } from "@/lib/campus/time";
import type { Appointment } from "@/lib/campus/types";

export const Route = createFileRoute("/tutor-hub/")({
  head: () => ({
    meta: [
      { title: "Tutor Dashboard · CampusConnect" },
      {
        name: "description",
        content: "Accept or decline session requests and see your upcoming tutoring sessions.",
      },
      { property: "og:title", content: "Tutor Dashboard · CampusConnect" },
      {
        property: "og:description",
        content: "Accept or decline session requests and see your upcoming tutoring sessions.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: () => (
    <RoleGate role="tutor">
      <TutorDashboard />
    </RoleGate>
  ),
});

function TutorDashboard() {
  const state = useCampus();
  const now = useNow();
  const me = state.tutors.find((t) => t.id === state.currentTutorId)!;
  const [toDecline, setToDecline] = useState<Appointment | null>(null);
  const [reason, setReason] = useState("");
  const [toCancel, setToCancel] = useState<Appointment | null>(null);

  const mine = state.appointments.filter((a) => a.tutorId === me.id);
  const upcoming = sortByDate(mine.filter((a) => isUpcoming(a, now)));
  const requests = upcoming.filter((a) => a.status === "pending");
  const confirmed = upcoming.filter((a) => a.status === "confirmed");
  const studentCount = new Set(mine.map((a) => a.studentId)).size;
  const windows = windowsFor(state, me.id);

  const studentName = (a: Appointment) =>
    state.students.find((s) => s.id === a.studentId)?.name ?? "the student";

  const accept = (a: Appointment) => {
    const res = runAction((s, n) => respondToRequest(s, a.id, "accept", n));
    if (res.ok) {
      toast.success("Session confirmed", { description: `${studentName(a)} has been notified.` });
    } else {
      toast.error("Couldn't accept", { description: res.error });
    }
  };

  const confirmDecline = () => {
    if (!toDecline) return;
    const res = runAction((s, n) => respondToRequest(s, toDecline.id, "decline", n, reason));
    if (res.ok) {
      toast.success("Request declined", {
        description: `${studentName(toDecline)} will be asked to pick another time.`,
      });
    } else {
      toast.error("Couldn't decline", { description: res.error });
    }
    setToDecline(null);
    setReason("");
  };

  const confirmCancel = () => {
    if (!toCancel) return;
    const res = runAction((s, n) => cancelAppointment(s, toCancel.id, "tutor", n));
    if (res.ok) {
      toast.success("Session canceled", {
        description: `${studentName(toCancel)} has been notified.`,
      });
    } else {
      toast.error("Couldn't cancel", { description: res.error });
    }
    setToCancel(null);
  };

  return (
    <div className="space-y-10">
      <PageHeader
        eyebrow="Peer tutor dashboard"
        title={`Welcome back, ${me.name.split(" ")[0]}`}
        description={
          requests.length === 0
            ? "You're all caught up on session requests."
            : `You have ${requests.length} session request${requests.length === 1 ? "" : "s"} waiting for a response.`
        }
        actions={
          <Button asChild variant="outline">
            <Link to="/tutor-hub/availability">
              <CalendarClock /> Manage availability
            </Link>
          </Button>
        }
      />

      <section className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-4">
        {[
          { icon: Inbox, label: "Requests", value: requests.length },
          { icon: CalendarCheck, label: "Confirmed upcoming", value: confirmed.length },
          { icon: Users, label: "Students helped", value: studentCount },
          { icon: Star, label: "Rating", value: me.rating.toFixed(1) },
        ].map((s) => (
          <div key={s.label} className="card-surface p-4 sm:p-5">
            <s.icon className="h-5 w-5 text-primary-soft" />
            <p className="mt-3 font-display text-3xl font-semibold">{s.value}</p>
            <p className="text-xs font-semibold text-muted-foreground sm:text-sm">{s.label}</p>
          </div>
        ))}
      </section>

      <div className="grid gap-10 lg:grid-cols-[1.6fr_1fr]">
        <div className="space-y-10">
          <section>
            <SectionTitle>Session requests</SectionTitle>
            {requests.length === 0 ? (
              <EmptyState
                icon={Inbox}
                title="No pending requests"
                description="When a student books one of your open slots, the request will show up here."
              />
            ) : (
              <div className="space-y-3">
                {requests.map((a) => (
                  <AppointmentCard
                    key={a.id}
                    appointment={a}
                    perspective="tutor"
                    now={now}
                    actions={
                      <>
                        <Button variant="success" size="sm" onClick={() => accept(a)}>
                          <Check /> Accept
                        </Button>
                        <Button
                          variant="destructive-soft"
                          size="sm"
                          onClick={() => setToDecline(a)}
                        >
                          <X /> Decline
                        </Button>
                      </>
                    }
                  />
                ))}
              </div>
            )}
          </section>

          <section>
            <SectionTitle>Upcoming sessions</SectionTitle>
            {confirmed.length === 0 ? (
              <EmptyState
                icon={CalendarCheck}
                title="No confirmed sessions"
                description="Accepted requests will appear here."
              />
            ) : (
              <div className="space-y-3">
                {confirmed.map((a) => (
                  <AppointmentCard
                    key={a.id}
                    appointment={a}
                    perspective="tutor"
                    now={now}
                    actions={
                      <>
                        <Button asChild variant="ghost" size="sm" aria-label="Message student">
                          <Link to="/messages" search={{ with: a.studentId }}>
                            <MessageSquare />
                          </Link>
                        </Button>
                        <Button variant="destructive-soft" size="sm" onClick={() => setToCancel(a)}>
                          <X /> Cancel
                        </Button>
                      </>
                    }
                  />
                ))}
              </div>
            )}
          </section>
        </div>

        <aside>
          <SectionTitle action={<TextLink to="/tutor-hub/availability">Edit</TextLink>}>
            Weekly availability
          </SectionTitle>
          {windows.length === 0 ? (
            <EmptyState
              icon={CalendarClock}
              title="No open hours"
              description="Students can't book you until you add some availability."
              action={
                <Button asChild>
                  <Link to="/tutor-hub/availability">Add availability</Link>
                </Button>
              }
            />
          ) : (
            <ul className="card-surface divide-y divide-border">
              {windows.map((w) => (
                <li key={w.id} className="flex items-center justify-between gap-3 p-4 text-sm">
                  <span className="font-bold">{weekdayName(w.weekday)}</span>
                  <span className="text-muted-foreground">{formatRange(w.start, w.end)}</span>
                </li>
              ))}
            </ul>
          )}
        </aside>
      </div>

      <Dialog
        open={!!toDecline}
        onOpenChange={(o) => {
          if (!o) {
            setToDecline(null);
            setReason("");
          }
        }}
      >
        <DialogContent className="rounded-2xl">
          <DialogHeader>
            <DialogTitle>Decline this request?</DialogTitle>
            <DialogDescription>
              {toDecline
                ? `${toDecline.courseCode} with ${studentName(toDecline)} on ${formatDateLong(toDecline.date)} at ${formatMinutes(toDecline.start)}.`
                : ""}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-2">
            <Label htmlFor="decline-reason">Note for the student (optional)</Label>
            <Textarea
              id="decline-reason"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              maxLength={200}
              placeholder="e.g. I have a lab that afternoon — could you try Thursday?"
            />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setToDecline(null)}>
              Keep request
            </Button>
            <Button variant="destructive" onClick={confirmDecline}>
              Decline request
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog open={!!toCancel} onOpenChange={(o) => !o && setToCancel(null)}>
        <AlertDialogContent className="rounded-2xl">
          <AlertDialogHeader>
            <AlertDialogTitle>Cancel this session?</AlertDialogTitle>
            <AlertDialogDescription>
              {toCancel
                ? `${toCancel.courseCode} with ${studentName(toCancel)} on ${formatDateLong(toCancel.date)} at ${formatMinutes(toCancel.start)}. The student will be notified.`
                : ""}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="rounded-full">Keep session</AlertDialogCancel>
            <AlertDialogAction
              onClick={confirmCancel}
              className="rounded-full bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              Yes, cancel it
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
