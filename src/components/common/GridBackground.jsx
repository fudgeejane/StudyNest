import PixelClouds from './PixelClouds'
import './GridBackground.css'

/**
 * StudyNest's landing background: a still line grid with faint pixel-art
 * clouds drifting slowly across it.
 *
 * Mounted once in Landing.jsx, so it only exists on "/" and is removed (with
 * its listeners and any pending frames) on every other route. The landing
 * footer paints an opaque surface over it. The grid is CSS; the clouds
 * live in their own small <canvas> (PixelClouds).
 */
export default function GridBackground() {
  return (
    <div className="grid-bg" aria-hidden="true">
      <div className="grid-bg__lines" />
      <PixelClouds />
    </div>
  )
}
