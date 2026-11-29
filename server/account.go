package main

import (
	"errors"
	"net/http"
	"net/url"
	"strconv"
	"time"

	"github.com/pocketbase/dbx"
	"github.com/pocketbase/pocketbase/core"
	"github.com/pocketbase/pocketbase/tools/security"
)

// Signed links (unsubscribe, account deletion) and cancelling an account (PRD-20).
//
// A token is an HS256 JWT {id, purpose, exp} signed with the users collection's auth secret + the person's tokenKey
// + the purpose, so it is altered → bad signature, expired → exp, and single use: deleting the account refreshes the
// tokenKey; the unsubscribe key also includes email_notifications, so once they are off the link no longer works
// (turning them back on revives older links). Changing the password invalidates both, like PocketBase's own tokens.

const (
	purposeUnsubscribe = "unsubscribe"
	purposeDelete      = "account_delete"
	unsubscribeTTL     = 90 * 24 * time.Hour
	deleteTTL          = 24 * time.Hour
	// deletedName signs the published content of a cancelled account.
	deletedName = "Invitadx"
)

var errBadToken = errors.New("invalid token")

func userTokenKey(u *core.Record, purpose string) string {
	key := u.Collection().AuthToken.Secret + u.TokenKey() + purpose
	if purpose == purposeUnsubscribe {
		key += strconv.FormatBool(u.GetBool("email_notifications"))
	}
	return key
}

func newUserToken(u *core.Record, purpose string, ttl time.Duration) (string, error) {
	return security.NewJWT(map[string]any{"id": u.Id, "purpose": purpose}, userTokenKey(u, purpose), ttl)
}

// userFromToken: the (not deleted) user a token of this purpose was signed for, or errBadToken.
func userFromToken(app core.App, token, purpose string) (*core.Record, error) {
	claims, err := security.ParseUnverifiedJWT(token)
	if err != nil {
		return nil, errBadToken
	}
	id, _ := claims["id"].(string)
	if p, _ := claims["purpose"].(string); p != purpose || id == "" {
		return nil, errBadToken
	}
	u, err := app.FindRecordById("users", id)
	if err != nil || u.GetBool("deleted") {
		return nil, errBadToken
	}
	if _, err := security.ParseJWT(token, userTokenKey(u, purpose)); err != nil {
		return nil, errBadToken
	}
	return u, nil
}

// POST /api/sobremesa/account/delete-request (session) → 204: mails "¿Te vas?" with the link
// PUBLIC_APP_URL/cuenta/baja?token=… (24 h, single use). 429 if asked again within a minute.
func deleteRequestHandler(e *core.RequestEvent) error {
	if e.Auth == nil || e.Auth.Collection().Name != "users" {
		return e.UnauthorizedError("Entra a tu cuenta para cancelarla.", nil)
	}
	u := e.Auth
	if !claimSlot(e.App, "delete:"+u.Id, time.Minute) {
		return e.TooManyRequestsError("Ya te enviamos el correo; espera un minuto para pedir otro.", nil)
	}
	token, err := newUserToken(u, purposeDelete, deleteTTL)
	if err != nil {
		return e.InternalServerError("", err)
	}
	d := userData(u)
	d.Action = appURL() + "/cuenta/baja?token=" + url.QueryEscape(token)
	if err := sendMail(e.App, u, "", "delete_account", d, nil); err != nil {
		return e.InternalServerError("No pudimos enviar el correo.", err)
	}
	return e.NoContent(http.StatusNoContent)
}

// POST /api/sobremesa/account/delete {token} (no session needed) → 204, or 400 if the token is altered, expired or
// already used. The account is anonymized (see anonymize).
func deleteAccountHandler(e *core.RequestEvent) error {
	var body struct {
		Token string `json:"token"`
	}
	if err := e.BindBody(&body); err != nil {
		return e.BadRequestError("", err)
	}
	u, err := userFromToken(e.App, body.Token, purposeDelete)
	if err != nil {
		return e.BadRequestError("El enlace no es válido, caducó o ya se usó.", nil)
	}
	if err := anonymize(e.App, u); err != nil {
		return e.InternalServerError("No pudimos cancelar la cuenta.", err)
	}
	return e.NoContent(http.StatusNoContent)
}

// anonymize cancels an account in place. The user record stays because recipes.author and notes.author are required
// relations without cascade: deleting the user would be refused (or, with cascade, take the published content along).
// Kept: published recipes and notes, now signed "Invitadx" (notes lose their own signature). Deleted: every other
// recipe and note (drafts, in review, archived), bookmarks, imports, hearts given, OAuth links, MFA/OTP and login
// origins. The record keeps no personal data (name Invitadx, an impossible email, no avatar or bio, random
// password, new tokenKey so every session ends) and deleted = true, so the authRule refuses any login and the
// profile routes answer 404.
func anonymize(app core.App, u *core.Record) error {
	return app.RunInTransaction(func(tx core.App) error {
		for _, col := range []string{"notes", "recipes"} {
			list, err := tx.FindAllRecords(col, dbx.HashExp{"author": u.Id}, dbx.Not(dbx.HashExp{"status": "published"}))
			if err != nil {
				return err
			}
			for _, r := range list {
				if err := tx.Delete(r); err != nil {
					return err
				}
			}
		}
		signed, err := tx.FindAllRecords("notes", dbx.HashExp{"author": u.Id}, dbx.Not(dbx.HashExp{"signature": ""}))
		if err != nil {
			return err
		}
		for _, n := range signed {
			n.Set("signature", "")
			if err := tx.Save(n); err != nil {
				return err
			}
		}
		for _, col := range []string{"bookmarks", "imports"} {
			list, err := tx.FindAllRecords(col, dbx.HashExp{"user": u.Id})
			if err != nil {
				return err
			}
			for _, r := range list {
				if err := tx.Delete(r); err != nil {
					return err
				}
			}
		}
		var given []struct {
			Target string `db:"target"`
			Day    string `db:"day"`
		}
		liker := dbx.HashExp{"liker": "u:" + u.Id}
		if err := tx.DB().Select("target", "day").From("likes").Where(liker).All(&given); err != nil {
			return err
		}
		if _, err := tx.DB().Delete("likes", liker).Execute(); err != nil {
			return err
		}
		for _, l := range given {
			if err := bump(tx, l.Target, l.Day, "likes", -1); err != nil {
				return err
			}
		}
		for _, clean := range []func(*core.Record) error{tx.DeleteAllExternalAuthsByRecord, tx.DeleteAllMFAsByRecord,
			tx.DeleteAllOTPsByRecord, tx.DeleteAllAuthOriginsByRecord} {
			if err := clean(u); err != nil {
				return err
			}
		}
		u.Set("name", deletedName)
		u.SetEmail(u.Id + "@cuenta-borrada.invalid")
		u.SetEmailVisibility(false)
		u.SetVerified(false)
		u.Set("avatar", "")
		u.Set("bio", "")
		u.Set("role", "reader")
		u.Set("email_notifications", false)
		u.Set("show_favorites", false)
		u.Set("deleted", true)
		u.SetRandomPassword()
		return tx.Save(u)
	})
}
