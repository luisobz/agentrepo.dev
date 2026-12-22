//@ts-check
const { composePlugins, withNx } = require('@nx/next');

/**
 * @type {import('@nx/next/plugins/with-nx').WithNxOptions}
 **/
const nextConfig = {
  output: 'standalone',
  async redirects() {
    return [
      {
        source: '/loteria',
        destination: 'https://loteria.agentrepo.dev/',
        permanent: true,
      },
      {
        source: '/:locale(en|es)/loteria',
        destination: 'https://loteria.agentrepo.dev/',
        permanent: true,
      },
      {
        source: '/api/loteria/mcp',
        destination: 'https://loteria.agentrepo.dev/mcp',
        permanent: true,
      },
      {
        source: '/api/loteria/openapi.json',
        destination: 'https://loteria.agentrepo.dev/openapi.json',
        permanent: true,
      },
    ];
  },
  async rewrites() {
    return [{ source: '/:locale(en|es)/:path*', destination: '/:path*' }];
  },
  async headers() {
    return [
      {
        source: '/:section(auth|api|creator|portfolio|admin)/:path*',
        headers: [{ key: 'X-Robots-Tag', value: 'noindex, nofollow' }],
      },
    ];
  },
  // Use this to set Nx-specific options
  // See: https://nx.dev/recipes/next/next-config-setup
  nx: {},
};

const plugins = [
  // Add more Next.js plugins to this list if needed.
  withNx,
];

module.exports = composePlugins(...plugins)(nextConfig);
