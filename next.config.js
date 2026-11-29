/** @type {import('next').NextConfig} */

const APP_BUILD_ID =
  process.env.VERCEL_GIT_COMMIT_SHA ||
  process.env.VERCEL_DEPLOYMENT_ID ||
  process.env.APP_BUILD_ID ||
  'local-dev';

const nextConfig = {
  reactStrictMode: true,
  serverExternalPackages: ['sharp', '@napi-rs/canvas'],

  // Картинки слотов и звуки отдаются как статика. В функцию их тянет
  // path.join(cwd, 'public', ...), и бандл переваливает лимит Vercel в 250 МБ.
  outputFileTracingExcludes: {
    '*': [
      './public/img/**',
      './public/sfx/**',
      './public/fx/**',
      './public/sounds/**',
      './public/videos/**',
      './public/css/**',
      './public/avatars/**',
      './public/promo/**',
      './public/images/**',
      './node_modules/@napi-rs/canvas-win32-x64-msvc/**',
      './node_modules/@napi-rs/canvas-darwin-*/**',
      './node_modules/@napi-rs/canvas-linux-arm64*/**',
      './node_modules/@napi-rs/canvas-android*/**',
      './node_modules/@img/sharp-win32*/**',
      './node_modules/@img/sharp-darwin*/**',
      './node_modules/@img/sharp-linux-arm*/**',
      './node_modules/@img/sharp-libvips-linux-arm*/**',
      './node_modules/@img/sharp-libvips-linuxmusl*/**',
    ],
  },

  env: {
    NEXT_PUBLIC_APP_BUILD_ID: APP_BUILD_ID,
  },
  
  // ✅ ОПТИМИЗАЦИЯ ИЗОБРАЖЕНИЙ
  images: {
    formats: ['image/avif', 'image/webp'],
    deviceSizes: [640, 750, 828, 1080, 1200],
    imageSizes: [16, 32, 48, 64, 96, 128, 256],
    minimumCacheTTL: 86400, // 24 часа - минимум для бесплатного Vercel
    dangerouslyAllowSVG: true,
    contentSecurityPolicy: "default-src 'self'; script-src 'none'; sandbox;",
    remotePatterns: [
      {
        protocol: 'https',
        hostname: '**.supabase.co',
      },
      {
        protocol: 'https',
        hostname: 'pidr-1-01.vercel.app',
      },
      {
        protocol: 'https',
        hostname: 'www.pidr1-01.ru',
      },
      {
        protocol: 'https',
        hostname: 'pidr1-01.ru',
      },
    ],
  },
  
  // ✅ СЖАТИЕ И КЭШИРОВАНИЕ
  compress: true,
  poweredByHeader: false,
  
  // ✅ ЭКСПЕРИМЕНТАЛЬНЫЕ ФИЧИ ДЛЯ СКОРОСТИ
  experimental: {
    // optimizeCss: true, // ❌ ОТКЛЮЧЕНО - вызывает ошибку "Cannot find module 'critters'" на Vercel
    optimizePackageImports: ['framer-motion', 'lucide-react'],
  },
  
  // ✅ WEBPACK ОПТИМИЗАЦИЯ
  webpack: (config, { dev, isServer }) => {
    // Сжатие в production
    if (!dev && !isServer) {
      config.optimization = {
        ...config.optimization,
        minimize: true,
        splitChunks: {
          chunks: 'all',
          cacheGroups: {
            default: false,
            vendors: false,
            vendor: {
              name: 'vendor',
              chunks: 'all',
              test: /node_modules/,
              priority: 20
            },
            common: {
              name: 'common',
              minChunks: 2,
              chunks: 'all',
              priority: 10,
              reuseExistingChunk: true,
              enforce: true
            }
          }
        }
      };
    }
    
    return config;
  },
  
  // ✅ ОБРАБОТКА ОШИБОК CHUNK LOADING
  onDemandEntries: {
    // Период в мс, в течение которого страницы остаются в памяти
    maxInactiveAge: 25 * 1000,
    // Количество страниц, которые должны одновременно оставаться в памяти
    pagesBufferLength: 2,
  },
  
  // ✅ КЭШ: HTML/API без кэша; hashed static — долго (иначе Telegram держит старую версию сутками)
  async headers() {
    return [
      {
        source: '/_next/static/:path*',
        headers: [
          {
            key: 'Cache-Control',
            value: process.env.NODE_ENV === 'production'
              ? 'public, max-age=31536000, immutable'
              : 'no-store',
          },
        ],
      },
      {
        source: '/api/app/version',
        headers: [
          {
            key: 'Cache-Control',
            value: 'no-store, no-cache, must-revalidate, proxy-revalidate',
          },
        ],
      },
      {
        source: '/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico|woff2)$).*)',
        headers: [
          {
            key: 'Cache-Control',
            value: 'no-store, max-age=0, must-revalidate',
          },
          {
            key: 'X-Content-Type-Options',
            value: 'nosniff',
          },
          {
            key: 'Content-Security-Policy',
            value:
              "frame-ancestors 'self' https://vk.com https://*.vk.com https://m.vk.com https://web.telegram.org https://*.telegram.org https://telegram.org https://stake.com https://*.stake.com https://*.engine.io https://*.live.engine.io;",
          },
          {
            key: 'Strict-Transport-Security',
            value: 'max-age=63072000; includeSubDomains; preload',
          },
        ],
      },
    ];
  },
};

module.exports = nextConfig;

