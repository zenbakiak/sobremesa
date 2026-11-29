// Package recipecolor computes a recipe's colour (PRD-10): the dominant colour of its cover, as a veil
// "rgba(r, g, b, 0.70)" over the hero panel's background, dark enough for the panel's paper text.
package recipecolor

import (
	"fmt"
	"image"
	_ "image/jpeg" // cover formats: jpeg, png, webp
	_ "image/png"
	"io"
	"math"

	"github.com/disintegration/imaging"
	"github.com/pocketbase/pocketbase/core"
	_ "golang.org/x/image/webp"
)

// Alpha is the veil's opacity.
const Alpha = 0.70

type rgb struct{ r, g, b float64 } // 0–255

// paper is the panel's text colour (#faf6f0).
var paper = rgb{250, 246, 240}

// background is the mean colour of the panel's image (apps/sobremesa-app/public/receta-fondo.png, 71 % opaque on
// average) composited over the page body #feeee2. Recompute it if that image changes.
var background = rgb{249, 232, 160}

// minContrast: paper over the veil must reach 3:1 (WCAG, large text).
const minContrast = 3

// Cover returns the colour of r's cover: the file being uploaded with r, if any, else the stored one.
// "" when r has no cover or the photo has no dominant colour.
func Cover(app core.App, r *core.Record) (string, error) {
	var file io.ReadCloser
	if uploads := r.GetUnsavedFiles("cover"); len(uploads) > 0 { // the field's value is only set once uploaded
		rd, err := uploads[0].Reader.Open()
		if err != nil {
			return "", fmt.Errorf("open uploaded cover %s: %w", uploads[0].Name, err)
		}
		file = rd
	} else if name := r.GetString("cover"); name != "" {
		fsys, err := app.NewFilesystem()
		if err != nil {
			return "", fmt.Errorf("open filesystem: %w", err)
		}
		defer fsys.Close()
		rd, err := fsys.GetReader(r.BaseFilesPath() + "/" + name)
		if err != nil {
			return "", fmt.Errorf("read cover %s: %w", name, err)
		}
		file = rd
	} else {
		return "", nil
	}
	defer file.Close()
	return Decode(file)
}

// Decode reads an image (jpeg, png or webp) and returns its colour (see FromImage).
func Decode(rd io.Reader) (string, error) {
	img, _, err := image.Decode(rd)
	if err != nil {
		return "", fmt.Errorf("decode cover: %w", err)
	}
	return FromImage(img), nil
}

// FromImage returns "rgba(r, g, b, 0.70)" for img's dominant colour, darkened until the paper text reads on
// the veil, or "" if every pixel is near white, near black or grey.
func FromImage(img image.Image) string {
	c, ok := dominant(img)
	if !ok {
		return ""
	}
	c = legible(c)
	return fmt.Sprintf("rgba(%d, %d, %d, %.2f)", int(c.r), int(c.g), int(c.b), Alpha)
}

// dominant: the mean colour of the most populated bucket of a 64 px thumbnail's histogram (3 bits per channel),
// skipping transparent, near-white, near-black and grey pixels so a white plate doesn't win.
func dominant(img image.Image) (rgb, bool) {
	thumb := imaging.Fit(img, 64, 64, imaging.Box)
	type bucket struct {
		n       int
		r, g, b float64
	}
	var hist [512]bucket
	best := -1
	for i := 0; i+3 < len(thumb.Pix); i += 4 {
		px := thumb.Pix[i : i+4]
		if px[3] < 128 {
			continue
		}
		c := rgb{float64(px[0]), float64(px[1]), float64(px[2])}
		if _, s, l := toHSL(c); l > 0.9 || l < 0.1 || s < 0.2 {
			continue
		}
		k := int(px[0]>>5)<<6 | int(px[1]>>5)<<3 | int(px[2]>>5)
		b := &hist[k]
		b.n++
		b.r, b.g, b.b = b.r+c.r, b.g+c.g, b.b+c.b
		if best < 0 || b.n > hist[best].n {
			best = k
		}
	}
	if best < 0 {
		return rgb{}, false
	}
	b := hist[best]
	n := float64(b.n)
	return rgb{math.Round(b.r / n), math.Round(b.g / n), math.Round(b.b / n)}, true
}

// legible lowers c's HSL lightness (same hue and saturation) until paper over the veil reaches minContrast.
func legible(c rgb) rgb {
	h, s, l := toHSL(c)
	for ; l > 0; l = math.Max(0, l-0.01) {
		if c = round(fromHSL(h, s, l)); contrast(paper, veil(c)) >= minContrast {
			return c
		}
	}
	return rgb{}
}

// veil is c at Alpha over the background.
func veil(c rgb) rgb {
	mix := func(a, b float64) float64 { return Alpha*a + (1-Alpha)*b }
	return rgb{mix(c.r, background.r), mix(c.g, background.g), mix(c.b, background.b)}
}

// contrast is the WCAG contrast ratio of a and b.
func contrast(a, b rgb) float64 {
	la, lb := luminance(a), luminance(b)
	return (math.Max(la, lb) + 0.05) / (math.Min(la, lb) + 0.05)
}

func luminance(c rgb) float64 {
	lin := func(v float64) float64 {
		v /= 255
		if v <= 0.04045 {
			return v / 12.92
		}
		return math.Pow((v+0.055)/1.055, 2.4)
	}
	return 0.2126*lin(c.r) + 0.7152*lin(c.g) + 0.0722*lin(c.b)
}

func round(c rgb) rgb { return rgb{math.Round(c.r), math.Round(c.g), math.Round(c.b)} }

// toHSL: hue in degrees, saturation and lightness in 0–1.
func toHSL(c rgb) (h, s, l float64) {
	r, g, b := c.r/255, c.g/255, c.b/255
	hi, lo := math.Max(r, math.Max(g, b)), math.Min(r, math.Min(g, b))
	l = (hi + lo) / 2
	d := hi - lo
	if d == 0 {
		return 0, 0, l
	}
	s = d / (1 - math.Abs(2*l-1))
	switch hi {
	case r:
		h = math.Mod((g-b)/d, 6)
	case g:
		h = (b-r)/d + 2
	default:
		h = (r-g)/d + 4
	}
	h *= 60
	if h < 0 {
		h += 360
	}
	return h, s, l
}

func fromHSL(h, s, l float64) rgb {
	c := (1 - math.Abs(2*l-1)) * s
	x := c * (1 - math.Abs(math.Mod(h/60, 2)-1))
	m := l - c/2
	var r, g, b float64
	switch {
	case h < 60:
		r, g = c, x
	case h < 120:
		r, g = x, c
	case h < 180:
		g, b = c, x
	case h < 240:
		g, b = x, c
	case h < 300:
		r, b = x, c
	default:
		r, b = c, x
	}
	return rgb{(r + m) * 255, (g + m) * 255, (b + m) * 255}
}
