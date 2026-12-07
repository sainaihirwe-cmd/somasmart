// Render only: some static-site dashboards were saved with Publish Directory = "npm run dev" (a command typed into the wrong box),
// which makes the deploy fail with "Publish directory npm run dev does not exist!" even though the build succeeded.
// Until that dashboard field is corrected to "dist", also publish a copy of the build at that path so the deploy goes live.
import fs from 'fs';
if (process.env.RENDER === 'true' && fs.existsSync('dist')) {
  fs.rmSync('npm run dev', { recursive: true, force: true });
  fs.cpSync('dist', 'npm run dev', { recursive: true });
  console.log('render-compat: copied dist -> "npm run dev"');
}
