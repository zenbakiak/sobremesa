// Sobremesa server: PocketBase extended with the recipe workflow, hybrid search and
// env-configured storage. One binary; data lives in ./pb_data (SQLite + local files).
package main

import (
	"fmt"
	"log"
	"os"

	"github.com/pocketbase/pocketbase"
	"github.com/pocketbase/pocketbase/core"
	"github.com/pocketbase/pocketbase/plugins/migratecmd"
	"github.com/pocketbase/pocketbase/tools/osutils"
	"github.com/spf13/cobra"

	_ "github.com/labnl/sobremesa/server/migrations"
)

func main() {
	app := pocketbase.New()

	// `go run . migrate create name` writes Go migrations; schema edits in the dashboard
	// during development become migration files automatically.
	migratecmd.MustRegister(app, app.RootCmd, migratecmd.Config{
		TemplateLang: migratecmd.TemplateLangGo,
		Dir:          "migrations",
		Automigrate:  osutils.IsProbablyGoRun(),
	})

	app.OnBootstrap().BindFunc(func(e *core.BootstrapEvent) error {
		if err := e.Next(); err != nil {
			return err
		}
		return applyStorageEnv(e.App)
	})

	// `sobremesa admin upsert EMAIL PASSWORD`: app account (users collection) with role admin,
	// for logging into the web. Superusers only log into the dashboard (/_/).
	adminCmd := &cobra.Command{Use: "admin", Short: "Manage web admin accounts"}
	app.RootCmd.AddCommand(adminCmd)
	adminCmd.AddCommand(&cobra.Command{
		Use:          "upsert EMAIL PASSWORD",
		Short:        "Creates, or updates if the email exists, a web user with role admin",
		Args:         cobra.ExactArgs(2),
		SilenceUsage: true,
		RunE: func(cmd *cobra.Command, args []string) error {
			if err := app.RunAllMigrations(); err != nil { // only `serve` runs them otherwise
				return err
			}
			if err := upsertAdmin(app, args[0], args[1]); err != nil {
				return err
			}
			fmt.Printf("Saved admin user %q\n", args[0])
			return nil
		},
	})

	register(app)

	if err := app.Start(); err != nil {
		log.Fatal(err)
	}
}

// register binds Sobremesa's hooks and routes. Shared by main and the API tests.
func register(app core.App) {
	registerRecipeHooks(app)
	registerSearchHooks(app)
	registerNoteHooks(app)
	registerSpeechHooks(app)
	registerStats(app)
	registerFaqHooks(app)
	registerHeroSlideHooks(app)
	registerProfileHooks(app)

	app.OnServe().BindFunc(func(se *core.ServeEvent) error {
		se.Router.GET("/api/sobremesa/search", searchHandler)
		se.Router.GET("/api/sobremesa/graph", graphHandler)
		se.Router.GET("/api/sobremesa/recipes/{id}/related", relatedHandler)
		se.Router.POST("/api/sobremesa/track", trackHandler)
		se.Router.POST("/api/sobremesa/like", likeHandler)
		se.Router.GET("/api/sobremesa/stats", statsHandler)
		se.Router.GET("/api/sobremesa/stats/daily", dailyStatsHandler)
		se.Router.GET("/api/sobremesa/memories", memoriesHandler)
		se.Router.GET("/api/sobremesa/likes/mine", myLikesHandler)
		se.Router.GET("/api/sobremesa/profiles/{id}", profileHandler)
		se.Router.GET("/api/sobremesa/profiles/{id}/favorites", profileFavoritesHandler)
		se.Router.GET("/api/sobremesa/health", func(e *core.RequestEvent) error {
			return e.JSON(200, map[string]string{"status": "ok"})
		})
		return se.Next()
	})
}

// upsertAdmin creates, or updates if the email exists, a web user (users collection) with role admin.
func upsertAdmin(app core.App, email, password string) error {
	users, err := app.FindCollectionByNameOrId("users")
	if err != nil {
		return err
	}
	u, err := app.FindAuthRecordByEmail(users, email)
	if err != nil {
		u = core.NewRecord(users)
		u.SetEmail(email)
		u.Set("name", "Admin")
	}
	u.SetPassword(password)
	u.SetVerified(true)
	u.Set("role", "admin")
	return app.Save(u)
}

// applyStorageEnv points file storage (and backups) at any S3-compatible bucket:
// AWS S3, Cloudflare R2, Google Cloud Storage (HMAC interop), MinIO, Backblaze B2…
// Without STORAGE_S3_BUCKET files stay on local disk (pb_data/storage).
func applyStorageEnv(app core.App) error {
	bucket := os.Getenv("STORAGE_S3_BUCKET")
	if bucket == "" {
		return nil
	}
	s3 := core.S3Config{
		Enabled:        true,
		Bucket:         bucket,
		Region:         envStr("STORAGE_S3_REGION", "auto"),
		Endpoint:       os.Getenv("STORAGE_S3_ENDPOINT"),
		AccessKey:      os.Getenv("STORAGE_S3_ACCESS_KEY"),
		Secret:         os.Getenv("STORAGE_S3_SECRET"),
		ForcePathStyle: os.Getenv("STORAGE_S3_FORCE_PATH_STYLE") == "true",
	}
	settings := app.Settings()
	settings.S3 = s3
	settings.Backups.S3 = s3
	return app.Save(settings)
}
