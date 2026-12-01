import { useCallback, useRef, useEffect, useState } from "react";

export type SaveStatus = "idle" | "pending" | "saving" | "saved" | "error";

// Saves the property 1.5s after the last change.
// - A change made while a save is running is saved right after it, never dropped.
// - A failed save shows "Not saved" and retries every 5 seconds.
// - Leaving the page sends any unsaved change first, and warns if it can't.
export function useWizardAutoSave(
  propertyId: string | null,
  getPayload: () => Record<string, unknown>,
  onSaved?: (data: Record<string, unknown>) => void
) {
  const [status, setStatus] = useState<SaveStatus>("idle");
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const retryRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const inFlight = useRef<Promise<boolean> | null>(null);
  const dirty = useRef(false);
  const failed = useRef(false);
  const latest = useRef({ propertyId, getPayload, onSaved });
  useEffect(() => { latest.current = { propertyId, getPayload, onSaved }; });
  const retrySave = useRef<() => void>(() => {});

  // What the database already has, per field, as far as this window knows.
  // Only fields that differ are sent, so an older copy of the editor open in
  // another tab or on a phone can't write its stale values over newer ones.
  const baseline = useRef<Record<string, string> | null>(null);
  useEffect(() => {
    if (!propertyId) { baseline.current = null; return; }
    if (!baseline.current) baseline.current = snapshot(getPayload());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [propertyId]);
  const changedFields = (payload: Record<string, unknown>) => {
    const base = baseline.current ?? {};
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(payload)) if (v !== undefined && base[k] !== JSON.stringify(v)) out[k] = v;
    return out;
  };

  const changedFieldsRef = useRef(changedFields);
  useEffect(() => { changedFieldsRef.current = changedFields; });

  const runOnce = useCallback(async (): Promise<boolean> => {
    const { propertyId: id, getPayload: get, onSaved: done } = latest.current;
    if (!id) return true;
    dirty.current = false;
    const payload = get();
    const body = changedFields(payload);
    if (!Object.keys(body).length) return true;
    setStatus("saving");
    try {
      const res = await fetch(`/api/admin/properties/${id}`, {
        method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      baseline.current = { ...(baseline.current ?? {}), ...snapshot(body) };
      done?.(await res.json());
      return true;
    } catch (err) {
      console.error("[auto-save] failed:", err);
      dirty.current = true;
      return false;
    }
  }, []);

  // Saves until nothing is left unsaved. Waits for a running save instead of skipping.
  const save = useCallback(async (): Promise<boolean> => {
    if (retryRef.current) { clearTimeout(retryRef.current); retryRef.current = null; }
    while (inFlight.current) await inFlight.current;
    let ok = true;
    do {
      inFlight.current = runOnce();
      ok = await inFlight.current;
      inFlight.current = null;
    } while (ok && dirty.current);
    failed.current = !ok;
    if (ok) setStatus("saved");
    else {
      setStatus("error");
      retryRef.current = setTimeout(() => retrySave.current(), 5000);
    }
    return ok;
  }, [runOnce]);

  useEffect(() => { retrySave.current = () => { save(); }; }, [save]);

  const scheduleSave = useCallback(() => {
    dirty.current = true;
    setStatus("pending");
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => { timerRef.current = null; save(); }, 1500);
  }, [save]);

  /** Save immediately (Continue, screen jumps, Save & exit). Resolves true once everything is saved. */
  const saveNow = useCallback(async () => {
    if (timerRef.current) { clearTimeout(timerRef.current); timerRef.current = null; }
    if (!dirty.current && !inFlight.current) return true;
    if (!dirty.current) { while (inFlight.current) await inFlight.current; return !dirty.current; }
    return save();
  }, [save]);

  // Closing the tab or going back: send what's unsaved, and ask the browser to warn.
  useEffect(() => {
    const flush = () => {
      const { propertyId: id, getPayload: get } = latest.current;
      if (!id || !dirty.current) return;
      fetch(`/api/admin/properties/${id}`, {
        method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(changedFieldsRef.current(get())), keepalive: true,
      }).catch(() => {});
      dirty.current = false;
    };
    // Only warn when saving has been failing; otherwise the keepalive save above goes through.
    const beforeUnload = (e: BeforeUnloadEvent) => { const warn = failed.current; flush(); if (warn) { e.preventDefault(); e.returnValue = ""; } };
    window.addEventListener("beforeunload", beforeUnload);
    window.addEventListener("pagehide", flush);
    return () => {
      window.removeEventListener("beforeunload", beforeUnload);
      window.removeEventListener("pagehide", flush);
    };
  }, []);

  // Leaving the editor inside the app (a link, Back): send anything still unsaved.
  useEffect(() => () => {
    if (timerRef.current) clearTimeout(timerRef.current);
    if (retryRef.current) clearTimeout(retryRef.current);
    const { propertyId: id, getPayload: get } = latest.current;
    if (id && dirty.current) {
      fetch(`/api/admin/properties/${id}`, {
        method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(changedFieldsRef.current(get())), keepalive: true,
      }).catch(() => {});
    }
  }, []);

  return { scheduleSave, saveNow, status };
}

function snapshot(payload: Record<string, unknown>): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(payload)) if (v !== undefined) out[k] = JSON.stringify(v);
  return out;
}
