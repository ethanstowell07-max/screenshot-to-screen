import { useState, type FormEvent, type ReactNode } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { BookOpen, Mail, MapPin, RotateCcw, Star } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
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
import { FormatTag, PageHeader, PersonAvatar, SectionTitle } from "@/components/campus/shared";
import { resetCampus, runAction, useCampus } from "@/lib/campus/store";
import { useNow } from "@/lib/campus/use-now";
import { updateStudentProfile, updateTutorProfile } from "@/lib/campus/actions";
import { displayStatus } from "@/lib/campus/scheduling";
import type { MeetingFormat, Student, Tutor } from "@/lib/campus/types";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/profile")({
  head: () => ({
    meta: [
      { title: "Profile · CampusConnect" },
      { name: "description", content: "Update your CampusConnect profile and preferences." },
      { property: "og:title", content: "Profile · CampusConnect" },
      { property: "og:description", content: "Update your CampusConnect profile and preferences." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Profile,
});

const YEARS = ["Freshman", "Sophomore", "Junior", "Senior", "Graduate"];
const FORMATS: { value: MeetingFormat; label: string }[] = [
  { value: "in-person", label: "In person" },
  { value: "virtual", label: "Virtual" },
];

function Profile() {
  const state = useCampus();
  const navigate = useNavigate();
  const [confirmReset, setConfirmReset] = useState(false);

  const doReset = () => {
    resetCampus();
    setConfirmReset(false);
    navigate({ to: "/" });
    toast.success("Demo data reset", {
      description: "All sample students, tutors and sessions are back.",
    });
  };

  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader eyebrow="Profile" title="Your profile" />
      {state.role === "student" ? (
        <StudentProfile
          key={state.currentStudentId}
          student={state.students.find((s) => s.id === state.currentStudentId)!}
        />
      ) : (
        <TutorProfile
          key={state.currentTutorId}
          tutor={state.tutors.find((t) => t.id === state.currentTutorId)!}
        />
      )}

      <section className="mt-10 card-surface p-5">
        <SectionTitle>Demo data</SectionTitle>
        <p className="text-sm text-muted-foreground">
          This app saves changes in your browser. Reset to bring back the original sample students,
          tutors and sessions.
        </p>
        <Button variant="outline" className="mt-4" onClick={() => setConfirmReset(true)}>
          <RotateCcw /> Reset demo data
        </Button>
      </section>

      <AlertDialog open={confirmReset} onOpenChange={setConfirmReset}>
        <AlertDialogContent className="rounded-2xl">
          <AlertDialogHeader>
            <AlertDialogTitle>Reset all demo data?</AlertDialogTitle>
            <AlertDialogDescription>
              Every booking, message, availability change and profile edit you've made will be
              erased.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="rounded-full">Keep my changes</AlertDialogCancel>
            <AlertDialogAction
              onClick={doReset}
              className="rounded-full bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              Reset
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

function IdentityCard({
  name,
  lines,
  children,
}: {
  name: string;
  lines: string[];
  children?: ReactNode;
}) {
  return (
    <section className="card-surface mb-6 flex flex-col gap-4 p-5 sm:flex-row sm:items-center">
      <PersonAvatar name={name} size="xl" />
      <div className="min-w-0">
        <h2 className="text-2xl font-semibold">{name}</h2>
        {lines.map((l) => (
          <p key={l} className="text-sm text-muted-foreground">
            {l}
          </p>
        ))}
        {children}
      </div>
    </section>
  );
}

function YearSelect({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  return (
    <div className="space-y-2">
      <Label htmlFor="year">Year</Label>
      <Select value={value} onValueChange={onChange}>
        <SelectTrigger id="year">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {YEARS.map((y) => (
            <SelectItem key={y} value={y}>
              {y}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}

function StudentProfile({ student }: { student: Student }) {
  const state = useCampus();
  const now = useNow();
  const [major, setMajor] = useState(student.major);
  const [year, setYear] = useState(student.year);
  const [preferredFormat, setPreferredFormat] = useState(student.preferredFormat);

  const mine = state.appointments.filter((a) => a.studentId === student.id);
  const completed = mine.filter((a) => displayStatus(a, now) === "completed").length;
  const tutorsMet = new Set(
    mine.filter((a) => displayStatus(a, now) === "completed").map((a) => a.tutorId),
  ).size;
  const dirty =
    major !== student.major || year !== student.year || preferredFormat !== student.preferredFormat;

  const save = (e: FormEvent) => {
    e.preventDefault();
    const res = runAction((s) =>
      updateStudentProfile(s, student.id, { major, year, preferredFormat }),
    );
    if (res.ok) toast.success("Profile saved");
    else toast.error("Couldn't save", { description: res.error });
  };

  return (
    <>
      <IdentityCard name={student.name} lines={[`${student.year} · ${student.major}`]}>
        <p className="mt-1 inline-flex items-center gap-1.5 text-sm text-muted-foreground">
          <Mail className="h-4 w-4" /> {student.email}
        </p>
        <p className="mt-2 text-sm font-semibold">
          {completed} session{completed === 1 ? "" : "s"} completed with {tutorsMet} tutor
          {tutorsMet === 1 ? "" : "s"}
        </p>
      </IdentityCard>

      <form onSubmit={save} className="card-surface space-y-5 p-5">
        <SectionTitle>Details</SectionTitle>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-2">
            <Label htmlFor="major">Major</Label>
            <Input
              id="major"
              value={major}
              onChange={(e) => setMajor(e.target.value)}
              maxLength={80}
            />
          </div>
          <YearSelect value={year} onChange={setYear} />
        </div>
        <div className="space-y-2">
          <Label>Preferred session format</Label>
          <RadioGroup
            value={preferredFormat}
            onValueChange={(v) => setPreferredFormat(v as MeetingFormat)}
            className="flex flex-wrap gap-3"
          >
            {FORMATS.map((f) => (
              <label
                key={f.value}
                className={cn(
                  "flex cursor-pointer items-center gap-2 rounded-full border px-4 py-2 text-sm font-semibold",
                  preferredFormat === f.value
                    ? "border-primary bg-secondary text-primary"
                    : "border-input",
                )}
              >
                <RadioGroupItem value={f.value} />
                {f.label}
              </label>
            ))}
          </RadioGroup>
        </div>
        <Button type="submit" disabled={!dirty}>
          Save changes
        </Button>
      </form>
    </>
  );
}

function TutorProfile({ tutor }: { tutor: Tutor }) {
  const state = useCampus();
  const [major, setMajor] = useState(tutor.major);
  const [year, setYear] = useState(tutor.year);
  const [bio, setBio] = useState(tutor.bio);
  const [location, setLocation] = useState(tutor.location);
  const [courses, setCourses] = useState(tutor.courses);
  const [formats, setFormats] = useState(tutor.formats);

  const toggle = <T,>(list: T[], v: T) =>
    list.includes(v) ? list.filter((x) => x !== v) : [...list, v];

  const save = (e: FormEvent) => {
    e.preventDefault();
    const res = runAction((s) =>
      updateTutorProfile(s, tutor.id, { major, year, bio, location, courses, formats }),
    );
    if (res.ok)
      toast.success("Profile saved", { description: "Students will see your updates right away." });
    else toast.error("Couldn't save", { description: res.error });
  };

  return (
    <>
      <IdentityCard name={tutor.name} lines={[`${tutor.year} · ${tutor.major}`]}>
        <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted-foreground">
          <span className="inline-flex items-center gap-1.5">
            <Star className="h-4 w-4 fill-current text-warning" /> {tutor.rating.toFixed(1)}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <BookOpen className="h-4 w-4" /> {tutor.sessionsLed} sessions led
          </span>
          {tutor.formats.includes("in-person") && (
            <span className="inline-flex items-center gap-1.5">
              <MapPin className="h-4 w-4" /> {tutor.location}
            </span>
          )}
          {tutor.formats.map((f) => (
            <FormatTag key={f} format={f} />
          ))}
        </div>
      </IdentityCard>

      <form onSubmit={save} className="card-surface space-y-5 p-5">
        <SectionTitle>Tutor details</SectionTitle>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-2">
            <Label htmlFor="major">Major</Label>
            <Input
              id="major"
              value={major}
              onChange={(e) => setMajor(e.target.value)}
              maxLength={80}
            />
          </div>
          <YearSelect value={year} onChange={setYear} />
        </div>
        <div className="space-y-2">
          <Label htmlFor="bio">Bio</Label>
          <Textarea
            id="bio"
            value={bio}
            onChange={(e) => setBio(e.target.value)}
            maxLength={500}
            rows={4}
          />
          <p className="text-right text-xs text-muted-foreground">{bio.length}/500</p>
        </div>

        <div className="space-y-2">
          <Label>Courses you tutor</Label>
          <div className="grid gap-2 sm:grid-cols-2">
            {state.courses.map((c) => (
              <label
                key={c.code}
                className={cn(
                  "flex cursor-pointer items-center gap-3 rounded-xl border p-3 text-sm",
                  courses.includes(c.code) ? "border-primary bg-secondary" : "border-input",
                )}
              >
                <Checkbox
                  checked={courses.includes(c.code)}
                  onCheckedChange={() => setCourses((l) => toggle(l, c.code))}
                />
                <span>
                  <span className="font-bold">{c.code}</span>
                  <span className="text-muted-foreground"> · {c.name}</span>
                </span>
              </label>
            ))}
          </div>
        </div>

        <div className="space-y-2">
          <Label>Meeting formats</Label>
          <div className="flex flex-wrap gap-3">
            {FORMATS.map((f) => (
              <label
                key={f.value}
                className={cn(
                  "flex cursor-pointer items-center gap-2 rounded-full border px-4 py-2 text-sm font-semibold",
                  formats.includes(f.value)
                    ? "border-primary bg-secondary text-primary"
                    : "border-input",
                )}
              >
                <Checkbox
                  checked={formats.includes(f.value)}
                  onCheckedChange={() => setFormats((l) => toggle(l, f.value))}
                />
                {f.label}
              </label>
            ))}
          </div>
        </div>

        {formats.includes("in-person") && (
          <div className="space-y-2">
            <Label htmlFor="location">In-person meeting spot</Label>
            <Input
              id="location"
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              maxLength={100}
              placeholder="e.g. Hartwell Library, Room 2B"
            />
          </div>
        )}

        <Button type="submit">Save changes</Button>
      </form>
    </>
  );
}
