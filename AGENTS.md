<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.
<!-- LOVABLE:END -->
- Chat permissions (posting in admin-only channels, deleting others' messages, granting roles) are enforced by database RLS via has_role(); UI checks are cosmetic only.
- Books tab (games catalog) keeps the name "Books" by user choice; it loads gn-math from jsDelivr first, then raw.githubusercontent.com: jsDelivr currently blocks the gn-math account.
- Books favorites use device-local storage keyed by game ID, read after hydration; this preserves selections without changing account or database permissions.
- Chat role appearance is stored on custom_roles and rendered through RoleName CSS tokens; assigned roles override shop name effects, while database role permissions remain authoritative.
- Chat member groups exclude bans and assign each member once (owner, first custom role in loaded order, then unassigned); shared grouping logic keeps counts and desktop/mobile lists consistent.
- Owner appearance is a protected singleton separate from role grants; cosmetic edits must never grant, revoke, or weaken owner privileges.
- Voice uses native WebRTC with authenticated, room-scoped RPC signaling and expiring sessions; stop microphone tracks and peers on leave, access loss, channel change, or unmount. No audio is stored.
- Trading uses participant-only offer reads and authenticated RPC writes; acceptance locks both wallets in user-id order and swaps everything atomically after rechecking membership, ownership, balances, and duplicate items. Shop wallet writers share those locks; transferred effects are unequipped.
- Owner coin changes derive the target from auth.uid() and require active membership plus the protected admin role; client controls never authorize balance writes.
- is_member checks only the caller. Trade RPCs validate counterparties through protected profile/ban queries instead, preserving the existing caller-only membership contract.
