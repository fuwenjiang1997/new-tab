import { crx } from '@crxjs/vite-plugin'
import manifest from './manifest.chrome'
import { defineConfig } from 'vite'
import viteConfig from './vite.config'

export default defineConfig(({ mode }) => {
  const isDev = mode === 'development'
  const devManifest = {
    ...manifest,
    name: isDev ? 'New Tab(dev)' : manifest.name,
    description: isDev ? 'Chrome New Tab(dev)' : manifest.description,
  }

  viteConfig.plugins?.push(crx({ manifest: devManifest }))

  return viteConfig
})
