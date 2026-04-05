/* extension.js
 *
 * This program is free software: you can redistribute it and/or modify
 * it under the terms of the GNU General Public License as published by
 * the Free Software Foundation, either version 2 of the License, or
 * (at your option) any later version.
 *
 * This program is distributed in the hope that it will be useful,
 * but WITHOUT ANY WARRANTY; without even the implied warranty of
 * MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.  See the
 * GNU General Public License for more details.
 *
 * You should have received a copy of the GNU General Public License
 * along with this program.  If not, see <http://www.gnu.org/licenses/>.
 *
 * SPDX-License-Identifier: GPL-2.0-or-later
 */

/* exported init */

const { GLib, Gio, Meta, St } = imports.gi;
const Main = imports.ui.main;
const ExtensionUtils = imports.misc.extensionUtils;

class Extension {
    constructor() {
        this._settings = null;
        this._mutterSettings = null;
        this._origEdgeTiling = true;
        this._grabBeginId = 0;
        this._grabEndId = 0;
        this._pollId = 0;
        this._preview = null;
        this._activeZone = null;
        this._grabbedWindow = null;
    }

    enable() {
        this._settings = ExtensionUtils.getSettings(
            'org.gnome.shell.extensions.windowspliter'
        );

        this._mutterSettings = new Gio.Settings({ schema_id: 'org.gnome.mutter' });
        this._origEdgeTiling = this._mutterSettings.get_boolean('edge-tiling');
        this._mutterSettings.set_boolean('edge-tiling', false);

        this._grabBeginId = global.display.connect(
            'grab-op-begin', this._onGrabBegin.bind(this)
        );
        this._grabEndId = global.display.connect(
            'grab-op-end', this._onGrabEnd.bind(this)
        );
    }

    disable() {
        this._stopTracking();

        if (this._grabBeginId) {
            global.display.disconnect(this._grabBeginId);
            this._grabBeginId = 0;
        }
        if (this._grabEndId) {
            global.display.disconnect(this._grabEndId);
            this._grabEndId = 0;
        }

        if (this._mutterSettings) {
            this._mutterSettings.set_boolean('edge-tiling', this._origEdgeTiling);
            this._mutterSettings = null;
        }

        this._settings = null;
    }

    _onGrabBegin(display, window, grabOp) {
        if (grabOp !== Meta.GrabOp.MOVING)
            return;
        if (!window || window.window_type !== Meta.WindowType.NORMAL)
            return;

        this._grabbedWindow = window;
        this._activeZone = null;

        this._preview = new St.Widget({
            style_class: 'windowspliter-preview',
            visible: false,
        });
        Main.uiGroup.add_actor(this._preview);

        this._pollId = GLib.timeout_add(GLib.PRIORITY_DEFAULT, 16, () => {
            const [cx, cy] = global.get_pointer();
            this._updateZone(cx, cy);
            return GLib.SOURCE_CONTINUE;
        });
    }

    _onGrabEnd(_display, _window, _grabOp) {
        if (!this._grabbedWindow)
            return;

        const zone = this._activeZone;
        const win = this._grabbedWindow;

        this._stopTracking();

        if (zone && win) {
            if (win.get_maximized())
                win.unmaximize(Meta.MaximizeFlags.BOTH);

            const gap = this._settings.get_int('gap-size');
            win.move_resize_frame(
                false,
                zone.x + gap,
                zone.y + gap,
                zone.w - gap * 2,
                zone.h - gap * 2
            );
        }
    }

    _stopTracking() {
        if (this._pollId) {
            GLib.source_remove(this._pollId);
            this._pollId = 0;
        }
        if (this._preview) {
            this._preview.destroy();
            this._preview = null;
        }
        this._activeZone = null;
        this._grabbedWindow = null;
    }

    _updateZone(cx, cy) {
        const monitorIdx = global.display.get_monitor_index_for_rect(
            new Meta.Rectangle({ x: cx, y: cy, width: 1, height: 1 })
        );
        if (monitorIdx < 0) {
            this._hidePreview();
            return;
        }

        const workspace = global.workspace_manager.get_active_workspace();
        const workArea = workspace.get_work_area_for_monitor(monitorIdx);
        const zone = this._getZone(cx, cy, workArea);

        if (zone) {
            this._activeZone = zone;
            this._showPreview(zone);
        } else {
            this._activeZone = null;
            this._hidePreview();
        }
    }

    _getZone(cx, cy, workArea) {
        const edgeSize = this._settings.get_int('edge-size');
        const { x, y, width, height } = workArea;

        const nearLeft   = cx < x + edgeSize;
        const nearRight  = cx > x + width - edgeSize;
        const nearTop    = cy < y + edgeSize;
        const nearBottom = cy > y + height - edgeSize;

        if (!nearLeft && !nearRight && !nearTop && !nearBottom)
            return null;

        if (width > height)
            return this._landscapeZone(nearLeft, nearRight, nearTop, nearBottom, workArea);
        else
            return this._portraitZone(nearLeft, nearRight, nearTop, nearBottom, workArea);
    }

    _landscapeZone(nearLeft, nearRight, nearTop, nearBottom, wa) {
        const halfW = Math.round(wa.width / 2);
        const halfH = Math.round(wa.height / 2);

        if (nearTop && nearLeft)
            return { x: wa.x, y: wa.y, w: halfW, h: halfH };
        if (nearTop && nearRight)
            return { x: wa.x + halfW, y: wa.y, w: wa.width - halfW, h: halfH };
        if (nearBottom && nearLeft)
            return { x: wa.x, y: wa.y + halfH, w: halfW, h: wa.height - halfH };
        if (nearBottom && nearRight)
            return { x: wa.x + halfW, y: wa.y + halfH, w: wa.width - halfW, h: wa.height - halfH };

        if (nearLeft)
            return { x: wa.x, y: wa.y, w: halfW, h: wa.height };
        if (nearRight)
            return { x: wa.x + halfW, y: wa.y, w: wa.width - halfW, h: wa.height };

        return { x: wa.x, y: wa.y, w: wa.width, h: wa.height };
    }

    _portraitZone(nearLeft, nearRight, nearTop, nearBottom, wa) {
        const third = Math.round(wa.height / 3);

        if (nearTop && (nearLeft || nearRight))
            return { x: wa.x, y: wa.y, w: wa.width, h: third * 2 };
        if (nearBottom && (nearLeft || nearRight))
            return { x: wa.x, y: wa.y + third, w: wa.width, h: wa.height - third };

        if (nearTop)
            return { x: wa.x, y: wa.y, w: wa.width, h: third };
        if (nearBottom)
            return { x: wa.x, y: wa.y + third * 2, w: wa.width, h: wa.height - third * 2 };

        return { x: wa.x, y: wa.y + third, w: wa.width, h: third };
    }

    _showPreview(zone) {
        if (!this._preview)
            return;
        const gap = this._settings.get_int('gap-size');
        this._preview.set_position(zone.x + gap, zone.y + gap);
        this._preview.set_size(zone.w - gap * 2, zone.h - gap * 2);
        this._preview.visible = true;
    }

    _hidePreview() {
        if (this._preview)
            this._preview.visible = false;
    }
}

function init() {
    return new Extension();
}
