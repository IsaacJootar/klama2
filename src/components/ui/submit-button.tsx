"use client";

import { useFormStatus } from "react-dom";
import { Button, type ButtonProps } from "./button";

/**
 * The convention: every form uses <SubmitButton> instead of a plain submit.
 * React 19's useFormStatus reports when the form's action is running, so the
 * button automatically shows a spinner and disables itself — no per-form wiring,
 * and double-submits are impossible.
 */
export function SubmitButton(props: ButtonProps) {
  const { pending } = useFormStatus();
  return <Button type="submit" loading={pending} {...props} />;
}
