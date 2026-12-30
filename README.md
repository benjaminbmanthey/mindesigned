# mindesigned
## Editor controls

Long-press an empty area of the map and choose **Theme**. Expand **Themes** to see the collection. Wave is the new name for Clarity. Existing files keep the key `clarity`. Cartoon uses bold outlines and a colour for each main branch. Subway uses coloured routes and circular stops. Both keep existing node positions and respect custom styling. Dense routes can overlap, so drag nodes in Edit mode to adjust spacing.

Each colour panel pairs hue on the left with lightness on the right. The circular swatch opens the device colour picker.

In **View mode**, double-tap or double-click a branch label to fold or unfold it. Returning to Edit mode restores the previous folds. Temporary folds stay out of undo history and saved files.

With the preview running at http://127.0.0.1:8791/app/ and Playwright and Edge available, run `node tests/collection.cjs` and `node tests/shades.cjs` to check these controls.
