# Memoire frontend

Memoire uses Vite, React 19, React Router, Axios, Lucide and plain CSS. See [local setup and deployment](../README.md) for the API, dedicated development database, environment variables and Vercel rewrite. The API and database contracts are unchanged by this redesign.

## Visual language

The design pairs a warm paper surface, ink, pine green and fired-clay accents with tactile coastal illustrations. Newsreader carries titles and long-form reading. DM Sans carries controls and metadata. Both are self-hosted through Fontsource. Keep section headings expressive, make metadata readable, and reserve strong colors for actions.

- src/index.css defines the palette, type scale, spacing, rounded corners, focus and motion defaults. Compact screens use a 600px breakpoint, tablets 900px. Layout-specific breakpoints keep the cards and illustrative compositions readable. The content column stops at 1220px and the reading column at 740px.
- src/App.jsx owns the router, lazy page imports, scroll restoration, shared navigation, footer, notices and error boundary. The data router supports useBlocker in the editor.
- src/components/UI.jsx provides buttons, labeled fields, badges, avatars, tooltips, segmented controls, skeletons, errors, empty states, native dialogs, confirmations and toasts. NavBar.jsx, AuthForm.jsx, Stories.jsx, Editor.jsx and JourneyForm.jsx own shared product interactions. Their corresponding CSS files replace the former per-form stylesheets.
- src/services/stories.js centralizes cancellable reads, session checks, reading estimates and formatting. The existing services/api.js still manages API addresses, media URLs, credentials and invalid sessions.
- src/pages contains Home, Blogs (Explore), PostDetails, JourneyPage, Profile, CreatePost, EditPost, Register and Login. The example reader on Home reuses original examples in examples.js. Example content is explicitly separate from the API results.
- package.json and package-lock.json add only two frontend font packages for the redesign.

## Product decisions

The homepage features the most liked of the first twelve readable posts, with newest first for ties. Recent stories exclude this selection. Explore preserves the server's three-story guest preview and progressively shows eight cards per page. The Journeys view uses the public directory independently of readable moments. Older entries show a sign-in prompt in the timeline. Profile uses the authenticated owner's complete collections, including empty journeys.

Profile totals retain the original convention of counting standalone moments separately, with likes summed over all entries. Writing since uses the earliest available post. The banner is editorial artwork. ProfileForm updates the signed-in username and avatar through /auth/me. Public profile pages, saved items, new tag creation and comment editing are outside the existing API. Existing tags remain searchable when present.

A story can be published alone, in an existing journey or as the first entry in a new one. Start an empty collection from Profile → Journeys. The owner can manage it from its timeline. Editor shares the Moment manuscript and Journey entry controls. MediaPicker stages additions, removals and ordering until save. Gallery in Stories renders one asset at a time. The editor warns on unsaved navigation. It does not persist a draft. Upload progress measures browser transfer, followed by provider processing. Configuring real media storage remains a separate staging task.

## QA checklist

1. From the repository root, follow the [local guide](../README.md) with a fresh local MongoDB database. Never point browser tests at production. Use two disposable accounts for ownership checks.
2. Test widths 360, 390, 768, 1024, 1440 and 1920. Inspect Home, both Explore views, both auth pages, reading, comments, timeline, writing, editing, both profile tabs and unknown paths. Use short and long stories, text only, image/video, private content and empty collections.
3. Check guest limits, keyboard search with /, sorting, tag filters, login, refresh, sign out, invalid sessions, cancel and discard, upload rejection, publishing, appreciation, comment deletion, journey privacy and deletion. Confirm unrelated accounts cannot edit. Verify dialog focus, Escape and reduced motion.
4. Run the lint, backend integration tests, npm audits and production build commands in the root guide. Check the built output with a staging endpoint before release. Recheck Cloudinary video playback, upload completion, slow connections and direct deep links on staging.

## Local verification record

The redesign was exercised against an isolated MongoDB instance and the existing Express API. The browser harness and generated review gallery live in the ignored .qa directory. They are local artifacts and do not ship with the app.

### Moment editor, gallery and profile update

- The nine API groups ran against isolated local MongoDB with an offline Cloudinary transport. They include partial upload failure, legacy files, shared references, stale edits, legacy shape and index compatibility, profile ownership, name collisions and public timeline visibility.
- Local Chrome runs used a loopback test media server with WebP and WebM files. Checks covered repeated selection, excessive file count, reordering, removal, cancel, refresh, playback, profile replacement and removal, guest parent links and keyboard menu navigation. Layout checks included 360, 390, 768, 1024, 1440 and 1920 px. The two-account mobile regression also exercised registration, login, privacy, likes, comments and deletion.
- ESLint, the Vite production build and Git whitespace checks passed. Live Cloudinary upload, delivery after redeployment, physical mobile browsers and screen readers remain staging checks.

### Earlier redesign checks

- Chrome rendered 12 views across six viewport widths, including sign-in, registration, homepage, both discovery views, reader and comments, timeline, create, edit, both profile tabs and the missing page. The 72 captures use synthetic QA content. The first screenshot pass preceded the final small-screen artwork contrast adjustment.
- Chrome at 1440px and Edge at 390px completed the two-account interaction flow. It covered login, refresh, sign-out, invalid session recovery, writing, preview and attachment removal, editing, liking, commenting, deleting, journey management and access denial. The suite caught a sign-out redirect race, which was fixed and retested.
- Additional checks covered keyboard access, the native discard dialog, network failure and retry, guest pagination, invalid credentials, duplicate accounts, long unbroken titles, literal markup, creating a journey with its first entry and moving an entry out of a private journey. The editor defaults that move to private.
- The production build, ESLint, frontend npm audit and all five existing backend integration groups passed. Browser media testing used local fixtures. Production hosting, live cloud transfer, physical devices, Safari and screen readers were not exercised.

## Illustration sources

Three original assets were generated with the built-in image generation tool and exported to WebP. They are decorative illustrations, never substitutes for user-supplied story media. The following are the generation prompts.

### public/coast.webp

Create an exceptionally beautiful horizontal panoramic 2.7:1 illustration asset, edge-to-edge image only. A lyrical Mediterranean coastal landscape painted for a premium literary magazine, vintage hand painted gouache travel poster meets grainy woodblock screen print. Warm ivory paper sky, sweeping soft peach clouds, a warm apricot circular setting sun reflected in the layered blue-green turquoise sea, distant misty desaturated teal cliffs, a tiny white sailboat, three expressive small dark flying swallows. In the RIGHT third a small dark haired adult writer wearing a vivid rust-orange sweater, seen from behind, sits with a notebook on a grassy rocky bluff overlooking the sea; windswept deep evergreen pine branches frame the upper right, intricate dark petrol green coastal grasses and delicate coral wildflowers frame lower right corner. Sophisticated elegant editorial framing, tactile ink and dry brush texture, broad flat organic shapes, painterly detail. Important asymmetry: LEFT 40% is entirely quiet blank warm off-white ivory paper (#FAF8F2) for future copy, the seascape fades organically into the paper on the left like a rough dry brushstroke. All rich color, person and landscape details concentrated on RIGHT 60 percent. No letters, no typography, no text, no borders, no watermark, no UI.

### public/still.webp

Two-to-one wide landscape illustration, seamless edge to edge. Hand-painted gouache and dry brush screenprint texture for a contemporary literary magazine. Cozy still life, sunlit dark teal ceramic coffee mug with steam, open cream journal, black fountain pen laid diagonally, sculptural branch of fresh green leaves, little coral poppies in a squat glass jar, deep blue shadows cast across a peach tabletop by a nearby window. Elegant and expressive broad brushstrokes, subtle paper grain, sophisticated print detail, Mediterranean warm morning light. Objects are clustered entirely on the RIGHT HALF. Left half of artwork is quiet, empty pale peach paper blending into the objects through loose dry brush gestures. No letters, typography, text, border, title or people.

### public/hill.webp

Panoramic 2:1 horizontal edge-to-edge literary magazine illustration, hand painted gouache and dry brush woodblock screenprint texture. Atmospheric landscape. A warm ivory winding trail snakes across rolling sage green hills towards layered misty blue teal mountains. Three tall dark cypress trees on the right, little orange wildflowers in foreground, tiny red roofed cottage, small birds, golden light against a soft pale mint sky. Beautiful sophisticated organic forms, rich tactile print texture. Strongly asymmetrical composition, scenery, road and focal points concentrated on RIGHT HALF of the picture, left half entirely quiet empty pale mint paper with a rough dry-brush transition. No typography, letters, text, border, title or UI.
