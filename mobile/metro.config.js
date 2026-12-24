// Learn more https://docs.expo.dev/guides/customizing-metro/
const { getDefaultConfig } = require('expo/metro-config');
const path = require('path');

const config = getDefaultConfig(__dirname);

// The framework-free code shared with the web app lives one level up in ../shared.
const sharedDir = path.resolve(__dirname, '..', 'shared');

// An empty list means "the project root only", so list both explicitly.
config.watchFolders = [...new Set([__dirname, ...(config.watchFolders ?? []), sharedDir])];

const upstreamResolveRequest = config.resolver.resolveRequest;
config.resolver.resolveRequest = (context, moduleName, platform) => {
  if (moduleName.startsWith('@shared/')) {
    const target = path.join(sharedDir, moduleName.slice('@shared/'.length));
    return (upstreamResolveRequest ?? context.resolveRequest)(context, target, platform);
  }
  return (upstreamResolveRequest ?? context.resolveRequest)(context, moduleName, platform);
};

module.exports = config;
