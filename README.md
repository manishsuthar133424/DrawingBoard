# 🎨 Drawing Board

A polished, dark-themed **freehand drawing app** for Android, built with **React Native + Expo (TypeScript)**.

This project was written as a **BCA college project**, so every important piece of logic is commented and the code
is split into small, reusable pieces that are easy to explain in a viva.

---

## 1. Features

| # | Feature | Where it lives |
|---|---------|----------------|
| 1 | **Freehand drawing** with the finger, rendered as smooth Bézier curves (not jagged lines) | `src/components/Canvas.tsx`, `src/utils/paths.ts` |
| 2 | **Pen tool** with 5 brush sizes and 14 colours | `src/components/SizePicker.tsx`, `src/components/ColorPicker.tsx` |
| 3 | **Eraser tool** with its own set of larger sizes (removes whole strokes it touches) | `src/components/Canvas.tsx`, `src/utils/paths.ts` |
| 4 | **Undo / Redo** with a full 100-step snapshot history | `src/hooks/useDrawing.ts` |
| 5 | **Clear canvas** with a confirmation dialog | `src/screens/DrawingScreen.tsx` |
| 6 | **Preview** — full-screen clean view of the drawing (eye icon) | `src/components/PreviewModal.tsx` |
| 7 | **Share** the drawing as a PNG via the Android share sheet | `src/screens/DrawingScreen.tsx` (`expo-sharing`) |
| 8 | **Save to the device gallery** as a PNG (asks permission properly) | `src/screens/DrawingScreen.tsx` (`expo-media-library`) |
| 9 | **Favourites + "My Drawings" gallery** — grid of saved drawings, tap to open, long-press to delete | `src/screens/GalleryScreen.tsx`, `src/utils/storage.ts` |
| 10 | **Haptic feedback** when picking a tool / colour / size | `src/utils/haptics.ts` |
| 11 | **Back button safety** — asks *"Discard drawing?"* when there are unsaved strokes | `src/screens/DrawingScreen.tsx` (`usePreventRemove`) |
| 12 | **Dark / white canvas toggle** so bright colours are always visible | `src/screens/DrawingScreen.tsx` |
| 13 | **About screen** — app logo, name, version, and team details | `src/screens/AboutScreen.tsx`, `src/constants/appInfo.ts` |

---

## 2. Tech stack

- **Expo SDK 58** + **React Native 0.88** + **TypeScript**
- **React Navigation (native stack)** — `@react-navigation/native`, `@react-navigation/native-stack`
- `react-native-gesture-handler` — turns finger drags into draw events
- `react-native-svg` — draws every stroke as an SVG `<Path>`
- `react-native-reanimated` (+ `react-native-worklets`) — required by the gesture stack
- `react-native-view-shot` — rasterises the canvas into a PNG
- `expo-sharing`, `expo-media-library`, `expo-haptics`, `expo-file-system`
- `@react-native-async-storage/async-storage` — local storage for saved drawings
- `@expo/vector-icons` — Feather / MaterialCommunityIcons icons

### Folder structure

```
DrawingBoardApp/
├─ App.tsx                     # GestureHandlerRootView + SafeAreaProvider + NavigationContainer
├─ babel.config.js             # babel-preset-expo + react-native-worklets/plugin  (Reanimated)
├─ app.json                    # dark theme + expo-media-library config plugin
├─ eas.json                    # EAS build profiles (preview = APK)
└─ src/
   ├─ components/
   │  ├─ Canvas.tsx            # the interactive drawing surface (gestures + live stroke)
   │  ├─ CanvasArtwork.tsx     # memoised, pure SVG renderer of finished strokes
   │  ├─ ColorPicker.tsx       # scrollable row of colour circles
   │  ├─ IconButton.tsx        # the one button primitive (square / pill / active / disabled)
   │  ├─ PreviewModal.tsx      # full-screen preview
   │  ├─ SizePicker.tsx        # the "Size:" dots row
   │  ├─ TeamMemberCard.tsx    # developer name + roll number card
   │  └─ Toolbar.tsx           # Undo/Redo | Pen/Eraser | Preview/Share
   ├─ constants/
   │  └─ appInfo.ts            # app name, version, and team members
   ├─ hooks/
   │  └─ useDrawing.ts         # ⭐ strokes + undo/redo reducer (single source of truth)
   ├─ screens/
   │  ├─ AboutScreen.tsx       # app info, logo, and team details
   │  ├─ DrawingScreen.tsx     # the main screen
   │  └─ GalleryScreen.tsx     # "My Drawings" grid
   ├─ theme/                   # colors.ts, spacing.ts, index.ts
   ├─ types/                   # index.ts (Point, Stroke, Drawing, routes)
   └─ utils/
      ├─ format.ts             # date / name formatting
      ├─ haptics.ts            # safe expo-haptics wrappers
      ├─ id.ts                 # unique id generator
      ├─ paths.ts              # ⭐ path smoothing + eraser hit-testing
      └─ storage.ts            # AsyncStorage helpers
```

---

## 3. Dependencies & exact install commands

All the versions below are already pinned in `package.json`. If you ever need to recreate
the project from scratch, run **exactly** these commands from the project root:

```bash
# 1) Create the Expo TypeScript app
npx create-expo-app@latest DrawingBoardApp --template blank-typescript
cd DrawingBoardApp

# 2) Native modules — let Expo pick the SDK-compatible versions
npx expo install react-native-svg react-native-gesture-handler react-native-reanimated \
  react-native-view-shot expo-sharing expo-media-library expo-haptics \
  react-native-safe-area-context react-native-screens

# 3) Pure-JS packages
npm install @react-navigation/native @react-navigation/native-stack \
  @react-native-async-storage/async-storage
```

`package.json` dependencies used by this project:

```json
{
  "@expo/vector-icons": "^15.0.2",
  "@react-native-async-storage/async-storage": "2.2.0",
  "@react-navigation/native": "^7.0.0",
  "@react-navigation/native-stack": "^7.0.0",
  "expo": "~58.1.0",
  "expo-file-system": "~58.0.15",
  "expo-haptics": "~58.0.8",
  "expo-media-library": "~58.0.14",
  "expo-sharing": "~58.0.24",
  "expo-status-bar": "~58.0.5",
  "react": "19.3.0",
  "react-native": "0.88.1",
  "react-native-gesture-handler": "~3.3.0",
  "react-native-reanimated": "4.7.1",
  "react-native-safe-area-context": "~5.11.1",
  "react-native-screens": "~4.30.1",
  "react-native-svg": "15.16.0",
  "react-native-view-shot": "6.1.1",
  "react-native-worklets": "0.13.0"
}
```

---

## 4. How to run it

### A. On a real Android phone with **Expo Go**

1. Install **Expo Go** from the Play Store.
2. On your computer (same Wi-Fi as the phone):

   ```bash
   npm install
   npx expo start
   ```
3. Scan the QR code with **Expo Go** (Android: the QR scanner is inside the Expo Go app).
4. If the QR code does not connect, force a tunnel:

   ```bash
   npx expo start --tunnel
   ```

> Expo Go bundles all the native modules this app uses, so no extra setup is needed.

### B. On an Android **emulator**

1. Open **Android Studio → Device Manager** and start a virtual device (API 34+ works well).
2. Run:

   ```bash
   npx expo start --android
   ```

   Expo will boot the app on the running emulator automatically. (You can also press `a`
   in the terminal after `npx expo start`.)

### C. If you add a native module later (development build)

Expo Go contains a *fixed* set of native modules. If you ever add one that is not included,
build a development client:

```bash
npx expo run:android      # builds & installs locally (needs Android Studio)
# or, in the cloud:
npx eas-cli@latest build --profile development --platform android
```

### Handy checks

```bash
npx tsc --noEmit      # type-check the whole project
npx expo-doctor       # verify dependency versions
```

---

## 5. Building the APK

The `preview` profile in `eas.json` is already configured to produce a **directly installable APK**.

```bash
# one-time: log in to your Expo account
npx eas-cli@latest login

# one-time: link the project to an Expo account/project id
npx eas-cli@latest init

# build the APK in the cloud
npx eas-cli@latest build -p android --profile preview
```

When the build finishes, EAS prints a download link. Download the `.apk`, copy it to your
phone, enable *"Install unknown apps"* and install it.

> Prefer a fully local build? `npx expo run:android --variant release` produces an APK on your
> own machine (requires Android Studio + JDK 17).

---

## 6. How the app works (for your project report)

### 6.0 Screen flow

```
   ┌──────────────────────────────┐
   │  GalleryScreen               │   ← the app OPENS here
   │  "My Drawings" (grid)        │
   └──────────────┬───────────────┘
                  │ tap a tile          → DrawingScreen { drawingId }   (continue editing)
                  │ tap the + FAB       → DrawingScreen {}              (brand-new blank canvas)
                  ▼
   ┌──────────────────────────────┐
   │  DrawingScreen               │
   │  canvas + tools              │
   └──────────────┬───────────────┘
                  │ back arrow / Android back
                  ▼
             back to "My Drawings"  (asks "Discard drawing?" if unsaved)
```

The stack is declared once in `App.tsx` and `initialRouteName` is **`Gallery`**, so the first
thing the user sees is their saved work. Opening a drawing passes a `drawingId` in the route
params; the *New* button pushes the same screen **without** params, which means "start empty".

### 6.1 The drawing pipeline

```
finger drag ──► react-native-gesture-handler (Pan gesture)
                 │  onStart  → create a new stroke id + first point
                 │  onUpdate → append points (ignoring < 1.5 px jitter)
                 │  onEnd    → build the SVG path & commit the stroke
                 ▼
           utils/paths.ts  buildSmoothPath()
                 │  converts the raw points into a quadratic Bézier curve
                 ▼
           useDrawing() reducer  → strokes + undo/redo history
                 │
                 ▼
           <CanvasArtwork />  → renders one <Path> per stroke inside an <Svg>
```

**Why the lines look smooth:** instead of drawing straight segments between every sampled point
(which produces visible corners), `buildSmoothPath()` emits a **quadratic Bézier** between each
pair of points, using the current point as the control point:

```
M p0  Q p0  mid(p0,p1)  Q p1  mid(p1,p2)  …
```

Combined with `strokeLinecap="round"` and `strokeLinejoin="round"`, this gives a natural ink look.

### 6.2 Undo / Redo (snapshot model)

`useDrawing.ts` is a `useReducer` with three arrays:

| Array | Meaning |
|-------|---------|
| `past[]` | older versions of the drawing (used by **Undo**) |
| `strokes` | what is on screen right now |
| `future[]` | versions that were undone (used by **Redo**) |

Every change (`draw`, `erase`, `clear`) pushes the previous `strokes` onto `past` and clears
`future` — that is the whole undo/redo system in ~20 lines. Because strokes are **immutable
objects**, a "snapshot" is just an array of references, so the history is very cheap in memory.

### 6.3 Eraser

The eraser is *not* painted in white — that would break on the dark canvas. Instead each
`onUpdate` hit-tests every stroke with `isStrokeTouchedByEraser()` (point-to-segment distance
against the eraser radius) and removes the strokes it touches. A whole eraser drag is grouped
into **one** undo step using the `ERASER_START / ERASER_REMOVE / ERASER_END` actions.

### 6.4 60 fps performance

- `<CanvasArtwork />` is wrapped in `React.memo`, so the **finished** paths are never rebuilt
  while you draw.
- Only the single **live** stroke is re-rendered on a separate SVG layer.
- The path string (`d`) is pre-computed once, when the stroke is finished — not every frame.

### 6.5 Saving

- **Heart / Save** → the strokes are stored as JSON in **AsyncStorage** (`utils/storage.ts`)
  together with a PNG thumbnail, the canvas background and the canvas size.
- **Share / Save to gallery** → `react-native-view-shot` turns the canvas view into a PNG,
  which is then handed to `expo-sharing` (share sheet) or `expo-media-library`
  (`MediaLibrary.Asset.create`) to appear in the phone's gallery.
- **My Drawings** renders each saved drawing as vector art, so it stays crisp at any size.

---

## 7. Common errors and how to fix them

### ❌ "Reanimated failed to create a worklet… you forgot to add Reanimated's Babel plugin"

**Cause:** the Reanimated/Worklets Babel plugin is missing.

**Fix:** make sure `babel.config.js` exists at the project root and contains the plugin **last**:

```js
module.exports = function (api) {
  api.cache(true);
  return {
    presets: ['babel-preset-expo'],
    plugins: ['react-native-worklets/plugin'], // ← must be LAST
  };
};
```

Then **clear the Metro cache** and restart:

```bash
npx expo start --clear
```

> Note: on Reanimated 3 the plugin was `react-native-reanimated/plugin`; on Reanimated 4 it moved
> to `react-native-worklets/plugin`.

### ❌ Drawing does nothing / gestures are ignored on Android

**Cause:** the app is not wrapped in `GestureHandlerRootView`.

**Fix:** `App.tsx` must wrap everything, and `import 'react-native-gesture-handler'` must be the
**first line** of the file:

```tsx
import 'react-native-gesture-handler'; // first import!
import { GestureHandlerRootView } from 'react-native-gesture-handler';

export default function App() {
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      {/* …the rest of the app… */}
    </GestureHandlerRootView>
  );
}
```

### ❌ `Unable to resolve module react-native-reanimated` / version mismatch

**Fix:** always install native modules through Expo so the versions match the SDK:

```bash
npx expo install --fix
```

### ❌ TypeScript error: `Property 'absoluteFillObject' does not exist`

**Cause:** it was removed from the React Native 0.88 types.

**Fix:** write the four values explicitly:

```ts
{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }
```

### ❌ Saving fails with: "Due to changes in Android's permission requirements, Expo Go can no longer provide full access to the media library"

**Cause:** `MediaLibrary.requestPermissionsAsync()` — when it is asked for the granular
**`photo` / `video`** permission — is **hard-blocked inside Expo Go** on Android. It is the
*permission request* that fails, **not** the save.

**Why the save itself is fine:** since **Android 11 (API 30)**, an app needs *no* permission to
add a brand-new image to the gallery — it owns the asset it inserts into MediaStore. So the app
simply does not ask for read access when saving:

```ts
// Only Android 10 and older need WRITE_EXTERNAL_STORAGE.
if (Platform.OS === 'android' && typeof Platform.Version === 'number' && Platform.Version < 30) {
  try {
    await MediaLibrary.requestPermissionsAsync(true); // writeOnly -> no granular photo/video
  } catch {
    // Expo Go may refuse – still try to save.
  }
}

await MediaLibrary.Asset.create(uri); // works without any permission on Android 11+
```

**Result:** on a normal Android 11+ phone the drawing saves to the gallery straight from **Expo Go**.

**If you ever need read access to the media library** (browsing the user's photos, albums, …),
that genuinely requires a **development build** — Expo Go cannot grant it:

```bash
npx expo run:android
# or
npx eas-cli@latest build --profile development --platform android
```

`MediaLibrary.getPermissionsAsync(false, ['photo'])` will then return a real granted/denied result.

### ❌ "Permission needed" when saving to the gallery

**Cause:** the media-library permission was denied (Android 10 and older only).

**Fix:** open **Settings → Apps → Drawing Board → Permissions → Photos/Storage** and allow it,
then try again. The `expo-media-library` config plugin in `app.json` already declares the required
Android permissions — remember that a change to `app.json` only takes effect after a rebuild.

### ❌ Changes to `app.json` / new native module not showing up

Config-plugin changes (permissions, icons, splash) are compiled into the native app, so they
**do not** hot-reload. Rebuild with `npx expo run:android` or a new EAS build.

---

## 8. Quick demo script (for the viva)

1. The app opens on **My Drawings** — the gallery of everything saved so far.
2. Tap the **+** floating button → a brand-new blank canvas.
3. Draw a couple of strokes with the **Pen**, change the **Size** and the **Colour**.
4. Show **Undo** → the stroke disappears, **Redo** → it comes back.
5. Switch to the **Eraser** and rub out one stroke — one press of **Undo** restores it fully.
6. Tap the **eye** → full-screen **Preview**.
7. Tap the **heart** → the drawing is saved as a favourite. Press the **back arrow** → it is now
   in **My Drawings**.
8. Long-press a tile → Add/remove favourite, or **Delete**.
9. Tap the **share** icon → Android share sheet. Tap **Save** → the PNG also lands in the device gallery.
10. Tap a saved tile → it re-opens on the canvas for further editing.
11. Draw something and press the Android **back** button → *"Discard drawing?"* appears.
