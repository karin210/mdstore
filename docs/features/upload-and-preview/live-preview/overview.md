# Live Preview Channel

**Sources:** [`src/lib/postPreview.ts`](../../../../src/lib/postPreview.ts), [`src/lib/PostPreviewReceiver.ts`](../../../../src/lib/PostPreviewReceiver.ts), [`src/components/upload/usePostPreviewSender/usePostPreviewSender.ts`](../../../../src/components/upload/usePostPreviewSender/usePostPreviewSender.ts), [`src/components/upload/PostPreview/PostPreview.tsx`](../../../../src/components/upload/PostPreview/PostPreview.tsx)

## How It Works

1. Clicking **"Preview listing"** on `/upload` (or on the `revise` tab of `/prompts/[slug]/review`) opens `/upload/preview` in a new browser tab.
2. `usePostPreviewSender` broadcasts form state changes via browser `BroadcastChannel` (and persists fallback snapshot in `localStorage`) so the preview updates live as the author types.
3. `PostPreviewReceiver` listens for active forms, tracks the most recently active form tab, manages object URLs (`blob:`) for picked screenshots (revoking URLs when removed), and reads the picked `.md` file content in the browser.
4. `build_preview_listing()` converts form values into a `PromptListingView` rendered by the shared synchronous [`PromptListing`](../../../../src/components/prompt-detail/PromptListing/PromptListing.tsx) component inside `RouteIndexLayout`.
5. `/upload/preview` is protected by `ACCOUNT_PAGES` in `src/proxy.ts` and carries `noindex, nofollow` metadata.
