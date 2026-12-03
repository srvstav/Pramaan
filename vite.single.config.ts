import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { viteSingleFile } from 'vite-plugin-singlefile'

// Builds the whole site into one HTML file for sharing as a single page.
export default defineConfig({ plugins: [react(), viteSingleFile()], base: './', build: { outDir: 'dist-single', assetsInlineLimit: 100_000_000 } })
