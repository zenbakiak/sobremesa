import { describe, expect, it } from "vitest";
import { sourcemapCommands, sourcemapUpload } from "./sourcemaps";

const full = {
  POSTHOG_CLI_TOKEN: "phx_test",
  POSTHOG_CLI_ENV_ID: "12345",
  NEXT_PUBLIC_POSTHOG_KEY: "phc_test",
};

describe("sourcemapUpload", () => {
  it("is off without any credential (the build stays as before)", () => {
    expect(sourcemapUpload({})).toBeNull();
  });

  it("is off when one of the CLI secrets or the project key is missing or blank", () => {
    expect(sourcemapUpload({ ...full, POSTHOG_CLI_TOKEN: undefined })).toBeNull();
    expect(sourcemapUpload({ ...full, POSTHOG_CLI_ENV_ID: " " })).toBeNull();
    expect(sourcemapUpload({ ...full, NEXT_PUBLIC_POSTHOG_KEY: "" })).toBeNull();
  });

  it("uploads to the US app by default, without a release when there is no commit", () => {
    expect(sourcemapUpload(full)).toEqual({
      apiKey: "phx_test",
      projectId: "12345",
      host: "https://us.posthog.com",
      release: null,
    });
  });

  it("uploads to the app of the cloud the browser reports to, with the commit as release", () => {
    const upload = sourcemapUpload({
      ...full,
      NEXT_PUBLIC_POSTHOG_HOST: "https://eu.i.posthog.com",
      GIT_SHA: " abc123 ",
    });
    expect(upload).toMatchObject({ host: "https://eu.posthog.com", release: "abc123" });
  });
});

describe("sourcemapCommands", () => {
  const base = { apiKey: "k", projectId: "1", host: "https://us.posthog.com", release: null };

  it("injects and uploads the directory, deleting the maps after the upload", () => {
    expect(sourcemapCommands(base, ".next/static")).toEqual({
      inject: ["--host", "https://us.posthog.com", "sourcemap", "inject", "--directory", ".next/static"],
      upload: [
        "--host",
        "https://us.posthog.com",
        "sourcemap",
        "upload",
        "--directory",
        ".next/static",
        "--delete-after",
      ],
    });
  });

  it("names the release when there is a commit", () => {
    const { inject, upload } = sourcemapCommands({ ...base, release: "abc123" }, "d");
    const release = ["--release-name", "sobremesa-app", "--release-version", "abc123"];
    expect(inject.slice(-4)).toEqual(release);
    expect(upload.slice(-4)).toEqual(release);
  });
});
