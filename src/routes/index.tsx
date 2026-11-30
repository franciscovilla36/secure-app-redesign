import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState, type ReactNode } from "react";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Time Freeze — Panel" },
      { name: "description", content: "Congela tu sistema, ajusta las opciones y protégelo con contraseña." },
      { property: "og:title", content: "Time Freeze" },
      { property: "og:description", content: "Congela tu sistema y protégelo con contraseña." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: App,
});

type Settings = {
  cacheMb: number;
  freezeOnBoot: boolean;
  disableSafeMode: boolean;
  passwordProtection: boolean;
  passwordHash: string;
  frozen: boolean;
  setupDone: boolean;
};
const DEFAULTS: Settings = {
  cacheMb: 5120, freezeOnBoot: true, disableSafeMode: true,
  passwordProtection: false, passwordHash: "", frozen: false, setupDone: false,
};
const KEY = "timefreeze-settings";

async function hash(text: string) {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, "0")).join("");
}

function App() {
  const [s, setS] = useState<Settings | null>(null);
  const [unlocked, setUnlocked] = useState(false);
  const [view, setView] = useState<"home" | "settings">("home");
  const [pwOpen, setPwOpen] = useState(false);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(KEY);
      setS(raw ? { ...DEFAULTS, ...(JSON.parse(raw) as Partial<Settings>) } : DEFAULTS);
    } catch { setS(DEFAULTS); }
  }, []);
  const update = (p: Partial<Settings>) =>
    setS((prev) => { const n = { ...(prev ?? DEFAULTS), ...p }; localStorage.setItem(KEY, JSON.stringify(n)); return n; });

  if (!s) return <Shell><div className="h-40" /></Shell>;
  const locked = s.setupDone && s.passwordProtection && s.passwordHash && !unlocked;

  return (
    <Shell>
      {locked ? (
        <LockScreen hashValue={s.passwordHash} onUnlock={() => setUnlocked(true)} />
      ) : !s.setupDone ? (
        <Card title="Ajustes opcionales" subtitle="Configura tus preferencias predeterminadas">
          <Options s={s} update={update} onPassword={() => setPwOpen(true)} />
          <div className="mt-8 flex justify-end">
            <Btn primary onClick={() => {
              if (s.passwordProtection && !s.passwordHash) { setPwOpen(true); return; }
              update({ setupDone: true }); setUnlocked(true);
            }}>Finalizar configuración</Btn>
          </div>
        </Card>
      ) : view === "home" ? (
        <Home s={s} update={update} onSettings={() => setView("settings")} onLock={() => setUnlocked(false)} />
      ) : (
        <Card title="Opciones" subtitle="Preferencias del motor Time Freeze">
          <Options s={s} update={update} onPassword={() => setPwOpen(true)} />
          <div className="mt-8 flex justify-end"><Btn primary onClick={() => setView("home")}>Guardar y volver</Btn></div>
        </Card>
      )}
      {pwOpen && (
        <PasswordDialog
          onClose={() => setPwOpen(false)}
          onSave={async (pw) => { update({ passwordHash: await hash(pw), passwordProtection: true }); setPwOpen(false); }}
        />
      )}
    </Shell>
  );
}

function Shell({ children }: { children: ReactNode }) {
  return (
    <main className="mx-auto flex min-h-screen max-w-xl flex-col px-5 py-10">
      <header className="mb-8 flex items-center gap-3">
        <img src="/icon-192.png" alt="Time Freeze" width={44} height={44} className="h-11 w-11 rounded-full shadow-[0_0_30px_var(--frost)]" />
        <div className="min-w-0">
          <h1 className="truncate text-xl font-semibold tracking-tight">Time Freeze</h1>
          <p className="text-xs text-muted-foreground">Protección instantánea del sistema</p>
        </div>
      </header>
      {children}
    </main>
  );
}

function Card({ title, subtitle, children }: { title: string; subtitle?: string; children: ReactNode }) {
  return (
    <section className="rounded-3xl border border-border bg-card p-6 backdrop-blur-xl">
      <h2 className="text-lg font-semibold">{title}</h2>
      {subtitle && <p className="mt-1 text-sm text-muted-foreground">{subtitle}</p>}
      <div className="mt-6">{children}</div>
    </section>
  );
}

function Btn({ primary, children, ...p }: { primary?: boolean; children: ReactNode } & React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button {...p} className={`rounded-full px-5 py-2.5 text-sm font-semibold transition disabled:opacity-40 ${primary ? "bg-primary text-primary-foreground hover:brightness-110" : "border border-border bg-secondary/40 text-foreground hover:bg-secondary"}`}>
      {children}
    </button>
  );
}

function Toggle({ label, checked, onChange }: { label: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="flex cursor-pointer items-center justify-between gap-4 py-3">
      <span className="min-w-0 text-sm">{label}</span>
      <button type="button" role="switch" aria-checked={checked} aria-label={label} onClick={() => onChange(!checked)}
        className={`relative h-7 w-12 shrink-0 rounded-full transition ${checked ? "bg-primary" : "bg-muted"}`}>
        <span className={`absolute top-1 h-5 w-5 rounded-full bg-ice transition-all ${checked ? "left-6" : "left-1"}`} />
      </button>
    </label>
  );
}

function Options({ s, update, onPassword }: { s: Settings; update: (p: Partial<Settings>) => void; onPassword: () => void }) {
  return (
    <div className="divide-y divide-border">
      <div className="flex items-center justify-between gap-4 pb-4">
        <label htmlFor="cache" className="text-sm">Caché de disco para el motor Time Freeze (MB)</label>
        <input id="cache" type="number" min={256} step={256} value={s.cacheMb}
          onChange={(e) => update({ cacheMb: Number(e.target.value) || 0 })}
          className="w-28 shrink-0 rounded-xl border border-input bg-background/60 px-3 py-2 text-right text-sm outline-hidden focus:ring-2 focus:ring-primary" />
      </div>
      <Toggle label="Activar Time Freeze en la partición del sistema (C:) siempre" checked={s.freezeOnBoot} onChange={(v) => update({ freezeOnBoot: v })} />
      <Toggle label="Desactivar Time Freeze en modo seguro de Windows" checked={s.disableSafeMode} onChange={(v) => update({ disableSafeMode: v })} />
      <div>
        <Toggle label="Activar protección con contraseña" checked={s.passwordProtection} onChange={(v) => update({ passwordProtection: v })} />
        {s.passwordProtection && (
          <div className="flex items-center justify-between pb-3">
            <span className="text-xs text-muted-foreground">{s.passwordHash ? "Contraseña establecida" : "Sin contraseña todavía"}</span>
            <Btn onClick={onPassword}>Modificar contraseña</Btn>
          </div>
        )}
      </div>
    </div>
  );
}

function Home({ s, update, onSettings, onLock }: { s: Settings; update: (p: Partial<Settings>) => void; onSettings: () => void; onLock: () => void }) {
  return (
    <div className="space-y-5">
      <section className="flex flex-col items-center rounded-3xl border border-border bg-card p-8 text-center backdrop-blur-xl">
        <button onClick={() => update({ frozen: !s.frozen })} aria-label={s.frozen ? "Descongelar" : "Congelar"}
          className={`flex h-44 w-44 items-center justify-center rounded-full border-4 transition ${s.frozen ? "border-frost shadow-[0_0_80px_var(--frost)]" : "border-muted grayscale"}`}>
          <img src="/icon-512.png" alt="" width={150} height={150} className="h-36 w-36 rounded-full" />
        </button>
        <p className={`mt-6 text-2xl font-semibold ${s.frozen ? "text-frost" : ""}`}>{s.frozen ? "Sistema congelado" : "Sistema sin congelar"}</p>
        <p className="mt-2 text-sm text-muted-foreground">
          {s.frozen ? "Los cambios se descartarán al reiniciar." : "Pulsa el icono para congelar el sistema."}
        </p>
      </section>
      <div className="grid grid-cols-2 gap-3 text-sm">
        <Stat k="Caché" v={`${s.cacheMb} MB`} />
        <Stat k="Al iniciar" v={s.freezeOnBoot ? "Congelar C:" : "Manual"} />
        <Stat k="Modo seguro" v={s.disableSafeMode ? "Desactivado" : "Activo"} />
        <Stat k="Contraseña" v={s.passwordProtection && s.passwordHash ? "Protegido" : "Sin proteger"} />
      </div>
      <div className="flex gap-3">
        <Btn primary onClick={onSettings}>Opciones</Btn>
        {s.passwordProtection && s.passwordHash && <Btn onClick={onLock}>Bloquear</Btn>}
      </div>
    </div>
  );
}

function Stat({ k, v }: { k: string; v: string }) {
  return (
    <div className="rounded-2xl border border-border bg-card p-4">
      <p className="text-xs text-muted-foreground">{k}</p>
      <p className="mt-1 font-semibold">{v}</p>
    </div>
  );
}

function PasswordDialog({ onClose, onSave }: { onClose: () => void; onSave: (pw: string) => void }) {
  const [a, setA] = useState(""); const [b, setB] = useState(""); const [show, setShow] = useState(false);
  const err = b && a !== b ? "Las contraseñas no coinciden" : "";
  return (
    <div role="dialog" aria-label="Modificar contraseña" className="fixed inset-0 z-50 flex items-end justify-center bg-background/70 p-4 backdrop-blur-sm sm:items-center">
      <form className="w-full max-w-md rounded-3xl border border-border bg-popover p-6"
        onSubmit={(e) => { e.preventDefault(); if (a && a === b) onSave(a); }}>
        <h2 className="text-lg font-semibold">Modificar contraseña</h2>
        <div className="mt-5 space-y-4">
          <Field id="np" label="Nueva contraseña" value={a} onChange={setA} show={show} />
          <Field id="cp" label="Confirmar contraseña" value={b} onChange={setB} show={show} />
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={show} onChange={(e) => setShow(e.target.checked)} className="accent-[var(--frost)]" />
            Mostrar contraseña
          </label>
          {err && <p className="text-sm text-destructive">{err}</p>}
        </div>
        <div className="mt-6 flex justify-end gap-3">
          <Btn type="button" onClick={onClose}>Cancelar</Btn>
          <Btn primary type="submit" disabled={!a || a !== b}>Aceptar</Btn>
        </div>
      </form>
    </div>
  );
}

function Field({ id, label, value, onChange, show }: { id: string; label: string; value: string; onChange: (v: string) => void; show: boolean }) {
  return (
    <div>
      <label htmlFor={id} className="text-xs text-muted-foreground">{label}</label>
      <input id={id} type={show ? "text" : "password"} value={value} onChange={(e) => onChange(e.target.value)}
        className="mt-1 w-full rounded-xl border border-input bg-background/60 px-3 py-2.5 outline-hidden focus:ring-2 focus:ring-primary" />
    </div>
  );
}

function LockScreen({ hashValue, onUnlock }: { hashValue: string; onUnlock: () => void }) {
  const [pw, setPw] = useState(""); const [bad, setBad] = useState(false);
  return (
    <Card title="Introduce la contraseña" subtitle="Time Freeze está protegido">
      <form className="space-y-4" onSubmit={async (e) => {
        e.preventDefault();
        if ((await hash(pw)) === hashValue) onUnlock(); else { setBad(true); setPw(""); }
      }}>
        <Field id="unlock" label="Contraseña" value={pw} onChange={(v) => { setPw(v); setBad(false); }} show={false} />
        {bad && <p className="text-sm text-destructive">Contraseña incorrecta</p>}
        <Btn primary type="submit">Desbloquear</Btn>
      </form>
    </Card>
  );
}
