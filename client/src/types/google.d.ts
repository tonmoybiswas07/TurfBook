/**
 * Minimal typings for Google Identity Services (GIS), loaded from
 * https://accounts.google.com/gsi/client. Only the pieces TurfBook uses are
 * described here.
 */
export {};

declare global {
  interface GoogleCredentialResponse {
    /** A signed JWT ("ID token") that the server verifies before trusting it. */
    credential?: string;
    select_by?: string;
    clientId?: string;
  }

  interface GoogleIdConfiguration {
    client_id: string;
    callback: (response: GoogleCredentialResponse) => void;
    auto_select?: boolean;
    cancel_on_tap_outside?: boolean;
    context?: "signin" | "signup" | "use";
    ux_mode?: "popup" | "redirect";
  }

  interface GoogleButtonConfiguration {
    type?: "standard" | "icon";
    theme?: "outline" | "filled_blue" | "filled_black";
    size?: "large" | "medium" | "small";
    text?: "signin_with" | "signup_with" | "continue_with" | "signin";
    shape?: "rectangular" | "pill" | "circle" | "square";
    logo_alignment?: "left" | "center";
    width?: number;
  }

  interface GoogleAccountsId {
    initialize(config: GoogleIdConfiguration): void;
    renderButton(parent: HTMLElement, options: GoogleButtonConfiguration): void;
    disableAutoSelect?(): void;
  }

  interface Window {
    google?: {
      accounts?: {
        id?: GoogleAccountsId;
      };
    };
  }
}
