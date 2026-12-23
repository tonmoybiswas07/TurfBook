import { ApiError } from "@/lib/api";

export interface FormErrorState {
  /** Errors keyed by the field name the server reported (name, email, password, ...). */
  fieldErrors: Record<string, string>;
  /** A general error message to show above the form. */
  formError: string | null;
}

/** Turns any thrown value into messages the auth forms can display. */
export function describeAuthError(error: unknown): FormErrorState {
  if (error instanceof ApiError) {
    const fieldErrors: Record<string, string> = {};

    for (const item of error.errors) {
      if (item.field && !fieldErrors[item.field]) {
        fieldErrors[item.field] = item.message;
      }
    }

    const hasFieldErrors = Object.keys(fieldErrors).length > 0;

    return {
      fieldErrors,
      // "Validation failed" adds no value when the field errors are visible.
      formError: hasFieldErrors ? null : error.message,
    };
  }

  return {
    fieldErrors: {},
    formError: "Something went wrong. Please try again.",
  };
}
