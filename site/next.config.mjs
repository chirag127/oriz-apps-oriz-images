/** @type {import('next').NextConfig} */
const nextConfig = {
  output: 'export',
  trailingSlash: true,
  basePath: '/images',
  images: {
    unoptimized: true,
  },
  experimental: {
    optimizePackageImports: ['radix-ui', 'lucide-react'],
  },
  webpack: (config, { isServer }) => {
    if (!isServer) {
      config.resolve.fallback = {
        ...config.resolve.fallback,
        fs: false,
        path: false,
        crypto: false,
        process: false,
        os: false,
        url: false,
        module: false,
      };
      config.resolve.alias = {
        ...config.resolve.alias,
        'onnxruntime-node': false,
        sharp: false,
      };
      // onnxruntime-web has `new URL('ort-wasm-*.wasm', import.meta.url)`, which makes webpack emit a 25.6 MiB
      // WASM file (over the 25 MiB Workers asset cap). transformers.js sets the WASM path itself and loads it
      // from its CDN only after the user taps Download, so the bundled copy is never used.
      config.module.rules.push({
        test: /[\\/]onnxruntime-web[\\/]/,
        parser: { url: false },
      });
    }
    return config;
  },
};

export default nextConfig;
