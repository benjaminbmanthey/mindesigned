# mindesigned

## Local menu and spacing preview

Run `node tests/semantic-preview.mjs` and use the local address it prints. Open `/menus/?layout` for the crowded Subway example or `/menus/?layout&cartoon` for the same topics in Cartoon. Hold the canvas, choose **Design → Style**, then hover or focus a thumbnail to preview it. The **Control** branch contains the current mode, Recentre, Presentation and Help. View mode also offers Semantic zoom.

Cartoon separates visible topics temporarily. Switching back restores the original coordinates unless you have moved topics yourself. Test with `node tests/branch-menu.cjs http://127.0.0.1:8837/` using the running server's port.

## Sharing and branch passwords · local preview

Run `node tests/account-sandbox.mjs --preview` from the checkout and open http://localhost:8792/app/ in separate browser profiles. Test with disposable accounts and maps. Restarting this server clears the test accounts and cloud database. Browser recovery and passkeys may remain on the device.

1. Sign in through **Files → Account**. Set a unique username and a display name, then choose **Save names**. Ask the recipient for their current @username from **Files → Share**. Usernames can change and old names become available again.
2. Protect private branches first. Right-click or long-press a non-root node and choose **Style → Protect branch**. The title remains visible. Use a unique passphrase of at least 12 characters and keep it safe. There is no password reset.
3. Choose **Files → Save**. Once saved, open **Files → Share**, enter their current username with or without @, or their account code, choose Viewer or Editor and select **Invite**. The map appears in their **Files → Open**. There is no email or public link. Change access or remove a member in Share.
4. The top corner lists active account labels and roles. Independent edits appear within a few seconds after completing an edit. If changes overlap, use **Save as** to keep your local draft before reopening the shared map.
5. Tap a locked title to open the branch separately. The branch title is public to everyone on the map, including after edits. **Save & lock** encrypts your edits and returns to the map. **Close** discards changes. **Remove password** makes the branch visible to everyone with map access. Viewers can unlock with the password and close without editing.

Unlocked changes stay in memory until Save & lock. Work on one protected branch at a time. Nested locks are unsupported. Removing access cannot erase copies, previous recovery data or downloads. Use separate browser profiles on shared devices. Apply protection before sharing sensitive details.

## Editor controls

Hover over a parent or select one parent and hold Ctrl. Each wheel notch up opens one layer of children. Each notch down folds the deepest visible layer first. Siblings at the same depth move together. Hover takes priority over selection. Double-clicking still toggles a whole branch while preserving nested folds. View mode changes are temporary. Scroll without Ctrl to resize a selection.

Drag a node in Edit mode to see dotted guides when its centre or edges line up with other visible nodes. Teal arrows mark matching gaps between three nodes in a row or column. The guides leave placement under your control and disappear when you release or cancel. Hold Shift to use the existing movement constraints.

Long-press an empty area of the map and choose **Design**. Expand **Style** to see eight circular choices with miniature map previews. Tap a circle to apply a theme or the centre to collapse the collection. Wave is the new name for Clarity. Existing files keep the key `clarity`. Cartoon uses bold outlines and a colour for each main branch. Subway uses coloured routes and circular stops. Labels have transparent backgrounds so routes remain visible. Explicit node fills still apply. Both keep existing node positions and respect custom styling. Dense routes can overlap, so drag nodes in Edit mode to adjust spacing.

Each colour panel pairs hue on the left with lightness on the right. The circular swatch opens the device colour picker.

In **View mode**, double-tap or double-click a branch label to fold or unfold it. Returning to Edit mode restores the previous folds. View mode folds stay out of undo history. Download or Ctrl+S captures the visible folds, zoom and position in the file, including in View mode. Older files without a saved view open fitted to the window, respecting their saved folds.

With the preview running at http://127.0.0.1:8791/app/ and Playwright and Edge available, run `node tests/collection.cjs` and `node tests/shades.cjs` to check these controls.

## Timeline and theme previews

Choose **Design → Style → Timeline**. The main topic sits at the start of a horizontal arrow. Its children become events in sibling order, alternating above and below the line. Further descendants stack outwards and indent by level. Drag an event horizontally to reorder it. Other events move into place as you cross the halfway point between columns. Release to save the order or use Ctrl+Z to undo. Reordering returns events to the automatic lanes and carries their topics along, including folded and hand-placed topics. Start a drag vertically for free positioning. The layout is calculated for display and files store the theme key `timeline`.

Hover over or focus a theme to enlarge its sample in the centre without applying it. Tap a choice to apply it while keeping the menu open. Tap the centre to collapse the picker. Run `node tests/timeline.cjs` and `node tests/collection.cjs` with the preview running.

## Mud Map

Choose **Design → Style → Mud Map** to arrange branches around a handwritten title. Hand-placed nodes keep their positions. Curved arrows point to children by default. Explicit connector settings take priority. The long-press menus share the lettering and ink outlines. Files use the theme key `mudmap`. Older Starburst files still open with their original style, but Starburst is no longer offered in the picker.

Serve `assets/PatrickHand-Regular.ttf` alongside the editor. The bundled Patrick Hand typeface is licensed under the SIL Open Font License in `assets/PatrickHand-OFL.txt`. Run `node tests/mudmap.cjs` to check the sample layout, folding and file compatibility.

Run `node tests/landing-preview.mjs` for the landing page at http://127.0.0.1:8798/ and local editor at /app/. The sample cycles through mind map uses in Subway, everyday life in Cartoon and personal goals in Glow. A click, tap, drag, keyboard focus or style choice gives control to the visitor. Drag a topic to move its branch a short distance, or tap to fold it. Select an illustration in any style to open the image viewer. Play animation restarts the loop. Reduced motion starts with the complete map. Run `node tests/landing.cjs http://127.0.0.1:8798/` to check playback and interaction. Older Presentation maps still render in the editor. The preview runs the same editor code with a sample map and no storage in a sandboxed frame. Restart it after editor changes. Run `node build.mjs` to build the same sandboxed sample into `dist/index.html` for production.

## Glow and saved views

Choose **Design → Style → Glow** for a luminous hexagonal centre, coloured branch hubs and fine illuminated connectors. Glow keeps the Atoms radial layout and manual positions. The existing `atoms` file key also applies Glow to previously saved maps and individual branches. Recentre fits the visible map after opening on a different screen.

The optional file field `view` stores scale and panX/panY in CSS pixels relative to the viewport centre. Visibility is rebuilt from each node's collapsed flag. Run `node tests/atoms.cjs` to check circle layout, nested folds and camera restoration.

## Video nodes

Long-press or right-click a node, choose **Insert → Video**, select a local clip and tap away to finish. Each node holds one image, video or 3D model plus an optional caption. Choosing another attachment replaces the current one. Use the top-right button to enlarge the player and × or Escape to return. Drag the top-left grip to move the node or hold it to edit. Folding a branch pauses hidden clips.

MP4, WebM and MOV clips must be playable by your browser and no larger than 40 MiB each. Downloads retain the 64 MiB total limit including base64 encoding. Clips are embedded in the map. Maps with video and no 3D models use format version 2, with the existing node image field carrying a video Blob locally or a video data URL in downloaded files. Maps with 3D models use version 3. Text and image maps still use version 1. Playback position is temporary.

Run `node tests/video.cjs` with the local preview running for a synthetic video round trip.

## Screen colours

In supported desktop browsers, click the pipette beside a colour swatch and click any visible pixel, including in another window. Escape cancels. The browser supplies only the selected colour. Browsers without the EyeDropper API keep the palette and sliders. Use HTTPS or localhost. Run `node tests/shades.cjs` for simulated selection and cancellation across all six controls.

## Connector arrows

Select a connector and open **Path**. The second row offers no arrows, towards the child, towards the parent or both ways. Choose a direction independently of line shape, colour and stroke. Shift-select more connectors to change several branches together. Descendants inherit the direction. Click away to save or press Escape to cancel.

In saved maps, the optional edge property `line.arrow` accepts `none`, `child`, `parent` or `both`. Older maps default to no arrows. Run `node tests/arrows.cjs` to exercise arrow controls across all seven themes.

## Cartoon outlines and bullets

Cartoon uses an asymmetric central outline and six hand-drawn branch outlines. The node ID determines the contour so it stays stable through moves and reloads. Explicit shapes and borderless media keep their own appearance.

Open a node for editing and choose **Style → Bullet points** or press Ctrl+Shift+8 (Cmd+Shift+8 on Mac). Enter adds another item. Enter on an empty item, Ctrl+Enter or clicking away saves the node. Escape cancels. The saved text uses a bullet and space at the start of each list line, with rich text ranges preserved. Run `node tests/bullets.cjs` and `node tests/collection.cjs` with the preview running.

## Width and text entry

New child nodes are blank. Select a node and drag the small blue grip opposite the plus to wrap text without changing the font size. Shift-select siblings to adjust their widths together. Double-click the grip to restore automatic sizing. Alt+Enter inserts a line break. Enter saves ordinary text and continues a bullet list.

The optional node property `wrapWidth` records the text column in unscaled pixels. Blank labels use empty text and the placeholder flag, with an optional zero-length mark for inherited formatting. Test with `node tests/width.cjs`.

## Format brush

Long-press or right-click a source node, choose **Style → Format brush**, then tap the destination. This copies explicit text formatting, fill, shape and border. On a mixed label the brush combines the styles and uses the last value for each conflicting attribute, as new children do. The destination keeps its words, links, media, dimensions and branch theme.

Turn on **Repeat** to paint several nodes, or hold Shift while applying the brush. Cancel with **×**, Escape or a tap on empty space. Each application is a separate undo step. Run `node tests/brush.cjs` with the preview running.

## Branch themes

Long-press or right-click a child node and select **Design**. Choose a preview to restyle that branch, then tap away to save or press Escape to cancel. New descendants follow the branch. An explicit theme farther down the path stays in effect until you choose **Inherit parent theme** there. Use the background menu for the map-wide theme and canvas colour.

Each branch controls the lines leading to its children. The line into the branch still belongs to its parent. Local radial layouts fan away from the incoming path. Hand-placed nodes can be moved if different layouts crowd one another. Run `node tests/branch-themes.cjs` to check theme switching, overrides, inheritance and persistence.

## Themed menus

Long-press empty space and choose **Design** to change the map and its floating menus together. The map, text, shape and connector menus use the active theme’s outlines, colours and line styles. The circular theme picker keeps its layout so you can compare themes without closing it. Menu styling follows the saved map theme and adds no new file settings.

Run `node tests/menus.cjs` and `node tests/menu-themes.cjs` with the local preview running.

## Fine detail

Click empty space to clear selection, then point at the detail and scroll to zoom in up to 10,000×. Pinch also works. At maximum zoom, a 0.001 px font on a normal-sized node appears at 10 px. Shrinking the node also shrinks its text.

Click a connector and choose **Stroke**. Drag the slider or enter a width from 0.0001 to 10 px. The thinnest line reaches one screen pixel at maximum zoom and may disappear at ordinary zoom. Run `node tests/detail.cjs` and `node tests/zoom.cjs` with the preview running.

## 3D models

Right-click or long-press a node, choose **Insert → 3D**, select a local OBJ or STL file and click away. Tap its thumbnail to open the viewer. Drag to rotate, use the wheel or pinch to zoom, and use Reset to restore the initial view. Escape closes the viewer.

The viewer requires WebGL 2. It renders geometry with a single shaded material. OBJ textures and external material files are ignored. Triangulate concave faces before export. ASCII and binary STL are supported. Each model is limited to 40 MiB and 800,000 triangles. Embedded files count towards the 8 MiB cloud and 64 MiB download limits after base64 encoding. Run `node tests/models.cjs` to test the viewer and file round trip.

## Node clipboard and menu preview

Action menus match the parent colour and curve around the end buttons. Choose **Design → Style** to see miniature maps. Hover or focus a style to preview it in the centre. Tap the centre to return to Style and Background. **Files → Share** also works as a sign-in shortcut for guests. Text inputs, sliders and colour pickers stay grouped in matching panels. Hover or focus an icon for its label.

Run `node tests/semantic-preview.mjs` and visit /menus/ for the temporary Cartoon sample, or /app/ for the local editor. Copy one selected node with Ctrl/Cmd+C. Paste into a single selected node with Ctrl/Cmd+V to replace its label, image or both. Other content stays in place. While editing, pasted plain text replaces the selection or inserts at the caret. Insert → Copy copies the entire draft including an attached picture. Insert → Paste may ask for browser clipboard access. PNG, JPEG and WebP images up to 10 MB are supported. Images copied out are provided as PNG. Use an actual copied image, not an image URL. Undo a committed paste with Ctrl/Cmd+Z.

Test with `node tests/clipboard.cjs http://127.0.0.1:8804/app/` and `node tests/menu-themes.cjs http://127.0.0.1:8804/app/`. Run `node tests/semantic-preview.mjs MenuPreview.html --menus` to make an offline sample.

## Presentation preview

Run `node tests/semantic-preview.mjs` and open http://127.0.0.1:8804/presentation/ for the sample or /app/ for the editor. Choose **Design → Style → Presentation**. The existing visual style stays in place. Start with an empty list or reopen your saved order. Drag topics from the map into the list, tap a topic to append it or use the picker. Drag rows to reorder, or focus a title and press Alt+Up or Alt+Down. Moving a topic already on the list repositions its stop. Between stops the camera glides continuously, pulling back more for distant topics while the branches fade in and out. Reduced motion skips the transition. Folded descendants are skipped. Play previews the draft. Use arrows, Space or swipes to advance, Home for an overview and Escape to return to the planner. Done applies a plan in Edit mode. Closing with × discards the draft.

Custom sequences use file version 4 with an optional `tour` array of unique existing topic IDs. Only IDs are stored, with no duplicate text or media. Maps without custom sequences keep the previous export format. Refresh older editor tabs before opening version 4 files. The sample is temporary. Test with `node tests/presentation.cjs http://127.0.0.1:8804/`. To produce an offline sample run `node tests/semantic-preview.mjs Presentation.html --presentation`.

## Linking a file on this device

Edit a node and use Ctrl+K (Cmd+K on Mac) or **Insert → Hyperlink**. Enter a web address, search by filename among files already linked in this map, or choose **Browse** to navigate your device. Choose **Apply**. The link uses the selected words, the whole label if nothing is selected, or the filename for an empty node.

A local link stores a random identifier and the filename in the map, including shared maps. It contains no folder path, file contents or access permission. The browser can remember a read-only file handle locally. Other devices, expired permissions and browsers without persistent handles may require **Locate file**. Standard file pickers provide a temporary snapshot. Use Locate file to refresh it. Replacing the link via Browse supports renamed files.

Local references use `#local-file/<uuid>/<encoded filename>` in the existing text mark. Older editors that only validate web URLs cannot import these links. Run `node tests/file-links.cjs http://127.0.0.1:8832/app/` against the local preview.

## Semantic zoom preview

Run `node tests/semantic-preview.mjs` and open http://127.0.0.1:8804/ for the 45-topic story map. The four camera presets are sample controls only. The editor at /app/ starts with semantic zoom off. Long-press empty space. The pencil or eye and its label show the current mode. Tap **Edit mode** to enter **View mode**, where the **Semantic zoom** switch appears. Tap **View mode** to return to editing. Editing suspends semantic zoom and returning to View restores the session preference. Deselect first to zoom the map with the wheel, or pinch on touch screens.

Below 36%, 56%, 75% and 90% zoom, the lens shows up to one, two, three and four levels below the centre respectively. At 90% all manually open levels are visible. Below 86%, long multiline notes show their heading and media shrinks to a thumbnail. A +count shows how many immediate children the lens is hiding. Double-click that topic to reveal the next layer until zoom changes. Manual folds are independent. Active selections and playing videos keep their paths. The lens setting is session-only and does not change the file format.

With the preview running, run `node tests/semantic-zoom.cjs` with Playwright and Edge available. Pass an output HTML path to `node tests/semantic-preview.mjs` for an offline sample.
