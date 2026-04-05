# GNOME-Tiling

A GNOME Shell extension that adds drag-to-edge window tiling with translucent preview zones. Drag any window by its title bar toward a screen edge or corner, see a blue preview of where it will land, and release to snap.

Automatically adapts its zone layout based on monitor orientation:

- **Landscape monitors** &mdash; halves, quarters, and fullscreen
- **Portrait monitors** &mdash; thirds, two-thirds, and fullscreen

Built for GNOME Shell 42 (Ubuntu 22.04).

## Installation

```bash
# Clone the repo
git clone https://github.com/<your-username>/GNOME-Tiling.git

# Move the extension folder into the GNOME Shell extensions directory
mv windowspliter/windowspliter@cckaixin \
    ~/.local/share/gnome-shell/extensions/

# Restart GNOME Shell so it discovers the new extension
#   X11:    press Alt+F2, type 'r', press Enter
#   Wayland: log out and log back in

# Enable the extension
gnome-extensions enable windowspliter@cckaixin
```

The compiled GSettings schema (`gschemas.compiled`) is included in the repo, so no build step is needed.

If you modify the schema XML yourself, recompile with:

```bash
glib-compile-schemas ~/.local/share/gnome-shell/extensions/windowspliter@cckaixin/schemas/
```

## Usage

### Tiling zones

Drag a window by its title bar toward a screen edge or corner. A translucent blue rectangle will appear showing where the window will be placed. Release the mouse to snap; drag away from the edge to cancel.

#### Landscape monitor (width > height)

```
 ┌──────────┬────────────────────┬──────────┐
 │  Top-Left│     Top Edge       │ Top-Right│
 │  Quarter │   (Fullscreen)     │  Quarter │
 ├──────────┤                    ├──────────┤
 │          │                    │          │
 │   Left   │     (no zone)      │   Right  │
 │   Half   │                    │   Half   │
 │          │                    │          │
 ├──────────┤                    ├──────────┤
 │  Bottom- │   Bottom Edge      │ Bottom-  │
 │  Left Qtr│   (Fullscreen)     │ Right Qtr│
 └──────────┴────────────────────┴──────────┘
```

| Trigger area | Window placement |
|---|---|
| Top-left corner | Top-left quarter |
| Top-right corner | Top-right quarter |
| Bottom-left corner | Bottom-left quarter |
| Bottom-right corner | Bottom-right quarter |
| Left edge | Left half |
| Right edge | Right half |
| Top / bottom edge | Fullscreen |

#### Portrait monitor (height >= width)

```
 ┌──────────┬────────────────────┬──────────┐
 │ Top 2/3  │    Top Edge        │ Top 2/3  │
 │ (corner) │   (Top 1/3)        │ (corner) │
 ├──────────┤                    ├──────────┤
 │  Left    │                    │  Right   │
 │  Edge    │     (no zone)      │  Edge    │
 │(Mid 1/3) │                    │(Mid 1/3) │
 ├──────────┤                    ├──────────┤
 │Bottom 2/3│   Bottom Edge      │Bottom 2/3│
 │ (corner) │  (Bottom 1/3)      │ (corner) │
 └──────────┴────────────────────┴──────────┘
```

| Trigger area | Window placement |
|---|---|
| Top edge | Top 1/3 |
| Bottom edge | Bottom 1/3 |
| Left / right edge | Middle 1/3 |
| Top-left / top-right corner | Top 2/3 |
| Bottom-left / bottom-right corner | Bottom 2/3 |

### Settings

Adjust settings with `gsettings`:

```bash
# Edge hot zone depth in pixels (default: 50, range: 10-200)
gsettings --schemadir ~/.local/share/gnome-shell/extensions/windowspliter@cckaixin/schemas \
    set org.gnome.shell.extensions.windowspliter edge-size 80

# Gap between tiled windows in pixels (default: 0, range: 0-64)
gsettings --schemadir ~/.local/share/gnome-shell/extensions/windowspliter@cckaixin/schemas \
    set org.gnome.shell.extensions.windowspliter gap-size 8
```

## Structure

```
windowspliter/                          # Git repo root
├── README.md
└── windowspliter@cckaixin/             # Extension folder (copy this to ~/.local/share/gnome-shell/extensions/)
    ├── extension.js                    # Main extension logic
    │                                     - Listens for grab-op-begin/end (title bar drag)
    │                                     - Polls cursor position during drag
    │                                     - Detects edge/corner hot zones
    │                                     - Shows translucent preview overlay
    │                                     - Snaps window on release via move_resize_frame()
    │                                     - Auto-detects landscape vs portrait per monitor
    ├── metadata.json                   # Extension metadata (uuid, GNOME Shell version, schema id)
    ├── stylesheet.css                  # CSS for the preview overlay (.windowspliter-preview)
    └── schemas/
        ├── ...gschema.xml              # GSettings schema (edge-size, gap-size)
        └── gschemas.compiled           # Pre-compiled binary (no build step needed)
```

## License

GPL-2.0-or-later
