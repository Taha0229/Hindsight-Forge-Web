/** Static export served by Caddy; in `next dev` the API is proxied to a local uvicorn. */
const dev = process.env.NODE_ENV === "development";

const config = dev
  ? {
      async rewrites() {
        return [{ source: "/api/:path*", destination: "http://localhost:8000/api/:path*" }];
      },
    }
  : { output: "export", images: { unoptimized: true } };

export default config;
