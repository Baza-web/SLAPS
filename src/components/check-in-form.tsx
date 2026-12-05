"use client";

import { useRef, useState } from "react";
import { Button, Field, inputClass } from "@/components/ui";

export function CheckInForm({
  action,
  members,
}: {
  action: (formData: FormData) => void;
  members: { id: string; name: string }[];
}) {
  const formRef = useRef<HTMLFormElement>(null);
  const latRef = useRef<HTMLInputElement>(null);
  const lngRef = useRef<HTMLInputElement>(null);
  const [locating, setLocating] = useState(false);
  const [locateError, setLocateError] = useState<string | null>(null);

  function handleCheckIn() {
    if (!navigator.geolocation) {
      setLocateError("This browser doesn't support location — check-in needs it.");
      return;
    }
    setLocating(true);
    setLocateError(null);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        if (latRef.current) latRef.current.value = String(pos.coords.latitude);
        if (lngRef.current) lngRef.current.value = String(pos.coords.longitude);
        setLocating(false);
        formRef.current?.requestSubmit();
      },
      () => {
        setLocating(false);
        setLocateError("Couldn't get your location — allow location access in your browser and try again.");
      },
      { enableHighAccuracy: true, timeout: 10000 },
    );
  }

  return (
    <form ref={formRef} action={action} className="flex flex-wrap items-end gap-3">
      <input ref={latRef} type="hidden" name="latitude" />
      <input ref={lngRef} type="hidden" name="longitude" />
      <Field label="Your name">
        <select name="memberId" required className={inputClass}>
          <option value="">Select your name…</option>
          {members.map((m) => (
            <option key={m.id} value={m.id}>
              {m.name}
            </option>
          ))}
        </select>
      </Field>
      <Button type="button" onClick={handleCheckIn} disabled={locating}>
        {locating ? "Getting your location…" : "Check in"}
      </Button>
      {locateError && <p className="text-sm text-red-600">{locateError}</p>}
    </form>
  );
}
