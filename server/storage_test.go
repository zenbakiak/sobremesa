package main

import (
	"testing"

	"github.com/pocketbase/pocketbase/core"
)

func TestStorageEnvSplitsFilesAndBackups(t *testing.T) {
	files := map[string]string{"STORAGE_S3_BUCKET": "sobremesa-files", "STORAGE_S3_ENDPOINT": "https://r2.test",
		"STORAGE_S3_ACCESS_KEY": "files-key", "STORAGE_S3_SECRET": "files-secret"}
	backups := map[string]string{"BACKUPS_S3_BUCKET": "sobremesa-backups", "BACKUPS_S3_ENDPOINT": "http://minio:9000",
		"BACKUPS_S3_REGION": "us-east-1", "BACKUPS_S3_ACCESS_KEY": "backups-key", "BACKUPS_S3_SECRET": "backups-secret",
		"BACKUPS_S3_FORCE_PATH_STYLE": "true"}
	filesS3 := core.S3Config{Enabled: true, Bucket: "sobremesa-files", Region: "auto", Endpoint: "https://r2.test",
		AccessKey: "files-key", Secret: "files-secret"}
	backupsS3 := core.S3Config{Enabled: true, Bucket: "sobremesa-backups", Region: "us-east-1", Endpoint: "http://minio:9000",
		AccessKey: "backups-key", Secret: "backups-secret", ForcePathStyle: true}

	cases := []struct {
		name          string
		vars          []map[string]string
		files, backup core.S3Config
	}{
		{"no variables", nil, core.S3Config{}, core.S3Config{}},
		{"only files", []map[string]string{files}, filesS3, filesS3},
		{"both", []map[string]string{files, backups}, filesS3, backupsS3},
		{"only backups", []map[string]string{backups}, core.S3Config{}, backupsS3},
	}
	for _, c := range cases {
		t.Run(c.name, func(t *testing.T) {
			for _, k := range []string{"BUCKET", "ENDPOINT", "REGION", "ACCESS_KEY", "SECRET", "FORCE_PATH_STYLE"} {
				t.Setenv("STORAGE_S3_"+k, "") // the shell running the tests must not leak in
				t.Setenv("BACKUPS_S3_"+k, "")
			}
			e := newEnv(t, c.vars...)
			if err := applyStorageEnv(e.app); err != nil {
				t.Fatal(err)
			}
			if err := e.app.ReloadSettings(); err != nil { // what was saved, not just the in-memory copy
				t.Fatal(err)
			}
			s := e.app.Settings()
			if s.S3 != c.files {
				t.Errorf("files S3: got %+v, want %+v", s.S3, c.files)
			}
			if s.Backups.S3 != c.backup {
				t.Errorf("backups S3: got %+v, want %+v", s.Backups.S3, c.backup)
			}
		})
	}
}
