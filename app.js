// ============================================================================
// Spartans. AC — application logic
// Plain React.createElement (no JSX/Babel needed at runtime) + Supabase for
// real accounts and a real shared database. See SETUP.md before first run.
// ============================================================================
const { useState, useEffect, useMemo, useCallback } = React;
const e = React.createElement;

const cfg = window.SPARTANS_CONFIG;
const CONFIGURED = cfg && !cfg.SUPABASE_URL.startsWith("PASTE_");
const sb = CONFIGURED ? supabase.createClient(cfg.SUPABASE_URL, cfg.SUPABASE_ANON_KEY) : null;

const VERSES = [
  { text: "I can do all this through him who gives me strength.", ref: "Philippians 4:13" },
  { text: "but those who hope in the LORD will renew their strength.", ref: "Isaiah 40:31" },
  { text: "Be strong and courageous. Do not be afraid; do not be discouraged.", ref: "Joshua 1:9" },
  { text: "let us run with perseverance the race marked out for us.", ref: "Hebrews 12:1" },
];
function verseOfDay() {
  const d = new Date();
  const idx = (d.getFullYear() * 1000 + dayOfYear(d)) % VERSES.length;
  return VERSES[idx];
}
function dayOfYear(d) { const start = new Date(d.getFullYear(), 0, 0); return Math.floor((d - start) / 86400000); }
function todayISO() { return new Date().toISOString().slice(0, 10); }
function weekStartISO(dateStr) {
  const d = new Date(dateStr + "T00:00:00");
  const day = d.getDay(); // 0 = Sun
  const diff = day === 0 ? -6 : 1 - day; // Monday as start
  d.setDate(d.getDate() + diff);
  return d.toISOString().slice(0, 10);
}
function addDays(iso, n) { const d = new Date(iso + "T00:00:00"); d.setDate(d.getDate() + n); return d.toISOString().slice(0, 10); }
function fmtDay(iso) { const d = new Date(iso + "T00:00:00"); return d.toLocaleDateString(undefined, { weekday: "short" }); }
function fmtDate(iso) { const d = new Date(iso + "T00:00:00"); return d.getDate(); }

function Toast({ message }) {
  if (!message) return null;
  return e("div", { className: "toast" }, message);
}

function useToast() {
  const [msg, setMsg] = useState(null);
  const show = useCallback((m) => { setMsg(m); setTimeout(() => setMsg(null), 2200); }, []);
  return [msg, show];
}

// ---------------------------------------------------------------------------
// Config-missing screen
// ---------------------------------------------------------------------------
function NotConfigured() {
  return e("div", { className: "app-shell", style: { padding: 28, justifyContent: "center" } },
    e("h2", null, "Almost there"),
    e("p", { className: "card-meta" },
      "This app needs to be connected to a Supabase project before anyone can sign in. Open ",
      e("code", null, "config.js"), " and paste in your Project URL and anon key — see ",
      e("code", null, "SETUP.md"), " for the full walkthrough."));
}

// ---------------------------------------------------------------------------
// Auth screen
// ---------------------------------------------------------------------------
function AuthScreen({ onToast }) {
  const [mode, setMode] = useState("signin"); // signin | signup
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [role, setRole] = useState("athlete");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  async function submit(ev) {
    ev.preventDefault();
    setErr(""); setBusy(true);
    try {
      if (mode === "signin") {
        const { error } = await sb.auth.signInWithPassword({ email, password });
        if (error) throw error;
      } else {
        if (!name.trim()) throw new Error("Enter your name.");
        if (password.length < 6) throw new Error("Password must be at least 6 characters.");
        const { data, error } = await sb.auth.signUp({ email, password });
        if (error) throw error;
        if (data.user) {
          const { error: perr } = await sb.from("profiles").insert({
            id: data.user.id, name: name.trim(), role,
          });
          if (perr) throw perr;
        }
        onToast("Account created — you're in.");
      }
    } catch (ex) {
      setErr(ex.message || String(ex));
    } finally {
      setBusy(false);
    }
  }

  return e("div", { className: "app-shell", style: { justifyContent: "center", padding: "40px 24px" } },
    e("div", { style: { textAlign: "center", marginBottom: 24 } },
      e("img", { src: "assets/spartans-logo.png", alt: "Spartans Academy", style: { width: 64, height: 64, margin: "0 auto 12px", display: "block" } }),
      e("h2", null, "Spartans Academy"),
      e("div", { className: "card-meta" }, mode === "signin" ? "Sign in to Spartans. AC" : "Create your account")),
    e("form", { onSubmit: submit },
      mode === "signup" && e("div", { className: "field" },
        e("label", null, "Full name"),
        e("input", { className: "input", value: name, onChange: ev => setName(ev.target.value), required: true })),
      mode === "signup" && e("div", { className: "field" },
        e("label", null, "I am a…"),
        e("div", { className: "seg" },
          e("button", { type: "button", className: "seg-opt" + (role === "athlete" ? " active" : ""), onClick: () => setRole("athlete") }, "Athlete"),
          e("button", { type: "button", className: "seg-opt" + (role === "coach" ? " active" : ""), onClick: () => setRole("coach") }, "Coach"))),
      e("div", { className: "field" },
        e("label", null, "Email"),
        e("input", { className: "input", type: "email", value: email, onChange: ev => setEmail(ev.target.value), required: true })),
      e("div", { className: "field" },
        e("label", null, "Password"),
        e("input", { className: "input", type: "password", value: password, onChange: ev => setPassword(ev.target.value), required: true, minLength: 6 })),
      err && e("p", { style: { color: "var(--color-accent-2-300)", fontSize: 12 } }, err),
      e("button", { className: "btn btn-primary btn-block", disabled: busy },
        busy ? "Please wait…" : (mode === "signin" ? "Sign In" : "Create Account"))),
    e("button", {
      className: "btn btn-ghost", style: { marginTop: 16, alignSelf: "center" },
      onClick: () => { setMode(mode === "signin" ? "signup" : "signin"); setErr(""); },
    }, mode === "signin" ? "New here? Create an account" : "Already have an account? Sign in"));
}

// ---------------------------------------------------------------------------
// Tab bar + top bar
// ---------------------------------------------------------------------------
const TABS = [
  { id: "today", label: "Today" },
  { id: "calendar", label: "Calendar" },
  { id: "journal", label: "Journal" },
  { id: "film", label: "Film" },
  { id: "team", label: "Team" },
];

function TabBar({ active, onChange }) {
  return e("div", { className: "tabbar" },
    TABS.map(t => e("button", {
      key: t.id, onClick: () => onChange(t.id),
      style: { color: active === t.id ? "var(--color-accent)" : "var(--color-neutral-600)" },
    }, e("div", { className: "icon" }), e("div", { className: "label" }, t.label))));
}

function TopBar({ profile, onLogout }) {
  return e("div", { className: "topbar" },
    e("div", { className: "card-meta" }, profile.name, profile.head_coach ? " · Head Coach" : ""),
    e("button", { className: "btn btn-ghost", onClick: onLogout }, "Log out"));
}

// ---------------------------------------------------------------------------
// Today tab
// ---------------------------------------------------------------------------
function TodayTab({ profile, roster, onToast }) {
  const [day, setDay] = useState(null);
  const [exercises, setExercises] = useState([]);
  const [logs, setLogs] = useState({}); // exercise_id -> [set_logs]
  const [attendance, setAttendance] = useState({});
  const [loading, setLoading] = useState(true);
  const [activeExercise, setActiveExercise] = useState(null);
  const isCoach = profile.role === "coach";

  const load = useCallback(async () => {
    setLoading(true);
    const today = todayISO();
    const { data: dayRow } = await sb.from("week_days").select("*").eq("day_date", today).maybeSingle();
    setDay(dayRow || null);
    if (dayRow) {
      const { data: exs } = await sb.from("exercises").select("*").eq("day_id", dayRow.id).order("sort");
      setExercises(exs || []);
      if (!isCoach && exs && exs.length) {
        const ids = exs.map(x => x.id);
        const { data: setRows } = await sb.from("set_logs").select("*").in("exercise_id", ids).eq("profile_id", profile.id);
        const grouped = {};
        (setRows || []).forEach(s => { (grouped[s.exercise_id] = grouped[s.exercise_id] || []).push(s); });
        setLogs(grouped);
      }
    } else {
      setExercises([]);
    }
    if (isCoach) {
      const { data: att } = await sb.from("attendance").select("*").eq("day_date", today);
      const map = {}; (att || []).forEach(a => { map[a.profile_id] = a.present; });
      setAttendance(map);
    }
    setLoading(false);
  }, [profile.id, isCoach]);

  useEffect(() => { load(); }, [load]);

  async function toggleAttendance(athleteId) {
    const present = !attendance[athleteId];
    setAttendance(a => ({ ...a, [athleteId]: present }));
    await sb.from("attendance").upsert({ profile_id: athleteId, day_date: todayISO(), present }, { onConflict: "profile_id,day_date" });
  }

  if (loading) return e("div", { className: "screen", style: { display: "flex", justifyContent: "center", paddingTop: 60 } }, e("div", { className: "spinner" }));

  const verse = verseOfDay();

  if (activeExercise) {
    return e(WorkoutLogger, {
      exercise: activeExercise, profile,
      existing: logs[activeExercise.id] || [],
      onDone: (updated) => {
        setLogs(l => ({ ...l, [activeExercise.id]: updated }));
        setActiveExercise(null);
        onToast("Sets logged.");
      },
      onExit: () => setActiveExercise(null),
    });
  }

  return e("div", { className: "screen" },
    e("div", { className: "card", style: { marginBottom: 12, background: "var(--color-accent-900)", borderLeft: "3px solid var(--color-accent)" } },
      e("div", { className: "card-kicker" }, "Verse of the day"),
      e("p", { style: { fontStyle: "italic", margin: "0 0 4px" } }, '"' + verse.text + '"'),
      e("div", { className: "card-meta" }, verse.ref)),

    !day && e("div", { className: "card" }, e("p", { style: { margin: 0 } }, "No workout scheduled for today.")),

    day && isCoach && e(React.Fragment, null,
      e("h2", null, "Team — Today"),
      e("div", { className: "card-meta", style: { marginBottom: 14 } }, day.label + " · " + (day.workout || day.rest_note || day.summary || "")),
      e("div", { className: "section-label" }, "Attendance"),
      roster.filter(r => r.role === "athlete").map(a =>
        e("div", { key: a.id, className: "card", style: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 8 } },
          e("div", null, a.name, e("div", { className: "card-meta" }, a.group_name)),
          e("button", {
            className: "btn " + (attendance[a.id] ? "btn-primary" : "btn-secondary"),
            onClick: () => toggleAttendance(a.id),
          }, attendance[a.id] ? "✓ Present" : "Mark present")))),

    day && !isCoach && e(React.Fragment, null,
      e("div", { className: "section-label" }, day.label + (day.subtype ? " · " + day.subtype : "")),
      day.type === "rest" ? e("div", { className: "card" }, e("h3", null, "Rest day"), e("p", null, day.rest_note)) :
      day.type === "meet" ? e("div", { className: "card" }, e("h3", null, "Meet"), e("p", null, day.summary)) :
      e(React.Fragment, null,
        e("h3", null, day.location || "Training"),
        exercises.length === 0 && e("p", { className: "card-meta" }, "No exercises added yet."),
        exercises.map(ex => {
          const done = (logs[ex.id] || []).length >= ex.sets;
          return e("div", {
            key: ex.id, className: "card", style: { flexDirection: "row", alignItems: "center", gap: 12, marginBottom: 10, cursor: "pointer" },
            onClick: () => setActiveExercise(ex),
          },
            e("div", { style: { flex: 1 } },
              ex.tag && e("span", { className: "tag tag-neutral", style: { marginBottom: 6 } }, ex.tag),
              e("div", { className: "card-title" }, ex.name),
              e("div", { className: "card-meta" }, ex.sets + " x " + ex.reps + (ex.weight ? " @ " + ex.weight + " lb" : ""))),
            e("div", { style: { color: done ? "var(--color-accent)" : "var(--color-neutral-600)" } }, done ? "✓" : "›"));
        }))));
}

function WorkoutLogger({ exercise, profile, existing, onDone, onExit }) {
  const [sets, setSets] = useState(() => {
    const arr = [];
    for (let i = 0; i < exercise.sets; i++) {
      const prior = existing.find(s => s.set_number === i + 1);
      arr.push({ set_number: i + 1, weight: prior ? prior.weight : exercise.weight, reps: prior ? prior.reps : exercise.reps, done: prior ? prior.done : false });
    }
    return arr;
  });
  const [saving, setSaving] = useState(false);

  function adjust(i, field, delta) {
    setSets(s => s.map((row, idx) => idx === i ? { ...row, [field]: Math.max(0, +(row[field] + delta).toFixed(1)) } : row));
  }
  function markDone(i) {
    setSets(s => s.map((row, idx) => idx === i ? { ...row, done: true } : row));
  }

  async function saveAll() {
    setSaving(true);
    const rows = sets.map(s => ({ exercise_id: exercise.id, profile_id: profile.id, set_number: s.set_number, weight: s.weight, reps: s.reps, done: s.done }));
    const { data, error } = await sb.from("set_logs").upsert(rows, { onConflict: "exercise_id,profile_id,set_number" }).select();
    setSaving(false);
    if (!error) onDone(data);
  }

  return e("div", { className: "screen", style: { display: "flex", flexDirection: "column" } },
    e("div", { style: { display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 10 } },
      e("button", { className: "btn btn-ghost", onClick: onExit }, "← Back"),
      e("div", { className: "card-meta" }, exercise.tag)),
    e("h2", null, exercise.name),
    sets.map((row, i) =>
      e("div", { key: i, className: "card", style: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 8 } },
        e("div", null, "Set " + row.set_number),
        e("div", { style: { display: "flex", alignItems: "center", gap: 10 } },
          exercise.unit_type === "weight" && e(React.Fragment, null,
            e("button", { className: "btn btn-icon btn-secondary", onClick: () => adjust(i, "weight", -5) }, "–"),
            e("div", null, (row.weight || 0) + " lb"),
            e("button", { className: "btn btn-icon btn-secondary", onClick: () => adjust(i, "weight", 5) }, "+")),
          e("div", { className: "card-meta" }, row.reps + (exercise.unit_type === "time" ? "s" : " reps")),
          row.done ? e("div", { style: { color: "var(--color-accent)" } }, "✓") :
            e("button", { className: "btn btn-primary", onClick: () => markDone(i) }, "Done")))),
    e("div", { style: { marginTop: "auto", paddingTop: 16 } },
      e("button", { className: "btn btn-primary btn-block", disabled: saving, onClick: saveAll }, saving ? "Saving…" : "Save & Return")));
}

// ---------------------------------------------------------------------------
// Calendar tab
// ---------------------------------------------------------------------------
function CalendarTab({ profile, onToast }) {
  const [weekStart, setWeekStart] = useState(weekStartISO(todayISO()));
  const [days, setDays] = useState([]);
  const [selDate, setSelDate] = useState(todayISO());
  const [loading, setLoading] = useState(true);
  const isCoach = profile.role === "coach";

  const load = useCallback(async () => {
    setLoading(true);
    const dates = Array.from({ length: 7 }, (_, i) => addDays(weekStart, i));
    const { data } = await sb.from("week_days").select("*").in("day_date", dates);
    const byDate = {};
    (data || []).forEach(d => { byDate[d.day_date] = d; });
    const full = dates.map(d => byDate[d] || { day_date: d, label: fmtDay(d), type: "training" });
    setDays(full);
    setLoading(false);
  }, [weekStart]);

  useEffect(() => { load(); }, [load]);

  const selDay = days.find(d => d.day_date === selDate) || days[0];

  async function patch(field, value) {
    const updated = { ...selDay, [field]: value, label: fmtDay(selDay.day_date) };
    setDays(ds => ds.map(d => d.day_date === selDay.day_date ? updated : d));
    await sb.from("week_days").upsert({ day_date: selDay.day_date, label: updated.label, type: updated.type || "training",
      subtype: updated.subtype, location: updated.location, warmup: updated.warmup, drills: updated.drills,
      workout: updated.workout, post: updated.post, notes: updated.notes, rest_note: updated.rest_note, summary: updated.summary,
    }, { onConflict: "day_date" });
  }

  if (loading) return e("div", { className: "screen", style: { display: "flex", justifyContent: "center", paddingTop: 60 } }, e("div", { className: "spinner" }));

  return e("div", { className: "screen" },
    e("div", { style: { display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 14 } },
      e("button", { className: "btn btn-ghost", onClick: () => setWeekStart(w => addDays(w, -7)) }, "‹"),
      e("h3", { style: { margin: 0 } }, "Week of " + weekStart),
      e("button", { className: "btn btn-ghost", onClick: () => setWeekStart(w => addDays(w, 7)) }, "›")),
    e("div", { style: { display: "flex", gap: 6, marginBottom: 16 } },
      days.map(d => e("button", {
        key: d.day_date, onClick: () => setSelDate(d.day_date),
        className: "btn " + (d.day_date === selDate ? "btn-primary" : "btn-secondary"),
        style: { flex: 1, flexDirection: "column", padding: "8px 2px", fontSize: 11 },
      }, e("div", null, fmtDay(d.day_date)), e("div", null, fmtDate(d.day_date)))),

    selDay && e(React.Fragment, null,
      isCoach ? e(React.Fragment, null,
        e("div", { className: "seg", style: { marginBottom: 14 } },
          ["training", "rest", "meet", "other"].map(t => e("button", {
            key: t, className: "seg-opt" + (selDay.type === t ? " active" : ""), onClick: () => patch("type", t),
          }, t[0].toUpperCase() + t.slice(1)))),
        selDay.type === "training" && e(React.Fragment, null,
          e("div", { className: "field" }, e("label", null, "Location"), e("input", { className: "input", value: selDay.location || "", onChange: ev => patch("location", ev.target.value) })),
          e("div", { className: "field" }, e("label", null, "Warm-up"), e("input", { className: "input", value: selDay.warmup || "", onChange: ev => patch("warmup", ev.target.value) })),
          e("div", { className: "field" }, e("label", null, "Drills"), e("input", { className: "input", value: selDay.drills || "", onChange: ev => patch("drills", ev.target.value) })),
          e("div", { className: "field" }, e("label", null, "Workout"), e("textarea", { className: "input", value: selDay.workout || "", onChange: ev => patch("workout", ev.target.value) })),
          e("div", { className: "field" }, e("label", null, "Post / cooldown"), e("input", { className: "input", value: selDay.post || "", onChange: ev => patch("post", ev.target.value) })),
          e("div", { className: "field" }, e("label", null, "Notes"), e("textarea", { className: "input", value: selDay.notes || "", onChange: ev => patch("notes", ev.target.value) }))),
        selDay.type === "rest" && e("div", { className: "field" }, e("label", null, "Rest day note"), e("textarea", { className: "input", value: selDay.rest_note || "", onChange: ev => patch("rest_note", ev.target.value) })),
        selDay.type === "meet" && e("div", { className: "field" }, e("label", null, "Meet details"), e("textarea", { className: "input", value: selDay.summary || "", onChange: ev => patch("summary", ev.target.value) }))
      ) : e("div", { className: "card" },
        e("h3", null, selDay.label),
        selDay.type === "rest" ? e("p", null, selDay.rest_note || "Rest day.") :
        selDay.type === "meet" ? e("p", null, selDay.summary || "Meet day.") :
        e(React.Fragment, null,
          selDay.location && e("p", null, e("b", null, "Where: "), selDay.location),
          selDay.warmup && e("p", null, e("b", null, "Warm-up: "), selDay.warmup),
          selDay.drills && e("p", null, e("b", null, "Drills: "), selDay.drills),
          selDay.workout && e("p", null, e("b", null, "Workout: "), selDay.workout),
          selDay.post && e("p", null, e("b", null, "Cooldown: "), selDay.post),
          selDay.notes && e("p", { className: "card-meta" }, selDay.notes))))));
}

// ---------------------------------------------------------------------------
// Journal tab
// ---------------------------------------------------------------------------
function JournalTab({ profile, roster }) {
  const [draft, setDraft] = useState("");
  const [mine, setMine] = useState([]);
  const [all, setAll] = useState([]);
  const [showAll, setShowAll] = useState(false);
  const isCoach = profile.role === "coach";

  const load = useCallback(async () => {
    const { data: own } = await sb.from("journal_entries").select("*").eq("profile_id", profile.id).order("created_at", { ascending: false });
    setMine(own || []);
    if (isCoach) {
      const { data: everyone } = await sb.from("journal_entries").select("*").order("created_at", { ascending: false }).limit(100);
      setAll(everyone || []);
    }
  }, [profile.id, isCoach]);

  useEffect(() => { load(); }, [load]);

  async function save() {
    if (!draft.trim()) return;
    const { error } = await sb.from("journal_entries").insert({ profile_id: profile.id, text: draft.trim() });
    if (!error) { setDraft(""); load(); }
  }

  const nameOf = (id) => (roster.find(r => r.id === id) || {}).name || "Athlete";
  const list = showAll ? all : mine;

  return e("div", { className: "screen" },
    e("h2", null, "Journal"),
    !isCoach && e(React.Fragment, null,
      e("textarea", { className: "input", rows: 4, placeholder: "How did training feel today?", value: draft, onChange: ev => setDraft(ev.target.value), style: { marginBottom: 8 } }),
      e("button", { className: "btn btn-primary btn-block", onClick: save, style: { marginBottom: 20 } }, "Save entry")),
    isCoach && e("div", { className: "seg", style: { marginBottom: 16 } },
      e("button", { className: "seg-opt" + (!showAll ? " active" : ""), onClick: () => setShowAll(false) }, "My entries"),
      e("button", { className: "seg-opt" + (showAll ? " active" : ""), onClick: () => setShowAll(true) }, "Whole team")),
    list.length === 0 && e("p", { className: "card-meta" }, "No entries yet."),
    list.map(en => e("div", { key: en.id, className: "card", style: { marginBottom: 10 } },
      showAll && e("div", { className: "card-kicker" }, nameOf(en.profile_id)),
      e("p", { style: { margin: "4px 0" } }, en.text),
      e("div", { className: "card-meta" }, new Date(en.created_at).toLocaleDateString()))));
}

// ---------------------------------------------------------------------------
// Film tab
// ---------------------------------------------------------------------------
function embedUrl(url) {
  const yt = url.match(/(?:youtu\.be\/|v=)([\w-]{11})/);
  if (yt) return "https://www.youtube.com/embed/" + yt[1];
  return null;
}

function FilmTab({ profile, roster }) {
  const [films, setFilms] = useState([]);
  const [openId, setOpenId] = useState(null);
  const [comments, setComments] = useState([]);
  const [commentDraft, setCommentDraft] = useState("");
  const [newTitle, setNewTitle] = useState("");
  const [newUrl, setNewUrl] = useState("");
  const [showAdd, setShowAdd] = useState(false);

  const nameOf = (id) => (roster.find(r => r.id === id) || {}).name || "Teammate";

  const load = useCallback(async () => {
    const { data } = await sb.from("films").select("*").order("created_at", { ascending: false });
    setFilms(data || []);
  }, []);
  useEffect(() => { load(); }, [load]);

  useEffect(() => {
    if (!openId) return;
    sb.from("film_comments").select("*").eq("film_id", openId).order("created_at").then(({ data }) => setComments(data || []));
  }, [openId]);

  async function addFilm() {
    if (!newTitle.trim() || !newUrl.trim()) return;
    const { error } = await sb.from("films").insert({ title: newTitle.trim(), video_url: newUrl.trim(), profile_id: profile.id });
    if (!error) { setNewTitle(""); setNewUrl(""); setShowAdd(false); load(); }
  }
  async function addComment() {
    if (!commentDraft.trim()) return;
    const { error } = await sb.from("film_comments").insert({ film_id: openId, profile_id: profile.id, text: commentDraft.trim() });
    if (!error) { setCommentDraft(""); sb.from("film_comments").select("*").eq("film_id", openId).order("created_at").then(({ data }) => setComments(data || [])); }
  }

  const open = films.find(f => f.id === openId);

  if (open) {
    const embed = embedUrl(open.video_url);
    return e("div", { className: "screen" },
      e("button", { className: "btn btn-ghost", onClick: () => setOpenId(null), style: { marginBottom: 10 } }, "← Back to film"),
      e("h3", null, open.title),
      e("div", { className: "card-meta", style: { marginBottom: 10 } }, nameOf(open.profile_id) + " · " + new Date(open.created_at).toLocaleDateString()),
      embed ? e("div", { style: { position: "relative", paddingTop: "56.25%", borderRadius: 10, overflow: "hidden", marginBottom: 14 } },
        e("iframe", { src: embed, style: { position: "absolute", inset: 0, width: "100%", height: "100%", border: 0 }, allowFullScreen: true }))
        : e("a", { href: open.video_url, target: "_blank", rel: "noreferrer", className: "btn btn-secondary btn-block", style: { marginBottom: 14 } }, "Open video ↗"),
      e("div", { className: "section-label" }, "Notes"),
      comments.length === 0 && e("p", { className: "card-meta" }, "No notes yet — be the first."),
      comments.map(c => e("div", { key: c.id, className: "card", style: { marginBottom: 8 } },
        e("div", { className: "card-kicker" }, nameOf(c.profile_id)),
        e("p", { style: { margin: "4px 0" } }, c.text))),
      e("div", { style: { display: "flex", gap: 8, marginTop: 10 } },
        e("input", { className: "input", placeholder: "Add a note…", value: commentDraft, onChange: ev => setCommentDraft(ev.target.value) }),
        e("button", { className: "btn btn-primary", onClick: addComment }, "Post")));
  }

  return e("div", { className: "screen" },
    e("div", { style: { display: "flex", justifyContent: "space-between", alignItems: "center" } },
      e("h2", null, "Film"),
      e("button", { className: "btn btn-ghost", onClick: () => setShowAdd(s => !s) }, showAdd ? "Cancel" : "+ Add")),
    showAdd && e("div", { className: "card", style: { marginBottom: 14 } },
      e("div", { className: "field" }, e("label", null, "Title"), e("input", { className: "input", value: newTitle, onChange: ev => setNewTitle(ev.target.value) })),
      e("div", { className: "field" }, e("label", null, "Video link (YouTube, Hudl, Vimeo…)"), e("input", { className: "input", value: newUrl, onChange: ev => setNewUrl(ev.target.value) })),
      e("button", { className: "btn btn-primary btn-block", onClick: addFilm }, "Post film")),
    films.length === 0 && e("p", { className: "card-meta" }, "No film posted yet."),
    films.map(f => e("div", {
      key: f.id, className: "card", style: { marginBottom: 10, cursor: "pointer" }, onClick: () => setOpenId(f.id),
    }, e("div", { className: "card-title" }, f.title), e("div", { className: "card-meta" }, nameOf(f.profile_id) + " · " + new Date(f.created_at).toLocaleDateString()))));
}

// ---------------------------------------------------------------------------
// Team tab
// ---------------------------------------------------------------------------
function TeamTab({ profile, roster, reloadRoster, onToast }) {
  const [prsByAthlete, setPrsByAthlete] = useState({});
  const isCoach = profile.role === "coach";

  const load = useCallback(async () => {
    const { data } = await sb.from("prs").select("*");
    const grouped = {};
    (data || []).forEach(p => { (grouped[p.profile_id] = grouped[p.profile_id] || []).push(p); });
    setPrsByAthlete(grouped);
  }, []);
  useEffect(() => { load(); }, [load]);

  async function addPR(athleteId) {
    await sb.from("prs").insert({ profile_id: athleteId, event: "New event", mark: "—" });
    load();
  }
  async function updatePR(id, field, value) {
    await sb.from("prs").update({ [field]: value }).eq("id", id);
  }
  async function promoteToCoach(id) {
    await sb.from("profiles").update({ role: "coach" }).eq("id", id);
    reloadRoster();
    onToast("Updated.");
  }

  const groups = {};
  roster.filter(r => r.role === "athlete").forEach(a => { (groups[a.group_name || "Team"] = groups[a.group_name || "Team"] || []).push(a); });
  const coaches = roster.filter(r => r.role === "coach");

  return e("div", { className: "screen" },
    e("h2", null, "Team"),
    isCoach && e(React.Fragment, null,
      e("div", { className: "section-label" }, "Coaches"),
      coaches.map(c => e("div", { key: c.id, className: "card", style: { flexDirection: "row", justifyContent: "space-between", marginBottom: 8 } },
        e("div", null, c.name, c.head_coach && e("span", { className: "tag tag-accent", style: { marginLeft: 6 } }, "Head")))),
      e("p", { className: "card-meta", style: { marginBottom: 20 } }, "New coaches: have them sign up with the \"Coach\" role from the login screen — they'll appear here.")),
    Object.keys(groups).map(g => e(React.Fragment, { key: g },
      e("div", { className: "section-label" }, g),
      groups[g].map(a => e("div", { key: a.id, className: "card", style: { marginBottom: 10 } },
        e("div", { style: { display: "flex", justifyContent: "space-between", alignItems: "center" } },
          e("div", { className: "card-title" }, a.name),
          isCoach && !a.head_coach && e("button", { className: "btn btn-ghost", style: { fontSize: 11 }, onClick: () => promoteToCoach(a.id) }, "Make coach")),
        (prsByAthlete[a.id] || []).map(pr => e("div", { key: pr.id, className: "card-meta", style: { display: "flex", gap: 8, marginTop: 4 } },
          isCoach || a.id === profile.id ?
            e(React.Fragment, null,
              e("input", { className: "input", style: { minHeight: 30, padding: "4px 8px", fontSize: 12, flex: 1 }, defaultValue: pr.event, onBlur: ev => updatePR(pr.id, "event", ev.target.value) }),
              e("input", { className: "input", style: { minHeight: 30, padding: "4px 8px", fontSize: 12, width: 90 }, defaultValue: pr.mark, onBlur: ev => updatePR(pr.id, "mark", ev.target.value) }))
            : e("span", null, pr.event + ": " + pr.mark))),
        (isCoach || a.id === profile.id) && e("button", { className: "btn btn-ghost", style: { fontSize: 11, marginTop: 6, alignSelf: "flex-start" }, onClick: () => addPR(a.id) }, "+ Add PR"))))));
}

// ---------------------------------------------------------------------------
// Main app (post-login)
// ---------------------------------------------------------------------------
function MainApp({ profile, onLogout }) {
  const [tab, setTab] = useState("today");
  const [roster, setRoster] = useState([]);
  const [toast, showToast] = useToast();

  const loadRoster = useCallback(async () => {
    const { data } = await sb.from("profiles").select("*").order("name");
    setRoster(data || []);
  }, []);
  useEffect(() => { loadRoster(); }, [loadRoster]);

  const birthdayToday = useMemo(() => {
    const d = new Date();
    return roster.find(r => r.birth_month === d.getMonth() + 1 && r.birth_day === d.getDate());
  }, [roster]);

  return e("div", { className: "app-shell" },
    e(TopBar, { profile, onLogout }),
    birthdayToday && e("div", { className: "card", style: { margin: "0 18px 12px", flexDirection: "row", alignItems: "center", gap: 10, background: "var(--color-accent-900)" } },
      e("div", null, "🎂"), e("div", null, "Happy Birthday, " + birthdayToday.name + "!")),
    tab === "today" && e(TodayTab, { profile, roster, onToast: showToast }),
    tab === "calendar" && e(CalendarTab, { profile, onToast: showToast }),
    tab === "journal" && e(JournalTab, { profile, roster }),
    tab === "film" && e(FilmTab, { profile, roster }),
    tab === "team" && e(TeamTab, { profile, roster, reloadRoster: loadRoster, onToast: showToast }),
    e(TabBar, { active: tab, onChange: setTab }),
    e(Toast, { message: toast }));
}

// ---------------------------------------------------------------------------
// Root
// ---------------------------------------------------------------------------
function Root() {
  const [session, setSession] = useState(undefined); // undefined = checking, null = signed out
  const [profile, setProfile] = useState(null);
  const [toast, showToast] = useToast();

  useEffect(() => {
    if (!CONFIGURED) return;
    sb.auth.getSession().then(({ data }) => setSession(data.session));
    const { data: sub } = sb.auth.onAuthStateChange((_event, sess) => setSession(sess));
    return () => sub.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (!session) { setProfile(null); return; }
    sb.from("profiles").select("*").eq("id", session.user.id).maybeSingle().then(({ data }) => setProfile(data));
  }, [session]);

  if (!CONFIGURED) return e(NotConfigured);
  if (session === undefined) return e("div", { className: "app-shell", style: { justifyContent: "center", alignItems: "center" } }, e("div", { className: "spinner" }));
  if (!session) return e(AuthScreen, { onToast: showToast });
  if (!profile) return e("div", { className: "app-shell", style: { justifyContent: "center", alignItems: "center" } }, e("div", { className: "spinner" }));

  return e(MainApp, { profile, onLogout: () => sb.auth.signOut() });
}

ReactDOM.createRoot(document.getElementById("root")).render(e(Root));
