# Silhouette

An agent skill for building skeleton loading states from your existing UI. Preview them on the actual page, adjust them in conversation, and apply them when you’re ready.

[Live demo](https://silhouette-wine.vercel.app/) · [13 examples](https://silhouette-wine.vercel.app/#examples) · [Read the skill](.agents/skills/silhouette/SKILL.md) · [中文开发指南](README.zh-CN.md)

## Install once

Use Node.js 22.20 or later. Choose your agent and run one command in a terminal. The `-g` flag makes the skill available across projects.

**Claude Code**

```sh
npx skills add yix2614/silhouette --skill silhouette -a claude-code -g
```

**Codex**

```sh
npx skills add yix2614/silhouette --skill silhouette -a codex -g
```

## Use it

Open your app in your coding agent. In Claude Code type `/silhouette`. In Codex type `$silhouette`. If the skill is missing, start a new session.

- Select a component, then invoke the skill or describe the page in the same message.
- Claude Code: `/silhouette Preview a loading state for this component. Open ?silhouette locally and ask before applying it.`
- Codex: `$silhouette Preview a loading state for this component. Open ?silhouette locally and ask before applying it.`
- If the agent cannot open a browser, follow the preview link it provides. To reopen the preview manually, append `?silhouette` to the local URL, or `&silhouette` after other query parameters. Toggle Original and Silhouette, or change the animation.
- The agent checks the preview and opens it locally. This can edit existing development files. Normal loading and production behavior stay unchanged during preview.
- Choose **Apply**, **Refine**, **Keep preview only** or **Undo** in the conversation. Refinements reopen the checked preview. Removing the URL parameter exits preview without applying it.
- After you approve the preview, the agent confirms file placement unless you already specified it. Follow project conventions, use a sibling file, stay in the original file or use a shared skeletons directory. The agent then connects the real loading state and retests without the preview parameter.

## How it works

- **Estimated** builds a shared template before data arrives. It keeps stable layout slots and estimates unknown text by role. One sample with an attachment doesn't mean every record needs one.
- **Measured** uses the current content’s rendered line widths. Use it to compare the template with a loaded record.

The agent checks the preview with alternate data, verifies spacing and colors across themes, and retests interactions after switching views. Shimmer is the default. Choose Still to inspect alignment without animation.

## Run the demo locally

Installing the skill does not require a checkout. To work on the demo, clone the repository and run the following from its root.

```sh
npm ci
npm run dev
```

Open [localhost:47120](http://127.0.0.1:47120/) or [the in-place preview](http://127.0.0.1:47120/?silhouette). The preview parameter only works in development.

Run `npm run build` for a production build. For Vercel, use the Vite preset and publish `dist`. For browser tests, keep the dev server running and run `npm test` in a second terminal with Chrome and Playwright installed. See the [development guide](README.zh-CN.md) for template generation and regression checks.

## Citation

If you share a demo, article, or project built with Silhouette, a link back is appreciated and optional.

```md
Loading states built with [Silhouette](https://github.com/yix2614/silhouette) by [Yi Xiang](https://github.com/yix2614).
```

For APA or BibTeX, use **Cite this repository** on GitHub or see [CITATION.cff](CITATION.cff). For reproducible results, also record the commit you used.

## License

The original Silhouette skill, source code, and documentation are available under the [MIT License](LICENSE). You may use, modify, and distribute them commercially. Include the copyright and permission notice when distributing copies or substantial portions. A public credit is optional and does not replace that notice.

The Silhouette name and logo are excluded from the MIT License. All rights reserved.

## Credits

- Layout inspiration by [Noman](https://x.com/nomandsign) via [glimm](https://glimm.dev/).
- Design system from [Glossary](https://github.com/yix2614/glossary). Example categories inspired by [Boneyard](https://boneyard.vercel.app/try-it).
- Demo photography by Nic Jackson via [Little Visuals](https://littlevisuals.co/). Portraits by Aiony Haust and Diana Simumpan via [Untitled UI Avatars](https://www.untitledui.com/avatars).

The MIT grant does not cover demo photos, personal avatars, or third-party assets. Check their original terms or replace them before reusing them. Dependencies retain their own licenses.
