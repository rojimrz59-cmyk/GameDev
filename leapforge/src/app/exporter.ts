/** Builds the standalone game file: a tiny HTML shell, the project data and the game runtime. */
import type { Project } from '../core/project.ts';
import { projectToFile } from '../core/project.ts';

declare const __RUNTIME__: string;

const escapeHtml = (s: string): string => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

export function exportGameHtml(p: Project): string {
  const data = JSON.stringify(projectToFile(p)).replace(/</g, '\\u003c');
  const runtime = __RUNTIME__.replace(/<\/script/gi, '<\\/script');
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>${escapeHtml(p.title)}</title>
<meta name="generator" content="Leapforge">
</head>
<body>
<script>window.__LEAPFORGE__=${data};</script>
<script>${runtime}</script>
</body>
</html>
`;
}
