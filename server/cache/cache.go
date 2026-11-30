// Package cache is Sobremesa's shared cache (PRD-22): a Valkey client that fails open, and the Cloudflare purge.
// Which keys and tags a save makes stale is decided by the server (../caching.go); this package only stores,
// deletes and purges. A nil *Client is a cache that is off: every method is a no-op or a bypass.
package cache

import (
	"context"
	"errors"
	"log/slog"
	"strconv"
	"strings"
	"sync"
	"time"

	"github.com/redis/go-redis/v9"
)

// Timeout bounds every network step (dial, read, write, waiting for a pooled connection): a slow cache costs a
// visit at most a few tens of milliseconds, then the request goes on without it.
const Timeout = 50 * time.Millisecond

// State is the outcome of a read, reported to clients in the X-Cache header.
type State string

const (
	Hit    State = "hit"
	Miss   State = "miss"
	Bypass State = "bypass" // cache off, unreachable or not used for this request
)

type Client struct {
	rdb *redis.Client
	log *slog.Logger

	mu      sync.Mutex
	lastLog time.Time
	gen     map[string]uint64 // invalidations per key prefix, see Stamp
}

// New connects lazily: an unreachable Valkey is not an error here, only a bypass on each use.
func New(url string, log *slog.Logger) (*Client, error) {
	opt, err := redis.ParseURL(url)
	if err != nil {
		return nil, err
	}
	opt.DialTimeout, opt.ReadTimeout, opt.WriteTimeout, opt.PoolTimeout = Timeout, Timeout, Timeout, Timeout
	opt.MaxRetries = -1 // a retry would double the wait; the next request tries again anyway
	opt.DialerRetries = 1
	redis.SetLogger(quiet{}) // its own dial errors would print on every request; failed logs once a minute
	return &Client{rdb: redis.NewClient(opt), log: log, gen: map[string]uint64{}}, nil
}

func (c *Client) Close() error {
	if c == nil {
		return nil
	}
	return c.rdb.Close()
}

type quiet struct{}

func (quiet) Printf(context.Context, string, ...any) {}

// failed logs a cache error at most once a minute and reports whether err was one (redis.Nil is a miss, not an error).
func (c *Client) failed(err error) bool {
	if err == nil || errors.Is(err, redis.Nil) {
		return false
	}
	c.mu.Lock()
	defer c.mu.Unlock()
	if time.Since(c.lastLog) >= time.Minute {
		c.lastLog = time.Now()
		c.log.Warn("cache unavailable, serving without it", "error", err)
	}
	return true
}

func (c *Client) Get(key string) ([]byte, State) {
	if c == nil {
		return nil, Bypass
	}
	b, err := c.rdb.Get(context.Background(), key).Bytes()
	if c.failed(err) {
		return nil, Bypass
	}
	if err != nil {
		return nil, Miss
	}
	return b, Hit
}

func (c *Client) Set(key string, val []byte, ttl time.Duration) {
	if c == nil {
		return
	}
	c.failed(c.rdb.Set(context.Background(), key, val, ttl).Err())
}

// MGet reads keys in one round trip; a missing key comes back nil. ok is false if the cache is off or down.
func (c *Client) MGet(keys []string) (vals [][]byte, ok bool) {
	if c == nil || len(keys) == 0 {
		return nil, c != nil
	}
	res, err := c.rdb.MGet(context.Background(), keys...).Result()
	if c.failed(err) {
		return nil, false
	}
	vals = make([][]byte, len(keys))
	for i, v := range res {
		if s, isStr := v.(string); isStr {
			vals[i] = []byte(s)
		}
	}
	return vals, true
}

// SetMany writes key/value pairs with one TTL in one round trip.
func (c *Client) SetMany(pairs map[string][]byte, ttl time.Duration) {
	if c == nil || len(pairs) == 0 {
		return
	}
	_, err := c.rdb.Pipelined(context.Background(), func(p redis.Pipeliner) error {
		for k, v := range pairs {
			p.Set(context.Background(), k, v, ttl)
		}
		return nil
	})
	c.failed(err)
}

// Stamp counts the invalidations so far of every prefix of key. A response computed while one of them was
// invalidated may hold the old data: read the stamp before computing it and store it with SetFresh.
func (c *Client) Stamp(key string) uint64 {
	if c == nil {
		return 0
	}
	c.mu.Lock()
	defer c.mu.Unlock()
	var n uint64
	for p, g := range c.gen {
		if strings.HasPrefix(key, p) {
			n += g
		}
	}
	return n
}

// SetFresh is Set, skipped if a prefix of key was invalidated since stamp was taken.
func (c *Client) SetFresh(stamp uint64, key string, val []byte, ttl time.Duration) {
	if c == nil || c.Stamp(key) != stamp {
		return
	}
	c.Set(key, val, ttl)
}

// Invalidate deletes every key under each prefix (SCAN + UNLINK, never KEYS) and records now, in epoch
// milliseconds, as the last invalidation of each tag in sm:tag:<tag> (read by the Next cache handler).
func (c *Client) Invalidate(prefixes, tags []string) {
	if c == nil {
		return
	}
	ctx := context.Background()
	for _, p := range prefixes {
		c.mu.Lock()
		c.gen[p]++
		c.mu.Unlock()
		var cursor uint64
		for {
			keys, next, err := c.rdb.Scan(ctx, cursor, p+"*", 500).Result()
			if c.failed(err) {
				break
			}
			if len(keys) > 0 && c.failed(c.rdb.Unlink(ctx, keys...).Err()) {
				break
			}
			if cursor = next; cursor == 0 {
				break
			}
		}
	}
	if len(tags) == 0 {
		return
	}
	now := strconv.FormatInt(time.Now().UnixMilli(), 10)
	_, err := c.rdb.Pipelined(ctx, func(p redis.Pipeliner) error {
		for _, t := range tags {
			p.Set(ctx, "sm:tag:"+t, now, 0)
		}
		return nil
	})
	c.failed(err)
}
