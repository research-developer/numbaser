# Raycast Extension Development: Comprehensive Research Report

This report provides deep, actionable insights into Raycast extension development, with emphasis on recent updates and practical guidance for AI-assisted development with Claude Code.

## Platform fundamentals and recent evolution

Raycast extensions run on a sophisticated architecture that bridges React/TypeScript with native macOS (and now Windows) UI. **Critical 2025 update**: Version 1.94.0 (March 2025) upgraded to **Node.js 22 and React 19**, making `fetch` globally available and introducing AI Tools as new entry points. Version 1.98.0 (May 2025) added **Model Context Protocol (MCP) integration**, enabling extensions to connect with local stdio servers.

The platform achieves native performance through a custom React reconciler that translates components to AppKit/native UI via JSON-RPC over inter-process communication. Extensions execute in isolated v8 worker threads with memory limits and crash isolation, achieving a 99.8% crash-free rate.

**Essential architecture reading**: https://www.raycast.com/blog/how-raycast-api-extensions-work - This blog post explains the technical decisions, process model, and why JavaScript was chosen over Swift.

## Official documentation and API references

Start here for comprehensive developer resources:

**Main developer portal**: https://developers.raycast.com - Your primary entry point with guides, API references, examples, and tutorials organized into Basics, Teams, Examples, Information, API Reference, and Utilities sections.

**Core getting started guides**:
- Getting started prerequisites: https://developers.raycast.com/basics/getting-started
- Create your first extension: https://developers.raycast.com/basics/create-your-first-extension
- Prepare for Store submission: https://developers.raycast.com/basics/prepare-an-extension-for-store

**Complete API reference** (all components documented with TypeScript examples):
- User Interface overview: https://developers.raycast.com/api-reference/user-interface
- Environment API: https://developers.raycast.com/api-reference/environment
- AI API: https://developers.raycast.com/api-reference/ai
- OAuth: https://developers.raycast.com/api-reference/oauth
- Cache: https://developers.raycast.com/api-reference/cache
- Storage (LocalStorage): https://developers.raycast.com/api-reference/storage
- System Utilities: https://developers.raycast.com/api-reference/utilities

**NPM packages**:
- Core SDK: https://www.npmjs.com/package/@raycast/api (version 1.103.3, actively maintained)
- Utilities library: https://www.npmjs.com/package/@raycast/utils (React hooks for common patterns)

**Extension manifest schema**: https://developers.raycast.com/information/manifest - Complete package.json schema documentation with all properties, command types, preference types, and argument configurations. JSON schema available at https://www.raycast.com/schemas/extension.json

## Extension lifecycle, hooks, and core concepts

**Extension lifecycle documentation**: https://developers.raycast.com/information/lifecycle

Extensions launch when users execute commands from root search, aliases, hotkeys, programmatic calls, background refresh, form drafts, fallback commands, or deeplinks. They receive `LaunchProps` containing arguments, launch type, draft values, fallback text, and launch context. Commands unload when dismissed (view commands) or execution completes (no-view commands).

**Command types**:
- **View commands** (mode: "view"): Return React components rendering to native UI. Remain loaded while visible. Use for search interfaces, data browsers, forms.
- **No-view commands** (mode: "no-view"): Export async functions performing operations without UI. Support background refresh via `interval` property (minimum 10 seconds). Perfect for quick actions, URL opening, clipboard operations.
- **Menu-bar commands** (mode: "menu-bar"): Return `MenuBarExtra` component showing persistent menu bar items with dropdown menus. Not long-lived processes - loaded on demand.

**Background refresh**: https://developers.raycast.com/information/lifecycle/background-refresh

**React hooks system**: https://developers.raycast.com/utilities/react-hooks

Standard React hooks (useState, useEffect, useRef, useCallback, useMemo) work as expected. Raycast-specific hooks from `@raycast/utils`:

- **useFetch**: HTTP requests with automatic caching, loading states, error handling, pagination support
- **useCachedPromise**: Promise execution with stale-while-revalidate caching
- **useCachedState**: Persistent state across command runs
- **usePromise**: Async data fetching with built-in loading/error states
- **useForm**: Form validation helper with onBlur validation and onChange error clearing
- **useExec**: Execute shell commands with state management
- **useSQL**: SQLite database queries
- **useAI**: AI/LLM integration
- **useFrecencySorting**: Frequency + recency sorting algorithm
- **useStreamJSON**: Streaming JSON parsing
- **useLocalStorage**: Key-value persistent storage

**Manifest structure**: Every extension has a package.json manifest with Raycast-specific fields. Required properties include name, title, description, icon, author, platforms (macOS, Windows), categories, license, and commands array. Each command specifies name (maps to src/filename), title, mode, optional interval for background refresh, keywords, arguments, and preferences.

**File structure**: https://developers.raycast.com/information/file-structure

Standard layout includes src/ for source files, assets/ for icons and resources, package.json manifest, and support files (.eslintrc, .prettierrc, tsconfig.json). Entry points map command names to files in src/ directory.

**TypeScript configuration**: Extensions use strict mode with jsx: "react-jsx" (new JSX transform), module: "commonjs" (Node.js compatibility), target: "es2021" (modern JavaScript features). Auto-generated raycast-env.d.ts provides API type definitions.

## Authentication patterns and external API integration

**OAuth implementation**: https://developers.raycast.com/api-reference/oauth

Raycast supports OAuth 2.0 with PKCE flow (Proof Key for Code Exchange). Create `OAuth.PKCEClient` with redirect method (Web, App, or AppURI), implement authorization request, authorize to get code, exchange for tokens using your HTTP library, and store tokens securely with `client.setTokens()`. Raycast automatically shows logout preference when tokens are stored.

**OAuth utilities**: https://developers.raycast.com/utilities/oauth

Higher-level utilities simplify OAuth for built-in providers (GitHub, Linear, Asana, Slack). Use `withAccessToken` higher-order component wrapper with `OAuthService` providers for automatic auth flow handling.

**PKCE proxy** for providers without PKCE support: https://oauth.raycast.com/

**OAuth examples**: https://github.com/raycast/extensions/tree/main/examples/api-examples - Official examples for Google, Twitter, and Dropbox OAuth integration.

**API key management**: https://developers.raycast.com/api-reference/preferences

Use password preference type in manifest for secure API key storage. All preference data stored in Raycast's local encrypted database. Set required: true to ensure configuration before use. Access with `getPreferenceValues()` API. Open preferences programmatically with `openExtensionPreferences()` or `openCommandPreferences()`.

**Cache API**: https://developers.raycast.com/api-reference/cache

Disk-based storage with LRU eviction. Synchronous API storing strings (use JSON.stringify). Default 10MB capacity. Supports namespacing per command, subscription to changes, and efficient key-value operations.

**LocalStorage API**: https://developers.raycast.com/api-reference/storage

Encrypted, persistent, async storage for user data. Supports string, number, boolean values. Shared across commands. Use for permanent data while Cache is for temporary data with LRU eviction.

**HTTP requests**: https://developers.raycast.com/utilities/react-hooks/usefetch

Use `useFetch` hook for automatic caching, error handling, loading states, revalidation, and optimistic updates. Built-in stale-while-revalidate strategy. Supports pagination (offset-based and cursor-based). Set `keepPreviousData: true` to prevent flickering during searches. Native `fetch` now globally available in Node 22 (no import needed).

**Error handling best practices**: https://developers.raycast.com/information/best-practices

Show cached data when network fails if available. Use Toast for errors rather than full error screens. Implement graceful degradation. Validate before submission with useForm hook.

## UI components and design patterns

**Main UI documentation**: https://developers.raycast.com/api-reference/user-interface

Raycast uses React for declarative UI with components rendering to native AppKit elements. No DOM, no CSS - pure native performance.

**Core components**:

**List component**: https://developers.raycast.com/api-reference/user-interface/list - Primary interface for displaying similar items. Built-in fuzzy filtering, grouped sections, loading indicators, search bar with dropdown accessory, pagination support, detail view, empty view. Sub-components: List.Item (with icon, title, subtitle, accessories, actions), List.Item.Detail (markdown and metadata), List.Item.Detail.Metadata, List.Section, List.Dropdown, List.EmptyView.

**Form component**: https://developers.raycast.com/api-reference/user-interface/form - Collects user input with validation support. Field types: TextField, PasswordField, TextArea, Checkbox, DatePicker, Dropdown, TagPicker, FilePicker, Description, Separator. Enable drafts with `enableDrafts` prop. Use `useForm` hook from @raycast/utils for validation: https://developers.raycast.com/utilities/react-hooks/useform

**Detail component**: https://developers.raycast.com/api-reference/user-interface/detail - Renders CommonMark markdown with optional metadata panel. Supports custom image dimensions via query params, tint colors, LaTeX equations. Sub-components for metadata: Label, Link, TagList, Separator.

**Grid component**: https://developers.raycast.com/api-reference/user-interface/grid - Alternative to List when primary characteristic is an image. Similar API but focused on visual content. Supports pagination (requires @raycast/api v1.69.0+). Grid.Item uses `content` prop instead of `icon`.

**Action Panel**: https://developers.raycast.com/api-reference/user-interface/action-panel - Exposes contextual actions. First action becomes primary (↵), second becomes secondary (⌘↵). Keyboard shortcuts auto-assigned but customizable. Supports sections and submenus with lazy loading.

**Built-in actions**: https://developers.raycast.com/api-reference/user-interface/actions - Comprehensive action library including OpenInBrowser, CopyToClipboard, Paste, ShowInFinder, Open, OpenWith, SubmitForm, Push, Pop, Trash, ToggleQuickLook, PickDate. Custom actions via generic `Action` component.

**Icons and images**: https://developers.raycast.com/api-reference/user-interface/icons-and-images - 200+ built-in icons. Image sources support remote URLs, local assets, built-in icons, file icons, emojis, theme-aware variants. Image masks (Circle, RoundedRectangle) and tint colors. Utility functions: `getAvatarIcon()`, `getFavicon()`, `getProgressIcon()`.

**Navigation**: https://developers.raycast.com/api-reference/user-interface/navigation - Use `useNavigation()` hook for push/pop/popToRoot methods. Action.Push for drilling down, Action.Pop to return. Pass callbacks via props for state updates.

**Colors**: Semantic colors (PrimaryText, SecondaryText) and standard colors (Red, Orange, Yellow, Green, Blue, Purple, Magenta) for tinting icons, accessories, tags, and metadata text.

**Design guidelines**: Render quickly with isLoading prop. Use built-in components for consistency. Focus on logic, not pixel-pushing. Keyboard-first design. Choose List for similar items, Grid for images, Detail for rich single-item content, Form for data collection. Always provide empty states with helpful messages.

## TypeScript and JavaScript implementation details

**Development stack**: React, TypeScript, Node.js 22, esbuild for bundling.

**Build system**: https://developers.raycast.com/information/developer-tools/cli

Raycast CLI (ray) is a Go application wrapping esbuild for TypeScript → JavaScript transpilation. Handles hot-reloading, manifest validation, communicates with Raycast via URL schemes.

**Development workflow**:
```bash
npm install              # Install dependencies
npm run dev             # Development mode (hot reload)
npm run build           # Production build + validation
npm run lint            # ESLint checking
npm run publish         # Publish to Store (opens PR)
```

**Hot reloading**: `npm run dev` watches files, automatic transpilation on save, instant reload in Raycast, React components hot-reload without full restart, error overlays with jump-to-error.

**Build pipeline**: TypeScript type checking → esbuild transpilation → module bundling (single output) → tree shaking → minification (production).

**CLI reference**: https://developers.raycast.com/information/developer-tools/cli

Commands include `ray develop`, `ray build`, `ray lint`, `ray publish`, `ray migrate`, `ray login/logout`, `ray help`.

**Node environment**: Store extensions run in Node production mode. Development extensions run in development mode by default. Force production mode in preferences. Check at runtime with `process.env.NODE_ENV` or `environment.isDevelopment`.

## Testing strategies and debugging approaches

**Debug guide**: https://developers.raycast.com/basics/debug-an-extension

**Console logging**: Use standard console.log/debug/error during development. All logs appear in terminal with `npm run dev`. Automatically disabled for store extensions.

**React Developer Tools**: Install `react-devtools@^4.28.5`, rebuild with `npm run dev`, open command, press ⌘⌥D to inspect and modify component props in real-time.

**VSCode debugger integration**: Install VSCode extension from https://marketplace.visualstudio.com/items?itemName=tonka3000.raycast - Attach debugger, set breakpoints, debug like any Node.js project.

**Error overlays**: Unhandled exceptions show error overlays in development with stack traces and jump-to-error action. Production mode shows only error messages.

**Extension issue dashboard**: https://www.raycast.com/extension-issues - Production errors automatically reported. View occurrence count, affected users, stack traces, breadcrumbs, extension release date, Raycast version, macOS version.

**Testing approaches**:
- Build validation: `npm run build` - Required before submission, tests production build
- Linting: `npm run lint` - ESLint checks, automated on PRs
- Manual testing: Test with `npm run dev` during development, test in production mode before submission
- Community extensions implement custom testing (see French Company Search extension for comprehensive example)

**Best practices**: Test error handling with Toast messages. Validate with useForm hook. Test background refresh. Test in both development and production Node environments.

## Publication process and distribution

**Publishing guide**: https://developers.raycast.com/basics/publish-an-extension

**Pre-submission checklist**:
1. Run `npm run build` - must complete without errors
2. Run `npm run lint` - ensure code style compliance
3. Test with distribution build
4. Use npm (include package-lock.json)
5. Latest @raycast/api version
6. MIT license in package.json
7. Use Raycast account username in author field
8. Extension icon: 512x512px PNG for light/dark themes
9. README if extension needs setup
10. CHANGELOG.md for version history

**Metadata requirements**: Extension titles follow Apple Style Guide in Title Case. Command titles use \<verb\> \<noun\> structure without articles. Categories in Title Case. Screenshots up to 6 at 2000x1250 PNG.

**Publishing process**:
```bash
cd your-extension-directory
npm run build              # Validate
npm run publish            # Authenticate and create PR
```

The CLI automatically authenticates with GitHub, opens PR in raycast/extensions repository, squashes commits. Continue pushing to same PR by running `npm run publish` again.

**Alternative**: Fork raycast/extensions, add extension, push to feature branch, open PR manually.

**Review process**: Automated checks (manifest validation, linting, asset checks, type checking, code style). Manual Raycast team review of functionality. Meaningful feedback provided. Requests for changes when needed. After approval, PR merged and extension automatically published to Store.

**Extension guidelines**: Follow community and extension guidelines. Check third-party service terms. No external analytics. No keychain access requests. Avoid bundling opaque binaries. Use appropriate error handling and loading states.

**Versioning**: https://developers.raycast.com/information/versioning - No manual versioning required. One implicit latest version. Extensions automatically updated. Update @raycast/api for new features. Raycast checks compatibility. Optional CHANGELOG.md with `{PR_MERGE_DATE}` placeholder.

**Distribution options**:
- **Public Store**: https://www.raycast.com/store - Default for community extensions, discoverable by all users, automatic updates
- **Private Store**: Raycast for Teams - https://developers.raycast.com/teams/getting-started - Organization-only extensions, managed via organization commands, publish with `npm run publish` after `npx ray login`

**Teams template with CI/CD**: https://github.com/raycast/extensions-template - GitHub Actions for automatic validation and publishing via PR merge.

## Common pitfalls and debugging tips

**Documented common mistakes**:

1. **Flickering empty state**: Don't initialize with empty array - use undefined and show loading indicator
2. **Navigation title in root**: Only use navigationTitle in nested/pushed screens, not root
3. **Missing React keys**: Always add unique keys to list items
4. **Form controlled components**: Either fully control (value + onChange) or use defaultValue
5. **State updates after unmount**: Check if component still mounted before state updates
6. **Empty array showing "No results"**: Use List.EmptyView or handle undefined state
7. **Memory management**: Return cleanup functions from useEffect
8. **Development vs production**: Always run `npm run build` and test before submitting
9. **Security concerns**: No external analytics, user data stays local, use secure storage for secrets
10. **Runtime dependencies**: Show helpful messages if required apps/CLIs missing

**Best practices**: https://developers.raycast.com/information/best-practices - Handle expected errors gracefully. Show cached data when network fails. Use Toast for errors. Implement graceful degradation. Lazy load and use loading indicators. Implement caching. Use pagination for large datasets.

## Recent updates and 2025 changes

**Major 2025 platform updates**:

**Version 1.103.0 (September 2025)** - Cross-platform Windows support now available. Platform-specific shortcuts and preferences. New `platforms` field in manifest. PowerShell script support via @raycast/utils.

**Version 1.98.0 (May 2025)** - Model Context Protocol (MCP) integration. Install local stdio servers. Access server tools from Quick AI and AI Chat. New MCP Registry extension. **Documentation**: https://www.raycast.com/changelog/1-98-0

**Version 1.94.0 (March 2025)** - BREAKING: Upgraded to Node.js 22 and React 19. `fetch` now globally available (no import needed). AI Tools: New entry point type for AI Extensions. ESLint 9 for new extensions.

**Version 1.91.0 (February 2025)** - New AI models: DeepSeek R1, OpenAI o1-mini, o1-preview, Gemini 2.0. Enhanced AI capabilities.

**Version 1.90.0 (January 2025)** - Reasoning models: DeepSeek R1, Sonar Reasoning. Multiple new AI models from Google Gemini, xAI Grok, Perplexity, OpenAI.

**Raycast app features (2025)**:
- **Bring Your Own Key (BYOK)** - June 2025: Use personal API keys for AI
- **Local Models Support** - May 2025: Ollama integration for 100+ local AI models
- **Hyper Key Feature** - February 2025: Transform unused keys into modifiers

**API changelog**: https://developers.raycast.com/misc/changelog - Track all API updates and changes.

## Example extensions and templates

**Main extensions repository**: https://github.com/raycast/extensions - Contains ALL extensions in Raycast Store. Over 6.5k stars, 4.3k forks. Each extension serves as production code example.

**Built-in templates**: Access via `npm init raycast-extension -t <template-name>` or Create Extension command. Templates include Detail, Form, List, Hello World.

**Template categories**:
- Command Templates: View-based commands
- Tool Templates: AI Extension tools
- Extension Boilerplates: Fully built extensions to customize

**Extension templates portal**: https://www.raycast.com/templates

**Popular extensions to study**:
- **GitHub Extension**: Complex OAuth, API integration
- **Spotify Controls**: Media control, AppleScript
- **Hacker News**: API fetching, list rendering (example at https://developers.raycast.com/examples/hacker-news)
- **Todoist**: Task management patterns
- **Linear**: Project management, forms
- **Jira**: Enterprise integration
- **Notion**: Database integration
- **VS Code Project Manager**: Local file handling
- **Color Picker**: System integration, menu bar

**Community tutorials**:
- "Build your own Raycast extension, step by step": https://dev.to/orliesaurus/build-your-own-raycast-extension-step-by-step-tutorial-5068
- "Creating Custom Raycast Extensions with React": https://spacejelly.dev/posts/creating-custom-raycast-extensions-with-react
- "Raycast extension building guide": https://www.davidalecrim.dev/articles/raycast-extension-building-guide/

**Awesome Raycast**: https://github.com/j3lte/awesome-raycast - Automated list of ALL extensions with metadata.

## Community resources and support

**Slack community** (primary hub): https://raycast.com/community - Active channels for extensions, development support, bug reporting, API feedback. Main gathering place for developers.

**GitHub discussions**: https://github.com/raycast/extensions/issues - Report bugs, request features, API discussions, community support.

**Community guidelines**: https://manual.raycast.com/community-guidelines
**Extension guidelines**: https://manual.raycast.com/extensions

**Developer tools**:
- VSCode extension: https://marketplace.visualstudio.com/items?itemName=tonka3000.raycast
- Extensions repository: https://github.com/raycast/extensions
- Extensions template: https://github.com/raycast/extensions-template
- Issue dashboard: https://www.raycast.com/extension-issues

**Official resources**:
- Raycast blog: https://www.raycast.com/blog
- Changelog: https://www.raycast.com/changelog
- Manual: https://manual.raycast.com
- Store: https://www.raycast.com/store

## Key URLs quick reference

**Essential documentation**:
- Developer portal: https://developers.raycast.com
- Getting started: https://developers.raycast.com/basics/getting-started
- API reference: https://developers.raycast.com/api-reference/user-interface
- Manifest schema: https://developers.raycast.com/information/manifest
- CLI reference: https://developers.raycast.com/information/developer-tools/cli
- Best practices: https://developers.raycast.com/information/best-practices
- Architecture blog: https://www.raycast.com/blog/how-raycast-api-extensions-work

**NPM packages**:
- @raycast/api: https://www.npmjs.com/package/@raycast/api
- @raycast/utils: https://www.npmjs.com/package/@raycast/utils

**Repositories**:
- Extensions: https://github.com/raycast/extensions
- Template: https://github.com/raycast/extensions-template
- Script commands: https://github.com/raycast/script-commands

**Community**:
- Slack: https://raycast.com/community
- GitHub issues: https://github.com/raycast/extensions/issues
- Store: https://www.raycast.com/store

This comprehensive research covers all aspects of Raycast extension development with emphasis on recent 2025 updates, practical implementation guidance, and direct links to authoritative resources for AI-assisted development workflows.