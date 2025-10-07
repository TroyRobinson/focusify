import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  experimental: {
    // Allow dev requests from alternate origins (e.g., LAN IPs)
    allowedDevOrigins: [
      'http://127.0.0.1:3000',
      'http://localhost:3000',
      // Add your LAN IP if you access the app from other devices
      process.env.NEXT_DEV_LAN_ORIGIN || '',
    ].filter(Boolean) as string[],
  },
};

export default nextConfig;
