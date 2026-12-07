// Sobremesa server: PocketBase extended with the recipe workflow, hybrid search and
// env-configured storage. One binary; data lives in ./pb_data (SQLite + local files).
package main

import (
	"fmt"
	"log"
	"os"

	"github.com/labnl/sobremesa/server/mail"
	"github.com/pocketbase/pocketbase"
	"github.com/pocketbase/pocketbase/apis"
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
		if err := applyStorageEnv(e.App); err != nil {
			return err
		}
		return applyMailEnv(e.App)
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

	// `sobremesa mail export [DIR]`: the 21 static HTML files (3 layouts × 7 mails), for review and for pasting
	// PocketBase's own mails in the dashboard. Images point to PUBLIC_APP_URL.
	mailCmd := &cobra.Command{Use: "mail", Short: "Sobremesa emails"}
	app.RootCmd.AddCommand(mailCmd)
	mailCmd.AddCommand(&cobra.Command{
		Use:          "export [DIR]",
		Short:        "Writes every mail in every layout to DIR/<template>/<mail>.html (default ../docs/diseno/emails/html)",
		Args:         cobra.MaximumNArgs(1),
		SilenceUsage: true,
		RunE: func(cmd *cobra.Command, args []string) error {
			dir := "../docs/diseno/emails/html"
			if len(args) == 1 {
				dir = args[0]
			}
			paths, err := mail.Export(dir, mail.Sample(appURL(), contact()))
			if err != nil {
				return err
			}
			fmt.Printf("Wrote %d mails to %s\n", len(paths), dir)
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
	registerTaxonomyHooks(app)
	registerHeroSlideHooks(app)
	registerProfileHooks(app)
	registerMailHooks(app)
	registerDigests(app)
	registerCacheHooks(app)
	registerAdminHooks(app)

	app.OnServe().BindFunc(func(se *core.ServeEvent) error {
		startCache(se.App)
		se.Router.BindFunc(collectionCache)
		// Public routes are cached for anonymous visitors (caching.go); memories and favorites carry the caller's hearts,
		// bookmarks or own list, so they stay off the edge. The rest are never stored.
		se.Router.GET("/api/sobremesa/search", searchHandler).BindFunc(routeCache("search", false, searchTags))
		se.Router.GET("/api/sobremesa/graph", graphHandler).BindFunc(routeCache("graph", false, graphTags))
		se.Router.GET("/api/sobremesa/recipes/{id}/related", relatedHandler).BindFunc(routeCache("related", false, relatedTags))
		se.Router.POST("/api/sobremesa/track", trackHandler).BindFunc(noStore)
		se.Router.POST("/api/sobremesa/like", likeHandler).BindFunc(noStore)
		se.Router.GET("/api/sobremesa/stats", statsHandler).BindFunc(noStore)
		se.Router.GET("/api/sobremesa/stats/daily", dailyStatsHandler).BindFunc(noStore)
		se.Router.GET("/api/sobremesa/memories", memoriesHandler).BindFunc(routeCache("memories", false, nil))
		se.Router.GET("/api/sobremesa/likes/mine", myLikesHandler).BindFunc(noStore)
		se.Router.GET("/api/sobremesa/profiles/{id}", profileHandler).BindFunc(routeCache("profiles", true, profileTags))
		se.Router.GET("/api/sobremesa/profiles/{id}/favorites", profileFavoritesHandler).BindFunc(routeCache("profiles", true, nil))
		se.Router.GET("/api/sobremesa/mail/preview/{template}/{mail}", mailPreviewHandler).BindFunc(noStore).Bind(apis.RequireAuth())
		se.Router.POST("/api/sobremesa/mail/test", mailTestHandler).BindFunc(noStore).Bind(apis.RequireAuth())
		se.Router.GET("/api/sobremesa/mail/unsubscribe", unsubscribeHandler).BindFunc(noStore)
		se.Router.POST("/api/sobremesa/mail/unsubscribe", unsubscribeHandler).BindFunc(noStore)
		se.Router.POST("/api/sobremesa/account/delete-request", deleteRequestHandler).BindFunc(noStore).Bind(apis.RequireAuth("users"))
		se.Router.POST("/api/sobremesa/account/delete", deleteAccountHandler).BindFunc(noStore)
		se.Router.GET("/api/sobremesa/terms/usage", termUsageHandler).BindFunc(noStore)
		se.Router.POST("/api/sobremesa/terms/{id}/move", moveTermHandler).BindFunc(noStore)
		se.Router.POST("/api/sobremesa/terms/{id}/clear", clearTermHandler).BindFunc(noStore)
		se.Router.GET("/api/sobremesa/admin/recipes", adminRecipesHandler).BindFunc(noStore)
		se.Router.POST("/api/sobremesa/admin/recipes/batch", adminRecipesBatchHandler).BindFunc(noStore)
		se.Router.GET("/api/sobremesa/admin/users", adminUsersHandler).BindFunc(noStore)
		se.Router.POST("/api/sobremesa/admin/users/batch", adminUsersBatchHandler).BindFunc(noStore)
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
// BACKUPS_S3_BUCKET sends backups to their own bucket and key; without it they follow STORAGE_S3_*.
func applyStorageEnv(app core.App) error {
	files, filesOK := s3FromEnv("STORAGE_S3_")
	backups, backupsOK := s3FromEnv("BACKUPS_S3_")
	if !filesOK && !backupsOK {
		return nil
	}
	settings := app.Settings()
	if filesOK {
		settings.S3 = files
		settings.Backups.S3 = files
	}
	if backupsOK {
		settings.Backups.S3 = backups
	}
	return app.Save(settings)
}

// s3FromEnv reads PREFIX_BUCKET, _REGION, _ENDPOINT, _ACCESS_KEY, _SECRET and _FORCE_PATH_STYLE;
// false when PREFIX_BUCKET is empty.
func s3FromEnv(prefix string) (core.S3Config, bool) {
	bucket := os.Getenv(prefix + "BUCKET")
	if bucket == "" {
		return core.S3Config{}, false
	}
	return core.S3Config{
		Enabled:        true,
		Bucket:         bucket,
		Region:         envStr(prefix+"REGION", "auto"),
		Endpoint:       os.Getenv(prefix + "ENDPOINT"),
		AccessKey:      os.Getenv(prefix + "ACCESS_KEY"),
		Secret:         os.Getenv(prefix + "SECRET"),
		ForcePathStyle: os.Getenv(prefix+"FORCE_PATH_STYLE") == "true",
	}, true
}
