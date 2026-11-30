package cache

import (
	"bytes"
	"encoding/json"
	"fmt"
	"io"
	"log/slog"
	"maps"
	"net/http"
	"slices"
	"sync"
	"time"
)

// Purger asks Cloudflare to drop its edge copies of what a save changed, in the background: the save never waits
// for it and a failure is only logged (the 10 min s-maxage is the backstop). Saves made within Delay of each other
// go out as one call, which keeps editing sessions under the API's rate limit.
type Purger struct {
	API     string // https://api.cloudflare.com/client/v4, or a fake one in tests
	Zone    string
	Token   string // needs only the zone's Cache Purge permission
	ByURL   bool   // CLOUDFLARE_PURGE=urls: purge the pages' URLs instead of their Cache-Tag values
	Delay   time.Duration
	Retries []time.Duration // waits before each new attempt
	Log     *slog.Logger
	Client  *http.Client

	mu        sync.Mutex
	pending   map[string]bool
	scheduled bool
}

// purgeBatch is the most tags or URLs Cloudflare takes in one purge_cache call.
const purgeBatch = 30

// Purge queues tags (or, with ByURL, urls) for the next call.
func (p *Purger) Purge(tags, urls []string) {
	if p == nil {
		return
	}
	items := tags
	if p.ByURL {
		items = urls
	}
	if len(items) == 0 {
		return
	}
	p.mu.Lock()
	defer p.mu.Unlock()
	if p.pending == nil {
		p.pending = map[string]bool{}
	}
	for _, it := range items {
		p.pending[it] = true
	}
	if !p.scheduled {
		p.scheduled = true
		time.AfterFunc(p.Delay, p.flush)
	}
}

func (p *Purger) flush() {
	p.mu.Lock()
	items := slices.Sorted(maps.Keys(p.pending))
	p.pending, p.scheduled = nil, false
	p.mu.Unlock()
	for batch := range slices.Chunk(items, purgeBatch) {
		err := p.send(batch)
		for _, wait := range p.Retries {
			if err == nil {
				break
			}
			time.Sleep(wait)
			err = p.send(batch)
		}
		if err != nil {
			p.Log.Error("cloudflare purge failed", "items", batch, "error", err)
		}
	}
}

func (p *Purger) send(items []string) error {
	field := "tags"
	if p.ByURL {
		field = "files"
	}
	body, _ := json.Marshal(map[string][]string{field: items})
	req, err := http.NewRequest(http.MethodPost, p.API+"/zones/"+p.Zone+"/purge_cache", bytes.NewReader(body))
	if err != nil {
		return err
	}
	req.Header.Set("Authorization", "Bearer "+p.Token)
	req.Header.Set("Content-Type", "application/json")
	res, err := p.Client.Do(req)
	if err != nil {
		return err
	}
	defer res.Body.Close()
	if res.StatusCode != http.StatusOK {
		msg, _ := io.ReadAll(io.LimitReader(res.Body, 500))
		return fmt.Errorf("status %d: %s", res.StatusCode, msg)
	}
	return nil
}
