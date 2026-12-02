/**
 * Why an action got no response to apply (`@fractalio/spec` README, "HTTP binding": a transport
 * failure). Nothing of it was applied and the screen stays as it was.
 *
 * - `no_response`: no answer arrived; `cause` is what the sender (or the application's headers)
 *   threw: no connection, a timeout.
 * - `unexpected_status`: the backend answered with a `status` other than `200`, a redirect included.
 * - `invalid_response`: a `200` whose body is not a valid response document, or one of a major
 *   version this renderer does not support; `reason` says what was wrong, for diagnostics.
 */
export type ActionFailure =
  | { readonly kind: "no_response"; readonly cause: unknown }
  | { readonly kind: "unexpected_status"; readonly status: number }
  | { readonly kind: "invalid_response"; readonly reason: string };
