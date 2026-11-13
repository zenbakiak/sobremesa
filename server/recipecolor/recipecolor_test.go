package recipecolor

import (
	"fmt"
	"image"
	"image/color"
	"math"
	"testing"
)

// fill paints an 80×80 image: left for the left half, right for the rest.
func fill(left, right color.Color) image.Image { return split(left, right, 40) }

// split paints an 80×80 image: left for the first `at` columns, right for the rest.
func split(left, right color.Color, at int) image.Image {
	img := image.NewRGBA(image.Rect(0, 0, 80, 80))
	for y := range 80 {
		for x := range 80 {
			c := right
			if x < at {
				c = left
			}
			img.Set(x, y, c)
		}
	}
	return img
}

func parse(t *testing.T, s string) (rgb, float64) {
	t.Helper()
	var c rgb
	var a float64
	if _, err := fmt.Sscanf(s, "rgba(%g, %g, %g, %g)", &c.r, &c.g, &c.b, &a); err != nil {
		t.Fatalf("%q: %v", s, err)
	}
	return c, a
}

func TestRedImageGivesRed(t *testing.T) {
	red := color.RGBA{200, 30, 30, 255}
	got := FromImage(fill(red, red))
	c, a := parse(t, got)
	if a != 0.7 || c.r < 2*c.g || c.r < 2*c.b {
		t.Fatalf("%s is not a red at 0.70", got)
	}
	if h, _, _ := toHSL(c); h > 5 && h < 355 {
		t.Fatalf("%s: hue %v, want red", got, h)
	}
}

func TestWhitePlateLosesToBlue(t *testing.T) {
	got := FromImage(fill(color.White, color.RGBA{30, 60, 200, 255}))
	c, _ := parse(t, got)
	if c.b < 2*c.r || c.b < 2*c.g {
		t.Fatalf("%s is not blue", got)
	}
}

// The most common colour wins even when another one comes first in reading order.
func TestMajorityColorWins(t *testing.T) {
	got := FromImage(split(color.RGBA{200, 30, 30, 255}, color.RGBA{30, 160, 40, 255}, 20)) // 1/4 red, 3/4 green
	c, _ := parse(t, got)
	if c.g < 2*c.r || c.g < 2*c.b {
		t.Fatalf("%s is not green", got)
	}
}

// Saturated but near white (cream) or near black (navy) pixels don't count either.
func TestNearWhiteAndNearBlackHaveNoColor(t *testing.T) {
	for _, c := range []color.Color{color.RGBA{255, 248, 225, 255}, color.RGBA{10, 10, 30, 255}} {
		if got := FromImage(fill(c, c)); got != "" {
			t.Fatalf("%v → %q, want empty", c, got)
		}
	}
}

func TestGreyImageHasNoColor(t *testing.T) {
	for _, c := range []color.Color{color.RGBA{128, 128, 128, 255}, color.White, color.Black} {
		if got := FromImage(fill(c, c)); got != "" {
			t.Fatalf("%v → %q, want empty", c, got)
		}
	}
	if got := FromImage(fill(color.RGBA{128, 128, 128, 255}, color.White)); got != "" {
		t.Fatalf("grey and white → %q, want empty", got)
	}
}

func TestLightColorDarkenedTo3to1(t *testing.T) {
	light := rgb{240, 220, 170} // arroz con leche
	if contrast(paper, veil(light)) >= minContrast {
		t.Fatal("the case needs a colour that fails on its own")
	}
	got := FromImage(fill(color.RGBA{240, 220, 170, 255}, color.RGBA{240, 220, 170, 255}))
	c, _ := parse(t, got)
	if r := contrast(paper, veil(c)); r < minContrast || r > minContrast+0.2 {
		t.Fatalf("%s: contrast %.2f, want just over 3", got, r)
	}
	h0, s0, _ := toHSL(light)
	if h, s, _ := toHSL(c); math.Abs(h-h0) > 3 || math.Abs(s-s0) > 0.05 {
		t.Fatalf("%s: hue/saturation %v/%v changed from %v/%v", got, h, s, h0, s0)
	}
}

func TestDarkColorKept(t *testing.T) {
	dark := color.RGBA{124, 62, 54, 255}
	if got := FromImage(fill(dark, dark)); got != "rgba(124, 62, 54, 0.70)" {
		t.Fatalf("got %s, want the colour unchanged", got)
	}
}
