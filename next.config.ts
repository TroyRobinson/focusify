const isDev = process.env.NODE_ENV !== 'production';

const nextConfig = {
  experimental: {
    ...(isDev
      ? {
          // Allow dev requests from alternate origins (e.g., LAN IPs)
          // This key is dev-only and may not exist in older Next types.
          // It's safe to include at runtime without typing the config.
          // @ts-ignore - dev-only flag not in stable types
          allowedDevOrigins: [
            'http://127.0.0.1:3000',
            'http://localhost:3000',
            process.env.NEXT_DEV_LAN_ORIGIN || '',
          ].filter(Boolean),
        }
      : {}),
  },
};

export default nextConfig;
