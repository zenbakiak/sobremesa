"use client";

import { GlobalError } from "@/features/errores/components/GlobalError";
import "./globals.css";

// Replaces the root layout when it fails, so it brings its own <html>, <body> and styles (Next's error.md).
export default function GlobalErrorPage({
  error,
  retry,
}: {
  error: Error & { digest?: string };
  retry: () => void;
}) {
  return (
    <html lang="es">
      <body>
        <GlobalError error={error} retry={retry} />
      </body>
    </html>
  );
}
