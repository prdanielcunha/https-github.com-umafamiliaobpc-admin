/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: false,
  eslint: {
    ignoreDuringBuilds: true,
  },
  typescript: {
    ignoreBuildErrors: true,
  },
  experimental: {
    serverComponentsExternalPackages: ['firebase-admin', 'undici'],
  },
  transpilePackages: ['firebase', 'lucide-react'],
  webpack: (config, { isServer }) => {
    // Impede que bibliotecas de Node.js sejam incluídas no bundle do navegador
    if (!isServer) {
      config.resolve.fallback = {
        ...config.resolve.fallback,
        fs: false,
        net: false,
        tls: false,
        child_process: false,
        crypto: false,
      };
    }
    return config;
  },
};

export default nextConfig;