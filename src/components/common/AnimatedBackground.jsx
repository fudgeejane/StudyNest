import './AnimatedBackground.css'

/**
 * StudyNest's global ambient background.
 *
 * Mounted once in App.jsx, outside <Routes>, so it never remounts or restarts
 * while navigating. Purely decorative: hidden from assistive tech and
 * `pointer-events: none` so it can never block clicks.
 */
export default function AnimatedBackground() {
  return (
    <div className="sn-bg" aria-hidden="true">
      <div className="sn-bg__grid" />
      <div className="sn-bg__orb sn-bg__orb--1" />
      <div className="sn-bg__orb sn-bg__orb--2" />
      <div className="sn-bg__orb sn-bg__orb--3" />
      <div className="sn-bg__orb sn-bg__orb--4" />
      <div className="sn-bg__beam" />
    </div>
  )
}
