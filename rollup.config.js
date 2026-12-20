import deckyPlugin from "@decky/rollup";

const config = deckyPlugin();
// The store packages all of dist/. Keep source maps for local debugging.
config.output.sourcemap = Boolean(process.env.ROLLUP_WATCH);
export default config;
