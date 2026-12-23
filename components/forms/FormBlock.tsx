"use client";

import React, { useState } from "react";
import Link from "next/link";
import { Icon } from "@/components/icons";
import { Button } from "@/components/ui/Button";

export interface FormFieldDef {
  label: string;
  name: string;
  type?:
  | "text"
  | "email"
  | "tel"
  | "textarea"
  | "select"
  | "file"
  | "checkbox"
  | "checkbox-group"
  | "radio-group";
  required?: boolean;
  placeholder?: string;
  options?: string[];
  hint?: string;
  fullWidth?: boolean;
  accept?: string;
  maxSizeBytes?: number;
  minLength?: number;
  min?: number;
  max?: number;
  integer?: boolean;
  autocomplete?: string;
}

interface FormBlockProps {
  formName: string;
  fields: FormFieldDef[];
  submitLabel: string;
  successTitle: string;
  successText: string;
  successExtra?: React.ReactNode;
  endpoint?: string;
  className?: string;
}

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const PHONE_CHARS_REGEX = /^[+\d][\d\s\-()]*$/;

function validateTextValue(field: FormFieldDef, rawValue: string): string | null {
  const value = rawValue.trim();
  if (!value) {
    if (!field.required) return null;
    if (field.type === "select") {
      return `Please select an option for “${field.label}”.`;
    }
    return `Please enter ${field.label.toLowerCase()}.`;
  }

  if (field.type === "email") {
    if (!EMAIL_REGEX.test(value)) {
      return "Please enter a valid email address (e.g. name@example.com).";
    }
  }

  if (field.type === "tel") {
    const digits = value.replace(/\D/g, "");
    if (!PHONE_CHARS_REGEX.test(value) || digits.length < 7 || digits.length > 15) {
      return "Please enter a valid mobile number";
    }
  }

  if (field.minLength && value.length < field.minLength) {
    return `“${field.label}” must be at least ${field.minLength} characters.`;
  }

  if (field.integer || field.min !== undefined || field.max !== undefined) {
    const num = Number(value);
    if (!Number.isFinite(num) || (field.integer && !Number.isInteger(num))) {
      return `Please enter a valid whole number for “${field.label}”.`;
    }
    if (field.min !== undefined && num < field.min) {
      return `“${field.label}” must be at least ${field.min}.`;
    }
    if (field.max !== undefined && num > field.max) {
      return `“${field.label}” must be ${field.max} or less.`;
    }
  }

  return null;
}

export function FormBlock({
  formName,
  fields,
  submitLabel,
  successTitle,
  successText,
  successExtra,
  endpoint,
  className = "",
}: FormBlockProps) {
  const [isSent, setIsSent] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [referenceId, setReferenceId] = useState<string | null>(null);

  const setFieldError = (name: string, message: string | null) => {
    setFieldErrors((prev) => {
      if (!message) {
        if (!(name in prev)) return prev;
        const next = { ...prev };
        delete next[name];
        return next;
      }
      if (prev[name] === message) return prev;
      return { ...prev, [name]: message };
    });
  };

  const validateFileField = (field: FormFieldDef, file: File): string | null => {
    const acceptsPdfOnly =
      field.accept !== undefined &&
      field.accept
        .split(",")
        .map((s) => s.trim().toLowerCase())
        .every((s) => s === ".pdf" || s === "application/pdf");

    if (acceptsPdfOnly) {
      const hasPdfExt = file.name.toLowerCase().endsWith(".pdf");
      const hasValidMime = file.type === "" || file.type === "application/pdf";
      if (!hasPdfExt || !hasValidMime) {
        return `Only PDF (.pdf) files are allowed for “${field.label}”.`;
      }
    }

    if (field.maxSizeBytes && file.size > field.maxSizeBytes) {
      const mb = field.maxSizeBytes / (1024 * 1024);
      const maxMb = Number.isInteger(mb) ? String(mb) : mb.toFixed(1);
      return `“${field.label}” must be ${maxMb} MB or smaller.`;
    }

    return null;
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError(null);

    const form = e.currentTarget;
    const formData = new FormData(form);

    // 1. Honeypot check
    const honeypot = formData.get("company_website");
    if (honeypot) {
      setIsSent(true);
      return;
    }

    // 2. Full client-side validation across all fields
    const nextFieldErrors: Record<string, string> = {};
    let firstInvalidId: string | null = null;
    const recordError = (key: string, elementId: string, msg: string) => {
      nextFieldErrors[key] = msg;
      if (!firstInvalidId) firstInvalidId = elementId;
    };

    for (const field of fields) {
      const elementId = `field-${formName}-${field.name}`;

      if (field.type === "checkbox-group") {
        if (field.required && formData.getAll(`${field.name}[]`).length === 0) {
          recordError(
            field.name,
            elementId,
            `Please select at least one option under “${field.label}”.`
          );
        }
        continue;
      }

      if (field.type === "radio-group") {
        const val = String(formData.get(field.name) ?? "").trim();
        if (field.required && !val) {
          recordError(
            field.name,
            elementId,
            `Please select an option for “${field.label}”.`
          );
        }
        continue;
      }

      if (field.type === "checkbox") {
        if (field.required && formData.get(field.name) !== "yes") {
          recordError(
            field.name,
            elementId,
            `Please confirm “${field.label}”.`
          );
        }
        continue;
      }

      if (field.type === "file") {
        const entry = formData.get(field.name);
        if (entry instanceof File && entry.size > 0) {
          const fileError = validateFileField(field, entry);
          if (fileError) {
            recordError(field.name, elementId, fileError);
          }
        } else if (field.required) {
          recordError(
            field.name,
            elementId,
            `Please upload a file for “${field.label}”.`
          );
        }
        continue;
      }

      const rawVal = String(formData.get(field.name) ?? "");
      const msg = validateTextValue(field, rawVal);
      if (msg) {
        recordError(field.name, elementId, msg);
      }
    }

    // 3. Privacy consent checkbox validation
    if (formData.get("consent") !== "yes") {
      recordError(
        "consent",
        `consent-${formName}`,
        "Please accept the privacy policy consent checkbox before submitting."
      );
    }

    if (firstInvalidId) {
      setFieldErrors(nextFieldErrors);
      setError("Please check the highlighted fields and try again.");
      const el = document.getElementById(firstInvalidId);
      el?.focus();
      el?.scrollIntoView({ behavior: "smooth", block: "center" });
      return;
    }

    setFieldErrors({});

    setIsSubmitting(true);

    const targetEndpoint = endpoint || process.env.NEXT_PUBLIC_FORM_ENDPOINT;

    if (!targetEndpoint) {
      console.info(
        `[Servicechai] Demo mode: Form "${formName}" submitted successfully.`
      );
      setTimeout(() => {
        setIsSubmitting(false);
        setIsSent(true);
      }, 500);
      return;
    }

    try {
      const res = await fetch(targetEndpoint, {
        method: "POST",
        body: formData,
      });

      const payload = (await res.json().catch(() => null)) as {
        error?: string;
        applicationId?: string;
        referenceId?: string;
      } | null;

      if (!res.ok) {
        setError(
          payload?.error ||
          "Form submission failed. Please try again later or email us at connect@servicechai.com."
        );
        return;
      }

      const refId = payload?.referenceId || payload?.applicationId;
      if (refId) {
        setReferenceId(refId);
      }
      setIsSent(true);
    } catch (err: unknown) {
      console.error(err);
      setError("There was a problem sending your enquiry. Please try again or email us directly at connect@servicechai.com.");
    } finally {
      setIsSubmitting(false);
    }
  };

  if (isSent) {
    return (
      <div
        className={`form-card ${className}`.trim()}
        role="status"
        aria-live="polite"
        tabIndex={-1}
      >
        <div className="form-success" style={{ display: "flex" }}>
          <div className="tick">
            <Icon name="check" size={28} strokeWidth={2.4} />
          </div>
          <h2>{successTitle}</h2>
          <p>{successText}</p>
          {referenceId && (
            <p style={{ fontSize: "14px", color: "var(--mint)" }}>
              Reference ID: <strong>{referenceId}</strong>
            </p>
          )}
          {successExtra && <div className="pt-2">{successExtra}</div>}
          <div className="pt-4 border-t border-line w-full flex items-center justify-between mt-4">
            <Link
              href="/"
              className="link-arrow"
            >
              ← Return to homepage
            </Link>
            <button
              type="button"
              onClick={() => {
                setIsSent(false);
                setReferenceId(null);
                setFieldErrors({});
                setError(null);
              }}
              className="text-[14px] text-muted hover:text-white transition-colors cursor-pointer"
            >
              Send another response
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className={`form-card ${className}`.trim()}>
      <form onSubmit={handleSubmit} noValidate>
        <input type="hidden" name="form_name" value={formName} />

        {/* Spam Honeypot */}
        <p className="hp" aria-hidden="true">
          <label>
            Leave this empty
            <input
              type="text"
              name="company_website"
              tabIndex={-1}
              autoComplete="off"
            />
          </label>
        </p>

        <p className="hint mb-4" style={{ fontSize: "14px", color: "var(--faint)" }}>
          Fields marked <span className="req">*</span> are required.
        </p>

        <div className="form-grid">
          {fields.map((field) => {
            const fieldId = `field-${formName}-${field.name}`;
            const isFull =
              field.fullWidth ||
              field.type === "textarea" ||
              field.type === "checkbox" ||
              field.type === "checkbox-group" ||
              field.type === "radio-group";

            if (field.type === "checkbox") {
              return (
                <div key={field.name} className={`field ${isFull ? "full" : ""}`}>
                  <label className="option" style={{ alignSelf: "flex-start" }}>
                    <input
                      type="checkbox"
                      id={fieldId}
                      name={field.name}
                      value="yes"
                      required={field.required}
                    />
                    <span>{field.label}</span>
                  </label>
                  {field.hint && <span className="hint">{field.hint}</span>}
                </div>
              );
            }

            return (
              <div
                key={field.name}
                className={`field ${isFull ? "full" : ""}`}
              >
                <label htmlFor={fieldId}>
                  {field.label}
                  {field.required && <span className="req">*</span>}
                </label>

                {field.type === "textarea" ? (
                  <textarea
                    id={fieldId}
                    name={field.name}
                    rows={4}
                    required={field.required}
                    placeholder={field.placeholder}
                    autoComplete={field.autocomplete}
                    aria-invalid={fieldErrors[field.name] ? true : undefined}
                    aria-describedby={
                      fieldErrors[field.name] ? `${fieldId}-error` : undefined
                    }
                    onBlur={(e) => {
                      if (field.required || field.minLength) {
                        setFieldError(
                          field.name,
                          validateTextValue(field, e.currentTarget.value)
                        );
                      }
                    }}
                    onChange={(e) => {
                      if (fieldErrors[field.name]) {
                        setFieldError(
                          field.name,
                          validateTextValue(field, e.currentTarget.value)
                        );
                      }
                    }}
                  />
                ) : field.type === "select" ? (
                  <select
                    id={fieldId}
                    name={field.name}
                    required={field.required}
                    aria-invalid={fieldErrors[field.name] ? true : undefined}
                    aria-describedby={
                      fieldErrors[field.name] ? `${fieldId}-error` : undefined
                    }
                    onChange={(e) => {
                      if (fieldErrors[field.name]) {
                        setFieldError(
                          field.name,
                          validateTextValue(field, e.currentTarget.value)
                        );
                      }
                    }}
                  >
                    <option value="">Please choose</option>
                    {field.options?.map((opt) => (
                      <option key={opt} value={opt}>
                        {opt}
                      </option>
                    ))}
                  </select>
                ) : field.type === "file" ? (
                  <input
                    id={fieldId}
                    name={field.name}
                    type="file"
                    accept={field.accept}
                    required={field.required}
                    aria-invalid={fieldErrors[field.name] ? true : undefined}
                    aria-describedby={
                      fieldErrors[field.name] ? `${fieldId}-error` : undefined
                    }
                    onChange={(e) => {
                      const file = e.currentTarget.files?.[0];
                      if (!file) {
                        setFieldError(field.name, null);
                        setError(null);
                        return;
                      }
                      const fileError = validateFileField(field, file);
                      if (fileError) {
                        e.currentTarget.value = "";
                        setFieldError(field.name, fileError);
                      } else {
                        setFieldError(field.name, null);
                        setError(null);
                      }
                    }}
                  />
                ) : field.type === "checkbox-group" ? (
                  <div className="options" id={fieldId} tabIndex={-1}>
                    {field.options?.map((opt) => (
                      <label key={opt} className="option">
                        <input
                          type="checkbox"
                          name={`${field.name}[]`}
                          value={opt}
                          onChange={() => {
                            if (fieldErrors[field.name]) {
                              setFieldError(field.name, null);
                            }
                          }}
                        />
                        <span>{opt}</span>
                      </label>
                    ))}
                  </div>
                ) : field.type === "radio-group" ? (
                  <div className="options" id={fieldId} tabIndex={-1}>
                    {field.options?.map((opt) => (
                      <label key={opt} className="option">
                        <input
                          type="radio"
                          name={field.name}
                          value={opt}
                          required={field.required}
                          onChange={() => {
                            if (fieldErrors[field.name]) {
                              setFieldError(field.name, null);
                            }
                          }}
                        />
                        <span>{opt}</span>
                      </label>
                    ))}
                  </div>
                ) : (
                  <input
                    id={fieldId}
                    name={field.name}
                    type={field.type || "text"}
                    inputMode={
                      field.type === "tel"
                        ? "tel"
                        : field.type === "email"
                          ? "email"
                          : field.integer
                            ? "numeric"
                            : undefined
                    }
                    required={field.required}
                    placeholder={field.placeholder}
                    autoComplete={field.autocomplete}
                    aria-invalid={fieldErrors[field.name] ? true : undefined}
                    aria-describedby={
                      fieldErrors[field.name] ? `${fieldId}-error` : undefined
                    }
                    onBlur={(e) => {
                      if (
                        field.type === "email" ||
                        field.type === "tel" ||
                        field.required ||
                        field.minLength ||
                        field.integer ||
                        field.min !== undefined ||
                        field.max !== undefined
                      ) {
                        setFieldError(
                          field.name,
                          validateTextValue(field, e.currentTarget.value)
                        );
                      }
                    }}
                    onChange={(e) => {
                      if (fieldErrors[field.name]) {
                        setFieldError(
                          field.name,
                          validateTextValue(field, e.currentTarget.value)
                        );
                      }
                    }}
                  />
                )}

                {fieldErrors[field.name] && (
                  <span
                    id={`${fieldId}-error`}
                    className="field-error"
                    role="alert"
                  >
                    {fieldErrors[field.name]}
                  </span>
                )}

                {field.hint && (
                  <span className="hint">{field.hint}</span>
                )}
              </div>
            );
          })}

          {/* Privacy Consent Checkbox */}
          <div className="field full consent">
            <input
              type="checkbox"
              id={`consent-${formName}`}
              name="consent"
              value="yes"
              required
              aria-invalid={fieldErrors.consent ? true : undefined}
              onChange={(e) => {
                if (e.currentTarget.checked && fieldErrors.consent) {
                  setFieldError("consent", null);
                }
              }}
            />
            <label htmlFor={`consent-${formName}`} style={{ fontWeight: 400, color: "var(--muted)", cursor: "pointer" }}>
              I agree to Servicechai contacting me about this request, as described in the{" "}
              <Link href="/privacy-policy" style={{ color: "var(--mint)", textDecoration: "underline" }} target="_blank">
                privacy policy
              </Link>
              . <span className="req">*</span>
            </label>
          </div>
          {fieldErrors.consent && (
            <div className="field full" style={{ marginTop: "-10px" }}>
              <span className="field-error" role="alert">
                {fieldErrors.consent}
              </span>
            </div>
          )}
        </div>

        {error && (
          <div className="form-error mt-4" role="alert">
            {error}
          </div>
        )}

        <div className="form-actions">
          <Button
            type="submit"
            variant="mint"
            arrow
            disabled={isSubmitting}
          >
            {isSubmitting ? "Submitting..." : submitLabel}
          </Button>
        </div>
      </form>
    </div>
  );
}
